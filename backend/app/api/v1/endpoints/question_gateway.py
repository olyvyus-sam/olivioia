"""Endpoints REST do MOY Question Gateway (estudante + MOY Control Center)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.admin_rbac import require_admin_user
from app.api.deps import require_active_access
from app.core.database import get_db
from app.models.question import Question
from app.models.question_gateway import (
    AuthorialQuestionSyncRegistry,
    ExternalQuestionCache,
    ExternalQuestionUserHistory,
    QuestionContestation,
    QuestionProviderAuditLog,
    TaxonomyProviderMapping,
)
from app.models.user import User
from app.services.question_gateway.base import (
    CanonicalQuestion,
    CanonicalSearchFilters,
    ProviderError,
)
from app.services.question_gateway.gateway_service import question_gateway_service
from app.services.question_gateway.license_guard import (
    purge_all_provider_content,
    purge_expired_cache,
)
from app.services.question_gateway.quota_manager import (
    check_and_reserve_capacity, ensure_provider_config, record_provider_consumption,
)
from app.services.question_gateway.selection_engine import (
    SelectionRequest,
    select_questions_hybrid,
)
from app.services.question_gateway.taxonomy_mapper import resolve_taxonomy_entity

router = APIRouter()


def _serialize_question(q: CanonicalQuestion, *, include_answer: bool = False) -> Dict[str, Any]:
    """Serializa questão sanitizada (nunca vaza gabarito antes da submissão do aluno)."""
    out: Dict[str, Any] = {
        "provider_code": q.provider_code,
        "external_id": q.external_id,
        "source_code": q.source_code,
        "origin_classification": q.origin_classification.value,
        "is_officially_verified": q.is_officially_verified,
        "statement_html": q.statement_html_sanitized,
        "statement_plain": q.statement_text_plain,
        "options": [
            {"key": o.key, "text_html": o.text_html_sanitized, "text_plain": o.text_plain}
            for o in q.options
        ],
        "question_format": q.question_format,
        "base_text": (
            {
                "id": q.base_text_id,
                "title": q.base_text_title,
                "text_html": q.base_text_html_sanitized,
                "source": q.base_text_source,
                "image_url": q.base_text_image_url,
            }
            if q.base_text_id or q.base_text_html_sanitized
            else None
        ),
        "image_url": q.image_url,
        "has_table": q.has_table,
        "has_assertions": q.has_assertions,
        "board": {"id": q.board_external_id, "name": q.board_name} if q.board_name else None,
        "institution": {"id": q.institution_external_id, "name": q.institution_name} if q.institution_name else None,
        "exam_name": q.exam_name,
        "year": q.year,
        "job_names": q.job_names,
        "level": q.level,
        "difficulty": q.difficulty,
        "subject": {"id": q.subject_external_id, "name": q.subject_name} if q.subject_name else None,
        "topic": {"id": q.topic_external_id, "name": q.topic_name} if q.topic_name else None,
        "area_name": q.area_name,
        "scope_name": q.scope_name,
        "is_annulled": q.is_annulled,
        "is_outdated": q.is_outdated,
        "validation_status": q.validation_status,
        "cache_hit": q.cache_hit,
        "license_expires_at": q.expires_at.isoformat() if q.expires_at else None,
    }
    if include_answer:
        out["answer_key"] = q.answer_key
        out["answer_origin"] = q.answer_origin
    return out


class AnswerExternalQuestionRequest(BaseModel):
    selected_option: str = Field(..., min_length=1, max_length=32)
    time_spent_seconds: int = Field(default=0, ge=0, le=7200)
    exam_id: Optional[UUID] = None
    study_session_id: Optional[UUID] = None


class ContestQuestionRequest(BaseModel):
    reason_type: str = Field(..., pattern="^(mal_formatada|anulada|gabarito_divergente|desatualizada|incompativel_edital)$")
    description: str = Field(..., min_length=5, max_length=2000)
    forward_to_provider: bool = False


class HybridSelectRequest(BaseModel):
    quantity: int = Field(default=5, ge=1, le=20)
    exam_id: Optional[UUID] = None
    ssot_snapshot_id: Optional[UUID] = None
    discipline_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    board_name: Optional[str] = None
    discipline_name: Optional[str] = None
    topic_name: Optional[str] = None
    question_format: Optional[str] = None
    allow_external_provider: bool = True


class UpdateProviderConfigRequest(BaseModel):
    is_enabled: Optional[bool] = None
    homolog_request_budget: Optional[int] = Field(default=None, ge=1, le=50000)
    homolog_question_budget: Optional[int] = Field(default=None, ge=1, le=20000)
    enforce_homolog_budget: Optional[bool] = None
    cache_ttl_days: Optional[int] = Field(default=None, ge=1, le=30)
    alert_thresholds_pct: Optional[List[int]] = None


class PurgeCacheRequest(BaseModel):
    scope: str = Field(default="expired_only", pattern="^(expired_only|full_provider_wipe)$")


class TaxonomyMappingUpsertRequest(BaseModel):
    provider_code: str = "api_das_questoes"
    entity_type: str = Field(..., pattern="^(banca|materia|topico|instituicao|cargo)$")
    moy_entity_id: Optional[UUID] = None
    moy_label: str = Field(..., min_length=1, max_length=255)
    provider_entity_id: int = Field(..., ge=1)
    provider_label: str = Field(..., min_length=1, max_length=255)
    match_classification: str = Field(..., pattern="^(exact|validated_equivalent|approximate|ambiguous|incompatible)$")
    confidence_score: float = Field(default=0.95, ge=0.0, le=1.0)
    notes: Optional[str] = None


class StageAuthorialRequest(BaseModel):
    internal_question_id: UUID
    provider_code: str = "api_das_questoes"
    license_clearance_verified: bool = False
    is_student_private: bool = False
    is_third_party_protected: bool = False
    approve_for_panel_export: bool = False
    notes: Optional[str] = None


def _parse_int_csv(raw: Optional[str]) -> Optional[List[int]]:
    if not raw:
        return None
    out: List[int] = []
    for part in raw.split(","):
        p = part.strip()
        if p:
            try:
                out.append(int(p))
            except ValueError:
                raise HTTPException(status_code=422, detail=f"Parâmetro inteiro inválido: {p}")
    return out or None


# ==============================================================================
# ENDPOINTS DO ESTUDANTE / PLATAFORMA
# ==============================================================================

@router.get("/search")
async def search_external_questions(
    page: int = Query(default=0, ge=0),
    size: int = Query(default=10, ge=1, le=25),
    banca_id: Optional[str] = Query(default=None),
    materia_id: Optional[str] = Query(default=None),
    topico_id: Optional[str] = Query(default=None),
    instituicao_id: Optional[str] = Query(default=None),
    ano: Optional[str] = Query(default=None),
    nivel: Optional[str] = Query(default=None),
    dificuldade: Optional[str] = Query(default=None),
    certo_ou_errado: Optional[bool] = Query(default=None),
    anulada: Optional[bool] = Query(default=False),
    desatualizada: Optional[bool] = Query(default=False),
    cargo: Optional[str] = Query(default=None, max_length=120),
    q: Optional[str] = Query(default=None, max_length=200),
    origem: Optional[str] = Query(default="todas", pattern="^(acervo|proprias|todas)$"),
    sort: Optional[str] = Query(default="ano,desc"),
    seed: Optional[int] = Query(default=None),
    current_user: User = Depends(require_active_access),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    filters = CanonicalSearchFilters(
        page=page,
        size=size,
        banca_ids=_parse_int_csv(banca_id),
        materia_ids=_parse_int_csv(materia_id),
        topico_ids=_parse_int_csv(topico_id),
        instituicao_ids=_parse_int_csv(instituicao_id),
        anos=_parse_int_csv(ano),
        niveis=[s.strip().upper() for s in nivel.split(",") if s.strip()] if nivel else None,
        dificuldades=[s.strip().upper() for s in dificuldade.split(",") if s.strip()] if dificuldade else None,
        certo_ou_errado=certo_ou_errado,
        anulada=anulada,
        desatualizada=desatualizada,
        cargo=cargo,
        q=q,
        origem=origem,
        sort=sort,
        seed=seed,
    )
    try:
        res = await question_gateway_service.search_questions(
            db, filters, feature_origin="banco_questoes", user_id=current_user.id
        )
    except ProviderError as err:
        raise HTTPException(status_code=err.http_status or 503, detail={"code": err.code, "message": err.message})

    return {
        "items": [_serialize_question(item, include_answer=False) for item in res.items],
        "page": res.page,
        "size": res.size,
        "total_elements": res.total_elements,
        "total_pages": res.total_pages,
        "first": res.first,
        "last": res.last,
        "latency_ms": res.latency_ms,
        "cache_hit": res.cache_hit,
    }


@router.get("/questions/{provider_code}/{external_id}")
async def get_external_question(
    provider_code: str,
    external_id: int,
    current_user: User = Depends(require_active_access),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    try:
        q = await question_gateway_service.get_question_by_id(
            db, external_id, provider_code=provider_code, user_id=current_user.id
        )
    except ProviderError as err:
        raise HTTPException(status_code=err.http_status or 503, detail={"code": err.code, "message": err.message})
    if q is None:
        raise HTTPException(status_code=404, detail="Questão não encontrada no provedor.")
    return _serialize_question(q, include_answer=False)


@router.post("/questions/{provider_code}/{external_id}/answer")
async def answer_external_question(
    provider_code: str,
    external_id: int,
    payload: AnswerExternalQuestionRequest,
    current_user: User = Depends(require_active_access),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """
    Corrige questão externa sob demanda:
    1. Consulta gabarito (prioriza cache válido <= 30d; senão chama GET /questoes/{id}/gabarito).
    2. Registra histórico permanente APENAS com IDs em external_question_user_history (Cláusula 2).
    3. Em caso de erro do estudante, permite alimentar o Caderno de Erros sem violar a licença.
    """
    try:
        ans = await question_gateway_service.get_answer_key_on_demand(
            db, external_id, provider_code=provider_code, feature_origin="correcao", user_id=current_user.id
        )
    except ProviderError as err:
        raise HTTPException(status_code=err.http_status or 503, detail={"code": err.code, "message": err.message})

    selected_norm = payload.selected_option.strip().lower()
    is_correct: Optional[bool] = None
    if not ans.available:
        grading_status = "gabarito_indisponivel"
    elif ans.is_annulled:
        grading_status = "anulada"
    else:
        expected = (ans.answer_key or "").strip().lower()
        is_correct = selected_norm == expected
        grading_status = "correta" if is_correct else "incorreta"

    # Cláusula 2: armazenar EXCLUSIVAMENTE IDs e desempenho do estudante (zero cópia de enunciado/gabarito)
    hist = ExternalQuestionUserHistory(
        user_id=current_user.id,
        provider_code=provider_code,
        external_question_id=int(external_id),
        selected_option=selected_norm,
        is_correct=is_correct,
        was_annulled=ans.is_annulled,
        time_spent_seconds=payload.time_spent_seconds,
        exam_id=payload.exam_id,
        study_session_id=payload.study_session_id,
    )
    db.add(hist)
    await db.commit()

    return {
        "provider_code": provider_code,
        "external_id": external_id,
        "grading_status": grading_status,
        "selected_option": selected_norm,
        "correct_option": ans.answer_key if ans.available and not ans.is_annulled else None,
        "is_annulled": ans.is_annulled,
        "is_correct": is_correct,
        "answer_origin": ans.answer_origin,
        "cache_hit": ans.cache_hit,
        "history_id": str(hist.id),
    }


@router.post("/questions/{provider_code}/{external_id}/contest", status_code=status.HTTP_201_CREATED)
async def contest_external_question(
    provider_code: str,
    external_id: int,
    payload: ContestQuestionRequest,
    current_user: User = Depends(require_active_access),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Registra contestação do estudante, coloca em quarentena se crítico e opcionalmente reporta ao provedor."""
    provider_report_id: Optional[int] = None
    forwarded = False

    if payload.forward_to_provider and payload.reason_type in {"mal_formatada", "anulada", "gabarito_divergente"}:
        adapter = question_gateway_service.get_adapter(provider_code)
        admitted = False
        try:
            await check_and_reserve_capacity(db, provider_code, feature_origin="contest")
            admitted = True
            rep = await adapter.report_question(
                external_id=int(external_id),
                mal_formatada=(payload.reason_type == "mal_formatada"),
                anulada=(payload.reason_type == "anulada"),
                descricao=payload.description,
            )
            forwarded = True
            if isinstance(rep.get("report"), dict) and rep["report"].get("id"):
                provider_report_id = int(rep["report"]["id"])
        except ProviderError:
            forwarded = False
        if admitted:
            await record_provider_consumption(
                db, provider_code, requests_delta=1, reports_delta=int(forwarded),
                failed_delta=int(not forwarded), success=forwarded, feature_origin="contest",
            )

    quarantine_now = payload.reason_type in {"gabarito_divergente", "anulada", "mal_formatada"}
    if quarantine_now:
        cached = (
            await db.execute(
                select(ExternalQuestionCache).where(
                    ExternalQuestionCache.provider_code == provider_code,
                    ExternalQuestionCache.external_id == int(external_id),
                )
            )
        ).scalar_one_or_none()
        if cached is not None:
            cached.validation_status = "contested"
            issues = list(cached.validation_issues_json or [])
            issues.append(f"contestacao:{payload.reason_type}")
            cached.validation_issues_json = issues

    cont = QuestionContestation(
        provider_code=provider_code,
        external_question_id=int(external_id),
        user_id=current_user.id,
        reason_type=payload.reason_type,
        description=payload.description,
        forwarded_to_provider=forwarded,
        provider_report_id=provider_report_id,
        status="quarantined" if quarantine_now else "open",
    )
    db.add(cont)
    await db.commit()
    return {
        "id": str(cont.id),
        "status": cont.status,
        "forwarded_to_provider": forwarded,
        "provider_report_id": provider_report_id,
    }


@router.get("/reference/{entity}")
async def get_reference_catalog(
    entity: str,
    materia_id: Optional[int] = Query(default=None),
    formato: Optional[str] = Query(default=None),
    with_topics: bool = Query(default=False),
    current_user: User = Depends(require_active_access),
) -> Dict[str, Any]:
    """Catálogos abertos (bancas, bancas_em_uso, materias, topicos, instituicoes, areas, ambitos, cargos)."""
    try:
        items = await question_gateway_service.list_reference_cached(
            entity, materia_id=materia_id, formato=formato, with_topics=with_topics
        )
    except ProviderError as err:
        raise HTTPException(status_code=err.http_status or 400, detail={"code": err.code, "message": err.message})
    return {"entity": entity, "count": len(items), "items": items}


@router.get("/coverage")
async def get_coverage_count(
    banca_id: Optional[str] = Query(default=None),
    materia_id: Optional[str] = Query(default=None),
    instituicao_id: Optional[str] = Query(default=None),
    ano: Optional[str] = Query(default=None),
    cargo: Optional[str] = Query(default=None),
    agrupar_por: Optional[str] = Query(default=None, pattern="^(materia|topico|prova|exame|banca|cargo|ano)$"),
    current_user: User = Depends(require_active_access),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Contagem oficial no acervo via /questoes/contagem (ZERO questões descontadas da cota!)."""
    filters = CanonicalSearchFilters(
        banca_ids=_parse_int_csv(banca_id),
        materia_ids=_parse_int_csv(materia_id),
        instituicao_ids=_parse_int_csv(instituicao_id),
        anos=_parse_int_csv(ano),
        cargo=cargo,
        anulada=False,
    )
    try:
        res = await question_gateway_service.count_questions(
            db, filters, agrupar_por=agrupar_por, feature_origin="coverage_check", user_id=current_user.id
        )
    except ProviderError as err:
        raise HTTPException(status_code=err.http_status or 503, detail={"code": err.code, "message": err.message})

    return {
        "total": res.total,
        "agrupado_por": res.agrupado_por,
        "grupos": [g.__dict__ for g in res.grupos],
        "latency_ms": res.latency_ms,
        "questions_quota_charged": 0,
    }


@router.post("/select")
async def select_hybrid_questions(
    payload: HybridSelectRequest,
    current_user: User = Depends(require_active_access),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Executa o Motor Inteligente de Seleção Híbrida (interno MOY + cache 30d + externo sob demanda)."""
    sel = await select_questions_hybrid(
        db,
        SelectionRequest(
            user_id=current_user.id,
            quantity=payload.quantity,
            exam_id=payload.exam_id,
            ssot_snapshot_id=payload.ssot_snapshot_id,
            discipline_id=payload.discipline_id,
            topic_id=payload.topic_id,
            board_name=payload.board_name,
            discipline_name=payload.discipline_name,
            topic_name=payload.topic_name,
            question_format=payload.question_format,
            allow_external_provider=payload.allow_external_provider,
            feature_origin="hybrid_selection",
        ),
        gateway_service=question_gateway_service,
    )
    return {
        "total_selected": len(sel.items),
        "internal_count": sel.internal_count,
        "external_cache_count": sel.external_cache_count,
        "external_live_count": sel.external_live_count,
        "missing_for_ai_complement": sel.missing_for_ai_complement,
        "provider_status": sel.provider_status,
        "taxonomy_resolution": sel.taxonomy_resolution,
        "warnings": sel.warnings,
        "items": [i.__dict__ for i in sel.items],
    }


# ==============================================================================
# ENDPOINTS ADMINISTRATIVOS — MOY CONTROL CENTER (/gestao)
# Módulo: Acervo & Conhecimento -> Provedores de Questões
# ==============================================================================

@router.get("/admin/providers")
async def admin_list_providers(
    admin_user: User = Depends(require_admin_user("repository:read")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    dash = await question_gateway_service.get_provider_dashboard(db, "api_das_questoes")
    return {"providers": [dash]}


@router.post("/admin/providers/{provider_code}/test-connection")
async def admin_test_provider_connection(
    provider_code: str,
    admin_user: User = Depends(require_admin_user("repository:write")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    try:
        res = await question_gateway_service.test_connection(db, provider_code, user_id=admin_user.id)
    except ProviderError as err:
        raise HTTPException(err.http_status or 503, detail={"code": err.code}) from err
    return {
        "provider_code": res.provider_code,
        "reachable": res.reachable,
        "authenticated": res.authenticated,
        "status": res.status,
        "latency_ms": res.latency_ms,
        "message": res.message,
        "official_headers": res.quota_headers.__dict__,
    }


@router.patch("/admin/providers/{provider_code}/config")
async def admin_update_provider_config(
    provider_code: str,
    payload: UpdateProviderConfigRequest,
    admin_user: User = Depends(require_admin_user("repository:write")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    cfg = await ensure_provider_config(db, provider_code)
    if payload.is_enabled is not None:
        cfg.is_enabled = payload.is_enabled
    if payload.homolog_request_budget is not None:
        cfg.homolog_request_budget = payload.homolog_request_budget
    if payload.homolog_question_budget is not None:
        cfg.homolog_question_budget = payload.homolog_question_budget
    if payload.enforce_homolog_budget is not None:
        cfg.enforce_homolog_budget = payload.enforce_homolog_budget
    if payload.cache_ttl_days is not None:
        cfg.cache_ttl_days = min(30, max(1, payload.cache_ttl_days))
    if payload.alert_thresholds_pct is not None:
        clean = sorted(set(t for t in payload.alert_thresholds_pct if 1 <= t <= 100))
        if clean:
            cfg.alert_thresholds_json = clean
    await db.commit()
    return await question_gateway_service.get_provider_dashboard(db, provider_code)


@router.post("/admin/providers/{provider_code}/cache/purge")
async def admin_purge_provider_cache(
    provider_code: str,
    payload: PurgeCacheRequest,
    admin_user: User = Depends(require_admin_user("repository:write")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    if payload.scope == "full_provider_wipe":
        return await purge_all_provider_content(db, provider_code)
    return await purge_expired_cache(db, provider_code)


@router.get("/admin/audit-logs")
async def admin_list_audit_logs(
    provider_code: str = Query(default="api_das_questoes"),
    limit: int = Query(default=50, ge=1, le=200),
    admin_user: User = Depends(require_admin_user("audit:read")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            select(QuestionProviderAuditLog)
            .where(QuestionProviderAuditLog.provider_code == provider_code)
            .order_by(desc(QuestionProviderAuditLog.created_at))
            .limit(limit)
        )
    ).scalars().all()
    return {
        "count": len(rows),
        "items": [
            {
                "id": str(r.id),
                "provider_code": r.provider_code,
                "endpoint": r.endpoint,
                "http_method": r.http_method,
                "http_status": r.http_status,
                "latency_ms": r.latency_ms,
                "requests_charged": r.requests_charged,
                "questions_charged": r.questions_charged,
                "cache_hit": r.cache_hit,
                "feature_origin": r.feature_origin,
                "error_code": r.error_code,
                "error_message_sanitized": r.error_message_sanitized,
                "official_rate_remaining": r.official_rate_remaining,
                "official_quota_remaining": r.official_quota_remaining,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.get("/admin/taxonomy-mappings")
async def admin_list_taxonomy_mappings(
    provider_code: str = Query(default="api_das_questoes"),
    admin_user: User = Depends(require_admin_user("repository:read")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            select(TaxonomyProviderMapping)
            .where(TaxonomyProviderMapping.provider_code == provider_code)
            .order_by(TaxonomyProviderMapping.entity_type, TaxonomyProviderMapping.moy_label)
        )
    ).scalars().all()
    return {
        "count": len(rows),
        "items": [
            {
                "id": str(r.id),
                "entity_type": r.entity_type,
                "moy_entity_id": str(r.moy_entity_id) if r.moy_entity_id else None,
                "moy_label": r.moy_label,
                "provider_entity_id": int(r.provider_entity_id),
                "provider_label": r.provider_label,
                "match_classification": r.match_classification,
                "confidence_score": r.confidence_score,
                "notes": r.notes,
            }
            for r in rows
        ],
    }


@router.post("/admin/taxonomy-mappings", status_code=status.HTTP_201_CREATED)
async def admin_upsert_taxonomy_mapping(
    payload: TaxonomyMappingUpsertRequest,
    admin_user: User = Depends(require_admin_user("repository:write")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    row = TaxonomyProviderMapping(
        provider_code=payload.provider_code,
        entity_type=payload.entity_type,
        moy_entity_id=payload.moy_entity_id,
        moy_label=payload.moy_label,
        provider_entity_id=payload.provider_entity_id,
        provider_label=payload.provider_label,
        match_classification=payload.match_classification,
        confidence_score=payload.confidence_score,
        validated_by_user_id=admin_user.id,
        notes=payload.notes,
    )
    db.add(row)
    await db.commit()
    return {"id": str(row.id), "match_classification": row.match_classification}


@router.get("/admin/authorial")
async def admin_list_authorial_registry(
    provider_code: str = Query(default="api_das_questoes"),
    admin_user: User = Depends(require_admin_user("repository:read")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    rows = (
        await db.execute(
            select(AuthorialQuestionSyncRegistry)
            .where(AuthorialQuestionSyncRegistry.provider_code == provider_code)
            .order_by(desc(AuthorialQuestionSyncRegistry.created_at))
        )
    ).scalars().all()
    return {
        "primary_source": "MOY PostgreSQL (questions)",
        "provider_write_capability": "panel_only_not_exposed_in_openapi_v1_v2",
        "provider_read_filter": "GET /api/v1/questoes?origem=proprias",
        "count": len(rows),
        "items": [
            {
                "id": str(r.id),
                "internal_question_id": str(r.internal_question_id),
                "provider_external_id": r.provider_external_id,
                "sync_status": r.sync_status,
                "content_version": r.content_version,
                "license_clearance_verified": r.license_clearance_verified,
                "approved_at": r.approved_at.isoformat() if r.approved_at else None,
                "notes": r.notes,
            }
            for r in rows
        ],
    }


@router.post("/admin/authorial/stage", status_code=status.HTTP_201_CREATED)
async def admin_stage_authorial_question(
    payload: StageAuthorialRequest,
    admin_user: User = Depends(require_admin_user("repository:write")),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """
    Governança de questões autorais da MOY (Seção 19):
    - Bloqueia questões privadas de estudantes e conteúdo bibliográfico protegido de terceiros.
    - Exige aprovação explícita e verificação de licenciamento antes de liberar exportação para o painel do provedor.
    """
    if payload.is_student_private:
        raise HTTPException(status_code=403, detail="Proibido enviar questões privadas de estudantes.")
    if payload.is_third_party_protected:
        raise HTTPException(status_code=403, detail="Proibido enviar questões ou conteúdo bibliográfico de terceiros.")

    from app.services.content_access import reusable_question
    q = (await db.execute(select(Question).where(
        Question.id == payload.internal_question_id, reusable_question(None),
        Question.taxonomic_metadata["question_origin"].as_string() == "inedita_autoral"
    ))).scalar_one_or_none()
    if q is None:
        raise HTTPException(status_code=404, detail="Questão interna não encontrada na base primária da MOY.")

    now = datetime.now(timezone.utc)
    if payload.approve_for_panel_export and not payload.license_clearance_verified:
        raise HTTPException(
            status_code=422,
            detail="Aprovação exige confirmação prévia de conformidade com a licença (license_clearance_verified=true).",
        )

    sync_status = "approved_for_panel_export" if payload.approve_for_panel_export else "pending_approval"
    rec = AuthorialQuestionSyncRegistry(
        internal_question_id=q.id,
        provider_code=payload.provider_code,
        sync_status=sync_status,
        approved_by_user_id=admin_user.id if payload.approve_for_panel_export else None,
        approved_at=now if payload.approve_for_panel_export else None,
        license_clearance_verified=payload.license_clearance_verified,
        is_student_private=False,
        is_third_party_protected=False,
        notes=payload.notes,
    )
    db.add(rec)
    await db.commit()
    return {
        "id": str(rec.id),
        "internal_question_id": str(rec.internal_question_id),
        "sync_status": rec.sync_status,
        "provider_write_mode": "panel_only_export_package",
    }
