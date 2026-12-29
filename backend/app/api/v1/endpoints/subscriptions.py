from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.admin_rbac import require_admin_user
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.subscription import (
    AIUsageQuotaConfig,
    AccessEntitlement,
    AccessStateEnum,
    Subscription,
    SubscriptionEvent,
    SubscriptionPlan,
)
from app.models.user import User, UserRoleEnum
from app.services.access_control import access_control_service, payment_provider
from app.services.entitlement_service import entitlement_service, PLAN_TIERS, public_plan_benefits
from app.services.plan_pricing import card_checkout_available, PIX_DISCOUNT_PERCENTAGES, pix_price_cents
from app.services.contracts_service import get_active_contract_version

router = APIRouter()


class PublicPlanRead(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    duration_months: int
    price_cents: int
    price_formatted: str
    monthly_equivalent_formatted: str
    currency: str
    is_active: bool
    checkout_enabled: bool
    card_checkout_enabled: bool = False
    status_label: str = "EM BREVE"
    badge_text: Optional[str] = None
    # Campos PIX com desconto
    pix_discount_percentage: int = 0
    pix_price_cents: int = 0
    pix_price_formatted: str = ""
    pix_label: str = ""
    payment_provider: str = "abacatepay"
    benefits: List[str] = Field(default_factory=list)


class PixEligibilityResponse(BaseModel):
    eligible: bool
    discount_percentage: int
    original_price_cents: int
    discounted_price_cents: int
    plan_code: str


class PixCheckoutRequest(BaseModel):
    plan_code: str
    cpf: str


class PlanAdminUpdateRequest(BaseModel):
    price_cents: Optional[int] = Field(None, ge=100)
    is_active: Optional[bool] = None
    badge_text: Optional[str] = None


class AdminGrantAccessRequest(BaseModel):
    days: int = Field(default=30, ge=1, le=3650)
    reason: str = Field(default="Concessão manual pelo administrador", max_length=255)
    plan_code: str = Field(default="ANUAL", max_length=50)


class QuotaConfigUpdateRequest(BaseModel):
    max_ai_requests_per_day: Optional[int] = Field(None, ge=1)
    max_questions_generated: Optional[int] = Field(None, ge=1)
    max_simulated_exams: Optional[int] = Field(None, ge=1)
    max_documents_processed: Optional[int] = Field(None, ge=1)
    max_upload_size_mb: Optional[int] = Field(None, ge=1)
    is_enforced: Optional[bool] = None


def _format_brl(cents: int) -> str:
    val = cents / 100.0
    s = f"{val:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {s}"


def _require_admin_user(user: User) -> None:
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role_str != "admin" and user.role != UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores autorizados.",
        )





@router.get("/public/plans", response_model=List[PublicPlanRead])
async def get_public_plans(
    db: AsyncSession = Depends(get_db),
):
    """
    Endpoint para a homepage e páginas públicas de planos.
    Retorna os planos comerciais ativos com preços totais, equivalência mensal e desconto PIX AbacatePay.
    """
    if not settings.PUBLIC_PRICING_ENABLED:
        return []

    await access_control_service.ensure_initial_plans_and_quotas(db)

    stmt = (
        select(SubscriptionPlan)
        .where(SubscriptionPlan.is_active == True)
        .order_by(SubscriptionPlan.duration_months.asc())
    )
    plans = (await db.execute(stmt)).scalars().all()

    checkout_enabled = settings.CHECKOUT_ENABLED and settings.PAYMENTS_ENABLED
    if settings.BRAND_NAME.strip().casefold() == "moy" and checkout_enabled:
        try:
            checkout_enabled = bool(settings.MOY_CONTRACT_ACTIVE)
            await get_active_contract_version(db)
        except Exception:
            # Sem versão MOY publicada e ativa, nenhuma interface deve anunciar checkout.
            checkout_enabled = False

    out: List[PublicPlanRead] = []
    for p in plans:
        monthly_cents = round(p.price_cents / max(1, p.duration_months))
        disc_pct = PIX_DISCOUNT_PERCENTAGES.get(p.code, 0)
        pix_price = pix_price_cents(p.code, p.price_cents) if disc_pct else p.price_cents
        pix_label = f"PIX com {disc_pct}% OFF" if disc_pct else "Pagar com PIX"
        out.append(
            PublicPlanRead(
                id=p.id,
                code=p.code,
                name=p.name,
                duration_months=p.duration_months,
                price_cents=p.price_cents,
                price_formatted=_format_brl(p.price_cents),
                monthly_equivalent_formatted=_format_brl(monthly_cents),
                currency=p.currency,
                is_active=p.is_active,
                checkout_enabled=checkout_enabled,
                card_checkout_enabled=checkout_enabled and card_checkout_available(settings),
                status_label=pix_label if checkout_enabled else "EM BREVE",
                badge_text=p.badge_text,
                pix_discount_percentage=disc_pct,
                pix_price_cents=pix_price,
                pix_price_formatted=_format_brl(pix_price),
                pix_label=pix_label,
                payment_provider=settings.PAYMENT_PROVIDER,
                benefits=public_plan_benefits(p.code),
            )
        )
    return out


@router.get("/access-status")
async def get_my_access_status(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Retorna apenas o status neutro de acesso do aluno autenticado (dias restantes do teste gratuito
    ou indicação de período gratuito concluído), SEM retornar planos, preços ou links de pagamento.
    """
    access_info = await access_control_service.evaluate_user_access(db, current_user)
    return {
        "user_id": str(current_user.id),
        "email": current_user.email,
        "role": current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role),
        **access_info,
    }


@router.post("/checkout/{plan_code}")
async def create_abacatepay_checkout(
    plan_code: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Cria cobrança PIX transparente na AbacatePay com o valor calculado do plano persistido.
    """
    if settings.BRAND_NAME.strip().casefold() == "moy":
        raise HTTPException(403, detail={"code":"MOY_CONTRACT_ACCEPTANCE_REQUIRED"})
    return await payment_provider.create_checkout_session(db, current_user.id, plan_code)


@router.get("/pix/eligibility", response_model=PixEligibilityResponse)
async def check_pix_eligibility(
    cpf: str = Query(..., description="CPF do usuário (com ou sem formatação)"),
    plan_code: str = Query(..., description="Código do plano: TRIMESTRAL, SEMESTRAL ou ANUAL"),
    db: AsyncSession = Depends(get_db),
):
    """
    Verifica se o CPF informado tem direito ao desconto PIX (1 uso por CPF em toda a plataforma).
    """
    if not settings.PAYMENTS_ENABLED:
        raise HTTPException(status_code=503, detail="Pagamentos indisponíveis.")
    if plan_code.upper() not in ("TRIMESTRAL", "SEMESTRAL", "ANUAL"):
        raise HTTPException(status_code=400, detail="Plano inválido.")

    result = await payment_provider.check_pix_discount_eligibility(
        db, None, cpf, plan_code.upper()
    )
    return PixEligibilityResponse(plan_code=plan_code.upper(), **result)


@router.post("/pix/checkout")
async def create_pix_checkout(
    body: PixCheckoutRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Cria cobrança PIX transparente na AbacatePay (API v2) para o plano solicitado.
    - Aplica desconto progressivo (5%/8%/10%) na primeira vez que o CPF usa PIX.
    - Retorna QR Code Base64 e Pix Copia e Cola (brCode).
    - Registra a cobrança na tabela pix_discount_usages.
    """
    if not settings.PAYMENTS_ENABLED or not settings.CHECKOUT_ENABLED:
        raise HTTPException(status_code=503, detail="Pagamentos indisponíveis.")
    if settings.BRAND_NAME.strip().casefold() == "moy":
        raise HTTPException(
            status_code=403,
            detail={"code": "MOY_CONTRACT_ACCEPTANCE_REQUIRED", "message": "A contratação MOY deve iniciar pelo fluxo autenticado de apresentação e aceite do contrato."},
        )
    if body.plan_code.upper() not in ("TRIMESTRAL", "SEMESTRAL", "ANUAL"):
        raise HTTPException(status_code=400, detail="Plano inválido.")

    clean_cpf = body.cpf.replace(".", "").replace("-", "").strip()
    if len(clean_cpf) != 11:
        raise HTTPException(status_code=422, detail="CPF inválido. Informe 11 dígitos.")

    u_res = await db.execute(select(User).where(User.cpf == clean_cpf))
    matched_user = u_res.scalar_one_or_none()
    user_id = matched_user.id if matched_user else None

    result = await payment_provider.create_pix_payment(
        db, user_id, clean_cpf, body.plan_code.upper()
    )
    return result


async def _require_admin_finance_context(request: Request, db: AsyncSession, current_user: User) -> None:
    """Toda consulta intercontas exige sessão administrativa real, MFA e finance:read."""
    from app.services.admin_rbac import (
        enforce_admin_mfa_verified,
        get_current_admin_context,
    )

    if current_user.role != UserRoleEnum.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso negado a esta cobrança PIX.")
    ctx = await get_current_admin_context(request, db)
    enforce_admin_mfa_verified(ctx.session)
    if "finance:read" not in ctx.permissions:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Permissão finance:read obrigatória para consulta intercontas.",
        )
    if ctx.user.id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sessão administrativa divergente.")


@router.get("/pix/status/{payment_id}")
async def check_pix_payment_status(
    payment_id: str,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Consulta status em tempo real de uma cobrança PIX na AbacatePay e sincroniza estados terminais não pagos."""
    # Garante isolamento entre contas: usuário comum só consulta cobranças próprias.
    # Consulta intercontas só é permitida com sessão administrativa + MFA + finance:read.
    owner_row = (
        await db.execute(
            sa_text(
                "SELECT user_id FROM pix_discount_usages WHERE provider_payment_id = :pid "
                "UNION ALL "
                "SELECT user_id FROM customer_contracts WHERE external_payment_id = :pid "
                "UNION ALL "
                "SELECT user_id FROM subscriptions WHERE external_payment_id = :pid "
                "LIMIT 1"
            ),
            {"pid": payment_id},
        )
    ).mappings().first()
    is_owner = bool(owner_row and str(owner_row["user_id"]) == str(current_user.id))
    if not is_owner:
        if not owner_row and current_user.role != UserRoleEnum.ADMIN:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cobrança PIX não encontrada.")
        await _require_admin_finance_context(request, db, current_user)

    result = await payment_provider.check_transparent_status(payment_id)
    raw_status = str(
        (result.get("data") or {}).get("status")
        if isinstance(result, dict) and isinstance(result.get("data"), dict)
        else (result.get("status") if isinstance(result, dict) else "")
    ).strip().upper()
    if raw_status in ("EXPIRED", "FAILED", "CANCELLED"):
        await db.execute(
            sa_text(
                "UPDATE pix_discount_usages SET status = :st, updated_at = NOW() "
                "WHERE provider_payment_id = :pid AND status = 'PENDING'"
            ),
            {"st": raw_status, "pid": payment_id},
        )
        await db.execute(
            sa_text(
                "UPDATE customer_contracts SET payment_status = :st, updated_at = NOW() "
                "WHERE external_payment_id = :pid AND payment_status = 'pending'"
            ),
            {"st": raw_status.lower(), "pid": payment_id},
        )
        db.add(SubscriptionEvent(
            user_id=current_user.id,
            event_type=f"ABACATEPAY_STATUS_{raw_status}",
            event_metadata={"payment_id": payment_id, "source": "polling"},
        ))
        await db.commit()
    return result


# ==============================================================================
# ROTAS DO PAINEL ADMINISTRATIVO (RESTRITAS A ADMIN)
# ==============================================================================

@router.get("/admin/overview")
async def get_admin_access_overview(
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:read"))],
    db: AsyncSession = Depends(get_db),
    search: Optional[str] = Query(default=None),
):
    """
    Painel Administrativo de Controle de Usuários, Trials de 7 dias,
    Planos da Homepage, Limites de Consumo de IA e Histórico de Eventos.
    """
    _require_admin_user(current_user)
    await access_control_service.ensure_initial_plans_and_quotas(db)

    users_stmt = select(User).order_by(User.created_at.desc())
    if search and search.strip():
        s = f"%{search.strip()}%"
        users_stmt = users_stmt.where(
            or_(User.email.ilike(s), User.full_name.ilike(s), User.cpf.ilike(s))
        )
    users = list((await db.execute(users_stmt)).scalars().all())

    users_list = []
    counts = {
        "total_users": len(users),
        "trial_active": 0,
        "trial_expired": 0,
        "admin_granted": 0,
        "subscription_active": 0,
        "subscription_expired": 0,
        "access_blocked": 0,
    }

    for u in users:
        info = await access_control_service.evaluate_user_access(db, u)
        st = info["state"]
        if st == AccessStateEnum.TRIAL_ACTIVE.value:
            counts["trial_active"] += 1
        elif st == AccessStateEnum.TRIAL_EXPIRED.value:
            counts["trial_expired"] += 1
        elif st == AccessStateEnum.ACCESS_GRANTED_ADMIN.value:
            counts["admin_granted"] += 1
        elif st == AccessStateEnum.SUBSCRIPTION_ACTIVE.value:
            counts["subscription_active"] += 1
        elif st == AccessStateEnum.SUBSCRIPTION_EXPIRED.value:
            counts["subscription_expired"] += 1
        elif st == AccessStateEnum.ACCESS_BLOCKED.value:
            counts["access_blocked"] += 1

        users_list.append(
            {
                "id": str(u.id),
                "full_name": u.full_name,
                "email": u.email,
                "cpf": u.cpf,
                "role": u.role.value if hasattr(u.role, "value") else str(u.role),
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "access_state": st,
                "has_access": info["has_access"],
                "starts_at": info["starts_at"],
                "expires_at": info["expires_at"],
                "days_remaining": info["days_remaining"],
                "hours_remaining": info["hours_remaining"],
            }
        )

    plans_stmt = select(SubscriptionPlan).order_by(SubscriptionPlan.duration_months.asc())
    plans = list((await db.execute(plans_stmt)).scalars().all())
    plans_out = [
        {
            "id": str(p.id),
            "code": p.code,
            "name": p.name,
            "duration_months": p.duration_months,
            "price_cents": p.price_cents,
            "price_formatted": _format_brl(p.price_cents),
            "monthly_equivalent_formatted": _format_brl(round(p.price_cents / max(1, p.duration_months))),
            "is_active": p.is_active,
            "checkout_enabled": False,
            "badge_text": p.badge_text,
            "benefits": public_plan_benefits(p.code),
        }
        for p in plans
    ]

    events_stmt = (
        select(SubscriptionEvent)
        .order_by(SubscriptionEvent.created_at.desc())
        .limit(40)
    )
    events = list((await db.execute(events_stmt)).scalars().all())
    events_out = [
        {
            "id": str(ev.id),
            "user_id": str(ev.user_id) if ev.user_id else None,
            "event_type": ev.event_type,
            "metadata": ev.event_metadata,
            "created_at": ev.created_at.isoformat(),
        }
        for ev in events
    ]

    quota_cfg = (
        await db.execute(select(AIUsageQuotaConfig).where(AIUsageQuotaConfig.scope == "trial_default"))
    ).scalar_one_or_none()

    return {
        "metrics": counts,
        "gateway_config": {
            "PAYMENTS_ENABLED": settings.PAYMENTS_ENABLED,
            "PAYMENT_PROVIDER": settings.PAYMENT_PROVIDER,
            "CHECKOUT_ENABLED": settings.CHECKOUT_ENABLED,
            "RECURRING_BILLING_ENABLED": settings.RECURRING_BILLING_ENABLED,
            "PUBLIC_PRICING_ENABLED": settings.PUBLIC_PRICING_ENABLED,
        },
        "quota_config": {
            "max_ai_requests_per_day": quota_cfg.max_ai_requests_per_day if quota_cfg else 200,
            "max_questions_generated": quota_cfg.max_questions_generated if quota_cfg else 500,
            "max_simulated_exams": quota_cfg.max_simulated_exams if quota_cfg else 50,
            "max_documents_processed": quota_cfg.max_documents_processed if quota_cfg else 30,
            "max_upload_size_mb": quota_cfg.max_upload_size_mb if quota_cfg else 50,
            "is_enforced": quota_cfg.is_enforced if quota_cfg else True,
        },
        "plans": plans_out,
        "users": users_list,
        "recent_events": events_out,
    }


@router.put("/admin/plans/{plan_code}")
async def admin_update_plan(
    plan_code: str,
    payload: PlanAdminUpdateRequest,
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))],
    db: AsyncSession = Depends(get_db),
):
    """
    Permite ao administrador alterar o preço exibido na homepage ou ativar/ocultar uma modalidade.
    NUNCA ativa o checkout (checkout_enabled permanece False).
    """
    _require_admin_user(current_user)

    stmt = select(SubscriptionPlan).where(SubscriptionPlan.code == plan_code.upper())
    plan = (await db.execute(stmt)).scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Plano não encontrado.")

    old_price = plan.price_cents
    old_active = plan.is_active

    if payload.price_cents is not None:
        plan.price_cents = payload.price_cents
    if payload.is_active is not None:
        plan.is_active = payload.is_active
    if payload.badge_text is not None:
        plan.badge_text = payload.badge_text

    # Garantia estrita: checkout permanece desativado
    plan.checkout_enabled = False

    db.add(
        SubscriptionEvent(
            user_id=current_user.id,
            event_type="ADMIN_PLAN_UPDATED",
            event_metadata={
                "plan_code": plan.code,
                "old_price_cents": old_price,
                "new_price_cents": plan.price_cents,
                "old_is_active": old_active,
                "new_is_active": plan.is_active,
            },
        )
    )
    await db.commit()
    await db.refresh(plan)
    return {
        "code": plan.code,
        "name": plan.name,
        "price_cents": plan.price_cents,
        "price_formatted": _format_brl(plan.price_cents),
        "is_active": plan.is_active,
        "checkout_enabled": plan.checkout_enabled,
    }


@router.post("/admin/users/{target_user_id}/grant-access")
async def admin_grant_manual_access(
    target_user_id: uuid.UUID,
    payload: AdminGrantAccessRequest,
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Concede acesso manual administrativo por período determinado (em dias)."""
    _require_admin_user(current_user)

    u = (await db.execute(select(User).where(User.id == target_user_id))).scalar_one_or_none()
    if not u:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")

    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=payload.days)

    # Remove bloqueios anteriores se existirem
    blk_stmt = select(AccessEntitlement).where(
        AccessEntitlement.user_id == u.id,
        AccessEntitlement.access_type == "blocked",
    )
    for b in (await db.execute(blk_stmt)).scalars().all():
        await db.delete(b)

    normalized_plan = (payload.plan_code or "ANUAL").upper().strip()
    if normalized_plan not in PLAN_TIERS or normalized_plan == "ADMIN":
        normalized_plan = "ANUAL"

    ent = AccessEntitlement(
        user_id=u.id,
        access_type="admin_grant",
        starts_at=now,
        expires_at=expires,
        status=AccessStateEnum.ACCESS_GRANTED_ADMIN.value,
        source=f"admin:{current_user.email}",
        plan_code=normalized_plan,
    )
    db.add(ent)
    db.add(
        SubscriptionEvent(
            user_id=u.id,
            event_type="ADMIN_ACCESS_GRANTED",
            event_metadata={
                "granted_by": current_user.email,
                "days": payload.days,
                "plan_code": normalized_plan,
                "reason": payload.reason,
                "expires_at": expires.isoformat(),
            },
        )
    )
    await db.commit()
    return await access_control_service.evaluate_user_access(db, u)


@router.post("/admin/users/{target_user_id}/revoke-access")
async def admin_revoke_user_access(
    target_user_id: uuid.UUID,
    current_user: Annotated[User, Depends(require_admin_user("subscriptions:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Revoga concessões administrativas e encerra o acesso ativo do usuário."""
    _require_admin_user(current_user)

    u = (await db.execute(select(User).where(User.id == target_user_id))).scalar_one_or_none()
    if not u:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")

    now = datetime.now(timezone.utc)
    stmt = select(AccessEntitlement).where(AccessEntitlement.user_id == u.id)
    ents = list((await db.execute(stmt)).scalars().all())
    for ent in ents:
        if ent.expires_at > now:
            ent.expires_at = now
        if ent.access_type == "admin_grant":
            ent.status = AccessStateEnum.ACCESS_BLOCKED.value
        elif ent.access_type == "trial_7d":
            ent.status = AccessStateEnum.TRIAL_EXPIRED.value

    db.add(
        SubscriptionEvent(
            user_id=u.id,
            event_type="ADMIN_ACCESS_REVOKED",
            event_metadata={"revoked_by": current_user.email, "revoked_at": now.isoformat()},
        )
    )
    await db.commit()
    return await access_control_service.evaluate_user_access(db, u)


@router.put("/admin/quotas")
async def admin_update_ai_quotas(
    payload: QuotaConfigUpdateRequest,
    current_user: Annotated[User, Depends(require_admin_user("ai:write"))],
    db: AsyncSession = Depends(get_db),
):
    """Atualiza os limites configuráveis de consumo de IA durante o período gratuito."""
    _require_admin_user(current_user)
    await access_control_service.ensure_initial_plans_and_quotas(db)

    cfg = (
        await db.execute(select(AIUsageQuotaConfig).where(AIUsageQuotaConfig.scope == "trial_default"))
    ).scalar_one()

    if payload.max_ai_requests_per_day is not None:
        cfg.max_ai_requests_per_day = payload.max_ai_requests_per_day
    if payload.max_questions_generated is not None:
        cfg.max_questions_generated = payload.max_questions_generated
    if payload.max_simulated_exams is not None:
        cfg.max_simulated_exams = payload.max_simulated_exams
    if payload.max_documents_processed is not None:
        cfg.max_documents_processed = payload.max_documents_processed
    if payload.max_upload_size_mb is not None:
        cfg.max_upload_size_mb = payload.max_upload_size_mb
    if payload.is_enforced is not None:
        cfg.is_enforced = payload.is_enforced

    db.add(
        SubscriptionEvent(
            user_id=current_user.id,
            event_type="ADMIN_QUOTAS_UPDATED",
            event_metadata={
                "max_ai_requests_per_day": cfg.max_ai_requests_per_day,
                "max_questions_generated": cfg.max_questions_generated,
            },
        )
    )
    await db.commit()
    return {
        "max_ai_requests_per_day": cfg.max_ai_requests_per_day,
        "max_questions_generated": cfg.max_questions_generated,
        "max_simulated_exams": cfg.max_simulated_exams,
        "max_documents_processed": cfg.max_documents_processed,
        "max_upload_size_mb": cfg.max_upload_size_mb,
        "is_enforced": cfg.is_enforced,
    }


import base64
import hashlib
import hmac
import json
from datetime import timedelta
from fastapi import Header, Request
from sqlalchemy import text as sa_text


def _processing_fee(payment: dict, gross: int) -> int | None:
    """Tarifa do provedor em centavos. customerFee é o acréscimo ao comprador."""
    fee = payment.get("platformFee", payment.get("fee"))
    return fee if type(fee) is int and 0 <= fee <= gross else None


def _verify_abacatepay_signature(raw_body: bytes, signature_header: str) -> bool:
    pub_key = (settings.ABACATEPAY_PUBLIC_KEY or "").strip()
    if not pub_key or not signature_header:
        return False
    expected = hmac.new(pub_key.encode("utf-8"), raw_body, hashlib.sha256).digest()
    expected_b64 = base64.b64encode(expected).decode("utf-8")
    return hmac.compare_digest(expected_b64, signature_header.strip())


_COMPLETED_EVENTS = {"transparent.completed", "checkout.completed", "billing.paid", "pix.paid"}
_REFUND_EVENTS = {
    "transparent.refunded", "checkout.refunded", "billing.refunded", "charge.refunded",
    "transparent.chargeback", "checkout.chargeback", "billing.chargeback",
}
_LOST_EVENTS = {"checkout.lost", "transparent.lost", "billing.lost"}
_TERMINAL_PAYMENT_STATES = {
    "refunded", "chargeback", "disputed_lost", "failed", "cancelled", "canceled",
}
_APPROVED_PAYMENT_STATES = {"APPROVED", "PAID", "COMPLETED"}


def _payment_event_status(inner_obj: dict, data_obj: dict, payload: dict) -> str:
    for obj in (inner_obj, data_obj, payload):
        if isinstance(obj, dict) and obj.get("status") is not None:
            return str(obj.get("status") or "").strip().upper()
    return ""


def _validate_moy_webhook_event(event_name: str, payload: dict, data_obj: dict, inner_obj: dict) -> None:
    """Valida ambiente e aprovação para TODOS os eventos MOY aceitos, não só um subtipo."""
    env_name = str(settings.ENVIRONMENT or "").strip().lower()
    is_production = env_name == "production"
    flags: list[bool] = []
    if isinstance(payload, dict) and "devMode" in payload:
        flags.append(bool(payload.get("devMode")))
    for container in (data_obj, inner_obj):
        if isinstance(container, dict) and "devMode" in container:
            flags.append(bool(container.get("devMode")))
    if is_production:
        # Em produção nenhum evento sandbox pode ser aceito.
        if any(flags):
            raise HTTPException(status_code=400, detail="Ambiente da cobrança divergente.")
    else:
        # Fora de produção o evento precisa ser explicitamente sandbox (devMode=true).
        if not flags or not all(flags):
            raise HTTPException(status_code=400, detail="Ambiente da cobrança divergente.")
    if event_name in _COMPLETED_EVENTS:
        if _payment_event_status(inner_obj, data_obj, payload) not in _APPROVED_PAYMENT_STATES:
            raise HTTPException(status_code=409, detail="Pagamento sem aprovação.")


async def _fetch_pix_row(db: AsyncSession, payment_id: str):
    return (
        await db.execute(
            sa_text(
                "SELECT id, user_id, plan_code, status, "
                "coalesce(to_jsonb(p)->>'final_amount_cents',to_jsonb(p)->>'final_price_cents',"
                "to_jsonb(p)->>'discounted_price_cents') AS final_amount_cents "
                "FROM pix_discount_usages p WHERE provider_payment_id = :pid LIMIT 1"
            ),
            {"pid": payment_id},
        )
    ).mappings().first()


async def _fetch_contract_row(db: AsyncSession, payment_id: str, contract_id: str | None = None):
    params: dict = {"pid": payment_id}
    clause = "c.external_payment_id = :pid"
    if contract_id:
        try:
            normalized_cid = str(uuid.UUID(str(contract_id)))
        except (TypeError, ValueError):
            normalized_cid = None
        if normalized_cid:
            params["cid"] = normalized_cid
            clause = "(c.external_payment_id = :pid OR (c.id = :cid AND c.external_payment_id IS NULL))"
    return (
        await db.execute(
            sa_text(
                "SELECT c.id, c.user_id, c.contract_number, c.contract_status, c.payment_status, "
                "c.subscription_status, c.external_payment_id, o.plan_code, o.final_price_cents, "
                "o.payment_method, o.original_price_cents, "
                "EXISTS(SELECT 1 FROM contract_acceptances a WHERE a.contract_id=c.id "
                "AND a.user_id=c.user_id AND a.content_sha256=c.content_sha256) accepted "
                "FROM customer_contracts c JOIN commercial_offer_snapshots o ON o.id = c.offer_snapshot_id "
                "WHERE " + clause + " LIMIT 1"
            ),
            params,
        )
    ).mappings().first()


async def _bind_contract_payment_if_needed(db: AsyncSession, contract_row, payment_id: str):
    if not contract_row:
        return None
    if contract_row.get("external_payment_id"):
        return contract_row
    await db.execute(
        sa_text(
            "UPDATE customer_contracts SET external_payment_id=:pid, updated_at=now() "
            "WHERE id=:cid AND external_payment_id IS NULL"
        ),
        {"pid": payment_id, "cid": str(contract_row["id"])},
    )
    bound = dict(contract_row)
    bound["external_payment_id"] = payment_id
    return bound


async def _reconcile_confirmed_revenue(
    db: AsyncSession, *, user_id, plan_code: str, payment_id: str,
    paid_amount_cents: int, fee: int | None, contract_row, now: datetime,
) -> str:
    from app.models.essential_ops import FinancialRevenue

    existing = (
        await db.execute(select(FinancialRevenue).where(FinancialRevenue.gateway_tx_id == payment_id))
    ).scalar_one_or_none()
    if existing is not None:
        if fee is not None and existing.status == "confirmed" and int(existing.fee_cents) != fee:
            existing.fee_cents = fee
            existing.net_cents = max(0, int(existing.gross_cents) - fee)
            return "revenue_updated"
        return "revenue_exists"
    if fee is None:
        return "revenue_awaiting_fee"
    original = int(contract_row.get("original_price_cents") or paid_amount_cents) if contract_row else paid_amount_cents
    method = "pix" if contract_row and str(contract_row.get("payment_method") or "").startswith("PIX") else "card"
    db.add(FinancialRevenue(
        user_id=user_id, plan_code=plan_code, payment_method=method,
        gateway_tx_id=payment_id, status="confirmed", gross_cents=paid_amount_cents,
        fee_cents=fee, net_cents=max(0, paid_amount_cents - fee),
        competence_date=now.date(), received_at=now,
        discount_cents=max(0, original - paid_amount_cents),
    ))
    return "revenue_created"


async def _apply_reversal_state(
    db: AsyncSession, *, payment_id: str, event_name: str, now: datetime,
    payment_status: str, pix_status: str, revenue_status: str, action_base: str,
    contract_id: str | None = None,
) -> dict:
    """Coordena estorno/disputa perdida antes ou depois da confirmação, de forma idempotente."""
    existing_sub = (
        await db.execute(select(Subscription).where(Subscription.external_payment_id == payment_id))
    ).scalar_one_or_none()
    contract_row = await _fetch_contract_row(db, payment_id, contract_id)
    contract_row = await _bind_contract_payment_if_needed(db, contract_row, payment_id)
    pix_row = await _fetch_pix_row(db, payment_id)
    target_user_id = (
        existing_sub.user_id if existing_sub else
        (contract_row.get("user_id") if contract_row else None) or
        (pix_row.get("user_id") if pix_row else None)
    )
    changed = False
    revoked = 0
    if existing_sub and existing_sub.status != AccessStateEnum.SUBSCRIPTION_EXPIRED.value:
        existing_sub.status = AccessStateEnum.SUBSCRIPTION_EXPIRED.value
        changed = True
    if existing_sub:
        ents = list((await db.execute(
            select(AccessEntitlement).where(
                AccessEntitlement.user_id == existing_sub.user_id,
                AccessEntitlement.source == f"abacatepay_webhook:{payment_id}",
                AccessEntitlement.status == AccessStateEnum.SUBSCRIPTION_ACTIVE.value,
            )
        )).scalars().all())
        for ent in ents:
            ent.status = AccessStateEnum.SUBSCRIPTION_EXPIRED.value
            if ent.expires_at and ent.expires_at > now:
                ent.expires_at = now
        revoked = len(ents)
        if revoked:
            changed = True
    res_contract = await db.execute(
        sa_text(
            "UPDATE customer_contracts SET payment_status=:pst, contract_status='closed', "
            "subscription_status='inactive', updated_at=:now "
            "WHERE external_payment_id=:pid AND (payment_status IS DISTINCT FROM :pst "
            "OR contract_status IS DISTINCT FROM 'closed' OR subscription_status IS DISTINCT FROM 'inactive')"
        ),
        {"pst": payment_status, "now": now, "pid": payment_id},
    )
    if (getattr(res_contract, "rowcount", 0) or 0) > 0:
        changed = True
    res_pix = await db.execute(
        sa_text(
            "UPDATE pix_discount_usages SET status = :st, updated_at = :now "
            "WHERE provider_payment_id = :pid AND status IS DISTINCT FROM :st"
        ),
        {"st": pix_status, "now": now, "pid": payment_id},
    )
    if (getattr(res_pix, "rowcount", 0) or 0) > 0:
        changed = True
    res_rev = await db.execute(
        sa_text(
            "UPDATE financial_revenues SET status = :st, updated_at = :now "
            "WHERE gateway_tx_id = :pid AND status IS DISTINCT FROM :st"
        ),
        {"st": revenue_status, "now": now, "pid": payment_id},
    )
    if (getattr(res_rev, "rowcount", 0) or 0) > 0:
        changed = True
    has_any_record = bool(existing_sub or contract_row or pix_row)
    if not has_any_record:
        return {"received": True, "action": f"{action_base}_unmatched_ignored", "payment_id": payment_id}
    if not changed:
        return {
            "received": True,
            "action": "already_reversed",
            "payment_id": payment_id,
            **({"subscription_id": str(existing_sub.id)} if existing_sub else {}),
        }
    db.add(SubscriptionEvent(
        user_id=target_user_id,
        event_type=f"ABACATEPAY_{event_name.upper().replace('.', '_')}",
        event_metadata={
            "payment_id": payment_id,
            "payment_status": payment_status,
            "pix_status": pix_status,
            "revenue_status": revenue_status,
            "revoked_entitlements": revoked,
            "pre_confirmation": existing_sub is None,
            **({"subscription_id": str(existing_sub.id)} if existing_sub else {}),
        },
    ))
    await db.commit()
    action = f"{action_base}_revoked" if existing_sub else f"{action_base}_recorded_before_confirmation"
    return {
        "received": True,
        "action": action,
        "payment_id": payment_id,
        "revoked_entitlements": revoked,
        **({"subscription_id": str(existing_sub.id)} if existing_sub else {}),
    }


@router.post("/webhooks/abacatepay", status_code=status.HTTP_200_OK)
async def abacatepay_payment_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
    webhook_secret_query: Optional[str] = Query(default=None, alias="webhookSecret"),
    x_webhook_secret: Optional[str] = Header(default=None, alias="X-Webhook-Secret"),
    x_webhook_signature: Optional[str] = Header(default=None, alias="X-Webhook-Signature"),
):
    """Recebe notificações de pagamento AbacatePay (v2) com validação de secret, HMAC-SHA256 e idempotência."""
    expected_secret = (settings.ABACATEPAY_WEBHOOK_SECRET or "").strip()
    received_secret = (x_webhook_secret or webhook_secret_query or "").strip()

    if not expected_secret or not received_secret or not hmac.compare_digest(
        received_secret.encode("utf-8"), expected_secret.encode("utf-8")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Secret de webhook AbacatePay inválido ou não configurado.",
        )

    raw_body = await request.body()
    if x_webhook_signature and not _verify_abacatepay_signature(raw_body, x_webhook_signature):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Assinatura HMAC AbacatePay inválida.",
        )

    try:
        payload = json.loads(raw_body.decode("utf-8")) if raw_body else {}
    except Exception:
        raise HTTPException(status_code=400, detail="Payload JSON inválido.")

    event_name = str(payload.get("event") or "").strip().lower()
    is_dev_mode = bool(
        payload.get("devMode")
        or (payload.get("data") or {}).get("devMode")
        or ((payload.get("data") or {}).get("transparent") or {}).get("devMode")
        or ((payload.get("data") or {}).get("billing") or {}).get("devMode")
        or ((payload.get("data") or {}).get("checkout") or {}).get("devMode")
    )
    if is_dev_mode and str(settings.ENVIRONMENT or "").strip().lower() == "production":
        db.add(SubscriptionEvent(
            user_id=None,
            event_type="ABACATEPAY_WEBHOOK_SANDBOX_REJECTED_IN_PROD",
            event_metadata={"event": event_name, "devMode": True},
        ))
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Evento sandbox (devMode=true) rejeitado em ambiente de produção.",
        )
    data_obj = payload.get("data") or {}
    inner_obj = (
        data_obj.get("transparent")
        or data_obj.get("checkout")
        or data_obj.get("billing")
        or data_obj
    )
    payment_id = str(inner_obj.get("id") or data_obj.get("id") or "").strip()
    metadata = inner_obj.get("metadata") or data_obj.get("metadata") or {}

    if not payment_id:
        return {"received": True, "action": "ignored_no_payment_id"}

    now = datetime.now(timezone.utc)
    moy = settings.BRAND_NAME.strip().casefold() == "moy"
    if moy:
        if not x_webhook_signature:
            raise HTTPException(401, "Assinatura necessária.")
        _validate_moy_webhook_event(event_name, payload, data_obj, inner_obj)
        await db.execute(sa_text("SELECT pg_advisory_xact_lock(hashtext(:pid))"), {"pid": payment_id})

    if event_name in _COMPLETED_EVENTS:
        pix_row = await _fetch_pix_row(db, payment_id)
        contract_row = await _fetch_contract_row(db, payment_id, metadata.get("contract_id"))
        if moy:
            if contract_row and metadata.get("contract_id") and str(contract_row.get("id")) != str(metadata.get("contract_id")):
                raise HTTPException(400, "Contrato divergente no pagamento.")
            contract_row = await _bind_contract_payment_if_needed(db, contract_row, payment_id)
            if not contract_row or not contract_row.get("accepted"):
                raise HTTPException(409, "Aceite não localizado.")
            if type(inner_obj.get("amount")) is not int or inner_obj["amount"] != contract_row["final_price_cents"]:
                raise HTTPException(400, "Valor pago divergente.")
            if str(contract_row.get("payment_method") or "").startswith("Cartão"):
                if inner_obj.get("customerFee") != inner_obj["amount"] - contract_row["original_price_cents"]:
                    raise HTTPException(409, "Repasse divergente.")
            # Estado terminal de estorno/disputa perdida nunca pode ser reativado por reentrega.
            if str(contract_row.get("payment_status") or "").lower() in _TERMINAL_PAYMENT_STATES:
                db.add(SubscriptionEvent(
                    user_id=contract_row.get("user_id"),
                    event_type="ABACATEPAY_COMPLETED_BLOCKED_BY_TERMINAL_STATE",
                    event_metadata={
                        "event": event_name, "payment_id": payment_id,
                        "payment_status": str(contract_row.get("payment_status")),
                    },
                ))
                await db.commit()
                return {"received": True, "action": "terminal_state_preserved",
                        "payment_status": str(contract_row.get("payment_status"))}
            # Contrato é a fonte canônica MOY; não misturar com legado PIX.
            pix_row = None
        else:
            if pix_row and str(pix_row.get("status") or "").upper() in {"REFUNDED", "DISPUTED_LOST", "CHARGEBACK"}:
                return {"received": True, "action": "terminal_state_preserved"}

        user_id = (
            (pix_row["user_id"] if pix_row and pix_row.get("user_id") else None)
            or (contract_row["user_id"] if contract_row and contract_row.get("user_id") else None)
        )
        plan_code = (
            (pix_row["plan_code"] if pix_row and pix_row.get("plan_code") else None)
            or (contract_row["plan_code"] if contract_row and contract_row.get("plan_code") else None)
        )

        # Validação contra pagamento atribuído a outro usuário
        if user_id and metadata.get("user_id") and str(metadata.get("user_id")) != str(user_id):
            db.add(SubscriptionEvent(
                user_id=user_id,
                event_type="ABACATEPAY_WEBHOOK_USER_MISMATCH",
                event_metadata={"event": event_name, "payment_id": payment_id, "meta_user_id": str(metadata.get("user_id"))},
            ))
            await db.commit()
            raise HTTPException(status_code=400, detail="Pagamento divergente de usuário.")

        # Fallback por metadata caso o checkout tenha sido criado via /checkouts/create ou /checkout/{plan_code}
        if not user_id and metadata.get("user_id"):
            try:
                user_id = uuid.UUID(str(metadata["user_id"]))
            except Exception:
                user_id = None
        if not plan_code and metadata.get("plan_code"):
            plan_code = str(metadata["plan_code"]).upper()

        if not user_id or not plan_code:
            db.add(SubscriptionEvent(
                user_id=None,
                event_type="ABACATEPAY_WEBHOOK_UNMATCHED_PAYMENT",
                event_metadata={"event": event_name, "payment_id": payment_id},
            ))
            await db.commit()
            return {"received": True, "action": "unmatched_payment_logged"}

        plan = (await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.code == plan_code.upper()))).scalar_one_or_none()
        if not plan:
            return {"received": True, "action": "plan_not_found"}

        # Validação de valor pago contra preço canônico do plano/contrato (em centavos inteiros)
        from app.services.plan_pricing import pix_price_cents
        raw_paid_amount = inner_obj.get("amount") if inner_obj.get("amount") is not None else data_obj.get("amount")
        paid_amount_cents = None
        if raw_paid_amount is not None:
            try:
                paid_amount_cents = int(raw_paid_amount)
            except Exception:
                raise HTTPException(status_code=400, detail="Valor de pagamento inválido no webhook.")
            expected_cents = None
            if pix_row and pix_row.get("final_amount_cents") is not None:
                expected_cents = int(pix_row["final_amount_cents"])
            elif contract_row and contract_row.get("final_price_cents") is not None:
                expected_cents = int(contract_row["final_price_cents"])
            canonical_pix_cents = pix_price_cents(plan.code, int(plan.price_cents))
            allowed_amounts = {canonical_pix_cents, int(plan.price_cents)}
            if expected_cents is not None:
                allowed_amounts = {expected_cents}
            if paid_amount_cents not in allowed_amounts:
                db.add(SubscriptionEvent(
                    user_id=user_id,
                    event_type="ABACATEPAY_WEBHOOK_AMOUNT_MISMATCH",
                    event_metadata={
                        "event": event_name,
                        "payment_id": payment_id,
                        "paid_amount_cents": paid_amount_cents,
                        "allowed_amounts": sorted(allowed_amounts),
                    },
                ))
                await db.commit()
                raise HTTPException(status_code=400, detail="Valor pago divergente do plano contratado.")
        if paid_amount_cents is None and contract_row and contract_row.get("final_price_cents") is not None:
            paid_amount_cents = int(contract_row["final_price_cents"])
        if paid_amount_cents is None:
            raise HTTPException(status_code=400, detail="Valor de pagamento ausente no webhook.")

        existing_sub = (
            await db.execute(select(Subscription).where(Subscription.external_payment_id == payment_id))
        ).scalar_one_or_none()
        if existing_sub is not None:
            if moy:
                from app.services.contracts_service import finalize_contract_on_payment_confirmed
                contract_number = contract_row.get("contract_number") if contract_row else None
                if contract_row and str(contract_row.get("contract_status") or "") != "active":
                    contract_number = await finalize_contract_on_payment_confirmed(db, payment_id, schema_ready=True)
                    if not contract_number:
                        raise HTTPException(409, "Contrato não formalizado.")
                fee = _processing_fee(inner_obj, paid_amount_cents)
                revenue_action = await _reconcile_confirmed_revenue(
                    db, user_id=user_id, plan_code=plan_code, payment_id=payment_id,
                    paid_amount_cents=paid_amount_cents, fee=fee, contract_row=contract_row, now=now,
                )
                if revenue_action in {"revenue_created", "revenue_updated"}:
                    db.add(SubscriptionEvent(
                        user_id=user_id,
                        event_type="ABACATEPAY_REVENUE_RECONCILED",
                        event_metadata={
                            "payment_id": payment_id, "fee_cents": fee,
                            "gross_cents": paid_amount_cents,
                            "net_cents": max(0, paid_amount_cents - (fee or 0)),
                            "source": "webhook_redelivery",
                        },
                    ))
                    await db.commit()
                    return {"received": True, "action": revenue_action,
                            "subscription_id": str(existing_sub.id),
                            "contract_number": contract_number}
                return {"received": True, "action": "already_processed",
                        "subscription_id": str(existing_sub.id),
                        "contract_number": contract_number}
            return {"received": True, "action": "already_processed", "subscription_id": str(existing_sub.id)}

        # Não ativa assinatura para conta bloqueada administrativamente
        target_user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
        if target_user and not target_user.is_active:
            db.add(SubscriptionEvent(
                user_id=user_id,
                event_type="ABACATEPAY_WEBHOOK_BLOCKED_USER",
                event_metadata={"event": event_name, "payment_id": payment_id},
            ))
            await db.commit()
            raise HTTPException(status_code=403, detail="Conta bloqueada administrativamente.")

        prev_ent = await entitlement_service.get_latest_entitlement(db, user_id)
        base_start = now
        if prev_ent and prev_ent.expires_at and prev_ent.expires_at > now and prev_ent.access_type == "subscription":
            base_start = prev_ent.expires_at
        expires_at = base_start + timedelta(days=int(plan.duration_months) * 30)

        if pix_row:
            await db.execute(
                sa_text("UPDATE pix_discount_usages SET status = 'CONFIRMED', updated_at = NOW() WHERE id = :id"),
                {"id": pix_row["id"]},
            )

        if moy:
            fee = _processing_fee(inner_obj, paid_amount_cents)
            await _reconcile_confirmed_revenue(
                db, user_id=user_id, plan_code=plan_code, payment_id=payment_id,
                paid_amount_cents=paid_amount_cents, fee=fee, contract_row=contract_row, now=now,
            )
        db.add(Subscription(
            user_id=user_id, plan_id=plan.id, status="active",
            starts_at=now, expires_at=expires_at, payment_provider="abacatepay", external_payment_id=payment_id,
        ))
        db.add(AccessEntitlement(
            user_id=user_id, access_type="subscription", starts_at=now, expires_at=expires_at,
            status=AccessStateEnum.SUBSCRIPTION_ACTIVE.value, source=f"abacatepay_webhook:{payment_id}",
            plan_code=plan_code.upper(),
        ))
        db.add(SubscriptionEvent(
            user_id=user_id, event_type="ABACATEPAY_PAYMENT_CONFIRMED",
            event_metadata={"event": event_name, "payment_id": payment_id, "plan_code": plan_code.upper(), "expires_at": expires_at.isoformat()},
        ))
        from app.services.contracts_service import finalize_contract_on_payment_confirmed
        if moy:
            # Confirmação do contrato e ativação de assinatura/acesso/receita no mesmo commit.
            contract_number = await finalize_contract_on_payment_confirmed(db, payment_id, schema_ready=True)
            if not contract_number:
                raise HTTPException(409, "Contrato não formalizado.")
            await db.commit()
        else:
            await db.commit()
            try:
                contract_number = await finalize_contract_on_payment_confirmed(db, payment_id)
            except Exception:
                contract_number = None
        return {
            "received": True,
            "action": "subscription_activated",
            "plan_code": plan_code.upper(),
            "contract_number": contract_number,
        }

    is_refund_event = (
        event_name in _REFUND_EVENTS
        or event_name.endswith(".refunded")
        or event_name.endswith(".chargeback")
    )
    is_lost_event = (
        event_name in _LOST_EVENTS
        or event_name.endswith(".lost")
        or (("dispute" in event_name or "disputed" in event_name) and "lost" in event_name)
    )
    if is_refund_event and "chargeback" not in event_name:
        return await _apply_reversal_state(
            db, payment_id=payment_id, event_name=event_name, now=now,
            payment_status="refunded", pix_status="REFUNDED", revenue_status="refunded",
            action_base="refund", contract_id=metadata.get("contract_id"),
        )

    if is_lost_event or "chargeback" in event_name:
        return await _apply_reversal_state(
            db, payment_id=payment_id, event_name=event_name, now=now,
            payment_status="disputed_lost", pix_status="DISPUTED_LOST", revenue_status="chargeback",
            action_base="dispute_lost", contract_id=metadata.get("contract_id"),
        )

    terminal_non_paid_map = {
        "transparent.expired": "EXPIRED",
        "checkout.expired": "EXPIRED",
        "billing.expired": "EXPIRED",
        "pix.expired": "EXPIRED",
        "transparent.failed": "FAILED",
        "checkout.failed": "FAILED",
        "billing.failed": "FAILED",
        "transparent.cancelled": "CANCELLED",
        "checkout.cancelled": "CANCELLED",
        "billing.cancelled": "CANCELLED",
    }
    if event_name in terminal_non_paid_map:
        new_st = terminal_non_paid_map[event_name]
        if moy:
            await db.execute(sa_text("""
                UPDATE customer_contracts SET payment_status=:status, updated_at=now()
                WHERE external_payment_id=:pid AND payment_status='pending'
            """), {"pid": payment_id, "status": new_st.lower()})
        await db.execute(
            sa_text(
                "UPDATE pix_discount_usages SET status = :st, updated_at = NOW() "
                "WHERE provider_payment_id = :pid AND status = 'PENDING'"
            ),
            {"st": new_st, "pid": payment_id},
        )
        uid_val = None
        if metadata.get("user_id"):
            try:
                uid_val = uuid.UUID(str(metadata["user_id"]))
            except Exception:
                uid_val = None
        db.add(SubscriptionEvent(
            user_id=uid_val,
            event_type=f"ABACATEPAY_{event_name.upper().replace('.', '_')}",
            event_metadata={"payment_id": payment_id, "terminal_status": new_st},
        ))
        await db.commit()
        return {"received": True, "action": "terminal_non_paid_recorded", "status": new_st}

    return {"received": True, "action": "event_ignored", "event": event_name}


@router.get("/my-entitlements")
async def get_my_entitlements(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Retorna o plano ativo, matriz de recursos, cotas mensais e uso no ciclo atual do estudante."""
    return await entitlement_service.get_entitlements_summary(db, current_user)


@router.post("/pause")
async def pause_my_subscription(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Pausa a assinatura por até 30 dias pós-prova (exclusivo Plano Anual, 1x por assinatura)."""
    await entitlement_service.enforce_feature(db, current_user, "subscription_pause_30d")
    ent = await entitlement_service.get_latest_entitlement(db, current_user.id)
    if not ent:
        raise HTTPException(status_code=400, detail="Nenhum vínculo de assinatura ativo encontrado para pausar.")
    if ent.paused_at is not None:
        raise HTTPException(status_code=400, detail="Sua assinatura já está pausada.")
    if (ent.pause_used_count or 0) >= 1:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "PAUSE_ALREADY_USED",
                "message": "Você já utilizou o direito a 1 pausa de 30 dias nesta assinatura anual.",
            },
        )
    now = datetime.now(timezone.utc)
    ent.paused_at = now
    ent.pause_used_count = (ent.pause_used_count or 0) + 1
    db.add(
        SubscriptionEvent(
            user_id=current_user.id,
            event_type="SUBSCRIPTION_PAUSED",
            event_metadata={"paused_at": now.isoformat(), "plan_code": ent.plan_code},
        )
    )
    await db.commit()
    return {
        "status": "paused",
        "paused_at": now.isoformat(),
        "max_pause_days": 30,
        "message": "Assinatura pausada com sucesso! Seus dias restantes foram congelados por até 30 dias.",
    }


@router.post("/resume")
async def resume_my_subscription(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Retoma uma assinatura pausada, devolvendo os dias congelados (até 30 dias) ao vencimento."""
    ent = await entitlement_service.get_latest_entitlement(db, current_user.id)
    if not ent or ent.paused_at is None:
        raise HTTPException(status_code=400, detail="Sua assinatura não está pausada no momento.")
    now = datetime.now(timezone.utc)
    paused_at = ent.paused_at
    if paused_at.tzinfo is None:
        paused_at = paused_at.replace(tzinfo=timezone.utc)
    days_paused = min(30, max(1, (now - paused_at).days or 1))
    ent.expires_at = ent.expires_at + timedelta(days=days_paused)
    ent.paused_at = None
    db.add(
        SubscriptionEvent(
            user_id=current_user.id,
            event_type="SUBSCRIPTION_RESUMED",
            event_metadata={
                "resumed_at": now.isoformat(),
                "days_extended": days_paused,
                "new_expires_at": ent.expires_at.isoformat(),
            },
        )
    )
    await db.commit()
    return {
        "status": "active",
        "days_extended": days_paused,
        "new_expires_at": ent.expires_at.isoformat(),
        "message": f"Assinatura retomada! Adicionamos {days_paused} dia(s) ao seu vencimento.",
    }


@router.get("/trial-progress")
async def trial_progress(current_user: Annotated[User, Depends(get_current_user)], db: AsyncSession = Depends(get_db)):
    row = (await db.execute(sa_text("""
        WITH t AS (SELECT starts_at,expires_at FROM access_entitlements
          WHERE user_id=:uid AND access_type='trial_7d' ORDER BY starts_at LIMIT 1),
        q AS (SELECT count(*) attempts,round(100*avg(is_correct::int),1) accuracy
          FROM question_attempts,t WHERE user_id=:uid AND created_at>=starts_at AND created_at<expires_at),
        items AS (SELECT count(*) completed,coalesce(sum(i.study_seconds),0) seconds
          FROM study_plan_items i JOIN study_plans p ON p.id=i.study_plan_id CROSS JOIN t
          WHERE p.user_id=:uid AND i.completed_at>=t.starts_at AND i.completed_at<t.expires_at)
        SELECT q.*, items.*, (SELECT count(*) FROM simulated_exam_attempts,t
          WHERE user_id=:uid AND created_at>=starts_at AND created_at<expires_at) simulations,
          greatest(1,least(7,1+floor(extract(epoch from (now()-starts_at))/86400))) AS day
        FROM t,q,items
    """), {"uid":current_user.id})).mappings().first()
    return dict(row) if row else None


class JourneyEvent(BaseModel):
    event: str = Field(pattern="^(visit|cta|register|modal|plan)$")
    session: uuid.UUID
    consent: bool = Field(strict=True)
    plan: str | None = Field(None,pattern="^(TRIMESTRAL|SEMESTRAL|ANUAL)$")


@router.post("/journey", status_code=204)
async def collect_journey(body: JourneyEvent, request: Request, db: AsyncSession = Depends(get_db)):
    if settings.BRAND_NAME.lower() != "moy" or not body.consent:
        return
    if (body.event == "plan") != bool(body.plan):
        raise HTTPException(422,"Plano obrigatório")
    import hashlib
    key = hmac.new(settings.SECRET_KEY.encode(),body.session.bytes,hashlib.sha256).hexdigest()
    event_type = "PLG_" + body.event
    await db.execute(sa_text("SELECT pg_advisory_xact_lock(hashtext(:k))"),{"k":key})
    if not await db.scalar(select(SubscriptionEvent.id).where(
        SubscriptionEvent.event_type==event_type,SubscriptionEvent.event_metadata["session"].astext==key,
        SubscriptionEvent.event_metadata["plan"].astext==(body.plan or ""))):
        db.add(SubscriptionEvent(event_type=event_type,event_metadata={"session":key,"plan":body.plan or ""}))
        await db.commit()
