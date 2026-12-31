"""Motor Inteligente de Seleção de Questões (12 etapas — Seção 16) com preservação SSOT e degradação graciosa."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services import content_access as access
from app.models.question import Question, QuestionTypeEnum
from app.models.question_gateway import ExternalQuestionCache, ExternalQuestionUserHistory
from app.services.question_gateway.base import (
    CanonicalSearchFilters,
    ContentOrigin,
    ProviderError,
    TaxonomyMatchLevel,
)
from app.services.question_gateway.taxonomy_mapper import (
    ResolvedTaxonomyMatch,
    resolve_taxonomy_entity,
)


@dataclass
class SelectionRequest:
    user_id: UUID
    quantity: int = 10
    exam_id: Optional[UUID] = None
    ssot_snapshot_id: Optional[UUID] = None
    discipline_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    board_name: Optional[str] = None
    institution_name: Optional[str] = None
    discipline_name: Optional[str] = None
    topic_name: Optional[str] = None
    question_format: Optional[str] = None  # certo_errado | multipla_escolha_4 | multipla_escolha_5 | multipla_escolha_8 | multipla_escolha_16 | combinatoria
    allow_external_provider: bool = True
    feature_origin: str = "simulado"
    provider_code: str = "api_das_questoes"


@dataclass
class SelectedQuestionItem:
    source_layer: str  # internal_moy | external_cache | external_live
    origin_classification: str
    is_officially_verified: bool
    internal_question_id: Optional[str]
    provider_code: Optional[str]
    external_id: Optional[int]
    statement_html: str
    statement_plain: str
    options: List[Dict[str, str]]
    question_format: str
    board_name: Optional[str]
    subject_name: Optional[str]
    year: Optional[int]
    content_hash: Optional[str]
    license_expires_at: Optional[str] = None
    requires_on_demand_answer_key: bool = False


@dataclass
class SelectionResult:
    items: List[SelectedQuestionItem] = field(default_factory=list)
    internal_count: int = 0
    external_cache_count: int = 0
    external_live_count: int = 0
    missing_for_ai_complement: int = 0
    taxonomy_resolution: Dict[str, Any] = field(default_factory=dict)
    provider_status: str = "not_needed"
    warnings: List[str] = field(default_factory=list)


async def select_questions_hybrid(
    db: AsyncSession,
    req: SelectionRequest,
    gateway_service: Any = None,
) -> SelectionResult:
    """
    Executa as etapas 1–8 e 11 do Motor Inteligente de Seleção (Seção 16):
      1. Resolve contexto SSOT e taxonomia do provedor.
      2. Consulta acervo interno autorizado da MOY (preservando formatos 4/5/8/16/combinatória/C-E).
      3. Consulta cache externo válido (expires_at > now, validation_status == 'valid').
      4. Consulta provedor externo sob demanda somente quando necessário e elegível (exact/validated_equivalent).
      5. Deduplica por content_hash e external_id + evita questões já respondidas pelo estudante.
      6. Retorna quantas questões faltam para complementação inédita fundamentada pela MOY (etapa 9).
    """
    result = SelectionResult()
    seen_hashes: set[str] = set()
    seen_external_ids: set[int] = set()

    # 1. Resolver taxonomia SSOT -> provedor
    board_match: Optional[ResolvedTaxonomyMatch] = None
    subject_match: Optional[ResolvedTaxonomyMatch] = None
    if req.board_name:
        board_match = await resolve_taxonomy_entity(db, req.provider_code, "banca", req.board_name)
    if req.discipline_name:
        subject_match = await resolve_taxonomy_entity(db, req.provider_code, "materia", req.discipline_name)

    result.taxonomy_resolution = {
        "board": board_match.__dict__ if board_match else None,
        "subject": subject_match.__dict__ if subject_match else None,
    }

    # 2. Consultar acervo interno autorizado da MOY
    stmt = select(Question).where(access.reusable_question(req.user_id)).where(
        Question.is_annulled == False,  # noqa: E712
        Question.review_status == "approved",
    )
    stmt = stmt.where(await access.practice_scope(db, req.user_id, req.exam_id, historical_bank=True))
    if req.ssot_snapshot_id:
        stmt = stmt.where(Question.ssot_snapshot_id == req.ssot_snapshot_id)
    if req.discipline_id:
        stmt = stmt.where(Question.discipline_id == req.discipline_id)
    if req.topic_id:
        stmt = stmt.where(Question.topic_id == req.topic_id)
    if req.question_format:
        try:
            stmt = stmt.where(Question.question_type == QuestionTypeEnum(req.question_format))
        except ValueError:
            pass

    internal_rows = (await db.execute(stmt.order_by(func.random()).limit(req.quantity))).scalars().all()
    for q in internal_rows:
        if q.content_hash and q.content_hash in seen_hashes:
            continue
        if q.content_hash:
            seen_hashes.add(q.content_hash)
        origin = (
            ContentOrigin.MOY_AUTHORIAL_UNPUBLISHED.value
            if q.is_ai_generated
            else ContentOrigin.OFFICIAL_CONFIRMED.value
        )
        result.items.append(
            SelectedQuestionItem(
                source_layer="internal_moy",
                origin_classification=origin,
                is_officially_verified=not q.is_ai_generated,
                internal_question_id=str(q.id),
                provider_code=None,
                external_id=None,
                statement_html=q.statement,
                statement_plain=q.statement,
                options=list(q.options_json or []),
                question_format=q.question_type.value,
                board_name=req.board_name,
                subject_name=req.discipline_name,
                year=None,
                content_hash=q.content_hash,
                requires_on_demand_answer_key=False,
            )
        )
    result.internal_count = len(result.items)

    # Formatos exclusivos da MOY (combinatoria / 8 / 16 alternativas, ex: UFRN) nunca são reduzidos ao provedor externo
    if req.question_format in {"multipla_escolha_8", "multipla_escolha_16", "combinatoria"}:
        result.missing_for_ai_complement = max(0, req.quantity - len(result.items))
        result.provider_status = "skipped_moy_exclusive_format"
        result.warnings.append(
            f"Formato '{req.question_format}' preservado exclusivamente na arquitetura MOY (não coberto por API externa padrão)."
        )
        return result

    if len(result.items) >= req.quantity or not req.allow_external_provider:
        result.missing_for_ai_complement = max(0, req.quantity - len(result.items))
        return result

    # Verificar elegibilidade estrita SSOT (Seção 15: nunca incluir ambíguas/incompatíveis em simulado específico)
    external_eligible = False
    banca_ids: Optional[List[int]] = None
    materia_ids: Optional[List[int]] = None
    if subject_match and subject_match.auto_simulado_eligible and subject_match.provider_entity_id:
        materia_ids = [subject_match.provider_entity_id]
        external_eligible = True
    if board_match and board_match.auto_simulado_eligible and board_match.provider_entity_id:
        banca_ids = [board_match.provider_entity_id]
        external_eligible = True

    if not external_eligible:
        result.provider_status = "skipped_taxonomy_not_validated"
        result.warnings.append(
            "Taxonomia SSOT sem correspondência exata ou equivalente validada no provedor externo; questões ambíguas bloqueadas."
        )
        result.missing_for_ai_complement = max(0, req.quantity - len(result.items))
        return result

    # Buscar IDs já respondidos pelo estudante (para priorizar inéditas para ele)
    answered_ids = set(
        (
            await db.execute(
                select(ExternalQuestionUserHistory.external_question_id).where(
                    ExternalQuestionUserHistory.user_id == req.user_id,
                    ExternalQuestionUserHistory.provider_code == req.provider_code,
                )
            )
        ).scalars().all()
    )

    from app.models.question_gateway import QuestionProviderConfig
    enabled = await db.scalar(select(QuestionProviderConfig.is_enabled).where(
        QuestionProviderConfig.provider_code == req.provider_code))
    if enabled is not True:
        result.provider_status = "unavailable"
        result.missing_for_ai_complement = max(0, req.quantity - len(result.items))
        return result

    # 3. Consultar cache externo VÁLIDO (expires_at > now, validation_status == 'valid', não anulada)
    now = datetime.now(timezone.utc)
    need = req.quantity - len(result.items)
    cache_stmt = select(ExternalQuestionCache).where(
        ExternalQuestionCache.provider_code == req.provider_code,
        access.live_cache(),
        ExternalQuestionCache.validation_status == "valid",
        ExternalQuestionCache.is_annulled == False,  # noqa: E712
    )
    if materia_ids:
        cache_stmt = cache_stmt.where(ExternalQuestionCache.subject_external_id.in_(materia_ids))
    if banca_ids:
        cache_stmt = cache_stmt.where(ExternalQuestionCache.board_external_id.in_(banca_ids))
    if req.question_format == "certo_errado":
        cache_stmt = cache_stmt.where(ExternalQuestionCache.question_format == "certo_errado")
    elif req.question_format in {"multipla_escolha_4", "multipla_escolha_5"}:
        cache_stmt = cache_stmt.where(ExternalQuestionCache.question_format != "certo_errado")

    cached_rows = (await db.execute(cache_stmt.order_by(func.random()).limit(need * 2))).scalars().all()
    for row in cached_rows:
        if len(result.items) >= req.quantity:
            break
        if row.external_id in answered_ids or row.external_id in seen_external_ids:
            continue
        if row.content_hash in seen_hashes:
            continue
        seen_external_ids.add(row.external_id)
        seen_hashes.add(row.content_hash)
        result.items.append(
            SelectedQuestionItem(
                source_layer="external_cache",
                origin_classification=row.origin_classification,
                is_officially_verified=False,
                internal_question_id=None,
                provider_code=row.provider_code,
                external_id=int(row.external_id),
                statement_html=row.statement_html_sanitized,
                statement_plain=row.statement_text_plain,
                options=list(row.options_json or []),
                question_format=row.question_format,
                board_name=row.board_name,
                subject_name=row.subject_name,
                year=row.year,
                content_hash=row.content_hash,
                license_expires_at=row.expires_at.isoformat(),
                requires_on_demand_answer_key=(row.answer_key is None),
            )
        )
        result.external_cache_count += 1

    # 4. Consultar fornecedor externo sob demanda se ainda faltar
    still_needed = req.quantity - len(result.items)
    if still_needed > 0 and gateway_service is not None:
        filters = CanonicalSearchFilters(
            page=0,
            size=min(max(still_needed, 5), 15),
            banca_ids=banca_ids,
            materia_ids=materia_ids,
            anulada=False,
            desatualizada=False,
            certo_ou_errado=(True if req.question_format == "certo_errado" else False if req.question_format in {"multipla_escolha_4", "multipla_escolha_5"} else None),
            sort="ano,desc",
        )
        try:
            page_res = await gateway_service.search_questions(
                db=db,
                filters=filters,
                feature_origin=req.feature_origin,
                user_id=req.user_id,
                exam_id=req.exam_id,
                ssot_snapshot_id=req.ssot_snapshot_id,
            )
            result.provider_status = "ok"
            for q in page_res.items:
                if len(result.items) >= req.quantity:
                    break
                if (q.validation_status != "valid" or q.is_annulled or q.is_rectified or q.is_outdated
                        or not q.expires_at or q.expires_at <= now):
                    continue
                if q.external_id in seen_external_ids or q.content_hash in seen_hashes:
                    continue
                seen_external_ids.add(q.external_id)
                seen_hashes.add(q.content_hash)
                result.items.append(
                    SelectedQuestionItem(
                        source_layer="external_live",
                        origin_classification=q.origin_classification.value,
                        is_officially_verified=False,
                        internal_question_id=None,
                        provider_code=q.provider_code,
                        external_id=int(q.external_id),
                        statement_html=q.statement_html_sanitized,
                        statement_plain=q.statement_text_plain,
                        options=[
                            {"key": o.key, "text": o.text_html_sanitized, "text_plain": o.text_plain}
                            for o in q.options
                        ],
                        question_format=q.question_format,
                        board_name=q.board_name,
                        subject_name=q.subject_name,
                        year=q.year,
                        content_hash=q.content_hash,
                        license_expires_at=q.expires_at.isoformat() if q.expires_at else None,
                        requires_on_demand_answer_key=(q.answer_key is None),
                    )
                )
                result.external_live_count += 1
        except ProviderError as err:
            result.provider_status = f"fallback:{err.code}"
            result.warnings.append(f"Fornecedor externo indisponível ({err.code}); degradação graciosa ativa.")

    result.missing_for_ai_complement = max(0, req.quantity - len(result.items))
    return result
