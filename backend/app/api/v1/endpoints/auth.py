from datetime import datetime, timezone
import asyncio
import os
import secrets
import uuid
from pydantic import BaseModel
from datetime import timedelta
import re
from typing import Annotated
from fastapi import Response, APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, select, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    get_password_hash,
    verify_password,
)
from app.models.user import User, UserRoleEnum, UserPreference
from app.services.access_control import access_control_service
from app.services.email_service import send_email_verification_email, send_password_reset_email
from app.services.cpf_security import (
    compute_cpf_hmac,
    format_cpf,
    is_disposable_email,
    is_valid_cpf,
    normalize_email,
    strip_cpf,
)
from app.services.fraud_risk_engine import (
    evaluate_registration_risk,
    extract_trusted_client_ip,
    get_security_rules,
    hash_device_id,
    record_security_event,
    register_trial_in_ledger,
    verify_turnstile_if_enabled,
)
from app.schemas.user import (
    ForgotPasswordCpfRequest,
    ForgotPasswordCpfResponse,
    LoginRequest,
    Token,
    UserCreate,
    UserRead,
)

router = APIRouter()


def normalize_cpf(raw_cpf: str) -> str:
    digits = re.sub(r"\D", "", raw_cpf or "")
    if len(digits) == 11:
        return f"{digits[:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:]}"
    return digits


def mask_email_address(email: str) -> str:
    if "@" not in email:
        return email
    local_part, domain = email.split("@", 1)
    if len(local_part) <= 2:
        masked_local = local_part[0] + "x" * max(1, len(local_part) - 1)
    else:
        middle_len = len(local_part) - 2
        masked_local = f"{local_part[0]}{'x' * middle_len}{local_part[-1]}"
    return f"{masked_local}@{domain}"


class VerifyEmailRequest(BaseModel):
    token: str


async def _store_email_verify_token(token: str, user_id: str, ttl_seconds: int = 86400) -> bool:
    redis_url = os.getenv("REDIS_URL") or getattr(settings, "REDIS_URL", "")
    if not redis_url:
        return False
    try:
        import redis.asyncio as aioredis
        client = aioredis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2.0, socket_timeout=2.0)
        await client.setex(f"olivio:emailverify:{token}", ttl_seconds, user_id)
        await client.aclose()
        return True
    except Exception:
        return False


async def _consume_email_verify_token(token: str):
    redis_url = os.getenv("REDIS_URL") or getattr(settings, "REDIS_URL", "")
    if not redis_url:
        return None
    try:
        import redis.asyncio as aioredis
        client = aioredis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2.0, socket_timeout=2.0)
        key = f"olivio:emailverify:{token}"
        uid = await client.get(key)
        if uid:
            await client.delete(key)
        await client.aclose()
        return uid
    except Exception:
        return None


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: UserCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    from app.services.privacy_service import check_presented_documents, record_consent_event, record_user_acceptance

    client_ip = extract_trusted_client_ip(request)
    device_hash = hash_device_id(request.headers.get("X-Device-Id"))
    rules = await get_security_rules(db)

    if not user_in.accepted_terms:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="É obrigatório ler e aceitar os Termos de Uso para concluir o cadastro.",
        )

    # 1. Proteção opcional Cloudflare Turnstile (se ativada nas regras)
    ts_ok, ts_reason = await verify_turnstile_if_enabled(user_in.turnstile_token, client_ip, rules)
    if not ts_ok:
        await record_security_event(
            db,
            event_type="register_turnstile_failed",
            risk_level="high",
            risk_score=75,
            ip_address=client_ip,
            device_hash=device_hash,
            raw_email=user_in.email,
            status="blocked",
            details={"reason": ts_reason},
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verificação de segurança não concluída. Atualize a página e tente novamente.",
        )

    # 2. Validação matemática obrigatória e independente do CPF no backend
    digits = strip_cpf(user_in.cpf)
    if not is_valid_cpf(digits):
        await record_security_event(
            db,
            event_type="register_invalid_cpf",
            risk_level="low",
            risk_score=20,
            ip_address=client_ip,
            device_hash=device_hash,
            raw_email=user_in.email,
            status="blocked",
            details={"reason": "invalid_cpf_digits"},
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Confira o CPF informado e tente novamente.",
        )

    formatted_cpf = format_cpf(digits)
    cpf_hmac = compute_cpf_hmac(digits)
    norm_email = normalize_email(user_in.email)
    disposable = is_disposable_email(norm_email)
    honeypot_hit = bool((user_in.website or "").strip())

    # 3. Bloqueio de e-mails descartáveis conhecidos (se habilitado nas regras)
    if disposable and rules.block_disposable_emails:
        await record_security_event(
            db,
            event_type="register_disposable_email",
            risk_level="medium",
            risk_score=45,
            ip_address=client_ip,
            device_hash=device_hash,
            cpf_hmac=cpf_hmac,
            raw_cpf=digits,
            raw_email=norm_email,
            status="blocked",
            details={"reason": "disposable_email_domain"},
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Utilize um endereço de e-mail permanente para concluir seu cadastro.",
        )

    # 4. Classificação determinística de risco cadastral
    risk = await evaluate_registration_risk(
        db,
        client_ip=client_ip,
        device_hash=device_hash,
        cpf_hmac=cpf_hmac,
        disposable_email=disposable,
        honeypot_triggered=honeypot_hit,
        rules=rules,
    )
    if risk.should_block:
        await record_security_event(
            db,
            event_type="register_honeypot" if honeypot_hit else "register_risk_high",
            risk_level="high",
            risk_score=risk.score,
            ip_address=client_ip,
            device_hash=device_hash,
            cpf_hmac=cpf_hmac,
            raw_cpf=digits,
            raw_email=norm_email,
            status="pending_review",
            details={"reasons": risk.reasons},
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Identificamos uma atividade incomum. Aguarde alguns minutos e tente novamente.",
        )

    # 5. Prevenção de duplicidade (e-mail normalizado, CPF ou HMAC) sem enumeração
    generic_dup_msg = "Não foi possível concluir seu cadastro. Verifique os dados ou utilize a recuperação de conta."
    existing_email = (
        await db.execute(select(User).where(func.lower(func.trim(User.email)) == norm_email))
    ).scalar_one_or_none()
    existing_cpf = (
        await db.execute(
            select(User).where(or_(User.cpf == formatted_cpf, User.cpf == digits, User.cpf_hmac == cpf_hmac))
        )
    ).scalar_one_or_none()
    if existing_email or existing_cpf:
        await record_security_event(
            db,
            event_type="register_duplicate",
            risk_level="medium",
            risk_score=40,
            ip_address=client_ip,
            device_hash=device_hash,
            cpf_hmac=cpf_hmac,
            raw_cpf=digits,
            raw_email=norm_email,
            status="blocked",
            details={
                "duplicate_email": bool(existing_email),
                "duplicate_cpf": bool(existing_cpf),
            },
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=generic_dup_msg,
        )

    verified_documents = await check_presented_documents(db, user_in.presented_documents)

    # 6. Criação segura do usuário — SEMPRE role=STUDENT (previne escalonamento de privilégio!)
    user = User(
        email=norm_email,
        cpf=formatted_cpf,
        cpf_hmac=cpf_hmac,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name.strip(),
        role=UserRoleEnum.STUDENT,
        is_active=True,
        is_verified=not bool(rules.require_email_verification),
    )
    db.add(user)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=generic_dup_msg)

    preferences = UserPreference(
        user_id=user.id,
        theme="system",
        hours_per_day=3.0,
        preferred_study_mode="intermediate",
    )
    db.add(preferences)

    # 7. Proteção do período gratuito único por CPF (sobrevive à exclusão de conta via trial_cpf_ledger)
    trial_eligible = await register_trial_in_ledger(db, cpf_hmac=cpf_hmac, user_id=user.id)
    if trial_eligible:
        await access_control_service.create_single_trial_for_user(db, user.id)
        session = request.headers.get("X-Moy-Trial-Session")
        if settings.BRAND_NAME.lower() == "moy" and session:
            import hmac
            from app.models.subscription import SubscriptionEvent
            try:
                sid = uuid.UUID(session)
            except ValueError:
                sid = None
            if sid:
                key = hmac.new(settings.SECRET_KEY.encode(), sid.bytes, "sha256").hexdigest()
                if await db.scalar(select(SubscriptionEvent.id).where(
                    SubscriptionEvent.event_type == "PLG_visit",
                    SubscriptionEvent.event_metadata["session"].astext == key,
                ).limit(1)):
                    db.add(SubscriptionEvent(event_type="PLG_trial", event_metadata={"session": key}))
    else:
        await record_security_event(
            db,
            event_type="register_trial_reuse_blocked",
            risk_level="medium",
            risk_score=max(risk.score, 50),
            ip_address=client_ip,
            device_hash=device_hash,
            cpf_hmac=cpf_hmac,
            raw_cpf=digits,
            raw_email=norm_email,
            user_id=user.id,
            status="logged",
            details={"reason": "cpf_already_consumed_free_trial"},
        )

    # 8. Aceite contratual LGPD
    await record_user_acceptance(
        db,
        user.id,
        origin="register",
        verified_documents=verified_documents,
        ip_address=client_ip,
        user_agent=request.headers.get("user-agent"),
    )
    await record_consent_event(
        db,
        user.id,
        consent_type="marketing_promotional",
        granted=bool(user_in.marketing_opt_in),
        origin="register",
        purpose="Novidades, informações sobre concursos, conteúdos educacionais e ofertas do Moy IA",
    )

    await record_security_event(
        db,
        event_type="register_risk_medium" if risk.level == "medium" else "register_success",
        risk_level=risk.level,
        risk_score=risk.score,
        ip_address=client_ip,
        device_hash=device_hash,
        cpf_hmac=cpf_hmac,
        raw_cpf=digits,
        raw_email=norm_email,
        user_id=user.id,
        status="pending_review" if risk.level == "medium" else "logged",
        details={"reasons": risk.reasons, "trial_granted": trial_eligible},
    )

    await db.commit()
    await db.refresh(user)

    # 9. Envio de e-mail de confirmação (token 1-uso 24h no Redis)
    if rules.require_email_verification:
        v_token = secrets.token_urlsafe(32)
        stored = await _store_email_verify_token(v_token, str(user.id), ttl_seconds=86400)
        if stored:
            verify_url = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/verificar-email?token={v_token}"
            await asyncio.to_thread(
                send_email_verification_email,
                user.email,
                user.full_name or "Aluno",
                verify_url,
            )

    return user


@router.post("/verify-email")
async def verify_email_confirm(
    payload: VerifyEmailRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    token = (payload.token or "").strip()
    if len(token) < 16:
        raise HTTPException(status_code=400, detail="Link de confirmação inválido ou expirado.")

    uid_str = await _consume_email_verify_token(token)
    if not uid_str:
        raise HTTPException(
            status_code=400,
            detail="Este link de confirmação expirou ou já foi utilizado. Solicite um novo na plataforma.",
        )

    try:
        user_uuid = uuid.UUID(uid_str)
    except Exception:
        raise HTTPException(status_code=400, detail="Token de confirmação inválido.")

    user = (await db.execute(select(User).where(User.id == user_uuid))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Conta não encontrada.")

    user.is_verified = True
    await record_security_event(
        db,
        event_type="email_verified",
        risk_level="low",
        risk_score=0,
        ip_address=extract_trusted_client_ip(request),
        cpf_hmac=user.cpf_hmac,
        raw_cpf=user.cpf,
        raw_email=user.email,
        user_id=user.id,
        status="logged",
    )
    await db.commit()
    return {"message": "E-mail confirmado com sucesso! Todas as ferramentas de estudo estão liberadas."}


@router.post("/resend-verification")
async def resend_email_verification(
    request: Request,
    current_user: User = Depends(get_current_user),
):
    if current_user.is_verified:
        return {"message": "Seu e-mail já está confirmado."}
    v_token = secrets.token_urlsafe(32)
    stored = await _store_email_verify_token(v_token, str(current_user.id), ttl_seconds=86400)
    if stored:
        verify_url = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/verificar-email?token={v_token}"
        await asyncio.to_thread(
            send_email_verification_email,
            current_user.email,
            current_user.full_name or "Aluno",
            verify_url,
        )
    return {"message": "Enviamos um novo link de confirmação para o seu e-mail. Verifique também a caixa de spam."}


class ResetPasswordConfirmRequest(BaseModel):
    token: str
    new_password: str


async def _store_reset_token(token: str, user_id: str, ttl_seconds: int = 1800) -> bool:
    redis_url = os.getenv("REDIS_URL") or getattr(settings, "REDIS_URL", "")
    if not redis_url:
        return False
    try:
        import redis.asyncio as aioredis
        client = aioredis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2.0, socket_timeout=2.0)
        await client.setex(f"olivio:pwdreset:{token}", ttl_seconds, user_id)
        await client.aclose()
        return True
    except Exception:
        return False


async def _consume_reset_token(token: str):
    redis_url = os.getenv("REDIS_URL") or getattr(settings, "REDIS_URL", "")
    if not redis_url:
        return None
    try:
        import redis.asyncio as aioredis
        client = aioredis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2.0, socket_timeout=2.0)
        key = f"olivio:pwdreset:{token}"
        uid = await client.get(key)
        if uid:
            await client.delete(key)
        await client.aclose()
        return uid
    except Exception:
        return None


@router.post("/forgot-password-cpf", response_model=ForgotPasswordCpfResponse)
async def forgot_password_by_cpf(
    payload: ForgotPasswordCpfRequest,
    db: AsyncSession = Depends(get_db),
):
    digits = re.sub(r"\D", "", payload.cpf or "")
    if len(digits) != 11:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Informe um CPF válido no formato xxx.xxx.xxx-xx.",
        )

    formatted_cpf = normalize_cpf(digits)
    result = await db.execute(
        select(User).where(or_(User.cpf == formatted_cpf, User.cpf == digits))
    )
    user = result.scalar_one_or_none()

    if user and user.email:
        token = secrets.token_urlsafe(32)
        stored = await _store_reset_token(token, str(user.id), ttl_seconds=1800)
        if stored:
            reset_url = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/redefinir-senha?token={token}"
            await asyncio.to_thread(
                send_password_reset_email,
                user.email,
                user.full_name or "Aluno",
                reset_url,
            )
        return ForgotPasswordCpfResponse(
            masked_email=mask_email_address(user.email),
            message="Enviamos um link de redefinição de senha para o e-mail cadastrado. Verifique também sua caixa de spam.",
        )

    return ForgotPasswordCpfResponse(
        masked_email="",
        message="Se o CPF informado estiver cadastrado, enviaremos as instruções de recuperação para o e-mail vinculado.",
    )


@router.post("/reset-password")
async def reset_password_confirm(
    payload: ResetPasswordConfirmRequest,
    db: AsyncSession = Depends(get_db),
):
    token = (payload.token or "").strip()
    new_password = (payload.new_password or "").strip()
    if len(token) < 16:
        raise HTTPException(status_code=400, detail="Link de redefinição inválido ou expirado.")
    if len(new_password) < 8:
        raise HTTPException(status_code=400, detail="A nova senha deve ter pelo menos 8 caracteres.")

    user_id_str = await _consume_reset_token(token)
    if not user_id_str:
        raise HTTPException(
            status_code=400,
            detail="Este link de redefinição expirou ou já foi utilizado. Solicite um novo na tela de login.",
        )

    try:
        user_uuid = uuid.UUID(user_id_str)
    except Exception:
        raise HTTPException(status_code=400, detail="Token de redefinição inválido.")

    res = await db.execute(select(User).where(User.id == user_uuid))
    user = res.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Conta não encontrada.")

    user.hashed_password = get_password_hash(new_password)
    await db.commit()
    return {"message": "Senha redefinida com sucesso! Você já pode entrar com sua nova senha."}


async def _find_user_by_identifier(db: AsyncSession, identifier: str):
    clean = identifier.strip()
    res = await db.execute(
        select(User).where(
            or_(
                User.email.ilike(clean),
                User.cpf == normalize_cpf(clean),
            )
        )
    )
    return res.scalar_one_or_none()


@router.post("/login", response_model=Token)
async def login(
    response: Response,
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: AsyncSession = Depends(get_db),
):
    user = await _find_user_by_identifier(db, form_data.username)

    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário/E-mail ou senha incorretos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Conta desativada."
        )

    long_exp = timedelta(days=30)
    access_token = create_access_token(subject=user.id, expires_delta=long_exp)
    refresh_token = create_refresh_token(subject=user.id)

    from app.core.csrf_protection import set_csrf_cookie, set_student_session_cookie
    set_student_session_cookie(response, access_token)
    set_csrf_cookie(response, str(user.id))
    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=30 * 24 * 3600,
    )


@router.post("/login/json", response_model=Token)
async def login_json(
    response: Response,
    login_data: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    user = await _find_user_by_identifier(db, login_data.email)

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário/E-mail ou senha incorretos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Conta desativada."
        )

    long_exp = timedelta(days=30)
    access_token = create_access_token(subject=user.id, expires_delta=long_exp)
    refresh_token = create_refresh_token(subject=user.id)

    from app.core.csrf_protection import set_csrf_cookie, set_student_session_cookie
    set_student_session_cookie(response, access_token)
    set_csrf_cookie(response, str(user.id))
    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=30 * 24 * 3600,
    )


class AdminLoginRequest(BaseModel):
    email: str
    password: str


@router.post("/admin/login", response_model=Token, summary="Autenticação Isolada do Console Gerencial (/gestao)")
async def admin_login_json(
    login_data: AdminLoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Autentica exclusivamente administradores autorizados emitindo sessão revogável (cookie HttpOnly + Bearer)."""
    from app.models.admin_audit import AdminAuditLog
    from app.models.control_center import AdminSession
    from app.services.admin_rbac import (
        ADMIN_COOKIE_NAME,
        is_cookie_secure,
        resolve_admin_rbac_role,
    )

    ident = login_data.email.strip()
    user = await _find_user_by_identifier(db, ident)
    if not user and "@" not in ident:
        user = await _find_user_by_identifier(db, f"{ident}@{settings.ADMIN_LOGIN_DOMAIN}")
    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciais administrativas inválidas.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Conta administrativa desativada.",
        )

    user_role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if user_role_str != UserRoleEnum.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores autorizados.",
        )

    now = datetime.now(timezone.utc)
    admin_ttl_hours = int(getattr(settings, 'ADMIN_SESSION_TTL_HOURS', 8))
    admin_ttl_seconds = admin_ttl_hours * 3600
    admin_exp = timedelta(hours=admin_ttl_hours)
    jti = uuid.uuid4().hex
    rbac_role = await resolve_admin_rbac_role(db, user)

    access_token = create_access_token(
        subject=user.id,
        expires_delta=admin_exp,
        extra_claims={"scope": "admin", "jti": jti, "rbac_role": rbac_role},
    )
    refresh_token = create_refresh_token(subject=user.id)

    ip_addr = request.client.host if request.client else None
    ua = (request.headers.get("user-agent") or "")[:250] or None

    admin_sess = AdminSession(
        jti=jti,
        user_id=user.id,
        rbac_role=rbac_role,
        ip_address=ip_addr,
        user_agent=ua,
        mfa_verified=False,
        created_at=now,
        last_seen_at=now,
        expires_at=now + admin_exp,
    )
    db.add(admin_sess)
    db.add(
        AdminAuditLog(
            admin_user_id=user.id,
            admin_email=user.email,
            action="admin_login",
            target_type="session",
            target_id=jti,
            details_json={"scope": "admin", "rbac_role": rbac_role, "ttl_hours": admin_ttl_hours},
            ip_address=ip_addr,
        )
    )
    await db.commit()

    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value=access_token,
        max_age=admin_ttl_seconds,
        httponly=True,
        secure=is_cookie_secure(),
        samesite="lax",
        path="/",
    )
    from app.core.csrf_protection import set_csrf_cookie
    set_csrf_cookie(response, str(user.id), max_age=admin_ttl_seconds)

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=admin_ttl_seconds,
    )


@router.post("/admin/logout", summary="Encerrar e revogar sessão administrativa no servidor")
async def admin_logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    from app.models.admin_audit import AdminAuditLog
    from app.services.admin_rbac import (
        ADMIN_COOKIE_NAME,
        get_current_admin_context,
        is_cookie_secure,
    )

    revoked_jti = None
    try:
        ctx = await get_current_admin_context(request=request, db=db)
        now = datetime.now(timezone.utc)
        if ctx.session and ctx.session.revoked_at is None:
            ctx.session.revoked_at = now
            ctx.session.revoked_reason = "user_logout"
            revoked_jti = ctx.session.jti
        db.add(
            AdminAuditLog(
                admin_user_id=ctx.user.id,
                admin_email=ctx.user.email,
                action="admin_logout",
                target_type="session",
                target_id=revoked_jti or str(ctx.user.id),
                details_json={"revoked": bool(revoked_jti)},
                ip_address=request.client.host if request.client else None,
            )
        )
        await db.commit()
    except HTTPException:
        pass

    response.delete_cookie(
        key=ADMIN_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=is_cookie_secure(),
        samesite="lax",
    )
    return {"status": "logged_out", "revoked_jti": revoked_jti}


@router.get("/admin/me", summary="Perfil, papel RBAC e permissões da sessão administrativa atual")
async def admin_me(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import func as sa_func
    from app.models.control_center import AdminSession
    from app.services.admin_rbac import RBAC_ROLES, get_current_admin_context

    ctx = await get_current_admin_context(request=request, db=db)
    now = datetime.now(timezone.utc)
    active_sessions = (
        await db.execute(
            select(sa_func.count(AdminSession.id)).where(
                AdminSession.user_id == ctx.user.id,
                AdminSession.revoked_at.is_(None),
                AdminSession.expires_at > now,
            )
        )
    ).scalar_one()

    role_meta = RBAC_ROLES.get(ctx.rbac_role, RBAC_ROLES["readonly"])
    return {
        "id": str(ctx.user.id),
        "full_name": ctx.user.full_name,
        "email": ctx.user.email,
        "rbac_role": ctx.rbac_role,
        "rbac_role_label": role_meta["label"],
        "permissions": sorted(ctx.permissions),
        "session_id": str(ctx.session.id) if ctx.session else None,
        "expires_at": ctx.session.expires_at.isoformat() if ctx.session else None,
        "active_sessions_count": int(active_sessions),
        "mfa_verified": bool(getattr(ctx.session, "mfa_verified", False)) if ctx.session else False,
    }


@router.post("/admin/sessions/{session_id}/revoke", summary="Revogar sessão administrativa específica")
async def admin_revoke_session(
    session_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    from app.models.admin_audit import AdminAuditLog
    from app.models.control_center import AdminSession
    from app.services.admin_rbac import enforce_admin_mfa_verified, get_current_admin_context

    ctx = await get_current_admin_context(request=request, db=db)
    enforce_admin_mfa_verified(ctx.session)
    sess = (
        await db.execute(select(AdminSession).where(AdminSession.id == session_id))
    ).scalar_one_or_none()
    if not sess:
        raise HTTPException(status_code=404, detail="Sessão administrativa não encontrada.")
    if sess.user_id != ctx.user.id and "security:write" not in ctx.permissions:
        raise HTTPException(status_code=403, detail="Sem permissão para revogar sessão de outro administrador.")

    sess.revoked_at = datetime.now(timezone.utc)
    sess.revoked_reason = f"revoked_by:{ctx.user.email}"
    db.add(
        AdminAuditLog(
            admin_user_id=ctx.user.id,
            admin_email=ctx.user.email,
            action="admin_session_revoked",
            target_type="session",
            target_id=str(sess.id),
            details_json={"target_user_id": str(sess.user_id), "jti": sess.jti},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()
    return {"status": "revoked", "session_id": str(sess.id)}


@router.get("/me", response_model=UserRead)
async def get_current_user_profile(
    current_user: Annotated[User, Depends(get_current_user)],
):
    return current_user


# =============================================================================
# B1 — LOGOUT ESTUDANTE (COOKIES HTTPONLY) E MFA ADMINISTRATIVO (TOTP + RECOVERY)
from app.services.admin_rbac import AdminContext, get_current_admin_context


# =============================================================================

@router.post("/logout", summary="Encerrar sessão do estudante e limpar cookies HttpOnly/CSRF")
async def student_logout(response: Response):
    from app.core.csrf_protection import clear_auth_cookies
    clear_auth_cookies(response)
    return {"status": "ok"}


@router.post("/admin/mfa/setup", summary="Gerar segredo TOTP criptografado e URI otpauth para o administrador")
async def admin_mfa_setup(
    ctx: Annotated["AdminContext", Depends(get_current_admin_context)],
    db: AsyncSession = Depends(get_db),
):
    from app.services.admin_mfa_service import (
        AdminMfaCredential,
        build_otpauth_uri,
        encrypt_totp_secret,
        generate_totp_secret,
        get_admin_mfa_credential,
    )
    cred = await get_admin_mfa_credential(db, ctx.user.id)
    if cred and cred.is_enabled:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="MFA já está ativo para esta conta administrativa. Revogue antes de reconfigurar.",
        )
    secret = generate_totp_secret()
    enc = encrypt_totp_secret(secret)
    if cred:
        cred.encrypted_secret = enc
        cred.is_enabled = False
        cred.failed_attempts = 0
        cred.locked_until = None
    else:
        cred = AdminMfaCredential(
            id=uuid.uuid4(),
            user_id=ctx.user.id,
            encrypted_secret=enc,
            is_enabled=False,
        )
        db.add(cred)
    await db.commit()
    return {
        "mfa_enabled": False,
        "otpauth_uri": build_otpauth_uri(ctx.user.email, secret),
        "secret": secret,
        "manual_entry_key": secret,
        "issuer": "MOY Gestao",
        "period_seconds": 30,
        "digits": 6,
    }


@router.post("/admin/mfa/confirm", summary="Confirmar TOTP inicial, ativar MFA e emitir códigos de recuperação")
async def admin_mfa_confirm(
    payload: dict,
    response: Response,
    ctx: Annotated["AdminContext", Depends(get_current_admin_context)],
    db: AsyncSession = Depends(get_db),
):
    from app.core.csrf_protection import set_csrf_cookie
    from app.services.admin_mfa_service import (
        check_mfa_lockout,
        decrypt_totp_secret,
        generate_recovery_codes,
        get_admin_mfa_credential,
        record_mfa_failure,
        record_mfa_success,
        verify_totp_code,
    )
    code = str(payload.get("code") or "").strip()
    cred = await get_admin_mfa_credential(db, ctx.user.id)
    if not cred:
        raise HTTPException(status_code=400, detail="Execute /auth/admin/mfa/setup antes de confirmar.")
    locked, rem = check_mfa_lockout(cred)
    if locked:
        raise HTTPException(status_code=429, detail=f"MFA temporariamente bloqueado. Tente em {rem}s.")

    secret = decrypt_totp_secret(cred.encrypted_secret)
    ok, matched_step, reason = verify_totp_code(secret, code, last_totp_step=cred.last_totp_step)
    if not ok:
        record_mfa_failure(cred)
        await db.commit()
        raise HTTPException(status_code=401, detail=f"Código TOTP inválido ({reason}).")

    plain_codes, hashed_codes = generate_recovery_codes(8)
    now = datetime.now(timezone.utc)
    cred.is_enabled = True
    cred.confirmed_at = now
    cred.recovery_codes_hashes = hashed_codes
    record_mfa_success(cred, matched_step=matched_step)
    if ctx.session:
        ctx.session.mfa_verified = True
        if hasattr(ctx.session, "mfa_verified_at"):
            ctx.session.mfa_verified_at = now
    await db.commit()
    set_csrf_cookie(response, str(ctx.user.id))
    return {
        "mfa_enabled": True,
        "mfa_verified": True,
        "recovery_codes": plain_codes,
        "warning": "Guarde os 8 códigos de recuperação em local seguro. Eles não serão exibidos novamente.",
    }


@router.post("/admin/mfa/verify", summary="Validar segundo fator TOTP na sessão administrativa atual")
async def admin_mfa_verify(
    payload: dict,
    response: Response,
    ctx: Annotated["AdminContext", Depends(get_current_admin_context)],
    db: AsyncSession = Depends(get_db),
):
    from app.core.csrf_protection import set_csrf_cookie
    from app.services.admin_mfa_service import (
        check_mfa_lockout,
        decrypt_totp_secret,
        get_admin_mfa_credential,
        record_mfa_failure,
        record_mfa_success,
        verify_totp_code,
    )
    code = str(payload.get("code") or "").strip()
    cred = await get_admin_mfa_credential(db, ctx.user.id)
    if not cred or not cred.is_enabled:
        raise HTTPException(status_code=400, detail="MFA ainda não configurado para esta conta.")
    locked, rem = check_mfa_lockout(cred)
    if locked:
        raise HTTPException(status_code=429, detail=f"MFA temporariamente bloqueado. Tente em {rem}s.")

    secret = decrypt_totp_secret(cred.encrypted_secret)
    ok, matched_step, reason = verify_totp_code(secret, code, last_totp_step=cred.last_totp_step)
    if not ok:
        record_mfa_failure(cred)
        await db.commit()
        raise HTTPException(status_code=401, detail=f"Código TOTP inválido ou reutilizado ({reason}).")

    now = datetime.now(timezone.utc)
    record_mfa_success(cred, matched_step=matched_step)
    if ctx.session:
        ctx.session.mfa_verified = True
        if hasattr(ctx.session, "mfa_verified_at"):
            ctx.session.mfa_verified_at = now
    await db.commit()
    set_csrf_cookie(response, str(ctx.user.id))
    return {"mfa_verified": True, "verified_at": now.isoformat()}


@router.post("/admin/mfa/recover", summary="Recuperação administrativa auditada com código de uso único")
async def admin_mfa_recover(
    payload: dict,
    response: Response,
    ctx: Annotated["AdminContext", Depends(get_current_admin_context)],
    db: AsyncSession = Depends(get_db),
):
    from app.core.csrf_protection import set_csrf_cookie
    from app.services.admin_mfa_service import (
        check_mfa_lockout,
        get_admin_mfa_credential,
        record_mfa_failure,
        record_mfa_success,
        verify_and_consume_recovery_code,
    )
    code = str(payload.get("recovery_code") or "").strip()
    cred = await get_admin_mfa_credential(db, ctx.user.id)
    if not cred or not cred.is_enabled:
        raise HTTPException(status_code=400, detail="MFA não ativo para esta conta.")
    locked, rem = check_mfa_lockout(cred)
    if locked:
        raise HTTPException(status_code=429, detail=f"MFA temporariamente bloqueado. Tente em {rem}s.")

    ok, remaining = verify_and_consume_recovery_code(code, list(cred.recovery_codes_hashes or []))
    if not ok:
        record_mfa_failure(cred)
        await db.commit()
        raise HTTPException(status_code=401, detail="Código de recuperação inválido ou já utilizado.")

    now = datetime.now(timezone.utc)
    cred.recovery_codes_hashes = remaining
    record_mfa_success(cred)
    if ctx.session:
        ctx.session.mfa_verified = True
        if hasattr(ctx.session, "mfa_verified_at"):
            ctx.session.mfa_verified_at = now
    await db.commit()
    set_csrf_cookie(response, str(ctx.user.id))
    return {"mfa_verified": True, "remaining_recovery_codes": len(remaining)}
