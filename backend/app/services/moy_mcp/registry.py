"""Registro Central de Provedores do MOY MCP Intelligence Gateway (Seção 20)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.moy_mcp import MoyMcpProviderConfig
from app.services.moy_mcp.access_policy import PCI_ALLOWED_TOOLS, PCI_AUTHORIZATION_SCOPE


def default_provider_seeds() -> List[Dict[str, Any]]:
    return [
        {
            "provider_code": "pci_concursos",
            "display_name": "PCI Concursos (MCP Oficial)",
            "category": "PRIMARY_DISCOVERY",
            "classification_label": "PROVEDOR PRIMÁRIO DE DESCOBERTA",
            "endpoint_url": settings.MOY_PCI_MCP_URL,
            "protocol_version": "2025-06-18",
            "priority": 10,
            "status": "configured",
            "is_enabled": settings.MOY_MCP_ENABLED,
            "authorization_status": "AUTHORIZED_RESTRICTED",
            "authorization_scope_json": PCI_AUTHORIZATION_SCOPE,
            "terms_summary": PCI_AUTHORIZATION_SCOPE["notes"],
            "retention_policy_json": {
                "allow_permanent_corpus_mirror": False,
                "allow_metadata_storage": True,
                "allow_pdf_mirroring": False,
                "cache_ttl_seconds": settings.MOY_MCP_CACHE_TTL_SECONDS,
                "auto_purge_expired_cache": True,
            },
            "cache_policy_json": {
                "enabled": True,
                "ttl_seconds": settings.MOY_MCP_CACHE_TTL_SECONDS,
                "coalescing": True,
                "scope": "metadata_only",
            },
            "cache_ttl_seconds": settings.MOY_MCP_CACHE_TTL_SECONDS,
            "rate_limit_per_min": settings.MOY_MCP_RATE_LIMIT_PER_MIN,
            "auth_mode": "public_mcp_authorized",
            "allowed_tools_json": list(PCI_ALLOWED_TOOLS),
        },
        {
            "provider_code": "official_sources",
            "display_name": "Fontes Oficiais (DOU / INLABS / Órgãos & Bancas)",
            "category": "OFFICIAL_DOCUMENT_VALIDATION",
            "classification_label": "PROVEDORES DE VALIDAÇÃO DOCUMENTAL",
            "endpoint_url": "https://www.in.gov.br/",
            "protocol_version": "https-official",
            "priority": 20,
            "status": "active",
            "is_enabled": settings.MOY_MCP_OFFICIAL_SOURCE_VALIDATION,
            "authorization_status": "PUBLIC_OFFICIAL_DATA",
            "authorization_scope_json": {
                "commercial_integration": True,
                "official_authority": True,
                "sources": [
                    "https://www.in.gov.br/",
                    "https://inlabs.in.gov.br/acessar.php",
                    "https://dados.gov.br/",
                ],
            },
            "terms_summary": "Fontes oficiais governamentais e portais institucionais para validação documental definitiva.",
            "retention_policy_json": {"allow_official_edital_versioning": True, "hash_required": True},
            "cache_policy_json": {"enabled": True, "ttl_seconds": 3600},
            "cache_ttl_seconds": 3600,
            "rate_limit_per_min": 30,
            "auth_mode": "none_or_institutional",
            "allowed_tools_json": ["validate_official_url", "list_official_sources"],
        },
        {
            "provider_code": "api_das_questoes",
            "display_name": "API das Questões (MOY Question Gateway)",
            "category": "STRUCTURED_QUESTIONS",
            "classification_label": "PROVEDOR CANÔNICO DE QUESTÕES ESTRUTURADAS",
            "endpoint_url": settings.API_DAS_QUESTOES_BASE_URL,
            "protocol_version": "rest-v1-via-question-gateway",
            "priority": 30,
            "status": "active" if settings.API_DAS_QUESTOES_ENABLED else "disabled",
            "is_enabled": settings.API_DAS_QUESTOES_ENABLED,
            "authorization_status": "COMMERCIAL_PLAN_PRO",
            "authorization_scope_json": {
                "plan": "PRO",
                "monthly_cost_brl": 39.90,
                "monthly_request_limit": settings.API_DAS_QUESTOES_MONTHLY_REQUEST_LIMIT,
                "monthly_question_limit": settings.API_DAS_QUESTOES_MONTHLY_QUESTION_LIMIT,
                "cache_ttl_days": settings.API_DAS_QUESTOES_CACHE_TTL_DAYS,
                "centralized_in": "MOY Question Gateway",
            },
            "terms_summary": "Plano Pro comercial (R$ 39,90/mês) centralizado exclusivamente no MOY Question Gateway.",
            "retention_policy_json": {"cache_ttl_days": settings.API_DAS_QUESTOES_CACHE_TTL_DAYS},
            "cache_policy_json": {"enabled": True, "ttl_days": settings.API_DAS_QUESTOES_CACHE_TTL_DAYS},
            "cache_ttl_seconds": 86400,
            "rate_limit_per_min": settings.API_DAS_QUESTOES_RATE_LIMIT_PER_MIN,
            "auth_mode": "api_key_header",
            "allowed_tools_json": ["question_gateway_search"],
        },
    ]


async def ensure_default_providers(db: AsyncSession) -> List[MoyMcpProviderConfig]:
    """Garante que o registro central de provedores exista de forma idempotente."""
    existing_res = await db.execute(select(MoyMcpProviderConfig))
    existing = {row.provider_code: row for row in existing_res.scalars().all()}
    created = False

    for seed in default_provider_seeds():
        code = seed["provider_code"]
        if code not in existing:
            row = MoyMcpProviderConfig(**seed)
            db.add(row)
            existing[code] = row
            created = True

    if created:
        await db.commit()
        for row in existing.values():
            await db.refresh(row)

    return sorted(existing.values(), key=lambda r: r.priority)


async def get_provider_config(db: AsyncSession, provider_code: str) -> Optional[MoyMcpProviderConfig]:
    await ensure_default_providers(db)
    res = await db.execute(
        select(MoyMcpProviderConfig).where(MoyMcpProviderConfig.provider_code == provider_code)
    )
    return res.scalar_one_or_none()


def serialize_provider(row: MoyMcpProviderConfig) -> Dict[str, Any]:
    total = (row.success_count or 0) + (row.error_count or 0)
    success_rate = round((row.success_count / total) * 100.0, 2) if total > 0 else None
    return {
        "id": str(row.id),
        "provider_code": row.provider_code,
        "display_name": row.display_name,
        "category": row.category,
        "classification_label": row.classification_label,
        "endpoint_url": row.endpoint_url,
        "protocol_version": row.protocol_version,
        "priority": row.priority,
        "status": row.status,
        "is_enabled": row.is_enabled,
        "authorization_status": row.authorization_status,
        "authorization_scope": row.authorization_scope_json or {},
        "terms_summary": row.terms_summary,
        "retention_policy": row.retention_policy_json or {},
        "cache_policy": row.cache_policy_json or {},
        "cache_ttl_seconds": row.cache_ttl_seconds,
        "rate_limit_per_min": row.rate_limit_per_min,
        "auth_mode": row.auth_mode,
        "capabilities": row.capabilities_json or {},
        "discovered_tools": row.discovered_tools_json or [],
        "allowed_tools": row.allowed_tools_json or [],
        "last_checked_at": row.last_checked_at.isoformat() if row.last_checked_at else None,
        "last_query_at": row.last_query_at.isoformat() if row.last_query_at else None,
        "last_response_summary": row.last_response_summary,
        "last_latency_ms": row.last_latency_ms,
        "success_count": row.success_count,
        "error_count": row.error_count,
        "success_rate_pct": success_rate,
        "circuit_state": row.circuit_state,
        "circuit_opened_at": row.circuit_opened_at.isoformat() if row.circuit_opened_at else None,
        "failure_history": row.failure_history_json or [],
    }
