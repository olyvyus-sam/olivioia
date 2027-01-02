"""Only disposable candidate services. No provider calls or real accounts."""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio
from fastapi import HTTPException
from httpx import AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.security import create_access_token
from app.models.control_center import AdminRoleAssignment, AdminSession
from app.models.subscription import AccessEntitlement, SubscriptionEvent
from app.models.user import User, UserRoleEnum
from app.services.entitlement_service import entitlement_service as service
from test_plan_entitlements import (
    BASE_URL, TEST_DATABASE_URL, _assert_isolated_test_api, _assert_isolated_test_database,
)

pytestmark = pytest.mark.asyncio
KEY = "banca_dna_generations_per_month"


@pytest_asyncio.fixture
async def candidate_user():
    _assert_isolated_test_database(TEST_DATABASE_URL)
    _assert_isolated_test_api(BASE_URL)
    engine = create_async_engine(TEST_DATABASE_URL)
    try:
        async with AsyncSession(engine, expire_on_commit=False) as db:
            assert await db.scalar(text("select current_database()")) == "moy_commercial_test"
            user = User(email=f"{uuid.uuid4().hex}@example.invalid", full_name="Fixture",
                        hashed_password="not-a-login")
            db.add(user)
            await db.flush()
            now = datetime.now(timezone.utc)
            trial = AccessEntitlement(user_id=user.id, access_type="trial_7d", starts_at=now,
                                      expires_at=now+timedelta(days=7), status="TRIAL_ACTIVE")
            db.add(trial)
            await db.commit()
            yield db, user
    finally:
        await engine.dispose()


async def test_late_generation_cannot_commit(candidate_user):
    db, user = candidate_user
    assert service.QUOTA_RESERVATION_TTL_MINUTES == 15
    with pytest.raises(HTTPException) as exc:
        async with service.quota_reservation(db, user, KEY) as rid:
            await db.execute(text("UPDATE subscription_events SET created_at=now()-interval '16 minutes' WHERE id=:id"), {"id": rid})
            db.add(SubscriptionEvent(user_id=user.id, event_type="FIXTURE_LATE_RESULT"))
    assert exc.value.status_code == 409
    assert await db.scalar(select(SubscriptionEvent.id).where(
        SubscriptionEvent.event_type == "FIXTURE_LATE_RESULT",
        SubscriptionEvent.user_id == (await db.get(SubscriptionEvent, rid)).user_id)) is None
    assert (await db.get(SubscriptionEvent, rid)).event_metadata["status"] == "released"


async def test_failed_batch_and_repeated_release(candidate_user):
    db, user = candidate_user
    with pytest.raises(ValueError):
        async with service.quota_reservation(db, user, KEY, 3) as rid:
            raise ValueError("fixture failure")
    assert (await db.get(SubscriptionEvent, rid)).event_metadata["status"] == "released"
    with pytest.raises(HTTPException):
        await service.complete_quota_reservation(db, rid)
    await db.rollback()
    await db.refresh(user)
    async with service.quota_reservation(db, user, KEY, 3) as second:
        pass
    await service.release_quota_reservation(db, second)
    assert (await db.get(SubscriptionEvent, second)).event_metadata["status"] == "completed"


async def test_expired_entitlement_does_not_upgrade_trial(candidate_user):
    db, user = candidate_user
    now = datetime.now(timezone.utc)
    db.add(AccessEntitlement(user_id=user.id, access_type="subscription", plan_code="ANUAL",
                             starts_at=now-timedelta(days=366), expires_at=now-timedelta(days=1),
                             status="SUBSCRIPTION_EXPIRED"))
    await db.commit()
    assert (await service.resolve_plan_code(db, user))[0] == "TRIAL"
    with pytest.raises(HTTPException):
        await service.enforce_feature(db, user, "tutor_voice")


@pytest.mark.parametrize("path", ["/admin/executive-summary", "/question-gateway/admin/providers",
                                  "/moy-mcp/admin/overview", "/admin/essential/priority-actions"])
async def test_admin_requires_mfa_and_scoped_session(candidate_user, path):
    db, user = candidate_user
    user.role = UserRoleEnum.ADMIN
    session = AdminSession(user_id=user.id, jti=uuid.uuid4().hex, rbac_role="readonly",
                           expires_at=datetime.now(timezone.utc)+timedelta(hours=1), mfa_verified=False)
    db.add_all([session, AdminRoleAssignment(user_id=user.id, rbac_role="readonly")])
    await db.commit()
    async with AsyncClient(base_url=BASE_URL) as client:
        for scope in ("student", "admin"):
            token = create_access_token(user.id, extra_claims={"scope": scope, "jti": session.jti})
            r = await client.get("/api/v1"+path, headers={"Authorization": "Bearer "+token})
            assert r.status_code == 403
        session.mfa_verified = True
        await db.commit()
        r = await client.get("/api/v1"+path, headers={"Authorization": "Bearer "+token})
        # readonly has infra:read and executive:read, but lacks repository:read.
        assert r.status_code == (403 if "question-gateway" in path else 200)


async def test_board_rollback_if_finalization_fails(candidate_user, monkeypatch):
    from types import SimpleNamespace
    from unittest.mock import AsyncMock
    from app.api.v1.endpoints.board_intelligence import (
        GenerateBoardQuestionsRequest, generate_calibrated_board_questions,
    )
    from app.models.exam import ExamBoard
    from app.models.question import Question
    from app.services.banca_dna_engine import banca_dna_engine

    db, user = candidate_user
    marker = str(uuid.uuid4())
    board = ExamBoard(name="fixture-" + marker)
    db.add(board)
    await db.commit()
    item = SimpleNamespace(statement=marker, difficulty_level=1, options=[{"key": k, "text": k} for k in "ABCD"],
                           correct_option="A", explanation="fixture",
                           distractor_mechanisms_used=[], fidelity_score=90)
    monkeypatch.setattr(banca_dna_engine, "generate_and_validate_question", AsyncMock(return_value=item))
    monkeypatch.setattr(type(service), "complete_quota_reservation", AsyncMock(side_effect=HTTPException(409)))
    with pytest.raises(HTTPException) as exc:
        await generate_calibrated_board_questions(
            board.id, GenerateBoardQuestionsRequest(quantity=1, discipline_name="fixture",
                                                    topic_title="fixture"), user, db)
    assert exc.value.status_code == 409
    assert await db.scalar(select(Question.id).where(Question.statement == marker)) is None


@pytest.mark.parametrize("role,allowed", [
    ("superadmin", "EFUS"), ("general_admin", "EFUS"), ("finance_manager", "EF"),
    ("commercial_manager", "EFU"), ("academic_manager", "E"), ("curator", ""),
    ("ai_manager", "E"), ("infra_operator", "E"), ("support_agent", "U"),
    ("dpo", "US"), ("auditor", "EFUS"), ("readonly", "E"),
])
async def test_admin_domains(candidate_user, role, allowed):
    db, user = candidate_user
    user.role = UserRoleEnum.ADMIN
    session = AdminSession(user_id=user.id, jti=uuid.uuid4().hex, rbac_role=role,
                           expires_at=datetime.now(timezone.utc)+timedelta(hours=1), mfa_verified=True)
    db.add_all([session, AdminRoleAssignment(user_id=user.id, rbac_role=role)])
    await db.commit()
    token = create_access_token(user.id, extra_claims={"scope": "admin", "jti": session.jti})
    paths = {"E": "essential/priority-actions", "F": "essential/finance/expenses",
             "U": "essential/users", "S": "rbac/roles"}
    async with AsyncClient(base_url=BASE_URL, headers={"Authorization": "Bearer "+token}) as client:
        for domain, path in paths.items():
            response = await client.get("/api/v1/admin/"+path)
            assert response.status_code == (200 if domain in allowed else 403), (role, domain)
        response = await client.get("/api/v1/admin/executive-summary")
        assert response.status_code == (200 if "E" in allowed else 403)
        if "E" in allowed:
            data = response.json()
            assert bool(data["recent_users"]) == ("U" in allowed)
            assert (data["operations"]["pix_data_status"] == "restricted") == ("F" not in allowed)
            if "F" not in allowed:
                assert data["operations"]["pix_confirmed_brl"] is None and not data["funnel"]
                assert data["operations"]["pix_confirmed_count"] is None
                assert (await client.get("/api/v1/admin/essential/executive")).status_code == 403
        if role in ("readonly", "auditor"):
            response = await client.post("/api/v1/admin/essential/priority-actions", json={})
            assert response.status_code == 403
        session.revoked_at = datetime.now(timezone.utc)
        await db.commit()
        assert (await client.get("/api/v1/admin/essential/priority-actions")).status_code == 401


async def test_private_questions_not_shared(candidate_user):
    from app.api.v1.endpoints.simulated_exams import _base_simulator_question_query
    from app.models.question import Question
    db, user = candidate_user
    await db.execute(text("""
        INSERT INTO questions(id, statement, correct_option, justification,
                              source_reference, is_ai_generated, taxonomic_metadata)
        VALUES (gen_random_uuid(), 'fixture', 'A', 'fixture', 'fixture', true,
                jsonb_build_object('generated_by_user_id', CAST(:uid AS text)))
    """), {"uid": str(user.id)})
    query = _base_simulator_question_query(None, user_id=user.id)
    row = await db.scalar(query.where(Question.taxonomic_metadata["generated_by_user_id"].astext == str(user.id)))
    assert row is not None
    other = _base_simulator_question_query(None, user_id=uuid.uuid4())
    assert await db.scalar(other.where(Question.id == row)) is None


async def test_provider_last_slot(candidate_user):
    import asyncio
    from app.services.question_gateway.quota_manager import (
        check_and_reserve_capacity, ensure_current_quota_cycle, ensure_provider_config,
        record_provider_consumption, ProviderError,
    )
    db, _ = candidate_user
    code = "fixture_" + uuid.uuid4().hex
    cfg = await ensure_provider_config(db, code)
    cfg.is_enabled = cfg.enforce_homolog_budget = True
    cfg.homolog_request_budget = cfg.homolog_question_budget = 1
    await ensure_current_quota_cycle(db, code, cfg)
    await db.commit()

    async def take():
        async with AsyncSession(db.bind, expire_on_commit=False) as worker:
            try:
                await check_and_reserve_capacity(worker, code, estimated_questions=1)
            except ProviderError as exc:
                assert exc.http_status == 429
                return 0
            await asyncio.sleep(0.15)
            await record_provider_consumption(worker, code, requests_delta=1, questions_delta=1)
            await worker.commit()
            return 1

    assert sum(await asyncio.gather(take(), take())) == 1


@pytest.mark.parametrize("plan", ["TRIMESTRAL", "SEMESTRAL", "ANUAL"])
async def test_paid_lifecycle_with_subscription(candidate_user, plan):
    from app.models.subscription import Subscription, SubscriptionPlan
    from app.services.access_control import access_control_service

    db, user = candidate_user
    await access_control_service.ensure_initial_plans_and_quotas(db)
    plan_id = await db.scalar(select(SubscriptionPlan.id).where(SubscriptionPlan.code == plan))
    assert plan_id
    now = datetime.now(timezone.utc)
    trial = await db.scalar(select(AccessEntitlement).where(AccessEntitlement.user_id == user.id))
    trial.starts_at, trial.expires_at = now-timedelta(days=9), now-timedelta(days=2)
    trial.status = "TRIAL_EXPIRED"
    dates = dict(user_id=user.id, starts_at=now-timedelta(days=1), expires_at=now+timedelta(days=20))
    paid = AccessEntitlement(**dates, access_type="subscription", plan_code=plan,
                             status="SUBSCRIPTION_ACTIVE", source="fixture")
    sub = Subscription(**dates, plan_id=plan_id, status="active", payment_provider="fixture")
    db.add_all([sub, paid])
    await db.commit()
    token = create_access_token(user.id)
    async with AsyncClient(base_url=BASE_URL, headers={"Authorization": "Bearer "+token}) as client:
        summary = (await client.get("/api/v1/subscriptions/my-entitlements")).json()
        assert summary["has_access"] and summary["access_state"] == "SUBSCRIPTION_ACTIVE"
        assert summary["plan_code"] == plan
        assert (await client.get("/api/v1/bancas")).status_code == 200
        if plan == "ANUAL":
            paid.paused_at = now
            await db.commit()
            assert (await client.get("/api/v1/bancas")).json()["detail"]["code"] == "SUBSCRIPTION_PAUSED"
            paid.paused_at = None
        paid.expires_at = sub.expires_at = now-timedelta(minutes=5)
        await db.commit()
        response = await client.get("/api/v1/bancas")
        assert response.status_code == 403 and response.json()["detail"]["code"] == "ACCESS_EXPIRED"
        assert not (await client.get("/api/v1/subscriptions/my-entitlements")).json()["has_access"]


@pytest.mark.parametrize("failure", [False, True])
async def test_one_provider_request_per_concurrent_search(candidate_user, failure):
    import asyncio
    from types import SimpleNamespace
    from app.services.question_gateway.base import CanonicalPage, CanonicalSearchFilters, ProviderError
    from app.services.question_gateway.gateway_service import MoyQuestionGatewayService
    from app.services.question_gateway.quota_manager import ensure_current_quota_cycle, ensure_provider_config

    db, _ = candidate_user
    code = "fixture_" + uuid.uuid4().hex
    cfg = await ensure_provider_config(db, code)
    cfg.is_enabled = cfg.enforce_homolog_budget = True
    cfg.homolog_request_budget = cfg.homolog_question_budget = 1
    cycle = await ensure_current_quota_cycle(db, code, cfg)
    await db.commit()
    gateway = MoyQuestionGatewayService()
    calls = []

    async def provider(filters):
        calls.append(filters)
        await asyncio.sleep(0.1)
        if failure:
            raise ProviderError("fixture", "failure", 503)
        return CanonicalPage([], 0, 1, 0, 0, True, True)

    gateway.register_adapter(SimpleNamespace(provider_code=code, search_questions=provider))

    async def search():
        async with AsyncSession(db.bind, expire_on_commit=False, autoflush=False) as worker:
            try:
                await gateway.search_questions(worker, CanonicalSearchFilters(size=1), provider_code=code)
                return 200
            except ProviderError as exc:
                return exc.http_status

    assert await asyncio.gather(search(), search()) == [503 if failure else 200] * 2
    assert await search() == 429
    assert len(calls) == 1
    await db.refresh(cycle)
    assert cycle.local_requests_used == 1
    assert cycle.local_failed_requests == int(failure)
    assert cycle.local_cache_hits == int(not failure)


async def test_sequential_dedup_reuse_admission_expiry_and_question_quota(candidate_user):
    import asyncio
    from types import SimpleNamespace
    from app.services.question_gateway.base import (
        CanonicalOption, CanonicalPage, CanonicalQuestion, CanonicalSearchFilters,
        ContentOrigin, ProviderError,
    )
    from app.services.question_gateway.gateway_service import MoyQuestionGatewayService
    from app.services.question_gateway.quota_manager import ensure_current_quota_cycle, ensure_provider_config

    db, _ = candidate_user
    code = "fixture_" + uuid.uuid4().hex
    cfg = await ensure_provider_config(db, code)
    cfg.is_enabled = cfg.enforce_homolog_budget = True
    cfg.homolog_request_budget = 10
    cfg.homolog_question_budget = 2
    cycle = await ensure_current_quota_cycle(db, code, cfg)
    await db.commit()
    gateway = MoyQuestionGatewayService()
    gateway.SEQUENTIAL_DEDUP_TTL_SECONDS = 0.05
    calls = []
    question = CanonicalQuestion(
        provider_code=code,
        external_id=1,
        source_code="FIXTURE-1",
        origin_classification=ContentOrigin.EXTERNAL_COMMERCIAL,
        is_officially_verified=False,
        statement_html_raw="<p>Fixture isolada.</p>",
        statement_html_sanitized="<p>Fixture isolada.</p>",
        statement_text_plain="Fixture isolada.",
        options=[
            CanonicalOption(key="A", text_html_sanitized="<p>A</p>", text_plain="A"),
            CanonicalOption(key="B", text_html_sanitized="<p>B</p>", text_plain="B"),
        ],
        question_format="multipla_escolha_4",
        content_hash="fixture-content-hash",
    )

    async def provider(filters):
        calls.append(filters)
        return CanonicalPage([question], 0, 1, 1, 1, True, True)

    gateway.register_adapter(SimpleNamespace(provider_code=code, search_questions=provider))

    async def search():
        async with AsyncSession(db.bind, expire_on_commit=False, autoflush=False) as worker:
            try:
                await gateway.search_questions(worker, CanonicalSearchFilters(size=1), provider_code=code)
                return 200
            except ProviderError as exc:
                return exc.http_status

    assert await search() == 200
    assert await search() == 200  # Reuso sequencial autorizado: sem nova chamada externa.
    assert len(calls) == 1
    await db.refresh(cycle)
    assert cycle.local_requests_used == 1
    assert cycle.local_questions_delivered == 1
    assert cycle.local_cache_hits == 1

    await asyncio.sleep(0.06)  # Janela expirada: exige nova admissão e chamada externa.
    assert await search() == 200
    assert len(calls) == 2
    await db.refresh(cycle)
    assert cycle.local_requests_used == 2
    assert cycle.local_questions_delivered == 2

    # Cota de questões esgotada: nem o cache sequencial pode admitir nova busca.
    assert await search() == 429
    assert len(calls) == 2
    await db.refresh(cycle)
    assert cycle.local_requests_used == 2
    assert cycle.local_questions_delivered == 2


async def test_sequential_dedup_is_process_local_and_respects_global_quota(candidate_user):
    from types import SimpleNamespace
    from app.services.question_gateway.base import CanonicalPage, CanonicalSearchFilters, ProviderError
    from app.services.question_gateway.gateway_service import MoyQuestionGatewayService
    from app.services.question_gateway.quota_manager import ensure_current_quota_cycle, ensure_provider_config

    db, _ = candidate_user
    code = "fixture_" + uuid.uuid4().hex
    cfg = await ensure_provider_config(db, code)
    cfg.is_enabled = cfg.enforce_homolog_budget = True
    cfg.homolog_request_budget = cfg.homolog_question_budget = 2
    cycle = await ensure_current_quota_cycle(db, code, cfg)
    await db.commit()
    calls = []

    async def provider(filters):
        calls.append(filters)
        return CanonicalPage([], 0, 1, 0, 0, True, True)

    adapter = SimpleNamespace(provider_code=code, search_questions=provider)
    process_a = MoyQuestionGatewayService()
    process_b = MoyQuestionGatewayService()
    process_a.register_adapter(adapter)
    process_b.register_adapter(adapter)

    async def search(gateway):
        async with AsyncSession(db.bind, expire_on_commit=False, autoflush=False) as worker:
            try:
                await gateway.search_questions(worker, CanonicalSearchFilters(size=1), provider_code=code)
                return 200
            except ProviderError as exc:
                return exc.http_status

    assert await search(process_a) == 200
    assert await search(process_b) == 200  # Cache é local ao processo; não há bypass entre processos.
    assert len(calls) == 2
    await db.refresh(cycle)
    assert cycle.local_requests_used == 2
    assert cycle.local_cache_hits == 0

    # Mesmo com página em memória no processo A, o ledger global esgotado bloqueia.
    assert await search(process_a) == 429
    assert len(calls) == 2


async def test_essay_invalid_retry_and_deletion(candidate_user, monkeypatch):
    from app.api.v1.endpoints.essays import EssayEvaluateRequest, delete_essay, evaluate_essay, ollama_service

    db, user = candidate_user
    payload = EssayEvaluateRequest(topic_title="fixture", essay_text="fixture " * 20)
    valid = ('{"criteria_scores":{"dominio_tema":20,"estrutura_dissertativa":19,'
             '"coesao_coerencia":20,"norma_culta":19}}')
    from unittest.mock import create_autospec
    generate = create_autospec(ollama_service.generate_chat_response, side_effect=["{}", valid, valid])
    monkeypatch.setattr(ollama_service, "generate_chat_response", generate)
    with pytest.raises(HTTPException) as failed:
        await evaluate_essay(payload, db, user)
    assert failed.value.status_code == 502
    await db.refresh(user)
    first = await evaluate_essay(payload, db, user)
    assert first.total_score == 78
    await delete_essay(first.id, db, user)
    await evaluate_essay(payload, db, user)
    with pytest.raises(HTTPException) as exhausted:
        await evaluate_essay(payload, db, user)
    assert exhausted.value.detail["code"] == "PLAN_QUOTA_EXCEEDED"
    assert exhausted.value.detail["used"] == 2
    assert generate.await_count == 3


async def test_legacy_admin_write_and_session_binding(candidate_user):
    db, user = candidate_user
    user.role = UserRoleEnum.ADMIN
    other = User(email=f"{uuid.uuid4().hex}@example.invalid", full_name="Fixture",
                 hashed_password="not-a-login", role=UserRoleEnum.ADMIN)
    session = AdminSession(user_id=user.id, jti=uuid.uuid4().hex, rbac_role="superadmin",
                           expires_at=datetime.now(timezone.utc)+timedelta(hours=1), mfa_verified=True)
    db.add_all([session, other])
    await db.commit()
    path = "/api/v1/question-gateway/admin/providers/fixture/config"

    def headers(subject):
        token = create_access_token(subject, extra_claims={"scope": "admin", "jti": session.jti})
        return {"Authorization": "Bearer " + token}

    async with AsyncClient(base_url=BASE_URL) as client:
        assert (await client.patch(path, headers=headers(other.id), json={})).status_code == 401
        assert (await client.patch(path, headers=headers(user.id), json={})).status_code == 403
        role = AdminRoleAssignment(user_id=user.id, rbac_role="auditor")
        db.add(role)
        await db.commit()
        assert (await client.patch(path, headers=headers(user.id), json={})).status_code == 403
        role.rbac_role = "academic_manager"
        await db.commit()
        assert (await client.patch(path, headers=headers(user.id), json={"cache_ttl_days": 2})).status_code == 200
        session.mfa_verified = False
        await db.commit()
        assert (await client.patch(path, headers=headers(user.id), json={})).status_code == 403
        for route in ("ssot/admin/overview", "catalog/admin/diagnostics", "bancas/admin/stats",
                      "subscriptions/admin/overview", "contracts/admin/dashboard", "journey/admin/intelligence"):
            assert (await client.get("/api/v1/"+route, headers=headers(user.id))).status_code == 403, route


@pytest.mark.parametrize("outcome", ["invalid", "conflict", "success"])
async def test_board_engine_transaction(candidate_user, monkeypatch, outcome):
    import json
    from unittest.mock import AsyncMock, create_autospec
    from app.api.v1.endpoints.board_intelligence import (
        GenerateBoardQuestionsRequest, generate_calibrated_board_questions,
    )
    from app.models.banca_dna import BancaDNAProfile, GeneratedBancaQuestion
    from app.models.exam import ExamBoard
    from app.models.question import Question
    from app.services.ollama_client import ollama_service

    db, user = candidate_user
    marker = str(uuid.uuid4())
    board = ExamBoard(name="fixture-" + marker)
    db.add(board)
    await db.commit()
    board_id = board.id
    result = json.dumps({"statement": marker, "correct_option": "A",
                         "options": [{"key": k, "text": "fixture " + k} for k in "ABCDE"]})
    generate = create_autospec(ollama_service.generate_chat_response,
                               return_value="{}" if outcome == "invalid" else result)
    monkeypatch.setattr(ollama_service, "generate_chat_response", generate)
    if outcome == "conflict":
        monkeypatch.setattr(type(service), "complete_quota_reservation", AsyncMock(side_effect=HTTPException(409)))
    request = GenerateBoardQuestionsRequest(quantity=1, discipline_name="fixture", topic_title="fixture")
    if outcome == "success":
        await generate_calibrated_board_questions(board_id, request, user, db)
        usage = await service.get_usage_in_cycle(db, user, user.created_at)
        assert usage[KEY] == 1
    else:
        with pytest.raises(HTTPException) as exc:
            await generate_calibrated_board_questions(board_id, request, user, db)
        assert exc.value.status_code == (409 if outcome == "conflict" else 502)
    assert generate.await_count >= 1
    for model in (Question, GeneratedBancaQuestion, BancaDNAProfile):
        row = await db.scalar(select(model.id).where(model.board_id == board_id))
        assert (row is not None) == (outcome == "success")
