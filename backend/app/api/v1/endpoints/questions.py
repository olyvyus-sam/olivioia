import uuid
import re
import unicodedata
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.services import content_access as access
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.document import Document
from app.models.catalog import UserExam
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, Topic
from app.models.question import Question, QuestionAttempt, QuestionTypeEnum
from app.models.user import User
from app.schemas.question import (
    DisciplineSummary,
    ExamIngestedSummary,
    QuestionAttemptResult,
    QuestionAttemptSubmit,
    QuestionBatchGenerateRequest,
    QuestionBatchGenerateResponse,
    QuestionDetailRead,
    QuestionGenerateRequest,
    QuestionRead,
)
from app.services.access_control import access_control_service
from app.services.catalog_pipeline import catalog_pipeline_service
from app.services.question_generator import question_generator

router = APIRouter()


def _normalize_scope_text(value: str) -> str:
    plain = unicodedata.normalize("NFKD", (value or "").casefold())
    plain = "".join(char for char in plain if not unicodedata.combining(char))
    return " ".join(re.findall(r"[a-z0-9]+", plain))


def _validate_generated_question_against_topic(topic: dict, generated: dict) -> bool:
    """Backward-compatible unit-test adapter to the shared deterministic gate."""
    from app.services.evidence_validation import _positive_question_scope_gate, evidence_reference_matches_topic
    return _positive_question_scope_gate(topic, generated) and evidence_reference_matches_topic(
        str(generated.get("source_reference") or ""), topic,
    )


async def _generated_question_has_foreign_position_topic(
    db: AsyncSession, snapshot: dict, generated: dict,
) -> bool:
    """Backward-compatible adapter to the centralized scope rule."""
    from app.services.evidence_validation import _generated_question_has_foreign_position_topic as shared_check
    return await shared_check(db, snapshot, generated)


async def _assert_question_current_context(db: AsyncSession, user: User, question: Question) -> None:
    """Hide stale, private, or cross-position official questions from current practice flows."""
    if question.exam_id is None:
        if question.ssot_snapshot_id is not None or question.discipline_id is not None or question.topic_id is not None:
            raise HTTPException(status_code=404, detail="Questão não encontrada.")
        return
    from app.services.ssot_engine import get_enrolled_snapshot

    snapshot = await get_enrolled_snapshot(db, user.id, question.exam_id)
    if (
        snapshot is None
        or question.review_status != "validated"
        or question.ssot_snapshot_id is None
        or question.ssot_snapshot_id != uuid.UUID(snapshot["snapshot_id"])
        or snapshot["readiness_matrix"]["questoes_contextuais"]["allowed"] is not True
    ):
        raise HTTPException(status_code=404, detail="Questão não pertence ao contexto oficial atual.")
    valid_topics = {
        uuid.UUID(topic["id"])
        for discipline in snapshot["official_facts"]["validated_disciplines"]
        for topic in discipline["topics"]
    }
    if question.topic_id not in valid_topics:
        raise HTTPException(status_code=404, detail="Questão não encontrada neste cargo e versão documental.")


@router.get("/exams-summary", response_model=List[ExamIngestedSummary])
async def get_exams_summary(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Retorna a lista de todos os concursos disponíveis com resumo
    dos conteúdos/disciplinas e materiais de estudo (documentos e chunks) já ingeridos.
    """
    stmt = (
        select(Exam)
        .options(
            selectinload(Exam.board),
            selectinload(Exam.notices)
            .selectinload(ExamNotice.disciplines)
            .selectinload(Discipline.topics),
        )
        .order_by(Exam.year.desc(), Exam.created_at.desc())
    )
    res = await db.execute(stmt)
    exams = res.scalars().all()

    result: List[ExamIngestedSummary] = []
    for ex in exams:
        docs_stmt = select(Document).where(Document.exam_id == ex.id)
        docs_res = await db.execute(docs_stmt)
        docs = [
            doc for doc in docs_res.scalars().all()
            if (
                doc.user_id == current_user.id
                or (
                    doc.official_verification_status == "verified"
                    and doc.official_notice_id is not None
                    and (doc.metadata_payload or {}).get("is_shared_catalog") is True
                )
            )
        ]
        total_docs = len(docs)
        total_chunks = sum(d.total_chunks or 0 for d in docs)

        disciplines_summary: List[DisciplineSummary] = []
        exam_question_total = 0
        from app.services.pedagogical_retrieval import reusable_question
        eligibility_filters = [
            reusable_question(current_user.id),
            Question.exam_id == ex.id,
            Question.is_annulled == False,  # noqa: E712
            Question.answer_changed == False,  # noqa: E712
            Question.review_status == "validated",
        ]
        enrollment = (await db.scalars(select(UserExam).where(
            UserExam.user_id == current_user.id, UserExam.exam_id == ex.id,
        ))).one_or_none()
        if enrollment and enrollment.position_id:
            from app.services.ssot_engine import get_latest_ssot_snapshot
            snapshot = await get_latest_ssot_snapshot(
                db, ex.id, position_id=enrollment.position_id, auto_compute=True,
            )
            validated_disciplines = snapshot["official_facts"]["validated_disciplines"]
            snapshot_uuid = uuid.UUID(str(snapshot["snapshot_id"]))
            validated_topic_uuids = {
                uuid.UUID(str(topic["id"]))
                for disc in validated_disciplines
                for topic in (disc.get("topics") or [])
                if topic.get("validation_status") == "VALIDATED"
            }
            # Contagem real alinhada ao pool de criação de simulado (snapshot + tópicos validados).
            count_rows = []
            if validated_topic_uuids:
                count_rows = (
                    await db.execute(
                        select(Question.discipline_id, func.count(Question.id))
                        .where(
                            *eligibility_filters,
                            Question.ssot_snapshot_id == snapshot_uuid,
                            Question.topic_id.in_(validated_topic_uuids),
                        )
                        .group_by(Question.discipline_id)
                    )
                ).all()
            questions_by_discipline = {
                str(disc_id): int(count) for disc_id, count in count_rows if disc_id is not None
            }
            for disc in validated_disciplines:
                disc_docs = [d for d in docs if str(d.id) == disc["evidence_document_id"]]
                d_chunks = sum(d.total_chunks or 0 for d in disc_docs)
                disc_questions = questions_by_discipline.get(str(disc["id"]), 0)
                exam_question_total += disc_questions
                disciplines_summary.append(
                    DisciplineSummary(
                        id=uuid.UUID(disc["id"]),
                        name=disc["name"],
                        weight=float(disc["weight"] or 1.0),
                        topics_count=len(disc["topics"]),
                        topics=[topic["title"] for topic in disc["topics"][:10]],
                        documents_count=len(disc_docs),
                        chunks_count=d_chunks,
                        questions_count=disc_questions,
                    )
                )
        else:
            exam_question_total = int(
                (
                    await db.execute(
                        select(func.count(Question.id)).where(*eligibility_filters)
                    )
                ).scalar_one()
                or 0
            )

        result.append(
            ExamIngestedSummary(
                id=ex.id,
                title=ex.title,
                organization=ex.organization,
                year=ex.year,
                state=ex.state,
                board_name=ex.board.name if ex.board else "Banca não informada",
                total_documents=total_docs,
                total_chunks=total_chunks,
                disciplines=disciplines_summary,
                total_questions=exam_question_total,
            )
        )

    return result


@router.post("/generate-batch", response_model=QuestionBatchGenerateResponse, status_code=status.HTTP_201_CREATED)
async def generate_batch_questions(
    request: QuestionBatchGenerateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Consulta primeiro a Base Permanente de Questões (priorizando inéditas para o aluno),
    reutiliza questões válidas existentes e gera SOMENTE a quantidade faltante,
    com verificação de redundância em 3 níveis e preservação permanente.
    """
    await access_control_service.enforce_active_access(db, current_user)
    from app.services.ssot_engine import enforce_module_readiness
    snapshot = await enforce_module_readiness(
        db,
        request.exam_id,
        "questoes_contextuais",
        position_id=request.position_id,
        notice_id=request.notice_id,
        user_id=current_user.id,
    )
    try:
        res = await catalog_pipeline_service.get_or_generate_permanent_questions(
            db=db,
            exam_id=request.exam_id,
            discipline_id=request.discipline_id,
            board_name=request.board_name,
            difficulty_level=request.difficulty_level,
            quantity=request.quantity,
            user_id=current_user.id,
            question_type=request.question_type,
            ssot_snapshot=snapshot,
        )
        return QuestionBatchGenerateResponse(**res)
    except HTTPException:
        raise
    except Exception as error:
        from app.services.question_generator import QuestionGenerationInvalid, QuestionProviderUnavailable
        from app.services.evidence_validation import QuestionReviewInternalError, QuestionReviewTimeout, QuestionReviewUnavailable
        if isinstance(error, (QuestionProviderUnavailable, QuestionReviewTimeout, QuestionReviewUnavailable)):
            raise HTTPException(status_code=503, detail={"code": "QUESTION_PROVIDER_UNAVAILABLE", "message": "O serviço de geração está temporariamente indisponível."})
        if isinstance(error, QuestionReviewInternalError):
            raise HTTPException(status_code=500, detail={"code": "QUESTION_REVIEW_INTERNAL_ERROR", "message": "Não foi possível validar as questões agora. Tente novamente mais tarde."})
        if isinstance(error, QuestionGenerationInvalid):
            raise HTTPException(status_code=422, detail={"code": "QUESTION_VALIDATION_FAILED", "message": "As questões não passaram pela validação e não foram disponibilizadas."})
        if isinstance(error, ValueError):
            raise HTTPException(status_code=404, detail=str(error))
        raise HTTPException(status_code=500, detail="Não foi possível gerar questões para este contexto.")


@router.post("/generate", response_model=QuestionDetailRead, status_code=status.HTTP_201_CREATED)
async def generate_question(
    request: QuestionGenerateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Gera uma questão inédita calibrada em 5 níveis de dificuldade e estilo de banca,
    ancorada nas fontes do acervo do estudante, e a armazena permanentemente no banco de questões.
    """
    await access_control_service.enforce_active_access(db, current_user)
    discipline_id = request.discipline_id
    topic_id = None
    snapshot_id = None
    snapshot = None
    official_topic = None
    board_name = request.board_name
    if request.exam_id is not None:
        from app.services.ssot_engine import enforce_module_readiness, require_ssot_topic
        snapshot = await enforce_module_readiness(
            db,
            request.exam_id,
            "questoes_contextuais",
            position_id=request.position_id,
            notice_id=request.notice_id,
            user_id=current_user.id,
        )
        discipline, official_topic = require_ssot_topic(snapshot, request.topic_title, discipline_id)
        snapshot_id = uuid.UUID(snapshot["snapshot_id"])
        discipline_id = uuid.UUID(discipline["id"])
        topic_id = uuid.UUID(official_topic["id"])
        board_name = snapshot.get("exam_rules", {}).get("board_name") or "Não informada"
    elif request.discipline_id is not None or request.position_id is not None or request.notice_id is not None:
        raise HTTPException(
            status_code=422,
            detail={"code": "OFFICIAL_CONTEXT_REQUIRED", "message": "Conteúdo por disciplina/cargo exige o contexto validado do concurso."},
        )
    try:
        res = await question_generator.generate_calibrated_question(
            topic_title=request.topic_title,
            board_name=board_name,
            difficulty_level=request.difficulty_level,
            question_type=request.question_type,
            user_id=current_user.id,
            exam_id=request.exam_id,
            discipline_id=discipline_id,
            official_topic=official_topic,
        )
    except Exception as error:
        from app.services.question_generator import QuestionGenerationInvalid, QuestionProviderUnavailable
        if isinstance(error, QuestionProviderUnavailable):
            raise HTTPException(status_code=503, detail={"code": "QUESTION_PROVIDER_UNAVAILABLE", "message": "O serviço de geração está temporariamente indisponível."})
        if isinstance(error, QuestionGenerationInvalid):
            raise HTTPException(status_code=422, detail={"code": "QUESTION_VALIDATION_FAILED", "message": "A questão não passou pela validação e não foi disponibilizada."})
        raise
    if snapshot is not None:
        from app.services.evidence_validation import (
            OfficialQuestionValidationStatus,
            validate_official_generated_question,
        )
        review = await validate_official_generated_question(db, snapshot, official_topic, res)
        if review.status != OfficialQuestionValidationStatus.VALIDATED:
            if review.status in (OfficialQuestionValidationStatus.TIMEOUT, OfficialQuestionValidationStatus.PROVIDER_UNAVAILABLE):
                raise HTTPException(status_code=503, detail={
                    "code": "QUESTION_PROVIDER_UNAVAILABLE",
                    "message": "Não foi possível validar esta questão agora. Tente novamente em alguns instantes.",
                })
            if review.status == OfficialQuestionValidationStatus.INTERNAL_ERROR:
                raise HTTPException(status_code=500, detail={
                    "code": "QUESTION_REVIEW_INTERNAL_ERROR",
                    "message": "Não foi possível validar esta questão agora. Tente novamente mais tarde.",
                })
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "QUESTION_VALIDATION_FAILED",
                    "message": "A questão gerada não passou pela validação pedagógica e não foi disponibilizada.",
                },
            )

    board_id = None
    board_clean = board_name.upper().strip()
    if board_clean:
        board_stmt = select(ExamBoard).where(
            ExamBoard.name.ilike(f"%{board_clean}%")
        )
        board_res = await db.execute(board_stmt)
        board_obj = board_res.scalars().first()
        if board_obj:
            board_id = board_obj.id

    question = Question(
        taxonomic_metadata=access.private_origin(current_user.id),
        exam_id=request.exam_id,
        discipline_id=discipline_id,
        topic_id=topic_id,
        ssot_snapshot_id=snapshot_id,
        board_id=board_id,
        question_type=request.question_type,
        difficulty_level=request.difficulty_level,
        statement=res["statement"],
        options_json=res["options"],
        correct_option=res["correct_option"],
        justification=res["justification"],
        distractor_explanations=res["distractor_explanations"],
        source_reference=res["source_reference"],
        cognitive_skill=res["cognitive_skill"],
        is_ai_generated=True,
        official_exam_name=f"Questão Autoral IA ({board_clean})",
        review_status="validated" if snapshot is not None else "approved",
    )
    db.add(question)
    await db.commit()
    await db.refresh(question)

    return QuestionDetailRead(
        id=question.id,
        statement=question.statement,
        options=question.options_json,
        difficulty_level=question.difficulty_level,
        question_type=question.question_type,
        cognitive_skill=question.cognitive_skill,
        is_ai_generated=question.is_ai_generated,
        official_exam_name=question.official_exam_name,
        correct_option=question.correct_option,
        justification=question.justification,
        distractor_explanations=question.distractor_explanations,
        source_reference=question.source_reference,
        created_at=question.created_at,
    )


@router.get("", response_model=List[QuestionRead])
async def list_questions(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    exam_id: Optional[uuid.UUID] = None,
    discipline_id: Optional[uuid.UUID] = None,
    difficulty_level: Optional[int] = None,
    is_ai_generated: Optional[bool] = None,
    skip: int = 0,
    limit: int = 50,
):
    """Lists free material or only questions matching the student's current SSOT snapshot."""
    snapshot_id = None
    if exam_id:
        from app.services.ssot_engine import enforce_module_readiness
        snapshot = await enforce_module_readiness(
            db, exam_id, "questoes_contextuais", user_id=current_user.id,
        )
        snapshot_id = uuid.UUID(snapshot["snapshot_id"])
    elif discipline_id is not None:
        raise HTTPException(
            status_code=422,
            detail={"code": "OFFICIAL_CONTEXT_REQUIRED", "message": "Selecione o concurso e o cargo para listar questões por disciplina."},
        )

    stmt = select(Question).where(access.reusable_question(current_user.id)).order_by(Question.created_at.desc())
    if exam_id:
        stmt = stmt.where(
            Question.exam_id == exam_id,
            Question.ssot_snapshot_id == snapshot_id,
            Question.topic_id.is_not(None),
            Question.review_status == "validated",
        )
    else:
        # Legacy exam-bound questions without provenance are not free questions.
        stmt = stmt.where(
            Question.exam_id.is_(None), Question.ssot_snapshot_id.is_(None),
            Question.discipline_id.is_(None), Question.topic_id.is_(None),
        )
    if discipline_id:
        stmt = stmt.where(Question.discipline_id == discipline_id)
    if difficulty_level:
        stmt = stmt.where(Question.difficulty_level == difficulty_level)
    if is_ai_generated is not None:
        stmt = stmt.where(Question.is_ai_generated == is_ai_generated)

    res = await db.execute(stmt)
    questions = res.scalars().all()
    return [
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
        for q in questions
    ]


@router.get("/search")
async def search_question_bank(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    q: Optional[str] = None,
    exam_id: Optional[uuid.UUID] = None,
    discipline_id: Optional[uuid.UUID] = None,
    difficulty_level: Optional[int] = None,
    question_type: Optional[str] = None,
    status_filter: str = "all",
    sort_by: str = "recommended",
    skip: int = 0,
    limit: int = 20,
):
    """
    Busca multi-filtro no acervo permanente de questões com suporte a status
    (todas, inéditas, erradas) e recomendação inteligente baseada nas lacunas do aluno.
    """
    from sqlalchemy import func

    limit = max(1, min(limit, 50))
    skip = max(0, skip)

    att_rows = (
        await db.execute(
            select(
                QuestionAttempt.question_id,
                QuestionAttempt.is_correct,
                Question.discipline_id,
            )
            .join(Question, Question.id == QuestionAttempt.question_id)
            .where(QuestionAttempt.user_id == current_user.id)
            .order_by(QuestionAttempt.created_at.asc())
        )
    ).all()

    latest_status: dict = {}
    disc_acc: dict = {}
    for qid, is_corr, d_id in att_rows:
        latest_status[qid] = "correct" if is_corr else "wrong"
        if d_id:
            st = disc_acc.setdefault(d_id, [0, 0])
            st[1] += 1
            if is_corr:
                st[0] += 1

    weak_disc_ids = {
        d_id for d_id, (c, t) in disc_acc.items() if t > 0 and (c / t) < 0.70
    }

    base = (
        select(Question, Discipline.name.label("disc_name"), Exam.title.label("exam_title")).where(access.reusable_question(current_user.id))
        .outerjoin(Discipline, Discipline.id == Question.discipline_id)
        .outerjoin(Exam, Exam.id == Question.exam_id)
        .where(Question.is_annulled == False)  # noqa: E712
    )
    base = base.where(await access.practice_scope(db, current_user.id, exam_id))
    if q and q.strip():
        term = f"%{q.strip()}%"
        base = base.where(Question.statement.ilike(term))
    if exam_id:
        base = base.where(Question.exam_id == exam_id)
    if discipline_id:
        base = base.where(Question.discipline_id == discipline_id)
    if difficulty_level:
        base = base.where(Question.difficulty_level == difficulty_level)
    if question_type and question_type != "all":
        base = base.where(Question.question_type == question_type)

    if status_filter == "unanswered" and latest_status:
        base = base.where(Question.id.notin_(list(latest_status.keys())))
    elif status_filter == "wrong":
        wrong_ids = [qid for qid, st in latest_status.items() if st == "wrong"]
        if not wrong_ids:
            return {"total": 0, "skip": skip, "limit": limit, "items": []}
        base = base.where(Question.id.in_(wrong_ids))

    if sort_by == "difficulty_desc":
        base = base.order_by(Question.difficulty_level.desc(), Question.created_at.desc())
    else:
        base = base.order_by(Question.created_at.desc())

    count_stmt = select(func.count()).select_from(base.subquery())
    total = int((await db.execute(count_stmt)).scalar() or 0)

    rows = (await db.execute(base.offset(skip).limit(limit))).all()
    items = []
    for qu, disc_name, exam_title in rows:
        st_label = latest_status.get(qu.id, "unanswered")
        is_recommended = (st_label != "correct") and (qu.discipline_id in weak_disc_ids or not weak_disc_ids)
        items.append(
            {
                "id": str(qu.id),
                "statement": qu.statement,
                "options": qu.options_json,
                "difficulty_level": qu.difficulty_level,
                "question_type": qu.question_type.value if hasattr(qu.question_type, "value") else str(qu.question_type),
                "cognitive_skill": qu.cognitive_skill,
                "is_ai_generated": qu.is_ai_generated,
                "official_exam_name": qu.official_exam_name,
                "discipline_name": disc_name or "Conhecimentos Gerais",
                "exam_title": exam_title,
                "attempt_status": st_label,
                "recommended_for_you": is_recommended,
            }
        )

    if sort_by == "recommended":
        items.sort(key=lambda x: (0 if x["recommended_for_you"] else 1, 0 if x["attempt_status"] == "wrong" else 1))

    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "items": items,
    }


@router.get("/{question_id}", response_model=QuestionRead)
async def get_question(
    question_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Retorna uma questão específica (sem expor o gabarito)."""
    res = await db.execute(select(Question).where(access.reusable_question(current_user.id)).where(Question.id == question_id))
    q = res.scalar_one_or_none()
    if not q:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Questão não encontrada.")
    await _assert_question_current_context(db, current_user, q)

    return QuestionRead(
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


@router.post("/{question_id}/attempt", response_model=QuestionAttemptResult)
async def submit_question_attempt(
    question_id: uuid.UUID,
    attempt_in: QuestionAttemptSubmit,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Submete a resposta do estudante para a questão, registra a tentativa,
    avalia acerto/erro e retorna a justificativa e explicação detalhada de cada distrator.
    """
    res = await db.execute(select(Question).where(access.reusable_question(current_user.id)).where(Question.id == question_id))
    question = res.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Questão não encontrada.")
    await _assert_question_current_context(db, current_user, question)

    selected_clean = attempt_in.selected_option.upper().strip()
    is_correct = selected_clean == question.correct_option.upper().strip()

    attempt = QuestionAttempt(
        user_id=current_user.id,
        question_id=question.id,
        selected_option=selected_clean,
        is_correct=is_correct,
        time_spent_seconds=attempt_in.time_spent_seconds,
    )
    db.add(attempt)
    await db.commit()

    return QuestionAttemptResult(
        is_correct=is_correct,
        selected_option=selected_clean,
        correct_option=question.correct_option,
        justification=question.justification,
        distractor_explanations=question.distractor_explanations,
        source_reference=question.source_reference,
        time_spent_seconds=attempt_in.time_spent_seconds,
    )
