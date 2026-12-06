import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import require_role
from app.core.config import settings
from app.core.database import get_db
from app.models.admin_audit import AdminAuditLog
from app.models.essay import Essay
from app.models.exam import Exam, ExamBoard
from app.models.lei_seca import LegalNorm, UserFeedback
from app.models.question import Question, QuestionAttempt, SimulatedExamAttempt
from app.models.subscription import AccessEntitlement, AccessStateEnum, Subscription, SubscriptionPlan
from app.models.user import User, UserRoleEnum

logger = logging.getLogger("admin_console_api")
router = APIRouter()


async def record_admin_audit(
    db: AsyncSession,
    admin_user: User,
    action: str,
    target_type: Optional[str] = None,
    target_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
) -> None:
    """Registra ação administrativa na trilha de auditoria."""
    entry = AdminAuditLog(
        admin_user_id=admin_user.id,
        admin_email=admin_user.email,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details_json=details or {},
        ip_address=ip_address,
    )
    db.add(entry)
    await db.flush()


@router.get("/executive-summary", summary="Visão Geral Executiva do Console Gerencial")
async def get_executive_summary(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Retorna KPIs reais consolidados da plataforma para o painel executivo /gestao."""
    now = datetime.now(timezone.utc)
    d7 = now - timedelta(days=7)
    d30 = now - timedelta(days=30)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    active_users = (await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar_one()
    new_users_7d = (await db.execute(select(func.count(User.id)).where(User.created_at >= d7))).scalar_one()
    new_users_30d = (await db.execute(select(func.count(User.id)).where(User.created_at >= d30))).scalar_one()

    trial_active = (
        await db.execute(
            select(func.count(AccessEntitlement.id)).where(
                AccessEntitlement.status == AccessStateEnum.TRIAL_ACTIVE.value
            )
        )
    ).scalar_one()
    trial_expired = (
        await db.execute(
            select(func.count(AccessEntitlement.id)).where(
                AccessEntitlement.status == AccessStateEnum.TRIAL_EXPIRED.value
            )
        )
    ).scalar_one()
    paid_active = (
        await db.execute(
            select(func.count(AccessEntitlement.id)).where(
                AccessEntitlement.status == AccessStateEnum.SUBSCRIPTION_ACTIVE.value
            )
        )
    ).scalar_one()

    total_questions = (await db.execute(select(func.count(Question.id)))).scalar_one()
    attempts_today = (
        await db.execute(select(func.count(QuestionAttempt.id)).where(QuestionAttempt.created_at >= today_start))
    ).scalar_one()
    attempts_30d = (
        await db.execute(select(func.count(QuestionAttempt.id)).where(QuestionAttempt.created_at >= d30))
    ).scalar_one()
    simulated_completed = (await db.execute(select(func.count(SimulatedExamAttempt.id)))).scalar_one()
    essays_total = (await db.execute(select(func.count(Essay.id)))).scalar_one()
    vade_mecum_norms = (await db.execute(select(func.count(LegalNorm.id)))).scalar_one()
    open_feedbacks = (
        await db.execute(select(func.count(UserFeedback.id)).where(UserFeedback.status != "resolved"))
    ).scalar_one()
    pending_review_q = (
        await db.execute(select(func.count(Question.id)).where(Question.review_status == "needs_review"))
    ).scalar_one()

    # Receita PIX confirmada (se houver registros em pix_discount_usages)
    pix_confirmed_cents = 0
    pix_confirmed_count = 0
    try:
        pix_res = await db.execute(
            text(
                "SELECT count(*), COALESCE(SUM(discounted_price_cents), 0) "
                "FROM pix_discount_usages WHERE status IN ('confirmed', 'received', 'paid', 'PAID')"
            )
        )
        row = pix_res.first()
        if row:
            pix_confirmed_count = int(row[0] or 0)
            pix_confirmed_cents = int(row[1] or 0)
    except Exception:
        pass

    recent_users_rows = (
        await db.execute(
            select(User.id, User.full_name, User.email, User.role, User.is_active, User.created_at)
            .order_by(desc(User.created_at))
            .limit(8)
        )
    ).all()

    denom = paid_active + trial_active + trial_expired
    conversion_rate_pct = round((paid_active / denom) * 100, 1) if denom > 0 else 0.0

    return {
        "admin_user": {
            "id": str(current_user.id),
            "full_name": current_user.full_name,
            "email": current_user.email,
        },
        "environment": settings.ENVIRONMENT,
        "users": {
            "total": total_users,
            "active": active_users,
            "new_7d": new_users_7d,
            "new_30d": new_users_30d,
            "trial_active": trial_active,
            "trial_expired": trial_expired,
            "paid_active": paid_active,
            "conversion_rate_pct": conversion_rate_pct,
        },
        "engagement": {
            "total_questions": total_questions,
            "attempts_today": attempts_today,
            "attempts_30d": attempts_30d,
            "simulated_completed": simulated_completed,
            "essays_evaluated": essays_total,
            "vade_mecum_norms": vade_mecum_norms,
        },
        "operations": {
            "open_feedbacks": open_feedbacks,
            "pending_review_questions": pending_review_q,
            "pix_confirmed_count": pix_confirmed_count,
            "pix_confirmed_brl": round(pix_confirmed_cents / 100.0, 2),
        },
        "recent_users": [
            {
                "id": str(u.id),
                "full_name": u.full_name,
                "email": u.email,
                "role": u.role.value if hasattr(u.role, "value") else str(u.role),
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in recent_users_rows
        ],
    }


class UpdateUserStatusRequest(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = Field(default=None, description="student | admin | auditor")


@router.patch("/users/{target_user_id}/status", summary="Ativar/Desativar ou Alterar Papel de Usuário")
async def update_user_status(
    target_user_id: uuid.UUID,
    payload: UpdateUserStatusRequest,
    request: Request,
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Permite ativar/desativar contas ou alterar papel com proteção contra auto-bloqueio."""
    target = (await db.execute(select(User).where(User.id == target_user_id))).scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")

    if target.id == current_user.id:
        if payload.is_active is False:
            raise HTTPException(status_code=400, detail="Você não pode desativar sua própria conta administrativa.")
        if payload.role and payload.role.lower() != UserRoleEnum.ADMIN.value:
            raise HTTPException(status_code=400, detail="Você não pode remover seu próprio papel de administrador.")

    changes: Dict[str, Any] = {}
    if payload.is_active is not None and payload.is_active != target.is_active:
        changes["is_active"] = {"from": target.is_active, "to": payload.is_active}
        target.is_active = payload.is_active

    if payload.role is not None:
        role_norm = payload.role.strip().lower()
        valid_roles = {r.value: r for r in UserRoleEnum}
        if role_norm not in valid_roles:
            raise HTTPException(status_code=400, detail=f"Papel inválido. Use: {', '.join(valid_roles.keys())}.")
        old_role = target.role.value if hasattr(target.role, "value") else str(target.role)
        if role_norm != old_role:
            changes["role"] = {"from": old_role, "to": role_norm}
            target.role = valid_roles[role_norm]

    if changes:
        client_ip = request.client.host if request.client else None
        await record_admin_audit(
            db=db,
            admin_user=current_user,
            action="update_user_status",
            target_type="user",
            target_id=str(target.id),
            details={"target_email": target.email, "changes": changes},
            ip_address=client_ip,
        )
        await db.commit()
        await db.refresh(target)

    return {
        "id": str(target.id),
        "email": target.email,
        "full_name": target.full_name,
        "is_active": target.is_active,
        "role": target.role.value if hasattr(target.role, "value") else str(target.role),
        "changes": changes,
    }


@router.get("/payments", summary="Listar Assinaturas e Cobranças PIX")
async def list_admin_payments(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(50, ge=1, le=200),
):
    """Lista assinaturas e registros de cobrança PIX (AbacatePay)."""
    sub_stmt = (
        select(Subscription, User.full_name, User.email, SubscriptionPlan.name, SubscriptionPlan.code)
        .join(User, Subscription.user_id == User.id)
        .outerjoin(SubscriptionPlan, Subscription.plan_id == SubscriptionPlan.id)
        .order_by(desc(Subscription.created_at))
        .limit(limit)
    )
    subs = (await db.execute(sub_stmt)).all()

    pix_items: List[Dict[str, Any]] = []
    try:
        pix_rows = (
            await db.execute(
                text(
                    "SELECT p.id, p.plan_code, p.discount_percentage, p.original_price_cents, "
                    "p.discounted_price_cents, p.provider_payment_id, p.status, p.created_at, u.email, u.full_name "
                    "FROM pix_discount_usages p LEFT JOIN users u ON u.id = p.user_id "
                    "ORDER BY p.created_at DESC LIMIT :lim"
                ),
                {"lim": limit},
            )
        ).all()
        for r in pix_rows:
            pix_items.append({
                "id": str(r[0]),
                "plan_code": r[1],
                "discount_percentage": r[2],
                "original_brl": round((r[3] or 0) / 100.0, 2),
                "discounted_brl": round((r[4] or 0) / 100.0, 2),
                "provider_payment_id": r[5],
                "status": r[6],
                "created_at": r[7].isoformat() if r[7] else None,
                "user_email": r[8],
                "user_name": r[9],
            })
    except Exception:
        pass

    return {
        "subscriptions": [
            {
                "id": str(s.id),
                "user_name": u_name,
                "user_email": u_email,
                "plan_name": p_name or "Plano",
                "plan_code": p_code,
                "status": s.status,
                "payment_provider": s.payment_provider,
                "external_payment_id": s.external_payment_id,
                "starts_at": s.starts_at.isoformat() if s.starts_at else None,
                "expires_at": s.expires_at.isoformat() if s.expires_at else None,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s, u_name, u_email, p_name, p_code in subs
        ],
        "pix_charges": pix_items,
    }


@router.get("/feedbacks", summary="Listar Relatos e Feedbacks de Estudantes")
async def list_admin_feedbacks(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
):
    stmt = (
        select(UserFeedback, User.full_name, User.email)
        .outerjoin(User, UserFeedback.user_id == User.id)
        .order_by(desc(UserFeedback.created_at))
        .limit(limit)
    )
    if status_filter and status_filter != "all":
        stmt = stmt.where(UserFeedback.status == status_filter)
    rows = (await db.execute(stmt)).all()
    return [
        {
            "id": str(fb.id),
            "user_name": u_name or "Estudante",
            "user_email": u_email or "—",
            "page_path": fb.page_path,
            "category": fb.category,
            "message": fb.message,
            "status": fb.status,
            "created_at": fb.created_at.isoformat() if fb.created_at else None,
        }
        for fb, u_name, u_email in rows
    ]


class UpdateFeedbackStatusRequest(BaseModel):
    status: str = Field(..., description="open | in_progress | resolved")


@router.patch("/feedbacks/{feedback_id}", summary="Atualizar Status de Feedback")
async def update_admin_feedback(
    feedback_id: uuid.UUID,
    payload: UpdateFeedbackStatusRequest,
    request: Request,
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    fb = (await db.execute(select(UserFeedback).where(UserFeedback.id == feedback_id))).scalar_one_or_none()
    if not fb:
        raise HTTPException(status_code=404, detail="Feedback não encontrado.")
    allowed = {"open", "in_progress", "resolved"}
    st = payload.status.strip().lower()
    if st not in allowed:
        raise HTTPException(status_code=400, detail="Status inválido. Use: open, in_progress ou resolved.")
    old_st = fb.status
    fb.status = st
    await record_admin_audit(
        db=db,
        admin_user=current_user,
        action="update_feedback_status",
        target_type="user_feedback",
        target_id=str(fb.id),
        details={"from": old_st, "to": st},
        ip_address=request.client.host if request.client else None,
    )
    await db.commit()
    return {"id": str(fb.id), "status": fb.status}


@router.get("/audit-logs", summary="Trilha de Auditoria Administrativa")
async def list_admin_audit_logs(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(60, ge=1, le=200),
):
    rows = (
        await db.execute(select(AdminAuditLog).order_by(desc(AdminAuditLog.created_at)).limit(limit))
    ).scalars().all()
    return [
        {
            "id": str(log.id),
            "admin_email": log.admin_email,
            "action": log.action,
            "target_type": log.target_type,
            "target_id": log.target_id,
            "details": log.details_json,
            "ip_address": log.ip_address,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        }
        for log in rows
    ]


@router.get("/exams", summary="Listar Concursos do Catálogo com Contagem de Questões")
async def list_admin_exams(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(100, ge=1, le=300),
):
    stmt = (
        select(
            Exam.id,
            Exam.title,
            Exam.organization,
            Exam.year,
            Exam.is_active,
            ExamBoard.name,
            func.count(Question.id),
        )
        .outerjoin(ExamBoard, Exam.board_id == ExamBoard.id)
        .outerjoin(Question, Question.exam_id == Exam.id)
        .group_by(Exam.id, Exam.title, Exam.organization, Exam.year, Exam.is_active, ExamBoard.name)
        .order_by(desc(Exam.created_at))
        .limit(limit)
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "id": str(eid),
            "title": title,
            "institution": institution,
            "year": year,
            "is_active": is_active,
            "board_name": bname or "—",
            "questions_count": int(qcount or 0),
        }
        for eid, title, institution, year, is_active, bname, qcount in rows
    ]


@router.patch("/exams/{exam_id}/toggle", summary="Ativar ou Ocultar Concurso no Catálogo")
async def toggle_admin_exam(
    exam_id: uuid.UUID,
    request: Request,
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ex = (await db.execute(select(Exam).where(Exam.id == exam_id))).scalar_one_or_none()
    if not ex:
        raise HTTPException(status_code=404, detail="Concurso não encontrado.")
    ex.is_active = not ex.is_active
    await record_admin_audit(
        db=db,
        admin_user=current_user,
        action="toggle_exam_active",
        target_type="exam",
        target_id=str(ex.id),
        details={"title": ex.title, "is_active": ex.is_active},
        ip_address=request.client.host if request.client else None,
    )
    await db.commit()
    return {"id": str(ex.id), "is_active": ex.is_active}



# ═══════════════════════════════════════════════════════════════════════════
# SEGURANÇA CADASTRAL E PREVENÇÃO DE FRAUDES (ADMIN RBAC)
# ═══════════════════════════════════════════════════════════════════════════
from app.models.security import SecurityEvent, SecurityRuleConfig, TrialCpfLedger
from app.services.fraud_risk_engine import get_security_rules


class SecurityRuleUpdatePayload(BaseModel):
    max_registrations_per_ip_24h: int = Field(default=5, ge=1, le=100)
    max_accounts_per_device_30d: int = Field(default=3, ge=1, le=50)
    medium_risk_threshold: int = Field(default=35, ge=10, le=90)
    high_risk_threshold: int = Field(default=70, ge=20, le=100)
    block_disposable_emails: bool = True
    require_email_verification: bool = True
    turnstile_enabled: bool = False


class SecurityEventReviewPayload(BaseModel):
    decision: str = Field(..., pattern="^(approved|blocked)$")
    notes: Optional[str] = Field(default=None, max_length=300)


@router.get("/security/overview")
async def admin_security_overview(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRoleEnum.ADMIN)),
):
    total_users = (await db.execute(select(func.count(User.id)))).scalar() or 0
    verified_users = (await db.execute(select(func.count(User.id)).where(User.is_verified.is_(True)))).scalar() or 0
    pending_users = total_users - verified_users
    trial_ledger_count = (await db.execute(select(func.count(TrialCpfLedger.id)))).scalar() or 0

    event_counts_rows = (
        await db.execute(
            select(SecurityEvent.event_type, func.count(SecurityEvent.id)).group_by(SecurityEvent.event_type)
        )
    ).all()
    counts = {row[0]: int(row[1]) for row in event_counts_rows}

    pending_reviews = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(SecurityEvent.status == "pending_review")
        )
    ).scalar() or 0

    return {
        "total_users": int(total_users),
        "verified_users": int(verified_users),
        "pending_verification_users": int(pending_users),
        "trial_ledger_entries": int(trial_ledger_count),
        "pending_reviews": int(pending_reviews),
        "invalid_cpf_attempts": counts.get("register_invalid_cpf", 0),
        "duplicate_attempts": counts.get("register_duplicate", 0),
        "disposable_email_attempts": counts.get("register_disposable_email", 0),
        "trial_reuse_blocked": counts.get("register_trial_reuse_blocked", 0),
        "honeypot_blocked": counts.get("register_honeypot", 0),
        "medium_risk_events": counts.get("register_risk_medium", 0),
        "high_risk_events": counts.get("register_risk_high", 0),
        "emails_verified_events": counts.get("email_verified", 0),
    }


@router.get("/security/events")
async def admin_security_events(
    limit: int = 50,
    status_filter: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRoleEnum.ADMIN)),
):
    stmt = select(SecurityEvent).order_by(SecurityEvent.created_at.desc()).limit(min(max(limit, 1), 200))
    if status_filter:
        stmt = stmt.where(SecurityEvent.status == status_filter)
    rows = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": str(ev.id),
            "event_type": ev.event_type,
            "risk_level": ev.risk_level,
            "risk_score": ev.risk_score,
            "ip_address": ev.ip_address,
            "masked_cpf": ev.masked_cpf,
            "email_masked": ev.email_masked,
            "user_id": str(ev.user_id) if ev.user_id else None,
            "status": ev.status,
            "details": ev.details or {},
            "created_at": ev.created_at.isoformat() if ev.created_at else None,
        }
        for ev in rows
    ]


@router.post("/security/events/{event_id}/review")
async def admin_review_security_event(
    event_id: uuid.UUID,
    payload: SecurityEventReviewPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRoleEnum.ADMIN)),
):
    ev = (await db.execute(select(SecurityEvent).where(SecurityEvent.id == event_id))).scalar_one_or_none()
    if not ev:
        raise HTTPException(status_code=404, detail="Evento de segurança não encontrado.")
    ev.status = payload.decision
    details = dict(ev.details or {})
    details["reviewed_by"] = current_user.email
    if payload.notes:
        details["review_notes"] = payload.notes
    ev.details = details
    if payload.decision == "approved" and ev.user_id:
        u = (await db.execute(select(User).where(User.id == ev.user_id))).scalar_one_or_none()
        if u:
            u.is_active = True
    await db.commit()
    return {"id": str(ev.id), "status": ev.status}


@router.get("/security/rules")
async def admin_get_security_rules(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRoleEnum.ADMIN)),
):
    cfg = await get_security_rules(db)
    await db.commit()
    return {
        "max_registrations_per_ip_24h": cfg.max_registrations_per_ip_24h,
        "max_accounts_per_device_30d": cfg.max_accounts_per_device_30d,
        "medium_risk_threshold": cfg.medium_risk_threshold,
        "high_risk_threshold": cfg.high_risk_threshold,
        "block_disposable_emails": cfg.block_disposable_emails,
        "require_email_verification": cfg.require_email_verification,
        "turnstile_enabled": cfg.turnstile_enabled,
    }


@router.put("/security/rules")
async def admin_update_security_rules(
    payload: SecurityRuleUpdatePayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRoleEnum.ADMIN)),
):
    cfg = await get_security_rules(db)
    cfg.max_registrations_per_ip_24h = payload.max_registrations_per_ip_24h
    cfg.max_accounts_per_device_30d = payload.max_accounts_per_device_30d
    cfg.medium_risk_threshold = payload.medium_risk_threshold
    cfg.high_risk_threshold = payload.high_risk_threshold
    cfg.block_disposable_emails = payload.block_disposable_emails
    cfg.require_email_verification = payload.require_email_verification
    cfg.turnstile_enabled = payload.turnstile_enabled
    await db.commit()
    return {"message": "Regras de segurança atualizadas com sucesso."}
