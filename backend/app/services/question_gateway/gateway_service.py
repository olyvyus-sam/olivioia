"""Fachada centralizada do MOY Question Gateway — orquestração agnóstica, cache 30d, cotas, auditoria e Control Center."""

from __future__ import annotations

import hashlib
import json
import logging
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.question import Question
from app.services.content_access import live_cache
from app.models.question_gateway import (
    AuthorialQuestionSyncRegistry,
    ExternalQuestionCache,
    ExternalQuestionUserHistory,
    QuestionContestation,
    QuestionProviderAuditLog,
    QuestionProviderConfig,
    QuestionProviderQuotaCycle,
    TaxonomyProviderMapping,
)
from app.services.question_gateway.adapters.api_das_questoes import ApiDasQuestoesAdapter
from app.services.question_gateway.base import (
    CanonicalAnswer,
    CanonicalCountResult,
    CanonicalOption,
    CanonicalPage,
    CanonicalQuestion,
    CanonicalSearchFilters,
    ContentOrigin,
    ProviderError,
    ProviderHealthResult,
    QuestionProviderAdapter,
    QuotaHeaderSnapshot,
)
from app.services.question_gateway.license_guard import (
    API_DAS_QUESTOES_PRO_LICENSE,
    compute_licensed_expiry,
    get_cache_lifecycle_stats,
    purge_all_provider_content,
    purge_expired_cache,
)
from app.services.question_gateway.quota_manager import (
    check_and_reserve_capacity,
    ensure_current_quota_cycle,
    ensure_provider_config,
    record_provider_consumption,
    request_coalescer,
)
from app.services.question_gateway.sanitizer import mask_api_key_status, sanitize_secret

logger = logging.getLogger(__name__)


class MoyQuestionGatewayService:
    """Camada centralizada única para todo consumo de questões externas na MOY."""

    SEQUENTIAL_DEDUP_TTL_SECONDS = 60.0
    SEQUENTIAL_DEDUP_MAX_ENTRIES = 128

    def __init__(self) -> None:
        self._adapters: Dict[str, QuestionProviderAdapter] = {}
        self._reference_mem_cache: Dict[str, tuple[float, List[Dict[str, Any]]]] = {}

    def get_adapter(self, provider_code: str = "api_das_questoes") -> QuestionProviderAdapter:
        if provider_code not in self._adapters:
            if provider_code == "api_das_questoes":
                self._adapters[provider_code] = ApiDasQuestoesAdapter(max_retries=0)  # One HTTP attempt per admission.
            else:
                raise ProviderError("unknown_provider", f"Provedor não registrado: {provider_code}", 404)
        return self._adapters[provider_code]

    def register_adapter(self, adapter: QuestionProviderAdapter) -> None:
        """Permite registrar adaptadores adicionais ou de teste controlado."""
        self._adapters[adapter.provider_code] = adapter

    async def _write_audit_log(
        self,
        db: AsyncSession,
        *,
        provider_code: str,
        endpoint: str,
        http_method: str = "GET",
        query_params: Optional[Dict[str, Any]] = None,
        http_status: Optional[int] = None,
        latency_ms: int = 0,
        requests_charged: int = 0,
        questions_charged: int = 0,
        cache_hit: bool = False,
        feature_origin: str = "gateway",
        user_id: Optional[UUID] = None,
        exam_id: Optional[UUID] = None,
        ssot_snapshot_id: Optional[UUID] = None,
        error_code: Optional[str] = None,
        error_message: Optional[str] = None,
        quota_headers: Optional[QuotaHeaderSnapshot] = None,
    ) -> None:
        safe_params = {
            k: v
            for k, v in (query_params or {}).items()
            if k in {"size", "page", "certo_ou_errado", "anulada", "desatualizada"} and isinstance(v, (int, bool))
        }
        log = QuestionProviderAuditLog(
            provider_code=provider_code,
            endpoint=endpoint,
            http_method=http_method,
            query_params_sanitized=safe_params,
            http_status=http_status,
            latency_ms=max(0, int(latency_ms)),
            requests_charged=max(0, int(requests_charged)),
            questions_charged=max(0, int(questions_charged)),
            cache_hit=cache_hit,
            feature_origin=feature_origin,
            user_id=user_id,
            exam_id=exam_id,
            ssot_snapshot_id=ssot_snapshot_id,
            error_code=error_code,
            error_message_sanitized=sanitize_secret(error_message, settings.API_DAS_QUESTOES_API_KEY)[:480]
            if error_message
            else None,
            official_rate_remaining=quota_headers.requests_remaining if quota_headers else None,
            official_quota_remaining=quota_headers.questions_remaining if quota_headers else None,
        )
        db.add(log)
        await db.flush()

    async def _upsert_cache_question(
        self,
        db: AsyncSession,
        q: CanonicalQuestion,
        ttl_days: int = 30,
    ) -> ExternalQuestionCache:
        now = datetime.now(timezone.utc)
        expires_at = compute_licensed_expiry(now, ttl_days)
        if q.expires_at is not None:
            expires_at = min(expires_at, q.expires_at)
        existing = (
            await db.execute(
                select(ExternalQuestionCache).where(
                    ExternalQuestionCache.provider_code == q.provider_code,
                    ExternalQuestionCache.external_id == q.external_id,
                )
            )
        ).scalar_one_or_none()

        opts_payload = [
            {"key": o.key, "text": o.text_html_sanitized, "text_plain": o.text_plain}
            for o in q.options
        ]

        if existing is None:
            row = ExternalQuestionCache(
                provider_code=q.provider_code,
                external_id=q.external_id,
                source_code=q.source_code,
                origin_classification=q.origin_classification.value,
                is_officially_verified=False,
                license_name=API_DAS_QUESTOES_PRO_LICENSE.license_name,
                fetched_at=now,
                expires_at=expires_at,
                statement_html_raw=q.statement_html_raw,
                statement_html_sanitized=q.statement_html_sanitized,
                statement_text_plain=q.statement_text_plain,
                base_text_id=q.base_text_id,
                base_text_title=q.base_text_title,
                base_text_html_sanitized=q.base_text_html_sanitized,
                base_text_source=q.base_text_source,
                base_text_image_url=q.base_text_image_url,
                options_json=opts_payload,
                question_format=q.question_format,
                image_url=q.image_url,
                has_table=q.has_table,
                has_assertions=q.has_assertions,
                board_external_id=q.board_external_id,
                board_name=q.board_name,
                institution_external_id=q.institution_external_id,
                institution_name=q.institution_name,
                exam_name=q.exam_name,
                year=q.year,
                job_names_json=q.job_names,
                level=q.level,
                difficulty=q.difficulty,
                subject_external_id=q.subject_external_id,
                subject_name=q.subject_name,
                topic_external_id=q.topic_external_id,
                topic_name=q.topic_name,
                area_name=q.area_name,
                scope_name=q.scope_name,
                is_annulled=q.is_annulled,
                is_outdated=q.is_outdated,
                is_rectified=q.is_rectified,
                answer_key=q.answer_key,
                answer_fetched_at=now if q.answer_key else None,
                answer_origin=q.answer_origin,
                validation_status=q.validation_status,
                validation_issues_json=q.validation_issues,
                content_hash=q.content_hash,
                version=1,
            )
            db.add(row)
            await db.flush()
            return row

        # Atualiza cache somente se conteúdo foi retificado/alterado ou expirou (jamais renova artificialmente para burlar 30d)
        changed = existing.content_hash != q.content_hash or existing.is_annulled != q.is_annulled
        expired = existing.expires_at <= now
        if changed or expired:
            existing.fetched_at = now
            existing.expires_at = expires_at
            existing.statement_html_raw = q.statement_html_raw
            existing.statement_html_sanitized = q.statement_html_sanitized
            existing.statement_text_plain = q.statement_text_plain
            existing.options_json = opts_payload
            existing.is_annulled = q.is_annulled
            existing.is_outdated = q.is_outdated
            if changed:
                existing.is_rectified = True
                existing.version = (existing.version or 1) + 1
                # Invalida gabarito em cache se a questão mudou
                existing.answer_key = q.answer_key
                existing.answer_fetched_at = now if q.answer_key else None
            existing.validation_status = q.validation_status
            existing.validation_issues_json = q.validation_issues
            existing.content_hash = q.content_hash
            await db.flush()
        return existing

    async def search_questions(
        self,
        db: AsyncSession,
        filters: CanonicalSearchFilters,
        *,
        provider_code: str = "api_das_questoes",
        feature_origin: str = "banco_questoes",
        user_id: Optional[UUID] = None,
        exam_id: Optional[UUID] = None,
        ssot_snapshot_id: Optional[UUID] = None,
    ) -> CanonicalPage:
        """Pesquisa paginada sob demanda com reserva de cota, coalescência e persistência em cache 30d."""
        adapter = self.get_adapter(provider_code)
        requested = False

        async def fetch():
            nonlocal requested
            cfg, _ = await check_and_reserve_capacity(
                db, provider_code, estimated_requests=1,
                estimated_questions=min(max(1, filters.size), 25), feature_origin=feature_origin,
            )
            requested = True
            return await adapter.search_questions(filters), cfg.cache_ttl_days

        coalesce_key = hashlib.sha256(
            json.dumps({"p": provider_code, "f": filters.__dict__}, sort_keys=True, default=str).encode()
        ).hexdigest()

        # QG-01: Ephemeral in-memory sequential dedup window (60s, bounded, no extra persistent retention)
        recent_cache = getattr(self, "_recent_search_pages", None)
        if recent_cache is None:
            recent_cache = {}
            self._recent_search_pages = recent_cache
        now_mono = time.monotonic()
        cached_entry = recent_cache.get(coalesce_key)
        if cached_entry is not None and cached_entry[0] > now_mono:
            # Reuso sequencial somente é autorizado após revalidar a admissão comercial
            # e as cotas aplicáveis (requisições e questões). Não há chamada externa
            # nem consumo de burst/quotas do provedor neste caminho.
            await check_and_reserve_capacity(
                db,
                provider_code,
                estimated_requests=1,
                estimated_questions=min(max(1, filters.size), 25),
                feature_origin=feature_origin,
                reserve_burst=False,
            )
            page, ttl = cached_entry[1], 0
            coalesced = True
        else:
            if cached_entry is not None:
                recent_cache.pop(coalesce_key, None)
            try:
                (page, ttl), coalesced = await request_coalescer.run(coalesce_key, fetch)
                if len(recent_cache) >= self.SEQUENTIAL_DEDUP_MAX_ENTRIES:
                    recent_cache.pop(next(iter(recent_cache)))
                recent_cache[coalesce_key] = (
                    time.monotonic() + self.SEQUENTIAL_DEDUP_TTL_SECONDS,
                    page,
                )
            except ProviderError as err:
                if not requested:  # Admission denied or another session made the request.
                    raise
                await record_provider_consumption(
                    db,
                    provider_code,
                    requests_delta=1,
                    failed_delta=1,
                    feature_origin=feature_origin,
                    quota_headers=err.quota_headers,
                    success=False,
                )
                await self._write_audit_log(
                    db,
                    provider_code=provider_code,
                    endpoint="/questoes",
                    query_params=filters.__dict__,
                    http_status=err.http_status,
                    requests_charged=1,
                    feature_origin=feature_origin,
                    user_id=user_id,
                    exam_id=exam_id,
                    ssot_snapshot_id=ssot_snapshot_id,
                    error_code=err.code,
                    error_message=err.message,
                    quota_headers=err.quota_headers,
                )
                await db.commit()
                raise

        # Persistir no cache técnico 30d
        if not coalesced:
            for q in page.items:
                await self._upsert_cache_question(db, q, ttl_days=ttl)

        q_charged = 0 if coalesced else len(page.items)
        r_charged = 0 if coalesced else 1
        await record_provider_consumption(
            db,
            provider_code,
            requests_delta=r_charged,
            questions_delta=q_charged,
            cache_hit_delta=1 if coalesced else 0,
            feature_origin=feature_origin,
            quota_headers=None if coalesced else page.quota_headers,
            success=True,
            latency_ms=page.latency_ms,
        )
        await self._write_audit_log(
            db,
            provider_code=provider_code,
            endpoint="/questoes",
            query_params=filters.__dict__,
            http_status=200,
            latency_ms=page.latency_ms,
            requests_charged=r_charged,
            questions_charged=q_charged,
            cache_hit=coalesced,
            feature_origin=feature_origin,
            user_id=user_id,
            exam_id=exam_id,
            ssot_snapshot_id=ssot_snapshot_id,
            quota_headers=page.quota_headers,
        )
        await db.commit()
        from dataclasses import replace
        visible = await db.scalars(select(ExternalQuestionCache).where(
            ExternalQuestionCache.provider_code == provider_code,
            ExternalQuestionCache.external_id.in_([item.external_id for item in page.items]), live_cache()))
        rows = {row.external_id: row for row in visible}
        return replace(page, items=[self._row_to_canonical(rows[item.external_id], cache_hit=coalesced)
                                   for item in page.items if item.external_id in rows])

    async def get_question_by_id(
        self,
        db: AsyncSession,
        external_id: int,
        *,
        provider_code: str = "api_das_questoes",
        feature_origin: str = "banco_questoes",
        user_id: Optional[UUID] = None,
    ) -> Optional[CanonicalQuestion]:
        """Recupera questão priorizando cache técnico válido (<= 30d) para economizar cota."""
        cfg = await ensure_provider_config(db, provider_code)
        if not cfg.is_enabled:
            raise ProviderError("provider_disabled", "Provedor indisponível.", 503)
        now = datetime.now(timezone.utc)
        cached = (
            await db.execute(
                select(ExternalQuestionCache).where(
                    ExternalQuestionCache.provider_code == provider_code,
                    ExternalQuestionCache.external_id == int(external_id),
                    ExternalQuestionCache.expires_at > now,
                )
            )
        ).scalar_one_or_none()
        if cached is not None and not await db.scalar(select(ExternalQuestionCache.id).where(
            ExternalQuestionCache.id == cached.id, live_cache()
        )):
            raise ProviderError("license_unavailable", "Questão indisponível.", 403)
        if cached is not None:
            await record_provider_consumption(
                db, provider_code, cache_hit_delta=1, feature_origin=feature_origin, success=True
            )
            await db.commit()
            return self._row_to_canonical(cached, cache_hit=True)

        adapter = self.get_adapter(provider_code)
        cfg, _ = await check_and_reserve_capacity(
            db, provider_code, estimated_requests=1, estimated_questions=1, feature_origin=feature_origin
        )
        t0 = time.perf_counter()
        try:
            q = await adapter.get_question_by_id(int(external_id))
        except ProviderError as err:
            await record_provider_consumption(
                db, provider_code, requests_delta=1, failed_delta=1, feature_origin=feature_origin, success=False
            )
            await self._write_audit_log(
                db,
                provider_code=provider_code,
                endpoint=f"/questoes/{external_id}",
                http_status=err.http_status,
                requests_charged=1,
                feature_origin=feature_origin,
                user_id=user_id,
                error_code=err.code,
                error_message=err.message,
            )
            await db.commit()
            raise

        latency_ms = int((time.perf_counter() - t0) * 1000)
        if q is not None:
            await self._upsert_cache_question(db, q, ttl_days=cfg.cache_ttl_days)
        await record_provider_consumption(
            db,
            provider_code,
            requests_delta=1,
            questions_delta=1 if q is not None else 0,
            feature_origin=feature_origin,
            success=True,
            latency_ms=latency_ms,
        )
        await self._write_audit_log(
            db,
            provider_code=provider_code,
            endpoint=f"/questoes/{external_id}",
            http_status=200 if q is not None else 404,
            latency_ms=latency_ms,
            requests_charged=1,
            questions_charged=1 if q is not None else 0,
            feature_origin=feature_origin,
            user_id=user_id,
        )
        await db.commit()
        if q is None:
            return None
        row = await db.scalar(select(ExternalQuestionCache).where(
            ExternalQuestionCache.provider_code == provider_code,
            ExternalQuestionCache.external_id == external_id, live_cache()))
        return self._row_to_canonical(row, cache_hit=False) if row else None

    async def get_answer_key_on_demand(
        self,
        db: AsyncSession,
        external_id: int,
        *,
        provider_code: str = "api_das_questoes",
        feature_origin: str = "correcao",
        user_id: Optional[UUID] = None,
    ) -> CanonicalAnswer:
        """
        Consulta gabarito sob demanda. Prioriza cache válido <= 30d (economia real de cota, pois
        cada chamada a /gabarito consome 1 requisição + 1 questão!).
        """
        cfg = await ensure_provider_config(db, provider_code)
        if not cfg.is_enabled:
            raise ProviderError("provider_disabled", "Provedor indisponível.", 503)
        now = datetime.now(timezone.utc)
        cached = (
            await db.execute(
                select(ExternalQuestionCache).where(
                    ExternalQuestionCache.provider_code == provider_code,
                    ExternalQuestionCache.external_id == int(external_id),
                    ExternalQuestionCache.expires_at > now,
                )
            )
        ).scalar_one_or_none()
        if cached is not None and not await db.scalar(select(ExternalQuestionCache.id).where(
            ExternalQuestionCache.id == cached.id, live_cache()
        )):
            raise ProviderError("license_unavailable", "Questão indisponível.", 403)
        if cached is not None and (cached.answer_key is not None or cached.answer_anulada is True):
            await record_provider_consumption(
                db, provider_code, cache_hit_delta=1, feature_origin=feature_origin, success=True
            )
            await db.commit()
            return CanonicalAnswer(
                provider_code=provider_code,
                external_id=int(external_id),
                answer_key=cached.answer_key,
                is_annulled=bool(cached.answer_anulada or cached.is_annulled),
                available=True,
                answer_origin=cached.answer_origin or "provider_gabarito_cache",
                cache_hit=True,
            )

        adapter = self.get_adapter(provider_code)
        await check_and_reserve_capacity(
            db, provider_code, estimated_requests=1, estimated_questions=1, feature_origin=feature_origin
        )
        t0 = time.perf_counter()
        try:
            ans = await adapter.get_answer_key(int(external_id))
        except ProviderError as err:
            await record_provider_consumption(
                db,
                provider_code,
                requests_delta=1,
                failed_delta=1,
                feature_origin=feature_origin,
                quota_headers=err.quota_headers,
                success=False,
            )
            await self._write_audit_log(
                db,
                provider_code=provider_code,
                endpoint=f"/questoes/{external_id}/gabarito",
                http_status=err.http_status,
                requests_charged=1,
                feature_origin=feature_origin,
                user_id=user_id,
                error_code=err.code,
                error_message=err.message,
                quota_headers=err.quota_headers,
            )
            await db.commit()
            raise

        latency_ms = int((time.perf_counter() - t0) * 1000)
        if cached is not None and ans.available:
            cached.answer_key = ans.answer_key
            cached.answer_anulada = ans.is_annulled
            cached.answer_fetched_at = now
            cached.answer_origin = ans.answer_origin
            if ans.is_annulled:
                cached.is_annulled = True

        q_charged = 1 if ans.available else 0
        await record_provider_consumption(
            db,
            provider_code,
            requests_delta=1,
            questions_delta=q_charged,
            gabaritos_delta=1 if ans.available else 0,
            feature_origin=feature_origin,
            quota_headers=ans.quota_headers,
            success=True,
            latency_ms=latency_ms,
        )
        await self._write_audit_log(
            db,
            provider_code=provider_code,
            endpoint=f"/questoes/{external_id}/gabarito",
            http_status=200 if ans.available else 404,
            latency_ms=latency_ms,
            requests_charged=1,
            questions_charged=q_charged,
            feature_origin=feature_origin,
            user_id=user_id,
            quota_headers=ans.quota_headers,
        )
        await db.commit()
        return ans

    async def count_questions(
        self,
        db: AsyncSession,
        filters: CanonicalSearchFilters,
        *,
        agrupar_por: Optional[str] = None,
        provider_code: str = "api_das_questoes",
        feature_origin: str = "raiox_banca",
        user_id: Optional[UUID] = None,
        exam_id: Optional[UUID] = None,
    ) -> CanonicalCountResult:
        """Contagem via /questoes/contagem (1 requisição, ZERO questões consumidas!)."""
        adapter = self.get_adapter(provider_code)
        await check_and_reserve_capacity(
            db, provider_code, estimated_requests=1, estimated_questions=0, feature_origin=feature_origin
        )
        try:
            res = await adapter.count_questions(filters, agrupar_por=agrupar_por)
        except ProviderError as err:
            await record_provider_consumption(
                db,
                provider_code,
                requests_delta=1,
                failed_delta=1,
                feature_origin=feature_origin,
                quota_headers=err.quota_headers,
                success=False,
            )
            await self._write_audit_log(
                db,
                provider_code=provider_code,
                endpoint="/questoes/contagem",
                query_params={**filters.__dict__, "agruparPor": agrupar_por},
                http_status=err.http_status,
                requests_charged=1,
                feature_origin=feature_origin,
                user_id=user_id,
                exam_id=exam_id,
                error_code=err.code,
                error_message=err.message,
                quota_headers=err.quota_headers,
            )
            await db.commit()
            raise

        await record_provider_consumption(
            db,
            provider_code,
            requests_delta=1,
            questions_delta=0,
            contagem_delta=1,
            feature_origin=feature_origin,
            quota_headers=res.quota_headers,
            success=True,
            latency_ms=res.latency_ms,
        )
        await self._write_audit_log(
            db,
            provider_code=provider_code,
            endpoint="/questoes/contagem",
            query_params={**filters.__dict__, "agruparPor": agrupar_por},
            http_status=200,
            latency_ms=res.latency_ms,
            requests_charged=1,
            questions_charged=0,
            feature_origin=feature_origin,
            user_id=user_id,
            exam_id=exam_id,
            quota_headers=res.quota_headers,
        )
        await db.commit()
        return res

    async def list_reference_cached(
        self,
        entity: str,
        *,
        provider_code: str = "api_das_questoes",
        ttl_seconds: int = 3600,
        **kwargs: Any,
    ) -> List[Dict[str, Any]]:
        """Lista catálogos abertos (bancas, matérias, instituições, cargos) com cache em memória (0 cota)."""
        cache_key = f"{provider_code}:{entity}:{json.dumps(kwargs, sort_keys=True)}"
        now = time.monotonic()
        cached = self._reference_mem_cache.get(cache_key)
        if cached and (now - cached[0]) < ttl_seconds:
            return cached[1]
        adapter = self.get_adapter(provider_code)
        data = await adapter.list_reference(entity, **kwargs)
        self._reference_mem_cache[cache_key] = (now, data)
        return data

    async def test_connection(
        self,
        db: AsyncSession,
        provider_code: str = "api_das_questoes",
        user_id: Optional[UUID] = None,
    ) -> ProviderHealthResult:
        """Executa teste real mínimo (0 questões consumidas) e atualiza telemetria no banco."""
        adapter = self.get_adapter(provider_code)
        metered = adapter.is_configured()
        if metered:
            cfg, _ = await check_and_reserve_capacity(db, provider_code, feature_origin="health_check")
        else:
            cfg = await ensure_provider_config(db, provider_code)
        res = await adapter.health_check()

        now = datetime.now(timezone.utc)
        cfg.last_health_check_at = now
        cfg.last_health_status = res.status
        cfg.last_health_latency_ms = res.latency_ms

        if metered:
            await record_provider_consumption(
                db,
                provider_code,
                requests_delta=1,
                questions_delta=0,
                contagem_delta=1,
                feature_origin="health_check",
                quota_headers=res.quota_headers,
                success=res.authenticated,
                failed_delta=int(not res.authenticated),
                latency_ms=res.latency_ms,
            )
        await self._write_audit_log(
            db,
            provider_code=provider_code,
            endpoint="/questoes/contagem" if metered else "/bancas/em-uso",
            http_status=200 if res.reachable else 503,
            latency_ms=res.latency_ms,
            requests_charged=int(metered),
            questions_charged=0,
            feature_origin="health_check",
            user_id=user_id,
            error_code=None if res.status == "healthy" else res.status,
            error_message=None if res.status == "healthy" else res.message,
            quota_headers=res.quota_headers,
        )
        await db.commit()
        return res

    async def get_provider_dashboard(
        self,
        db: AsyncSession,
        provider_code: str = "api_das_questoes",
    ) -> Dict[str, Any]:
        """Payload completo e honesto para o MOY Control Center (Acervo & Conhecimento -> Provedores de Questões)."""
        cfg = await ensure_provider_config(db, provider_code)
        cycle = await ensure_current_quota_cycle(db, provider_code, cfg)
        cache_stats = await get_cache_lifecycle_stats(db, provider_code)

        # Estatísticas reais de auditoria
        audit_agg = (
            await db.execute(
                select(
                    func.count(QuestionProviderAuditLog.id),
                    func.avg(QuestionProviderAuditLog.latency_ms),
                    func.count(QuestionProviderAuditLog.id).filter(
                        QuestionProviderAuditLog.http_status.between(200, 299)
                    ),
                    func.count(QuestionProviderAuditLog.id).filter(
                        QuestionProviderAuditLog.error_code.is_not(None)
                    ),
                ).where(QuestionProviderAuditLog.provider_code == provider_code)
            )
        ).one()
        total_calls = int(audit_agg[0] or 0)
        avg_latency = round(float(audit_agg[1]), 1) if audit_agg[1] is not None else None
        success_calls = int(audit_agg[2] or 0)
        error_calls = int(audit_agg[3] or 0)
        success_rate = round((success_calls / total_calls) * 100.0, 2) if total_calls > 0 else None

        authorial_count = int(
            (
                await db.execute(
                    select(func.count(AuthorialQuestionSyncRegistry.id)).where(
                        AuthorialQuestionSyncRegistry.provider_code == provider_code
                    )
                )
            ).scalar_one()
        )
        contestations_open = int(
            (
                await db.execute(
                    select(func.count(QuestionContestation.id)).where(
                        QuestionContestation.provider_code == provider_code,
                        QuestionContestation.status.in_(["open", "quarantined"]),
                    )
                )
            ).scalar_one()
        )
        mappings_count = int(
            (
                await db.execute(
                    select(func.count(TaxonomyProviderMapping.id)).where(
                        TaxonomyProviderMapping.provider_code == provider_code
                    )
                )
            ).scalar_one()
        )

        # Métricas financeiras honestas (sem fabricar pagamento realizado!)
        monthly_cost = float(cfg.monthly_cost_brl)
        annual_cost = float(cfg.annual_cost_brl)
        req_used = cycle.local_requests_used
        q_used = cycle.local_questions_delivered
        cost_per_req = round(monthly_cost / req_used, 6) if req_used > 0 else None
        cost_per_q = round(monthly_cost / q_used, 6) if q_used > 0 else None
        idle_req_pct = round(max(0.0, (1.0 - (req_used / max(1, cfg.monthly_request_limit))) * 100.0), 2)
        idle_q_pct = round(max(0.0, (1.0 - (q_used / max(1, cfg.monthly_question_limit))) * 100.0), 2)

        key_status = mask_api_key_status(settings.API_DAS_QUESTOES_API_KEY)

        # Reconhecimento dinâmico de plano ativo vs contratado (período experimental TESTE -> transição automática para PRO)
        contracted_plan = (cfg.plan_name or "PRO").upper()
        recognized_plan = (cfg.last_official_plan or "").upper() or None
        is_trial_period = recognized_plan == "TESTE" and contracted_plan == "PRO"
        has_unexpected_alteration = (
            recognized_plan is not None
            and recognized_plan != contracted_plan
            and not is_trial_period
        )
        status_notes: List[str] = []
        if is_trial_period:
            status_notes.append(
                "Conta em período experimental de 7 dias (TESTE); transição para PRO ocorrerá automaticamente sem alteração de código ou reinício."
            )
        elif has_unexpected_alteration:
            status_notes.append(
                f"Alteração contratual detectada: plano ativo ({recognized_plan}) difere do contratado ({contracted_plan})."
            )

        # Consumo oficial mensal e diário + reconciliação de chamadas realizadas fora do Gateway
        official_monthly_q_used = (
            max(0, cycle.official_questions_limit - cycle.official_questions_remaining)
            if (cycle.official_questions_limit is not None and cycle.official_questions_remaining is not None)
            else None
        )
        official_daily_q_used = (
            max(0, cycle.official_daily_questions_limit - cycle.official_daily_questions_remaining)
            if (cycle.official_daily_questions_limit is not None and cycle.official_daily_questions_remaining is not None)
            else None
        )
        external_untracked_q = (
            max(0, official_monthly_q_used - cycle.local_questions_delivered)
            if official_monthly_q_used is not None
            else None
        )
        effective_monthly_q_limit = min(
            v for v in (cfg.monthly_question_limit, cycle.official_questions_limit) if v is not None
        )
        effective_monthly_req_limit = min(
            v for v in (cfg.monthly_request_limit, cycle.official_requests_limit) if v is not None
        )

        if is_trial_period:
            situation_label = "período experimental"
            homolog_label = "CONECTIVIDADE E AUTENTICAÇÃO APROVADAS — PERÍODO EXPERIMENTAL ATIVO (TRANSIÇÃO AUTOMÁTICA PARA PRO)"
        elif recognized_plan == contracted_plan:
            situation_label = "plano Pro ativo"
            homolog_label = "HOMOLOGADO (PLANO PRO ATIVO)"
        elif has_unexpected_alteration:
            situation_label = "alteração contratual detectada"
            homolog_label = "ALTERAÇÃO CONTRATUAL DETECTADA"
        else:
            situation_label = "aguardando sincronização autenticada"
            homolog_label = "PENDENTE DE SINCRONIZAÇÃO"

        return {
            "provider_code": cfg.provider_code,
            "display_name": cfg.display_name,
            "base_url": cfg.base_url,
            "plan_name": contracted_plan,
            "is_enabled": cfg.is_enabled,
            "contractual_status": {
                "contracted_plan": contracted_plan,
                "official_recognized_plan": recognized_plan,
                "is_trial_period": is_trial_period,
                "has_unexpected_alteration": has_unexpected_alteration,
                "situation": situation_label,
                "expected_activation_date": None,  # Nunca inventar data/horário exato sem confirmação oficial do painel
                "homologation_classification": homolog_label,
                "notes": status_notes,
                "plan_transition_history": list((cfg.license_policy_json or {}).get("plan_transition_history") or []),
                "last_synced_at": cfg.last_official_synced_at.isoformat() if cfg.last_official_synced_at else None,
            },
            "credential": {
                "env_var": "API_DAS_QUESTOES_API_KEY",
                "configured": key_status["configured"],
                "masked_preview": key_status["masked_preview"],
                "backend_only": True,
            },
            "connection": {
                "status": cfg.last_health_status,
                "last_checked_at": cfg.last_health_check_at.isoformat() if cfg.last_health_check_at else None,
                "last_latency_ms": cfg.last_health_latency_ms,
                "circuit_breaker_state": cfg.circuit_breaker_state,
                "consecutive_failures": cfg.consecutive_failures,
            },
            "quotas": {
                "cycle_key": cycle.cycle_key,
                "cycle_start_at": cycle.cycle_start_at.isoformat(),
                "cycle_end_at": cycle.cycle_end_at.isoformat(),
                "renewal_cycle_day": cfg.renewal_cycle_day,
                "renewal_cycle_notes": cfg.renewal_cycle_notes,
                "contracted_limits": {
                    "monthly_requests": cfg.monthly_request_limit,
                    "monthly_questions": cfg.monthly_question_limit,
                    "rate_limit_per_min": cfg.rate_limit_per_min,
                },
                "effective_operational_limits": {
                    "monthly_requests": effective_monthly_req_limit,
                    "monthly_questions": effective_monthly_q_limit,
                    "daily_questions": cycle.official_daily_questions_limit,
                    "provisional_homolog_requests": cfg.homolog_request_budget if cfg.enforce_homolog_budget else None,
                    "provisional_homolog_questions": cfg.homolog_question_budget if cfg.enforce_homolog_budget else None,
                    "rule": "Sempre aplicada a condição mais restritiva entre contrato, cabeçalhos oficiais e orçamento de homologação.",
                },
                "homologation_safety_budget": {
                    "enforced": cfg.enforce_homolog_budget,
                    "max_requests": cfg.homolog_request_budget,
                    "max_questions": cfg.homolog_question_budget,
                },
                "official_provider_headers": {
                    "available": cycle.official_synced_at is not None,
                    "synced_at": cycle.official_synced_at.isoformat() if cycle.official_synced_at else None,
                    "plan": cfg.last_official_plan,
                    "requests_limit": cycle.official_requests_limit,
                    "requests_remaining": cycle.official_requests_remaining,
                    "requests_header_status": (
                        "disponivel" if cycle.official_requests_limit is not None else "nao_disponibilizada_pelo_fornecedor"
                    ),
                    "questions_limit": cycle.official_questions_limit,
                    "questions_remaining": cycle.official_questions_remaining,
                    "questions_monthly_used_official": official_monthly_q_used,
                    "daily_questions_limit": cycle.official_daily_questions_limit,
                    "daily_questions_remaining": cycle.official_daily_questions_remaining,
                    "daily_questions_used_official": official_daily_q_used,
                },
                "reconciliation": {
                    "gateway_questions_delivered": cycle.local_questions_delivered,
                    "official_monthly_questions_used": official_monthly_q_used,
                    "external_untracked_questions": external_untracked_q,
                },
                "local_ledger_estimate": {
                    "requests_used": cycle.local_requests_used,
                    "requests_remaining_estimate": max(0, effective_monthly_req_limit - cycle.local_requests_used),
                    "questions_delivered": cycle.local_questions_delivered,
                    "questions_remaining_estimate": max(0, effective_monthly_q_limit - cycle.local_questions_delivered),
                    "gabaritos_fetched": cycle.local_gabaritos_fetched,
                    "contagem_calls": cycle.local_contagem_calls,
                    "report_calls": cycle.local_report_calls,
                    "failed_requests": cycle.local_failed_requests,
                    "cache_hits": cycle.local_cache_hits,
                },
                "usage_by_feature": cycle.usage_by_feature_json or {},
                "alert_thresholds_pct": cfg.alert_thresholds_json or [50, 75, 90, 95],
                "triggered_alerts": cycle.triggered_alerts_json or [],
            },
            "cache_lifecycle": cache_stats,
            "observability": {
                "total_audit_calls": total_calls,
                "avg_latency_ms": avg_latency,
                "success_rate_pct": success_rate,
                "error_calls": error_calls,
            },
            "governance": {
                "authorial_registered_count": authorial_count,
                "authorial_write_mode": "moy_primary_plus_panel_export",
                "contestations_open_count": contestations_open,
                "taxonomy_mappings_count": mappings_count,
            },
            "financial": {
                "contracted_monthly_brl": monthly_cost,
                "contracted_annual_brl": annual_cost,
                "projected_cycle_expense_brl": float(cycle.projected_expense_brl),
                "paid_cycle_expense_brl": float(cycle.paid_expense_brl) if cycle.paid_expense_brl is not None else None,
                "payment_recorded": cycle.paid_expense_brl is not None,
                "cost_per_request_brl": cost_per_req,
                "cost_per_question_brl": cost_per_q,
                "idle_request_capacity_pct": idle_req_pct,
                "idle_question_capacity_pct": idle_q_pct,
            },
            "license": {
                "url": cfg.license_url,
                "policy": cfg.license_policy_json or API_DAS_QUESTOES_PRO_LICENSE.to_dict(),
                "cache_ttl_days_configured": cfg.cache_ttl_days,
                "compliant": cache_stats["compliant"] and cfg.cache_ttl_days <= 30,
            },
        }

    def _row_to_canonical(self, row: ExternalQuestionCache, cache_hit: bool = True) -> CanonicalQuestion:
        opts = [
            CanonicalOption(
                key=str(o.get("key", "")),
                text_html_sanitized=str(o.get("text", "")),
                text_plain=str(o.get("text_plain") or o.get("text") or ""),
            )
            for o in (row.options_json or [])
        ]
        return CanonicalQuestion(
            provider_code=row.provider_code,
            external_id=int(row.external_id),
            source_code=row.source_code,
            origin_classification=ContentOrigin(row.origin_classification),
            is_officially_verified=bool(row.is_officially_verified),
            statement_html_raw=row.statement_html_raw,
            statement_html_sanitized=row.statement_html_sanitized,
            statement_text_plain=row.statement_text_plain,
            options=opts,
            question_format=row.question_format,
            base_text_id=row.base_text_id,
            base_text_title=row.base_text_title,
            base_text_html_sanitized=row.base_text_html_sanitized,
            base_text_source=row.base_text_source,
            base_text_image_url=row.base_text_image_url,
            image_url=row.image_url,
            has_table=row.has_table,
            has_assertions=row.has_assertions,
            board_external_id=row.board_external_id,
            board_name=row.board_name,
            institution_external_id=row.institution_external_id,
            institution_name=row.institution_name,
            exam_name=row.exam_name,
            year=row.year,
            job_names=list(row.job_names_json or []),
            level=row.level,
            difficulty=row.difficulty,
            subject_external_id=row.subject_external_id,
            subject_name=row.subject_name,
            topic_external_id=row.topic_external_id,
            topic_name=row.topic_name,
            area_name=row.area_name,
            scope_name=row.scope_name,
            is_annulled=row.is_annulled,
            is_outdated=row.is_outdated,
            is_rectified=row.is_rectified,
            answer_key=row.answer_key,
            answer_origin=row.answer_origin,
            content_hash=row.content_hash,
            validation_status=row.validation_status,
            validation_issues=list(row.validation_issues_json or []),
            fetched_at=row.fetched_at,
            expires_at=row.expires_at,
            cache_hit=cache_hit,
        )


question_gateway_service = MoyQuestionGatewayService()
