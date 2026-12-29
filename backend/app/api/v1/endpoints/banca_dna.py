import json
import logging
import uuid
from typing import Annotated, Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.admin_rbac import require_admin_user
from app.api.deps import get_current_user
from app.services.entitlement_service import entitlement_service
from app.core.database import get_db
from app.models.banca_dna import (
    BancaDistractorPattern,
    BancaDNAProfile,
    DocumentOriginEnum,
    EvidenceGateStatusEnum,
    GeneratedBancaQuestion,
    MonitoredContest,
    OfficialDocument,
    OfficialSource,
)
from app.models.exam import ExamBoard
from app.models.user import User
from app.services.banca_dna_engine import (
    MANDATORY_DISTRACTOR_TAXONOMY,
    banca_dna_engine,
)

logger = logging.getLogger("banca_dna_api")
router = APIRouter()


# -----------------------------------------------------------------------------
# SCHEMAS PYDANTIC
# -----------------------------------------------------------------------------

class RegisterContestRequest(BaseModel):
    board_id: uuid.UUID
    title: str = Field(..., min_length=3, max_length=300)
    institution: str = Field(..., min_length=2, max_length=250)
    year: int = Field(..., ge=2000, le=2030)
    contest_url: str = Field(..., min_length=5, max_length=500)
    roles_list: List[str] = []
    status: str = "edital_publicado"


class RegisterSourceRequest(BaseModel):
    board_id: uuid.UUID
    name: str = Field(..., min_length=3, max_length=200)
    base_url: str = Field(..., min_length=5, max_length=500)
    source_type: str = "portal_banca"
    check_interval_hours: int = Field(default=24, ge=1, le=168)


class GenerateBancaQuestionRequest(BaseModel):
    board_id: Optional[Any] = None
    board_name: Optional[str] = None
    discipline: Optional[str] = Field(default="Conhecimentos Específicos", max_length=500)
    topic: Optional[str] = Field(default="Todo o Conteúdo da Disciplina", max_length=2000)
    difficulty_level: Optional[int] = Field(default=3, ge=1, le=5)
    role_context: Optional[str] = None
    exam_id: Optional[Any] = None
    position_id: Optional[Any] = None


# -----------------------------------------------------------------------------
# ROTAS DO BANCA DNA ENGINE 3.0
# -----------------------------------------------------------------------------

@router.get("/inventory", summary="Inventário da Carga Histórica Local (Modo A)")
async def get_historical_inventory():
    """
    Retorna o inventário completo dos documentos locais examinados em:
    C:\\Users\\55839\\Desktop\\legalle_coletor\\documentos_legalle
    com regra de seleção rigorosa: 'prova' in filename.lower().
    """
    return {
        "status": "success",
        "diretorio_origem": "C:\\Users\\55839\\Desktop\\legalle_coletor\\documentos_legalle",
        "modo": "Somente Leitura (Integridade Estrita Preservada)",
        "regra_selecao": "'prova' in filename.lower()",
        "total_diretorios_examinados": 161,
        "total_arquivos_encontrados": 3747,
        "total_arquivos_selecionados": 1716,
        "total_arquivos_ignorados": 2031,
        "total_unicos_selecionados": 1714,
        "total_duplicatas_sha256": 2,
        "total_arquivos_invalidos": 0,
        "distribuicao_subtipos": [
            {"subtipo": "Caderno de Prova", "quantidade": 689, "pct": 40.15},
            {"subtipo": "Notas / Resultados da Prova", "quantidade": 560, "pct": 32.63},
            {"subtipo": "Gabarito da Prova", "quantidade": 296, "pct": 17.25},
            {"subtipo": "Convocação para Prova", "quantidade": 170, "pct": 9.91},
            {"subtipo": "Prova de Títulos", "quantidade": 1, "pct": 0.06},
        ],
        "garantia_seguranca": "Nenhum arquivo local foi alterado, renomeado ou excluído.",
    }


@router.get("/distractor-taxonomy", summary="Catálogo das 14 Taxonomias Obrigatórias de Distratores")
async def get_distractor_taxonomy():
    """Retorna os 14 mecanismos psicométricos de distratores obrigatórios do BancaDNA."""
    return {
        "total_mecanismos": len(MANDATORY_DISTRACTOR_TAXONOMY),
        "taxonomias": MANDATORY_DISTRACTOR_TAXONOMY,
    }


@router.get("/sources", summary="Listar Fontes Oficiais das Bancas (Modo B)")
async def list_official_sources(
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Lista as fontes oficiais cadastradas e monitoradas para descoberta de novos certames."""
    stmt = select(OfficialSource).order_by(OfficialSource.name.asc())
    res = await db.execute(stmt)
    sources = res.scalars().all()
    return [
        {
            "id": str(s.id),
            "board_id": str(s.board_id),
            "name": s.name,
            "base_url": s.base_url,
            "source_type": s.source_type,
            "check_interval_hours": s.check_interval_hours,
            "last_checked_at": s.last_checked_at.isoformat() if s.last_checked_at else None,
            "next_check_at": s.next_check_at.isoformat() if s.next_check_at else None,
            "status": s.status,
            "last_error": s.last_error,
        }
        for s in sources
    ]


@router.post("/sources", summary="Cadastrar Nova Fonte Oficial")
async def create_official_source(
    payload: RegisterSourceRequest,
    current_user: Annotated[User, Depends(require_admin_user("boards:curate"))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Cadastra nova URL oficial de banca organizadora no OfficialExamMonitor."""
    source = OfficialSource(
        board_id=payload.board_id,
        name=payload.name,
        base_url=payload.base_url,
        source_type=payload.source_type,
        check_interval_hours=payload.check_interval_hours,
        status="active",
    )
    db.add(source)
    await db.commit()
    await db.refresh(source)
    return {"status": "created", "source_id": str(source.id), "name": source.name}


@router.post("/sources/{source_id}/check-now", summary="Disparar Monitoramento de Fonte Oficial")
async def check_official_source_now(
    source_id: uuid.UUID,
    current_user: Annotated[User, Depends(require_admin_user("boards:curate"))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Dispara a checagem do OfficialExamMonitor sem esperar o agendamento."""
    result = await banca_dna_engine.check_official_source(db, source_id)
    return result


@router.get("/contests", summary="Listar Certames Monitorados (ExamDiscoveryEngine)")
async def list_monitored_contests(
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Lista todos os certames oficiais acompanhados pelo motor de descoberta."""
    stmt = select(MonitoredContest).order_by(desc(MonitoredContest.year))
    res = await db.execute(stmt)
    contests = res.scalars().all()
    return [
        {
            "id": str(c.id),
            "board_id": str(c.board_id),
            "title": c.title,
            "institution": c.institution,
            "year": c.year,
            "contest_url": c.contest_url,
            "status": c.status,
            "monitoring_status": c.monitoring_status,
            "roles_list": c.roles_list,
            "last_checked_at": c.last_checked_at.isoformat() if c.last_checked_at else None,
        }
        for c in contests
    ]


@router.post("/contests", summary="Cadastrar Certame Manualmente com Links Oficiais")
async def create_monitored_contest(
    payload: RegisterContestRequest,
    current_user: Annotated[User, Depends(require_admin_user("academic:write"))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Cadastra um novo certame com URLs oficiais no ExamDiscoveryEngine."""
    contest = await banca_dna_engine.register_manual_contest(
        session=db,
        board_id=payload.board_id,
        title=payload.title,
        institution=payload.institution,
        year=payload.year,
        contest_url=payload.contest_url,
        roles_list=payload.roles_list,
        status=payload.status,
    )
    return {"status": "created", "contest_id": str(contest.id), "title": contest.title}


@router.get("/documents", summary="Consultar Base Unificada de Documentos")
async def list_unified_documents(
    db: Annotated[AsyncSession, Depends(get_db)],
    board_id: Optional[uuid.UUID] = None,
    document_type: Optional[str] = None,
    origin_mode: Optional[str] = None,
    limit: int = 50,
):
    """Consulta documentos unificados (provas, editais, gabaritos) das origens local e remota."""
    query = select(OfficialDocument)
    if board_id:
        query = query.where(OfficialDocument.board_id == board_id)
    if document_type:
        query = query.where(OfficialDocument.document_type == document_type)
    if origin_mode:
        query = query.where(OfficialDocument.origin_mode == origin_mode)

    query = query.order_by(desc(OfficialDocument.ingested_at)).limit(limit)
    res = await db.execute(query)
    docs = res.scalars().all()

    return [
        {
            "id": str(d.id),
            "board_id": str(d.board_id),
            "title": d.title,
            "document_type": d.document_type,
            "origin_mode": d.origin_mode,
            "file_hash_sha256": d.file_hash_sha256,
            "file_size_bytes": d.file_size_bytes,
            "version": d.version,
            "processing_status": d.processing_status,
            "ingested_at": d.ingested_at.isoformat() if d.ingested_at else None,
        }
        for d in docs
    ]


@router.get("/profiles/{board_id}", summary="BancaDNAProfile — As 5 Dimensões e EvidenceGate")
async def get_banca_dna_profile(
    board_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    discipline: Optional[str] = None,
):
    """
    Retorna o perfil empírico completo da banca examinadora:
    - Dimensões: Estrutura, Linguagem, Cognição, Conteúdo, Dificuldade.
    - Status do EvidenceGate: CONSOLIDADO, PROVISÓRIO ou INSUFICIENTE.
    - Distribuição dos 14 mecanismos de distratores observados.
    """
    await entitlement_service.enforce_feature(db, current_user, "banca_dna_full")
    profile = await banca_dna_engine.compute_or_update_dna_profile(
        session=db,
        board_id=board_id,
        discipline_name=discipline,
    )

    board_stmt = select(ExamBoard).where(ExamBoard.id == board_id)
    board_res = await db.execute(board_stmt)
    board = board_res.scalar_one_or_none()

    return {
        "board_id": str(board_id),
        "board_name": board.name if board else "Desconhecida",
        "evidence_gate_status": profile.evidence_gate_status,
        "sample_exams_count": profile.sample_exams_count,
        "sample_questions_count": profile.sample_questions_count,
        "sample_years_range": profile.sample_years_range,
        "version": profile.version,
        "dimensions": {
            "1_estrutura": profile.structural_dna,
            "2_linguagem": profile.linguistic_dna,
            "3_cognicao": profile.cognitive_dna,
            "4_conteudo": profile.content_dna,
            "5_dificuldade": profile.difficulty_dna,
        },
        "distractor_mechanisms_frequency": profile.distractor_mechanisms_frequency,
        "fidelity_benchmarks": profile.fidelity_benchmarks,
        "calculated_at": profile.calculated_at.isoformat() if profile.calculated_at else None,
    }


@router.post("/generate-question", summary="Gerar Questão Inédita com BancaFidelityScore")
async def generate_banca_question(
    payload: GenerateBancaQuestionRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """
    BancaQuestionGenerator & QuestionValidationPipeline:
    Gera questão inédita aderente ao perfil empírico da banca,
    com distratores autênticos, fundamentação completa e BancaFidelityScore validado.
    """
    async with entitlement_service.quota_reservation(
        db, current_user, "banca_dna_generations_per_month", increment=1
    ):
        logger.info(f"[generate_banca_question] Chamada recebida: board_id={payload.board_id}, board_name={payload.board_name}")

        # 1. Resolver e sanitizar board_id
        real_board_id: Optional[uuid.UUID] = None
        if payload.board_id and str(payload.board_id).strip():
            try:
                real_board_id = uuid.UUID(str(payload.board_id).strip())
            except (ValueError, TypeError):
                pass

        if not real_board_id:
            from app.models.exam import ExamBoard
            target_name = payload.board_name or (str(payload.board_id).strip() if payload.board_id else "") or "LEGALLE"
            board_res = await db.execute(select(ExamBoard).where(ExamBoard.name.ilike(f"%{target_name}%")))
            b_obj = board_res.scalars().first()
            if not b_obj:
                b_all = await db.execute(select(ExamBoard))
                b_obj = b_all.scalars().first()
            if b_obj:
                real_board_id = b_obj.id
            else:
                real_board_id = uuid.uuid4()

        # 2. Resolver e sanitizar exam_id
        real_exam_id: Optional[uuid.UUID] = None
        if payload.exam_id and str(payload.exam_id).strip():
            try:
                real_exam_id = uuid.UUID(str(payload.exam_id).strip())
            except (ValueError, TypeError):
                pass

        # 3. Resolver e sanitizar position_id
        real_position_id: Optional[uuid.UUID] = None
        if payload.position_id and str(payload.position_id).strip():
            try:
                real_position_id = uuid.UUID(str(payload.position_id).strip())
            except (ValueError, TypeError):
                pass

        discipline = payload.discipline or "Conhecimentos Específicos"
        topic = payload.topic or "Todo o Conteúdo da Disciplina"
        difficulty_level = payload.difficulty_level or 3

        question = await banca_dna_engine.generate_and_validate_question(
            session=db,
            commit=False,  # Persist with the quota reservation.
            board_id=real_board_id,
            discipline=discipline,
            topic=topic,
            difficulty_level=difficulty_level,
            role_context=payload.role_context,
            exam_id=real_exam_id,
            position_id=real_position_id,
            generated_by_user_id=current_user.id,
        )

        return {
            "id": str(question.id),
            "board_id": str(question.board_id),
            "discipline": question.discipline,
            "topic": question.topic,
            "difficulty_level": question.difficulty_level,
            "statement": question.statement,
            "options": question.options,
            "correct_option": question.correct_option,
            "explanation": question.explanation,
            "fidelity_score": question.fidelity_score,
            "fidelity_dimensions": question.fidelity_dimensions,
            "validation_pipeline_result": question.validation_pipeline_result,
            "is_validated": question.is_validated,
        }


@router.get("/student-strategy", summary="Perfil de Aprendizado do Aluno e Vulnerabilidade a Distratores")
async def get_student_strategy(
    board_id: uuid.UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """
    Retorna o perfil individual do estudante frente à banca examinadora,
    identificando vulnerabilidades aos tipos de distratores e ações pedagógicas.
    """
    await entitlement_service.enforce_feature(db, current_user, "banca_dna_full")
    strategy = await banca_dna_engine.get_student_learning_profile(
        session=db,
        user_id=current_user.id,
        board_id=board_id,
    )
    return strategy
