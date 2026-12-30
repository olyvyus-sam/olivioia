from types import SimpleNamespace
import uuid

import pytest

from fastapi import HTTPException

from app.api.v1.endpoints.contracts import _require_active_moy_contract
from app.api.v1.endpoints.subscriptions import PixCheckoutRequest, create_pix_checkout
from app.core.config import settings
from app.services import contracts_service
from app.services.access_control import AbacatePayPaymentProvider
from app.services.contract_pdf import generate_contract_pdf
from app.services.plan_pricing import (
    DEFAULT_PLAN_PRICE_CENTS,
    PIX_DISCOUNT_PERCENTAGES,
    pix_price_cents,
)
from app.services.contracts_service import STANDARD_CONTRACT_MOY_V1_TEMPLATE


PUBLISHED_PIX_CENTS = {
    "TRIMESTRAL": 12_340,
    "SEMESTRAL": 22_071,
    "ANUAL": 35_991,
}


@pytest.mark.parametrize("plan_code,expected_cents", PUBLISHED_PIX_CENTS.items())
def test_published_pix_amounts_are_canonical_cents(plan_code, expected_cents):
    assert pix_price_cents(plan_code, DEFAULT_PLAN_PRICE_CENTS[plan_code]) == expected_cents
    assert PIX_DISCOUNT_PERCENTAGES[plan_code] in (5, 8, 10)


class _FakeScalarResult:
    def __init__(self, value):
        self.value = value

    def scalar_one_or_none(self):
        return self.value


class _FakePlanDb:
    def __init__(self, plan):
        self.plan = plan

    async def execute(self, _statement):
        return _FakeScalarResult(self.plan)


class _FakeProviderResponse:
    status_code = 200
    text = ""

    @staticmethod
    def json():
        return {"data": {"id": "sandbox-payment", "status": "PENDING", "brCode": "sandbox"}}


@pytest.mark.asyncio
@pytest.mark.parametrize("plan_code,expected_cents", PUBLISHED_PIX_CENTS.items())
async def test_pix_checkout_sends_same_database_price_in_cents(monkeypatch, plan_code, expected_cents):
    requests = []

    class _FakeAsyncClient:
        def __init__(self, **_kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, url, *, headers, json):
            requests.append({"url": url, "headers": headers, "body": json})
            return _FakeProviderResponse()

    import httpx

    monkeypatch.setattr(httpx, "AsyncClient", _FakeAsyncClient)
    monkeypatch.setattr(settings, "ABACATEPAY_API_KEY", "abc_dev_test-only-placeholder")
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    monkeypatch.setattr(settings, "CHECKOUT_ENABLED", True)
    plan = SimpleNamespace(code=plan_code, price_cents=DEFAULT_PLAN_PRICE_CENTS[plan_code], is_active=True)
    result = await AbacatePayPaymentProvider().create_checkout_session(
        _FakePlanDb(plan), uuid.uuid4(), plan_code
    )

    assert requests[0]["body"]["method"] == "PIX"
    assert requests[0]["body"]["data"]["amount"] == expected_cents
    assert result["amount_cents"] == expected_cents
    assert result["status"] == "PENDING"


@pytest.mark.asyncio
async def test_disabled_checkout_fails_before_reading_plan_or_calling_provider(monkeypatch):
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", False)
    monkeypatch.setattr(settings, "CHECKOUT_ENABLED", False)
    with pytest.raises(HTTPException) as exc:
        await AbacatePayPaymentProvider().create_checkout_session(None, uuid.uuid4(), "TRIMESTRAL")
    assert exc.value.status_code == 503


@pytest.mark.asyncio
@pytest.mark.parametrize("plan_code,expected_cents", PUBLISHED_PIX_CENTS.items())
async def test_contract_preview_uses_same_database_price_and_renders_clause(monkeypatch, plan_code, expected_cents):
    monkeypatch.setattr(contracts_service, "ensure_contracts_schema", lambda _db: _async_none())
    monkeypatch.setattr(
        contracts_service,
        "get_active_contract_version",
        lambda _db: _async_value({"id": uuid.uuid4(), "version": "1.0-MOY", "title": "MOY 1.0-MOY", "content_template": STANDARD_CONTRACT_MOY_V1_TEMPLATE}),
    )
    monkeypatch.setattr(contracts_service, "get_active_documents", lambda _db: _async_value({}))
    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    async def approved_documents(_db, *, checkout):
        assert checkout
        return {k: {"title": k, "id": uuid.uuid4(), "identifier": "MOY-QA-" + k,
                    "version": "QA", "content_markdown": k, "content_sha256": contracts_service._sha256(k)}
                for k in ("terms_of_use", "privacy_policy", "cancellation_refund")}
    monkeypatch.setattr(contracts_service, "moy_consent_documents", approved_documents)
    plan = SimpleNamespace(code=plan_code, price_cents=DEFAULT_PLAN_PRICE_CENTS[plan_code], is_active=True)
    user = SimpleNamespace(
        id=uuid.uuid4(), full_name="Pessoa Sintética", cpf="00000000000", email="teste@example.invalid"
    )

    result = await contracts_service.build_dynamic_contract_preview(_FakePlanDb(plan), user, plan_code)

    assert result["final_price_cents"] == expected_cents
    assert result["final_price_formatted"] in result["rendered_text"]
    assert "MOY IA" in result["rendered_text"]
    assert "Gemini" not in result["rendered_text"]


async def _async_none():
    return None


async def _no_schema(_db):
    return None


async def _async_value(value):
    return value


def test_moy_contract_template_and_generated_pdf_are_vendor_neutral(tmp_path, monkeypatch):
    assert "MOY IA" in STANDARD_CONTRACT_MOY_V1_TEMPLATE
    assert "Gemini" not in STANDARD_CONTRACT_MOY_V1_TEMPLATE
    assert "infraestrutura local dedicada" in STANDARD_CONTRACT_MOY_V1_TEMPLATE
    assert "provedores especializados" in STANDARD_CONTRACT_MOY_V1_TEMPLATE
    assert "revisão" not in STANDARD_CONTRACT_MOY_V1_TEMPLATE.casefold()

    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    clause = contracts_service.MOY_CLAUSE_13_FINAL
    pdf_path = tmp_path / "MOY_Contrato_1_0_MOY_Homologacao.pdf"
    generate_contract_pdf(
        output_path=str(pdf_path),
        contract_number="MOY-TEST-0001",
        contract_version="1.0-MOY",
        verification_code="synthetic-verification",
        content_sha256="0" * 64,
        rendered_text=f"CONTRATO 1.0-MOY\n{clause}\nValor final: R$ 123,40",
        summary_rows=[("Plano", "Plano Trimestral"), ("Valor", "R$ 123,40")],
        acceptance_info={"accepted_at": "2026-12-22T00:00:00+00:00"},
    )

    from pypdf import PdfReader

    pdf_text = "\n".join(page.extract_text() or "" for page in PdfReader(str(pdf_path)).pages)
    assert "MOY IA" in pdf_text
    assert "Gemini" not in pdf_text
    assert "R$ 123,40" in pdf_text


def test_moy_contract_remains_inactive_by_default(monkeypatch):
    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    monkeypatch.setattr(settings, "MOY_CONTRACT_ACTIVE", False)
    with pytest.raises(HTTPException) as exc:
        _require_active_moy_contract()
    assert exc.value.status_code == 503


class _FakeMappings:
    def first(self):
        return None


class _FakeSchemaResult:
    def scalar_one_or_none(self):
        return None

    def mappings(self):
        return _FakeMappings()


class _FakeSeedDb:
    def __init__(self):
        self.statements = []

    async def execute(self, statement, _params=None):
        self.statements.append(str(statement))
        return _FakeSchemaResult()

    async def scalar(self, statement, _params=None):
        assert "contract_templates" in str(statement) and "FOR UPDATE" in str(statement)
        return uuid.uuid4()

    async def commit(self):
        return None


@pytest.mark.asyncio
async def test_moy_version_seeds_with_schema_status_and_inactive_default(monkeypatch):
    monkeypatch.setattr(contracts_service, "ensure_contracts_schema", _no_schema)
    db = _FakeSeedDb()

    result = await contracts_service.seed_moy_contract_version(db, activate=False)

    version_insert = next(sql for sql in db.statements if "INSERT INTO contract_versions" in sql)
    assert "status" in version_insert
    assert "is_active" not in version_insert.split("VALUES", 1)[0]
    assert "version_status" in version_insert
    assert result["is_active"] is False


@pytest.mark.asyncio
async def test_active_contract_lookup_is_scoped_to_current_brand(monkeypatch):
    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    monkeypatch.setattr(contracts_service, "ensure_contracts_schema", _no_schema)
    db = _FakeSeedDb()

    with pytest.raises(ValueError, match="Nenhuma versão contratual ativa"):
        await contracts_service.get_active_contract_version(db)

    assert "JOIN contract_templates" in db.statements[0]
    assert "ct.slug = :brand_slug" in db.statements[0]


@pytest.mark.asyncio
async def test_direct_moy_pix_checkout_is_blocked_when_contract_is_inactive(monkeypatch):
    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    monkeypatch.setattr(settings, "MOY_CONTRACT_ACTIVE", False)
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    monkeypatch.setattr(settings, "CHECKOUT_ENABLED", True)

    with pytest.raises(HTTPException) as exc:
        await create_pix_checkout(
            PixCheckoutRequest(plan_code="TRIMESTRAL", cpf="12345678901"),
            db=None,
        )

    assert exc.value.status_code == 403
    assert exc.value.detail["code"] == "MOY_CONTRACT_ACCEPTANCE_REQUIRED"


@pytest.mark.asyncio
async def test_direct_moy_pix_checkout_cannot_bypass_contract_acceptance(monkeypatch):
    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    monkeypatch.setattr(settings, "MOY_CONTRACT_ACTIVE", True)
    monkeypatch.setattr(settings, "PAYMENTS_ENABLED", True)
    monkeypatch.setattr(settings, "CHECKOUT_ENABLED", True)

    with pytest.raises(HTTPException) as exc:
        await create_pix_checkout(
            PixCheckoutRequest(plan_code="TRIMESTRAL", cpf="12345678901"),
            db=None,
        )

    assert exc.value.status_code == 403
    assert exc.value.detail["code"] == "MOY_CONTRACT_ACCEPTANCE_REQUIRED"


@pytest.mark.asyncio
async def test_admin_moy_contract_version_is_created_as_brand_scoped_draft(monkeypatch):
    import app.api.v1.endpoints.contracts as contracts_endpoint
    from app.api.v1.endpoints.contracts import AdminPublishContractVersionRequest, admin_create_contract_draft

    template_id = uuid.uuid4()

    class _DraftDb:
        def __init__(self):
            self.statements = []
            self.added = []

        async def execute(self, statement, params=None):
            self.statements.append((str(statement), params or {}))
            return _FakeScalarResult(template_id)

        def add(self, value):
            self.added.append(value)

        async def commit(self):
            return None

    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    monkeypatch.setattr(contracts_endpoint, "ensure_contracts_schema", _no_schema)
    db = _DraftDb()
    admin = SimpleNamespace(id=uuid.uuid4(), email="admin@example.invalid", role="admin")
    body = AdminPublishContractVersionRequest(version="1.1-MOY", title="Minuta MOY de teste", content_template="x" * 120, change_summary="Rascunho de teste")

    result = await admin_create_contract_draft(body, admin, db)

    assert result["status"] == "draft"
    template_lookup = next(params for sql, params in db.statements if "SELECT id FROM contract_templates" in sql)
    insert_sql, insert_params = next((sql, params) for sql, params in db.statements if "INSERT INTO contract_versions" in sql)
    assert template_lookup["slug"] == "assinatura-padrao-moy"
    assert "'draft', NULL, NULL" in insert_sql
    assert insert_params["content"] == "x" * 120
    assert db.added[0].action == "CONTRACT_VERSION_DRAFT_CREATED"


@pytest.mark.asyncio
async def test_abacatepay_webhook_rejects_sandbox_devmode_in_production(monkeypatch):
    """Seção 5: Eventos devMode=true (sandbox) nunca podem ativar assinatura ou gerar receita em produção."""
    from unittest.mock import AsyncMock, MagicMock
    import httpx
    from app.main import app
    from app.core.config import settings
    from app.core.database import get_db

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "ABACATEPAY_WEBHOOK_SECRET", "test-prod-wh-secret")

    mock_db = MagicMock()
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    monkeypatch.setitem(app.dependency_overrides, get_db, lambda: mock_db)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/subscriptions/webhooks/abacatepay?webhookSecret=test-prod-wh-secret",
            json={"event": "billing.paid", "devMode": True, "data": {"id": "pix_char_fake_dev", "amount": 12340}},
        )

    assert resp.status_code == 400
    assert "sandbox" in resp.text.lower()
    mock_db.commit.assert_awaited_once()
