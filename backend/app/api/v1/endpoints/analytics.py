from datetime import datetime, timezone
import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import Flashcard
from app.models.question import Question, QuestionAttempt
from app.models.user import User
from app.schemas.adaptive import PerformanceDashboardResponse
from app.services.performance_analyzer import performance_analyzer_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/dashboard", response_model=PerformanceDashboardResponse)
async def get_student_performance_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Retorna o painel consolidado de desempenho, análise preditiva e recomendações pedagógicas."""
    # 1. Recupera tentativas de questões
    q_query = (
        select(QuestionAttempt, Question)
        .join(Question, QuestionAttempt.question_id == Question.id)
        .where(QuestionAttempt.user_id == current_user.id)
        .order_by(QuestionAttempt.created_at.desc())
        .limit(500)
    )
    res_q = await db.execute(q_query)
    q_rows = res_q.all()

    questions_history = []
    for attempt, question in q_rows:
        questions_history.append({
            "is_correct": attempt.is_correct,
            "discipline_name": getattr(question, "discipline_id", None) or "Conhecimentos Gerais",
            "topic_name": getattr(question, "topic_id", None) or "Tópico Geral",
        })

    # 2. Recupera flashcards
    fc_query = select(Flashcard).where(Flashcard.user_id == current_user.id)
    res_fc = await db.execute(fc_query)
    flashcards = res_fc.scalars().all()

    now = datetime.now(timezone.utc)
    due_count = sum(1 for f in flashcards if f.next_review_at <= now)
    total_fc = len(flashcards)

    flashcards_history = [
        {
            "discipline_name": str(f.discipline_id) if f.discipline_id else "Geral",
            "topic_name": str(f.topic_id) if f.topic_id else "Geral",
            "reps": f.reps,
            "lapses": f.lapses,
        }
        for f in flashcards
    ]

    # 3. Executa diagnóstico pedagógico
    profile = performance_analyzer_service.analyze_student_profile(
        questions_history=questions_history,
        flashcards_history=flashcards_history,
    )

    return {
        "total_questions_answered": profile["total_questions_answered"],
        "total_questions_correct": profile["total_questions_correct"],
        "global_accuracy_rate": profile["global_accuracy_rate"],
        "disciplines_performance": profile["disciplines_performance"],
        "weak_topics": profile["weak_topics"],
        "recommendations": profile["recommendations"],
        "flashcards_due_count": due_count,
        "flashcards_total_count": total_fc,
    }
