from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis
from app.core.config import settings
from app.core.database import get_db
from app.schemas.health import HealthCheckResponse

router = APIRouter()


@router.get("", response_model=HealthCheckResponse)
async def check_health(db: AsyncSession = Depends(get_db)):
    """Verifica a integridade geral da API, do banco PostgreSQL e do Redis dedicado."""
    services_status = {"api": "healthy"}

    # Checagem do PostgreSQL
    try:
        await db.execute(text("SELECT 1"))
        services_status["database"] = "healthy"
    except Exception as exc:
        services_status["database"] = f"unhealthy: {str(exc)}"

    # Checagem do Redis
    try:
        r = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        await r.ping()
        await r.close()
        services_status["redis"] = "healthy"
    except Exception as exc:
        services_status["redis"] = f"unhealthy: {str(exc)}"

    is_all_healthy = all(status == "healthy" for status in services_status.values())

    return HealthCheckResponse(
        status="healthy" if is_all_healthy else "degraded",
        environment=settings.ENVIRONMENT,
        version="0.1.0",
        services=services_status,
    )
