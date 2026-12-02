from fastapi import APIRouter, Depends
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
    services_status["mcp"] = await _check_http_service(f"{settings.CONCURSO_MCP_URL.rstrip('/')}/health")

    is_all_healthy = all(s == "healthy" for s in services_status.values())
    return HealthCheckResponse(
        status="healthy" if is_all_healthy else "degraded",
        environment=settings.ENVIRONMENT,
        version="0.1.0",
        services=services_status,
    )
