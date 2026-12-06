import asyncio
import os
import secrets
import uuid
from pydantic import BaseModel
from datetime import timedelta
import re
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select, or_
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
from app.services.email_service import send_password_reset_email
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


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: UserCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    from app.services.privacy_service import record_consent_event, record_user_acceptance

    if not user_in.accepted_terms:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="É obrigatório ler e aceitar os Termos de Uso para concluir o cadastro.",
        )

    result = await db.execute(select(User).where(User.email == user_in.email))
    existing_user = result.scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe um usuário cadastrado com este e-mail.",
        )

    formatted_cpf = None
    if user_in.cpf:
        digits = re.sub(r"\D", "", user_in.cpf)
        if len(digits) != 11:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="CPF inválido. Informe os 11 dígitos.",
            )
        formatted_cpf = normalize_cpf(digits)
        cpf_check = await db.execute(
            select(User).where(or_(User.cpf == formatted_cpf, User.cpf == digits))
        )
        if cpf_check.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Já existe um usuário cadastrado com este CPF.",
            )

    user = User(
        email=user_in.email,
        cpf=formatted_cpf,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role=user_in.role,
        is_active=True,
    )
    db.add(user)
    await db.flush()

    preferences = UserPreference(
        user_id=user.id,
        theme="system",
        hours_per_day=3.0,
        preferred_study_mode="intermediate",
    )
    db.add(preferences)

    # Concede o período gratuito único de exatamente 168 horas (7 dias em UTC)
    await access_control_service.create_single_trial_for_user(db, user.id)

    # Registra aceite contratual dos Termos, ciência da Política e escolha opcional de marketing
    client_ip = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else None)
    await record_user_acceptance(
        db,
        user.id,
        origin="register",
        ip_address=client_ip,
        user_agent=request.headers.get("user-agent"),
    )
    await record_consent_event(
        db,
        user.id,
        consent_type="marketing_promotional",
        granted=bool(user_in.marketing_opt_in),
        origin="register",
        purpose="Novidades, informações sobre concursos, conteúdos educacionais e ofertas do Olívio AI",
    )

    await db.commit()
    await db.refresh(user)
    return user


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
            reset_url = f"https://olivio.com.br/redefinir-senha?token={token}"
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

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=30 * 24 * 3600,
    )


@router.post("/login/json", response_model=Token)
async def login_json(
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
    db: AsyncSession = Depends(get_db),
):
    """Autentica exclusivamente administradores autorizados emitindo JWT com TTL de 8h e scope=admin."""
    from app.models.admin_audit import AdminAuditLog

    ident = login_data.email.strip()
    user = await _find_user_by_identifier(db, ident)
    if not user and "@" not in ident:
        user = await _find_user_by_identifier(db, f"{ident}@olivio.com.br")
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

    admin_exp = timedelta(hours=8)
    access_token = create_access_token(
        subject=user.id,
        expires_delta=admin_exp,
        extra_claims={"scope": "admin"},
    )
    refresh_token = create_refresh_token(subject=user.id)

    db.add(
        AdminAuditLog(
            admin_user_id=user.id,
            admin_email=user.email,
            action="admin_login",
            target_type="session",
            target_id=str(user.id),
            details_json={"scope": "admin", "ttl_hours": 8},
            ip_address=request.client.host if request.client else None,
        )
    )
    await db.commit()

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=8 * 3600,
    )


@router.get("/me", response_model=UserRead)
async def get_current_user_profile(
    current_user: Annotated[User, Depends(get_current_user)],
):
    return current_user
