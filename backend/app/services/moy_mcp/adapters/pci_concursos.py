"""Adaptador canônico da PCI Concursos (Provedor Primário de Descoberta)."""

from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import settings
from app.services.moy_mcp.access_policy import (
    PCI_ALLOWED_TOOLS,
    PCI_OFFICIAL_HOST,
    SecurityPolicyViolation,
    assert_tool_allowed,
    sanitize_external_link,
    sanitize_outbound_params,
)
from app.services.moy_mcp.circuit_breaker import CircuitBreakerOpenError, circuit_breaker_registry
from app.services.moy_mcp.client import McpClientError, StreamableHttpMcpClient
from app.services.moy_mcp.normalizer import (
    normalize_pci_contest_item,
    normalize_pci_exam_paper_item,
    normalize_region,
    normalize_role_query,
    normalize_uf,
)
from app.services.moy_mcp.rate_limiter import RateLimitExceededError, rate_limiter_cache

logger = logging.getLogger(__name__)


class PciConcursosAdapter:
    """Encapsula toda comunicação governada com https://mcp.pciconcursos.com.br/mcp."""

    provider_code = "pci_concursos"

    def __init__(
        self,
        endpoint_url: Optional[str] = None,
        *,
        timeout_seconds: Optional[float] = None,
        cache_ttl_seconds: Optional[int] = None,
        rate_limit_per_min: Optional[int] = None,
        allowed_tools: Optional[List[str]] = None,
        transport: Optional[httpx.AsyncBaseTransport] = None,
    ) -> None:
        self.endpoint_url = endpoint_url or settings.MOY_PCI_MCP_URL
        self.timeout_seconds = timeout_seconds or settings.MOY_MCP_TIMEOUT_SECONDS
        self.cache_ttl_seconds = (
            cache_ttl_seconds if cache_ttl_seconds is not None else settings.MOY_MCP_CACHE_TTL_SECONDS
        )
        self.rate_limit_per_min = rate_limit_per_min or settings.MOY_MCP_RATE_LIMIT_PER_MIN
        self.allowed_tools = list(allowed_tools) if allowed_tools is not None else list(PCI_ALLOWED_TOOLS)
        self._client = StreamableHttpMcpClient(
            self.endpoint_url,
            allowed_hosts=[PCI_OFFICIAL_HOST],
            timeout_seconds=self.timeout_seconds,
            max_retries=1,
            transport=transport,
        )
        self._last_discovered_tools: List[Dict[str, Any]] = []

    async def handshake(self) -> Dict[str, Any]:
        circuit_breaker_registry.before_request(self.provider_code)
        try:
            resp = await self._client.initialize()
            circuit_breaker_registry.record_success(self.provider_code)
            return {
                "ok": True,
                "provider_code": self.provider_code,
                "endpoint_url": self.endpoint_url,
                "http_status": resp.http_status,
                "latency_ms": resp.latency_ms,
                "protocol_version": resp.result.get("protocolVersion"),
                "server_info": resp.result.get("serverInfo", {}),
                "capabilities": resp.result.get("capabilities", {}),
                "checked_at": datetime.now(timezone.utc).isoformat(),
            }
        except Exception as exc:
            circuit_breaker_registry.record_failure(self.provider_code, str(exc))
            raise

    async def discover_tools(self) -> Dict[str, Any]:
        circuit_breaker_registry.before_request(self.provider_code)
        try:
            resp = await self._client.list_tools()
            circuit_breaker_registry.record_success(self.provider_code)
            raw_tools = resp.result.get("tools", [])
            if not isinstance(raw_tools, list):
                raise McpClientError("INVALID_TOOLS_LIST", "Campo 'tools' inválido em tools/list.")

            discovered_names = [t.get("name") for t in raw_tools if isinstance(t, dict) and t.get("name")]
            allowed_set = set(self.allowed_tools)
            removed_tools = sorted(allowed_set - set(discovered_names))
            new_unapproved_tools = sorted(set(discovered_names) - allowed_set)

            # Não habilita automaticamente ferramentas novas sem aprovação (Seção 11)
            effective_tools = [t for t in raw_tools if isinstance(t, dict) and t.get("name") in allowed_set]
            self._last_discovered_tools = effective_tools

            return {
                "ok": True,
                "provider_code": self.provider_code,
                "http_status": resp.http_status,
                "latency_ms": resp.latency_ms,
                "tools_discovered_count": len(discovered_names),
                "tools_allowed_active": sorted(allowed_set & set(discovered_names)),
                "tools_removed_by_provider": removed_tools,
                "tools_new_pending_approval": new_unapproved_tools,
                "schema_drift_detected": bool(removed_tools or new_unapproved_tools),
                "tools": effective_tools,
                "checked_at": datetime.now(timezone.utc).isoformat(),
            }
        except Exception as exc:
            circuit_breaker_registry.record_failure(self.provider_code, str(exc))
            raise

    async def _invoke_raw_tool(
        self,
        tool_name: str,
        raw_arguments: Dict[str, Any],
        *,
        bypass_cache: bool = False,
    ) -> Dict[str, Any]:
        assert_tool_allowed(tool_name, self.allowed_tools)
        clean_args = sanitize_outbound_params(raw_arguments)
        circuit_breaker_registry.before_request(self.provider_code)

        async def _fetch() -> Dict[str, Any]:
            t0 = time.perf_counter()
            try:
                rpc = await self._client.call_tool(tool_name, clean_args)
                circuit_breaker_registry.record_success(self.provider_code)
                parsed = self._extract_tool_json(rpc.result)
                return {
                    "payload": parsed,
                    "http_status": rpc.http_status,
                    "latency_ms": rpc.latency_ms,
                    "queried_at": datetime.now(timezone.utc).isoformat(),
                }
            except Exception as exc:
                circuit_breaker_registry.record_failure(self.provider_code, str(exc))
                raise

        res, cache_hit = await rate_limiter_cache.execute_coalesced(
            provider_code=self.provider_code,
            tool_name=tool_name,
            params=clean_args,
            ttl_seconds=self.cache_ttl_seconds,
            limit_per_min=self.rate_limit_per_min,
            fetcher=_fetch,
            bypass_cache=bypass_cache,
        )
        return {
            **res,
            "cache_hit": cache_hit,
            "sanitized_params": clean_args,
        }

    @staticmethod
    def _extract_tool_json(result: Dict[str, Any]) -> Dict[str, Any]:
        content = result.get("content")
        if not isinstance(content, list) or not content:
            raise McpClientError("EMPTY_TOOL_CONTENT", "Ferramenta MCP retornou content vazio.")
        first = content[0]
        if not isinstance(first, dict) or not isinstance(first.get("text"), str):
            raise McpClientError("INVALID_TOOL_CONTENT", "Formato inesperado em content[0].text.")
        try:
            parsed = json.loads(first["text"])
        except json.JSONDecodeError as exc:
            raise McpClientError("INVALID_TOOL_JSON", f"Payload textual da ferramenta não é JSON válido: {exc}") from exc
        if not isinstance(parsed, dict):
            raise McpClientError("INVALID_TOOL_PAYLOAD", "Payload da ferramenta não é um objeto JSON.")
        return parsed

    async def listar_concursos(
        self,
        *,
        regiao: Optional[str] = None,
        professores: Optional[bool] = None,
        bypass_cache: bool = False,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {}
        if regiao:
            norm_reg = normalize_region(regiao)
            if not norm_reg:
                raise SecurityPolicyViolation("INVALID_REGION", f"Região inválida: {regiao}")
            args["regiao"] = norm_reg
        if professores is not None:
            args["professores"] = bool(professores)

        raw_call = await self._invoke_raw_tool("listar_concursos", args, bypass_cache=bypass_cache)
        return self._build_contest_response("listar_concursos", raw_call)

    async def pesquisar_concursos(
        self,
        *,
        termo: str,
        uf: Optional[str] = None,
        bypass_cache: bool = False,
    ) -> Dict[str, Any]:
        args: Dict[str, Any] = {"termo": termo}
        if uf:
            norm_uf = normalize_uf(uf)
            if not norm_uf:
                raise SecurityPolicyViolation("INVALID_UF", f"UF inválida: {uf}")
            args["uf"] = norm_uf
        raw_call = await self._invoke_raw_tool("pesquisar_concursos", args, bypass_cache=bypass_cache)
        return self._build_contest_response("pesquisar_concursos", raw_call, queried_uf=args.get("uf"))

    async def buscar_por_cargo(
        self,
        *,
        cargo: str,
        uf: Optional[str] = None,
        expand_synonyms: bool = False,
        bypass_cache: bool = False,
    ) -> Dict[str, Any]:
        terms, expanded = normalize_role_query(cargo, expand_synonyms=expand_synonyms)
        if not terms:
            raise SecurityPolicyViolation("EMPTY_ROLE", "Parâmetro 'cargo' é obrigatório.")
        norm_uf = normalize_uf(uf) if uf else None
        if uf and not norm_uf:
            raise SecurityPolicyViolation("INVALID_UF", f"UF inválida: {uf}")

        dedup: Dict[str, Dict[str, Any]] = {}
        total_latency = 0.0
        any_cache_hit = False
        last_meta: Dict[str, Any] = {}
        messages: List[str] = []

        for term in terms:
            args: Dict[str, Any] = {"cargo": term}
            if norm_uf:
                args["uf"] = norm_uf
            raw_call = await self._invoke_raw_tool("buscar_por_cargo", args, bypass_cache=bypass_cache)
            total_latency += float(raw_call.get("latency_ms") or 0.0)
            any_cache_hit = any_cache_hit or bool(raw_call.get("cache_hit"))
            built = self._build_contest_response("buscar_por_cargo", raw_call, queried_uf=norm_uf)
            last_meta = built["meta"]
            if built.get("provider_message"):
                messages.append(built["provider_message"])
            for item in built["items"]:
                dedup.setdefault(item["external_id"], item)

        items = list(dedup.values())
        return {
            "provider_code": self.provider_code,
            "tool_name": "buscar_por_cargo",
            "items": items,
            "returned_count": len(items),
            "total_found": max(len(items), int(last_meta.get("total_found") or len(items))),
            "is_partial_sample": bool((last_meta.get("total_found") or 0) > len(items)),
            "provider_message": " | ".join(dict.fromkeys(messages)) if not items and messages else None,
            "coverage_gap": "LACUNA_COBERTURA_PROVEDOR" if not items else None,
            "synonym_expansion": {"applied": expanded, "queried_terms": terms},
            "meta": last_meta,
            "latency_ms": round(total_latency, 2),
            "cache_hit": any_cache_hit,
            "queried_at": datetime.now(timezone.utc).isoformat(),
            "sanitized_params": {"cargo": cargo, "uf": norm_uf, "queried_terms": terms},
        }

    async def buscar_por_cidade(
        self,
        *,
        uf: str,
        cidade: str,
        bypass_cache: bool = False,
    ) -> Dict[str, Any]:
        norm_uf = normalize_uf(uf)
        if not norm_uf:
            raise SecurityPolicyViolation("INVALID_UF", f"UF inválida: {uf}")
        if not (cidade or "").strip():
            raise SecurityPolicyViolation("EMPTY_CITY", "Parâmetro 'cidade' é obrigatório.")

        args = {"uf": norm_uf, "cidade": cidade.strip()}
        raw_call = await self._invoke_raw_tool("buscar_por_cidade", args, bypass_cache=bypass_cache)
        return self._build_contest_response(
            "buscar_por_cidade",
            raw_call,
            queried_city=cidade.strip(),
            queried_uf=norm_uf,
        )

    async def pesquisar_provas(
        self,
        *,
        termo: str,
        bypass_cache: bool = False,
    ) -> Dict[str, Any]:
        if not (termo or "").strip():
            raise SecurityPolicyViolation("EMPTY_TERM", "Parâmetro 'termo' é obrigatório.")
        raw_call = await self._invoke_raw_tool(
            "pesquisar_provas",
            {"termo": termo.strip()},
            bypass_cache=bypass_cache,
        )
        payload = raw_call["payload"]
        meta = payload.get("meta") if isinstance(payload.get("meta"), dict) else {}
        raw_items = payload.get("data") if isinstance(payload.get("data"), list) else []
        ref_date = meta.get("data_atual")
        items = [
            normalize_pci_exam_paper_item(it, server_reference_date=ref_date)
            for it in raw_items
            if isinstance(it, dict)
        ]
        total_found = meta.get("total_encontrado") if isinstance(meta.get("total_encontrado"), int) else len(items)
        return {
            "provider_code": self.provider_code,
            "tool_name": "pesquisar_provas",
            "items": items,
            "returned_count": len(items),
            "total_found": total_found,
            "is_partial_sample": total_found > len(items),
            "provider_message": payload.get("message"),
            "coverage_gap": "LACUNA_COBERTURA_PROVEDOR" if not items else None,
            "meta": {
                "server_reference_date": ref_date,
                "total_returned": len(items),
                "total_found": total_found,
                "search_link": sanitize_external_link(meta.get("link_pesquisa")),
                "source_name": "PCI Concursos",
            },
            "latency_ms": raw_call["latency_ms"],
            "cache_hit": raw_call["cache_hit"],
            "queried_at": raw_call["queried_at"],
            "sanitized_params": raw_call["sanitized_params"],
        }

    def _build_contest_response(
        self,
        tool_name: str,
        raw_call: Dict[str, Any],
        *,
        queried_city: Optional[str] = None,
        queried_uf: Optional[str] = None,
    ) -> Dict[str, Any]:
        payload = raw_call["payload"]
        meta = payload.get("meta") if isinstance(payload.get("meta"), dict) else {}
        raw_items = payload.get("data") if isinstance(payload.get("data"), list) else []
        ref_date = meta.get("data_atual")

        items = [
            normalize_pci_contest_item(
                it,
                tool_name=tool_name,
                server_reference_date=ref_date,
                queried_city=queried_city,
                queried_uf=queried_uf,
            )
            for it in raw_items
            if isinstance(it, dict)
        ]
        total_found = meta.get("total_encontrado") if isinstance(meta.get("total_encontrado"), int) else len(items)
        return {
            "provider_code": self.provider_code,
            "tool_name": tool_name,
            "items": items,
            "returned_count": len(items),
            "total_found": total_found,
            "is_partial_sample": total_found > len(items),
            "provider_message": payload.get("message"),
            "coverage_gap": "LACUNA_COBERTURA_PROVEDOR" if not items else None,
            "meta": {
                "server_reference_date": ref_date,
                "total_returned": len(items),
                "total_found": total_found,
                "list_link": sanitize_external_link(meta.get("link_lista") or meta.get("link_pesquisa")),
                "source_name": "PCI Concursos",
                "authority_disclaimer": (
                    "Descoberta via PCI Concursos. Edital oficial e retificações do órgão/banca prevalecem."
                ),
            },
            "latency_ms": raw_call["latency_ms"],
            "cache_hit": raw_call["cache_hit"],
            "queried_at": raw_call["queried_at"],
            "sanitized_params": raw_call["sanitized_params"],
        }
