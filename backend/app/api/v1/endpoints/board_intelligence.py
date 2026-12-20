import logging
import uuid
from typing import Annotated, Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, delete, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.banca_dna import BancaDNAProfile
from app.models.board_intelligence import (
    BoardIntelligenceProfile,
    ExamPaper,
    ExamPaperStatusEnum,
    StudentBoardStrategy,
)
from app.models.exam import Discipline, ExamBoard, Topic
from app.models.question import QUESTION_REVIEW_INDEPENDENTLY_VALIDATED, Question, QuestionTypeEnum
from app.models.user import User, UserRoleEnum
from app.services.board_classifier_gemini import board_classifier
from app.services.board_statistical_engine import board_statistical_engine
from app.services.exam_paper_extractor import exam_paper_extractor
from app.services.student_strategy_engine import student_strategy_engine

logger = logging.getLogger("board_intelligence_api")


def _normalize_options(raw_options):
    """Normalize options to always use {key, text} format, handling both 'key' and 'letter' fields."""
    if not raw_options or not isinstance(raw_options, list):
        return []
    result = []
    for opt in raw_options:
        if isinstance(opt, dict):
            result.append({
                "key": opt.get("key") or opt.get("letter") or "",
                "text": opt.get("text") or "",
                "distractor_mechanism": opt.get("distractor_mechanism"),
            })
        else:
            result.append(opt)
    return result


async def _get_board_available_disciplines(db: AsyncSession, board_id: uuid.UUID) -> List[str]:
    """Combina disciplinas reais vinculadas via Discipline.id e taxonomic_metadata['disciplina']."""
    rel_stmt = (
        select(func.distinct(Discipline.name))
        .join(Question, Question.discipline_id == Discipline.id)
        .where(Question.board_id == board_id, Question.is_annulled == False)
    )
    meta_stmt = (
        select(func.distinct(Question.taxonomic_metadata["disciplina"].astext))
        .where(Question.board_id == board_id, Question.is_annulled == False)
    )
    rel_discs = [d.strip() for (d,) in (await db.execute(rel_stmt)).all() if d and d.strip()]
    meta_discs = [d.strip() for (d,) in (await db.execute(meta_stmt)).all() if d and d.strip()]

    seen = set()
    merged: List[str] = []
    for d in rel_discs + meta_discs:
        key = d.lower()
        if key not in seen:
            seen.add(key)
            merged.append(d)
    merged.sort()
    return merged


router = APIRouter()


# Schemas Pydantic
class IngestExamPaperRequest(BaseModel):
    board_id: uuid.UUID
    title: str = Field(..., min_length=3, max_length=255)
    institution: str = Field(..., min_length=2, max_length=200)
    role: str = Field(..., min_length=2, max_length=200)
    year: int = Field(..., ge=2000, le=2030)
    education_level: str = "Superior"
    area: str = "Geral"
    paper_text: str = Field(..., min_length=50)
    answer_key_text: Optional[str] = None


class BoardSummaryResponse(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str]
    sample_exams_count: int
    sample_questions_count: int
    sample_years_range: str
    robustness_level: str
    predominant_style: str
    available_disciplines: List[str]


# -----------------------------------------------------------------------------
# ROTAS PÚBLICAS E DO ESTUDANTE
# -----------------------------------------------------------------------------

@router.get("", response_model=List[BoardSummaryResponse], summary="Listar Bancas com Perfis Empíricos")
async def list_exam_boards(
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Retorna todas as bancas cadastradas com contagens vivas e disciplinas reais."""
    boards = (await db.execute(select(ExamBoard).order_by(ExamBoard.name))).scalars().all()

    result = []
    for b in boards:
        live_q_count = (
            await db.execute(
                select(func.count(Question.id)).where(
                    Question.board_id == b.id,
                    Question.is_annulled == False,
                )
            )
        ).scalar_one()

        papers_count = (
            await db.execute(select(func.count(ExamPaper.id)).where(ExamPaper.board_id == b.id))
        ).scalar_one()

        prof = (
            await db.execute(
                select(BoardIntelligenceProfile).where(
                    BoardIntelligenceProfile.board_id == b.id,
                    BoardIntelligenceProfile.discipline_name == None,
                )
            )
        ).scalar_one_or_none()

        discs = await _get_board_available_disciplines(db, b.id)

        if live_q_count >= 100:
            robustness = "alta"
        elif live_q_count >= 30:
            robustness = "moderada"
        else:
            robustness = "limitada"

        predominant = "Equilibrado"
        if prof and prof.cognitive_distribution:
            estilos = prof.cognitive_distribution.get("estilos", {})
            if estilos:
                predominant = list(estilos.keys())[0]

        result.append(
            BoardSummaryResponse(
                id=b.id,
                name=b.name,
                description=b.description,
                sample_exams_count=max(papers_count, prof.sample_exams_count if prof else 0),
                sample_questions_count=live_q_count,
                sample_years_range=prof.sample_years_range if (prof and prof.sample_years_range) else "Recente",
                robustness_level=robustness,
                predominant_style=predominant,
                available_disciplines=discs,
            )
        )

    # Ordena priorizando bancas com maior amostra real de questões
    result.sort(key=lambda item: (-item.sample_questions_count, item.name))
    return result


@router.get("/{board_id}/perfil", summary="Consultar Perfil Empírico Detalhado da Banca")
async def get_board_profile(
    board_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    discipline_name: Optional[str] = Query(None, description="Filtrar perfil por disciplina específica"),
    refresh: bool = Query(False, description="Forçar recálculo determinístico imediato"),
):
    """Retorna as matrizes estatísticas reais da banca, recalculando automaticamente se defasado."""
    board = (await db.execute(select(ExamBoard).where(ExamBoard.id == board_id))).scalar_one_or_none()
    if not board:
        raise HTTPException(status_code=404, detail="Banca examinadora não encontrada.")

    clean_disc = (discipline_name or "").strip() or None

    prof_stmt = select(BoardIntelligenceProfile).where(
        BoardIntelligenceProfile.board_id == board_id,
        BoardIntelligenceProfile.discipline_name == clean_disc,
    )
    profile = (await db.execute(prof_stmt)).scalar_one_or_none()

    # Verifica contagem viva para evitar servir perfil em cache defasado (ex.: 0 questões quando há 669)
    should_recompute = refresh or (profile is None)
    if not should_recompute and profile is not None:
        if clean_disc is None:
            live_count = (
                await db.execute(
                    select(func.count(Question.id)).where(
                        Question.board_id == board_id,
                        Question.is_annulled == False,
                    )
                )
            ).scalar_one()
            if profile.sample_questions_count != live_count:
                should_recompute = True
        # Também recalcula se o perfil antigo ainda não possui o novo campo de diretrizes/modalidades
        cog = profile.cognitive_distribution or {}
        if profile.sample_questions_count > 0 and "dificuldade" not in cog:
            should_recompute = True

    if should_recompute:
        profile = await board_statistical_engine.compute_board_profile(
            session=db, board_id=board_id, discipline_name=clean_disc
        )

    available_disciplines = await _get_board_available_disciplines(db, board_id)

    # Anexa metadados reais do BancaDNAProfile se houver registro para a banca
    dna = (
        await db.execute(
            select(BancaDNAProfile)
            .where(BancaDNAProfile.board_id == board_id)
            .order_by(BancaDNAProfile.sample_questions_count.desc())
        )
    ).scalars().first()

    banca_dna_payload = None
    if dna:
        banca_dna_payload = {
            "evidence_gate_status": dna.evidence_gate_status,
            "sample_questions_count": dna.sample_questions_count,
            "sample_exams_count": dna.sample_exams_count,
            "structural_dna": dna.structural_dna or {},
            "linguistic_dna": dna.linguistic_dna or {},
            "cognitive_dna": dna.cognitive_dna or {},
            "distractor_mechanisms_frequency": dna.distractor_mechanisms_frequency or {},
        }

    return {
        "board_id": board_id,
        "board_name": board.name,
        "discipline_name": clean_disc or "Todas as Disciplinas",
        "available_disciplines": available_disciplines,
        "sample_exams_count": profile.sample_exams_count,
        "sample_questions_count": profile.sample_questions_count,
        "sample_years_range": profile.sample_years_range,
        "robustness_level": profile.robustness_level,
        "style_summary": profile.style_summary,
        "topic_frequencies": profile.topic_frequencies,
        "cognitive_distribution": profile.cognitive_distribution,
        "distractor_analysis": profile.distractor_analysis,
        "temporal_trends": profile.temporal_trends,
        "quick_directives": (profile.distractor_analysis or {}).get("diretrizes_rapidas", []),
        "banca_dna": banca_dna_payload,
        "calculated_at": profile.calculated_at,
    }


@router.get("/{board_id}/estrategia", summary="Estratégia Personalizada do Estudante")
async def get_student_board_strategy(
    board_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    exam_id: Optional[uuid.UUID] = Query(None, description="Concurso/Edital específico"),
):
    """Gera o cruzamento adaptativo: histórico real da banca + acertos/erros do estudante."""
    strategy = await student_strategy_engine.generate_student_strategy(
        session=db,
        user_id=current_user.id,
        board_id=board_id,
        exam_id=exam_id,
    )

    return {
        "user_id": current_user.id,
        "board_id": board_id,
        "exam_id": exam_id,
        "priority_matrix": strategy.priority_matrix,
        "student_weaknesses": strategy.student_weaknesses,
        "recommended_actions": strategy.recommended_actions,
        "calculated_at": strategy.calculated_at,
    }


@router.get("/{board_id}/questoes-oficiais", summary="Acessar Questões da Banca (Oficiais e Calibradas)")
async def get_official_questions(
    board_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    discipline: Optional[str] = Query(None),
    topic: Optional[str] = Query(None),
    origin: Optional[str] = Query(None, description="all | official | ai"),
    difficulty: Optional[int] = Query(None, ge=1, le=5),
    q: Optional[str] = Query(None, description="Busca por palavra-chave no enunciado"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """Retorna questões reais da banca com filtros relacionais em Discipline, Topic e metadados."""
    stmt = (
        select(Question, Discipline.name, Topic.title)
        .outerjoin(Discipline, Question.discipline_id == Discipline.id)
        .outerjoin(Topic, Question.topic_id == Topic.id)
        .where(
            Question.board_id == board_id,
            Question.is_annulled == False,
            or_(
                and_(Question.exam_id.is_not(None), Question.review_status == QUESTION_REVIEW_INDEPENDENTLY_VALIDATED),
                and_(
                    Question.exam_id.is_(None), Question.ssot_snapshot_id.is_(None),
                    Question.discipline_id.is_(None), Question.topic_id.is_(None),
                    Question.review_status == "approved",
                ),
            ),
        )
    )

    if discipline and discipline.strip():
        d_like = f"%{discipline.strip()}%"
        stmt = stmt.where(
            or_(
                Discipline.name.ilike(d_like),
                Question.taxonomic_metadata["disciplina"].astext.ilike(d_like),
            )
        )

    if topic and topic.strip():
        t_like = f"%{topic.strip()}%"
        stmt = stmt.where(
            or_(
                Topic.title.ilike(t_like),
                Question.taxonomic_metadata["assunto"].astext.ilike(t_like),
                Question.cognitive_skill.ilike(t_like),
                Question.statement.ilike(t_like),
            )
        )

    if origin == "official":
        stmt = stmt.where(Question.is_ai_generated == False)
    elif origin == "ai":
        stmt = stmt.where(Question.is_ai_generated == True)

    if difficulty is not None:
        stmt = stmt.where(Question.difficulty_level == difficulty)

    if q and q.strip():
        q_like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Question.statement.ilike(q_like),
                Question.justification.ilike(q_like),
            )
        )

    stmt = stmt.order_by(Question.is_ai_generated.asc(), desc(Question.created_at)).offset(offset).limit(limit)
    rows = (await db.execute(stmt)).all()

    return [
        {
            "id": str(item.id),
            "statement": item.statement,
            "options": _normalize_options(item.options_json),
            "correct_option": item.correct_option,
            "justification": item.justification,
            "distractor_explanations": item.distractor_explanations,
            "official_exam_name": item.official_exam_name,
            "source_reference": item.source_reference,
            "cognitive_skill": item.cognitive_skill,
            "difficulty_level": item.difficulty_level,
            "question_type": item.question_type.value if hasattr(item.question_type, "value") else str(item.question_type),
            "discipline_name": (item.taxonomic_metadata or {}).get("disciplina") or rel_disc or "Geral",
            "topic_title": (item.taxonomic_metadata or {}).get("assunto") or rel_topic or item.cognitive_skill or "",
            "is_ai_generated": item.is_ai_generated,
            "taxonomic_metadata": item.taxonomic_metadata,
        }
        for item, rel_disc, rel_topic in rows
    ]


# -----------------------------------------------------------------------------


class GenerateBoardQuestionsRequest(BaseModel):
    discipline_name: Optional[str] = None
    topic_title: Optional[str] = None
    difficulty_level: int = Field(default=3, ge=1, le=5)
    quantity: int = Field(default=3, ge=1, le=10)


@router.post("/{board_id}/generate-questions", summary="Gerar Novas Questões no Padrão da Banca para o Cargo Ativo")
async def generate_calibrated_board_questions(
    board_id: uuid.UUID,
    payload: GenerateBoardQuestionsRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """
    Gera novas questões rigorosamente no perfil da banca organizadora e na disciplina/assunto
    selecionado pelo estudante.
    """
    from app.models.catalog import UserExam
    from app.models.exam import ExamNotice
    from app.services.banca_dna_engine import banca_dna_engine
    from app.services.entitlement_service import entitlement_service

    board = (await db.execute(select(ExamBoard).where(ExamBoard.id == board_id))).scalar_one_or_none()
    if not board:
        raise HTTPException(status_code=404, detail="Banca examinadora não encontrada.")
    board_name = board.name

    ue_stmt = (
        select(UserExam)
        .where(UserExam.user_id == current_user.id, UserExam.is_primary == True)
        .options(selectinload(UserExam.exam), selectinload(UserExam.position))
    )
    active_ue = (await db.execute(ue_stmt)).scalars().first()

    exam_id = active_ue.exam_id if active_ue else None
    position_id = active_ue.position_id if active_ue else None
    position_title = active_ue.position.title if (active_ue and active_ue.position) else "Cargos do Edital"
    exam_title = active_ue.exam.title if (active_ue and active_ue.exam) else "Concurso Público"

    if exam_id is not None or position_id is not None:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "QUESTION_PENDING_INDEPENDENT_REVIEW",
                "message": "Este gerador de banca ainda não possui fundamentação independente para questões oficiais. Use a geração contextual validada do concurso.",
            },
        )
    await entitlement_service.enforce_quota(
        db, current_user, "banca_dna_generations_per_month", increment=payload.quantity
    )

    allowed_disciplines = []
    ssot_snapshot_id = None
    discipline_id = None
    topic_id = None
    if active_ue and active_ue.exam:
        if not position_id:
            raise HTTPException(status_code=422, detail={"code": "POSITION_SELECTION_REQUIRED", "message": "Selecione um cargo antes de gerar questões oficiais."})
        from app.services.ssot_engine import enforce_module_readiness
        scoped_ssot = await enforce_module_readiness(
            db, exam_id, "questoes_contextuais", position_id=position_id, user_id=current_user.id
        )
        ssot_snapshot_id = uuid.UUID(scoped_ssot["snapshot_id"])
        validated_disciplines = scoped_ssot.get("official_facts", {}).get("validated_disciplines", [])
        allowed_disciplines = [row["name"] for row in validated_disciplines]

    # Respeita a disciplina explicitamente escolhida pelo usuário; se omitida, usa a primeira do cargo ativo
    effective_discipline = (payload.discipline_name or "").strip()
    if not effective_discipline:
        effective_discipline = allowed_disciplines[0] if allowed_disciplines else "Conhecimentos Específicos"

    effective_topic = (payload.topic_title or "").strip() or f"Conteúdo Programático Oficial: {effective_discipline}"
    if exam_id:
        matching_disciplines = [d for d in validated_disciplines if d["name"].casefold() == effective_discipline.casefold()]
        matching_topics = [
            (d, topic) for d in matching_disciplines for topic in d.get("topics", [])
            if topic.get("validation_status") == "VALIDATED" and topic.get("title", "").casefold() == effective_topic.casefold()
        ]
        if len(matching_topics) != 1:
            raise HTTPException(status_code=422, detail={"code": "SYLLABUS_PENDING_VALIDATION", "message": "Selecione uma disciplina e um tópico comprovados no cargo e edital atuais."})
        selected_discipline, selected_topic = matching_topics[0]
        discipline_id = uuid.UUID(selected_discipline["id"])
        topic_id = uuid.UUID(selected_topic["id"])

    generated_list = []
    for _ in range(payload.quantity):
        gen_q = await banca_dna_engine.generate_and_validate_question(
            session=db,
            board_id=board_id,
            discipline=effective_discipline,
            topic=effective_topic,
            difficulty_level=payload.difficulty_level,
            role_context=f"{exam_title} — {position_title}",
            exam_id=exam_id,
            position_id=position_id,
        )

        new_q = Question(
            exam_id=exam_id,
            discipline_id=discipline_id,
            topic_id=topic_id,
            ssot_snapshot_id=ssot_snapshot_id,
            board_id=board_id,
            question_type=QuestionTypeEnum.MULTIPLA_ESCOLHA_4 if len(gen_q.options) == 4 else QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
            difficulty_level=gen_q.difficulty_level,
            statement=gen_q.statement,
            options_json=gen_q.options,
            correct_option=gen_q.correct_option,
            justification=gen_q.explanation,
            distractor_explanations={"analise_distratores": " • ".join([f"({m})" for m in gen_q.distractor_mechanisms_used])},
            source_reference=f"Edital {exam_title} — Cargo: {position_title}",
            cognitive_skill=f"Padrão Psicométrico {board_name} (Fidelidade: {gen_q.fidelity_score}%)",
            is_ai_generated=True,
            official_exam_name=f"Inédita ({board_name})",
            review_status="approved",
            taxonomic_metadata={
                "disciplina": effective_discipline,
                "assunto": effective_topic,
                "fidelity_score": gen_q.fidelity_score,
                "banca": board_name,
                "cargo": position_title,
                "generated_by_user_id": str(current_user.id),
            },
        )
        db.add(new_q)
        await db.flush()

        generated_list.append({
            "id": str(new_q.id),
            "statement": new_q.statement,
            "options": _normalize_options(new_q.options_json),
            "correct_option": new_q.correct_option,
            "justification": new_q.justification,
            "distractor_explanations": new_q.distractor_explanations,
            "official_exam_name": new_q.official_exam_name,
            "source_reference": new_q.source_reference,
            "cognitive_skill": new_q.cognitive_skill,
            "difficulty_level": new_q.difficulty_level,
            "question_type": new_q.question_type.value,
            "discipline_name": effective_discipline,
            "topic_title": effective_topic,
            "is_ai_generated": new_q.is_ai_generated,
            "taxonomic_metadata": new_q.taxonomic_metadata,
        })

    await db.commit()
    logger.info(f"Geradas {len(generated_list)} novas questões no padrão {board_name} ({effective_discipline})")
    return generated_list


# ROTAS ADMINISTRATIVAS (Supervisão, Ingestão & Auditoria)
# -----------------------------------------------------------------------------

@router.post("/admin/ingest", summary="Importação e Ingestão Administrativa de Provas Reais")
async def admin_ingest_exam_paper(
    payload: IngestExamPaperRequest,
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    file_bytes = payload.paper_text.encode("utf-8")
    doc_hash = exam_paper_extractor.calculate_file_hash(file_bytes)

    paper_stmt = select(ExamPaper).where(ExamPaper.file_hash_sha256 == doc_hash)
    existing_paper = (await db.execute(paper_stmt)).scalar_one_or_none()
    if existing_paper:
        return {
            "status": "duplicate_reused",
            "message": "Caderno de prova já cadastrado no acervo.",
            "paper_id": existing_paper.id,
            "total_questions": existing_paper.total_questions,
        }

    board = (await db.execute(select(ExamBoard).where(ExamBoard.id == payload.board_id))).scalar_one_or_none()
    if not board:
        raise HTTPException(status_code=404, detail="Banca não encontrada.")

    answer_key_dict = {}
    if payload.answer_key_text:
        answer_key_dict = exam_paper_extractor.parse_answer_key_text(payload.answer_key_text)

    extracted_questions = exam_paper_extractor.parse_questions_from_text(
        payload.paper_text, answer_key=answer_key_dict
    )

    if not extracted_questions:
        raise HTTPException(
            status_code=400,
            detail="Não foi possível identificar questões estruturadas no texto fornecido. Verifique o formato.",
        )

    paper = ExamPaper(
        board_id=payload.board_id,
        title=payload.title,
        institution=payload.institution,
        role=payload.role,
        year=payload.year,
        education_level=payload.education_level,
        area=payload.area,
        file_path="in-memory-ingest",
        file_hash_sha256=doc_hash,
        total_questions=len(extracted_questions),
        status=ExamPaperStatusEnum.EXTRACTED.value,
        metadata_json={
            "ingested_by": str(current_user.id),
            "answer_key_detected_items": len(answer_key_dict),
        },
    )
    db.add(paper)
    await db.commit()
    await db.refresh(paper)

    new_questions_count = 0
    duplicate_questions_count = 0

    for ext_q in extracted_questions:
        content_hash = ext_q.content_hash
        q_dup_stmt = select(Question).where(Question.content_hash == content_hash)
        existing_q = (await db.execute(q_dup_stmt)).scalar_one_or_none()

        if existing_q:
            duplicate_questions_count += 1
            continue

        classification = await board_classifier.classify_question(
            statement=ext_q.statement,
            options=ext_q.options,
            correct_option=ext_q.correct_option,
            banca_name=board.name,
            official_exam_name=f"{payload.institution} - {payload.role} ({payload.year})",
        )
        classification["ano"] = payload.year
        classification["orgao"] = payload.institution
        classification["cargo"] = payload.role

        q_type_enum = (
            QuestionTypeEnum.CERTO_ERRADO
            if ext_q.question_type == "certo_errado"
            else QuestionTypeEnum.MULTIPLA_ESCOLHA_5
        )

        question_obj = Question(
            board_id=payload.board_id,
            paper_id=paper.id,
            question_number_in_paper=ext_q.number,
            question_type=q_type_enum,
            difficulty_level=classification.get("complexidade_estimada", 3),
            statement=ext_q.statement,
            options_json=ext_q.options,
            correct_option=ext_q.correct_option,
            justification=f"Conceito Chave: {classification.get('conceito_chave', 'Padrão da banca')}.",
            distractor_explanations={
                "caracteristica": classification.get("caracteristica_distratores", "")
            },
            source_reference=f"Prova Oficial {board.name} - {payload.institution} ({payload.year}), Questão {ext_q.number}",
            cognitive_skill=classification.get("tipo_raciocinio", "Interpretação"),
            is_ai_generated=False,
            official_exam_name=f"{payload.institution} - {payload.role} ({payload.year})",
            is_annulled=ext_q.is_annulled,
            answer_changed=ext_q.answer_changed,
            content_hash=content_hash,
            taxonomic_metadata=classification,
            review_status="needs_review" if classification.get("needs_review") else "approved",
        )
        db.add(question_obj)
        new_questions_count += 1

    paper.total_classified = new_questions_count
    paper.status = ExamPaperStatusEnum.PROCESSED.value
    await db.commit()

    updated_profile = await board_statistical_engine.compute_board_profile(
        session=db, board_id=payload.board_id
    )

    return {
        "status": "success",
        "paper_id": paper.id,
        "total_extracted": len(extracted_questions),
        "new_questions_ingested": new_questions_count,
        "duplicate_questions_skipped": duplicate_questions_count,
        "robustness_level": updated_profile.robustness_level,
        "sample_questions_count": updated_profile.sample_questions_count,
    }


@router.get("/admin/stats", summary="Métricas de Supervisão do Motor de Bancas")
async def get_admin_intelligence_stats(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    total_papers = (await db.execute(select(func.count(ExamPaper.id)))).scalar_one()
    total_questions = (await db.execute(select(func.count(Question.id)))).scalar_one()
    official_questions = (
        await db.execute(select(func.count(Question.id)).where(Question.is_ai_generated == False))
    ).scalar_one()
    pending_review = (
        await db.execute(select(func.count(Question.id)).where(Question.review_status == "needs_review"))
    ).scalar_one()

    estimated_tokens = official_questions * 450
    estimated_cost_usd = round((estimated_tokens / 1_000_000) * 0.15, 4)

    return {
        "total_exam_papers": total_papers,
        "total_questions_in_platform": total_questions,
        "official_questions_acervo": official_questions,
        "questions_pending_review": pending_review,
        "estimated_gemini_tokens_used": estimated_tokens,
        "estimated_cost_usd": f"${estimated_cost_usd}",
    }


@router.get("/admin/papers", summary="Listar Provas Ingeridas")
async def list_admin_papers(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
    status: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
):
    query = select(ExamPaper).order_by(ExamPaper.created_at.desc())
    if status:
        query = query.where(ExamPaper.status == status)
    query = query.limit(limit).offset(offset)
    result = await db.execute(query)
    papers = result.scalars().all()
    return [
        {
            "id": str(p.id),
            "board_id": str(p.board_id),
            "institution": p.institution,
            "role": p.role,
            "year": p.year,
            "status": p.status,
            "total_questions": p.total_questions,
            "total_classified": p.total_classified,
            "file_hash": (p.file_hash_sha256[:12] + "...") if p.file_hash_sha256 else None,
            "created_at": p.created_at.isoformat() if p.created_at else None,
        }
        for p in papers
    ]


@router.get("/admin/pending-review", summary="Questoes Pendentes de Revisao")
async def list_pending_review(
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = 30,
    offset: int = 0,
):
    query = (
        select(Question, ExamBoard)
        .join(ExamBoard, Question.board_id == ExamBoard.id)
        .where(Question.review_status == "needs_review")
        .order_by(Question.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    result = await db.execute(query)
    rows = result.all()
    count_result = await db.execute(
        select(func.count(Question.id)).where(Question.review_status == "needs_review")
    )
    total = count_result.scalar_one()
    return {
        "total": total,
        "items": [
            {
                "id": str(q.id),
                "board_name": b.name,
                "statement": q.statement[:200] + "..." if len(q.statement) > 200 else q.statement,
                "correct_option": q.correct_option,
                "source_reference": q.source_reference,
                "taxonomic_metadata": q.taxonomic_metadata,
                "review_status": q.review_status,
                "is_annulled": q.is_annulled,
            }
            for q, b in rows
        ],
    }


class ReviewDecision(BaseModel):
    action: str
    corrected_metadata: Optional[dict] = None
    rejection_reason: Optional[str] = None


@router.patch("/admin/questions/{question_id}/review", summary="Revisar Classificacao de Questao")
async def review_question_classification(
    question_id: uuid.UUID,
    decision: ReviewDecision,
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(Question).where(Question.id == question_id))
    question = result.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=404, detail="Questao nao encontrada.")
    if decision.action == "approve":
        question.review_status = "approved"
    elif decision.action == "reject":
        question.review_status = "rejected"
        if decision.rejection_reason:
            meta = question.taxonomic_metadata or {}
            meta["rejection_reason"] = decision.rejection_reason
            question.taxonomic_metadata = meta
    elif decision.action == "correct":
        question.review_status = "approved"
        if decision.corrected_metadata:
            question.taxonomic_metadata = decision.corrected_metadata
    else:
        raise HTTPException(status_code=400, detail="Acao invalida. Use: approve, reject, correct.")
    await db.commit()
    return {"status": "updated", "question_id": str(question_id), "new_status": question.review_status}


@router.delete("/admin/papers/{paper_id}", summary="Remover Prova e suas Questoes")
async def delete_exam_paper(
    paper_id: uuid.UUID,
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(select(ExamPaper).where(ExamPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Prova nao encontrada.")
    await db.execute(delete(Question).where(Question.paper_id == paper_id))
    await db.delete(paper)
    await db.commit()
    return {"status": "deleted", "paper_id": str(paper_id)}
