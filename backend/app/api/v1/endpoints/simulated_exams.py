import uuid
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.question import Question, QuestionAttempt, SimulatedExam, SimulatedExamAttempt
from app.models.user import User
from app.schemas.question import (
    QuestionRead,
    SimulatedExamCreate,
    SimulatedExamRead,
    SimulatedExamResult,
    SimulatedExamSubmit,
)

router = APIRouter()


@router.post("", response_model=SimulatedExamRead, status_code=status.HTTP_201_CREATED)
async def create_simulated_exam(
    exam_in: SimulatedExamCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Cria um novo simulado cronometrado selecionando questões do banco de dados."""
    # Seleciona questões disponíveis para compor o simulado
    q_stmt = select(Question.id).limit(exam_in.total_questions)
    if exam_in.exam_id:
        q_stmt = q_stmt.where(Question.exam_id == exam_in.exam_id)
    q_res = await db.execute(q_stmt)
    q_ids = [str(qid) for qid in q_res.scalars().all()]

    simulated = SimulatedExam(
        user_id=current_user.id,
        exam_id=exam_in.exam_id,
        title=exam_in.title,
        total_questions=len(q_ids) if q_ids else exam_in.total_questions,
        duration_minutes=exam_in.duration_minutes,
        question_ids=q_ids,
    )
    db.add(simulated)
    await db.commit()
    await db.refresh(simulated)

    return SimulatedExamRead(
        id=simulated.id,
        title=simulated.title,
        total_questions=simulated.total_questions,
        duration_minutes=simulated.duration_minutes,
        questions=[],
        created_at=simulated.created_at,
    )


@router.get("", response_model=List[SimulatedExamRead])
async def list_simulated_exams(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Lista todos os simulados disponíveis."""
    stmt = (
        select(SimulatedExam)
        .where(SimulatedExam.user_id == current_user.id)
        .order_by(SimulatedExam.created_at.desc())
    )
    res = await db.execute(stmt)
    exams = res.scalars().all()
    return [
        SimulatedExamRead(
            id=e.id,
            title=e.title,
            total_questions=e.total_questions,
            duration_minutes=e.duration_minutes,
            questions=[],
            created_at=e.created_at,
        )
        for e in exams
    ]


@router.get("/{simulated_id}", response_model=SimulatedExamRead)
async def get_simulated_exam_for_test(
    simulated_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    """Carrega o simulado e suas questões para a sessão cronometrada."""
    res = await db.execute(select(SimulatedExam).where(SimulatedExam.id == simulated_id))
    sim = res.scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")

    # Busca as questões listadas no simulado
    questions_list = []
    if sim.question_ids:
        uuids = [uuid.UUID(qid) for qid in sim.question_ids if qid]
        q_res = await db.execute(select(Question).where(Question.id.in_(uuids)))
        qs = q_res.scalars().all()
        questions_list = [
            QuestionRead(
                id=q.id,
                statement=q.statement,
                options=q.options_json,
                difficulty_level=q.difficulty_level,
                question_type=q.question_type,
                cognitive_skill=q.cognitive_skill,
                is_ai_generated=q.is_ai_generated,
                official_exam_name=q.official_exam_name,
                created_at=q.created_at,
            )
            for q in qs
        ]

    return SimulatedExamRead(
        id=sim.id,
        title=sim.title,
        total_questions=sim.total_questions,
        duration_minutes=sim.duration_minutes,
        questions=questions_list,
        created_at=sim.created_at,
    )


@router.post("/{simulated_id}/submit", response_model=SimulatedExamResult)
async def submit_simulated_exam(
    simulated_id: uuid.UUID,
    submission: SimulatedExamSubmit,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Submete a folha de respostas do simulado, calcula pontuação por disciplina,
    computa o tempo despendido e gera diagnóstico pedagógico de fraquezas.
    """
    res = await db.execute(select(SimulatedExam).where(SimulatedExam.id == simulated_id))
    sim = res.scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")

    q_uuids = [uuid.UUID(qid) for qid in submission.answers.keys()]
    questions_res = await db.execute(select(Question).where(Question.id.in_(q_uuids)))
    questions = {str(q.id): q for q in questions_res.scalars().all()}

    correct = 0
    incorrect = 0
    breakdown: dict = {}

    for qid_str, selected in submission.answers.items():
        q = questions.get(qid_str)
        if not q:
            continue

        is_corr = selected.upper().strip() == q.correct_option.upper().strip()
        if is_corr:
            correct += 1
        else:
            incorrect += 1

        # Agrupa estatística por disciplina
        disc_key = str(q.discipline_id) if q.discipline_id else "Geral"
        if disc_key not in breakdown:
            breakdown[disc_key] = {"correct": 0, "total": 0}
        breakdown[disc_key]["total"] += 1
        if is_corr:
            breakdown[disc_key]["correct"] += 1

    total_ans = correct + incorrect or 1
    score_percent = round((correct / total_ans) * 100, 1)

    # Registro do histórico de simulados
    attempt = SimulatedExamAttempt(
        user_id=current_user.id,
        simulated_exam_id=sim.id,
        total_score=score_percent,
        correct_count=correct,
        incorrect_count=incorrect,
        time_spent_seconds=submission.time_spent_seconds,
        breakdown_by_discipline=breakdown,
    )
    db.add(attempt)
    await db.commit()

    feedback = (
        f"Excelente rendimento ({score_percent}%)! Seu desempenho demonstra sólida compreensão das matérias."
        if score_percent >= 80
        else f"Desempenho regular ({score_percent}%). Recomendamos revisar os distratores das questões erradas com o Tutor IA e reforçar flashcards."
    )

    return SimulatedExamResult(
        total_score=score_percent,
        total_questions=total_ans,
        correct_count=correct,
        incorrect_count=incorrect,
        time_spent_seconds=submission.time_spent_seconds,
        breakdown_by_discipline=breakdown,
        pedagogical_feedback=feedback,
    )
