from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import Flashcard
from app.models.document import RAGQueryLog
from app.models.essay import Essay
from app.models.question import QuestionAttempt
from app.models.subscription import AIUsageQuotaConfig
from app.models.summary import StudySummary
from app.models.user import User
from app.services.access_control import access_control_service

router = APIRouter()


@router.get("/my-usage")
async def get_my_ai_usage(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Medidor transparente de consumo mensal de IA e status de assinatura do aluno.
    """
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    access_info = await access_control_service.evaluate_user_access(db, current_user)

    q_count = (
        await db.execute(
            select(func.count(QuestionAttempt.id)).where(
                QuestionAttempt.user_id == current_user.id,
                QuestionAttempt.created_at >= month_start,
            )
        )
    ).scalar() or 0

    fc_count = (
        await db.execute(
            select(func.count(Flashcard.id)).where(
                Flashcard.user_id == current_user.id,
                Flashcard.created_at >= month_start,
            )
        )
    ).scalar() or 0

    sum_count = (
        await db.execute(
            select(func.count(StudySummary.id)).where(
                StudySummary.user_id == current_user.id,
                StudySummary.created_at >= month_start,
            )
        )
    ).scalar() or 0

    rag_count = (
        await db.execute(
            select(func.count(RAGQueryLog.id)).where(
                RAGQueryLog.user_id == current_user.id,
                RAGQueryLog.created_at >= month_start,
            )
        )
    ).scalar() or 0

    essay_count = (
        await db.execute(
            select(func.count(Essay.id)).where(
                Essay.user_id == current_user.id,
                Essay.created_at >= month_start,
            )
        )
    ).scalar() or 0

    # Busca limites configurados (se existir tabela AIUsageQuotaConfig)
    quota_res = await db.execute(select(AIUsageQuotaConfig).limit(1))
    quota_cfg = quota_res.scalar_one_or_none()

    q_limit = getattr(quota_cfg, "monthly_questions_limit", None) or 500
    fc_limit = getattr(quota_cfg, "monthly_flashcards_limit", None) or 300
    sum_limit = getattr(quota_cfg, "monthly_summaries_limit", None) or 40
    rag_limit = getattr(quota_cfg, "monthly_tutor_queries_limit", None) or 200
    essay_limit = getattr(quota_cfg, "monthly_essays_limit", None) or 15

    return {
        "month_label": now.strftime("%m/%Y"),
        "access": access_info,
        "role": current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role),
        "quotas": [
            {"key": "questions", "label": "Questões & Simulados", "used": int(q_count), "limit": int(q_limit), "unit": "mês"},
            {"key": "flashcards", "label": "Cartões de Revisão Criados", "used": int(fc_count), "limit": int(fc_limit), "unit": "mês"},
            {"key": "summaries", "label": "Resumos Inteligentes", "used": int(sum_count), "limit": int(sum_limit), "unit": "mês"},
            {"key": "tutor", "label": "Consultas ao Tutor IA", "used": int(rag_count), "limit": int(rag_limit), "unit": "mês"},
            {"key": "essays", "label": "Redações & Discursivas", "used": int(essay_count), "limit": int(essay_limit), "unit": "mês"},
        ],
    }
