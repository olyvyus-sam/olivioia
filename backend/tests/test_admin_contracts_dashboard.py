"""Testes de contrato de API para GET /contracts/admin/dashboard e POST /contracts/admin/versions."""
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.api.v1.endpoints.contracts import (
    AdminPublishContractVersionRequest,
    get_admin_contracts_dashboard,
)
from app.models.user import UserRoleEnum


@pytest.mark.asyncio
async def test_admin_contracts_dashboard_exposes_kpis_and_metrics_with_compatible_fields():
    admin_user = SimpleNamespace(id=uuid.uuid4(), email="admin@moy.ia.br", role=UserRoleEnum.ADMIN)
    now = datetime.now(timezone.utc)

    r_versions = MagicMock()
    r_versions.mappings.return_value.all.return_value = [
        {
            "id": uuid.uuid4(),
            "version": "1.0-MOY",
            "title": "Contrato MOY",
            "content_template": "CLÁUSULA 1 - OBJETO DO CONTRATO MOY",
            "content_sha256": "abc123",
            "change_summary": "Versao inicial",
            "status": "active",
            "published_by": "admin@moy.ia.br",
            "published_at": now,
        }
    ]
    r_contracts = MagicMock()
    r_contracts.mappings.return_value.all.return_value = [
        {
            "id": uuid.uuid4(),
            "contract_number": "MOY-2026-000001",
            "verification_code": "VERIFY123456789",
            "contract_version_label": "1.0-MOY",
            "content_sha256": "contract-sha-123",
            "contract_status": "active",
            "payment_status": "paid",
            "subscription_status": "active",
            "external_payment_id": "pix_123",
            "accepted_at": now,
            "formalized_at": now,
            "plan_code": "TRIMESTRAL",
            "plan_name": "Plano Trimestral",
            "final_price_cents": 12340,
            "payment_method": "PIX (AbacatePay)",
            "full_name": "Estudante Teste",
            "email": "estudante@moy.ia.br",
            "filename": "Contrato_MOY-2026-000001.pdf",
        }
    ]

    r_events = MagicMock()
    r_events.mappings.return_value.all.return_value = []
    db = AsyncMock()
    db.execute = AsyncMock(side_effect=[r_versions, r_contracts, r_events])

    with patch("app.api.v1.endpoints.contracts.ensure_contracts_schema", new=AsyncMock()):
        res = await get_admin_contracts_dashboard(current_user=admin_user, db=db, search=None, status_filter=None)

    assert res["kpis"]["total_contracts"] == 1
    assert res["kpis"]["active"] == 1
    assert res["metrics"]["total_contracts"] == 1
    assert res["metrics"]["active_contracts"] == 1
    assert res["metrics"]["awaiting_payment"] == 0
    assert res["metrics"]["cancelled_or_refunded"] == 0

    c = res["contracts"][0]
    assert c["contract_version"] == "1.0-MOY"
    assert c["contract_version_label"] == "1.0-MOY"
    assert c["content_sha256"] == "contract-sha-123"
    assert c["final_price_cents"] == 12340
    assert c["final_price_formatted"] == c["amount_formatted"] == "R$ 123,40"

    v = res["versions"][0]
    assert v["version"] == "1.0-MOY"
    assert v["version_label"] == "1.0-MOY"
    assert v["change_summary"] == "Versao inicial"
    assert v["summary_of_changes"] == "Versao inicial"
    assert v["status"] == "active"
    assert v["is_active"] is True
    assert v["content_template"] == "CLÁUSULA 1 - OBJETO DO CONTRATO MOY"


@pytest.mark.asyncio
async def test_admin_contracts_dashboard_empty_state_returns_zeroed_metrics():
    admin_user = SimpleNamespace(id=uuid.uuid4(), email="admin@moy.ia.br", role=UserRoleEnum.ADMIN)
    r_empty = MagicMock()
    r_empty.mappings.return_value.all.return_value = []
    db = AsyncMock()
    db.execute = AsyncMock(side_effect=[r_empty, r_empty, r_empty])

    with patch("app.api.v1.endpoints.contracts.ensure_contracts_schema", new=AsyncMock()):
        res = await get_admin_contracts_dashboard(current_user=admin_user, db=db, search=None, status_filter=None)

    assert res["metrics"] == {
        "total_contracts": 0,
        "active_contracts": 0,
        "awaiting_payment": 0,
        "cancelled_or_refunded": 0,
    }
    assert res["audit_events"] == []
    assert res["contracts"] == []
    assert res["versions"] == []


def test_admin_publish_contract_version_accepts_legacy_and_canonical_payloads():
    body_text = "Clausula primeira do contrato de prestacao de servicos educacionais da MOY IA. " * 3
    legacy = AdminPublishContractVersionRequest(
        version_label="1.1-MOY",
        summary_of_changes="Ajuste de redacao PIX",
        body_template=body_text,
    )
    assert legacy.resolved_version() == "1.1-MOY"
    assert legacy.resolved_summary() == "Ajuste de redacao PIX"
    assert legacy.resolved_content() == body_text.strip()
    assert "1.1-MOY" in legacy.resolved_title("1.1-MOY")
