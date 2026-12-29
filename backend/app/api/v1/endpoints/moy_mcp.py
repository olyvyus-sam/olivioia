"""Endpoints REST do MOY MCP Intelligence Gateway (Estudante + MOY Control Center)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.admin_rbac import require_admin_permission
from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.admin_audit import AdminAuditLog
from app.models.exam import Exam
from app.models.moy_mcp import (
    MoyMcpContestOpportunity,
    MoyMcpProviderConfig,
    MoyMcpRectificationEvent,
    MoyMcpToolAuditLog,
    MoyMcpUserWatchlist,
)
from app.models.user import User, UserRoleEnum
from app.services.moy_mcp.access_policy import SecurityPolicyViolation
from app.services.moy_mcp.circuit_breaker import CircuitBreakerOpenError
from app.services.moy_mcp.client import McpClientError
from app.services.moy_mcp.gateway import moy_mcp_gateway
from app.services.moy_mcp.health import check_moy_mcp_health
from app.services.moy_mcp.metrics import get_gateway_metrics
from app.services.moy_mcp.rate_limiter import RateLimitExceededError
from app.services.moy_mcp.registry import (
    ensure_default_providers,
    get_provider_config,
    serialize_provider,
)

router = APIRouter()


def _handle_gateway_exception(exc: Exception) -> HTTPException:
    if isinstance(exc, SecurityPolicyViolation):
        return HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": exc.code, "message": exc.message},
        )
    if isinstance(exc, RateLimitExceededError):
        return HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "RATE_LIMIT_EXCEEDED", "message": str(exc)},
        )
    if isinstance(exc, CircuitBreakerOpenError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "PROVIDER_CIRCUIT_OPEN",
                "message": str(exc),
                "degraded_mode": True,
                "fallback_guidance": "Seus concursos salvos, estudos e simulados continuam disponíveis normalmente.",
            },
        )
    if isinstance(exc, McpClientError):
        return HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": exc.code,
                "message": exc.message,
                "degraded_mode": True,
            },
        )
    return HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail={"code": "MCP_INTERNAL_ERROR", "message": str(exc)},
    )


# ---------------------------------------------------------------------------
# Health independente do MOY MCP Intelligence Gateway
# ---------------------------------------------------------------------------
@router.get("/health", summary="Saúde independente do MOY MCP Intelligence Gateway")
async def moy_mcp_health(live_probe: bool = Query(default=False)):
    return await check_moy_mcp_health(live_probe=live_probe)


# ---------------------------------------------------------------------------
# Radar Inteligente de Concursos — Estudante (Seções 12–16, 21–24)
# ---------------------------------------------------------------------------
@router.get("/radar/list", summary="Listar concursos abertos/em breve via PCI Concursos")
async def radar_list_contests(
    regiao: Optional[str] = Query(default=None, description="norte|nordeste|centro-oeste|sudeste|sul"),
    professores: Optional[bool] = Query(default=None, description="Filtrar apenas concursos docentes"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await moy_mcp_gateway.execute_pci_discovery(
            db,
            tool_name="listar_concursos",
            params={"regiao": regiao, "professores": professores},
            user_id=current_user.id,
        )
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


@router.get("/radar/search", summary="Pesquisar concursos por termo (órgão, instituição, área) via PCI")
async def radar_search_contests(
    termo: str = Query(..., min_length=2, max_length=120),
    uf: Optional[str] = Query(default=None, min_length=2, max_length=2),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await moy_mcp_gateway.execute_pci_discovery(
            db,
            tool_name="pesquisar_concursos",
            params={"termo": termo, "uf": uf},
            user_id=current_user.id,
        )
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


@router.get("/radar/by-role", summary="Pesquisar concursos por cargo via PCI (expansão controlada)")
async def radar_search_by_role(
    cargo: str = Query(..., min_length=2, max_length=100),
    uf: Optional[str] = Query(default=None, min_length=2, max_length=2),
    expand_synonyms: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await moy_mcp_gateway.execute_pci_discovery(
            db,
            tool_name="buscar_por_cargo",
            params={"cargo": cargo, "uf": uf, "expand_synonyms": expand_synonyms},
            user_id=current_user.id,
        )
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


@router.get("/radar/by-city", summary="Pesquisar concursos por cidade e UF via PCI")
async def radar_search_by_city(
    uf: str = Query(..., min_length=2, max_length=2),
    cidade: str = Query(..., min_length=2, max_length=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await moy_mcp_gateway.execute_pci_discovery(
            db,
            tool_name="buscar_por_cidade",
            params={"uf": uf, "cidade": cidade},
            user_id=current_user.id,
        )
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


@router.get("/radar/exams-archive", summary="Pesquisar provas anteriores via PCI Concursos")
async def radar_search_past_exams(
    termo: str = Query(..., min_length=2, max_length=120),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await moy_mcp_gateway.execute_pci_discovery(
            db,
            tool_name="pesquisar_provas",
            params={"termo": termo},
            user_id=current_user.id,
        )
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


@router.get("/radar/personalized", summary="Oportunidades personalizadas sem envio de PII ao provedor")
async def radar_personalized(
    cargo: Optional[str] = Query(default=None),
    uf: Optional[str] = Query(default=None),
    regiao: Optional[str] = Query(default=None),
    professores: Optional[bool] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Usa preferências de busca minimizadas (zero PII enviado à PCI) e ordena aderência localmente."""
    try:
        if cargo:
            result = await moy_mcp_gateway.execute_pci_discovery(
                db,
                tool_name="buscar_por_cargo",
                params={"cargo": cargo, "uf": uf, "expand_synonyms": True},
                user_id=current_user.id,
            )
        else:
            result = await moy_mcp_gateway.execute_pci_discovery(
                db,
                tool_name="listar_concursos",
                params={"regiao": regiao, "professores": professores},
                user_id=current_user.id,
            )
        result["personalization_note"] = (
            "Recomendações ordenadas localmente pela MOY sem envio de dados pessoais (LGPD). "
            "A confirmação de requisitos do cargo exige conferência no edital oficial."
        )
        return result
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


# ---------------------------------------------------------------------------
# Watchlist isolada por estudante & Monitoramento de Retificações
# ---------------------------------------------------------------------------
class WatchlistCreateRequest(BaseModel):
    opportunity_id: UUID
    target_position: Optional[str] = Field(default=None, max_length=220)
    notify_rectifications: bool = True


@router.get("/watchlist", summary="Listar concursos salvos/monitorados pelo estudante autenticado")
async def list_user_watchlist(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        await db.execute(
            select(MoyMcpUserWatchlist, MoyMcpContestOpportunity)
            .join(MoyMcpContestOpportunity, MoyMcpUserWatchlist.opportunity_id == MoyMcpContestOpportunity.id)
            .where(MoyMcpUserWatchlist.user_id == current_user.id)
            .order_by(desc(MoyMcpUserWatchlist.created_at))
        )
    ).all()

    items = []
    for wl, opp in rows:
        items.append(
            {
                "watchlist_id": str(wl.id),
                "opportunity_id": str(opp.id),
                "external_id": opp.external_id,
                "provider_code": opp.provider_code,
                "title": opp.title,
                "state": opp.state,
                "region": opp.region,
                "positions_summary": opp.positions_summary,
                "vacancies_salary_raw": opp.vacancies_salary_raw,
                "registration_start": opp.registration_start,
                "registration_end": opp.registration_end,
                "status_label": opp.status_label,
                "is_open": opp.is_open,
                "is_upcoming": opp.is_upcoming,
                "source_url": opp.source_url,
                "official_url": opp.official_url,
                "provenance_status": opp.provenance_status,
                "gaps": opp.gaps_json or [],
                "target_position": wl.target_position,
                "notify_rectifications": wl.notify_rectifications,
                "linked_exam_id": str(opp.linked_exam_id) if opp.linked_exam_id else None,
                "saved_at": wl.created_at.isoformat() if wl.created_at else None,
            }
        )
    return {"items": items, "total": len(items)}


@router.post("/watchlist", status_code=status.HTTP_201_CREATED, summary="Salvar/monitorar concurso")
async def add_to_watchlist(
    payload: WatchlistCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    opp = (
        await db.execute(
            select(MoyMcpContestOpportunity).where(MoyMcpContestOpportunity.id == payload.opportunity_id)
        )
    ).scalar_one_or_none()
    if opp is None:
        raise HTTPException(status_code=404, detail="Oportunidade de concurso não encontrada.")

    existing = (
        await db.execute(
            select(MoyMcpUserWatchlist).where(
                MoyMcpUserWatchlist.user_id == current_user.id,
                MoyMcpUserWatchlist.opportunity_id == payload.opportunity_id,
            )
        )
    ).scalar_one_or_none()
    if existing:
        existing.target_position = payload.target_position or existing.target_position
        existing.notify_rectifications = payload.notify_rectifications
        await db.commit()
        return {"watchlist_id": str(existing.id), "opportunity_id": str(opp.id), "status": "updated"}

    wl = MoyMcpUserWatchlist(
        user_id=current_user.id,
        opportunity_id=opp.id,
        target_position=payload.target_position,
        notify_rectifications=payload.notify_rectifications,
        last_checked_hash=opp.content_hash,
    )
    db.add(wl)
    await db.commit()
    await db.refresh(wl)
    return {"watchlist_id": str(wl.id), "opportunity_id": str(opp.id), "status": "saved"}


@router.delete("/watchlist/{opportunity_id}", summary="Remover concurso da watchlist do estudante")
async def remove_from_watchlist(
    opportunity_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    wl = (
        await db.execute(
            select(MoyMcpUserWatchlist).where(
                MoyMcpUserWatchlist.user_id == current_user.id,
                MoyMcpUserWatchlist.opportunity_id == opportunity_id,
            )
        )
    ).scalar_one_or_none()
    if wl is None:
        raise HTTPException(status_code=404, detail="Concurso não encontrado na sua watchlist.")
    await db.delete(wl)
    await db.commit()
    return {"status": "removed", "opportunity_id": str(opportunity_id)}


@router.get("/opportunities/{opportunity_id}/rectifications", summary="Histórico de retificações detectadas")
async def list_opportunity_rectifications(
    opportunity_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    events = (
        await db.execute(
            select(MoyMcpRectificationEvent)
            .where(MoyMcpRectificationEvent.opportunity_id == opportunity_id)
            .order_by(desc(MoyMcpRectificationEvent.detected_at))
        )
    ).scalars().all()
    return {
        "opportunity_id": str(opportunity_id),
        "events": [
            {
                "id": str(ev.id),
                "event_type": ev.event_type,
                "source_provider": ev.source_provider,
                "source_url": ev.source_url,
                "diff_summary": ev.diff_summary_json,
                "pedagogical_impact": ev.pedagogical_impact,
                "validation_status": ev.validation_status,
                "auto_applied_to_schedule": ev.auto_applied_to_schedule,
                "detected_at": ev.detected_at.isoformat() if ev.detected_at else None,
            }
            for ev in events
        ],
    }


class OfficialUrlValidationRequest(BaseModel):
    official_url: str = Field(..., min_length=8, max_length=700)


@router.post("/opportunities/{opportunity_id}/validate-official-url", summary="Registrar/validar URL oficial")
async def validate_opportunity_official_url(
    opportunity_id: UUID,
    payload: OfficialUrlValidationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    opp = (
        await db.execute(
            select(MoyMcpContestOpportunity).where(MoyMcpContestOpportunity.id == opportunity_id)
        )
    ).scalar_one_or_none()
    if opp is None:
        raise HTTPException(status_code=404, detail="Oportunidade não encontrada.")
    try:
        classified = moy_mcp_gateway.official_sources.classify_official_url(payload.official_url)
    except SecurityPolicyViolation as exc:
        raise _handle_gateway_exception(exc) from exc

    opp.official_url = classified["url"]
    if opp.provenance_status in ("INFORMACAO_DESCOBERTA", "REFERENCIA_LOCALIZADA"):
        opp.provenance_status = classified["provenance_status"]
    await db.commit()
    return {"opportunity_id": str(opp.id), **classified}


@router.post("/opportunities/{opportunity_id}/start-journey", summary="Vincular concurso descoberto à jornada MOY")
async def start_journey_from_opportunity(
    opportunity_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Conecta uma oportunidade descoberta pela PCI ao catálogo MOY/SSOT para upload e validação do edital."""
    opp = (
        await db.execute(
            select(MoyMcpContestOpportunity).where(MoyMcpContestOpportunity.id == opportunity_id)
        )
    ).scalar_one_or_none()
    if opp is None:
        raise HTTPException(status_code=404, detail="Oportunidade não encontrada.")

    if opp.linked_exam_id is None:
        exam = Exam(
            title=opp.title[:200],
            organization=(opp.organization or opp.title)[:150],
            year=opp.year or datetime.now(timezone.utc).year,
            state=(opp.state or "BR")[:10],
            is_active=True,
        )
        db.add(exam)
        await db.flush()
        opp.linked_exam_id = exam.id
        await db.commit()
    return {
        "opportunity_id": str(opp.id),
        "exam_id": str(opp.linked_exam_id),
        "provenance_status": opp.provenance_status,
        "next_step": "Envie ou valide o edital oficial para gerar SSOT, Raio-X da Banca e Plano de Estudos.",
        "dashboard_url": f"/concursos/{opp.linked_exam_id}",
    }


# ---------------------------------------------------------------------------
# Control Center (/gestao/fontes-mcp) — Administração & Auditoria (Seção 37)
# ---------------------------------------------------------------------------
@router.get(
    "/admin/overview",
    summary="Visão consolidada do MOY MCP Intelligence Gateway para /gestao",
    dependencies=[Depends(require_role([UserRoleEnum.ADMIN])), Depends(require_admin_permission("infra:read"))],
)
async def admin_mcp_overview(db: AsyncSession = Depends(get_db)):
    providers = await ensure_default_providers(db)
    metrics = await get_gateway_metrics(db)
    health_info = await check_moy_mcp_health(live_probe=False)
    official_catalog = moy_mcp_gateway.official_sources.list_catalog()
    return {
        "health": health_info,
        "providers": [serialize_provider(p) for p in providers],
        "metrics": metrics,
        "official_sources_catalog": official_catalog,
        "hierarchy_policy": {
            "discovery_primary": "PCI Concursos (https://mcp.pciconcursos.com.br/mcp)",
            "document_authority": "Órgão responsável, banca examinadora e Diário Oficial",
            "structured_questions": "API das Questões via MOY Question Gateway",
            "strategic_intelligence": "MOY Intelligence Engine (Protocolo Hack de Banca)",
        },
    }


@router.get(
    "/admin/providers",
    summary="Listar registro central de provedores MCP",
    dependencies=[Depends(require_role([UserRoleEnum.ADMIN]))],
)
async def admin_list_providers(db: AsyncSession = Depends(get_db)):
    providers = await ensure_default_providers(db)
    return {"providers": [serialize_provider(p) for p in providers]}


@router.post(
    "/admin/providers/{provider_code}/test",
    summary="Testar conexão e handshake MCP real do provedor",
)
async def admin_test_provider(
    provider_code: str,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_role([UserRoleEnum.ADMIN])),
):
    try:
        res = await moy_mcp_gateway.test_provider_connection(db, provider_code, user_id=admin_user.id)
        db.add(
            AdminAuditLog(
                admin_user_id=admin_user.id,                admin_email=admin_user.email,
                action="moy_mcp.test_connection",
                target_type="mcp_provider",
                target_id=provider_code,
                details_json={"ok": res.get("ok"), "latency_ms": res.get("latency_ms")},
            )
        )
        await db.commit()
        return res
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


@router.post(
    "/admin/providers/{provider_code}/discover-tools",
    summary="Executar descoberta dinâmica de ferramentas (tools/list) e checar schema drift",
)
async def admin_discover_tools(
    provider_code: str,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_role([UserRoleEnum.ADMIN])),
):
    try:
        res = await moy_mcp_gateway.discover_provider_tools(db, provider_code, user_id=admin_user.id)
        db.add(
            AdminAuditLog(
                admin_user_id=admin_user.id,                admin_email=admin_user.email,
                action="moy_mcp.discover_tools",
                target_type="mcp_provider",
                target_id=provider_code,
                details_json={
                    "tools_count": res.get("tools_discovered_count"),
                    "schema_drift": res.get("schema_drift_detected"),
                },
            )
        )
        await db.commit()
        return res
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


class AdminTestToolRequest(BaseModel):
    tool_name: str = Field(..., min_length=2, max_length=80)
    arguments: Dict[str, Any] = Field(default_factory=dict)
    bypass_cache: bool = True


@router.post(
    "/admin/providers/{provider_code}/test-tool",
    summary="Executar ferramenta autorizada da PCI para homologação administrativa",
)
async def admin_test_tool(
    provider_code: str,
    payload: AdminTestToolRequest,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_role([UserRoleEnum.ADMIN])),
):
    if provider_code != "pci_concursos":
        raise HTTPException(status_code=400, detail="Teste direto de ferramenta MCP disponível para pci_concursos.")
    try:
        return await moy_mcp_gateway.execute_pci_discovery(
            db,
            tool_name=payload.tool_name,
            params=payload.arguments,
            user_id=admin_user.id,
            action_type="admin_test_tool",
            bypass_cache=payload.bypass_cache,
        )
    except Exception as exc:
        raise _handle_gateway_exception(exc) from exc


class AdminToggleProviderRequest(BaseModel):
    is_enabled: bool
    reason: Optional[str] = Field(default=None, max_length=300)


@router.patch(
    "/admin/providers/{provider_code}/toggle",
    summary="Ativar ou desativar provedor no Registro Central com auditoria",
)
async def admin_toggle_provider(
    provider_code: str,
    payload: AdminToggleProviderRequest,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_role([UserRoleEnum.ADMIN])),
):
    prov = await get_provider_config(db, provider_code)
    if prov is None:
        raise HTTPException(status_code=404, detail="Provedor não encontrado.")
    prov.is_enabled = payload.is_enabled
    prov.status = "active" if payload.is_enabled else "disabled"
    db.add(
        AdminAuditLog(
            admin_user_id=admin_user.id,
            admin_email=admin_user.email,
            action="moy_mcp.toggle_provider",
            target_type="mcp_provider",
            target_id=provider_code,
            details_json={"is_enabled": payload.is_enabled, "reason": payload.reason},
        )
    )
    await db.commit()
    await db.refresh(prov)
    return serialize_provider(prov)


@router.get(
    "/admin/audit-logs",
    summary="Consultar trilha de auditoria do MOY MCP Intelligence Gateway",
    dependencies=[Depends(require_role([UserRoleEnum.ADMIN]))],
)
async def admin_audit_logs(
    provider_code: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(MoyMcpToolAuditLog).order_by(desc(MoyMcpToolAuditLog.created_at)).limit(limit)
    if provider_code:
        stmt = stmt.where(MoyMcpToolAuditLog.provider_code == provider_code)
    rows = (await db.execute(stmt)).scalars().all()
    return {
        "logs": [
            {
                "id": str(r.id),
                "provider_code": r.provider_code,
                "tool_name": r.tool_name,
                "action_type": r.action_type,
                "sanitized_params": r.sanitized_params_json,
                "status": r.status,
                "http_status": r.http_status,
                "latency_ms": r.latency_ms,
                "result_count": r.result_count,
                "total_found": r.total_found,
                "cache_hit": r.cache_hit,
                "error_code": r.error_code,
                "error_message": r.error_message,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }


@router.get(
    "/admin/metrics",
    summary="Consultar métricas agregadas do MOY MCP Intelligence Gateway",
    dependencies=[Depends(require_role([UserRoleEnum.ADMIN]))],
)
async def admin_metrics(db: AsyncSession = Depends(get_db)):
    return await get_gateway_metrics(db)


@router.post(
    "/admin/cache/purge",
    summary="Expurgar cache temporário expirado conforme política de retenção",
)
async def admin_purge_cache(
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_role([UserRoleEnum.ADMIN])),
):
    res = await moy_mcp_gateway.purge_expired_cache(db)
    db.add(
        AdminAuditLog(
            admin_user_id=admin_user.id,
            admin_email=admin_user.email,
            action="moy_mcp.purge_cache",
            target_type="mcp_cache",
            target_id="all",
            details_json=res,
        )
    )
    await db.commit()
    return res
