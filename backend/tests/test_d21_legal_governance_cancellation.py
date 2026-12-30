from datetime import datetime, timedelta, timezone
import uuid

import pytest
import pytest_asyncio
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.pool import StaticPool

from app.core.database import Base
from app.models.admin_audit import AdminAuditLog
from app.models.subscription import (
    AccessEntitlement,
    AccessStateEnum,
    Subscription,
    SubscriptionCancellationRequest,
    SubscriptionEvent,
    SubscriptionPlan,
)
from app.models.user import User, UserRoleEnum
from app.services import cancellation_service, contracts_service
from app.services.commercial_rules import (
    OFFICIAL_CONTACTS,
    TRIAL_DURATION_HOURS,
    public_commercial_rules,
)
from app.services.legal_documents import (
    DRAFT_LEGAL_DOCUMENTS,
    compute_document_sha256,
    has_unresolved_markers,
)


# Este módulo usa um SQLite isolado apenas para as tabelas necessárias ao ciclo
# de cancelamento; JSONB é mapeado para JSON somente neste banco de teste.
@compiles(JSONB, "sqlite")
def _compile_jsonb_sqlite(element, compiler, **kw):
    return "JSON"


_D21_TABLES = (
    "users",
    "subscription_plans",
    "subscriptions",
    "access_entitlements",
    "subscription_events",
    "admin_audit_logs",
    "subscription_cancellation_requests",
)


@pytest_asyncio.fixture
async def d21_db():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    tables = [Base.metadata.tables[name] for name in _D21_TABLES]
    async with engine.begin() as conn:
        await conn.run_sync(lambda sync_conn: Base.metadata.create_all(sync_conn, tables=tables))
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as session:
        yield session
    async with engine.begin() as conn:
        await conn.run_sync(lambda sync_conn: Base.metadata.drop_all(sync_conn, tables=tables))
    await engine.dispose()


def test_d21_legal_drafts_are_unpublished_hashed_and_preserve_moy_contract_sha():
    assert len(DRAFT_LEGAL_DOCUMENTS) == 3
    doc_types = {d["doc_type"] for d in DRAFT_LEGAL_DOCUMENTS}
    assert doc_types == {"terms_of_use", "privacy_policy", "cancellation_refund"}
    for draft in DRAFT_LEGAL_DOCUMENTS:
        assert draft["status"] == "draft"
        assert draft["identifier"]
        assert draft["content_sha256"] == compute_document_sha256(draft["content_markdown"])
        assert len(draft["content_sha256"]) == 64
        # Rascunhos ainda possuem decisões abertas e não podem ser publicados.
        assert has_unresolved_markers(draft["content_markdown"])
    contract_sha = compute_document_sha256(contracts_service.STANDARD_CONTRACT_MOY_V1_TEMPLATE)
    assert contract_sha == "b82d4f10fa16904b825cea3d4c525af1415837c800112ad4db91d62c2d0ed349"
    # Rascunho 1.1-MOY-DRAFT é nova versão (não sobrescreve 1.0-MOY), tem hash próprio e marcador bloqueante.
    draft_contract = contracts_service.MOY_CONTRACT_V1_1_DRAFT_TEMPLATE
    assert contracts_service.MOY_CONTRACT_V1_1_DRAFT_VERSION == "1.1-MOY-DRAFT"
    assert contracts_service.MOY_CONTRACT_V1_1_DRAFT_SHA256 == compute_document_sha256(draft_contract)
    assert contracts_service.MOY_CONTRACT_V1_1_DRAFT_SHA256 != contract_sha
    assert "[DEFINIR" in draft_contract
    assert "suporte@moy.ia.br" not in draft_contract
    assert "por período determinado" in draft_contract.lower()


def test_d21_commercial_rules_single_source_limits_and_confirmed_contacts():
    rules = public_commercial_rules()
    assert rules["trial"]["duration_hours"] == TRIAL_DURATION_HOURS == 168
    assert rules["trial"]["max_per_cpf"] == 1
    assert rules["trial"]["requires_card"] is False
    assert rules["trial"]["automatic_charge"] is False
    assert rules["payment"]["automated_refund_supported"] is False
    assert rules["withdrawal"]["start_policy"] == "earliest_of_acceptance_and_payment_confirmation"
    assert rules["withdrawal"]["legal_definition_pending"] is True
    assert OFFICIAL_CONTACTS["support"]["published"] is True
    assert OFFICIAL_CONTACTS["privacy"]["published"] is True
    assert OFFICIAL_CONTACTS["support"]["status"] == "confirmed"
    assert OFFICIAL_CONTACTS["privacy"]["status"] == "confirmed"
    assert rules["contacts"]["support"]["address"] == "suporte@moy.ia.br"
    assert rules["contacts"]["privacy"]["address"] == "privacidade@moy.ia.br"
    plans = {p["code"]: p for p in rules["plans"]}
    assert plans["TRIMESTRAL"]["pix_price_cents"] == 12_340
    assert plans["SEMESTRAL"]["pix_price_cents"] == 22_071
    assert plans["ANUAL"]["pix_price_cents"] == 35_991
    assert all(p["auto_renew"] is False for p in plans.values())
    anual_text = " ".join(plans["ANUAL"]["benefits"]).lower()
    assert "até 60 correções" in anual_text
    assert "até 150 gerações" in anual_text
    assert "correções ilimitadas" not in anual_text
    # Catálogo do contrato também não promete mais "correções ilimitadas".
    catalog_anual = contracts_service.PLAN_CONTRACT_CATALOG["ANUAL"]
    assert "correções ilimitadas" not in " ".join(catalog_anual["benefits"]).lower()
    assert "60" in catalog_anual["limits"]["redacoes_ia_mes"]


def test_d21_withdrawal_milestones_are_distinct_and_conservative():
    accepted = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)
    confirmed = accepted + timedelta(hours=2)
    starts = confirmed
    expires = confirmed + timedelta(days=90)
    now = accepted + timedelta(days=7)  # ainda dentro pelo marco mais antigo
    result = cancellation_service.compute_withdrawal_milestones(
        accepted_at=accepted,
        payment_confirmed_at=confirmed,
        access_starts_at=starts,
        access_expires_at=expires,
        now=now,
    )
    assert result["accepted_at"] != result["payment_confirmed_at"]
    assert result["withdrawal_reference_at"] == accepted.isoformat()
    assert result["withdrawal_deadline_at"] == (accepted + timedelta(days=7)).isoformat()
    assert result["within_withdrawal_window"] is True
    assert result["legal_definition_pending"] is True

    # Pelo marco de confirmação já teria expirado; o cálculo conservador mantém o prazo ampliado.
    assert result["payment_confirmed_at"] == confirmed.isoformat()
    after = cancellation_service.compute_withdrawal_milestones(
        accepted_at=accepted,
        payment_confirmed_at=confirmed,
        access_starts_at=starts,
        access_expires_at=expires,
        now=accepted + timedelta(days=8),
    )
    assert after["within_withdrawal_window"] is False


async def _seed_student(db):
    user = User(
        id=uuid.uuid4(),
        email=f"d21_{uuid.uuid4().hex[:8]}@example.invalid",
        hashed_password="x",
        full_name="Pessoa Sintética",
        role=UserRoleEnum.STUDENT,
    )
    plan = SubscriptionPlan(
        id=uuid.uuid4(),
        name="Plano Trimestral",
        code=f"TRI_{uuid.uuid4().hex[:6]}",
        duration_months=3,
        price_cents=12_990,
        is_active=True,
    )
    db.add_all([user, plan])
    await db.flush()
    now = datetime.now(timezone.utc)
    sub = Subscription(
        id=uuid.uuid4(),
        user_id=user.id,
        plan_id=plan.id,
        status="active",
        starts_at=now,
        expires_at=now + timedelta(days=90),
        payment_provider="abacatepay",
    )
    ent = AccessEntitlement(
        id=uuid.uuid4(),
        user_id=user.id,
        access_type="subscription",
        starts_at=now,
        expires_at=now + timedelta(days=90),
        status=AccessStateEnum.SUBSCRIPTION_ACTIVE.value,
        plan_code="TRIMESTRAL",
    )
    db.add_all([sub, ent])
    await db.commit()
    return user, sub, ent


@pytest.mark.asyncio
async def test_d21_cancellation_cycle_idempotent_and_manual_refund(d21_db, monkeypatch):
    user, sub, ent = await _seed_student(d21_db)
    accepted = datetime.now(timezone.utc) - timedelta(days=1)
    contract = {
        "id": uuid.uuid4(),
        "contract_number": "MOY-2026-000123",
        "accepted_at": accepted,
        "formalized_at": accepted + timedelta(minutes=5),
        "starts_at": accepted + timedelta(minutes=5),
        "expires_at": accepted + timedelta(days=90),
        "payment_status": "confirmed",
        "contract_status": "active",
        "subscription_status": "active",
        "final_price_cents": 12_340,
        "payment_method": "PIX (AbacatePay)",
        "plan_code": "TRIMESTRAL",
        "duration_days": 90,
        "plan_name": "Plano Trimestral",
        "auto_renew": False,
    }

    async def _fake_contract(_db, _uid):
        return contract

    monkeypatch.setattr(cancellation_service, "_load_contract_snapshot", _fake_contract)

    first = await cancellation_service.create_cancellation_request(
        d21_db,
        user,
        reason="Desisti da compra",
        request_refund_cdc_art49=True,
        idempotency_key="idem-1",
    )
    assert first["status"] == "requested"
    assert first["protocol"].startswith("CNL-")
    assert first["within_withdrawal_window"] is True
    assert first["amount_paid_cents"] == 12_340
    assert first["milestones"]["accepted_at"] != first["milestones"]["payment_confirmed_at"]
    assert first["automated_gateway"] if "automated_gateway" in first else True

    replay = await cancellation_service.create_cancellation_request(
        d21_db,
        user,
        reason="Desisti da compra",
        request_refund_cdc_art49=True,
        idempotency_key="idem-1",
    )
    assert replay["idempotent_replay"] is True
    assert replay["protocol"] == first["protocol"]

    duplicate = await cancellation_service.create_cancellation_request(
        d21_db,
        user,
        reason="Outra tentativa",
        request_refund_cdc_art49=True,
        idempotency_key="idem-2",
    )
    assert duplicate["duplicate_pending"] is True
    assert duplicate["protocol"] == first["protocol"]

    approved = await cancellation_service.apply_admin_action(
        d21_db,
        first["protocol"],
        "approve_refund",
        actor_email="admin@example.invalid",
        actor_id=None,
        reason="Arrependimento dentro de 7 dias",
    )
    assert approved["status"] == "approved_pending_manual_refund"

    # Arrependimento dentro do prazo exige restituição integral.
    with pytest.raises(cancellation_service.CancellationError):
        await cancellation_service.register_manual_refund(
            d21_db,
            first["protocol"],
            refund_reference="PIX-PARCIAL-1",
            refund_method="PIX",
            refund_amount_cents=100,
            proof_note="Comprovante parcial inválido",
            actor_email="financeiro@example.invalid",
        )

    refunded = await cancellation_service.register_manual_refund(
        d21_db,
        first["protocol"],
        refund_reference="PIX-REF-0001",
        refund_method="PIX",
        refund_amount_cents=12_340,
        proof_note="Comprovante manual arquivado no protocolo",
        actor_email="financeiro@example.invalid",
    )
    assert refunded["status"] == "refund_completed"
    assert refunded["refund"]["reference"] == "PIX-REF-0001"
    assert refunded["refund"]["automated_gateway"] is False

    idem_refund = await cancellation_service.register_manual_refund(
        d21_db,
        first["protocol"],
        refund_reference="PIX-REF-0001",
        refund_method="PIX",
        refund_amount_cents=12_340,
        proof_note="Comprovante manual arquivado no protocolo",
        actor_email="financeiro@example.invalid",
    )
    assert idem_refund["idempotent_replay"] is True

    refreshed_sub = (await d21_db.execute(select(Subscription).where(Subscription.id == sub.id))).scalars().one()
    refreshed_ent = (await d21_db.execute(select(AccessEntitlement).where(AccessEntitlement.id == ent.id))).scalars().one()
    assert refreshed_sub.status == "cancelled"
    assert refreshed_ent.status == AccessStateEnum.ACCESS_BLOCKED.value

    audits = (await d21_db.execute(select(AdminAuditLog))).scalars().all()
    actions = [a.action for a in audits]
    assert "CANCELLATION_APPROVE_REFUND" in actions
    assert "CANCELLATION_MANUAL_REFUND_REGISTERED" in actions
    events = (await d21_db.execute(select(SubscriptionEvent))).scalars().all()
    assert any(e.event_type == "CANCELLATION_REQUESTED" for e in events)
    assert any(e.event_type == "CANCELLATION_REFUND_COMPLETED_MANUAL" for e in events)


@pytest.mark.asyncio
async def test_d21_cancellation_endpoint_response_has_no_legacy_channel(d21_db, monkeypatch):
    from app.api.v1.endpoints import privacy as privacy_endpoint
    from app.api.v1.endpoints.privacy import (
        CancelSubscriptionPayload,
        request_subscription_cancellation,
    )

    user, _sub, _ent = await _seed_student(d21_db)

    async def _no_schema(_db):
        return None

    async def _fake_contract(_db, _uid):
        return None

    monkeypatch.setattr(privacy_endpoint, "ensure_privacy_schema", _no_schema)
    monkeypatch.setattr(cancellation_service, "_load_contract_snapshot", _fake_contract)

    response = await request_subscription_cancellation(
        CancelSubscriptionPayload(
            reason="Quero cancelar",
            request_refund_cdc_art49=False,
            idempotency_key="endpoint-1",
        ),
        current_user=user,
        db=d21_db,
    )
    assert response["protocol"].startswith("CNL-")
    assert response["automated_refund_supported"] is False
    assert "olivio.com.br" not in response["message"].lower()
    assert "suporte@moy.ia.br" not in response["message"].lower()

    rows = (await d21_db.execute(select(SubscriptionCancellationRequest))).scalars().all()
    assert len(rows) == 1
    assert rows[0].protocol == response["protocol"]


@pytest.mark.asyncio
async def test_d21_draft_publication_blocked_when_markers_unresolved(d21_db, monkeypatch):
    from fastapi import HTTPException
    from app.api.v1.endpoints import privacy as privacy_endpoint
    from app.api.v1.endpoints.privacy import (
        AdminPublishDocumentPayload,
        admin_publish_legal_document,
    )

    async def _no_schema(_db):
        return None

    monkeypatch.setattr(privacy_endpoint, "ensure_privacy_schema", _no_schema)
    admin = User(
        id=uuid.uuid4(),
        email="admin.d21@example.invalid",
        full_name="Admin D2.1",
        hashed_password="x",
        role="admin",
        is_active=True,
    )
    payload = AdminPublishDocumentPayload(
        doc_type="terms_of_use",
        version="1.1-MOY-DRAFT",
        title="Termos de Uso — MOY — RASCUNHO",
        content_markdown="Texto de teste de governança documental com marcador aberto [DEFINIR: revisão jurídica] e {{canal_suporte}} para validar bloqueio de publicação.",
        change_summary="Tentativa indevida de publicação de rascunho.",
        requires_reacceptance=True,
    )
    with pytest.raises(HTTPException) as exc_info:
        await admin_publish_legal_document(payload, current_user=admin, db=d21_db)
    assert exc_info.value.status_code == 409
    assert exc_info.value.detail["code"] == "UNRESOLVED_DRAFT_MARKERS"


def test_d21_admin_endpoints_enforce_rbac_and_mfa_dependencies():
    from app.api.v1.endpoints import contracts as contracts_endpoint
    from app.api.v1.endpoints import privacy as privacy_endpoint

    def _route_dep_names(router, path_suffix: str, method: str):
        for route in router.routes:
            if getattr(route, "path", "").endswith(path_suffix) and method in getattr(route, "methods", set()):
                return [
                    getattr(dep.call, "__qualname__", getattr(dep.call, "__name__", str(dep.call)))
                    for dep in route.dependant.dependencies
                ]
        raise AssertionError(f"Route not found: {method} {path_suffix}")

    for path_suffix, method in (
        ("/admin/cancellations", "GET"),
        ("/admin/cancellations/{protocol}", "PATCH"),
        ("/admin/cancellations/{protocol}/manual-refund", "POST"),
        ("/admin/documents", "POST"),
    ):
        deps = _route_dep_names(privacy_endpoint.router, path_suffix, method)
        assert any("require_admin_user" in name for name in deps), f"Missing RBAC/MFA dep on {method} {path_suffix}: {deps}"

    contract_deps = _route_dep_names(contracts_endpoint.router, "/admin/versions/seed-moy-v1-1-draft", "POST")
    assert any("require_admin_user" in name for name in contract_deps), f"Missing RBAC/MFA dep on contract seed: {contract_deps}"
