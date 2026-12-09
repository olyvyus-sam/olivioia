import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_monitors_all_six_services(client: AsyncClient, health_dependencies):
    res = await client.get("/api/v1/health")
    assert res.status_code == 200
    data = res.json()
    for svc in ("api", "database", "redis", "qdrant", "ollama", "mcp"):
        assert data["services"][svc] == "healthy"


@pytest.mark.asyncio
async def test_asaas_webhook_rejects_unauthenticated(client: AsyncClient):
    res = await client.post("/api/v1/subscriptions/webhooks/asaas", json={"event": "PAYMENT_RECEIVED"})
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_forgot_password_cpf_is_neutral_no_enumeration(client: AsyncClient):
    res = await client.post("/api/v1/auth/forgot-password-cpf", json={"cpf": "000.000.000-00"})
    assert res.status_code == 200
    body = res.json()
    assert body["masked_email"] == ""
    assert "Se o CPF informado estiver cadastrado" in body["message"]


@pytest.mark.asyncio
async def test_essays_routes_require_auth(client: AsyncClient):
    res = await client.get("/api/v1/essays")
    assert res.status_code == 401
