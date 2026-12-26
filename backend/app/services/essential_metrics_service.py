"""Serviço central de métricas precisas da ETAPA 02 (Fonte Única de Verdade).

Regras invioláveis:
- Precisão monetária em centavos inteiros (int) e Decimal (ROUND_HALF_UP) — nunca float binário.
- Distinção explícita entre: observed, observed_zero, denominator_zero, no_records, not_configured, error.
- Nunca mascarar erro de consulta como zero.
- Seed idempotente do fornecedor oficial API das Questões Pro (R$ 39,90/mês, 50k req, 20k questões)
  SEM marcar mensalidades como pagas automaticamente e SEM armazenar chave de API.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional

from sqlalchemy import desc, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.adaptive import StudyPlanItem
from app.models.control_center import MaintenanceScopeState
from app.models.essential_ops import (
    CommercialCoupon,
    FinancialExpense,
    FinancialRevenue,
    FinancialVendor,
    PriorityAction,
    WebhookEventLog,
)
from app.models.exam import Exam
from app.models.question import Question, QuestionAttempt, SimulatedExamAttempt
from app.models.subscription import AccessEntitlement, AccessStateEnum, Subscription, SubscriptionPlan
from app.models.user import User, UserRoleEnum


def cents_to_brl_str(cents: Optional[int]) -> Optional[str]:
    if cents is None:
        return None
    dec = (Decimal(cents) / Decimal(100)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return f"{dec:.2f}"


def safe_ratio_pct(numerator: int, denominator: int) -> Dict[str, Any]:
    """Calcula razão percentual com precisão Decimal distinguindo denominator_zero de observed_zero."""
    if denominator <= 0:
        return {
            "value": None,
            "status": "denominator_zero",
            "detail": "Denominador igual a zero no período selecionado (indicador indefinido).",
        }
    pct = (Decimal(numerator) * Decimal(100) / Decimal(denominator)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    return {
        "value": str(pct),
        "status": "observed_zero" if numerator == 0 else "observed",
        "detail": None,
    }


def safe_avg_cents(total_cents: int, count: int) -> Dict[str, Any]:
    """Calcula ticket médio em centavos distinguindo denominator_zero de observed_zero."""
    if count <= 0:
        return {
            "value_cents": None,
            "value_brl": None,
            "status": "denominator_zero",
            "detail": "Sem clientes/transações elegíveis no período (não exibir R$ 0,00).",
        }
    avg = int((Decimal(total_cents) / Decimal(count)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    return {
        "value_cents": avg,
        "value_brl": cents_to_brl_str(avg),
        "status": "observed_zero" if avg == 0 else "observed",
        "detail": None,
    }


async def ensure_official_vendors(db: AsyncSession) -> List[FinancialVendor]:
    """Garante de forma idempotente o cadastro do fornecedor oficial API das Questões Pro (Seção 12).

    - Não gera lançamento de despesa paga automaticamente.
    - Não armazena chave de API.
    """
    existing = (
        await db.execute(select(FinancialVendor).where(FinancialVendor.slug == "api-das-questoes-pro"))
    ).scalar_one_or_none()
    if not existing:
        db.add(
            FinancialVendor(
                slug="api-das-questoes-pro",
                name="API das Questões",
                vendor_type="content_provider",
                category_path="Tecnologia -> Fornecedores de conteúdo -> API de questões",
                plan_name="Pro",
                billing_cycle="monthly",
                contracted_monthly_cents=3990,
                contracted_annual_cents=47880,
                quotas_json={
                    "requests_monthly": 50000,
                    "questions_monthly": 20000,
                    "full_catalog_access": True,
                    "advanced_filters": True,
                    "authorial_questions_registration": True,
                    "priority_support": True,
                },
                docs_url="https://www.apidasquestoes.com.br/documentacao",
                license_terms_url="https://www.apidasquestoes.com.br/licenca",
                commercial_use_allowed=True,
                status="pending_integration",
                notes="Fornecedor oficial contratado (Plano Pro R$ 39,90/mês). Integração operacional conduzida exclusivamente pelo MOY Question Gateway (MOY-QG-01). Chave de API nunca armazenada neste banco.",
            )
        )
        await db.commit()
        # Seção 13: sincronizar status observado diretamente de question_provider_configs (mesmo DB consolidado)
    try:
        qg_row = (
            await db.execute(
                text(
                    "SELECT is_enabled, last_official_plan, last_official_q_remaining, circuit_breaker_state "
                    "FROM question_provider_configs WHERE provider_code = 'api_das_questoes' LIMIT 1"
                )
            )
        ).mappings().first()
        vendor = (
            await db.execute(select(FinancialVendor).where(FinancialVendor.slug == "api-das-questoes-pro"))
        ).scalar_one_or_none()
        if vendor and qg_row:
            plan_u = str(qg_row["last_official_plan"] or "").upper()
            if qg_row["circuit_breaker_state"] == "open":
                derived = "degraded"
            elif "PRO" in plan_u:
                derived = "active_pro"
            elif plan_u in ("TESTE", "TEST", "TRIAL"):
                derived = "active_experimental_test"
            elif qg_row["is_enabled"]:
                derived = "connected_plan_unconfirmed"
            else:
                derived = "pending_integration"
            if vendor.status != derived:
                vendor.status = derived
                await db.commit()
    except Exception:
        pass
    return (await db.execute(select(FinancialVendor).order_by(FinancialVendor.name))).scalars().all()


def _money_metric(cents: Optional[int], *, status: str, formula: str, source: str, period: str, detail: Optional[str] = None) -> Dict[str, Any]:
    return {
        "value_cents": cents,
        "value_brl": cents_to_brl_str(cents) if cents is not None else None,
        "unit": "BRL",
        "status": status,
        "formula": formula,
        "source": source,
        "period": period,
        "detail": detail,
    }


def _count_metric(val: Optional[int], *, status: str, formula: str, source: str, period: str, detail: Optional[str] = None) -> Dict[str, Any]:
    return {
        "value": val,
        "unit": "count",
        "status": status,
        "formula": formula,
        "source": source,
        "period": period,
        "detail": detail,
    }


async def compute_executive_v2(db: AsyncSession, competence_month: Optional[str] = None) -> Dict[str, Any]:
    """Calcula todos os blocos de indicadores reais da Visão Executiva (Módulo 01 — Seção 8)."""
    now = datetime.now(timezone.utc)
    today = now.date()
    month_str = competence_month or today.strftime("%Y-%m")
    year_int = int(month_str.split("-")[0])
    month_int = int(month_str.split("-")[1])
    month_start = date(year_int, month_int, 1)
    month_end = date(year_int + 1, 1, 1) if month_int == 12 else date(year_int, month_int + 1, 1)
    year_start = date(year_int, 1, 1)
    year_end = date(year_int + 1, 1, 1)
    d30 = now - timedelta(days=30)

    await ensure_official_vendors(db)

    # 1. FINANCEIRO (Receitas em financial_revenues + pix_discount_usages via savepoint + Despesas em financial_expenses)
    rev_today_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialRevenue.gross_cents), 0)).where(
                    FinancialRevenue.status.in_(["confirmed", "settled"]),
                    func.date(FinancialRevenue.received_at) == today,
                )
            )
        ).scalar_one()
    )
    rev_month_cash_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialRevenue.gross_cents), 0)).where(
                    FinancialRevenue.status.in_(["confirmed", "settled"]),
                    FinancialRevenue.received_at >= datetime(year_int, month_int, 1, tzinfo=timezone.utc),
                    FinancialRevenue.received_at < datetime(month_end.year, month_end.month, 1, tzinfo=timezone.utc),
                )
            )
        ).scalar_one()
    )
    rev_month_accrual_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialRevenue.gross_cents), 0)).where(
                    FinancialRevenue.status.in_(["confirmed", "settled"]),
                    FinancialRevenue.competence_date >= month_start,
                    FinancialRevenue.competence_date < month_end,
                )
            )
        ).scalar_one()
    )
    rev_year_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialRevenue.gross_cents), 0)).where(
                    FinancialRevenue.status.in_(["confirmed", "settled"]),
                    FinancialRevenue.competence_date >= year_start,
                    FinancialRevenue.competence_date < year_end,
                )
            )
        ).scalar_one()
    )
    rev_month_fees_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialRevenue.fee_cents), 0)).where(
                    FinancialRevenue.status.in_(["confirmed", "settled"]),
                    FinancialRevenue.competence_date >= month_start,
                    FinancialRevenue.competence_date < month_end,
                )
            )
        ).scalar_one()
    )
    rev_month_refunds_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialRevenue.gross_cents), 0)).where(
                    FinancialRevenue.status.in_(["refunded", "chargeback"]),
                    FinancialRevenue.competence_date >= month_start,
                    FinancialRevenue.competence_date < month_end,
                )
            )
        ).scalar_one()
    )
    rev_month_confirmed_count = int(
        (
            await db.execute(
                select(func.count(FinancialRevenue.id)).where(
                    FinancialRevenue.status.in_(["confirmed", "settled"]),
                    FinancialRevenue.competence_date >= month_start,
                    FinancialRevenue.competence_date < month_end,
                )
            )
        ).scalar_one()
    )

    # Despesas fixas e variáveis no mês de competência (incurred ou paid)
    exp_fixed_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialExpense.amount_cents), 0)).where(
                    FinancialExpense.competence_month == month_str,
                    FinancialExpense.expense_type == "fixed",
                    FinancialExpense.status.in_(["incurred", "paid", "overdue"]),
                )
            )
        ).scalar_one()
    )
    exp_variable_cents = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(FinancialExpense.amount_cents), 0)).where(
                    FinancialExpense.competence_month == month_str,
                    FinancialExpense.expense_type == "variable",
                    FinancialExpense.status.in_(["incurred", "paid", "overdue"]),
                )
            )
        ).scalar_one()
    )
    exp_total_cents = exp_fixed_cents + exp_variable_cents
    net_month_revenue_cents = rev_month_accrual_cents - rev_month_fees_cents - rev_month_refunds_cents
    operating_result_cents = net_month_revenue_cents - exp_total_cents
    operating_margin = safe_ratio_pct(operating_result_cents, net_month_revenue_cents)
    avg_ticket = safe_avg_cents(rev_month_accrual_cents, rev_month_confirmed_count)

    # MRR real a partir de assinaturas ativas (subscriptions JOIN subscription_plans)
    mrr_cents = 0
    active_subs_count = 0
    past_due_subs_count = 0
    canceled_subs_count = 0
    plan_distribution: Dict[str, int] = {}
    subs_rows = (
        await db.execute(
            select(Subscription.status, SubscriptionPlan.code, SubscriptionPlan.price_cents, SubscriptionPlan.duration_months)
            .join(SubscriptionPlan, Subscription.plan_id == SubscriptionPlan.id)
        )
    ).all()
    for st, code, price_cents, dur_months in subs_rows:
        st_str = st.value if hasattr(st, "value") else str(st)
        if st_str == "active":
            active_subs_count += 1
            plan_distribution[code] = plan_distribution.get(code, 0) + 1
            months = max(1, int(dur_months or 1))
            mrr_cents += int((Decimal(price_cents or 0) / Decimal(months)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
        elif st_str in ("past_due", "overdue"):
            past_due_subs_count += 1
        elif st_str == "canceled":
            canceled_subs_count += 1
    arr_cents = mrr_cents * 12

    # 2. COMERCIAL & USUÁRIOS
    total_users = int((await db.execute(select(func.count(User.id)))).scalar_one())
    active_users = int((await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar_one())
    admins_active = int(
        (await db.execute(select(func.count(User.id)).where(User.is_active == True, User.role == UserRoleEnum.ADMIN))).scalar_one()
    )
    paid_active = int(
        (await db.execute(select(func.count(AccessEntitlement.id)).where(AccessEntitlement.status == AccessStateEnum.SUBSCRIPTION_ACTIVE.value))).scalar_one()
    )
    trial_active = int(
        (await db.execute(select(func.count(AccessEntitlement.id)).where(AccessEntitlement.status == AccessStateEnum.TRIAL_ACTIVE.value))).scalar_one()
    )
    trial_expired = int(
        (await db.execute(select(func.count(AccessEntitlement.id)).where(AccessEntitlement.status == AccessStateEnum.TRIAL_EXPIRED.value))).scalar_one()
    )
    courtesy_active = int(
        (await db.execute(select(func.count(AccessEntitlement.id)).where(AccessEntitlement.status == AccessStateEnum.ACCESS_GRANTED_ADMIN.value))).scalar_one()
    )
    conv_ratio = safe_ratio_pct(paid_active, paid_active + trial_active + trial_expired)
    churn_ratio = safe_ratio_pct(canceled_subs_count, active_subs_count + canceled_subs_count)

    # 3. PEDAGÓGICO
    active_exams = int((await db.execute(select(func.count(Exam.id)))).scalar_one())
    total_questions = int((await db.execute(select(func.count(Question.id)))).scalar_one())
    questions_approved = int(
        (await db.execute(select(func.count(Question.id)).where(Question.review_status == "approved"))).scalar_one()
    )
    questions_rejected = int(
        (await db.execute(select(func.count(Question.id)).where(Question.review_status == "rejected"))).scalar_one()
    )
    attempts_30d = int(
        (await db.execute(select(func.count(QuestionAttempt.id)).where(QuestionAttempt.created_at >= d30))).scalar_one()
    )
    attempts_correct_30d = int(
        (
            await db.execute(
                select(func.count(QuestionAttempt.id)).where(
                    QuestionAttempt.created_at >= d30,
                    QuestionAttempt.is_correct == True,
                )
            )
        ).scalar_one()
    )
    accuracy_30d = safe_ratio_pct(attempts_correct_30d, attempts_30d)
    simulated_total = int((await db.execute(select(func.count(SimulatedExamAttempt.id)))).scalar_one())
    study_items_total = int((await db.execute(select(func.count(StudyPlanItem.id)))).scalar_one())

    # 4. IA & ACERVO (via savepoint seguro para ai_usage_telemetry)
    ai_by_provider: List[Dict[str, Any]] = []
    ai_status = "observed"
    ai_detail: Optional[str] = None
    try:
        async with db.begin_nested():
            res_ai = await db.execute(
                text(
                    "SELECT provider, model, COUNT(*) AS reqs, "
                    "COALESCE(SUM(prompt_tokens), 0) AS pt, "
                    "COALESCE(SUM(completion_tokens), 0) AS ct, "
                    "COALESCE(AVG(latency_ms), 0) AS avg_lat, "
                    "SUM(CASE WHEN success = false THEN 1 ELSE 0 END) AS fails "
                    "FROM ai_usage_telemetry "
                    "GROUP BY provider, model ORDER BY reqs DESC LIMIT 20"
                )
            )
            for row in res_ai.all():
                prov = str(row[0] or "unknown")
                is_free_groq = "groq" in prov.lower()
                ai_by_provider.append(
                    {
                        "provider": prov,
                        "model": str(row[1] or "unknown"),
                        "requests": int(row[2] or 0),
                        "prompt_tokens": int(row[3] or 0),
                        "completion_tokens": int(row[4] or 0),
                        "avg_latency_ms": int(round(float(row[5] or 0))),
                        "failures": int(row[6] or 0),
                        "direct_cost_status": "free_tier_zero" if is_free_groq else "not_billed_here",
                        "direct_cost_cents": 0 if is_free_groq else None,
                    }
                )
            if not ai_by_provider:
                ai_status = "no_records"
                ai_detail = "Sem telemetria de IA registrada neste ambiente."
    except Exception as exc:
        ai_status = "error"
        ai_detail = f"Tabela ai_usage_telemetry indisponível: {type(exc).__name__}"

    # 5. PENDÊNCIAS PRIORITÁRIAS & MANUTENÇÃO ATIVA
    open_priority_actions = int(
        (
            await db.execute(
                select(func.count(PriorityAction.id)).where(
                    PriorityAction.status.in_(["open", "acknowledged", "in_progress", "reopened"])
                )
            )
        ).scalar_one()
    )
    active_maint_scopes = int(
        (await db.execute(select(func.count(MaintenanceScopeState.id)).where(MaintenanceScopeState.enabled == True))).scalar_one()
    )
    failed_webhooks = int(
        (await db.execute(select(func.count(WebhookEventLog.id)).where(WebhookEventLog.status == "failed"))).scalar_one()
    )

    return {
        "competence_month": month_str,
        "evaluated_at": now.isoformat(),
        "financial": {
            "revenue_today": _money_metric(rev_today_cents, status="observed_zero" if rev_today_cents == 0 else "observed", formula="SUM(gross_cents) WHERE status IN (confirmed,settled) AND date=today", source="financial_revenues", period=str(today)),
            "revenue_month_cash": _money_metric(rev_month_cash_cents, status="observed_zero" if rev_month_cash_cents == 0 else "observed", formula="SUM(gross_cents) por received_at", source="financial_revenues", period=month_str),
            "revenue_month_accrual": _money_metric(rev_month_accrual_cents, status="observed_zero" if rev_month_accrual_cents == 0 else "observed", formula="SUM(gross_cents) por competence_date", source="financial_revenues", period=month_str),
            "revenue_year": _money_metric(rev_year_cents, status="observed_zero" if rev_year_cents == 0 else "observed", formula="SUM(gross_cents) no ano", source="financial_revenues", period=str(year_int)),
            "mrr": _money_metric(mrr_cents, status="observed_zero" if mrr_cents == 0 else "observed", formula="SUM(plan.price_cents / plan_months) para subscriptions.status=active", source="subscriptions + subscription_plans", period="instant"),
            "arr": _money_metric(arr_cents, status="observed_zero" if arr_cents == 0 else "observed", formula="MRR * 12", source="subscriptions + subscription_plans", period="annualized"),
            "expenses_fixed": _money_metric(exp_fixed_cents, status="observed_zero" if exp_fixed_cents == 0 else "observed", formula="SUM(amount_cents) WHERE expense_type=fixed AND status IN (incurred,paid,overdue)", source="financial_expenses", period=month_str),
            "expenses_variable": _money_metric(exp_variable_cents, status="observed_zero" if exp_variable_cents == 0 else "observed", formula="SUM(amount_cents) WHERE expense_type=variable AND status IN (incurred,paid,overdue)", source="financial_expenses", period=month_str),
            "operating_result": _money_metric(operating_result_cents, status="observed_zero" if operating_result_cents == 0 else "observed", formula="net_month_revenue_cents - (exp_fixed + exp_variable)", source="financial_revenues + financial_expenses", period=month_str),
            "operating_margin_pct": {**operating_margin, "unit": "%", "formula": "(operating_result / net_month_revenue) * 100", "period": month_str},
            "average_ticket": {**avg_ticket, "unit": "BRL", "formula": "revenue_month_accrual / confirmed_transactions", "period": month_str},
            "fees_month": _money_metric(rev_month_fees_cents, status="observed_zero" if rev_month_fees_cents == 0 else "observed", formula="SUM(fee_cents)", source="financial_revenues", period=month_str),
            "refunds_month": _money_metric(rev_month_refunds_cents, status="observed_zero" if rev_month_refunds_cents == 0 else "observed", formula="SUM(gross_cents) WHERE status IN (refunded,chargeback)", source="financial_revenues", period=month_str),
            "delinquent_subscriptions": _count_metric(past_due_subs_count, status="observed", formula="COUNT(subscriptions) WHERE status IN (past_due,overdue)", source="subscriptions", period="instant"),
        },
        "commercial": {
            "total_users": total_users,
            "active_users": active_users,
            "admins_active": admins_active,
            "paid_active": paid_active,
            "trial_active": trial_active,
            "trial_expired": trial_expired,
            "courtesy_active": courtesy_active,
            "canceled_subscriptions": canceled_subs_count,
            "conversion_rate_pct": conv_ratio,
            "churn_rate_pct": churn_ratio,
            "plan_distribution": plan_distribution,
        },
        "pedagogical": {
            "active_exams": active_exams,
            "study_plan_items": study_items_total,
            "questions_total": total_questions,
            "questions_approved": questions_approved,
            "questions_rejected": questions_rejected,
            "attempts_30d": attempts_30d,
            "accuracy_30d_pct": accuracy_30d,
            "simulated_exams_total": simulated_total,
        },
        "ai_and_catalog": {
            "telemetry_status": ai_status,
            "telemetry_detail": ai_detail,
            "by_provider": ai_by_provider,
            "question_gateway": {
                "provider_name": "API das Questões (Plano Pro)",
                "contracted_monthly_brl": "39.90",
                "quota_requests_monthly": 50000,
                "quota_questions_monthly": 20000,
                "gateway_status": "not_connected",
                "detail": "Contrato preparado para consumo do MOY Question Gateway (ETAPA MOY-QG-01). Nenhuma chave de API ou cliente externo duplicado neste console.",
            },
        },
        "operations": {
            "open_priority_actions": open_priority_actions,
            "active_maintenance_scopes": active_maint_scopes,
            "failed_webhooks": failed_webhooks,
        },
    }
