"""Orquestrador de Fontes do MOY MCP Intelligence Gateway (Seções 4, 5, 23, 27)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.moy_mcp import (
    MoyMcpContestOpportunity,
    MoyMcpProviderConfig,
    MoyMcpRectificationEvent,
    MoyMcpToolAuditLog,
)
from app.services.moy_mcp.circuit_breaker import circuit_breaker_registry
from app.services.moy_mcp.provenance import detect_opportunity_diff


async def record_tool_audit(
    db: AsyncSession,
    *,
    provider_code: str,
    tool_name: str,
    action_type: str = "tool_call",
    user_id: Optional[UUID] = None,
    sanitized_params: Optional[Dict[str, Any]] = None,
    status: str,
    http_status: Optional[int] = None,
    latency_ms: Optional[float] = None,
    result_count: int = 0,
    total_found: Optional[int] = None,
    cache_hit: bool = False,
    error_code: Optional[str] = None,
    error_message: Optional[str] = None,
    provenance: Optional[Dict[str, Any]] = None,
) -> MoyMcpToolAuditLog:
    row = MoyMcpToolAuditLog(
        provider_code=provider_code,
        tool_name=tool_name,
        action_type=action_type,
        user_id=user_id,
        sanitized_params_json=sanitized_params or {},
        status=status,
        http_status=http_status,
        latency_ms=latency_ms,
        result_count=result_count,
        total_found=total_found,
        cache_hit=cache_hit,
        error_code=error_code,
        error_message=(error_message[:500] if error_message else None),
        provenance_json=provenance or {},
    )
    db.add(row)

    # Atualiza estatísticas do provedor no registro central
    prov_res = await db.execute(
        select(MoyMcpProviderConfig).where(MoyMcpProviderConfig.provider_code == provider_code)
    )
    prov = prov_res.scalar_one_or_none()
    if prov is not None:
        now = datetime.now(timezone.utc)
        prov.last_query_at = now
        if latency_ms is not None:
            prov.last_latency_ms = latency_ms
        cb = circuit_breaker_registry.get(provider_code)
        prov.circuit_state = cb.state
        prov.circuit_opened_at = cb.opened_at_utc
        prov.failure_history_json = list(cb.failure_history)
        if status in ("success", "empty"):
            prov.success_count = (prov.success_count or 0) + 1
            prov.status = "healthy"
            prov.last_response_summary = f"{tool_name}: {result_count} resultado(s)"
        elif status in ("error", "circuit_open"):
            prov.error_count = (prov.error_count or 0) + 1
            prov.status = "degraded" if cb.state != "OPEN" else "circuit_open"
            prov.last_response_summary = f"{tool_name} falhou ({error_code or status})"

    await db.commit()
    return row


async def upsert_opportunities_and_detect_rectifications(
    db: AsyncSession,
    items: List[Dict[str, Any]],
    *,
    cache_ttl_seconds: int = 900,
) -> List[Dict[str, Any]]:
    """Persiste metadados autorizados de concursos e detecta alterações/retificações (Seção 27)."""
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=max(60, cache_ttl_seconds))
    enriched: List[Dict[str, Any]] = []

    for item in items:
        provider_code = item["provider_code"]
        external_id = item["external_id"]
        res = await db.execute(
            select(MoyMcpContestOpportunity).where(
                MoyMcpContestOpportunity.provider_code == provider_code,
                MoyMcpContestOpportunity.external_id == external_id,
            )
        )
        existing = res.scalar_one_or_none()
        rectification_detected = False

        if existing is None:
            opp = MoyMcpContestOpportunity(
                provider_code=provider_code,
                external_id=external_id,
                canonical_key=item["canonical_key"],
                title=item["title"],
                organization=item.get("organization"),
                institution=item.get("institution"),
                board_name=item.get("board_name"),
                sphere=item.get("sphere"),
                state=item.get("state"),
                city=item.get("city"),
                region=item.get("region"),
                location_scope=item.get("location_scope"),
                positions_summary=item.get("positions_summary"),
                positions_json=item.get("positions", []),
                positions_total=item.get("positions_total"),
                area=item.get("area"),
                education_level=item.get("education_level"),
                vacancies_salary_raw=item.get("vacancies_salary_raw"),
                registration_fee=item.get("registration_fee"),
                registration_start=item.get("registration_start"),
                registration_end=item.get("registration_end"),
                exam_date=item.get("exam_date"),
                status_label=item.get("status_label"),
                is_open=item.get("is_open"),
                is_upcoming=item.get("is_upcoming"),
                days_to_start=item.get("days_to_start"),
                days_to_end=item.get("days_to_end"),
                notice_number=item.get("notice_number"),
                year=item.get("year"),
                source_url=item.get("source_url"),
                official_url=item.get("official_url"),
                provenance_status=item.get("provenance_status", "INFORMACAO_DESCOBERTA"),
                provenance_json=item.get("provenance", {}),
                evidences_json=item.get("evidences", []),
                gaps_json=item.get("gaps", []),
                content_hash=item["content_hash"],
                version_number=1,
                discovered_at=now,
                last_seen_at=now,
                cache_expires_at=expires_at,
            )
            db.add(opp)
            await db.flush()
        else:
            opp = existing
            if existing.content_hash != item["content_hash"]:
                prev_snapshot = {
                    "title": existing.title,
                    "positions_summary": existing.positions_summary,
                    "vacancies_salary_raw": existing.vacancies_salary_raw,
                    "registration_start": existing.registration_start,
                    "registration_end": existing.registration_end,
                    "status_label": existing.status_label,
                    "source_url": existing.source_url,
                    "official_url": existing.official_url,
                }
                diff = detect_opportunity_diff(prev_snapshot, item)
                if diff["has_changes"]:
                    rectification_detected = True
                    event = MoyMcpRectificationEvent(
                        opportunity_id=existing.id,
                        event_type=diff["event_type"],
                        source_provider=provider_code,
                        source_url=item.get("source_url"),
                        previous_hash=existing.content_hash,
                        new_hash=item["content_hash"],
                        diff_summary_json=diff,
                        pedagogical_impact="REVIEW_REQUIRED",
                        validation_status="UNVALIDATED_DISCOVERY",
                        auto_applied_to_schedule=False,  # Regra Seção 27: NUNCA alterar cronograma sem validação
                        detected_at=now,
                    )
                    db.add(event)
                    existing.version_number = (existing.version_number or 1) + 1

            existing.title = item["title"]
            existing.positions_summary = item.get("positions_summary")
            existing.positions_json = item.get("positions", [])
            existing.positions_total = item.get("positions_total")
            existing.vacancies_salary_raw = item.get("vacancies_salary_raw")
            existing.education_level = item.get("education_level")
            existing.registration_start = item.get("registration_start")
            existing.registration_end = item.get("registration_end")
            existing.status_label = item.get("status_label")
            existing.is_open = item.get("is_open")
            existing.is_upcoming = item.get("is_upcoming")
            existing.days_to_start = item.get("days_to_start")
            existing.days_to_end = item.get("days_to_end")
            existing.source_url = item.get("source_url")
            existing.content_hash = item["content_hash"]
            existing.last_seen_at = now
            existing.cache_expires_at = expires_at
            existing.provenance_json = item.get("provenance", {})
            existing.gaps_json = item.get("gaps", [])

        enriched.append(
            {
                **item,
                "id": str(opp.id),
                "version_number": opp.version_number,
                "linked_exam_id": str(opp.linked_exam_id) if opp.linked_exam_id else None,
                "rectification_detected": rectification_detected,
            }
        )

    await db.commit()
    return enriched
