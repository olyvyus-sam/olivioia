"""Fachada canônica do MOY MCP Intelligence Gateway."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.moy_mcp import MoyMcpContestOpportunity, MoyMcpProviderConfig
from app.services.moy_mcp.access_policy import SecurityPolicyViolation
from app.services.moy_mcp.adapters.official_sources import OfficialSourcesAdapter
from app.services.moy_mcp.adapters.pci_concursos import PciConcursosAdapter
from app.services.moy_mcp.circuit_breaker import CircuitBreakerOpenError, circuit_breaker_registry
from app.services.moy_mcp.client import McpClientError
from app.services.moy_mcp.orchestrator import (
    record_tool_audit,
    upsert_opportunities_and_detect_rectifications,
)
from app.services.moy_mcp.rate_limiter import RateLimitExceededError, rate_limiter_cache
from app.services.moy_mcp.registry import ensure_default_providers, get_provider_config


class MoyMcpIntelligenceGateway:
    """Camada canônica de orquestração MCP da MOY (PCI Concursos primária + Fontes Oficiais)."""

    def __init__(self) -> None:
        self.official_sources = OfficialSourcesAdapter()

    async def _build_pci_adapter(self, db: AsyncSession) -> tuple[PciConcursosAdapter, MoyMcpProviderConfig]:
        prov = await get_provider_config(db, "pci_concursos")
        if prov is None or not prov.is_enabled or not settings.MOY_MCP_ENABLED:
            raise SecurityPolicyViolation(
                "PROVIDER_DISABLED",
                "Provedor PCI Concursos está desativado nas configurações do MOY MCP Intelligence Gateway.",
            )
        adapter = PciConcursosAdapter(
            endpoint_url=prov.endpoint_url,
            cache_ttl_seconds=prov.cache_ttl_seconds,
            rate_limit_per_min=prov.rate_limit_per_min,
            allowed_tools=prov.allowed_tools_json or None,
        )
        return adapter, prov

    async def test_provider_connection(
        self,
        db: AsyncSession,
        provider_code: str,
        *,
        user_id: Optional[UUID] = None,
    ) -> Dict[str, Any]:
        prov = await get_provider_config(db, provider_code)
        if prov is None:
            raise ValueError(f"Provedor '{provider_code}' não encontrado.")

        if provider_code == "pci_concursos":
            adapter = PciConcursosAdapter(
                endpoint_url=prov.endpoint_url,
                cache_ttl_seconds=prov.cache_ttl_seconds,
                rate_limit_per_min=prov.rate_limit_per_min,
                allowed_tools=prov.allowed_tools_json or None,
            )
            try:
                hs = await adapter.handshake()
                prov.protocol_version = hs.get("protocol_version")
                prov.capabilities_json = hs.get("capabilities", {})
                prov.last_checked_at = datetime.now(timezone.utc)
                prov.last_latency_ms = hs.get("latency_ms")
                prov.status = "healthy"
                prov.circuit_state = circuit_breaker_registry.get(provider_code).state
                await record_tool_audit(
                    db,
                    provider_code=provider_code,
                    tool_name="initialize",
                    action_type="admin_test_connection",
                    user_id=user_id,
                    status="success",
                    http_status=hs.get("http_status"),
                    latency_ms=hs.get("latency_ms"),
                    provenance={"protocol_version": hs.get("protocol_version")},
                )
                return hs
            except Exception as exc:
                prov.last_checked_at = datetime.now(timezone.utc)
                prov.status = "degraded"
                await record_tool_audit(
                    db,
                    provider_code=provider_code,
                    tool_name="initialize",
                    action_type="admin_test_connection",
                    user_id=user_id,
                    status="error",
                    error_code=getattr(exc, "code", type(exc).__name__),
                    error_message=str(exc),
                )
                raise

        if provider_code == "official_sources":
            prov.last_checked_at = datetime.now(timezone.utc)
            prov.status = "active"
            await db.commit()
            return {
                "ok": True,
                "provider_code": provider_code,
                "sources": self.official_sources.list_catalog(),
                "checked_at": datetime.now(timezone.utc).isoformat(),
            }

        # api_das_questoes permanece centralizada no MOY Question Gateway
        prov.last_checked_at = datetime.now(timezone.utc)
        await db.commit()
        return {
            "ok": bool(settings.API_DAS_QUESTOES_ENABLED),
            "provider_code": provider_code,
            "centralized_in": "MOY Question Gateway (/api/v1/question-gateway)",
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }

    async def discover_provider_tools(
        self,
        db: AsyncSession,
        provider_code: str,
        *,
        user_id: Optional[UUID] = None,
    ) -> Dict[str, Any]:
        prov = await get_provider_config(db, provider_code)
        if prov is None:
            raise ValueError(f"Provedor '{provider_code}' não encontrado.")
        if provider_code != "pci_concursos":
            return {
                "ok": True,
                "provider_code": provider_code,
                "tools": prov.allowed_tools_json or [],
                "schema_drift_detected": False,
            }

        adapter = PciConcursosAdapter(
            endpoint_url=prov.endpoint_url,
            cache_ttl_seconds=prov.cache_ttl_seconds,
            rate_limit_per_min=prov.rate_limit_per_min,
            allowed_tools=prov.allowed_tools_json or None,
        )
        res = await adapter.discover_tools()
        prov.discovered_tools_json = res.get("tools", [])
        prov.last_checked_at = datetime.now(timezone.utc)
        prov.last_latency_ms = res.get("latency_ms")
        await record_tool_audit(
            db,
            provider_code=provider_code,
            tool_name="tools/list",
            action_type="admin_discover_tools",
            user_id=user_id,
            status="success",
            http_status=res.get("http_status"),
            latency_ms=res.get("latency_ms"),
            result_count=res.get("tools_discovered_count", 0),
            provenance={
                "schema_drift_detected": res.get("schema_drift_detected"),
                "tools_removed": res.get("tools_removed_by_provider"),
                "tools_new_pending": res.get("tools_new_pending_approval"),
            },
        )
        return res

    async def execute_pci_discovery(
        self,
        db: AsyncSession,
        *,
        tool_name: str,
        params: Dict[str, Any],
        user_id: Optional[UUID] = None,
        action_type: str = "tool_call",
        bypass_cache: bool = False,
    ) -> Dict[str, Any]:
        adapter, prov = await self._build_pci_adapter(db)
        try:
            if tool_name == "listar_concursos":
                res = await adapter.listar_concursos(
                    regiao=params.get("regiao"),
                    professores=params.get("professores"),
                    bypass_cache=bypass_cache,
                )
            elif tool_name == "pesquisar_concursos":
                res = await adapter.pesquisar_concursos(
                    termo=str(params.get("termo") or ""),
                    uf=params.get("uf"),
                    bypass_cache=bypass_cache,
                )
            elif tool_name == "buscar_por_cargo":
                res = await adapter.buscar_por_cargo(
                    cargo=str(params.get("cargo") or ""),
                    uf=params.get("uf"),
                    expand_synonyms=bool(params.get("expand_synonyms", False)),
                    bypass_cache=bypass_cache,
                )
            elif tool_name == "buscar_por_cidade":
                res = await adapter.buscar_por_cidade(
                    uf=str(params.get("uf") or ""),
                    cidade=str(params.get("cidade") or ""),
                    bypass_cache=bypass_cache,
                )
            elif tool_name == "pesquisar_provas":
                res = await adapter.pesquisar_provas(
                    termo=str(params.get("termo") or ""),
                    bypass_cache=bypass_cache,
                )
            else:
                raise SecurityPolicyViolation("TOOL_NOT_ALLOWED", f"Ferramenta não autorizada: {tool_name}")

            if tool_name != "pesquisar_provas" and res.get("items"):
                res["items"] = await upsert_opportunities_and_detect_rectifications(
                    db,
                    res["items"],
                    cache_ttl_seconds=prov.cache_ttl_seconds,
                )

            status_str = "success" if res.get("items") else "empty"
            await record_tool_audit(
                db,
                provider_code="pci_concursos",
                tool_name=tool_name,
                action_type=action_type,
                user_id=user_id,
                sanitized_params=res.get("sanitized_params", {}),
                status=status_str,
                http_status=200,
                latency_ms=res.get("latency_ms"),
                result_count=res.get("returned_count", 0),
                total_found=res.get("total_found"),
                cache_hit=bool(res.get("cache_hit")),
                provenance={"coverage_gap": res.get("coverage_gap")},
            )
            return res
        except SecurityPolicyViolation as exc:
            await record_tool_audit(
                db,
                provider_code="pci_concursos",
                tool_name=tool_name,
                action_type=action_type,
                user_id=user_id,
                status="blocked",
                error_code=exc.code,
                error_message=exc.message,
            )
            raise
        except RateLimitExceededError as exc:
            await record_tool_audit(
                db,
                provider_code="pci_concursos",
                tool_name=tool_name,
                action_type=action_type,
                user_id=user_id,
                status="rate_limited",
                http_status=429,
                error_code="RATE_LIMIT_EXCEEDED",
                error_message=str(exc),
            )
            raise
        except CircuitBreakerOpenError as exc:
            await record_tool_audit(
                db,
                provider_code="pci_concursos",
                tool_name=tool_name,
                action_type=action_type,
                user_id=user_id,
                status="circuit_open",
                error_code="CIRCUIT_OPEN",
                error_message=str(exc),
            )
            raise
        except McpClientError as exc:
            await record_tool_audit(
                db,
                provider_code="pci_concursos",
                tool_name=tool_name,
                action_type=action_type,
                user_id=user_id,
                status="error",
                http_status=exc.http_status,
                error_code=exc.code,
                error_message=exc.message,
            )
            raise

    async def purge_expired_cache(self, db: AsyncSession) -> Dict[str, Any]:
        mem_removed = rate_limiter_cache.purge_provider_cache()
        now = datetime.now(timezone.utc)
        # Mantém oportunidades vinculadas a watchlists/exams; expurga apenas metadados expirados sem vínculo
        del_stmt = delete(MoyMcpContestOpportunity).where(
            MoyMcpContestOpportunity.cache_expires_at.is_not(None),
            MoyMcpContestOpportunity.cache_expires_at < now,
            MoyMcpContestOpportunity.linked_exam_id.is_(None),
        )
        res = await db.execute(del_stmt)
        await db.commit()
        return {
            "memory_cache_purged": mem_removed,
            "expired_db_metadata_purged": res.rowcount or 0,
            "purged_at": now.isoformat(),
        }


moy_mcp_gateway = MoyMcpIntelligenceGateway()
