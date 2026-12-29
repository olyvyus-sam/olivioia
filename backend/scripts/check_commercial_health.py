"""Read-only infrastructure probes for the isolated Compose candidate."""
import asyncio
import json
import os

import httpx
from redis.asyncio import Redis
from sqlalchemy import text
from app.core.config import settings
from app.core.database import engine
from app.services.moy_mcp.health import check_moy_mcp_health
from app.services.question_gateway.gateway_service import question_gateway_service


async def main():
    assert engine.url.host == "moy-commercial-test-db"
    assert engine.url.database == "moy_commercial_test"
    assert settings.ENVIRONMENT == "staging"
    assert not settings.PAYMENTS_ENABLED and not settings.CHECKOUT_ENABLED
    statuses = {}
    async with engine.connect() as conn:
        statuses["postgres"] = await conn.scalar(text("SELECT version_num FROM alembic_version"))
    await engine.dispose()
    async with Redis.from_url(settings.REDIS_URL) as redis:
        statuses["redis"] = await redis.ping()
    async with httpx.AsyncClient(timeout=10, trust_env=False) as client:
        for key, url in (
            ("qdrant", settings.CONCURSO_QDRANT_URL + "/readyz"),
            ("ollama", settings.CONCURSO_OLLAMA_BASE_URL + "/api/tags"),
            ("litellm", os.getenv("LITELLM_BASE_URL", "http://concurso-litellm:4000") + "/health/liveliness"),
            ("frontend", "http://guard/"),
            ("plans", "http://guard/api/v1/subscriptions/public/plans"),
            ("backend", "http://guard/api/v1/health"),
            ("anonymous", "http://guard/api/v1/bancas"),
        ):
            try:
                r = await client.get(url, follow_redirects=False)
                statuses[key] = r.status_code
                if key == "backend":
                    statuses["services"] = r.json()["services"]
                    root = await client.get("http://127.0.0.1:8000/")
                    statuses["sha"] = root.json()["git_sha"]
                if key == "ollama":
                    statuses["models"] = len(r.json()["models"])
            except Exception as exc:
                statuses[key] = type(exc).__name__
    pci = await check_moy_mcp_health(live_probe=True)
    statuses["pci"] = pci["status"]
    statuses["tools"] = pci.get("tools_discovered_count", 0)
    statuses["drift"] = pci.get("schema_drift_detected")
    qg = await question_gateway_service.get_adapter("api_das_questoes").health_check()
    statuses["question_gateway"] = qg.status
    statuses["authenticated"] = qg.authenticated
    print(json.dumps(statuses))
    assert all(statuses["services"][k] == "healthy" for k in
               ("api", "database", "redis", "qdrant", "ollama", "moy_mcp_pci"))
    assert statuses["postgres"] == "024_commercial_schema" and statuses["redis"]
    assert all(statuses[k] == 200 for k in ("qdrant", "ollama", "litellm", "frontend", "plans", "backend"))
    assert statuses["anonymous"] == 401 and statuses["sha"] == os.environ["GIT_COMMIT_SHA"]
    assert statuses["models"] and statuses["tools"] and statuses["pci"] == "healthy"
    assert statuses["authenticated"] and statuses["question_gateway"] == "healthy"


asyncio.run(main())
