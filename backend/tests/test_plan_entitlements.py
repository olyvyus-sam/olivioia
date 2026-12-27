import os
import secrets
import uuid
from urllib.parse import urlparse

import pytest
from httpx import AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

BASE_URL = os.getenv("MOY_TEST_API_BASE_URL")
TEST_DATABASE_URL = os.getenv("MOY_TEST_DATABASE_URL")


def _assert_isolated_test_database(database_url: str) -> None:
    parsed = urlparse(database_url.replace("postgresql+asyncpg://", "postgresql://", 1))
    database_name = parsed.path.lstrip("/").split("?", 1)[0].casefold()
    if parsed.scheme != "postgresql" or "test" not in database_name or "moy" not in database_name or not parsed.hostname or "test" not in parsed.hostname.casefold():
        raise RuntimeError("MOY_TEST_DATABASE_URL precisa apontar para um host e banco PostgreSQL isolados com 'moy' e 'test' no nome.")


def _assert_isolated_test_api(base_url: str) -> None:
    hostname = (urlparse(base_url).hostname or "").casefold()
    if "test" not in hostname:
        raise RuntimeError("MOY_TEST_API_BASE_URL precisa apontar para host cujo nome indique ambiente de teste.")


def _synthetic_valid_cpf() -> str:
    digits = [secrets.randbelow(10) for _ in range(9)]
    if len(set(digits)) == 1:
        digits[0] = (digits[0] + 1) % 10
    for weight in (10, 11):
        total = sum(digit * factor for digit, factor in zip(digits, range(weight, 1, -1)))
        check = (total * 10) % 11
        digits.append(0 if check == 10 else check)
    return "".join(map(str, digits))


async def _register_and_login(client, prefix: str):
    email = f"qa_{prefix}_{uuid.uuid4().hex[:8]}@olivio.com.br"
    password = "QaStrongPassword@2026"
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": f"QA {prefix.upper()}", "cpf": _synthetic_valid_cpf(), "accepted_terms": True},
    )
    assert reg.status_code in (200, 201), reg.text
    login = await client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    csrf = client.cookies.get("moy_csrf_token") or login.cookies.get("moy_csrf_token") or ""
    return email, {"Authorization": f"Bearer {token}", "X-CSRF-Token": csrf}


async def _seed_test_question() -> None:
    if not TEST_DATABASE_URL:
        raise RuntimeError("MOY_TEST_DATABASE_URL não configurada para o teste isolado de entitlements.")
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.begin() as conn:
            await conn.execute(text("DELETE FROM questions WHERE source_reference = :source"), {"source": "fixture de teste isolada"})
            await conn.execute(text("""
                INSERT INTO questions (
                    id, question_type, difficulty_level, statement, options_json,
                    correct_option, justification, distractor_explanations,
                    source_reference, cognitive_skill, is_ai_generated,
                    is_annulled, answer_changed, taxonomic_metadata,
                    review_status, created_at, updated_at
                ) VALUES (
                    gen_random_uuid(), 'multipla_escolha_5', 3,
                    'Fixture isolada de teste: 2 + 2 = ?',
                    jsonb_build_array(jsonb_build_object('key', 'A', 'text', '3'), jsonb_build_object('key', 'B', 'text', '4')), 'B',
                    'Soma aritmética usada somente para validar o endpoint de simulados.',
                    '{}'::jsonb, 'fixture de teste isolada', 'Aplicação', false,
                    false, false, '{}'::jsonb, 'validated', NOW(), NOW()
                )
            """))
    finally:
        await eng.dispose()


async def _set_user_plan(email: str, plan_code: str, days: int = 90):
    if not TEST_DATABASE_URL:
        raise RuntimeError("MOY_TEST_DATABASE_URL não configurada para o teste isolado de entitlements.")
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.begin() as conn:
            row = (await conn.execute(text("SELECT id FROM users WHERE email = :e"), {"e": email})).first()
            assert row is not None
            uid = row[0]
            await conn.execute(text("DELETE FROM access_entitlements WHERE user_id = :uid"), {"uid": uid})
            await conn.execute(text("""
                INSERT INTO access_entitlements
                    (id, user_id, access_type, starts_at, expires_at, status, source, plan_code, pause_used_count, created_at, updated_at)
                VALUES
                    (gen_random_uuid(), :uid, 'subscription', NOW(), NOW() + (:days || ' days')::interval,
                     'SUBSCRIPTION_ACTIVE', 'qa_test', :plan, 0, NOW(), NOW())
            """), {"uid": uid, "days": str(days), "plan": plan_code})
    finally:
        await eng.dispose()


@pytest.mark.asyncio
async def test_plan_entitlements_trimestral_semestral_anual():
    if not BASE_URL or not TEST_DATABASE_URL:
        pytest.skip("Configure MOY_TEST_API_BASE_URL e MOY_TEST_DATABASE_URL para serviço PostgreSQL isolado.")
    _assert_isolated_test_database(TEST_DATABASE_URL)
    _assert_isolated_test_api(BASE_URL)
    await _seed_test_question()
    async with AsyncClient(base_url=BASE_URL, timeout=20.0) as client:
        # 1. TRIMESTRAL enforcement
        email_tri, hdr_tri = await _register_and_login(client, "trimestral")
        await _set_user_plan(email_tri, "TRIMESTRAL", 90)

        ent_r = await client.get("/api/v1/subscriptions/my-entitlements", headers=hdr_tri)
        assert ent_r.status_code == 200, ent_r.text
        ent_tri = ent_r.json()
        assert ent_tri["plan_code"] == "TRIMESTRAL"
        assert ent_tri["quotas"]["max_active_exams"] == 1
        assert ent_tri["quotas"]["essays_per_month"] == 2
        assert ent_tri["quotas"]["banca_dna_generations_per_month"] == 0
        assert ent_tri["features"]["adaptive_simulated_exams"] is False
        assert ent_tri["features"]["vade_mecum_to_flashcard"] is False
        assert ent_tri["features"]["score_prediction_pdf"] is False
        assert ent_tri["features"]["subscription_pause_30d"] is False

        # Adaptive simulated exam blocked for TRIMESTRAL
        sim_adapt = await client.post(
            "/api/v1/simulated-exams",
            headers=hdr_tri,
            json={"title": "QA Adaptativo", "total_questions": 5, "duration_minutes": 15, "mode": "adaptive"},
        )
        assert sim_adapt.status_code == 403, sim_adapt.text
        assert sim_adapt.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"
        assert sim_adapt.json()["detail"]["required_plan"] == "SEMESTRAL"

        # Standard simulated exam allowed for TRIMESTRAL
        sim_std = await client.post(
            "/api/v1/simulated-exams",
            headers=hdr_tri,
            json={"title": "QA Padrao", "total_questions": 5, "duration_minutes": 15, "mode": "standard"},
        )
        assert sim_std.status_code == 201, sim_std.text

        # Vade Mecum to-flashcard blocked for TRIMESTRAL
        vm_r = await client.post(
            f"/api/v1/vade-mecum/articles/{uuid.uuid4()}/to-flashcard",
            headers=hdr_tri,
        )
        assert vm_r.status_code == 403, vm_r.text
        assert vm_r.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"

        # BancaDNA generate-questions blocked for TRIMESTRAL
        bdna_r = await client.post(
            f"/api/v1/bancas/{uuid.uuid4()}/generate-questions",
            headers=hdr_tri,
            json={"discipline_name": "Direito Constitucional", "quantity": 1},
        )
        assert bdna_r.status_code == 403, bdna_r.text
        assert bdna_r.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"

        # Pause blocked for TRIMESTRAL
        pause_tri = await client.post("/api/v1/subscriptions/pause", headers=hdr_tri)
        assert pause_tri.status_code == 403, pause_tri.text
        assert pause_tri.json()["detail"]["required_plan"] == "ANUAL"

        # Analytics hides score_prediction for TRIMESTRAL
        dash_tri = await client.get("/api/v1/analytics/dashboard", headers=hdr_tri)
        assert dash_tri.status_code == 200, dash_tri.text
        assert dash_tri.json()["score_prediction"] is None
        assert dash_tri.json()["score_prediction_locked"] is True

        # 2. SEMESTRAL enforcement
        email_sem, hdr_sem = await _register_and_login(client, "semestral")
        await _set_user_plan(email_sem, "SEMESTRAL", 180)

        ent_sem_r = await client.get("/api/v1/subscriptions/my-entitlements", headers=hdr_sem)
        assert ent_sem_r.status_code == 200
        ent_sem = ent_sem_r.json()
        assert ent_sem["plan_code"] == "SEMESTRAL"
        assert ent_sem["quotas"]["max_active_exams"] == 3
        assert ent_sem["quotas"]["essays_per_month"] == 8
        assert ent_sem["features"]["adaptive_simulated_exams"] is True
        assert ent_sem["features"]["audio_summaries"] is False

        # Adaptive simulated exam allowed for SEMESTRAL
        sim_sem = await client.post(
            "/api/v1/simulated-exams",
            headers=hdr_sem,
            json={"title": "QA Adaptativo Semestral", "total_questions": 5, "duration_minutes": 15, "mode": "adaptive"},
        )
        assert sim_sem.status_code == 201, sim_sem.text

        # Pause still blocked for SEMESTRAL
        pause_sem = await client.post("/api/v1/subscriptions/pause", headers=hdr_sem)
        assert pause_sem.status_code == 403, pause_sem.text

        # 3. ANUAL enforcement + 30d pause/resume
        email_anu, hdr_anu = await _register_and_login(client, "anual")
        await _set_user_plan(email_anu, "ANUAL", 365)

        ent_anu_r = await client.get("/api/v1/subscriptions/my-entitlements", headers=hdr_anu)
        assert ent_anu_r.status_code == 200
        ent_anu = ent_anu_r.json()
        assert ent_anu["plan_code"] == "ANUAL"
        assert ent_anu["quotas"]["max_active_exams"] == -1
        assert ent_anu["quotas"]["essays_per_month"] == -1
        assert ent_anu["features"]["audio_summaries"] is True
        assert ent_anu["features"]["score_prediction_pdf"] is True
        assert ent_anu["features"]["subscription_pause_30d"] is True

        # Analytics includes score_prediction for ANUAL
        dash_anu = await client.get("/api/v1/analytics/dashboard", headers=hdr_anu)
        assert dash_anu.status_code == 200, dash_anu.text
        assert dash_anu.json()["score_prediction_locked"] is False
        assert dash_anu.json()["score_prediction"] is not None

        # Pause & Resume once for ANUAL
        p1 = await client.post("/api/v1/subscriptions/pause", headers=hdr_anu)
        assert p1.status_code == 200, p1.text
        assert p1.json()["status"] == "paused"

        res1 = await client.post("/api/v1/subscriptions/resume", headers=hdr_anu)
        assert res1.status_code == 200, res1.text
        assert res1.json()["status"] == "active"
        assert res1.json()["days_extended"] >= 1

        # Second pause blocked
        p2 = await client.post("/api/v1/subscriptions/pause", headers=hdr_anu)
        assert p2.status_code == 403, p2.text
        assert p2.json()["detail"]["code"] == "PAUSE_ALREADY_USED"
