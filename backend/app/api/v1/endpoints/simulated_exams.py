import random
import uuid
from datetime import datetime, timezone
from typing import Annotated, Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.services import content_access as access
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.exam import Discipline
from app.models.question import Question, QuestionAttempt, SimulatedExam, SimulatedExamAttempt
from app.models.user import User
from app.schemas.question import (
    QuestionRead,
    SimulatedExamCreate,
    SimulatedExamProgressUpdate,
    SimulatedExamRead,
    SimulatedExamResult,
    SimulatedExamSubmit,
)

router = APIRouter()


def _base_simulator_question_query(exam_id, snapshot_id=None, scoped_topic_ids=None, *, user_id=None):
    """Build a pool that cannot mix contest artifacts into free-study simulations."""
    from app.services.pedagogical_retrieval import reusable_question
    stmt = select(Question.id, Question.discipline_id, Question.statement).where(reusable_question(user_id), Question.is_annulled == False, Question.answer_changed == False)  # noqa: E712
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


_require_available = access.require_available


async def _load_questions_with_disciplines(
    db: AsyncSession, question_ids: List[str], user_id: uuid.UUID, *,
    ssot_snapshot_id=None, exam_id=None,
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
        select(Question, Discipline.name).where(access.simulation_question(
            user_id, ssot_snapshot_id=ssot_snapshot_id, exam_id=exam_id, attempt=True))
        .outerjoin(Discipline, Discipline.id == Question.discipline_id)
        .where(Question.id.in_(uuids))
    )
    rows = (await db.execute(stmt)).all()
    if len(rows) != len(set(uuids)):
        raise HTTPException(409, "Questão indisponível.")
    by_id = {}
    for q, disc_name in rows:
        _require_available(q.taxonomic_metadata or {}, user_id)
        meta = q.taxonomic_metadata or {}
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
            question_origin=meta.get("question_origin")
            or (
                "questao_inedita_ia"
                if q.is_ai_generated
                else "questao_acervo_autorizado"
            ),
            source_reference=q.source_reference,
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
        if not scoped_topic_ids:
            raise HTTPException(422, "Nenhum tópico validado para o escopo solicitado.")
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

    # ------------------------------------------------------------------
    # MOY-RIP-001: acervo interno insuficiente/vazio -> recuperação progressiva
    # Nível 3 (API das Questões via QG-01) -> Nível 4 (fontes autorizadas) ->
    # Nível 5 (geração inédita validada por IA). Nada é simulado ou inventado.
    # ------------------------------------------------------------------
    rip_blocked_reason: str | None = None
    if len(candidates) < exam_in.total_questions:
        from app.services.pedagogical_retrieval import pedagogical_retrieval

        discipline_name = "Conhecimentos Gerais"
        topic_title = exam_in.title
        board_name = None
        position_title = None
        official_excerpt = None
        target_discipline_id = exam_in.discipline_id
        target_topic_id = None

        if exam_in.exam_id is not None and snapshot is not None:
            facts = snapshot.get("official_facts") or {}
            board_name = facts.get("board_name")
            position_title = facts.get("position_title")
            validated_discs = facts.get("validated_disciplines") or []
            first_disc = next(
                (
                    d
                    for d in validated_discs
                    if (exam_in.discipline_id is None or d["id"] == str(exam_in.discipline_id))
                    and any(t.get("validation_status") == "VALIDATED" for t in d.get("topics") or [])
                ),
                None,
            )
            first_topic = (
                next((t for t in first_disc["topics"] if t.get("validation_status") == "VALIDATED"), None)
                if first_disc
                else None
            )
            if first_disc:
                discipline_name = first_disc.get("name") or discipline_name
                target_discipline_id = uuid.UUID(first_disc["id"])
                official_excerpt = " | ".join(
                    f"{d.get('name')}: {', '.join(t.get('title') or t.get('name', '') for t in (d.get('topics') or [])[:8])}"
                    for d in validated_discs[:4]
                )
            if first_topic:
                topic_title = first_topic.get("title") or first_topic.get("name") or topic_title
                target_topic_id = uuid.UUID(first_topic["id"])
                excerpt_text = (first_topic.get("evidence_excerpt") or "").strip()
                if excerpt_text:
                    official_excerpt = f"{discipline_name} — {topic_title}: {excerpt_text}"[:2000]
        elif exam_in.discipline_id is not None:
            disc_row = await db.get(Discipline, exam_in.discipline_id)
            if disc_row is not None:
                discipline_name = disc_row.name

        rip_quantity = min(exam_in.total_questions - len(candidates), 60)
        rip_result = await pedagogical_retrieval.retrieve_questions(
            db,
            user_id=current_user.id,
            quantity=rip_quantity,
            topic_title=topic_title,
            discipline_name=discipline_name,
            board_name=board_name,
            position_title=position_title,
            exam_id=exam_in.exam_id,
            snapshot_id=snapshot_id,
            difficulty={
                1: "facil", 2: "facil", 3: "media", 4: "dificil", 5: "dificil"
            }.get(exam_in.difficulty_level, "mista"),
            question_format="multipla_escolha_5",
            internal_pool=[],
            official_evidence_excerpt=official_excerpt,
            feature_origin="simulado",
        )
        rip_blocked_reason = rip_result.blocked_reason

        if rip_result.questions:
            persisted_rows: List[Question] = []
            for qitem in rip_result.questions:
                signature = canonical_statement_signature(qitem["statement"])
                if signature in excluded_sigs or signature in _seen_c_sigs:
                    continue
                _seen_c_sigs.add(signature)
                origin = qitem["origin"]
                provenance = qitem.get("provenance") or {}
                is_external = origin == "questao_externa_licenciada"
                is_ai = origin == "questao_inedita_ia"
                meta = {
                    "question_origin": origin,
                    "source_layer": "external_licensed_cache" if is_external else ("ai_generated" if is_ai else "internal"),
                    "provenance": provenance,
                    "engine": "MOY-RIP-001",
                    "generated_by_user_id": str(current_user.id),
                }
                if qitem.get("external_id"):
                    meta["external_id"] = qitem["external_id"]
                if provenance.get("license_expires_at"):
                    meta["license_expires_at"] = provenance["license_expires_at"]
                if is_ai:
                    meta["ai_provider"] = rip_result.ai_provider
                _require_available(meta, current_user.id)
                q_row = Question(
                    exam_id=None if (is_ai and exam_in.exam_id is None) else exam_in.exam_id,
                    discipline_id=target_discipline_id,
                    topic_id=None if exam_in.exam_id is None else target_topic_id,
                    ssot_snapshot_id=snapshot_id,
                    statement=qitem["statement"],
                    options_json=qitem["options"],
                    correct_option=qitem["correct_option"],
                    justification=qitem["justification"],
                    distractor_explanations=qitem.get("distractor_explanations") or {},
                    source_reference=(qitem.get("source_reference") or "MOY-RIP-001")[:255],
                    is_ai_generated=bool(is_ai),
                    official_exam_name=(provenance.get("original_board") or None),
                    review_status="validated",
                    taxonomic_metadata=meta,
                )
                db.add(q_row)
                persisted_rows.append(q_row)
            await db.flush()
            candidates.extend((q.id, q.discipline_id, q.statement) for q in persisted_rows)

    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": rip_blocked_reason or "NO_QUESTIONS_AVAILABLE",
                "message": "Não há questões disponíveis para compor o simulado no momento. Tente novamente ou ajuste os filtros.",
                "policy": "MOY-RIP-001",
            },
        )

    normalized_mode = (exam_in.mode or "standard").strip().lower()
    if normalized_mode == "adaptive":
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
            # candidates são tuplas (id, discipline_id, statement) na query base.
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
        mode=normalized_mode,
        status="in_progress",
    )
    db.add(simulated)
    await db.commit()
    await db.refresh(simulated)

    questions_list = await _load_questions_with_disciplines(
        db, selected_ids, current_user.id, ssot_snapshot_id=snapshot_id, exam_id=exam_in.exam_id)

    return SimulatedExamRead(
        id=simulated.id,
        title=simulated.title,
        total_questions=simulated.total_questions,
        duration_minutes=simulated.duration_minutes,
        questions=questions_list,
        created_at=simulated.created_at,
        context_status=await _simulated_exam_context_status(db, current_user, simulated),
        mode=simulated.mode or normalized_mode,
        status=simulated.status or "in_progress",
        answers_draft=simulated.answers_draft or {},
        elapsed_seconds=simulated.elapsed_seconds or 0,
    )


@router.get("", response_model=List[SimulatedExamRead])
async def list_simulated_exams(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Lista os simulados salvos (não concluídos) do estudante autenticado, com progresso."""
    stmt = (
        select(SimulatedExam)
        .where(
            SimulatedExam.user_id == current_user.id,
            SimulatedExam.status != "completed",
        )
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
            mode=e.mode or "standard",
            status=e.status or "in_progress",
            answers_draft=e.answers_draft or {},
            elapsed_seconds=e.elapsed_seconds or 0,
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
    history: List[Dict[str, Any]] = []
    for att, title, dur in rows:
        completed_iso = att.created_at.isoformat() if att.created_at else None
        history.append(
            {
                "id": str(att.id),
                "attempt_id": str(att.id),
                "simulated_exam_id": str(att.simulated_exam_id),
                "title": title,
                "simulated_title": title,
                "duration_minutes": dur,
                "total_score": float(att.total_score),
                "correct_count": att.correct_count,
                "incorrect_count": att.incorrect_count,
                "total_questions": att.correct_count + att.incorrect_count,
                "time_spent_seconds": att.time_spent_seconds,
                "breakdown_by_discipline": att.breakdown_by_discipline or {},
                "created_at": completed_iso,
                "completed_at": completed_iso,
            }
        )
    return history


@router.get("/attempts/{attempt_id}/review")
async def review_simulated_exam_attempt(
    attempt_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Devolve o gabarito comentado de uma tentativa concluída do próprio estudante."""
    attempt = (
        await db.execute(
            select(SimulatedExamAttempt).where(
                SimulatedExamAttempt.id == attempt_id,
                SimulatedExamAttempt.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if attempt is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tentativa não encontrada.")

    sim = await db.get(SimulatedExam, attempt.simulated_exam_id)
    if sim is None or sim.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tentativa não encontrada.")

    question_uuids: List[uuid.UUID] = []
    for qid in (sim.question_ids or []):
        try:
            question_uuids.append(uuid.UUID(str(qid)))
        except Exception:
            continue
    rows = (
        await db.execute(
            select(Question, Discipline.name).where(access.simulation_question(
                current_user.id, ssot_snapshot_id=sim.ssot_snapshot_id, exam_id=sim.exam_id, attempt=True))
            .outerjoin(Discipline, Discipline.id == Question.discipline_id)
            .where(Question.id.in_(question_uuids))
        )
    ).all()
    if len(rows) != len(set(question_uuids)):
        raise HTTPException(409, "Questão indisponível.")
    for question, _ in rows:
        _require_available(question.taxonomic_metadata or {}, current_user.id)
    q_map = {str(q.id): (q, d_name or "Conhecimentos Gerais") for q, d_name in rows}
    attempt_rows = (
        await db.execute(
            select(QuestionAttempt).where(QuestionAttempt.simulated_exam_attempt_id == attempt.id)
        )
    ).scalars().all()
    answers_by_question = {str(a.question_id): a for a in attempt_rows}

    review_items: List[Dict[str, Any]] = []
    for qid in [str(u) for u in question_uuids]:
        if qid not in q_map:
            continue
        q, disc_name = q_map[qid]
        qa = answers_by_question.get(qid)
        selected = (qa.selected_option if qa else None) or "Não respondida"
        is_corr = bool(qa.is_correct) if qa else False
        meta = q.taxonomic_metadata or {}
        review_items.append(
            {
                "question_id": qid,
                "statement": q.statement,
                "options": q.options_json or [],
                "selected_option": selected,
                "correct_option": q.correct_option,
                "is_correct": is_corr,
                "justification": q.justification,
                "discipline_name": disc_name,
                "source_reference": q.source_reference,
                "is_ai_generated": q.is_ai_generated,
                "question_origin": meta.get("question_origin"),
                "official_exam_name": q.official_exam_name,
            }
        )

    return {
        "attempt_id": str(attempt.id),
        "simulated_exam_id": str(sim.id),
        "title": sim.title,
        "mode": sim.mode or "standard",
        "total_score": float(attempt.total_score),
        "correct_count": attempt.correct_count,
        "incorrect_count": attempt.incorrect_count,
        "total_questions": attempt.correct_count + attempt.incorrect_count,
        "time_spent_seconds": attempt.time_spent_seconds,
        "breakdown_by_discipline": attempt.breakdown_by_discipline or {},
        "completed_at": attempt.created_at.isoformat() if attempt.created_at else None,
        "review_items": review_items,
    }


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

    questions_list = await _load_questions_with_disciplines(
        db, sim.question_ids or [], current_user.id,
        ssot_snapshot_id=sim.ssot_snapshot_id, exam_id=sim.exam_id)
    return SimulatedExamRead(
        id=sim.id,
        title=sim.title,
        total_questions=sim.total_questions,
        duration_minutes=sim.duration_minutes,
        questions=questions_list,
        created_at=sim.created_at,
        context_status=await _simulated_exam_context_status(db, current_user, sim),
        mode=sim.mode or "standard",
        status=sim.status or "in_progress",
        answers_draft=sim.answers_draft or {},
        elapsed_seconds=sim.elapsed_seconds or 0,
    )


@router.patch("/{simulated_id}/progress", response_model=SimulatedExamRead)
async def save_simulated_exam_progress(
    simulated_id: uuid.UUID,
    progress: SimulatedExamProgressUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Salva rascunho de respostas/tempo para retomada posterior (autosave)."""
    sim = (
        await db.execute(
            select(SimulatedExam).with_for_update().where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")
    if (sim.status or "in_progress") == "completed":
        raise HTTPException(status_code=409, detail="Simulado já concluído; não é possível alterar o rascunho.")
    allowed_ids = {str(q) for q in (sim.question_ids or [])}
    cleaned_answers = {
        str(k): str(v)[:10]
        for k, v in (progress.answers or {}).items()
        if str(k) in allowed_ids and str(v).strip()
    }
    sim.answers_draft = cleaned_answers
    sim.elapsed_seconds = int(progress.elapsed_seconds or 0)
    sim.status = "in_progress"
    await db.commit()
    await db.refresh(sim)
    return SimulatedExamRead(
        id=sim.id,
        title=sim.title,
        total_questions=sim.total_questions,
        duration_minutes=sim.duration_minutes,
        questions=[],
        created_at=sim.created_at,
        context_status=await _simulated_exam_context_status(db, current_user, sim),
        mode=sim.mode or "standard",
        status=sim.status,
        answers_draft=sim.answers_draft or {},
        elapsed_seconds=sim.elapsed_seconds or 0,
    )


@router.post("/{simulated_id}/retry", response_model=SimulatedExamRead, status_code=status.HTTP_201_CREATED)
async def retry_simulated_exam(
    simulated_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Cria uma nova tentativa (novo caderno) a partir de um simulado do próprio estudante.

    Necessário porque simulados de histórico/outro contexto documental não podem ser
    reenviados (409). O novo caderno é independente, do mesmo usuário, com as mesmas
    questões e modo preservado.
    """
    original = (
        await db.execute(
            select(SimulatedExam).where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not original:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")
    if not (original.question_ids or []):
        raise HTTPException(status_code=409, detail="Simulado original não possui questões para refazer.")

    if await _simulated_exam_context_status(db, current_user, original) == "historical":
        raise HTTPException(409, "Contexto histórico disponível somente para consulta.")
    questions_list = await _load_questions_with_disciplines(
        db, original.question_ids, current_user.id,
        ssot_snapshot_id=original.ssot_snapshot_id, exam_id=original.exam_id)
    clone = SimulatedExam(
        user_id=current_user.id,
        exam_id=original.exam_id,
        ssot_snapshot_id=original.ssot_snapshot_id,
        title=f"{original.title} (Nova tentativa)",
        total_questions=len(original.question_ids),
        duration_minutes=original.duration_minutes,
        question_ids=list(original.question_ids),
        mode=original.mode or "standard",
        status="in_progress",
    )
    db.add(clone)
    await db.commit()
    await db.refresh(clone)
    return SimulatedExamRead(
        id=clone.id,
        title=clone.title,
        total_questions=clone.total_questions,
        duration_minutes=clone.duration_minutes,
        questions=questions_list,
        created_at=clone.created_at,
        context_status=await _simulated_exam_context_status(db, current_user, clone),
        mode=clone.mode or "standard",
        status=clone.status,
        answers_draft={},
        elapsed_seconds=0,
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
            select(SimulatedExam).with_for_update().where(
                SimulatedExam.id == simulated_id,
                SimulatedExam.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulado não encontrado.")
    context_status = await _simulated_exam_context_status(db, current_user, sim)
    if sim.status == "completed":
        raise HTTPException(409, "Simulado já concluído.")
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

    if not sim_q_uuids or len(set(sim_q_uuids)) != len(sim.question_ids):
        raise HTTPException(409, "Caderno inconsistente.")

    rows = (
        await db.execute(
            select(Question, Discipline.name).where(access.simulation_question(
                current_user.id, ssot_snapshot_id=sim.ssot_snapshot_id, exam_id=sim.exam_id, attempt=True))
            .outerjoin(Discipline, Discipline.id == Question.discipline_id)
            .where(Question.id.in_(sim_q_uuids))
        )
    ).all()
    if len(rows) != len(set(sim_q_uuids)):
        raise HTTPException(409, "Questão indisponível.")
    for question, _ in rows:
        _require_available(question.taxonomic_metadata or {}, current_user.id)
    q_map = {str(q.id): (q, d_name or "Conhecimentos Gerais") for q, d_name in rows}

    # Proteção contra distorção de cronômetro ocioso (máx 2x a duração oficial da prova)
    max_reasonable_seconds = max(600, int(sim.duration_minutes) * 60 * 2)
    sanitized_time = max(0, min(int(submission.time_spent_seconds or 0), max_reasonable_seconds))

    correct = 0
    incorrect = 0
    breakdown: Dict[str, Dict[str, Any]] = {}
    review_items: List[Dict[str, Any]] = []

    if len(q_map) != len(sim_q_uuids):
        raise HTTPException(409, "Caderno incompleto.")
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
    # Simulado concluído sai de "Meus Simulados Salvos" e passa a compor o histórico real.
    sim.status = "completed"
    sim.elapsed_seconds = sanitized_time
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
