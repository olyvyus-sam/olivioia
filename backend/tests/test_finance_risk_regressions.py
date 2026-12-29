"""Regressões de risco financeiro (PIX, webhook, estorno/disputa e financeiro manual)."""
import base64
import hashlib
import hmac
import json
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.api.v1.endpoints import admin_essential
from app.api.v1.endpoints import contracts as contracts_endpoint
from app.api.v1.endpoints import subscriptions as subscriptions_endpoint
from app.api.v1.endpoints.subscriptions import (
    abacatepay_payment_webhook,
    check_pix_payment_status,
    _validate_moy_webhook_event,
)
from app.core.config import settings
from app.models.essential_ops import FinancialRevenue
from app.models.subscription import AccessEntitlement, AccessStateEnum, Subscription, SubscriptionEvent
from app.services import contracts_service
from app.services.access_control import AbacatePayPaymentProvider, AccessControlService
from app.services.entitlement_service import entitlement_service
from app.services.plan_pricing import DEFAULT_PLAN_PRICE_CENTS


class _Result:
    def __init__(self, *, scalar=None, mapping=None, rowcount=0):
        self._scalar = scalar
        self._mapping = mapping
        self.rowcount = rowcount

    def mappings(self):
        return self

    def first(self):
        return self._mapping

    def scalar_one_or_none(self):
        return self._scalar


class _FakePlanDb:
    def __init__(self, plan):
        self.plan = plan

    async def execute(self, _statement):
        return _Result(scalar=self.plan)


def _plan(code="TRIMESTRAL"):
    return SimpleNamespace(
        id=uuid.uuid4(),
        code=code,
        price_cents=DEFAULT_PLAN_PRICE_CENTS[code],
        duration_months=3,
        is_active=True,
    )


def _base_provider_patches(monkeypatch):
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    monkeypatch.setattr(settings, "CHECKOUT_ENABLED", True)
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "abacatepay")
    monkeypatch.setattr(settings, "ABACATEPAY_API_KEY", "abc_test_placeholder")
    monkeypatch.setattr(settings, "ABACATEPAY_PUBLIC_KEY", "test-public-key")
    monkeypatch.setattr(settings, "ABACATEPAY_WEBHOOK_SECRET", "test-webhook-secret")
    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    monkeypatch.setattr(settings, "ENVIRONMENT", "staging")


# ---------------------------------------------------------------------------
# access_control.py / contracts.py: timeout, confirmação e vínculo estável
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_pix_provider_timeout_returns_ambiguous_504_with_stable_external_id(monkeypatch):
    _base_provider_patches(monkeypatch)
    calls = []

    class _TimeoutClient:
        def __init__(self, **_kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, url, *, headers, json):
            calls.append({"url": url, "json": json})
            raise httpx.TimeoutException("timeout")

    monkeypatch.setattr(httpx, "AsyncClient", _TimeoutClient)
    contract_id = str(uuid.uuid4())
    plan = _plan("TRIMESTRAL")
    with pytest.raises(HTTPException) as exc:
        await AbacatePayPaymentProvider().create_checkout_session(
            _FakePlanDb(plan), uuid.uuid4(), "TRIMESTRAL",
            external_id=contract_id, contract_id=contract_id, confirm_before_bind=True,
        )
    assert exc.value.status_code == 504
    assert exc.value.detail["code"] == "PAYMENT_CONFIRMATION_PENDING"
    assert exc.value.detail["external_id"] == contract_id
    assert calls[0]["json"]["data"]["externalId"] == contract_id
    assert calls[0]["json"]["data"]["metadata"]["contract_id"] == contract_id


@pytest.mark.asyncio
async def test_pix_provider_confirm_before_bind_rejects_unconfirmed_payment(monkeypatch):
    _base_provider_patches(monkeypatch)
    methods = []

    class _Client:
        def __init__(self, **_kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, _url, *, headers, json):
            return SimpleNamespace(
                status_code=200,
                json=lambda: {"data": {"id": "pay_unconfirmed", "status": "PENDING"}},
            )

        async def get(self, url, *, params, headers):
            methods.append(("GET", url, params))
            return SimpleNamespace(status_code=404, json=lambda: {"error": "not found"})

    monkeypatch.setattr(httpx, "AsyncClient", _Client)
    contract_id = str(uuid.uuid4())
    with pytest.raises(HTTPException) as exc:
        await AbacatePayPaymentProvider().create_checkout_session(
            _FakePlanDb(_plan("TRIMESTRAL")), uuid.uuid4(), "TRIMESTRAL",
            external_id=contract_id, contract_id=contract_id, confirm_before_bind=True,
        )
    assert exc.value.status_code == 504
    assert exc.value.detail["code"] == "PAYMENT_CONFIRMATION_PENDING"
    assert methods and methods[0][1].endswith("/transparents/check")


@pytest.mark.asyncio
async def test_pix_provider_confirm_before_bind_validates_amount_and_contract(monkeypatch):
    _base_provider_patches(monkeypatch)
    seen_params = {}

    class _Client:
        def __init__(self, **_kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, _url, *, headers, json):
            seen_params["ext"] = json["data"]["externalId"]
            return SimpleNamespace(
                status_code=200,
                json=lambda: {"data": {"id": "pay_ok", "status": "PENDING", "externalId": seen_params["ext"]}},
            )

        async def get(self, _url, *, params, headers):
            return SimpleNamespace(
                status_code=200,
                json=lambda: {"data": {
                    "id": "pay_ok", "status": "PENDING", "amount": 12340,
                    "externalId": seen_params.get("ext"),
                }},
            )

    monkeypatch.setattr(httpx, "AsyncClient", _Client)
    contract_id = str(uuid.uuid4())
    result = await AbacatePayPaymentProvider().create_checkout_session(
        _FakePlanDb(_plan("TRIMESTRAL")), uuid.uuid4(), "TRIMESTRAL",
        full_pix=False, expected=12340, external_id=contract_id, contract_id=contract_id,
        confirm_before_bind=True,
    )
    assert result["payment_id"] == "pay_ok"
    assert result["external_id"] == contract_id


class _FakeEndpointDb:
    def __init__(self, *, pending=None, attempt=None, bound_checkout=None, scalar_values=None):
        self.pending = pending
        self.attempt = attempt
        self.bound_checkout = bound_checkout
        self.scalar_values = list(scalar_values or [])
        self.calls = []
        self.added = []
        self.committed = 0

    async def execute(self, statement, params=None):
        sql = str(statement)
        self.calls.append((sql, params))
        if "FOR UPDATE" in sql and "users" in sql:
            return _Result()
        if "FROM customer_contracts c" in sql and "awaiting_payment" in sql:
            return _Result(mapping=self.pending)
        if "FROM contract_events" in sql:
            if params and params.get("etype") == "PAYMENT_ATTEMPT_BOUND":
                return _Result(scalar=json.dumps(self.bound_checkout) if self.bound_checkout is not None else None)
            if params and "etype" in params:
                return _Result(scalar=None)
            return _Result(scalar=json.dumps(self.attempt) if self.attempt is not None else None)
        return _Result()

    async def scalar(self, statement, params=None):
        value = self.scalar_values.pop(0) if self.scalar_values else False
        return value

    def add(self, obj):
        self.added.append(obj)

    async def commit(self):
        self.committed += 1

    async def flush(self):
        return None


def _preview(code="TRIMESTRAL"):
    return {
        "offer_code": "PROP-20261229-ABCDEF",
        "contract_version_id": str(uuid.uuid4()),
        "content_sha256": "a" * 64,
        "final_price_cents": 12340,
        "original_price_cents": 12990,
        "discount_percentage": 5,
        "customer": {"name": "Pessoa", "email": "x@example.invalid", "taxId": "00000000000"},
    }


def _checkout_body(contract_version_id, digest="a" * 64):
    return contracts_endpoint.AcceptAndCheckoutRequest(
        plan_code="TRIMESTRAL",
        accepted_contract=True,
        offer="PROP-20261229-ABCDEF",
        digest=digest,
        version_id=contract_version_id,
        method="pix",
    )


def _request_with_headers():
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/v1/contracts/accept-and-checkout",
        "headers": [(b"user-agent", b"pytest")],
        "client": ("127.0.0.1", 12345),
    }
    return Request(scope)


@pytest.mark.asyncio
async def test_accept_checkout_replay_is_idempotent_and_never_recharges(monkeypatch):
    _base_provider_patches(monkeypatch)
    monkeypatch.setattr(settings, "MOY_CONTRACT_ACTIVE", True)
    user = SimpleNamespace(id=uuid.uuid4(), is_active=True)
    preview = _preview()
    pending = {
        "id": uuid.uuid4(),
        "contract_number": "OLV-2026-000001",
        "verification_code": "verify-code-123",
        "content_sha256": "a" * 64,
        "contract_status": "awaiting_payment",
        "payment_status": "pending",
        "external_payment_id": "pay_bound",
        "plan_code": "TRIMESTRAL",
        "plan_name": "Plano Trimestral",
        "final_price_cents": 12340,
        "payment_method": "PIX",
    }
    db = _FakeEndpointDb(
        pending=pending,
        bound_checkout={
            "mode": "transparent_pix", "payment_id": "pay_bound", "status": "PENDING", "amount_cents": 12340,
        },
        scalar_values=[True],
    )
    monkeypatch.setattr(AccessControlService, "evaluate_user_access", AsyncMock(return_value={"state": "TRIAL_ACTIVE"}))
    monkeypatch.setattr(contracts_endpoint, "_offer", AsyncMock(return_value=preview))
    provider = AsyncMock()
    monkeypatch.setattr(contracts_endpoint, "payment_provider", provider)

    result = await contracts_endpoint.accept_contract_and_start_checkout(
        _checkout_body(preview["contract_version_id"]), _request_with_headers(), user, db,
    )
    assert result["idempotent_replay"] is True
    assert result["checkout"]["payment_id"] == "pay_bound"
    provider.create_checkout_session.assert_not_awaited()


@pytest.mark.asyncio
async def test_accept_checkout_ambiguous_attempt_blocks_new_charge(monkeypatch):
    _base_provider_patches(monkeypatch)
    monkeypatch.setattr(settings, "MOY_CONTRACT_ACTIVE", True)
    user = SimpleNamespace(id=uuid.uuid4(), is_active=True)
    preview = _preview()
    pending = {
        "id": uuid.uuid4(),
        "contract_number": "OLV-2026-000002",
        "verification_code": "verify-code-456",
        "content_sha256": "a" * 64,
        "contract_status": "awaiting_payment",
        "payment_status": "pending",
        "external_payment_id": None,
        "plan_code": "TRIMESTRAL",
        "plan_name": "Plano Trimestral",
        "final_price_cents": 12340,
        "payment_method": "PIX",
    }
    db = _FakeEndpointDb(
        pending=pending,
        attempt={"method": "pix", "status": "ambiguous"},
        scalar_values=[True],
    )
    monkeypatch.setattr(AccessControlService, "evaluate_user_access", AsyncMock(return_value={"state": "TRIAL_ACTIVE"}))
    monkeypatch.setattr(contracts_endpoint, "_offer", AsyncMock(return_value=preview))
    provider = AsyncMock()
    monkeypatch.setattr(contracts_endpoint, "payment_provider", provider)

    with pytest.raises(HTTPException) as exc:
        await contracts_endpoint.accept_contract_and_start_checkout(
            _checkout_body(preview["contract_version_id"]), _request_with_headers(), user, db,
        )
    assert exc.value.status_code == 504
    assert exc.value.detail["code"] == "PAYMENT_CONFIRMATION_PENDING"
    provider.create_checkout_session.assert_not_awaited()


@pytest.mark.asyncio
async def test_accept_checkout_binds_stable_contract_external_id(monkeypatch):
    _base_provider_patches(monkeypatch)
    monkeypatch.setattr(settings, "MOY_CONTRACT_ACTIVE", True)
    user = SimpleNamespace(id=uuid.uuid4(), is_active=True)
    preview = _preview()
    contract_id = str(uuid.uuid4())
    contract_info = {
        "contract_id": contract_id,
        "contract_number": "OLV-2026-000003",
        "verification_code": "verify-code-789",
        "content_sha256": "a" * 64,
        "pdf_filename": "contrato.pdf",
        "contract_status": "awaiting_payment",
        "payment_status": "pending",
        "plan_name": "Plano Trimestral",
        "final_price_formatted": "R$ 123,40",
    }
    db = _FakeEndpointDb(scalar_values=[False, True])
    monkeypatch.setattr(AccessControlService, "evaluate_user_access", AsyncMock(return_value={"state": "TRIAL_ACTIVE"}))
    monkeypatch.setattr(contracts_endpoint, "_offer", AsyncMock(return_value=preview))
    monkeypatch.setattr(contracts_endpoint, "create_and_persist_contract", AsyncMock(return_value=contract_info))
    provider = AsyncMock()
    provider.create_checkout_session = AsyncMock(return_value={
        "mode": "transparent_pix", "payment_id": "pay_new", "status": "PENDING",
        "amount_cents": 12340, "external_id": contract_id, "contract_id": contract_id,
    })
    monkeypatch.setattr(contracts_endpoint, "payment_provider", provider)

    result = await contracts_endpoint.accept_contract_and_start_checkout(
        _checkout_body(preview["contract_version_id"]), _request_with_headers(), user, db,
    )
    assert result["contract"]["contract_id"] == contract_id
    assert result["checkout"]["payment_id"] == "pay_new"
    kwargs = provider.create_checkout_session.await_args.kwargs
    assert kwargs["external_id"] == contract_id
    assert kwargs["contract_id"] == contract_id
    assert kwargs["confirm_before_bind"] is True
    assert any("UPDATE customer_contracts SET external_payment_id" in sql for sql, _ in db.calls)
    assert any(params and params.get("etype") == "PAYMENT_ATTEMPT_BOUND" for _, params in db.calls)


# ---------------------------------------------------------------------------
# subscriptions.py: consulta intercontas e validação de ambiente/aprovação
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_pix_status_cross_account_requires_admin_mfa_and_finance_read(monkeypatch):
    _base_provider_patches(monkeypatch)
    data_owner = SimpleNamespace(id=uuid.uuid4(), role="student")
    other_user = SimpleNamespace(id=uuid.uuid4(), role="student")
    admin = SimpleNamespace(id=uuid.uuid4(), role=subscriptions_endpoint.UserRoleEnum.ADMIN)
    db = AsyncMock()
    db.execute = AsyncMock(return_value=_Result(mapping={"user_id": data_owner.id}))
    request = _request_with_headers()
    provider = AsyncMock()
    provider.check_transparent_status = AsyncMock(return_value={"status": "PENDING"})
    monkeypatch.setattr(subscriptions_endpoint, "payment_provider", provider)

    # Admin sem MFA => 403
    ctx_no_mfa = SimpleNamespace(
        user=admin, permissions=frozenset({"finance:read"}), session=SimpleNamespace(mfa_verified=False),
    )
    with patch("app.services.admin_rbac.get_current_admin_context", AsyncMock(return_value=ctx_no_mfa)):
        with pytest.raises(HTTPException) as exc:
            await check_pix_payment_status("pay_other", request, admin, db)
    assert exc.value.status_code == 403

    # Admin com MFA, sem finance:read => 403
    ctx_no_perm = SimpleNamespace(
        user=admin, permissions=frozenset({"users:read"}), session=SimpleNamespace(mfa_verified=True),
    )
    with patch("app.services.admin_rbac.get_current_admin_context", AsyncMock(return_value=ctx_no_perm)):
        with pytest.raises(HTTPException) as exc:
            await check_pix_payment_status("pay_other", request, admin, db)
    assert exc.value.status_code == 403

    # Usuário comum tentando acessar cobrança de outro => 403
    with pytest.raises(HTTPException) as exc:
        await check_pix_payment_status("pay_other", request, other_user, db)
    assert exc.value.status_code == 403

    # Admin com MFA + finance:read => consulta permitida
    ctx_ok = SimpleNamespace(
        user=admin, permissions=frozenset({"finance:read"}), session=SimpleNamespace(mfa_verified=True),
    )
    with patch("app.services.admin_rbac.get_current_admin_context", AsyncMock(return_value=ctx_ok)):
        result = await check_pix_payment_status("pay_other", request, admin, db)
    assert result["status"] == "PENDING"
    provider.check_transparent_status.assert_awaited_once_with("pay_other")


def test_webhook_validation_requires_environment_and_approved_status(monkeypatch):
    _base_provider_patches(monkeypatch)
    payload = {"devMode": True, "data": {"transparent": {"id": "p", "status": "PAID"}}}
    data = payload["data"]
    inner = data["transparent"]
    # Aprovado em staging: aceito
    _validate_moy_webhook_event("transparent.completed", payload, data, inner)
    # Sem aprovação: rejeitado
    bad_status = {"devMode": True, "data": {"transparent": {"id": "p", "status": "PENDING"}}}
    with pytest.raises(HTTPException) as exc:
        _validate_moy_webhook_event(
            "transparent.completed", bad_status, bad_status["data"], bad_status["data"]["transparent"],
        )
    assert exc.value.status_code == 409
    # Evento de prod chegando em staging: rejeitado também para estorno
    prod_event = {"devMode": False, "data": {"transparent": {"id": "p", "status": "REFUNDED"}}}
    with pytest.raises(HTTPException) as exc:
        _validate_moy_webhook_event(
            "transparent.refunded", prod_event, prod_event["data"], prod_event["data"]["transparent"],
        )
    assert exc.value.status_code == 400


# ---------------------------------------------------------------------------
# subscriptions.py: webhook idempotente, tarifa tardia, estorno e disputa
# ---------------------------------------------------------------------------


def _make_webhook_request(payload: dict) -> Request:
    raw = json.dumps(payload).encode("utf-8")

    async def receive():
        return {"type": "http.request", "body": raw, "more_body": False}

    return Request({"type": "http", "method": "POST", "path": "/webhooks/abacatepay", "headers": []}, receive)


def _sign_request(request: Request, key: str) -> str:
    # request body can only be consumed once per Request; build digest from raw stream copy
    return ""


async def _webhook_call(db, payload, monkeypatch):
    raw = json.dumps(payload).encode("utf-8")
    signature = base64.b64encode(
        hmac.new(settings.ABACATEPAY_PUBLIC_KEY.encode(), raw, hashlib.sha256).digest()
    ).decode()
    async def receive():
        return {"type": "http.request", "body": raw, "more_body": False}
    request = Request({"type": "http", "method": "POST", "path": "/webhooks/abacatepay", "headers": []}, receive)
    return await abacatepay_payment_webhook(
        request=request,
        db=db,
        webhook_secret_query=None,
        x_webhook_secret=settings.ABACATEPAY_WEBHOOK_SECRET,
        x_webhook_signature=signature,
    )


def _contract_row(user_id, *, status="pending", payment_status="pending", external_payment_id="pay_1"):
    return {
        "id": uuid.uuid4(),
        "user_id": user_id,
        "contract_number": "OLV-2026-000010",
        "contract_status": status,
        "payment_status": payment_status,
        "subscription_status": "inactive" if status != "active" else "active",
        "external_payment_id": external_payment_id,
        "plan_code": "TRIMESTRAL",
        "final_price_cents": 12340,
        "payment_method": "PIX",
        "original_price_cents": 12990,
        "accepted": True,
    }


def _completed_payload(user_id, payment_id="pay_1", *, fee=None, status="PAID", event="transparent.completed"):
    transparent = {
        "id": payment_id,
        "amount": 12340,
        "status": status,
        "metadata": {"user_id": str(user_id), "plan_code": "TRIMESTRAL"},
    }
    if fee is not None:
        transparent["platformFee"] = fee
    return {"event": event, "devMode": True, "data": {"transparent": transparent}}


@pytest.mark.asyncio
async def test_webhook_redelivery_with_late_fee_reconciles_revenue_without_duplicate_access(monkeypatch):
    _base_provider_patches(monkeypatch)
    uid = uuid.uuid4()
    plan = _plan()
    user = SimpleNamespace(id=uid, is_active=True)
    contract = _contract_row(uid, status="pending", payment_status="pending")
    monkeypatch.setattr(contracts_service, "finalize_contract_on_payment_confirmed", AsyncMock(return_value="OLV-2026-000010"))
    monkeypatch.setattr(entitlement_service, "get_latest_entitlement", AsyncMock(return_value=None))

    # 1) Primeira entrega sem tarifa: ativa assinatura/acesso, mas não inventa receita.
    db1 = AsyncMock()
    db1.execute = AsyncMock(side_effect=[
        None,                      # advisory lock
        _Result(mapping=None),     # pix row
        _Result(mapping=contract), # contract row
        _Result(scalar=plan),      # plan
        _Result(scalar=None),      # existing subscription
        _Result(scalar=user),      # target user
        _Result(scalar=None),      # existing revenue
    ])
    db1.add = MagicMock()
    db1.commit = AsyncMock()
    result1 = await _webhook_call(db1, _completed_payload(uid, fee=None), monkeypatch)
    assert result1["action"] == "subscription_activated"
    added_types = [type(c.args[0]) for c in db1.add.call_args_list]
    assert Subscription in added_types
    assert AccessEntitlement in added_types
    assert FinancialRevenue not in added_types
    assert db1.commit.await_count == 1

    # 2) Reentrega com tarifa: cria apenas a receita, sem duplicar assinatura/acesso.
    sub = SimpleNamespace(id=uuid.uuid4(), user_id=uid)
    active_contract = _contract_row(uid, status="active", payment_status="confirmed")
    db2 = AsyncMock()
    db2.execute = AsyncMock(side_effect=[
        None,                      # advisory lock
        _Result(mapping=None),     # pix row
        _Result(mapping=active_contract),  # contract row
        _Result(scalar=plan),      # plan
        _Result(scalar=sub),       # existing subscription
        _Result(scalar=None),      # existing revenue
    ])
    db2.add = MagicMock()
    db2.commit = AsyncMock()
    result2 = await _webhook_call(db2, _completed_payload(uid, fee=490), monkeypatch)
    assert result2["action"] == "revenue_created"
    added2 = [c.args[0] for c in db2.add.call_args_list]
    revenues = [o for o in added2 if isinstance(o, FinancialRevenue)]
    assert len(revenues) == 1
    assert revenues[0].gross_cents == 12340
    assert revenues[0].fee_cents == 490
    assert revenues[0].net_cents == 11850
    assert revenues[0].discount_cents == 650
    assert not any(isinstance(o, (Subscription, AccessEntitlement)) for o in added2)
    assert any(isinstance(o, SubscriptionEvent) for o in added2)


@pytest.mark.asyncio
async def test_webhook_refund_before_confirmation_blocks_later_activation(monkeypatch):
    _base_provider_patches(monkeypatch)
    uid = uuid.uuid4()
    contract = _contract_row(uid, status="awaiting_payment", payment_status="pending", external_payment_id="pay_pre")

    refund_payload = {
        "event": "transparent.refunded",
        "devMode": True,
        "data": {"transparent": {"id": "pay_pre", "status": "REFUNDED"}},
    }
    db = AsyncMock()
    db.execute = AsyncMock(side_effect=[
        None,                      # advisory lock
        _Result(scalar=None),      # existing subscription select
        _Result(mapping=contract), # contract fetch
        _Result(mapping=None),     # pix fetch
        _Result(rowcount=1),       # contract update
        _Result(rowcount=0),       # pix update
        _Result(rowcount=0),       # revenue update
    ])
    db.add = MagicMock()
    db.commit = AsyncMock()
    result = await _webhook_call(db, refund_payload, monkeypatch)
    assert result["action"] == "refund_recorded_before_confirmation"
    update_calls = [c for c in db.execute.await_args_list if "UPDATE customer_contracts" in str(c.args[0])]
    assert update_calls and update_calls[0].args[1]["pst"] == "refunded"
    revenue_updates = [c for c in db.execute.await_args_list if "UPDATE financial_revenues" in str(c.args[0])]
    assert revenue_updates and revenue_updates[0].args[1]["st"] == "refunded"

    # Reentrega de completed após estorno não pode reativar a assinatura.
    refunded_contract = _contract_row(uid, status="closed", payment_status="refunded", external_payment_id="pay_pre")
    plan = _plan()
    db2 = AsyncMock()
    db2.execute = AsyncMock(side_effect=[
        None,                         # advisory lock
        _Result(mapping=None),        # pix row
        _Result(mapping=refunded_contract),  # contract row
    ])
    db2.add = MagicMock()
    db2.commit = AsyncMock()
    result2 = await _webhook_call(db2, _completed_payload(uid, payment_id="pay_pre"), monkeypatch)
    assert result2["action"] == "terminal_state_preserved"
    assert not any(isinstance(c.args[0], (Subscription, AccessEntitlement, FinancialRevenue)) for c in db2.add.call_args_list)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "event,payment_status,revenue_status",
    [
        ("transparent.refunded", "refunded", "refunded"),
        ("checkout.lost", "disputed_lost", "chargeback"),
    ],
)
async def test_webhook_post_confirmation_reversal_revokes_access_and_revenue(monkeypatch, event, payment_status, revenue_status):
    _base_provider_patches(monkeypatch)
    uid = uuid.uuid4()
    sub = SimpleNamespace(id=uuid.uuid4(), user_id=uid, status=AccessStateEnum.SUBSCRIPTION_ACTIVE.value)
    entitlement = SimpleNamespace(
        status=AccessStateEnum.SUBSCRIPTION_ACTIVE.value,
        expires_at=datetime.now(timezone.utc),
    )
    contract = _contract_row(uid, status="active", payment_status="confirmed", external_payment_id="pay_post")
    payload = {
        "event": event,
        "devMode": True,
        "data": {"transparent": {"id": "pay_post", "status": "REFUNDED" if "refund" in event else "LOST"}},
    }
    db = AsyncMock()
    # select(AccessEntitlement) path uses .scalars().all(); adjust result object
    ent_result = MagicMock()
    ent_result.scalars.return_value.all.return_value = [entitlement]
    db.execute = AsyncMock(side_effect=[
        None,
        _Result(scalar=sub),
        _Result(mapping=contract),
        _Result(mapping=None),
        ent_result,
        _Result(rowcount=1),
        _Result(rowcount=1),
        _Result(rowcount=1),
    ])
    db.add = MagicMock()
    db.commit = AsyncMock()

    result = await _webhook_call(db, payload, monkeypatch)
    assert result["action"] == "refund_revoked" if "refund" in event else result["action"] == "dispute_lost_revoked"
    assert sub.status == AccessStateEnum.SUBSCRIPTION_EXPIRED.value
    assert entitlement.status == AccessStateEnum.SUBSCRIPTION_EXPIRED.value
    contract_updates = [c for c in db.execute.await_args_list if "UPDATE customer_contracts" in str(c.args[0])]
    assert contract_updates and contract_updates[0].args[1]["pst"] == payment_status
    revenue_updates = [c for c in db.execute.await_args_list if "UPDATE financial_revenues" in str(c.args[0])]
    assert revenue_updates and revenue_updates[0].args[1]["st"] == revenue_status
    pix_updates = [c for c in db.execute.await_args_list if "UPDATE pix_discount_usages" in str(c.args[0])]
    assert pix_updates


# ---------------------------------------------------------------------------
# admin_essential.py: liquidação manual e desconto PIX duplicado
# ---------------------------------------------------------------------------


def _ctx():
    return SimpleNamespace(user=SimpleNamespace(id=uuid.uuid4(), email="admin@example.invalid"))


def _admin_request():
    return _request_with_headers()


@pytest.mark.asyncio
async def test_manual_settlement_requires_settlement_date_and_proof():
    payload = admin_essential.RevenueCreatePayload(
        plan_code="TRIMESTRAL",
        payment_method="pix",
        status="settled",
        gross_cents=12340,
        fee_cents=490,
        discount_cents=0,
        competence_date="2026-12-29",
        settlement_proof="extrato-123",
    )
    db = AsyncMock()
    with pytest.raises(HTTPException) as exc:
        await admin_essential.create_revenue(payload, _admin_request(), _ctx(), db)
    assert exc.value.status_code == 422
    assert "settled_at" in exc.value.detail

    payload_no_proof = admin_essential.RevenueCreatePayload(
        plan_code="TRIMESTRAL",
        payment_method="pix",
        status="settled",
        gross_cents=12340,
        fee_cents=490,
        discount_cents=0,
        competence_date="2026-12-29",
        settled_at=datetime(2026, 12, 29, 12, 0, tzinfo=timezone.utc),
        reconciliation_status="unreconciled",
    )
    with pytest.raises(HTTPException) as exc:
        await admin_essential.create_revenue(payload_no_proof, _admin_request(), _ctx(), AsyncMock())
    assert exc.value.status_code == 422
    assert "prova" in exc.value.detail


@pytest.mark.asyncio
async def test_manual_settlement_with_proof_and_date_persists_settled_at():
    payload = admin_essential.RevenueCreatePayload(
        plan_code="TRIMESTRAL",
        payment_method="pix",
        status="settled",
        gross_cents=12340,
        fee_cents=490,
        discount_cents=0,
        competence_date="2026-12-29",
        settled_at=datetime(2026, 12, 29, 12, 0, tzinfo=timezone.utc),
        settlement_proof="extrato-123",
    )
    db = AsyncMock()
    db.add = MagicMock()
    db.flush = AsyncMock()
    db.commit = AsyncMock()
    result = await admin_essential.create_revenue(payload, _admin_request(), _ctx(), db)
    assert result["status"] == "settled"
    assert result["settled_at"] == "2026-12-29T12:00:00+00:00"
    rev = next(c.args[0] for c in db.add.call_args_list if isinstance(c.args[0], FinancialRevenue))
    assert rev.settled_at == payload.settled_at
    assert rev.net_cents == 11850


@pytest.mark.asyncio
async def test_manual_revenue_blocks_duplicate_gateway_transaction():
    payload = admin_essential.RevenueCreatePayload(
        plan_code="TRIMESTRAL",
        payment_method="pix",
        status="confirmed",
        gateway_tx_id="tx_dup",
        gross_cents=12340,
        fee_cents=490,
        discount_cents=0,
        competence_date="2026-12-29",
    )
    db = AsyncMock()
    db.execute = AsyncMock(return_value=_Result(scalar=uuid.uuid4()))
    with pytest.raises(HTTPException) as exc:
        await admin_essential.create_revenue(payload, _admin_request(), _ctx(), db)
    assert exc.value.status_code == 409
    assert "já registrada" in exc.value.detail


@pytest.mark.asyncio
async def test_manual_revenue_blocks_double_pix_discount_and_requires_usage():
    base = dict(
        plan_code="TRIMESTRAL",
        payment_method="pix",
        status="confirmed",
        gateway_tx_id="tx_pix",
        fee_cents=490,
        discount_cents=650,
        competence_date="2026-12-29",
    )
    # Sem lastro em pix_discount_usages
    payload = admin_essential.RevenueCreatePayload(gross_cents=12990, **base)
    db = AsyncMock()
    db.execute = AsyncMock(side_effect=[_Result(scalar=None), _Result(mapping=None)])
    with pytest.raises(HTTPException) as exc:
        await admin_essential.create_revenue(payload, _admin_request(), _ctx(), db)
    assert exc.value.status_code == 409
    assert "sem lastro" in exc.value.detail

    # Bruto já descontado + desconto novamente => dupla dedução
    payload2 = admin_essential.RevenueCreatePayload(gross_cents=12340, **base)
    rack = {"original_price_cents": 12990, "discounted_price_cents": 12340, "final_cents": 12340, "status": "CONFIRMED"}
    db2 = AsyncMock()
    db2.execute = AsyncMock(side_effect=[_Result(scalar=None), _Result(mapping=rack)])
    with pytest.raises(HTTPException) as exc:
        await admin_essential.create_revenue(payload2, _admin_request(), _ctx(), db2)
    assert exc.value.status_code == 409
    assert "valor bruto original" in exc.value.detail

    # Desconto divergente do lastro
    payload3 = admin_essential.RevenueCreatePayload(gross_cents=12990, **{**base, "discount_cents": 999})
    db3 = AsyncMock()
    db3.execute = AsyncMock(side_effect=[_Result(scalar=None), _Result(mapping=rack)])
    with pytest.raises(HTTPException) as exc:
        await admin_essential.create_revenue(payload3, _admin_request(), _ctx(), db3)
    assert exc.value.status_code == 409
    assert "divergente ou em duplicidade" in exc.value.detail

    # Lastro válido: bruto original e desconto canônico
    payload4 = admin_essential.RevenueCreatePayload(gross_cents=12990, **base)
    db4 = AsyncMock()
    db4.execute = AsyncMock(side_effect=[_Result(scalar=None), _Result(mapping=rack)])
    db4.add = MagicMock()
    db4.flush = AsyncMock()
    db4.commit = AsyncMock()
    result = await admin_essential.create_revenue(payload4, _admin_request(), _ctx(), db4)
    assert result["net_cents"] == 11850
