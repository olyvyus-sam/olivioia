from fastapi import APIRouter, Depends, Response
import httpx
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis
from app.core.config import settings
from app.core.database import get_db
from app.schemas.health import HealthCheckResponse

router = APIRouter()


async def _check_http_service(url: str, timeout: float = 2.5) -> str:
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                return "healthy"
            return f"unhealthy: HTTP {resp.status_code}"
    except Exception as exc:
        return f"unhealthy: {type(exc).__name__}"


@router.get("", response_model=HealthCheckResponse)
async def check_health(db: AsyncSession = Depends(get_db)):
    """Verifica a integridade da API, PostgreSQL, Redis, Qdrant, Ollama e MCP."""
    services_status = {"api": "healthy"}

    try:
        await db.execute(text("SELECT 1"))
        services_status["database"] = "healthy"
    except Exception as exc:
        services_status["database"] = f"unhealthy: {type(exc).__name__}"

    try:
        r = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        await r.ping()
        await r.close()
        services_status["redis"] = "healthy"
    except Exception as exc:
        services_status["redis"] = f"unhealthy: {type(exc).__name__}"

    services_status["qdrant"] = await _check_http_service(f"{settings.CONCURSO_QDRANT_URL.rstrip('/')}/readyz")
    services_status["ollama"] = await _check_http_service(f"{settings.CONCURSO_OLLAMA_BASE_URL.rstrip('/')}/api/tags")
    if settings.MOY_MCP_LEGACY_FALLBACK_ENABLED:
        services_status["mcp"] = await _check_http_service(f"{settings.CONCURSO_MCP_URL.rstrip('/')}/health")
    else:
        # MOY MCP Intelligence Gateway independente (saúde da app não depende de provedor externo)
        from app.services.moy_mcp.circuit_breaker import circuit_breaker_registry
        cb_state = circuit_breaker_registry.get("pci_concursos").state
        services_status["mcp"] = "healthy" if settings.MOY_MCP_ENABLED else "disabled"
        services_status["moy_mcp_pci"] = "healthy" if cb_state != "OPEN" else "degraded_circuit_open"

    core_keys = ("api", "database", "redis", "qdrant", "ollama")
    is_all_healthy = all(services_status.get(k) == "healthy" for k in core_keys)
    return HealthCheckResponse(
        status="healthy" if is_all_healthy else "degraded",
        environment=settings.ENVIRONMENT,
        version="0.1.0",
        services=services_status,
    )


@router.get("/maintenance", summary="Estado público dos escopos independentes de manutenção")
async def get_public_maintenance_status(
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Retorna o estado efetivo (imediato ou agendado) de cada escopo de manutenção."""
    from app.services.maintenance_service import get_public_maintenance_snapshot

    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return await get_public_maintenance_snapshot(db, use_cache=True)
