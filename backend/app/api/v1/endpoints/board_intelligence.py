import logging
import uuid
from typing import Annotated, Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.board_intelligence import (
    BoardIntelligenceProfile,
    ExamPaper,
    ExamPaperStatusEnum,
    StudentBoardStrategy,
)
from app.models.exam import ExamBoard
from app.models.question import Question, QuestionTypeEnum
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
    """Retorna todas as bancas cadastradas com métricas da amostra real analisada."""
    stmt = select(ExamBoard).order_by(ExamBoard.name)
    boards = (await db.execute(stmt)).scalars().all()

    result = []
    for b in boards:
        # Busca perfil global
        prof_stmt = select(BoardIntelligenceProfile).where(
            BoardIntelligenceProfile.board_id == b.id,
            BoardIntelligenceProfile.discipline_name == None,
        )
        prof = (await db.execute(prof_stmt)).scalar_one_or_none()

        # Disciplinas identificadas
        disc_stmt = (
            select(func.distinct(Question.taxonomic_metadata["disciplina"].astext))
            .where(Question.board_id == b.id)
        )
        discs = [d for (d,) in (await db.execute(disc_stmt)).all() if d]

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
                sample_exams_count=prof.sample_exams_count if prof else 0,
                sample_questions_count=prof.sample_questions_count if prof else 0,
                sample_years_range=prof.sample_years_range if prof else "N/A",
                robustness_level=prof.robustness_level if prof else "limitada",
                predominant_style=predominant,
                available_disciplines=discs,
            )
        )

    return result


@router.get("/{board_id}/perfil", summary="Consultar Perfil Empírico Detalhado da Banca")
async def get_board_profile(
    board_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    discipline_name: Optional[str] = Query(None, description="Filtrar perfil por disciplina específica"),
):
    """Retorna as matrizes estatísticas reais da banca calculadas pelo motor determinístico."""
    stmt = select(BoardIntelligenceProfile).where(
        BoardIntelligenceProfile.board_id == board_id,
        BoardIntelligenceProfile.discipline_name == discipline_name,
    )
    profile = (await db.execute(stmt)).scalar_one_or_none()

    if not profile:
        # Se ainda não existe perfil calculado, calcula sob demanda
        profile = await board_statistical_engine.compute_board_profile(
            session=db, board_id=board_id, discipline_name=discipline_name
        )

    # Busca nome da banca
    board = (await db.execute(select(ExamBoard).where(ExamBoard.id == board_id))).scalar_one_or_none()

    return {
        "board_id": board_id,
        "board_name": board.name if board else "Banca",
        "discipline_name": discipline_name or "Todas as Disciplinas",
        "sample_exams_count": profile.sample_exams_count,
        "sample_questions_count": profile.sample_questions_count,
        "sample_years_range": profile.sample_years_range,
        "robustness_level": profile.robustness_level,
        "style_summary": profile.style_summary,
        "topic_frequencies": profile.topic_frequencies,
        "cognitive_distribution": profile.cognitive_distribution,
        "distractor_analysis": profile.distractor_analysis,
        "temporal_trends": profile.temporal_trends,
        "calculated_at": profile.calculated_at,
    }


@router.get("/{board_id}/estrategia", summary="Estratégia Personalizada do Estudante")
async def get_student_board_strategy(
    board_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    exam_id: Optional[uuid.UUID] = Query(None, description="Concurso/Edital específico"),
):
    """Gera o cruzamento adaptativo: edital + histórico da banca + acertos do estudante."""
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


@router.get("/{board_id}/questoes-oficiais", summary="Acessar Questões Oficiais da Banca")
async def get_official_questions(
    board_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    discipline: Optional[str] = Query(None),
    topic: Optional[str] = Query(None),
    year: Optional[int] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """Retorna questões oficiais extraídas de provas reais da banca."""
    stmt = (
        select(Question)
        .where(
            Question.board_id == board_id,
            Question.is_annulled == False,
        )
        .order_by(desc(Question.created_at))
        .offset(offset)
        .limit(limit)
    )

    if discipline:
        stmt = stmt.where(Question.taxonomic_metadata["disciplina"].astext.ilike(f"%{discipline}%"))
    if topic:
        stmt = stmt.where(Question.taxonomic_metadata["assunto"].astext.ilike(f"%{topic}%"))

    questions = (await db.execute(stmt)).scalars().all()

    return [
        {
            "id": q.id,
            "statement": q.statement,
            "options": _normalize_options(q.options_json),
            "correct_option": q.correct_option,
            "justification": q.justification,
            "distractor_explanations": q.distractor_explanations,
            "official_exam_name": q.official_exam_name,
            "source_reference": q.source_reference,
            "cognitive_skill": q.cognitive_skill,
            "is_ai_generated": q.is_ai_generated,
            "taxonomic_metadata": q.taxonomic_metadata,
        }
        for q in questions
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
    Gera novas questões rigorosamente no perfil da banca organizadora e das disciplinas
    relativas ao cargo escolhido pelo estudante, evitando qualquer alucinação.
    """
    from app.models.catalog import UserExam
    from app.models.exam import Discipline, Exam, ExamNotice, ExamPosition
    from app.services.banca_dna_engine import banca_dna_engine

    # 1. Busca a banca examinadora
    board = (await db.execute(select(ExamBoard).where(ExamBoard.id == board_id))).scalar_one_or_none()
    board_name = board.name if board else "Banca Examinadora"

    # 2. Busca o contexto do estudante (concurso e cargo ativo)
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

    # 3. Identifica as disciplinas permitidas para o cargo
    allowed_disciplines = []
    if active_ue and active_ue.exam:
        d_stmt = (
            select(Discipline.name)
            .join(ExamNotice, Discipline.notice_id == ExamNotice.id)
            .where(ExamNotice.exam_id == active_ue.exam_id)
        )
        allowed_disciplines = list((await db.execute(d_stmt)).scalars().all())

    # Se a disciplina foi informada e está na lista de disciplinas do cargo, usa-a;
    # caso contrário, força o uso de uma disciplina real do cargo!
    effective_discipline = payload.discipline_name
    if allowed_disciplines:
        if not effective_discipline or not any(d.lower() in effective_discipline.lower() or effective_discipline.lower() in d.lower() for d in allowed_disciplines):
            effective_discipline = allowed_disciplines[0]
    else:
        effective_discipline = payload.discipline_name or "Conhecimentos Específicos do Cargo"

    effective_topic = payload.topic_title or f"Conteúdo Programático Oficial: {effective_discipline}"

    # 4. Gera questões no perfil da banca através do BancaDNA Engine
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

        # Salva também na tabela principal de questões para estar disponível no banco do aluno
        new_q = Question(
            exam_id=exam_id,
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
            "is_ai_generated": new_q.is_ai_generated,
            "taxonomic_metadata": new_q.taxonomic_metadata,
        })

    await db.commit()
    logger.info(f"Geradas {len(generated_list)} novas questões no padrão {board_name} para o cargo {position_title}")
    return generated_list


# ROTAS ADMINISTRATIVAS (Supervisão, Ingestão & Auditoria)
# -----------------------------------------------------------------------------

@router.post("/admin/ingest", summary="Importação e Ingestão Administrativa de Provas Reais")
async def admin_ingest_exam_paper(
    payload: IngestExamPaperRequest,
    current_user: Annotated[User, Depends(require_role([UserRoleEnum.ADMIN]))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """
    Pipeline de Ingestão:
    1. Camada 1: Deduplicação por hash de documento.
    2. Segmentação de questões e gabarito oficial.
    3. Camada 2: Deduplicação por conteúdo normalizado.
    4. Classificação psicométrica em lote com Google Gemini.
    5. Atualização automática do perfil empírico determinístico da banca.
    """
    file_bytes = payload.paper_text.encode("utf-8")
    doc_hash = exam_paper_extractor.calculate_file_hash(file_bytes)

    # Verifica Camada 1: Documento idêntico
    paper_stmt = select(ExamPaper).where(ExamPaper.file_hash_sha256 == doc_hash)
    existing_paper = (await db.execute(paper_stmt)).scalar_one_or_none()
    if existing_paper:
        return {
            "status": "duplicate_reused",
            "message": "Caderno de prova já cadastrado no acervo.",
            "paper_id": existing_paper.id,
            "total_questions": existing_paper.total_questions,
        }

    # Busca banca
    board = (await db.execute(select(ExamBoard).where(ExamBoard.id == payload.board_id))).scalar_one_or_none()
    if not board:
        raise HTTPException(status_code=404, detail="Banca não encontrada.")

    # Parse do Gabarito
    answer_key_dict = {}
    if payload.answer_key_text:
        answer_key_dict = exam_paper_extractor.parse_answer_key_text(payload.answer_key_text)

    # Extração das questões
    extracted_questions = exam_paper_extractor.parse_questions_from_text(
        payload.paper_text, answer_key=answer_key_dict
    )

    if not extracted_questions:
        raise HTTPException(
            status_code=400,
            detail="Não foi possível identificar questões estruturadas no texto fornecido. Verifique o formato.",
        )

    # Cria registro do Caderno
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

    # Ingestão e Classificação das Questões
    new_questions_count = 0
    duplicate_questions_count = 0

    for ext_q in extracted_questions:
        # Camada 2: Verifica hash de conteúdo
        content_hash = ext_q.content_hash
        q_dup_stmt = select(Question).where(Question.content_hash == content_hash)
        existing_q = (await db.execute(q_dup_stmt)).scalar_one_or_none()

        if existing_q:
            duplicate_questions_count += 1
            continue

        # Classificação com Gemini API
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

    # Recalcula o Perfil Empírico da Banca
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
    """Métricas operacionais exclusivas para administradores."""
    total_papers = (await db.execute(select(func.count(ExamPaper.id)))).scalar_one()
    total_questions = (await db.execute(select(func.count(Question.id)))).scalar_one()
    official_questions = (
        await db.execute(select(func.count(Question.id)).where(Question.is_ai_generated == False))
    ).scalar_one()
    pending_review = (
        await db.execute(select(func.count(Question.id)).where(Question.review_status == "needs_review"))
    ).scalar_one()

    # Estimativa de tokens Gemini consumidos (com base em 450 tokens por questão oficial classificada)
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
    """Lista todas as provas ingeridas com filtro opcional por status."""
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
    """Retorna questoes com review_status = needs_review."""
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
    """Aprovar, rejeitar ou corrigir a classificacao de uma questao pendente."""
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
    """Remove uma prova ingerida e todas as suas questoes oficiais associadas."""
    result = await db.execute(select(ExamPaper).where(ExamPaper.id == paper_id))
    paper = result.scalar_one_or_none()
    if not paper:
        raise HTTPException(status_code=404, detail="Prova nao encontrada.")
    await db.execute(delete(Question).where(Question.paper_id == paper_id))
    await db.delete(paper)
    await db.commit()
    return {"status": "deleted", "paper_id": str(paper_id)}
