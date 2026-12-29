import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.admin_rbac import AdminContext, require_admin_permission, require_admin_user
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
    ctx: Annotated[AdminContext, Depends(require_admin_permission("executive:read"))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Retorna KPIs reais consolidados da plataforma para o painel executivo /gestao."""
    current_user = ctx.user
    finance = "finance:read" in ctx.permissions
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

    # Classificação completa de usuários ativos (elimina divergência de contas admin/cortesia/outros)
    admins_active = (
        await db.execute(
            select(func.count(User.id)).where(
                User.is_active == True,
                User.role == UserRoleEnum.ADMIN,
            )
        )
    ).scalar_one()
    courtesy_active = (
        await db.execute(
            select(func.count(AccessEntitlement.id)).where(
                AccessEntitlement.status == AccessStateEnum.ACCESS_GRANTED_ADMIN.value
            )
        )
    ).scalar_one()
    inactive_users = max(0, int(total_users) - int(active_users))
    classified_active = int(paid_active) + int(trial_active) + int(trial_expired) + int(courtesy_active) + int(admins_active)
    other_active_users = max(0, int(active_users) - classified_active)

    # Receita PIX confirmada (honestidade de dados: nunca mascarar falha SQL como zero)
    if finance:
        pix_confirmed_cents: Optional[int] = 0
        pix_confirmed_count: Optional[int] = 0
        pix_data_status = "observed"
        pix_error_detail: Optional[str] = None
        try:
            async with db.begin_nested():
                pix_res = await db.execute(
                    text(
                        "SELECT count(*), COALESCE(SUM(coalesce(to_jsonb(p)->>'final_price_cents',to_jsonb(p)->>'discounted_price_cents')::bigint), 0) "
                        "FROM pix_discount_usages p WHERE lower(status) IN ('confirmed','received','paid')"
                    )
                )
                row = pix_res.first()
            if row:
                pix_confirmed_count = int(row[0] or 0)
                pix_confirmed_cents = int(row[1] or 0)
        except Exception as exc:
            pix_confirmed_count = None
            pix_confirmed_cents = None
            pix_data_status = "error"
            pix_error_detail = f"Falha ao consultar pix_discount_usages: {type(exc).__name__}"

    else:
        pix_confirmed_count = pix_confirmed_cents = None
        pix_data_status = "restricted"
        pix_error_detail = "Acesso restrito ao financeiro."

    recent_users_rows = []
    if "users:read" in ctx.permissions:
        recent_users_rows = (
            await db.execute(
                select(User.id, User.full_name, User.email, User.role, User.is_active, User.created_at)
                .order_by(desc(User.created_at))
                .limit(8)
            )
        ).all()

    denom = paid_active + trial_active + trial_expired
    conversion_rate_pct = round((paid_active / denom) * 100, 1) if denom > 0 else 0.0

    funnel = {}
    if finance and settings.BRAND_NAME.lower() == "moy":
        async with db.begin_nested():
            funnel = dict((await db.execute(text("""
              WITH trials AS (SELECT user_id,min(starts_at) started,max(expires_at) expiry
                FROM access_entitlements WHERE access_type='trial_7d' GROUP BY user_id),
              paid AS (SELECT DISTINCT ON (s.user_id) s.user_id,o.plan_code,
                split_part(o.payment_method,' ',1) method
                FROM subscriptions s JOIN trials t ON t.user_id=s.user_id
                JOIN customer_contracts c ON c.external_payment_id=s.external_payment_id AND c.user_id=s.user_id
                JOIN commercial_offer_snapshots o ON o.id=c.offer_snapshot_id
                WHERE s.starts_at>=t.started AND c.payment_status='confirmed' ORDER BY s.user_id,s.starts_at)
              SELECT (SELECT count(*) FROM users WHERE lower(role::text)='student') AS "Cadastros de alunos",
              count(*) AS "Trials iniciados", count(*) FILTER (WHERE expiry<=now()) AS "Trials encerrados",
              count(p.user_id) AS "Conversões",round(100.0*count(p.user_id)/nullif(count(*),0),2) AS "Trial → assinatura (%)",
              (SELECT count(DISTINCT sp.user_id) FROM study_plan_items i JOIN study_plans sp ON sp.id=i.study_plan_id
                WHERE i.started_at IS NOT NULL) AS "Iniciaram estudos",
              (SELECT count(DISTINCT user_id) FROM question_attempts WHERE created_at>now()-interval '7 days') AS "Responderam questões em 7 dias",
              (SELECT count(DISTINCT c.external_payment_id) FROM customer_contracts c
                JOIN subscription_events e ON e.metadata->>'payment_id'=c.external_payment_id
                WHERE e.event_type='MOY_DEV_CARD_APPROVAL_OBSERVED' AND c.payment_status='pending')
                AS "DEV aprovado sem confirmação contratual",
              (SELECT count(DISTINCT c.external_payment_id) FROM customer_contracts c
                JOIN subscription_events e ON e.metadata->>'payment_id'=c.external_payment_id
                WHERE e.metadata->>'terminal_status' IN ('CANCELLED','EXPIRED')
                AND c.payment_status IN ('expired','cancelled','pending'))
                AS "Checkouts expirados ou cancelados",
              (SELECT count(*) FROM customer_contracts WHERE payment_status='confirmed') AS "Pagamentos confirmados",
              (SELECT count(*) FROM subscriptions WHERE payment_provider='abacatepay') AS "Assinaturas emitidas",
              (SELECT count(*) FROM customer_contracts WHERE payment_status='pending'
                AND external_payment_id IS NOT NULL AND accepted_at<now()-interval '1 hour') AS "Pendentes há mais de 1h",
              (SELECT count(*) FROM customer_contracts c JOIN commercial_offer_snapshots o ON c.offer_snapshot_id=o.id
                WHERE c.external_payment_id IS NOT NULL AND c.payment_status='pending' AND o.payment_method LIKE 'PIX%'
                  AND c.accepted_at < now()-interval '1 hour') AS "PIX sem confirmação após 1h",
              (SELECT count(*) FROM customer_contracts c WHERE c.payment_status='confirmed'
                AND NOT EXISTS(SELECT 1 FROM financial_revenues r WHERE r.gateway_tx_id=c.external_payment_id)) AS "A conciliar",
              (SELECT sum(gross_cents) FROM financial_revenues WHERE status IN ('confirmed','settled')) AS "Bruto (centavos)",
              (SELECT sum(discount_cents) FROM financial_revenues WHERE status IN ('confirmed','settled')) AS "Descontos (centavos)",
              (SELECT sum(fee_cents) FROM financial_revenues WHERE status IN ('confirmed','settled')) AS "Tarifas (centavos)",
              (SELECT sum(net_cents) FROM financial_revenues WHERE status='confirmed') AS "Líquido a receber (centavos)",
              (SELECT sum(net_cents) FROM financial_revenues WHERE status='settled' AND settled_at IS NOT NULL) AS "Liquidado (centavos)",
              (SELECT jsonb_object_agg(label,n) FROM (SELECT plan_code||' / '||method label,count(*) n FROM paid GROUP BY 1) a) detail
              FROM trials t LEFT JOIN paid p USING(user_id)
            """))).mappings().one())
            funnel.update(funnel.pop("detail") or {})
            for method, count in (await db.execute(text("""
                SELECT metadata->>'method', count(DISTINCT metadata->>'payment_id')
                FROM subscription_events
                WHERE event_type='PLG_CHECKOUT' AND metadata->>'method' IN ('card','pix')
                GROUP BY 1
            """))).all():
                label = "Cartão" if method == "card" else "PIX"
                funnel[f"Checkout iniciado · {label}"] = count
            funnel["Visita → trial (%)"] = await db.scalar(text("""
                SELECT round(100.0 * count(DISTINCT metadata->>'session') FILTER (WHERE event_type='PLG_trial')
                    / nullif(count(DISTINCT metadata->>'session') FILTER (WHERE event_type='PLG_visit'),0),2)
                FROM subscription_events WHERE event_type IN ('PLG_visit','PLG_trial')
            """))
            for label,event in [("Visitas consentidas","visit"),("Cliques","cta"),("Cadastro iniciado","register"),
                                ("Modal exibido","modal"),("Plano selecionado","plan"),("Checkout iniciado","CHECKOUT")]:
                funnel[label] = await db.scalar(text("""
                    SELECT nullif(count(DISTINCT coalesce(metadata->>'session',metadata->>'payment_id')),0)
                    FROM subscription_events WHERE event_type=:event
                """),{"event":"PLG_"+event})

    return {
        "funnel": funnel,
        "admin_user": {
            "id": str(current_user.id),
            "full_name": current_user.full_name,
            "email": current_user.email,
        },
        "environment": settings.ENVIRONMENT,
        "users": {
            "total": total_users,
            "active": active_users,
            "inactive": inactive_users,
            "admins_active": admins_active,
            "courtesy_active": courtesy_active,
            "other_active": other_active_users,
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
            "pix_confirmed_brl": round(pix_confirmed_cents / 100.0, 2) if pix_confirmed_cents is not None else None,
            "pix_data_status": pix_data_status,
            "pix_error_detail": pix_error_detail,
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
    current_user: Annotated[User, Depends(require_admin_user("security:write"))],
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
    current_user: Annotated[User, Depends(require_admin_user("finance:read"))],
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
    current_user: Annotated[User, Depends(require_admin_user("support:read"))],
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
    current_user: Annotated[User, Depends(require_admin_user("support:write"))],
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
    current_user: Annotated[User, Depends(require_admin_user("audit:read"))],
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
    current_user: Annotated[User, Depends(require_admin_user("academic:read"))],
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
    current_user: Annotated[User, Depends(require_admin_user("academic:publish"))],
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
    current_user: User = Depends(require_admin_user("security:read")),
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
    current_user: User = Depends(require_admin_user("security:read")),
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
    current_user: User = Depends(require_admin_user("security:write")),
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
    current_user: User = Depends(require_admin_user("security:read")),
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
    current_user: User = Depends(require_admin_user("security:write")),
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


# ============================================================================
# CONTROLE INDEPENDENTE DO MODO DE MANUTENÇÃO (REQUISITO P0) & RBAC GRANULAR
# ============================================================================

class MaintenanceScopeUpdatePayload(BaseModel):
    enabled: Optional[bool] = None
    title: Optional[str] = Field(default=None, max_length=180)
    message: Optional[str] = Field(default=None, max_length=2000)
    scheduled_start_at: Optional[datetime] = None
    scheduled_end_at: Optional[datetime] = None
    estimated_return_at: Optional[datetime] = None
    clear_schedule: bool = False
    clear_estimated_return: bool = False
    reason: str = Field(..., min_length=5, max_length=1000)
    confirm_global: bool = False


class CancelSchedulePayload(BaseModel):
    reason: str = Field(..., min_length=5, max_length=1000)


class AssignRbacRolePayload(BaseModel):
    rbac_role: str = Field(..., min_length=2, max_length=48)
    reason: str = Field(..., min_length=5, max_length=500)


@router.get("/maintenance", summary="Estado real, agendamentos e histórico da Central de Manutenção")
async def get_admin_maintenance_center(
    history_limit: int = Query(30, ge=1, le=200),
    verify_public: bool = Query(False, description="Executa verificação HTTP real no domínio público."),
    ctx=Depends(require_admin_permission("maintenance:read")),
    db: AsyncSession = Depends(get_db),
):
    from app.services.maintenance_service import get_admin_maintenance_overview

    return await get_admin_maintenance_overview(
        db, history_limit=history_limit, verify_public=verify_public
    )


@router.get("/maintenance/verify-public", summary="Verificação HTTP real do estado da manutenção no domínio público")
async def verify_admin_maintenance_public(
    ctx=Depends(require_admin_permission("maintenance:read")),
    db: AsyncSession = Depends(get_db),
):
    from app.services.maintenance_service import (
        get_cloudflare_integration_status,
        get_public_maintenance_snapshot,
    )

    snapshot = await get_public_maintenance_snapshot(db, use_cache=False)
    active = set(snapshot.get("active_scopes") or [])
    expected_landing = "landing_page" in active or "global_system" in active
    cf_status = await get_cloudflare_integration_status(
        expected_landing_enabled=expected_landing,
        verify_public=True,
    )
    return {
        "configured_active_scopes": sorted(active),
        "expected_landing_maintenance": expected_landing,
        "cloudflare": cf_status,
    }


@router.put("/maintenance/{scope_key}", summary="Ativar, desativar ou agendar manutenção por escopo independente")
async def update_admin_maintenance_scope(
    scope_key: str,
    payload: MaintenanceScopeUpdatePayload,
    request: Request,
    ctx=Depends(require_admin_permission("maintenance:write")),
    db: AsyncSession = Depends(get_db),
):
    from app.services.maintenance_service import VALID_SCOPE_KEYS, update_maintenance_scope

    if scope_key not in VALID_SCOPE_KEYS:
        raise HTTPException(status_code=404, detail=f"Escopo de manutenção inválido: {scope_key}")

    if scope_key == "global_system":
        if "maintenance:global" not in ctx.permissions:
            raise HTTPException(status_code=403, detail="Permissão maintenance:global exigida para manutenção geral.")
        if (payload.enabled is True or payload.scheduled_start_at is not None) and not payload.confirm_global:
            raise HTTPException(
                status_code=400,
                detail="Ativação ou agendamento de manutenção geral exige confirmação explícita (confirm_global=true).",
            )

    try:
        return await update_maintenance_scope(
            db,
            scope_key=scope_key,
            actor=ctx.user,
            reason=payload.reason,
            enabled=payload.enabled,
            title=payload.title,
            message=payload.message,
            scheduled_start_at=payload.scheduled_start_at,
            scheduled_end_at=payload.scheduled_end_at,
            estimated_return_at=payload.estimated_return_at,
            clear_schedule=payload.clear_schedule,
            clear_estimated_return=payload.clear_estimated_return,
            ip_address=request.client.host if request.client else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/maintenance/{scope_key}/cancel-schedule", summary="Cancelar janela de manutenção agendada")
async def cancel_admin_maintenance_schedule(
    scope_key: str,
    payload: CancelSchedulePayload,
    request: Request,
    ctx=Depends(require_admin_permission("maintenance:write")),
    db: AsyncSession = Depends(get_db),
):
    from app.services.maintenance_service import VALID_SCOPE_KEYS, update_maintenance_scope

    if scope_key not in VALID_SCOPE_KEYS:
        raise HTTPException(status_code=404, detail=f"Escopo de manutenção inválido: {scope_key}")

    try:
        return await update_maintenance_scope(
            db,
            scope_key=scope_key,
            actor=ctx.user,
            reason=payload.reason,
            clear_schedule=True,
            ip_address=request.client.host if request.client else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/maintenance/history", summary="Histórico auditável de alterações do modo de manutenção")
async def get_admin_maintenance_history(
    scope_key: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ctx=Depends(require_admin_permission("maintenance:read")),
    db: AsyncSession = Depends(get_db),
):
    from app.models.control_center import MaintenanceHistory

    stmt = select(MaintenanceHistory).order_by(desc(MaintenanceHistory.created_at))
    if scope_key:
        stmt = stmt.where(MaintenanceHistory.scope_key == scope_key)
    rows = (await db.execute(stmt.offset(offset).limit(limit))).scalars().all()
    return [
        {
            "id": str(h.id),
            "scope_key": h.scope_key,
            "action": h.action,
            "reason": h.reason,
            "actor_email": h.actor_email,
            "previous_state": h.previous_state_json,
            "new_state": h.new_state_json,
            "cloudflare_purge_status": h.cloudflare_purge_status,
            "cloudflare_purge_detail": h.cloudflare_purge_detail,
            "correlation_id": h.correlation_id,
            "created_at": h.created_at.isoformat() if h.created_at else None,
        }
        for h in rows
    ]


@router.get("/rbac/roles", summary="Catálogo oficial de perfis RBAC e permissões do MOY Control Center")
async def list_admin_rbac_roles(
    ctx=Depends(require_admin_permission("security:read")),
):
    from app.services.admin_rbac import RBAC_ROLES

    return [
        {
            "role_key": key,
            "label": meta["label"],
            "description": meta["description"],
            "permissions": sorted(meta["permissions"]),
        }
        for key, meta in RBAC_ROLES.items()
    ]


@router.put("/rbac/users/{target_user_id}/role", summary="Atribuir perfil RBAC granular a um administrador")
async def assign_admin_rbac_role(
    target_user_id: uuid.UUID,
    payload: AssignRbacRolePayload,
    request: Request,
    ctx=Depends(require_admin_permission("security:write")),
    db: AsyncSession = Depends(get_db),
):
    from app.models.control_center import AdminRoleAssignment
    from app.services.admin_rbac import RBAC_ROLES

    if payload.rbac_role not in RBAC_ROLES:
        raise HTTPException(status_code=400, detail=f"Perfil RBAC inválido: {payload.rbac_role}")

    target_user = (await db.execute(select(User).where(User.id == target_user_id))).scalar_one_or_none()
    if not target_user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    target_role_str = target_user.role.value if hasattr(target_user.role, "value") else str(target_user.role)
    if target_role_str != UserRoleEnum.ADMIN.value:
        raise HTTPException(status_code=400, detail="Apenas contas com papel ADMIN podem receber perfis RBAC do console.")

    existing = (
        await db.execute(select(AdminRoleAssignment).where(AdminRoleAssignment.user_id == target_user_id))
    ).scalar_one_or_none()
    previous_role = existing.rbac_role if existing else "readonly"
    if existing:
        existing.rbac_role = payload.rbac_role
        existing.assigned_by_id = ctx.user.id
        existing.reason = payload.reason.strip()
    else:
        db.add(
            AdminRoleAssignment(
                user_id=target_user_id,
                rbac_role=payload.rbac_role,
                assigned_by_id=ctx.user.id,
                reason=payload.reason.strip(),
            )
        )

    await record_admin_audit(
        db,
        ctx.user,
        action="rbac_role_assigned",
        target_type="user",
        target_id=str(target_user_id),
        details={
            "previous_role": previous_role,
            "new_role": payload.rbac_role,
            "reason": payload.reason.strip(),
        },
        ip_address=request.client.host if request.client else None,
    )
    await db.commit()
    return {
        "user_id": str(target_user_id),
        "previous_role": previous_role,
        "rbac_role": payload.rbac_role,
        "status": "updated",
    }
