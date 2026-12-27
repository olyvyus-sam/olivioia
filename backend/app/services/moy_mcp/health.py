"""Diagnóstico de saúde independente do MOY MCP Intelligence Gateway (Seções 9 e 36)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict

from app.core.config import settings
from app.services.moy_mcp.adapters.pci_concursos import PciConcursosAdapter
from app.services.moy_mcp.circuit_breaker import circuit_breaker_registry


async def check_moy_mcp_health(*, live_probe: bool = False) -> Dict[str, Any]:
    """Diferencia saúde da aplicação MOY da disponibilidade de provedores externos (Seção 36)."""
    cb = circuit_breaker_registry.get("pci_concursos")
    base: Dict[str, Any] = {
        "gateway_enabled": settings.MOY_MCP_ENABLED,
        "independent_from_olivio_ai": not settings.MOY_MCP_LEGACY_FALLBACK_ENABLED,
        "primary_provider": settings.MOY_MCP_PRIMARY_PROVIDER,
        "endpoint_url": settings.MOY_PCI_MCP_URL,
        "circuit_state": cb.state,
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }
    if not settings.MOY_MCP_ENABLED:
        base["status"] = "disabled"
        return base

    if not live_probe:
        base["status"] = "degraded" if cb.state == "OPEN" else "configured"
        return base

    adapter = PciConcursosAdapter()
    try:
        hs = await adapter.handshake()
        tools = await adapter.discover_tools()
        base.update(
            {
                "status": "healthy",
                "protocol_version": hs.get("protocol_version"),
                "server_info": hs.get("server_info"),
                "latency_ms": hs.get("latency_ms"),
                "tools_discovered_count": tools.get("tools_discovered_count"),
                "tools_allowed_active": tools.get("tools_allowed_active"),
                "schema_drift_detected": tools.get("schema_drift_detected"),
            }
        )
    except Exception as exc:
        base.update(
            {
                "status": "degraded",
                "error": str(exc)[:300],
            }
        )
    return base
