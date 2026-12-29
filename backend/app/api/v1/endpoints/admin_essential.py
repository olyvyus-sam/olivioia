"""Endpoints da ETAPA 02 — Gestão Essencial (M01, Central de Ações Prioritárias, M03, M04 e M05).

- Autorização 100% server-side via require_admin_permission(...).
- Precisão monetária em centavos inteiros (BIGINT) e Decimal.
- Auditoria imutável em admin_audit_logs para toda mutação.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import asc, desc, func, or_, select, text as sa_text, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.admin_audit import AdminAuditLog
from app.models.control_center import AdminRoleAssignment, AdminSession
from app.models.essential_ops import (
    CommercialCoupon,
    FinancialExpense,
    FinancialRevenue,
    FinancialVendor,
    PriorityAction,
    WebhookEventLog,
)
from app.models.question import QuestionAttempt, SimulatedExamAttempt
from app.models.subscription import AccessEntitlement, AccessStateEnum, Subscription, SubscriptionPlan
from app.models.user import Session as StudentSession, User, UserRoleEnum
from app.services.admin_rbac import AdminContext, require_admin_permission
from app.services.essential_metrics_service import (
    cents_to_brl_str,
    compute_executive_v2,
    ensure_official_vendors,
)

router = APIRouter()


async def _audit(
    db: AsyncSession,
    ctx: AdminContext,
    action: str,
    target_type: str,
    target_id: str,
    details: Dict[str, Any],
    request: Optional[Request] = None,
) -> None:
    db.add(
        AdminAuditLog(
            admin_user_id=ctx.user.id,
            admin_email=ctx.user.email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            details_json=details,
            ip_address=request.client.host if (request and request.client) else None,
        )
    )


# ============================================================================
# 1. MÓDULO 01 — VISÃO EXECUTIVA V2 (INDICADORES REAIS E HONESTOS)
# ============================================================================

@router.get("/executive", summary="Visão Executiva completa (Financeiro, Comercial, Pedagógico, IA e Operações)")
async def get_executive_v2(
    competence_month: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}$"),
    ctx: AdminContext = Depends(require_admin_permission(["executive:read", "finance:read"])),
    db: AsyncSession = Depends(get_db),
):
    return await compute_executive_v2(db, competence_month=competence_month)


# ============================================================================
# 2. CENTRAL DE AÇÕES PRIORITÁRIAS (SEÇÃO 9)
# ============================================================================

class PriorityActionCreate(BaseModel):
    origin: str = Field(..., min_length=2, max_length=64)
    category: str = Field(..., min_length=2, max_length=64)
    title: str = Field(..., min_length=4, max_length=180)
    description: str = Field(..., min_length=5, max_length=2000)
    severity: str = Field("medium", pattern=r"^(critical|high|medium|low)$")
    due_at: Optional[datetime] = None
    recommended_action: Optional[str] = Field(default=None, max_length=1000)
    evidence_json: Dict[str, Any] = Field(default_factory=dict)


class PriorityActionTransition(BaseModel):
    action: str = Field(..., pattern=r"^(acknowledge|assign|in_progress|resolve|reopen)$")
    reason: str = Field(..., min_length=5, max_length=1000)
    assignee_email: Optional[str] = None
    due_at: Optional[datetime] = None
    severity: Optional[str] = Field(default=None, pattern=r"^(critical|high|medium|low)$")


def _serialize_priority_action(a: PriorityAction) -> Dict[str, Any]:
    return {
        "id": str(a.id),
        "origin": a.origin,
        "category": a.category,
        "title": a.title,
        "description": a.description,
        "severity": a.severity,
        "status": a.status,
        "assignee_email": a.assignee_email,
        "due_at": a.due_at.isoformat() if a.due_at else None,
        "recommended_action": a.recommended_action,
        "evidence": a.evidence_json,
        "history": a.history_json,
        "created_by_email": a.created_by_email,
        "created_at": a.created_at.isoformat() if a.created_at else None,
        "updated_at": a.updated_at.isoformat() if a.updated_at else None,
        "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
    }


@router.get("/priority-actions", summary="Listar fila persistente da Central de Ações Prioritárias")
async def list_priority_actions(
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ctx: AdminContext = Depends(require_admin_permission("executive:read")),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(PriorityAction)
    count_stmt = select(func.count(PriorityAction.id))
    if status:
        stmt = stmt.where(PriorityAction.status == status)
        count_stmt = count_stmt.where(PriorityAction.status == status)
    if severity:
        stmt = stmt.where(PriorityAction.severity == severity)
        count_stmt = count_stmt.where(PriorityAction.severity == severity)
    if category:
        stmt = stmt.where(PriorityAction.category == category)
        count_stmt = count_stmt.where(PriorityAction.category == category)

    total = int((await db.execute(count_stmt)).scalar_one())
    rows = (
        await db.execute(stmt.order_by(desc(PriorityAction.created_at)).offset(offset).limit(limit))
    ).scalars().all()
    items = [_serialize_priority_action(r) for r in rows]
    if "users:read" not in ctx.permissions:
        for item in items:
            item.update(assignee_email=None, created_by_email=None, evidence={}, history=[])
    return {"total": total, "limit": limit, "offset": offset, "items": items}


@router.post("/priority-actions", status_code=201, summary="Registrar nova ação prioritária")
async def create_priority_action(
    payload: PriorityActionCreate,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("executive:write")),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    item = PriorityAction(
        origin=payload.origin.strip(),
        category=payload.category.strip(),
        title=payload.title.strip(),
        description=payload.description.strip(),
        severity=payload.severity,
        status="open",
        due_at=payload.due_at,
        recommended_action=payload.recommended_action,
        evidence_json=payload.evidence_json,
        history_json=[{"at": now.isoformat(), "actor": ctx.user.email, "action": "created", "reason": "Ação registrada"}],
        created_by_email=ctx.user.email,
    )
    db.add(item)
    await db.flush()
    await _audit(db, ctx, "priority_action_created", "priority_action", str(item.id), {"title": item.title, "severity": item.severity}, request)
    await db.commit()
    await db.refresh(item)
    return _serialize_priority_action(item)


@router.post("/priority-actions/{action_id}/transition", summary="Executar transição de estado em ação prioritária")
async def transition_priority_action(
    action_id: uuid.UUID,
    payload: PriorityActionTransition,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("executive:write")),
    db: AsyncSession = Depends(get_db),
):
    item = (await db.execute(select(PriorityAction).where(PriorityAction.id == action_id))).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Ação prioritária não encontrada.")

    now = datetime.now(timezone.utc)
    prev_status = item.status
    status_map = {
        "acknowledge": "acknowledged",
        "in_progress": "in_progress",
        "resolve": "resolved",
        "reopen": "reopened",
        "assign": item.status if item.status != "open" else "acknowledged",
    }
    item.status = status_map[payload.action]
    if payload.action == "resolve":
        item.resolved_at = now
    elif payload.action == "reopen":
        item.resolved_at = None

    if payload.assignee_email:
        assignee = (await db.execute(select(User).where(User.email == payload.assignee_email.strip()))).scalar_one_or_none()
        item.assignee_email = payload.assignee_email.strip()
        item.assignee_id = assignee.id if assignee else None
    if payload.due_at is not None:
        item.due_at = payload.due_at
    if payload.severity:
        item.severity = payload.severity

    hist = list(item.history_json or [])
    hist.append({
        "at": now.isoformat(),
        "actor": ctx.user.email,
        "action": payload.action,
        "from_status": prev_status,
        "to_status": item.status,
        "reason": payload.reason.strip(),
        "assignee_email": item.assignee_email,
    })
    item.history_json = hist

    await _audit(
        db, ctx, f"priority_action_{payload.action}", "priority_action", str(item.id),
        {"from": prev_status, "to": item.status, "reason": payload.reason.strip()}, request,
    )
    await db.commit()
    await db.refresh(item)
    return _serialize_priority_action(item)


# ============================================================================
# 3. MÓDULO 03 — USUÁRIOS & ASSINANTES (CLASSIFICAÇÃO MULTIDIMENSIONAL 8 EIXOS)
# ============================================================================

def _build_user_8_axes(
    u: User,
    ent: Optional[AccessEntitlement],
    sub: Optional[Subscription],
    rbac_role: Optional[str],
    attempts_30d: int,
    has_consent: bool,
) -> Dict[str, str]:
    now = datetime.now(timezone.utc)
    role_val = u.role.value if hasattr(u.role, "value") else str(u.role)
    ent_status = ent.status if ent else None
    sub_status = (sub.status.value if hasattr(sub.status, "value") else str(sub.status)) if sub else None

    # 1. Papel
    role_axis = f"admin:{rbac_role or 'readonly'}" if role_val == "admin" else "student"
    # 2. Estado cadastral
    email_verified = bool(getattr(u, "email_verified", True))
    registration_axis = "blocked" if not u.is_active else ("regular" if email_verified else "pending_verification")
    # 3. Estado de acesso
    if not u.is_active:
        access_axis = "suspended"
    elif ent_status == AccessStateEnum.ACCESS_BLOCKED.value:
        access_axis = "revoked"
    elif ent_status == AccessStateEnum.TRIAL_EXPIRED.value:
        access_axis = "expired"
    else:
        access_axis = "enabled"
    # 4. Estado contratual
    if sub_status == "active" or ent_status == AccessStateEnum.SUBSCRIPTION_ACTIVE.value:
        contract_axis = "active"
    elif sub_status in ("past_due", "overdue"):
        contract_axis = "past_due"
    elif sub_status == "canceled":
        contract_axis = "canceled"
    elif ent_status == AccessStateEnum.TRIAL_ACTIVE.value:
        contract_axis = "trial"
    else:
        contract_axis = "no_subscription"
    # 5. Estado financeiro
    if contract_axis == "past_due":
        financial_axis = "delinquent"
    elif contract_axis == "active":
        financial_axis = "regular"
    else:
        financial_axis = "no_billing"
    # 6. Estado do trial / elegibilidade
    if ent_status == AccessStateEnum.ACCESS_GRANTED_ADMIN.value:
        trial_axis = "courtesy"
    elif ent_status == AccessStateEnum.TRIAL_ACTIVE.value:
        trial_axis = "trial_active"
    elif ent_status == AccessStateEnum.TRIAL_EXPIRED.value:
        trial_axis = "trial_expired"
    elif contract_axis == "active":
        trial_axis = "converted"
    else:
        trial_axis = "eligible"
    # 7. Engajamento
    created_utc = u.created_at.replace(tzinfo=timezone.utc) if (u.created_at and u.created_at.tzinfo is None) else u.created_at
    if attempts_30d > 0:
        engagement_axis = "active_30d"
    elif created_utc and (now - created_utc) <= timedelta(days=7):
        engagement_axis = "new_7d"
    else:
        engagement_axis = "inactive_30d"
    # 8. Privacidade
    privacy_axis = "consent_recorded" if has_consent else "regular"

    return {
        "role": role_axis,
        "registration": registration_axis,
        "access": access_axis,
        "contract": contract_axis,
        "financial": financial_axis,
        "trial": trial_axis,
        "engagement": engagement_axis,
        "privacy": privacy_axis,
    }


@router.get("/users", summary="Listar usuários com busca, filtros, ordenação, paginação e 8 eixos multidimensionais")
async def list_essential_users(
    q: Optional[str] = Query(None, max_length=120),
    role: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    entitlement_status: Optional[str] = Query(None),
    sort_by: str = Query("created_at", pattern=r"^(created_at|full_name|email)$"),
    sort_dir: str = Query("desc", pattern=r"^(asc|desc)$"),
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    ctx: AdminContext = Depends(require_admin_permission("users:read")),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(User).outerjoin(AccessEntitlement, AccessEntitlement.user_id == User.id)
    count_stmt = select(func.count(User.id)).outerjoin(AccessEntitlement, AccessEntitlement.user_id == User.id)

    if q and q.strip():
        like = f"%{q.strip()}%"
        cond = or_(User.full_name.ilike(like), User.email.ilike(like))
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)
    if role:
        stmt = stmt.where(User.role == role)
        count_stmt = count_stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)
        count_stmt = count_stmt.where(User.is_active == is_active)
    if entitlement_status:
        if entitlement_status == "NONE":
            stmt = stmt.where(AccessEntitlement.id.is_(None))
            count_stmt = count_stmt.where(AccessEntitlement.id.is_(None))
        else:
            stmt = stmt.where(AccessEntitlement.status == entitlement_status)
            count_stmt = count_stmt.where(AccessEntitlement.status == entitlement_status)

    sort_col = getattr(User, sort_by)
    stmt = stmt.order_by(asc(sort_col) if sort_dir == "asc" else desc(sort_col))

    total = int((await db.execute(count_stmt)).scalar_one())
    users = (await db.execute(stmt.offset(offset).limit(limit))).scalars().all()
    user_ids = [u.id for u in users]

    ent_map: Dict[uuid.UUID, AccessEntitlement] = {}
    sub_map: Dict[uuid.UUID, Subscription] = {}
    rbac_map: Dict[uuid.UUID, str] = {}
    att_map: Dict[uuid.UUID, int] = {}

    if user_ids:
        for e in (await db.execute(select(AccessEntitlement).where(AccessEntitlement.user_id.in_(user_ids)))).scalars().all():
            ent_map[e.user_id] = e
        for s in (await db.execute(select(Subscription).where(Subscription.user_id.in_(user_ids)).order_by(desc(Subscription.created_at)))).scalars().all():
            if s.user_id not in sub_map:
                sub_map[s.user_id] = s
        for ra in (await db.execute(select(AdminRoleAssignment).where(AdminRoleAssignment.user_id.in_(user_ids)))).scalars().all():
            rbac_map[ra.user_id] = ra.rbac_role
        d30 = datetime.now(timezone.utc) - timedelta(days=30)
        att_rows = (
            await db.execute(
                select(QuestionAttempt.user_id, func.count(QuestionAttempt.id))
                .where(QuestionAttempt.user_id.in_(user_ids), QuestionAttempt.created_at >= d30)
                .group_by(QuestionAttempt.user_id)
            )
        ).all()
        for uid, cnt in att_rows:
            att_map[uid] = int(cnt)

    items = []
    for u in users:
        ent = ent_map.get(u.id)
        sub = sub_map.get(u.id)
        axes = _build_user_8_axes(u, ent, sub, rbac_map.get(u.id), att_map.get(u.id, 0), False)
        items.append({
            "id": str(u.id),
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role.value if hasattr(u.role, "value") else str(u.role),
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "entitlement_status": ent.status if ent else None,
            "attempts_30d": att_map.get(u.id, 0),
            "axes": axes,
        })

    return {"total": total, "limit": limit, "offset": offset, "items": items}


@router.get("/users/{target_user_id}", summary="Perfil gerencial consolidado de usuário (sem expor conteúdo privado de estudo)")
async def get_essential_user_detail(
    target_user_id: uuid.UUID,
    ctx: AdminContext = Depends(require_admin_permission("users:read")),
    db: AsyncSession = Depends(get_db),
):
    u = (await db.execute(select(User).where(User.id == target_user_id))).scalar_one_or_none()
    if not u:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")

    ent = (await db.execute(select(AccessEntitlement).where(AccessEntitlement.user_id == u.id))).scalar_one_or_none()
    subs = (await db.execute(select(Subscription).where(Subscription.user_id == u.id).order_by(desc(Subscription.created_at)).limit(10))).scalars().all()
    revs = (await db.execute(select(FinancialRevenue).where(FinancialRevenue.user_id == u.id).order_by(desc(FinancialRevenue.created_at)).limit(10))).scalars().all()
    ra = (await db.execute(select(AdminRoleAssignment).where(AdminRoleAssignment.user_id == u.id))).scalar_one_or_none()
    d30 = datetime.now(timezone.utc) - timedelta(days=30)
    att_30d = int((await db.execute(select(func.count(QuestionAttempt.id)).where(QuestionAttempt.user_id == u.id, QuestionAttempt.created_at >= d30))).scalar_one())
    sim_total = int((await db.execute(select(func.count(SimulatedExamAttempt.id)).where(SimulatedExamAttempt.user_id == u.id))).scalar_one())
    audits = (
        await db.execute(
            select(AdminAuditLog)
            .where(AdminAuditLog.target_id == str(u.id))
            .order_by(desc(AdminAuditLog.created_at))
            .limit(15)
        )
    ).scalars().all()

    axes = _build_user_8_axes(u, ent, subs[0] if subs else None, ra.rbac_role if ra else None, att_30d, False)
    return {
        "id": str(u.id),
        "full_name": u.full_name,
        "email": u.email,
        "role": u.role.value if hasattr(u.role, "value") else str(u.role),
        "is_active": u.is_active,
        "created_at": u.created_at.isoformat() if u.created_at else None,
        "axes": axes,
        "entitlement": {
            "status": ent.status,
            "starts_at": ent.starts_at.isoformat() if ent and ent.starts_at else None,
            "expires_at": ent.expires_at.isoformat() if ent and ent.expires_at else None,
        } if ent else None,
        "pedagogical_aggregate": {
            "question_attempts_30d": att_30d,
            "simulated_exams_total": sim_total,
            "privacy_notice": "Apenas métricas agregadas são exibidas (conteúdo privado de estudo protegido).",
        },
        "subscriptions": [
            {
                "id": str(s.id),
                "status": s.status.value if hasattr(s.status, "value") else str(s.status),
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in subs
        ],
        "payments": [
            {
                "id": str(r.id),
                "gross_brl": cents_to_brl_str(r.gross_cents),
                "payment_method": r.payment_method,
                "status": r.status,
                "competence_date": r.competence_date.isoformat(),
            }
            for r in revs
        ],
        "audit_history": [
            {
                "action": a.action,
                "actor": a.admin_email,
                "details": a.details_json,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in audits
        ],
    }


class UserAdminActionPayload(BaseModel):
    action: str = Field(..., pattern=r"^(block|unblock|revoke_sessions|grant_courtesy|revoke_courtesy)$")
    reason: str = Field(..., min_length=5, max_length=1000)
    courtesy_days: Optional[int] = Field(default=30, ge=1, le=365)


@router.post("/users/{target_user_id}/action", summary="Executar ação administrativa auditada em usuário")
async def execute_user_admin_action(
    target_user_id: uuid.UUID,
    payload: UserAdminActionPayload,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("users:write")),
    db: AsyncSession = Depends(get_db),
):
    u = (await db.execute(select(User).where(User.id == target_user_id))).scalar_one_or_none()
    if not u:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    if u.role.value == "admin" and "security:write" not in ctx.permissions:
        raise HTTPException(403, detail="Permissão de segurança necessária para administrar esta conta.")
    if u.id == ctx.user.id and payload.action in ("block", "revoke_sessions"):
        raise HTTPException(status_code=400, detail="Não é permitido bloquear ou revogar sua própria sessão por esta rota.")

    now = datetime.now(timezone.utc)
    detail: Dict[str, Any] = {"action": payload.action, "reason": payload.reason.strip()}

    if payload.action == "block":
        u.is_active = False
        await db.execute(
            update(AdminSession)
            .where(AdminSession.user_id == u.id, AdminSession.revoked_at.is_(None))
            .values(revoked_at=now, revoked_reason=f"blocked_by:{ctx.user.email}")
        )
    elif payload.action == "unblock":
        u.is_active = True
    elif payload.action == "revoke_sessions":
        res_adm = await db.execute(
            update(AdminSession)
            .where(AdminSession.user_id == u.id, AdminSession.revoked_at.is_(None))
            .values(revoked_at=now, revoked_reason=f"revoked_by:{ctx.user.email}")
        )
        res_stu = await db.execute(
            update(StudentSession)
            .where(StudentSession.user_id == u.id, StudentSession.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        detail["revoked_admin_sessions"] = res_adm.rowcount
        detail["revoked_student_sessions"] = res_stu.rowcount
    elif payload.action == "grant_courtesy":
        days = payload.courtesy_days or 30
        ent = (await db.execute(select(AccessEntitlement).where(AccessEntitlement.user_id == u.id))).scalar_one_or_none()
        ends_at = now + timedelta(days=days)
        if ent:
            ent.status = AccessStateEnum.ACCESS_GRANTED_ADMIN.value
            ent.access_type = "courtesy"
            ent.source = "admin_courtesy"
            ent.starts_at = now
            ent.expires_at = ends_at
        else:
            db.add(
                AccessEntitlement(
                    user_id=u.id,
                    access_type="courtesy",
                    source="admin_courtesy",
                    starts_at=now,
                    expires_at=ends_at,
                    status=AccessStateEnum.ACCESS_GRANTED_ADMIN.value,
                )
            )
        detail["courtesy_days"] = days
        detail["expires_at"] = ends_at.isoformat()
    elif payload.action == "revoke_courtesy":
        ent = (await db.execute(select(AccessEntitlement).where(AccessEntitlement.user_id == u.id))).scalar_one_or_none()
        if ent:
            ent.status = AccessStateEnum.ACCESS_BLOCKED.value
            ent.expires_at = now

    await _audit(db, ctx, f"user_{payload.action}", "user", str(u.id), detail, request)
    await db.commit()
    return {"status": "ok", "user_id": str(u.id), **detail}


# ============================================================================
# 4. MÓDULO 04 — GESTÃO FINANCEIRA (CENTAVOS, FORNECEDORES, API DAS QUESTÕES PRO)
# ============================================================================

class ExpenseCreatePayload(BaseModel):
    vendor_id: Optional[uuid.UUID] = None
    description: str = Field(..., min_length=3, max_length=220)
    category: str = Field(..., min_length=2, max_length=64)
    subcategory: Optional[str] = Field(default=None, max_length=96)
    cost_center: str = Field("geral", max_length=64)
    expense_type: str = Field("fixed", pattern=r"^(fixed|variable)$")
    status: str = Field("contracted", pattern=r"^(planned|contracted|incurred|paid|overdue|canceled|refunded)$")
    amount_cents: int = Field(..., gt=0)
    competence_month: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    due_date: Optional[date] = None
    paid_at: Optional[datetime] = None
    is_recurring: bool = False
    receipt_ref: Optional[str] = Field(default=None, max_length=255)
    notes: Optional[str] = Field(default=None, max_length=1500)


class ExpenseStatusUpdate(BaseModel):
    status: str = Field(..., pattern=r"^(planned|contracted|incurred|paid|overdue|canceled|refunded)$")
    paid_at: Optional[datetime] = None
    receipt_ref: Optional[str] = None
    reason: str = Field(..., min_length=5, max_length=500)


class RevenueCreatePayload(BaseModel):
    user_id: Optional[uuid.UUID] = None
    plan_code: Optional[str] = None
    payment_method: str = Field("pix", pattern=r"^(pix|card|other)$")
    gateway_provider: str = Field("abacatepay", max_length=48)
    gateway_tx_id: Optional[str] = Field(default=None, max_length=128)
    status: str = Field("confirmed", pattern=r"^(pending|confirmed|settled|refunded|chargeback|canceled)$")
    gross_cents: int = Field(..., gt=0)
    fee_cents: int = Field(0, ge=0)
    discount_cents: int = Field(0, ge=0)
    coupon_code: Optional[str] = None
    competence_date: date
    received_at: Optional[datetime] = None
    settled_at: Optional[datetime] = None
    settlement_proof: Optional[str] = Field(default=None, max_length=255)
    reconciliation_status: str = Field("unreconciled", pattern=r"^(unreconciled|reconciled|divergent)$")
    notes: Optional[str] = None


@router.get("/finance/summary", summary="Resumo financeiro consolidado, fornecedores (API das Questões Pro) e gateway AbacatePay")
async def get_finance_summary(
    competence_month: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}$"),
    ctx: AdminContext = Depends(require_admin_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    exec_data = await compute_executive_v2(db, competence_month=competence_month)
    vendors = await ensure_official_vendors(db)
    return {
        "competence_month": exec_data["competence_month"],
        "financial": exec_data["financial"],
        "gateway_audit": {
            "provider": "abacatepay",
            "supported_methods_confirmed": ["pix"],
            "webhook_hmac_verified": True,
            "recurring_card_supported": False,
            "automated_refund_supported": False,
            "detail": "AbacatePay auditado em subscriptions.py: checkout PIX e webhook com X-Webhook-Secret/HMAC confirmados. Cartão recorrente e estorno automatizado não implementados no gateway atual.",
        },
        "vendors": [
            {
                "id": str(v.id),
                "slug": v.slug,
                "name": v.name,
                "vendor_type": v.vendor_type,
                "category_path": v.category_path,
                "plan_name": v.plan_name,
                "billing_cycle": v.billing_cycle,
                "contracted_monthly_cents": v.contracted_monthly_cents,
                "contracted_monthly_brl": cents_to_brl_str(v.contracted_monthly_cents),
                "contracted_annual_cents": v.contracted_annual_cents,
                "contracted_annual_brl": cents_to_brl_str(v.contracted_annual_cents),
                "quotas": v.quotas_json,
                "docs_url": v.docs_url,
                "license_terms_url": v.license_terms_url,
                "commercial_use_allowed": v.commercial_use_allowed,
                "status": v.status,
                "notes": v.notes,
            }
            for v in vendors
        ],
    }


@router.get("/finance/expenses", summary="Listar despesas operacionais com filtros")
async def list_expenses(
    competence_month: Optional[str] = Query(None, pattern=r"^\d{4}-\d{2}$"),
    status: Optional[str] = Query(None),
    expense_type: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ctx: AdminContext = Depends(require_admin_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(FinancialExpense)
    cstmt = select(func.count(FinancialExpense.id))
    if competence_month:
        stmt = stmt.where(FinancialExpense.competence_month == competence_month)
        cstmt = cstmt.where(FinancialExpense.competence_month == competence_month)
    if status:
        stmt = stmt.where(FinancialExpense.status == status)
        cstmt = cstmt.where(FinancialExpense.status == status)
    if expense_type:
        stmt = stmt.where(FinancialExpense.expense_type == expense_type)
        cstmt = cstmt.where(FinancialExpense.expense_type == expense_type)
    total = int((await db.execute(cstmt)).scalar_one())
    rows = (await db.execute(stmt.order_by(desc(FinancialExpense.created_at)).offset(offset).limit(limit))).scalars().all()
    return {
        "total": total,
        "items": [
            {
                "id": str(e.id),
                "vendor_id": str(e.vendor_id) if e.vendor_id else None,
                "description": e.description,
                "category": e.category,
                "subcategory": e.subcategory,
                "cost_center": e.cost_center,
                "expense_type": e.expense_type,
                "status": e.status,
                "amount_cents": e.amount_cents,
                "amount_brl": cents_to_brl_str(e.amount_cents),
                "competence_month": e.competence_month,
                "due_date": e.due_date.isoformat() if e.due_date else None,
                "paid_at": e.paid_at.isoformat() if e.paid_at else None,
                "is_recurring": e.is_recurring,
                "receipt_ref": e.receipt_ref,
                "notes": e.notes,
                "created_by_email": e.created_by_email,
            }
            for e in rows
        ],
    }


@router.post("/finance/expenses", status_code=201, summary="Cadastrar despesa operacional em centavos")
async def create_expense(
    payload: ExpenseCreatePayload,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    exp = FinancialExpense(
        vendor_id=payload.vendor_id,
        description=payload.description.strip(),
        category=payload.category.strip(),
        subcategory=payload.subcategory,
        cost_center=payload.cost_center.strip(),
        expense_type=payload.expense_type,
        status=payload.status,
        amount_cents=payload.amount_cents,
        competence_month=payload.competence_month,
        due_date=payload.due_date,
        paid_at=payload.paid_at,
        is_recurring=payload.is_recurring,
        receipt_ref=payload.receipt_ref,
        notes=payload.notes,
        created_by_email=ctx.user.email,
    )
    db.add(exp)
    await db.flush()
    await _audit(db, ctx, "finance_expense_created", "financial_expense", str(exp.id), {"amount_cents": exp.amount_cents, "status": exp.status, "competence_month": exp.competence_month}, request)
    await db.commit()
    return {"id": str(exp.id), "amount_cents": exp.amount_cents, "amount_brl": cents_to_brl_str(exp.amount_cents), "status": exp.status}


@router.patch("/finance/expenses/{expense_id}", summary="Atualizar status/pagamento de despesa com justificativa")
async def update_expense_status(
    expense_id: uuid.UUID,
    payload: ExpenseStatusUpdate,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    exp = (await db.execute(select(FinancialExpense).where(FinancialExpense.id == expense_id))).scalar_one_or_none()
    if not exp:
        raise HTTPException(status_code=404, detail="Despesa não encontrada.")
    prev = exp.status
    exp.status = payload.status
    if payload.paid_at is not None:
        exp.paid_at = payload.paid_at
    elif payload.status == "paid" and exp.paid_at is None:
        exp.paid_at = datetime.now(timezone.utc)
    if payload.receipt_ref is not None:
        exp.receipt_ref = payload.receipt_ref
    await _audit(db, ctx, "finance_expense_updated", "financial_expense", str(exp.id), {"from": prev, "to": exp.status, "reason": payload.reason.strip()}, request)
    await db.commit()
    return {"id": str(exp.id), "previous_status": prev, "status": exp.status}


@router.get("/finance/revenues", summary="Listar receitas e conciliação multi-meio")
async def list_revenues(
    status: Optional[str] = Query(None),
    reconciliation_status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ctx: AdminContext = Depends(require_admin_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(FinancialRevenue)
    cstmt = select(func.count(FinancialRevenue.id))
    if status:
        stmt = stmt.where(FinancialRevenue.status == status)
        cstmt = cstmt.where(FinancialRevenue.status == status)
    if reconciliation_status:
        stmt = stmt.where(FinancialRevenue.reconciliation_status == reconciliation_status)
        cstmt = cstmt.where(FinancialRevenue.reconciliation_status == reconciliation_status)
    total = int((await db.execute(cstmt)).scalar_one())
    rows = (await db.execute(stmt.order_by(desc(FinancialRevenue.created_at)).offset(offset).limit(limit))).scalars().all()
    return {
        "total": total,
        "items": [
            {
                "id": str(r.id),
                "plan_code": r.plan_code,
                "payment_method": r.payment_method,
                "gateway_provider": r.gateway_provider,
                "gateway_tx_id": r.gateway_tx_id,
                "status": r.status,
                "gross_cents": r.gross_cents,
                "gross_brl": cents_to_brl_str(r.gross_cents),
                "fee_cents": r.fee_cents,
                "net_cents": r.net_cents,
                "net_brl": cents_to_brl_str(r.net_cents),
                "competence_date": r.competence_date.isoformat(),
                "reconciliation_status": r.reconciliation_status,
            }
            for r in rows
        ],
    }


@router.post("/finance/revenues", status_code=201, summary="Registrar receita para conciliação financeira")
async def create_revenue(
    payload: RevenueCreatePayload,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    # Transação de gateway é única: impedir que a mesma cobrança seja registrada duas vezes
    # (o que duplicaria receita/desconto). A restrição também é garantida no banco.
    gateway_tx_id = (payload.gateway_tx_id or "").strip() or None
    if gateway_tx_id:
        duplicate = (
            await db.execute(
                select(FinancialRevenue.id).where(FinancialRevenue.gateway_tx_id == gateway_tx_id)
            )
        ).scalar_one_or_none()
        if duplicate:
            raise HTTPException(
                status_code=409,
                detail="Transação de gateway já registrada. Não duplique receita ou desconto.",
            )

    # Liquidação manual exige data objetiva e prova de liquidação (referência/extrato ou
    # conciliação com transação identificada).
    if payload.status == "settled":
        if payload.settled_at is None:
            raise HTTPException(
                status_code=422,
                detail="Liquidação manual exige data de liquidação (settled_at).",
            )
        proof = (payload.settlement_proof or "").strip()
        has_reconciled_tx = bool(gateway_tx_id) and payload.reconciliation_status == "reconciled"
        if not proof and not has_reconciled_tx:
            raise HTTPException(
                status_code=422,
                detail="Liquidação manual exige prova (settlement_proof ou transação conciliada).",
            )

    # Desconto PIX precisa ter lastro na tabela de uso do desconto e não pode ser
    # aplicado sobre valor bruto já descontado (dupla dedução).
    if payload.payment_method == "pix" and payload.discount_cents > 0:
        tx_id = gateway_tx_id
        if not tx_id:
            raise HTTPException(
                status_code=422,
                detail="Desconto PIX exige identificador da transação (gateway_tx_id).",
            )
        usage = (
            await db.execute(
                sa_text(
                    "SELECT original_price_cents, discounted_price_cents, "
                    "coalesce(final_amount_cents, discounted_price_cents) AS final_cents, status "
                    "FROM pix_discount_usages WHERE provider_payment_id = :pid LIMIT 1"
                ),
                {"pid": tx_id},
            )
        ).mappings().first()
        if not usage:
            raise HTTPException(
                status_code=409,
                detail="Desconto PIX sem lastro em cobrança registrada (pix_discount_usages).",
            )
        expected_discount = max(
            0,
            int(usage["original_price_cents"]) - int(usage["final_cents"]),
        )
        if expected_discount <= 0 or int(payload.discount_cents) != expected_discount:
            raise HTTPException(
                status_code=409,
                detail="Desconto PIX divergente ou em duplicidade.",
            )
        if int(payload.gross_cents) != int(usage["original_price_cents"]):
            raise HTTPException(
                status_code=409,
                detail="Para desconto PIX, informe o valor bruto original e o desconto separadamente.",
            )

    settled_at = payload.settled_at if payload.status == "settled" else None
    received_at = payload.received_at
    if received_at is None and payload.status in ("confirmed", "settled"):
        received_at = settled_at or datetime.now(timezone.utc)
    net_cents = max(0, payload.gross_cents - payload.fee_cents - payload.discount_cents)
    rev = FinancialRevenue(
        user_id=payload.user_id,
        plan_code=payload.plan_code,
        payment_method=payload.payment_method,
        gateway_provider=payload.gateway_provider,
        gateway_tx_id=gateway_tx_id,
        status=payload.status,
        gross_cents=payload.gross_cents,
        fee_cents=payload.fee_cents,
        discount_cents=payload.discount_cents,
        net_cents=net_cents,
        coupon_code=payload.coupon_code,
        competence_date=payload.competence_date,
        received_at=received_at,
        settled_at=settled_at,
        reconciliation_status=payload.reconciliation_status,
        notes=payload.notes,
    )
    db.add(rev)
    await db.flush()
    await _audit(db, ctx, "finance_revenue_created", "financial_revenue", str(rev.id), {"gross_cents": rev.gross_cents, "net_cents": net_cents, "status": rev.status, "settled_at": rev.settled_at.isoformat() if rev.settled_at else None}, request)
    await db.commit()
    return {
        "id": str(rev.id),
        "gross_cents": rev.gross_cents,
        "net_cents": net_cents,
        "net_brl": cents_to_brl_str(net_cents),
        "status": rev.status,
        "settled_at": rev.settled_at.isoformat() if rev.settled_at else None,
    }


@router.get("/finance/webhooks", summary="Consultar eventos e fila de falhas de webhooks financeiros")
async def list_webhook_events(
    status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    ctx: AdminContext = Depends(require_admin_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(WebhookEventLog)
    if status:
        stmt = stmt.where(WebhookEventLog.status == status)
    rows = (await db.execute(stmt.order_by(desc(WebhookEventLog.created_at)).limit(limit))).scalars().all()
    return [
        {
            "id": str(w.id),
            "provider": w.provider,
            "event_id": w.event_id,
            "event_type": w.event_type,
            "status": w.status,
            "attempts": w.attempts,
            "error_detail": w.error_detail,
            "created_at": w.created_at.isoformat() if w.created_at else None,
        }
        for w in rows
    ]


# ============================================================================
# 5. MÓDULO 05 — PLANOS, CONTRATOS, ASSINATURAS E CUPONS
# ============================================================================

class CouponCreatePayload(BaseModel):
    code: str = Field(..., min_length=3, max_length=48)
    description: str = Field(..., min_length=4, max_length=200)
    discount_type: str = Field(..., pattern=r"^(percent|fixed_cents|courtesy_days)$")
    discount_value: int = Field(..., gt=0)
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None
    max_uses: Optional[int] = Field(default=None, ge=1)
    applicable_plan_codes: List[str] = Field(default_factory=list)


@router.get("/commercial/overview", summary="Planos comerciais (Trimestral/Semestral/Anual), Trial 7d, assinaturas e cupons")
async def get_commercial_overview(
    ctx: AdminContext = Depends(require_admin_permission("subscriptions:read")),
    db: AsyncSession = Depends(get_db),
):
    plans = (await db.execute(select(SubscriptionPlan).order_by(SubscriptionPlan.price_cents))).scalars().all()
    coupons = (await db.execute(select(CommercialCoupon).order_by(desc(CommercialCoupon.created_at)))).scalars().all()
    subs_by_status = (
        await db.execute(select(Subscription.status, func.count(Subscription.id)).group_by(Subscription.status))
    ).all()
    return {
        "trial_policy": {
            "duration_days": 7,
            "preserved": True,
            "note": "Trial de 7 dias preservado conforme estratégia comercial vigente (sem alteração de preços sem autorização).",
        },
        "plans": [
            {
                "id": str(p.id),
                "code": p.code,
                "name": p.name,
                "price_cents": p.price_cents,
                "price_brl": cents_to_brl_str(p.price_cents),
                "duration_months": p.duration_months,
                "is_active": p.is_active,
            }
            for p in plans
        ],
        "subscriptions_by_status": {
            (st.value if hasattr(st, "value") else str(st)): int(cnt) for st, cnt in subs_by_status
        },
        "coupons": [
            {
                "id": str(c.id),
                "code": c.code,
                "description": c.description,
                "discount_type": c.discount_type,
                "discount_value": c.discount_value,
                "max_uses": c.max_uses,
                "current_uses": c.current_uses,
                "applicable_plan_codes": c.applicable_plan_codes,
                "is_active": c.is_active,
                "valid_until": c.valid_until.isoformat() if c.valid_until else None,
            }
            for c in coupons
        ],
    }


@router.post("/commercial/coupons", status_code=201, summary="Criar cupom comercial ou cortesia controlada")
async def create_commercial_coupon(
    payload: CouponCreatePayload,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("subscriptions:write")),
    db: AsyncSession = Depends(get_db),
):
    clean_code = payload.code.strip().upper()
    if payload.discount_type == "percent" and payload.discount_value > 100:
        raise HTTPException(status_code=400, detail="Desconto percentual não pode exceder 100%.")
    existing = (await db.execute(select(CommercialCoupon).where(CommercialCoupon.code == clean_code))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail=f"Cupom {clean_code} já existe.")

    coupon = CommercialCoupon(
        code=clean_code,
        description=payload.description.strip(),
        discount_type=payload.discount_type,
        discount_value=payload.discount_value,
        valid_from=payload.valid_from,
        valid_until=payload.valid_until,
        max_uses=payload.max_uses,
        applicable_plan_codes=payload.applicable_plan_codes,
        is_active=True,
        created_by_email=ctx.user.email,
    )
    db.add(coupon)
    await db.flush()
    await _audit(db, ctx, "commercial_coupon_created", "commercial_coupon", str(coupon.id), {"code": clean_code, "type": payload.discount_type, "value": payload.discount_value}, request)
    await db.commit()
    return {"id": str(coupon.id), "code": coupon.code, "is_active": coupon.is_active}


@router.patch("/commercial/coupons/{coupon_id}/toggle", summary="Ativar ou desativar cupom comercial")
async def toggle_commercial_coupon(
    coupon_id: uuid.UUID,
    request: Request,
    ctx: AdminContext = Depends(require_admin_permission("subscriptions:write")),
    db: AsyncSession = Depends(get_db),
):
    c = (await db.execute(select(CommercialCoupon).where(CommercialCoupon.id == coupon_id))).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Cupom não encontrado.")
    c.is_active = not c.is_active
    await _audit(db, ctx, "commercial_coupon_toggled", "commercial_coupon", str(c.id), {"code": c.code, "is_active": c.is_active}, request)
    await db.commit()
    return {"id": str(c.id), "code": c.code, "is_active": c.is_active}
