"""Adaptador real para a API das Questões Pro (https://api.apidasquestoes.com.br/api/v1 e /v2)."""

from __future__ import annotations

import asyncio
import random
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import settings
from app.services.question_gateway.base import (
    CanonicalAnswer,
    CanonicalCountGroup,
    CanonicalCountResult,
    CanonicalOption,
    CanonicalPage,
    CanonicalQuestion,
    CanonicalSearchFilters,
    ContentOrigin,
    LicensePolicy,
    ProviderError,
    ProviderHealthResult,
    QuestionProviderAdapter,
    QuotaHeaderSnapshot,
)
from app.services.question_gateway.license_guard import (
    API_DAS_QUESTOES_PRO_LICENSE,
    compute_licensed_expiry,
)
from app.services.question_gateway.sanitizer import (
    is_safe_external_image_url,
    sanitize_external_html,
    sanitize_secret,
)
from app.services.question_gateway.validator import (
    compute_canonical_content_hash,
    infer_question_format,
    validate_canonical_question,
)

# Endpoints de referência abertos (não exigem X-Api-Key e não descontam cota de questões)
OPEN_REFERENCE_ENDPOINTS: Dict[str, str] = {
    "bancas": "/bancas",
    "bancas_em_uso": "/bancas/em-uso",
    "materias": "/materias",
    "instituicoes": "/instituicoes",
    "areas": "/areas",
    "ambitos": "/ambitos",
    "cargos": "/questoes/cargos",
    "carreiras": "/carreiras",
    "escolaridades": "/escolaridades",
    "profissoes": "/profissoes",
}

MAX_PAGE_SIZE = 25
NON_RETRYABLE_STATUSES = {400, 401, 402, 403, 404, 422}


def _parse_int(val: Optional[str]) -> Optional[int]:
    if val is None:
        return None
    try:
        return int(str(val).strip())
    except (ValueError, TypeError):
        return None


def _parse_quota_headers(headers: httpx.Headers) -> QuotaHeaderSnapshot:
    return QuotaHeaderSnapshot(
        official_plan=(headers.get("X-Plano") or headers.get("x-plano") or None),
        requests_limit=_parse_int(headers.get("X-RateLimit-Limit")),
        requests_remaining=_parse_int(headers.get("X-RateLimit-Remaining")),
        questions_limit=_parse_int(headers.get("X-Quota-Questoes-Limite")),
        questions_remaining=_parse_int(headers.get("X-Quota-Questoes-Restantes")),
        daily_questions_limit=_parse_int(headers.get("X-Quota-Questoes-Dia-Limite")),
        daily_questions_remaining=_parse_int(headers.get("X-Quota-Questoes-Dia-Restantes")),
        retry_after_seconds=_parse_int(headers.get("Retry-After")),
    )


def _join_csv(values: Optional[List[Any]]) -> Optional[str]:
    if not values:
        return None
    cleaned = [str(v).strip() for v in values if v is not None and str(v).strip() != ""]
    return ",".join(cleaned) if cleaned else None


class ApiDasQuestoesAdapter(QuestionProviderAdapter):
    """Cliente assíncrono real da API das Questões Pro com sanitização, normalização e resiliência."""

    provider_code = "api_das_questoes"
    display_name = "API das Questões"

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        v2_base_url: Optional[str] = None,
        timeout_seconds: Optional[float] = None,
        max_retries: int = 2,
    ) -> None:
        self._api_key = (api_key if api_key is not None else settings.API_DAS_QUESTOES_API_KEY).strip()
        self._base_url = (base_url or settings.API_DAS_QUESTOES_BASE_URL).rstrip("/")
        self._v2_base_url = (v2_base_url or settings.API_DAS_QUESTOES_V2_BASE_URL).rstrip("/")
        self._timeout = float(timeout_seconds or settings.API_DAS_QUESTOES_TIMEOUT_SECONDS)
        self._max_retries = max(0, min(max_retries, 3))

    def is_configured(self) -> bool:
        return bool(self._api_key)

    def get_license_policy(self) -> LicensePolicy:
        return API_DAS_QUESTOES_PRO_LICENSE

    def _build_headers(self, require_auth: bool = True) -> Dict[str, str]:
        headers = {
            "Accept": "application/json",
            "User-Agent": "MOY-Question-Gateway/1.0 (https://moy.ia.br)",
        }
        if require_auth:
            if not self._api_key:
                raise ProviderError(
                    code="api_key_not_configured",
                    message="API_DAS_QUESTOES_API_KEY não configurada no backend.",
                    http_status=503,
                    retryable=False,
                )
            headers["X-Api-Key"] = self._api_key
        return headers

    async def _request(
        self,
        method: str,
        path: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        json_body: Optional[Dict[str, Any]] = None,
        require_auth: bool = True,
        use_v2: bool = False,
    ) -> Tuple[Any, int, int, QuotaHeaderSnapshot]:
        base = self._v2_base_url if use_v2 else self._base_url
        url = f"{base}{path}"
        headers = self._build_headers(require_auth=require_auth)
        clean_params = {k: v for k, v in (params or {}).items() if v is not None}

        last_err: Optional[ProviderError] = None
        for attempt in range(self._max_retries + 1):
            t0 = time.perf_counter()
            try:
                async with httpx.AsyncClient(timeout=self._timeout) as client:
                    resp = await client.request(
                        method=method,
                        url=url,
                        params=clean_params or None,
                        json=json_body,
                        headers=headers,
                    )
                latency_ms = int((time.perf_counter() - t0) * 1000)
                q_headers = _parse_quota_headers(resp.headers)

                if 200 <= resp.status_code < 300:
                    data = resp.json() if resp.content else None
                    return data, resp.status_code, latency_ms, q_headers

                err_msg = self._extract_error_message(resp)
                if resp.status_code == 401:
                    raise ProviderError("auth_invalid_key", err_msg, 401, retryable=False, quota_headers=q_headers)
                if resp.status_code == 402:
                    raise ProviderError("subscription_required", err_msg, 402, retryable=False, quota_headers=q_headers)
                if resp.status_code == 403:
                    raise ProviderError("account_or_origin_forbidden", err_msg, 403, retryable=False, quota_headers=q_headers)
                if resp.status_code == 404:
                    raise ProviderError("not_found", err_msg, 404, retryable=False, quota_headers=q_headers)
                if resp.status_code == 422:
                    raise ProviderError("validation_error", err_msg, 422, retryable=False, quota_headers=q_headers)
                if resp.status_code == 429:
                    retry_after = q_headers.retry_after_seconds
                    # Só tenta retry automático se for rajada curta (Retry-After <= 5s) e não cota mensal
                    is_burst = retry_after is not None and retry_after <= 5
                    last_err = ProviderError(
                        "rate_or_quota_limit",
                        err_msg,
                        429,
                        retryable=is_burst,
                        retry_after=retry_after,
                        quota_headers=q_headers,
                    )
                    if is_burst and attempt < self._max_retries:
                        await asyncio.sleep(retry_after + random.uniform(0.1, 0.4))
                        continue
                    raise last_err

                if resp.status_code >= 500:
                    last_err = ProviderError(
                        f"provider_http_{resp.status_code}",
                        err_msg,
                        resp.status_code,
                        retryable=True,
                        quota_headers=q_headers,
                    )
                    if attempt < self._max_retries:
                        await asyncio.sleep((0.4 * (2**attempt)) + random.uniform(0.05, 0.25))
                        continue
                    raise last_err

                raise ProviderError(
                    f"provider_http_{resp.status_code}",
                    err_msg,
                    resp.status_code,
                    retryable=False,
                    quota_headers=q_headers,
                )

            except ProviderError:
                raise
            except httpx.TimeoutException:
                last_err = ProviderError(
                    "provider_timeout",
                    f"Timeout ({self._timeout}s) ao consultar provedor externo.",
                    http_status=504,
                    retryable=True,
                )
            except httpx.ConnectError as exc:
                last_err = ProviderError(
                    "provider_connection_error",
                    sanitize_secret(f"Falha de conexão/DNS com provedor externo: {exc}", self._api_key),
                    http_status=502,
                    retryable=True,
                )
            except ValueError as exc:
                raise ProviderError(
                    "invalid_json_response",
                    sanitize_secret(f"Resposta JSON inválida do provedor externo: {exc}", self._api_key),
                    http_status=502,
                    retryable=False,
                )
            except Exception as exc:
                raise ProviderError(
                    "unexpected_provider_error",
                    sanitize_secret(f"Erro inesperado na comunicação com provedor: {exc}", self._api_key),
                    http_status=502,
                    retryable=False,
                )

            if attempt < self._max_retries:
                await asyncio.sleep((0.4 * (2**attempt)) + random.uniform(0.05, 0.25))

        assert last_err is not None
        raise last_err

    def _extract_error_message(self, resp: httpx.Response) -> str:
        try:
            body = resp.json()
            if isinstance(body, dict):
                msg = body.get("message") or body.get("error") or str(body)
                return sanitize_secret(str(msg), self._api_key)[:400]
        except Exception:
            pass
        return sanitize_secret(f"HTTP {resp.status_code} do provedor externo", self._api_key)

    def _normalize_question(
        self,
        raw: Dict[str, Any],
        *,
        origin_hint: Optional[str] = None,
    ) -> CanonicalQuestion:
        now = datetime.now(timezone.utc)
        raw_stmt = str(raw.get("enunciado") or "")
        stmt_html, stmt_plain, stmt_has_table = sanitize_external_html(raw_stmt)

        raw_tb = raw.get("textoBase") or {}
        tb_id = raw_tb.get("id")
        tb_title = raw_tb.get("titulo")
        tb_html, _, tb_has_table = sanitize_external_html(raw_tb.get("texto"))
        tb_src_html, tb_src_plain, _ = sanitize_external_html(raw_tb.get("fonte"))
        tb_img = raw_tb.get("imagemUrl") if is_safe_external_image_url(raw_tb.get("imagemUrl")) else None

        certo_errado = bool(raw.get("certoOuErrado", False))
        raw_opts = raw.get("options") or []
        options: List[CanonicalOption] = []
        opt_has_table = False
        if certo_errado and not raw_opts:
            options = [
                CanonicalOption(key="certo", text_html_sanitized="<p>Certo</p>", text_plain="Certo"),
                CanonicalOption(key="errado", text_html_sanitized="<p>Errado</p>", text_plain="Errado"),
            ]
        else:
            for item in raw_opts:
                key = str(item.get("key") or "").strip().lower()
                opt_html, opt_plain, has_t = sanitize_external_html(item.get("text"))
                opt_has_table = opt_has_table or has_t
                if key:
                    options.append(CanonicalOption(key=key, text_html_sanitized=opt_html, text_plain=opt_plain))

        q_format, has_assertions = infer_question_format(certo_errado, len(options), stmt_plain)
        img_url = raw.get("imagemUrl") if is_safe_external_image_url(raw.get("imagemUrl")) else None

        banca = raw.get("banca") or {}
        inst = raw.get("instituicao") or {}
        mat = raw.get("materia") or {}
        top = raw.get("topico") or {}
        area = raw.get("area") or {}
        ambito = raw.get("ambito") or {}

        cargos_nomes: List[str] = []
        if isinstance(raw.get("cargosNomes"), list):
            cargos_nomes = [str(c).strip() for c in raw["cargosNomes"] if str(c).strip()]
        elif raw.get("cargo"):
            cargos_nomes = [str(raw["cargo"]).strip()]

        origin = (
            ContentOrigin.EXTERNAL_AUTHORIAL_SYNCED
            if origin_hint == "proprias"
            else ContentOrigin.EXTERNAL_COMMERCIAL
        )

        # Se a chave for legada e eventualmente vier resposta, preservamos sem assumir obrigatoriedade
        raw_answer = raw.get("resposta")
        answer_key = str(raw_answer).strip().lower() if raw_answer not in (None, "") else None

        content_hash = compute_canonical_content_hash(stmt_plain, [o.text_plain for o in options])

        cq = CanonicalQuestion(
            provider_code=self.provider_code,
            external_id=int(raw["id"]),
            source_code=str(raw.get("externalId")) if raw.get("externalId") else None,
            origin_classification=origin,
            is_officially_verified=False,  # Regra absoluta Seção 8: fornecedor comercial != confirmação oficial
            statement_html_raw=raw_stmt,
            statement_html_sanitized=stmt_html,
            statement_text_plain=stmt_plain,
            options=options,
            question_format=q_format,
            base_text_id=int(tb_id) if tb_id is not None else None,
            base_text_title=str(tb_title) if tb_title else None,
            base_text_html_sanitized=tb_html or None,
            base_text_source=tb_src_plain or tb_src_html or None,
            base_text_image_url=tb_img,
            image_url=img_url,
            has_table=stmt_has_table or tb_has_table or opt_has_table,
            has_assertions=has_assertions,
            board_external_id=int(banca["id"]) if banca.get("id") is not None else None,
            board_name=str(banca["nome"]) if banca.get("nome") else None,
            institution_external_id=int(inst["id"]) if inst.get("id") is not None else None,
            institution_name=str(inst["nome"]) if inst.get("nome") else None,
            exam_name=str(raw.get("nomeProva")) if raw.get("nomeProva") else None,
            year=int(raw["ano"]) if raw.get("ano") is not None else None,
            job_names=cargos_nomes,
            level=str(raw.get("nivel")) if raw.get("nivel") else None,
            difficulty=str(raw.get("dificuldade")) if raw.get("dificuldade") else None,
            subject_external_id=int(mat["id"]) if mat.get("id") is not None else None,
            subject_name=str(mat["nome"]) if mat.get("nome") else None,
            topic_external_id=int(top["id"]) if top.get("id") is not None else None,
            topic_name=str(top["nome"]) if top.get("nome") else None,
            area_name=str(area["nome"]) if area.get("nome") else None,
            scope_name=str(ambito["nome"]) if ambito.get("nome") else None,
            is_annulled=bool(raw.get("anulada", False)),
            is_outdated=bool(raw.get("desatualizada", False)),
            is_rectified=False,
            answer_key=answer_key,
            answer_origin="provider_listing_legacy" if answer_key else None,
            content_hash=content_hash,
            fetched_at=now,
            expires_at=compute_licensed_expiry(now, settings.API_DAS_QUESTOES_CACHE_TTL_DAYS),
            cache_hit=False,
        )
        v_status, v_issues = validate_canonical_question(cq)
        cq.validation_status = v_status
        cq.validation_issues = v_issues
        return cq

    def _filters_to_params(self, f: CanonicalSearchFilters, *, for_count: bool = False) -> Dict[str, Any]:
        params: Dict[str, Any] = {
            "materiaId": _join_csv(f.materia_ids),
            "bancaId": _join_csv(f.banca_ids),
            "instituicaoId": _join_csv(f.instituicao_ids),
            "topicoId": _join_csv(f.topico_ids),
            "areaId": _join_csv(f.area_ids),
            "ambitoId": _join_csv(f.ambito_ids),
            "cargoId": _join_csv(f.cargo_ids),
            "provaId": _join_csv(f.prova_ids),
            "ano": _join_csv(f.anos),
            "dificuldade": _join_csv(f.dificuldades),
            "nivel": _join_csv(f.niveis),
            "certoOuErrado": str(f.certo_ou_errado).lower() if f.certo_ou_errado is not None else None,
            "anulada": str(f.anulada).lower() if f.anulada is not None else None,
            "desatualizada": str(f.desatualizada).lower() if f.desatualizada is not None else None,
            "cargo": f.cargo.strip() if f.cargo else None,
            "carreiraId": _join_csv(f.carreira_ids),
            "escolaridadeId": _join_csv(f.escolaridade_ids),
            "profissaoId": _join_csv(f.profissao_ids),
            "origem": f.origem if f.origem in {"acervo", "proprias", "todas"} else None,
        }
        if not for_count:
            params["page"] = max(0, int(f.page))
            params["size"] = max(1, min(int(f.size), MAX_PAGE_SIZE))
            if f.sort:
                params["sort"] = f.sort
            if f.seed is not None:
                params["seed"] = int(f.seed)
            if f.q:
                params["q"] = f.q.strip()
            if f.external_ids:
                params["externalId"] = _join_csv(f.external_ids)
        return {k: v for k, v in params.items() if v is not None}

    async def search_questions(self, filters: CanonicalSearchFilters) -> CanonicalPage:
        params = self._filters_to_params(filters, for_count=False)
        data, _, latency_ms, q_headers = await self._request("GET", "/questoes", params=params, require_auth=True)
        content = data.get("content") or [] if isinstance(data, dict) else []
        items = [self._normalize_question(row, origin_hint=filters.origem) for row in content]
        return CanonicalPage(
            items=items,
            page=int(data.get("page", filters.page)) if isinstance(data, dict) else filters.page,
            size=int(data.get("size", len(items))) if isinstance(data, dict) else len(items),
            total_elements=int(data.get("totalElements", len(items))) if isinstance(data, dict) else len(items),
            total_pages=int(data.get("totalPages", 1)) if isinstance(data, dict) else 1,
            first=bool(data.get("first", True)) if isinstance(data, dict) else True,
            last=bool(data.get("last", True)) if isinstance(data, dict) else True,
            quota_headers=q_headers,
            latency_ms=latency_ms,
            cache_hit=False,
        )

    async def get_question_by_id(self, external_id: int) -> Optional[CanonicalQuestion]:
        try:
            data, _, _, _ = await self._request("GET", f"/questoes/{int(external_id)}", require_auth=True)
        except ProviderError as err:
            if err.http_status == 404:
                return None
            raise
        if not isinstance(data, dict):
            return None
        return self._normalize_question(data)

    async def get_answer_key(self, external_id: int) -> CanonicalAnswer:
        """
        Consulta sob demanda GET /api/v1/questoes/{id}/gabarito.
        IMPORTANTE: conta 1 requisição + 1 questão na cota mensal.
        """
        try:
            data, _, _, q_headers = await self._request(
                "GET", f"/questoes/{int(external_id)}/gabarito", require_auth=True
            )
        except ProviderError as err:
            if err.http_status == 404:
                return CanonicalAnswer(
                    provider_code=self.provider_code,
                    external_id=int(external_id),
                    answer_key=None,
                    is_annulled=False,
                    available=False,
                    quota_headers=err.quota_headers,
                )
            raise

        anulada = bool(data.get("anulada", False)) if isinstance(data, dict) else False
        raw_resp = data.get("resposta") if isinstance(data, dict) else None
        ans = str(raw_resp).strip().lower() if raw_resp not in (None, "") else None
        return CanonicalAnswer(
            provider_code=self.provider_code,
            external_id=int(external_id),
            answer_key=ans,
            is_annulled=anulada,
            available=True,
            answer_origin="provider_gabarito_api",
            cache_hit=False,
            quota_headers=q_headers,
        )

    async def count_questions(
        self,
        filters: CanonicalSearchFilters,
        agrupar_por: Optional[str] = None,
    ) -> CanonicalCountResult:
        """
        GET /api/v1/questoes/contagem — conta 1 requisição e ZERO questões entregues!
        Ideal para Raio-X da Banca, diagnóstico de cobertura e validações de saúde.
        """
        params = self._filters_to_params(filters, for_count=True)
        if agrupar_por in {"materia", "topico", "prova", "exame", "banca", "cargo", "ano"}:
            params["agruparPor"] = agrupar_por
        data, _, latency_ms, q_headers = await self._request(
            "GET", "/questoes/contagem", params=params, require_auth=True
        )
        grupos_raw = (data.get("grupos") or []) if isinstance(data, dict) else []
        grupos = [
            CanonicalCountGroup(
                id=int(g["id"]) if g.get("id") is not None else None,
                nome=str(g.get("nome") or ""),
                detalhe=str(g["detalhe"]) if g.get("detalhe") else None,
                total=int(g.get("total", 0)),
            )
            for g in grupos_raw
        ]
        return CanonicalCountResult(
            total=int(data.get("total", 0)) if isinstance(data, dict) else 0,
            agrupado_por=data.get("agrupadoPor") if isinstance(data, dict) else None,
            grupos=grupos,
            quota_headers=q_headers,
            latency_ms=latency_ms,
        )

    async def report_question(
        self,
        external_id: int,
        mal_formatada: bool = False,
        anulada: bool = False,
        descricao: Optional[str] = None,
    ) -> Dict[str, Any]:
        payload: Dict[str, Any] = {}
        if mal_formatada:
            payload["malFormatada"] = True
        if anulada:
            payload["anulada"] = True
        if descricao and descricao.strip():
            payload["descricao"] = descricao.strip()[:2000]
        if not payload:
            raise ProviderError("empty_report", "Informe malFormatada, anulada ou descricao.", 422, retryable=False)

        data, status_code, latency_ms, q_headers = await self._request(
            "POST", f"/questoes/{int(external_id)}/reportes", json_body=payload, require_auth=True
        )
        return {
            "report": data,
            "http_status": status_code,
            "latency_ms": latency_ms,
            "quota_headers": q_headers,
        }

    async def list_reference(self, entity: str, **kwargs: Any) -> List[Dict[str, Any]]:
        if entity == "topicos":
            materia_id = kwargs.get("materia_id")
            if not materia_id:
                raise ProviderError("missing_materia_id", "materia_id é obrigatório para listar tópicos.", 400)
            params = {"formato": kwargs["formato"]} if kwargs.get("formato") else None
            data, _, _, _ = await self._request(
                "GET", f"/materias/{int(materia_id)}/topicos", params=params, require_auth=False
            )
            return data if isinstance(data, list) else [data] if isinstance(data, dict) else []

        path = OPEN_REFERENCE_ENDPOINTS.get(entity)
        if not path:
            raise ProviderError("unknown_reference_entity", f"Entidade de referência inválida: {entity}", 400)

        params = {}
        if entity == "materias" and kwargs.get("with_topics"):
            params["withTopics"] = "true"
        data, _, _, _ = await self._request("GET", path, params=params or None, require_auth=False)
        return data if isinstance(data, list) else []

    async def list_exams_v2(self, page: int = 0, size: int = 20) -> Dict[str, Any]:
        data, _, latency_ms, q_headers = await self._request(
            "GET",
            "/exams",
            params={"page": max(0, page), "size": max(1, min(size, MAX_PAGE_SIZE))},
            require_auth=True,
            use_v2=True,
        )
        return {"data": data, "latency_ms": latency_ms, "quota_headers": q_headers}

    async def health_check(self) -> ProviderHealthResult:
        """
        Valida conectividade real e autenticação real consumindo ZERO questões da cota
        (usa GET /questoes/contagem?ano=2025 quando autenticado; se chave ausente, testa /bancas/em-uso).
        """
        if not self.is_configured():
            t0 = time.perf_counter()
            try:
                await self._request("GET", "/bancas/em-uso", require_auth=False)
                lat = int((time.perf_counter() - t0) * 1000)
                return ProviderHealthResult(
                    provider_code=self.provider_code,
                    reachable=True,
                    authenticated=False,
                    status="unconfigured",
                    latency_ms=lat,
                    message="Endpoint público acessível, mas API_DAS_QUESTOES_API_KEY não está configurada no backend.",
                )
            except ProviderError as err:
                return ProviderHealthResult(
                    provider_code=self.provider_code,
                    reachable=False,
                    authenticated=False,
                    status="unavailable",
                    latency_ms=int((time.perf_counter() - t0) * 1000),
                    message=err.message,
                )

        try:
            res = await self.count_questions(CanonicalSearchFilters(anos=[2025]))
            return ProviderHealthResult(
                provider_code=self.provider_code,
                reachable=True,
                authenticated=True,
                status="healthy",
                latency_ms=res.latency_ms,
                message=f"Autenticação real validada (0 questões consumidas; total 2025={res.total}).",
                quota_headers=res.quota_headers,
            )
        except ProviderError as err:
            status_label = (
                "auth_error"
                if err.http_status in {401, 402, 403}
                else "quota_exhausted"
                if err.http_status == 429
                else "unavailable"
            )
            return ProviderHealthResult(
                provider_code=self.provider_code,
                reachable=err.http_status is not None and err.http_status < 500,
                authenticated=False,
                status=status_label,
                latency_ms=0,
                message=err.message,
                quota_headers=err.quota_headers,
            )
