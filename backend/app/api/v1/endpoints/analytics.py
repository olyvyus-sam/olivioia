from datetime import datetime, timezone
import logging
from typing import Any, Optional

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import Flashcard
from app.models.lei_seca import UserFeedback
from app.models.question import Question, QuestionAttempt
from app.models.user import User
from app.schemas.adaptive import PerformanceDashboardResponse
from app.services.performance_analyzer import performance_analyzer_service

logger = logging.getLogger(__name__)
router = APIRouter()


class FeedbackPayload(BaseModel):
    page_path: str = "/dashboard"
    category: str = "bug"
    message: str


@router.get("/dashboard", response_model=PerformanceDashboardResponse)
async def get_student_performance_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Retorna o painel consolidado de desempenho, análise preditiva e recomendações pedagógicas."""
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


def _privacy_display_name(full_name: Optional[str], email: str) -> str:
    if full_name and full_name.strip():
        parts = full_name.strip().split()
        if len(parts) == 1:
            return parts[0]
        return f"{parts[0]} {parts[-1][0].upper()}."
    prefix = email.split("@")[0]
    return prefix[:12]


@router.get("/ranking")
async def get_monthly_ranking(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Ranking do Mês: reinicia todo dia 1º do mês.
    Pontuação = (acertos * 3) + (total respondidas * 1).
    """
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    correct_expr = func.sum(case((QuestionAttempt.is_correct == True, 1), else_=0))  # noqa: E712
    total_expr = func.count(QuestionAttempt.id)
    score_expr = (correct_expr * 3) + total_expr

    stmt = (
        select(
            User.id,
            User.full_name,
            User.email,
            total_expr.label("total_answered"),
            correct_expr.label("total_correct"),
            score_expr.label("score"),
        )
        .join(User, User.id == QuestionAttempt.user_id)
        .where(QuestionAttempt.created_at >= month_start)
        .group_by(User.id, User.full_name, User.email)
        .order_by(score_expr.desc(), total_expr.desc())
        .limit(50)
    )
    res = await db.execute(stmt)
    rows = res.all()

    leaderboard = []
    my_entry = None
    for idx, row in enumerate(rows, start=1):
        total = int(row.total_answered or 0)
        correct = int(row.total_correct or 0)
        acc = round((correct / total) * 100, 1) if total > 0 else 0.0
        entry = {
            "position": idx,
            "display_name": _privacy_display_name(row.full_name, row.email),
            "total_answered": total,
            "total_correct": correct,
            "accuracy_pct": acc,
            "score": int(row.score or 0),
            "is_me": row.id == current_user.id,
        }
        if idx <= 10:
            leaderboard.append(entry)
        if row.id == current_user.id:
            my_entry = entry

    if not my_entry:
        my_entry = {
            "position": None,
            "display_name": _privacy_display_name(current_user.full_name, current_user.email),
            "total_answered": 0,
            "total_correct": 0,
            "accuracy_pct": 0.0,
            "score": 0,
            "is_me": True,
        }

    return {
        "month_label": now.strftime("%m/%Y"),
        "resets_note": "Reinicia todo dia 1º do mês",
        "top_students": leaderboard,
        "my_rank": my_entry,
    }


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
async def submit_user_feedback(
    payload: FeedbackPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Recebe relato de problema ou sugestão de melhoria diretamente de dentro da plataforma."""
    fb = UserFeedback(
        user_id=current_user.id,
        page_path=payload.page_path[:255],
        category=payload.category[:50],
        message=payload.message.strip()[:4000],
        status="open",
    )
    db.add(fb)
    await db.commit()
    await db.refresh(fb)
    return {
        "id": str(fb.id),
        "status": "received",
        "message": "Relato enviado com sucesso! Nossa equipe já recebeu sua mensagem.",
    }
