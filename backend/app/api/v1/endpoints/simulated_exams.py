import random
import uuid
from typing import Annotated, Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.exam import Discipline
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


def _base_simulator_question_query(exam_id, snapshot_id=None, scoped_topic_ids=None, *, user_id=None):
    """Build a pool that cannot mix contest artifacts into free-study simulations."""
    stmt = select(Question.id, Question.discipline_id, Question.statement).where(Question.is_annulled == False, Question.answer_changed == False)  # noqa: E712
    owner = Question.taxonomic_metadata["generated_by_user_id"].astext
    stmt = stmt.where(owner.is_(None) if user_id is None else owner.is_(None) | (owner == str(user_id)))
    if exam_id is not None:
        return stmt.where(
            Question.exam_id == exam_id,
            Question.topic_id.in_(scoped_topic_ids or []),
            Question.ssot_snapshot_id == snapshot_id,
            Question.review_status == "validated",
        )
    return stmt.where(
        Question.exam_id.is_(None),
        Question.ssot_snapshot_id.is_(None),
        Question.topic_id.is_(None),
    )


async def _simulated_exam_context_status(db: AsyncSession, user: User, sim: SimulatedExam) -> str:
    if sim.exam_id is None:
        return "free_study"
    if sim.ssot_snapshot_id is None:
        return "historical"
    from app.services.ssot_engine import get_enrolled_snapshot
    snapshot = await get_enrolled_snapshot(db, user.id, sim.exam_id)
    return "current" if snapshot and sim.ssot_snapshot_id == uuid.UUID(snapshot["snapshot_id"]) else "historical"


async def _load_questions_with_disciplines(
    db: AsyncSession, question_ids: List[str]
) -> List[QuestionRead]:
    if not question_ids:
        return []
    uuids = []
    for qid in question_ids:
        try:
            uuids.append(uuid.UUID(str(qid)))
        except Exception:
            continue
    if not uuids:
        return []

    stmt = (
        select(Question, Discipline.name)
        .outerjoin(Discipline, Discipline.id == Question.discipline_id)
        .where(Question.id.in_(uuids))
    )
    rows = (await db.execute(stmt)).all()
    by_id = {}
    for q, disc_name in rows:
        by_id[str(q.id)] = QuestionRead(
            id=q.id,
            statement=q.statement,
            options=q.options_json,
            difficulty_level=q.difficulty_level,
            question_type=q.question_type,
            cognitive_skill=q.cognitive_skill,
            is_ai_generated=q.is_ai_generated,
            official_exam_name=q.official_exam_name,
            discipline_name=disc_name or "Conhecimentos Gerais",
            created_at=q.created_at,
        )
    return [by_id[str(u)] for u in uuids if str(u) in by_id]


@router.post("", response_model=SimulatedExamRead, status_code=status.HTTP_201_CREATED)
async def create_simulated_exam(
    exam_in: SimulatedExamCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Cria simulado cronometrado (Padrão ou Adaptativo focado nas lacunas e questões inéditas)."""
    scoped_topic_ids = None
    snapshot_id = None
    if exam_in.exam_id is not None:
        from app.services.ssot_engine import enforce_module_readiness
        snapshot = await enforce_module_readiness(
            db,
            exam_in.exam_id,
            "simulados_edital",
            position_id=exam_in.position_id,
            notice_id=exam_in.notice_id,
            user_id=current_user.id,
        )
        scoped_topic_ids = [
            uuid.UUID(topic["id"])
            for discipline in snapshot["official_facts"]["validated_disciplines"]
            if exam_in.discipline_id is None or discipline["id"] == str(exam_in.discipline_id)
            for topic in discipline["topics"]
            if topic.get("validation_status") == "VALIDATED"
        ]
        snapshot_id = uuid.UUID(snapshot["snapshot_id"])
    if (exam_in.mode or "standard").lower() == "adaptive":
        from app.services.entitlement_service import entitlement_service
        await entitlement_service.enforce_feature(db, current_user, "adaptive_simulated_exams")

    from app.services.question_dedup import (
        canonical_statement_signature,
        get_user_excluded_ids_and_signatures,
        record_practice_exposures,
    )

    excluded_ids, excluded_sigs = await get_user_excluded_ids_and_signatures(db, current_user.id)

    base_stmt = _base_simulator_question_query(exam_in.exam_id, snapshot_id, scoped_topic_ids, user_id=current_user.id)
    if exam_in.discipline_id:
        base_stmt = base_stmt.where(Question.discipline_id == exam_in.discipline_id)
    if exam_in.difficulty_level:
        base_stmt = base_stmt.where(Question.difficulty_level == exam_in.difficulty_level)

    candidates = (await db.execute(base_stmt.limit(800))).all()
    if not candidates and exam_in.exam_id is None and (exam_in.discipline_id or exam_in.difficulty_level):
        # Fallback para o banco geral caso o filtro específico não tenha questões suficientes
        candidates = (
            await db.execute(
                _base_simulator_question_query(None, user_id=current_user.id)
                .order_by(func.random())
                .limit(300)
            )
        ).all()

    # Filtra estritamente questões inéditas (por ID e por assinatura de texto)
    _filtered_cands = []
    _seen_c_sigs = set()
    for _c in candidates:
        if _c.id in excluded_ids:
            continue
        _sig = canonical_statement_signature(getattr(_c, "statement", "") or "")
        if _sig in excluded_sigs or _sig in _seen_c_sigs:
            continue
        _seen_c_sigs.add(_sig)
        _filtered_cands.append(_c)
    candidates = _filtered_cands

    if not candidates and exam_in.exam_id is not None and scoped_topic_ids:
        from app.services.universal_question_engine import UniversalQuestionEngine

        validated_discs = snapshot["official_facts"].get("validated_disciplines") or []
        first_disc = next(
            (
                d for d in validated_discs
                if (exam_in.discipline_id is None or d["id"] == str(exam_in.discipline_id))
                and any(t.get("validation_status") == "VALIDATED" for t in d.get("topics") or [])
            ),
            None,
        )
        first_topic = (
            next((t for t in first_disc["topics"] if t.get("validation_status") == "VALIDATED"), None)
            if first_disc else None
        )
        evidence_excerpt = " | ".join(
            f"{d.get('name')}: {', '.join(t.get('name', '') for t in (d.get('topics') or [])[:8])}"
            for d in validated_discs[:4]
        )
        if first_disc and first_topic and len(evidence_excerpt.strip()) >= 25:
            board_info = (snapshot.get("official_facts") or {}).get("board") or {}
            pos_info = (snapshot.get("official_facts") or {}).get("position") or {}
            sel_res = await UniversalQuestionEngine.select_questions(
                quantity=min(max(int(exam_in.total_questions or 10), 1), 20),
                modality="auto",
                internal_pool=[],
                topic_title=first_topic.get("name") or exam_in.title,
                discipline_name=first_disc.get("name") or "Conhecimentos Específicos",
                board_name=board_info.get("name"),
                position_title=pos_info.get("title"),
                official_evidence_excerpt=evidence_excerpt,
            )
            if sel_res.questions:
                generated_rows = []
                for qcand in sel_res.questions:
                    q_row = Question(
                        exam_id=exam_in.exam_id,
                        discipline_id=uuid.UUID(first_disc["id"]),
                        topic_id=uuid.UUID(first_topic["id"]),
                        ssot_snapshot_id=snapshot_id,
                        statement=qcand.statement,
                        options_json=qcand.options,
                        correct_option=qcand.correct_option,
                        justification=qcand.justification or "Fundamentada no conteúdo programático validado.",
                        source_reference=qcand.source_reference or "MOY UniversalQuestionEngine",
                        is_ai_generated=True,
                        review_status="validated",
                        taxonomic_metadata={
                            "question_origin": qcand.question_origin,
                            "ai_provider": sel_res.ai_provider_used,
                            "engine": "UniversalQuestionEngine",
                        },
                    )
                    db.add(q_row)
                    generated_rows.append(q_row)
                await db.flush()
                candidates = [(q.id, q.discipline_id, q.statement) for q in generated_rows]

    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Não há questões disponíveis para compor o simulado no momento.",
        )

    if exam_in.mode == "adaptive":
        # Identifica questões já respondidas e disciplinas com menor taxa de acerto
        att_rows = (
            await db.execute(
                select(
                    QuestionAttempt.question_id,
                    Question.discipline_id,
                    QuestionAttempt.is_correct,
                )
                .join(Question, Question.id == QuestionAttempt.question_id)
                .where(QuestionAttempt.user_id == current_user.id)
            )
        ).all()

        answered_ids = {r.question_id for r in att_rows}
        wrong_ids = {r.question_id for r in att_rows if not r.is_correct}
        disc_stats: Dict[Any, List[int]] = {}
        for r in att_rows:
            if r.discipline_id:
                stat = disc_stats.setdefault(r.discipline_id, [0, 0])
                stat[1] += 1
                if r.is_correct:
                    stat[0] += 1

        weak_disciplines = {
            d_id for d_id, (corr, tot) in disc_stats.items() if tot > 0 and (corr / tot) < 0.70
        }

        shuffled = list(candidates)
        random.shuffle(shuffled)

        def _priority(item):
            qid, d_id = item[0], item[1]
            is_unanswered = 0 if qid not in answered_ids else 1
            is_weak_disc = 0 if d_id in weak_disciplines else 1
            is_prev_wrong = 0 if qid in wrong_ids else 1
            return (is_unanswered, is_weak_disc, is_prev_wrong)

        shuffled.sort(key=_priority)
        selected_ids = [str(item[0]) for item in shuffled[: exam_in.total_questions]]
    else:
        shuffled = list(candidates)
        random.shuffle(shuffled)
        selected_ids = [str(item[0]) for item in shuffled[: exam_in.total_questions]]

    simulated = SimulatedExam(
        user_id=current_user.id,
        exam_id=exam_in.exam_id,
        ssot_snapshot_id=snapshot_id,
        title=exam_in.title.strip(),
        total_questions=len(selected_ids),
        duration_minutes=exam_in.duration_minutes,
        question_ids=selected_ids,
    )
    db.add(simulated)
    await db.commit()
    await db.refresh(simulated)

    questions_list = await _load_questions_with_disciplines(db, selected_ids)

    return SimulatedExamRead(
        id=simulated.id,
        title=simulated.title,
        total_questions=simulated.total_questions,
        duration_minutes=simulated.duration_minutes,
        questions=questions_list,
        created_at=simulated.created_at,
        context_status=await _simulated_exam_context_status(db, current_user, simulated),
    )


@router.get("", response_model=List[SimulatedExamRead])
async def list_simulated_exams(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Lista os simulados criados pelo estudante autenticado."""
    stmt = (
        select(SimulatedExam)
        .where(SimulatedExam.user_id == current_user.id)
        .order_by(SimulatedExam.created_at.desc())
        .limit(50)
    )
    exams = (await db.execute(stmt)).scalars().all()
    return [
        SimulatedExamRead(
            id=e.id,
            title=e.title,
            total_questions=e.total_questions,
            duration_minutes=e.duration_minutes,
            questions=[],
            created_at=e.created_at,
            context_status=await _simulated_exam_context_status(db, current_user, e),
        )
        for e in exams
    ]


@router.get("/attempts/history")
async def list_simulated_exam_history(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> List[Dict[str, Any]]:
    """Retorna o histórico real de simulados concluídos pelo estudante."""
    stmt = (
        select(SimulatedExamAttempt, SimulatedExam.title, SimulatedExam.duration_minutes)
        .join(SimulatedExam, SimulatedExam.id == SimulatedExamAttempt.simulated_exam_id)
        .where(SimulatedExamAttempt.user_id == current_user.id)
        .order_by(SimulatedExamAttempt.created_at.desc())
        .limit(50)
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "id": str(att.id),
            "simulated_exam_id": str(att.simulated_exam_id),
            "title": title,
            "duration_minutes": dur,
            "total_score": float(att.total_score),
            "correct_count": att.correct_count,
            "incorrect_count": att.incorrect_count,
            "total_questions": att.correct_count + att.incorrect_count,
            "time_spent_seconds": att.time_spent_seconds,
            "breakdown_by_discipline": att.breakdown_by_discipline or {},
            "created_at": att.created_at.isoformat(),
        }
        for att, title, dur in rows
    ]


@router.get("/{simulated_id}", response_model=SimulatedExamRead)
async def get_simulated_exam_for_test(
    simulated_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Carrega o simulado pertencente ao estudante autenticado (protegido contra IDOR)."""
    sim = (
        await db.execute(
            select(SimulatedExam).where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")

    questions_list = await _load_questions_with_disciplines(db, sim.question_ids or [])
    return SimulatedExamRead(
        id=sim.id,
        title=sim.title,
        total_questions=sim.total_questions,
        duration_minutes=sim.duration_minutes,
        questions=questions_list,
        created_at=sim.created_at,
        context_status=await _simulated_exam_context_status(db, current_user, sim),
    )


@router.delete("/{simulated_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_simulated_exam(
    simulated_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Exclui um simulado pertencente ao estudante autenticado."""
    sim = (
        await db.execute(
            select(SimulatedExam).where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")
    await db.delete(sim)
    await db.commit()


@router.post("/{simulated_id}/submit", response_model=SimulatedExamResult)
async def submit_simulated_exam(
    simulated_id: uuid.UUID,
    submission: SimulatedExamSubmit,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Corrige o simulado, aplica teto contra distorção de ociosidade, grava QuestionAttempt
    para alimentar Caderno de Erros, Desempenho e Ranking, e retorna gabarito comentado.
    """
    sim = (
        await db.execute(
            select(SimulatedExam).where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")
    context_status = await _simulated_exam_context_status(db, current_user, sim)
    if context_status == "historical":
        raise HTTPException(
            status_code=409,
            detail="Este simulado pertence a outro cargo ou versão documental e permanece apenas no histórico.",
        )

    sim_q_uuids = []
    for qid in (sim.question_ids or []):
        try:
            sim_q_uuids.append(uuid.UUID(str(qid)))
        except Exception:
            continue

    if not sim_q_uuids:
        for qid in submission.answers.keys():
            try:
                sim_q_uuids.append(uuid.UUID(str(qid)))
            except Exception:
                continue

    rows = (
        await db.execute(
            select(Question, Discipline.name)
            .outerjoin(Discipline, Discipline.id == Question.discipline_id)
            .where(Question.id.in_(sim_q_uuids))
        )
    ).all()
    q_map = {str(q.id): (q, d_name or "Conhecimentos Gerais") for q, d_name in rows}

    # Proteção contra distorção de cronômetro ocioso (máx 2x a duração oficial da prova)
    max_reasonable_seconds = max(600, int(sim.duration_minutes) * 60 * 2)
    sanitized_time = max(0, min(int(submission.time_spent_seconds or 0), max_reasonable_seconds))

    correct = 0
    incorrect = 0
    breakdown: Dict[str, Dict[str, Any]] = {}
    review_items: List[Dict[str, Any]] = []

    ordered_ids = [str(u) for u in sim_q_uuids if str(u) in q_map]
    per_q_time = max(1, sanitized_time // max(1, len(ordered_ids)))

    attempt = SimulatedExamAttempt(
        user_id=current_user.id,
        simulated_exam_id=sim.id,
        total_score=0.0,
        correct_count=0,
        incorrect_count=0,
        time_spent_seconds=sanitized_time,
        breakdown_by_discipline={},
    )
    db.add(attempt)
    await db.flush()

    for qid_str in ordered_ids:
        q, disc_name = q_map[qid_str]
        selected_raw = (submission.answers.get(qid_str) or "").strip()
        selected_clean = selected_raw.upper()
        correct_clean = (q.correct_option or "").strip().upper()
        is_corr = bool(selected_clean) and (selected_clean == correct_clean)

        if is_corr:
            correct += 1
        else:
            incorrect += 1

        b_entry = breakdown.setdefault(disc_name, {"correct": 0, "total": 0, "accuracy_rate": 0.0})
        b_entry["total"] += 1
        if is_corr:
            b_entry["correct"] += 1

        if selected_clean:
            db.add(
                QuestionAttempt(
                    user_id=current_user.id,
                    question_id=q.id,
                    simulated_exam_attempt_id=attempt.id,
                    selected_option=selected_clean[:10],
                    is_correct=is_corr,
                    time_spent_seconds=per_q_time,
                )
            )

        review_items.append(
            {
                "question_id": qid_str,
                "statement": q.statement,
                "selected_option": selected_clean or "Não respondida",
                "correct_option": q.correct_option,
                "is_correct": is_corr,
                "justification": q.justification,
                "discipline_name": disc_name,
                "source_reference": q.source_reference,
            }
        )

    for disc_name, st in breakdown.items():
        st["accuracy_rate"] = round((st["correct"] / max(1, st["total"])) * 100, 1)

    total_ans = max(1, correct + incorrect)
    score_percent = round((correct / total_ans) * 100, 1)

    attempt.total_score = score_percent
    attempt.correct_count = correct
    attempt.incorrect_count = incorrect
    attempt.breakdown_by_discipline = breakdown
    await db.commit()
    await db.refresh(attempt)

    weakest_discs = [
        d for d, st in sorted(breakdown.items(), key=lambda x: x[1]["accuracy_rate"])
        if st["accuracy_rate"] < 70.0
    ]
    if score_percent >= 80:
        feedback = (
            f"Excelente desempenho ({score_percent}%)! Você manteve alta consistência. "
            "As questões incorretas já foram enviadas ao seu Caderno de Erros para fixação FSRS."
        )
    elif weakest_discs:
        feedback = (
            f"Rendimento de {score_percent}%. Priorize revisão imediata em {', '.join(weakest_discs[:3])} "
            "e refaça os itens adicionados automaticamente ao seu Caderno de Erros."
        )
    else:
        feedback = (
            f"Rendimento de {score_percent}%. Revise o gabarito comentado abaixo e converta seus erros em Cartões FSRS."
        )

    return SimulatedExamResult(
        attempt_id=attempt.id,
        total_score=score_percent,
        total_questions=correct + incorrect,
        correct_count=correct,
        incorrect_count=incorrect,
        time_spent_seconds=sanitized_time,
        breakdown_by_discipline=breakdown,
        pedagogical_feedback=feedback,
        review_items=review_items,
    )
