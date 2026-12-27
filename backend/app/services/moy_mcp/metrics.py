"""Métricas reais e agregadas do MOY MCP Intelligence Gateway (Seções 35 e 37)."""

from __future__ import annotations

from typing import Any, Dict

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.moy_mcp import (
    MoyMcpContestOpportunity,
    MoyMcpProviderConfig,
    MoyMcpRectificationEvent,
    MoyMcpToolAuditLog,
    MoyMcpUserWatchlist,
)


async def get_gateway_metrics(db: AsyncSession) -> Dict[str, Any]:
    total_calls = (await db.execute(select(func.count(MoyMcpToolAuditLog.id)))).scalar() or 0
    cache_hits = (
        await db.execute(
            select(func.count(MoyMcpToolAuditLog.id)).where(MoyMcpToolAuditLog.cache_hit.is_(True))
        )
    ).scalar() or 0
    error_calls = (
        await db.execute(
            select(func.count(MoyMcpToolAuditLog.id)).where(
                MoyMcpToolAuditLog.status.in_(["error", "circuit_open", "rate_limited", "blocked"])
            )
        )
    ).scalar() or 0
    avg_latency = (
        await db.execute(
            select(func.avg(MoyMcpToolAuditLog.latency_ms)).where(MoyMcpToolAuditLog.latency_ms.is_not(None))
        )
    ).scalar()

    # Por ferramenta
    tool_rows = (
        await db.execute(
            select(
                MoyMcpToolAuditLog.provider_code,
                MoyMcpToolAuditLog.tool_name,
                func.count(MoyMcpToolAuditLog.id),
                func.avg(MoyMcpToolAuditLog.latency_ms),
            ).group_by(MoyMcpToolAuditLog.provider_code, MoyMcpToolAuditLog.tool_name)
        )
    ).all()

    by_tool = [
        {
            "provider_code": r[0],
            "tool_name": r[1],
            "calls": int(r[2] or 0),
            "avg_latency_ms": round(float(r[3]), 2) if r[3] is not None else None,
        }
        for r in tool_rows
    ]

    opps_discovered = (await db.execute(select(func.count(MoyMcpContestOpportunity.id)))).scalar() or 0
    opps_official_url = (
        await db.execute(
            select(func.count(MoyMcpContestOpportunity.id)).where(
                MoyMcpContestOpportunity.official_url.is_not(None)
            )
        )
    ).scalar() or 0
    opps_verified = (
        await db.execute(
            select(func.count(MoyMcpContestOpportunity.id)).where(
                MoyMcpContestOpportunity.provenance_status == "DOCUMENTO_OFICIALMENTE_VERIFICADO"
            )
        )
    ).scalar() or 0
    rectifications_count = (await db.execute(select(func.count(MoyMcpRectificationEvent.id)))).scalar() or 0
    watchlist_count = (await db.execute(select(func.count(MoyMcpUserWatchlist.id)))).scalar() or 0
    exams_queries = (
        await db.execute(
            select(func.coalesce(func.sum(MoyMcpToolAuditLog.result_count), 0)).where(
                MoyMcpToolAuditLog.tool_name == "pesquisar_provas"
            )
        )
    ).scalar() or 0

    providers_count = (await db.execute(select(func.count(MoyMcpProviderConfig.id)))).scalar() or 0

    return {
        "total_requests": int(total_calls),
        "cache_hits": int(cache_hits),
        "cache_hit_rate_pct": round((cache_hits / total_calls) * 100.0, 2) if total_calls else 0.0,
        "error_requests": int(error_calls),
        "error_rate_pct": round((error_calls / total_calls) * 100.0, 2) if total_calls else 0.0,
        "avg_latency_ms": round(float(avg_latency), 2) if avg_latency is not None else None,
        "providers_registered": int(providers_count),
        "contests_discovered": int(opps_discovered),
        "contests_with_official_url": int(opps_official_url),
        "contests_officially_verified": int(opps_verified),
        "contests_with_document_gaps": int(max(0, opps_discovered - opps_verified)),
        "rectifications_detected": int(rectifications_count),
        "past_exam_references_located": int(exams_queries),
        "student_watchlist_links": int(watchlist_count),
        "by_tool": by_tool,
    }
