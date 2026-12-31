from typing import Any, List, Optional
from uuid import UUID

from fastapi import HTTPException, APIRouter, Depends, Query, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services import content_access as access
from app.api.v1.endpoints.auth import get_current_user
from app.core.database import get_db
from app.models.adaptive import Flashcard, FlashcardStateEnum
from app.models.exam import Discipline
from datetime import datetime, timezone
from app.models.question import Question, QuestionAttempt, UserQuestionExposure
from app.models.user import User

router = APIRouter()


class CreateFlashcardsFromErrorsPayload(BaseModel):
    question_ids: Optional[List[UUID]] = None
    limit: int = 20


@router.get("")
async def get_error_notebook(
    include_mastered: bool = Query(False, description="Incluir erros já superados posteriormente"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Caderno de Erros Automático:
    Agrupa todas as questões que o aluno já errou, distinguindo erros ativos (última tentativa errada)
    dos erros já superados (última tentativa correta).
    """
    stmt = (
        select(QuestionAttempt, Question, Discipline.name.label("discipline_name"))
        .join(Question, QuestionAttempt.question_id == Question.id).where(access.reusable_question(current_user.id) | access.authorial_question())
        .outerjoin(Discipline, Question.discipline_id == Discipline.id)
        .where(QuestionAttempt.user_id == current_user.id)
        .order_by(QuestionAttempt.created_at.desc())
    )
    res = await db.execute(stmt)
    rows = res.all()

    by_question = {}
    for attempt, question, discipline_name in rows:
        qid = question.id
        if qid not in by_question:
            by_question[qid] = {
                "question": question,
                "discipline_name": discipline_name or "Conhecimentos Gerais",
                "latest_is_correct": attempt.is_correct,
                "latest_attempt_at": attempt.created_at,
                "wrong_count": 0,
                "correct_count": 0,
                "last_selected_option": getattr(attempt, "selected_option", None),
            }
        if attempt.is_correct:
            by_question[qid]["correct_count"] += 1
        else:
            by_question[qid]["wrong_count"] += 1

    # Busca exposições de revisão: cada questão errada só pode voltar em revisão UMA ÚNICA VEZ (review_served_count < 1)
    exp_res = await db.execute(
        select(UserQuestionExposure).where(
            UserQuestionExposure.user_id == current_user.id,
            UserQuestionExposure.review_served_count >= 1,
        )
    )
    already_reviewed_once_ids = {e.question_id for e in exp_res.scalars().all()}

    from app.services.question_dedup import canonical_statement_signature
    seen_error_sigs = set()
    active_errors = []
    mastered_errors = []

    for qid, info in by_question.items():
        if info["wrong_count"] == 0:
            continue
        if qid in already_reviewed_once_ids and not include_mastered:
            continue
        q: Question = info["question"]
        _esig = canonical_statement_signature(q.statement or "")
        if _esig in seen_error_sigs:
            continue
        seen_error_sigs.add(_esig)
        item = {
            "question_id": str(q.id),
            "discipline_id": str(q.discipline_id) if q.discipline_id else None,
            "discipline_name": info["discipline_name"],
            "statement": q.statement,
            "options_json": q.options_json or [],
            "correct_option": q.correct_option,
            "justification": q.justification,
            "source_reference": q.source_reference,
            "difficulty_level": q.difficulty_level,
            "question_type": q.question_type.value if hasattr(q.question_type, "value") else str(q.question_type),
            "wrong_count": info["wrong_count"],
            "correct_count": info["correct_count"],
            "is_mastered": bool(info["latest_is_correct"]),
            "last_attempt_at": info["latest_attempt_at"].isoformat() if info["latest_attempt_at"] else None,
        }
        if info["latest_is_correct"]:
            mastered_errors.append(item)
        else:
            active_errors.append(item)

    items = active_errors + mastered_errors if include_mastered else active_errors

    # Top critical disciplines
    disc_counts = {}
    for err in active_errors:
        d = err["discipline_name"]
        disc_counts[d] = disc_counts.get(d, 0) + 1
    critical_disciplines = sorted(
        [{"discipline_name": k, "error_count": v} for k, v in disc_counts.items()],
        key=lambda x: x["error_count"],
        reverse=True,
    )

    return {
        "active_errors_count": len(active_errors),
        "mastered_errors_count": len(mastered_errors),
        "total_unique_errors": len(active_errors) + len(mastered_errors),
        "critical_disciplines": critical_disciplines[:5],
        "items": items,
    }


@router.post("/create-flashcards", status_code=status.HTTP_201_CREATED)
async def create_flashcards_from_errors(
    payload: CreateFlashcardsFromErrorsPayload,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Converte questões do Caderno de Erros em Flashcards FSRS (sem duplicar cartões existentes)."""
    notebook = await get_error_notebook(include_mastered=False, db=db, current_user=current_user)
    items = notebook["items"]

    if payload.question_ids:
        target_ids = {str(qid) for qid in payload.question_ids}
        items = [it for it in items if it["question_id"] in target_ids]

    items = items[: max(1, min(payload.limit, 50))]

    created_count = 0
    skipped_count = 0

    for it in items:
        source_ref = f"Caderno de Erros • {it['question_id'][:8]}"
        exists = await db.execute(
            select(Flashcard).where(
                Flashcard.user_id == current_user.id,
                Flashcard.source_reference == source_ref,
            )
        )
        if exists.scalar_one_or_none():
            skipped_count += 1
            continue

        front = f"[{it['discipline_name']}] {it['statement'][:900]}"
        back = (
            f"Gabarito: {it['correct_option']}\n\n"
            f"Justificativa: {it['justification']}\n\n"
            f"Fonte: {it['source_reference']}"
        )
        db.add(
            Flashcard(
                user_id=current_user.id,
                artifact_origin="user_authored",
                discipline_id=UUID(it["discipline_id"]) if it["discipline_id"] else None,
                front=front,
                back=back,
                source_reference=source_ref,
                state=FlashcardStateEnum.NEW,
            )
        )
        created_count += 1

    await db.commit()
    return {
        "created_count": created_count,
        "skipped_count": skipped_count,
        "message": (
            f"{created_count} flashcard(s) criado(s) a partir do seu Caderno de Erros!"
            if created_count > 0
            else "Todas as questões erradas selecionadas já possuem flashcards."
        ),
    }


@router.post("/{question_id}/mark-reviewed")
async def mark_error_reviewed(
    question_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Marca que a questão já foi revisada sua ÚNICA vez permitida (review_served_count = 1),
    impedindo que volte a aparecer novamente em qualquer revisão futura.
    """
    attempted = select(QuestionAttempt.id).join(Question, Question.id == QuestionAttempt.question_id).where(
        QuestionAttempt.user_id == current_user.id, Question.id == question_id,
        access.reusable_question(current_user.id) | access.authorial_question())
    if not await db.scalar(attempted):
        raise HTTPException(404, "Questão indisponível.")
    now_utc = datetime.now(timezone.utc)
    res = await db.execute(
        select(UserQuestionExposure).where(
            UserQuestionExposure.user_id == current_user.id,
            UserQuestionExposure.question_id == question_id,
        )
    )
    exp = res.scalar_one_or_none()
    if not exp:
        db.add(
            UserQuestionExposure(
                user_id=current_user.id,
                question_id=question_id,
                seen_in_practice_count=1,
                review_served_count=1,
                last_seen_at=now_utc,
                last_reviewed_at=now_utc,
            )
        )
    else:
        exp.review_served_count = max(1, (exp.review_served_count or 0) + 1)
        exp.last_reviewed_at = now_utc
    await db.commit()
    return {"question_id": str(question_id), "review_served_count": 1}
