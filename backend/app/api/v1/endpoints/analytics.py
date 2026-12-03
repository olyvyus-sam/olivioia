from datetime import datetime, timedelta, timezone
import logging
import math
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import Flashcard, FlashcardReview
from app.models.exam import Discipline, Topic
from app.models.lei_seca import UserFeedback
from app.models.question import Question, QuestionAttempt, SimulatedExamAttempt
from app.models.user import User
from app.schemas.adaptive import PerformanceDashboardResponse
from app.services.performance_analyzer import performance_analyzer_service

logger = logging.getLogger(__name__)
router = APIRouter()


class FeedbackPayload(BaseModel):
    page_path: str = "/dashboard"
    category: str = "bug"
    message: str


def _compute_streaks(activity_dates: set) -> tuple[int, int]:
    if not activity_dates:
        return 0, 0
    sorted_days = sorted(activity_dates)
    best = 1
    run = 1
    for i in range(1, len(sorted_days)):
        if (sorted_days[i] - sorted_days[i - 1]).days == 1:
            run += 1
            best = max(best, run)
        else:
            run = 1

    today = datetime.now(timezone.utc).date()
    cur = 0
    cursor = today if today in activity_dates else (today - timedelta(days=1))
    if cursor in activity_dates:
        while cursor in activity_dates:
            cur += 1
            cursor -= timedelta(days=1)
    return cur, max(best, cur)


@router.get("/dashboard", response_model=PerformanceDashboardResponse)
async def get_student_performance_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Retorna painel real de desempenho, lacunas, evolução de 14 dias e previsão transparente."""
    q_query = (
        select(
            QuestionAttempt,
            Question,
            Discipline.name.label("disc_name"),
            Discipline.weight.label("disc_weight"),
            Topic.title.label("topic_title"),
        )
        .join(Question, QuestionAttempt.question_id == Question.id)
        .outerjoin(Discipline, Discipline.id == Question.discipline_id)
        .outerjoin(Topic, Topic.id == Question.topic_id)
        .where(QuestionAttempt.user_id == current_user.id)
        .order_by(QuestionAttempt.created_at.desc())
        .limit(1500)
    )
    q_rows = (await db.execute(q_query)).all()

    now = datetime.now(timezone.utc)
    today_date = now.date()

    questions_history = []
    disc_weights: Dict[str, float] = {}
    activity_dates = set()
    answered_today = 0
    daily_buckets: Dict[str, List[int]] = {}
    for i in range(13, -1, -1):
        d_key = (today_date - timedelta(days=i)).strftime("%d/%m")
        daily_buckets[d_key] = [0, 0]

    for attempt, question, disc_name, disc_weight, topic_title in q_rows:
        d_label = (disc_name or question.official_exam_name or "Conhecimentos Gerais").strip()
        t_label = (topic_title or question.cognitive_skill or "Aplicação Geral").strip()
        disc_weights[d_label] = float(disc_weight or 1.0)

        questions_history.append(
            {
                "is_correct": attempt.is_correct,
                "discipline_name": d_label,
                "topic_name": t_label,
            }
        )
        if attempt.created_at:
            att_date = attempt.created_at.astimezone(timezone.utc).date()
            activity_dates.add(att_date)
            if att_date == today_date:
                answered_today += 1
            b_key = att_date.strftime("%d/%m")
            if b_key in daily_buckets:
                daily_buckets[b_key][0] += 1
                if attempt.is_correct:
                    daily_buckets[b_key][1] += 1

    fc_rows = (
        await db.execute(
            select(Flashcard, Discipline.name.label("disc_name"), Topic.title.label("topic_title"))
            .outerjoin(Discipline, Discipline.id == Flashcard.discipline_id)
            .outerjoin(Topic, Topic.id == Flashcard.topic_id)
            .where(Flashcard.user_id == current_user.id)
        )
    ).all()

    due_count = 0
    total_fc = len(fc_rows)
    reviewed_today = 0
    stabilities: List[float] = []
    flashcards_history = []

    for fc, disc_name, topic_title in fc_rows:
        if fc.next_review_at and fc.next_review_at <= now:
            due_count += 1
        if fc.last_review_at:
            rev_date = fc.last_review_at.astimezone(timezone.utc).date()
            activity_dates.add(rev_date)
            if rev_date == today_date:
                reviewed_today += 1
        if fc.stability and fc.stability > 0:
            stabilities.append(float(fc.stability))
        flashcards_history.append(
            {
                "discipline_name": disc_name or "Revisão Geral",
                "topic_name": topic_title or "Conceitos Essenciais",
                "reps": fc.reps,
                "lapses": fc.lapses,
            }
        )

    sim_rows = (
        await db.execute(
            select(SimulatedExamAttempt).where(SimulatedExamAttempt.user_id == current_user.id)
        )
    ).scalars().all()
    sim_count = len(sim_rows)
    avg_sim_score = (
        round(sum(float(s.total_score) for s in sim_rows) / sim_count, 1) if sim_count > 0 else 0.0
    )

    profile = performance_analyzer_service.analyze_student_profile(
        questions_history=questions_history,
        flashcards_history=flashcards_history,
    )

    # Enriquecer pesos das disciplinas
    enriched_disciplines = []
    weighted_sum = 0.0
    weight_total = 0.0
    for d in profile["disciplines_performance"]:
        d_name = str(d.get("discipline_name") or "Conhecimentos Gerais")
        w = disc_weights.get(d_name, 1.0)
        acc = float(d.get("accuracy_rate") or 0.0)
        weighted_sum += acc * w
        weight_total += w
        enriched_disciplines.append({**d, "weight": w})

    current_streak, best_streak = _compute_streaks(activity_dates)

    # Estimativa FSRS baseada na curva de esquecimento R = exp(ln(0.9) * t / S)
    avg_stability = sum(stabilities) / len(stabilities) if stabilities else 0.0
    fsrs_retention = (
        round(min(99.0, max(45.0, 100.0 * math.exp(math.log(0.9) * (1.0 / max(0.5, avg_stability))))), 1)
        if stabilities
        else 0.0
    )

    daily_evolution = [
        {
            "date": k,
            "answered": tot,
            "correct": corr,
            "accuracy_rate": round((corr / tot) * 100, 1) if tot > 0 else 0.0,
        }
        for k, (tot, corr) in daily_buckets.items()
    ]

    # Previsão estatística de desempenho com indicação explícita das limitações do modelo
    n_total = int(profile["total_questions_answered"])
    weighted_acc = (weighted_sum / weight_total) if weight_total > 0 else float(profile["global_accuracy_rate"])
    if n_total > 0:
        p = max(0.01, min(0.99, weighted_acc / 100.0))
        se = math.sqrt((p * (1.0 - p)) / max(1, n_total))
        margin_pct = round(min(35.0, 1.96 * se * 100.0), 1)
        # Ajuste leve de consistência em simulados cronometrados quando houver amostra
        predicted = round((weighted_acc * 0.8 + avg_sim_score * 0.2) if sim_count > 0 else weighted_acc, 1)
        conf_low = round(max(0.0, predicted - margin_pct), 1)
        conf_high = round(min(100.0, predicted + margin_pct), 1)
    else:
        predicted, conf_low, conf_high, margin_pct = 0.0, 0.0, 0.0, 0.0

    if n_total >= 150 and sim_count >= 3:
        conf_level = "alta"
    elif n_total >= 30:
        conf_level = "moderada"
    else:
        conf_level = "baixa"

    limitations = [
        f"Tamanho amostral atual: {n_total} questões individuais e {sim_count} simulado(s) cronometrado(s) (margem estatística estimada de ±{margin_pct}%).",
        "A projeção reflete apenas as disciplinas já praticadas; tópicos inéditos do edital ainda não respondidos podem alterar a nota real.",
        "Condições emocionais, tempo de prova presencial e nota da prova discursiva não estão incluídos nesta estimativa objetiva.",
    ]

    from app.services.entitlement_service import entitlement_service, PLAN_TIERS
    _plan_code, _ent, _acc = await entitlement_service.resolve_plan_code(db, current_user)
    _can_predict = PLAN_TIERS.get(_plan_code, PLAN_TIERS["TRIAL"])["features"].get("score_prediction_pdf", False)

    score_prediction = {
        "predicted_score": predicted,
        "confidence_low": conf_low,
        "confidence_high": conf_high,
        "margin_percent": margin_pct,
        "sample_size": n_total,
        "confidence_level": conf_level,
        "methodology": "Média ponderada pelo peso das disciplinas no edital combinada ao rendimento em simulados cronometrados (IC 95%).",
        "model_limitations": limitations,
    } if _can_predict else None

    return {
        "score_prediction_locked": not _can_predict,
        "total_questions_answered": n_total,
        "total_questions_correct": profile["total_questions_correct"],
        "global_accuracy_rate": profile["global_accuracy_rate"],
        "disciplines_performance": enriched_disciplines,
        "weak_topics": profile["weak_topics"],
        "recommendations": profile["recommendations"],
        "flashcards_due_count": due_count,
        "flashcards_total_count": total_fc,
        "current_streak_days": current_streak,
        "best_streak_days": best_streak,
        "answered_today": answered_today,
        "reviewed_flashcards_today": reviewed_today,
        "simulated_exams_completed": sim_count,
        "average_simulated_score": avg_sim_score,
        "fsrs_retention_estimate": fsrs_retention,
        "daily_evolution": daily_evolution,
        "score_prediction": score_prediction,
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
