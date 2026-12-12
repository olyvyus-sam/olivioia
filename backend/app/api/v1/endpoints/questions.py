import uuid
import re
import unicodedata
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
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
    """Deterministic positive gate: the assessed question, key and rationale must anchor to authorized evidence."""
    title = str(topic.get("title") or "")
    evidence = str(topic.get("evidence_excerpt") or "")
    if not title or not evidence or _normalize_scope_text(title) not in _normalize_scope_text(evidence):
        return False
    options = generated.get("options")
    if not isinstance(options, list) or not options:
        return False
    letters = {
        (str(option.get("letter") or chr(65 + index)).upper() if isinstance(option, dict) else chr(65 + index))
        for index, option in enumerate(options)
    }
    correct = str(generated.get("correct_option") or "").upper()
    if not correct or correct not in letters:
        return False
    correct_text = next((
        str(option.get("text", "")) if isinstance(option, dict) else str(option)
        for index, option in enumerate(options)
        if (str(option.get("letter") or chr(65 + index)).upper() if isinstance(option, dict) else chr(65 + index)) == correct
    ), "")
    statement = str(generated.get("statement") or "")
    justification = str(generated.get("justification") or "")
    reference = str(generated.get("source_reference") or "")
    distractors = generated.get("distractor_explanations")
    if not statement or not justification or not reference or not isinstance(distractors, dict):
        return False
    incorrect_letters = letters - {correct}
    if set(str(key).upper() for key in distractors) - letters:
        return False
    if any(not str(distractors.get(letter) or "").strip() for letter in incorrect_letters):
        return False
    # Exact short topics (for example, SUS) are required; longer titles may be paraphrased
    # only when at least two content-bearing title terms remain in the generated material.
    title_terms = [term for term in _normalize_scope_text(title).split() if len(term) > 2]
    output = _normalize_scope_text(" ".join((statement, correct_text, justification)))
    if len(title_terms) < 2:
        if f" {_normalize_scope_text(title)} " not in f" {output} ":
            return False
    elif sum(term in output.split() for term in title_terms) < min(2, len(title_terms)):
        return False
    # The key must be justified by the same option, avoiding an internally contradictory answer.
    correct_terms = [term for term in _normalize_scope_text(correct_text).split() if len(term) > 2]
    if not correct_terms:
        correct_terms = [term for term in _normalize_scope_text(correct_text).split() if len(term) >= 2]
    rationale_terms = set(_normalize_scope_text(justification).split())
    if not correct_terms or not all(term in rationale_terms for term in correct_terms):
        return False
    evidence_terms = set(_normalize_scope_text(evidence).split())
    if any(term not in evidence_terms for term in correct_terms):
        return False
    # Cite the official program/document or an exact reference included in its evidence.
    reference_norm = _normalize_scope_text(reference)
    evidence_norm = _normalize_scope_text(evidence)
    if not any(word in reference_norm for word in ("programa", "edital", "documento", "pagina", "secao")) and reference_norm not in evidence_norm:
        return False
    if re.search(r"\b(art|artigo|lei|decreto|resolucao|sumula)\b", reference_norm) and not any(
        token in evidence_norm for token in reference_norm.split() if token.isdigit() or token in {"art", "artigo", "lei", "decreto", "resolucao", "sumula"}
    ):
        return False
    referenced_pages = re.findall(r"\bp[aá]gina\s+(\d+)\b", reference, re.I)
    evidence_page = topic.get("evidence_page")
    if referenced_pages and evidence_page is not None and any(int(page) != int(evidence_page) for page in referenced_pages):
        return False
    return True


async def _generated_question_has_foreign_position_topic(
    db: AsyncSession, snapshot: dict, generated: dict,
) -> bool:
    """Reject generated text that exposes a validated topic exclusive to a sibling position."""
    exam_id = snapshot.get("exam_id")
    notice_id = snapshot.get("notice_id")
    position_id = snapshot.get("position_id")
    if not exam_id or not notice_id or not position_id:
        return True

    own_topics = {
        _normalize_scope_text(topic.get("title", ""))
        for discipline in (snapshot.get("official_facts") or {}).get("validated_disciplines", [])
        for topic in discipline.get("topics", [])
        if topic.get("title")
    }
    rows = (await db.execute(text("""
        SELECT DISTINCT ON (position_id) position_id, official_facts_json
        FROM exam_ssot_snapshots
        WHERE exam_id = CAST(:exam_id AS UUID)
          AND notice_id = CAST(:notice_id AS UUID)
          AND position_id IS NOT NULL
          AND has_validated_syllabus IS TRUE
        ORDER BY position_id, ssot_version DESC, created_at DESC
    """), {"exam_id": exam_id, "notice_id": notice_id})).mappings().all()
    foreign_topics = set()
    for row in rows:
        if str(row["position_id"]) == str(position_id):
            continue
        for discipline in (row["official_facts_json"] or {}).get("validated_disciplines", []):
            for topic in discipline.get("topics", []):
                normalized = _normalize_scope_text(topic.get("title", ""))
                if normalized and normalized not in own_topics:
                    foreign_topics.add(normalized)

    output = " ".join(str(generated.get(key, "")) for key in (
        "statement", "options", "justification", "distractor_explanations", "source_reference",
    ))
    normalized_output = f" {_normalize_scope_text(output)} "
    for topic in foreign_topics:
        topic_tokens = [token for token in topic.split() if len(token) > 2]
        output_tokens = set(normalized_output.split())
        exact_match = f" {topic} " in normalized_output
        lexical_paraphrase = len(topic_tokens) > 1 and sum(token in output_tokens for token in topic_tokens) >= 2
        if not exact_match and not lexical_paraphrase:
            continue
        # A clearly marked comparison may mention a sibling topic without teaching it as the answer.
        start = normalized_output.find(f" {topic} ") if exact_match else 0
        context = normalized_output[max(0, start - 70): start + len(topic) + 70]
        if any(marker in context for marker in (
            "comparar", "compare", "comparacao", "diferenca entre", "em contraste", "ao contrario de",
        )):
            continue
        return True
    return False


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
        enrollment = (await db.scalars(select(UserExam).where(
            UserExam.user_id == current_user.id, UserExam.exam_id == ex.id,
        ))).one_or_none()
        if enrollment and enrollment.position_id:
            from app.services.ssot_engine import get_latest_ssot_snapshot
            snapshot = await get_latest_ssot_snapshot(
                db, ex.id, position_id=enrollment.position_id, auto_compute=True,
            )
            for disc in snapshot["official_facts"]["validated_disciplines"]:
                disc_docs = [d for d in docs if str(d.id) == disc["evidence_document_id"]]
                d_chunks = sum(d.total_chunks or 0 for d in disc_docs)
                disciplines_summary.append(
                    DisciplineSummary(
                        id=uuid.UUID(disc["id"]),
                        name=disc["name"],
                        weight=float(disc["weight"] or 1.0),
                        topics_count=len(disc["topics"]),
                        topics=[topic["title"] for topic in disc["topics"][:10]],
                        documents_count=len(disc_docs),
                        chunks_count=d_chunks,
                    )
                )

        result.append(
            ExamIngestedSummary(
                id=ex.id,
                title=ex.title,
                organization=ex.organization,
                year=ex.year,
                state=ex.state,
                board_name=ex.board.name if ex.board else "LEGALLE",
                total_documents=total_docs,
                total_chunks=total_chunks,
                disciplines=disciplines_summary,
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
        if isinstance(error, QuestionProviderUnavailable):
            raise HTTPException(status_code=503, detail={"code": "QUESTION_PROVIDER_UNAVAILABLE", "message": "O serviço de geração está temporariamente indisponível."})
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
        foreign_scope = await _generated_question_has_foreign_position_topic(db, snapshot, res)
        from app.services.evidence_validation import generated_question_has_required_fields, review_generated_question_semantics
        semantic_match = (
            generated_question_has_required_fields(res, official_topic)
            and await review_generated_question_semantics(official_topic, res)
        ) if not foreign_scope else False
        if foreign_scope or not semantic_match:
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

    stmt = select(Question).order_by(Question.created_at.desc())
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
        select(Question, Discipline.name.label("disc_name"), Exam.title.label("exam_title"))
        .outerjoin(Discipline, Discipline.id == Question.discipline_id)
        .outerjoin(Exam, Exam.id == Question.exam_id)
        .where(Question.is_annulled == False)  # noqa: E712
    )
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
    res = await db.execute(select(Question).where(Question.id == question_id))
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
    res = await db.execute(select(Question).where(Question.id == question_id))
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
