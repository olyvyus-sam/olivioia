import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app
from app.core.database import get_db


@pytest.mark.asyncio
async def test_health_monitors_all_six_services():
    async with AsyncClient(base_url="http://127.0.0.1:8000") as client:
        res = await client.get("/api/v1/health")
    assert res.status_code == 200
    data = res.json()
    for svc in ("api", "database", "redis", "qdrant", "ollama", "mcp"):
        assert svc in data["services"]


@pytest.mark.asyncio
async def test_abacatepay_webhook_rejects_unauthenticated():
    async def no_db():
        yield None

    app.dependency_overrides[get_db] = no_db
    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.post(
                "/api/v1/subscriptions/webhooks/abacatepay",
                json={"event": "transparent.completed"},
            )
    finally:
        app.dependency_overrides.pop(get_db, None)
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_forgot_password_cpf_is_neutral_no_enumeration():
    async with AsyncClient(base_url="http://127.0.0.1:8000") as client:
        res = await client.post("/api/v1/auth/forgot-password-cpf", json={"cpf": "000.000.000-00"})
    assert res.status_code == 200
    body = res.json()
    assert body["masked_email"] == ""
    assert "Se o CPF informado estiver cadastrado" in body["message"]


@pytest.mark.asyncio
async def test_essays_routes_require_auth():
    async with AsyncClient(base_url="http://127.0.0.1:8000") as client:
        res = await client.get("/api/v1/essays")
    assert res.status_code == 401
