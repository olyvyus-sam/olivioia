"""Testes automatizados da incorporação comercial Go-Live (preços, bloqueio real e webhook adversarial)."""
import json
import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.api.v1.api import api_router
from app.api.v1.endpoints.subscriptions import abacatepay_payment_webhook
from app.core.config import settings
from app.models.subscription import AccessStateEnum
from app.services.access_control import AccessControlService
from app.services.plan_pricing import (
    DEFAULT_PLAN_PRICE_CENTS,
    PIX_DISCOUNT_PERCENTAGES,
    pix_price_cents,
)


def test_canonical_plan_prices_in_integer_cents():
    """Garante fonte única de verdade em centavos inteiros: R$ 123,40 / R$ 220,71 / R$ 359,91."""
    assert pix_price_cents("TRIMESTRAL", DEFAULT_PLAN_PRICE_CENTS["TRIMESTRAL"]) == 12340
    assert pix_price_cents("SEMESTRAL", DEFAULT_PLAN_PRICE_CENTS["SEMESTRAL"]) == 22071
    assert pix_price_cents("ANUAL", DEFAULT_PLAN_PRICE_CENTS["ANUAL"]) == 35991
    assert PIX_DISCOUNT_PERCENTAGES == {"TRIMESTRAL": 5, "SEMESTRAL": 8, "ANUAL": 10}


def test_educational_routers_have_require_active_access_dependency():
    """Garante que os routers educacionais protegidos exigem require_active_access no backend."""
    protected_prefixes = (
        "/error-notebook",
        "/simulated-exams",
        "/lei-seca",
        "/vade-mecum",
        "/study-plans",
        "/bancas",
        "/banca-dna",
        "/audio",
        "/intelligence",
    )
    for prefix in protected_prefixes:
        matching = [r for r in api_router.routes if getattr(r, "path", "").startswith(prefix)]
        assert matching, f"Nenhuma rota encontrada para {prefix}"
        for route in matching:
            dep_names = [
                getattr(d.call, "__name__", "")
                for d in getattr(route, "dependant", SimpleNamespace(dependencies=[])).dependencies
            ]
            assert "require_active_access" in dep_names, (
                f"Rota {route.path} sem require_active_access! Deps: {dep_names}"
            )


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "state,expected_code",
    [
        (AccessStateEnum.TRIAL_EXPIRED.value, "ACCESS_EXPIRED"),
        (AccessStateEnum.SUBSCRIPTION_EXPIRED.value, "ACCESS_EXPIRED"),
        ("PAYMENT_PENDING", "PAYMENT_PENDING"),
        (AccessStateEnum.ACCESS_BLOCKED.value, "ACCESS_BLOCKED"),
    ],
)
async def test_enforce_active_access_distinguishes_block_causes(state, expected_code):
    """Distingue trial expirado, assinatura vencida, pagamento pendente e bloqueio administrativo."""
    fake_user = SimpleNamespace(id=uuid.uuid4())
    with patch.object(
        AccessControlService,
        "evaluate_user_access",
        new=AsyncMock(return_value={"has_access": False, "state": state}),
    ):
        with pytest.raises(HTTPException) as exc:
            await AccessControlService.enforce_active_access(AsyncMock(), fake_user)
        assert exc.value.status_code == 403
        assert exc.value.detail["code"] == expected_code
        assert exc.value.detail["state"] == state


async def _signature(req):
    import hmac, base64
    return base64.b64encode(hmac.digest(settings.ABACATEPAY_PUBLIC_KEY.encode(), await req.body(), "sha256")).decode()


def _make_request(payload: dict) -> Request:
    raw = json.dumps(payload).encode("utf-8")

    async def receive():
        return {"type": "http.request", "body": raw, "more_body": False}

    return Request({"type": "http", "method": "POST", "path": "/webhooks/abacatepay", "headers": []}, receive)


@pytest.mark.asyncio
async def test_webhook_rejects_invalid_secret():
    req = _make_request({"event": "transparent.completed", "data": {"id": "pay_1"}})
    with patch.object(settings, "ABACATEPAY_WEBHOOK_SECRET", "real_secret_value"):
        with pytest.raises(HTTPException) as exc:
            await abacatepay_payment_webhook(
                request=req,
                db=AsyncMock(),
                webhook_secret_query=None,
                x_webhook_secret="wrong_secret",
                x_webhook_signature=None,
            )
        assert exc.value.status_code == 401


@pytest.mark.asyncio
async def test_webhook_rejects_divergent_payment_amount():
    """Pagamento com valor divergente (ex.: 100 centavos para Trimestral 12340) deve ser rejeitado com HTTP 400."""
    uid = uuid.uuid4()
    plan = SimpleNamespace(id=uuid.uuid4(), code="TRIMESTRAL", price_cents=12990, duration_months=3)
    req = _make_request({
        "event": "transparent.completed",
        "devMode": True,
        "data": {
            "id": "pay_tampered_1",
            "amount": 100,
            "status": "PAID",
            "metadata": {"user_id": str(uid), "plan_code": "TRIMESTRAL"},
        },
    })

    def _res(mapping=None, scalar=None):
        r = MagicMock()
        r.mappings.return_value.first.return_value = mapping
        r.scalar_one_or_none.return_value = scalar
        return r

    db = AsyncMock()
    contract = _res(mapping=dict(
        id=uuid.uuid4(), user_id=uid, accepted=True, plan_code="TRIMESTRAL",
        final_price_cents=12340, payment_method="PIX", original_price_cents=12990,
        contract_status="awaiting_payment", payment_status="pending",
        external_payment_id="pay_tampered_1", contract_number="OLV-2026-000001",
    ))
    db.execute = AsyncMock(side_effect=[None, _res(), contract])
    db.add = MagicMock()

    with patch.object(settings, "BRAND_NAME", "MOY"), patch.object(settings, "ABACATEPAY_WEBHOOK_SECRET", "test_wh_secret"):
        with pytest.raises(HTTPException) as exc:
            await abacatepay_payment_webhook(
                request=req,
                db=db,
                webhook_secret_query=None,
                x_webhook_secret="test_wh_secret",
                x_webhook_signature=await _signature(req),
            )
        assert exc.value.status_code == 400
        assert "Valor pago divergente" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_webhook_rejects_cross_user_payment_mismatch():
    """Pagamento vinculado ao usuário A com metadata do usuário B deve ser rejeitado com HTTP 400."""
    uid_a = uuid.uuid4()
    uid_b = uuid.uuid4()
    req = _make_request({
        "event": "transparent.completed",
        "devMode": True,
        "data": {
            "id": "pay_cross_user_1",
            "amount": 12340,
            "status": "PAID",
            "metadata": {"user_id": str(uid_b), "plan_code": "TRIMESTRAL"},
        },
    })

    def _res(mapping=None, scalar=None):
        r = MagicMock()
        r.mappings.return_value.first.return_value = mapping
        r.scalar_one_or_none.return_value = scalar
        return r

    db = AsyncMock()
    contract = _res(mapping=dict(
        id=uuid.uuid4(), user_id=uid_a, accepted=True, plan_code="TRIMESTRAL",
        final_price_cents=12340, payment_method="PIX", original_price_cents=12990,
        contract_status="awaiting_payment", payment_status="pending",
        external_payment_id="pay_cross_user_1", contract_number="OLV-2026-000002",
    ))
    db.execute = AsyncMock(side_effect=[None, _res(), contract])
    db.add = MagicMock()

    with patch.object(settings, "BRAND_NAME", "MOY"), patch.object(settings, "ABACATEPAY_WEBHOOK_SECRET", "test_wh_secret"):
        with pytest.raises(HTTPException) as exc:
            await abacatepay_payment_webhook(
                request=req,
                db=db,
                webhook_secret_query=None,
                x_webhook_secret="test_wh_secret",
                x_webhook_signature=await _signature(req),
            )
        assert exc.value.status_code == 400
        assert "divergente de usuário" in str(exc.value.detail)
