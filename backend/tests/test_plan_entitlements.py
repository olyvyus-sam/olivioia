import asyncio
import os
import secrets
import uuid
from urllib.parse import urlparse

import pytest
from httpx import AsyncClient
from sqlalchemy import text
from sqlalchemy.engine import make_url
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


async def _auth_request(client, path, **kwargs):
    # Registration and login share a 12/minute budget. Respect the real window.
    response = await client.post(path, **kwargs)
    if response.status_code == 429:
        delay = int(response.headers["Retry-After"])
        assert 0 < delay <= 60
        await asyncio.sleep(delay + 1)
        response = await client.post(path, **kwargs)
    return response


async def _register_and_login(client, prefix: str):
    email = f"qa_{prefix}_{uuid.uuid4().hex[:8]}@olivio.com.br"
    password = "QaStrongPassword@2026"
    response = await client.get("/api/v1/privacy/documents/for-consent")
    assert response.status_code == 200
    documents = response.json()
    assert set(documents) == {"terms_of_use", "privacy_policy"}
    presented = {
        kind: {field: doc[field] for field in ("id", "version", "content_sha256")}
        for kind, doc in documents.items()
    }
    reg = await _auth_request(
        client, "/api/v1/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": f"QA {prefix.upper()}",
            "cpf": _synthetic_valid_cpf(),
            "accepted_terms": True,
            "presented_documents": presented,
        },
    )
    assert reg.status_code in (200, 201), reg.text
    login = await _auth_request(client,
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    csrf = client.cookies.get("moy_csrf_token") or login.cookies.get("moy_csrf_token") or ""
    return email, {"Authorization": f"Bearer {token}", "X-CSRF-Token": csrf}


async def _seed_test_question(email: str) -> None:
    if not TEST_DATABASE_URL:
        raise RuntimeError("MOY_TEST_DATABASE_URL não configurada para o teste isolado de entitlements.")
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.begin() as conn:
            uid = (await conn.execute(text("SELECT id FROM users WHERE email = :e"), {"e": email})).scalar_one()
            await conn.execute(text("""
                DELETE FROM questions
                WHERE source_reference = :source
                  AND taxonomic_metadata->>'owner_user_id' = :uid_text
            """), {"source": "fixture de teste isolada", "uid_text": str(uid)})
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
                    '{}'::jsonb, 'fixture de teste isolada', 'Aplicação', true,
                    false, false,
                    jsonb_build_object('owner_user_id', CAST(:uid_text AS text), 'source_layer', 'ai_generated'),
                    'validated', NOW(), NOW()
                )
            """), {"uid_text": str(uid)})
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


@pytest.fixture(autouse=True)
def isolated_candidate_services():
    if TEST_DATABASE_URL:
        _assert_isolated_test_database(TEST_DATABASE_URL)
    if BASE_URL:
        _assert_isolated_test_api(BASE_URL)
    if not BASE_URL or not TEST_DATABASE_URL:
        pytest.skip("Requer API e banco PostgreSQL descartáveis.")
    from app.core.database import engine

    if engine.url != make_url(TEST_DATABASE_URL):
        raise RuntimeError("A API de teste e as fixtures precisam compartilhar o banco isolado.")


@pytest.mark.usefixtures("moy_test_legal_documents")
@pytest.mark.asyncio
async def test_plan_entitlements_trimestral_semestral_anual():
    async with AsyncClient(base_url=BASE_URL, timeout=20.0) as client:
        # 1. TRIMESTRAL enforcement
        email_tri, hdr_tri = await _register_and_login(client, "trimestral")
        await _seed_test_question(email_tri)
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
        await _seed_test_question(email_sem)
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
        await _seed_test_question(email_anu)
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

async def _set_user_admin(email: str) -> None:
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.begin() as conn:
            await conn.execute(text("UPDATE users SET role = 'admin' WHERE email = :e"), {"e": email})
    finally:
        await eng.dispose()


async def _expire_user_trial(email: str) -> None:
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.begin() as conn:
            await conn.execute(text("""
                UPDATE access_entitlements
                SET starts_at = NOW() - INTERVAL '8 days',
                    expires_at = NOW() - INTERVAL '1 hour',
                    status = 'TRIAL_ACTIVE'
                WHERE user_id = (SELECT id FROM users WHERE email = :e)
                  AND access_type = 'trial_7d'
            """), {"e": email})
    finally:
        await eng.dispose()


async def _seed_bancadna_usage(email: str, *, direct: int = 0, board_questions: int = 0) -> None:
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.begin() as conn:
            row = (await conn.execute(text("SELECT id FROM users WHERE email = :e"), {"e": email})).first()
            assert row is not None
            uid = row[0]
            board_row = (await conn.execute(text("SELECT id FROM exam_boards ORDER BY created_at ASC LIMIT 1"))).first()
            if board_row is None:
                board_row = (await conn.execute(text("""
                    INSERT INTO exam_boards (id, name, description, historical_tendencies, created_at, updated_at)
                    VALUES (gen_random_uuid(), :name, 'Fixture isolada de cota BancaDNA', '{}'::jsonb, NOW(), NOW())
                    RETURNING id
                """), {"name": f"QA Banca Cota {uuid.uuid4().hex[:8]}"})).first()
            board_id = board_row[0]

            for idx in range(direct):
                await conn.execute(text("""
                    INSERT INTO generated_banca_questions (
                        id, board_id, generated_by_user_id, discipline, topic, difficulty_level,
                        statement, options, correct_option, explanation, distractor_mechanisms_used,
                        fidelity_score, fidelity_dimensions, validation_pipeline_result,
                        is_validated, created_at
                    ) VALUES (
                        gen_random_uuid(), :board_id, :uid, 'Direito Constitucional', 'Cota BancaDNA',
                        3, :stmt, '[{"key":"A","text":"Alternativa A"},{"key":"B","text":"Alternativa B"}]'::jsonb,
                        'B', 'Explicação sintética para teste isolado de cota.',
                        '[]'::jsonb, 95.0, '{}'::jsonb, '{}'::jsonb, true, NOW()
                    )
                """), {"board_id": board_id, "uid": uid, "stmt": f"Questão direta fixture cota {uuid.uuid4().hex}"})

            for idx in range(board_questions):
                await conn.execute(text("""
                    INSERT INTO questions (
                        id, question_type, difficulty_level, statement, options_json,
                        correct_option, justification, distractor_explanations,
                        source_reference, cognitive_skill, is_ai_generated,
                        is_annulled, answer_changed, taxonomic_metadata,
                        review_status, created_at, updated_at
                    ) VALUES (
                        gen_random_uuid(), 'multipla_escolha_5', 3, :stmt,
                        jsonb_build_array(jsonb_build_object('key', 'A', 'text', '3'), jsonb_build_object('key', 'B', 'text', '4')),
                        'B', 'Soma aritmética de fixture de cota.', '{}'::jsonb,
                        :source, 'Aplicação', true, false, false,
                        jsonb_build_object('generated_by_user_id', CAST(:uid_text AS text)),
                        'validated', NOW(), NOW()
                    )
                """), {
                    "stmt": f"Questão por banca fixture cota {uuid.uuid4().hex}",
                    "source": f"fixture cota banca {uuid.uuid4().hex}",
                    "uid_text": str(uid),
                })
    finally:
        await eng.dispose()


async def _pending_reservations(email: str) -> int:
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.connect() as conn:
            val = await conn.scalar(text("""
                SELECT count(*) FROM subscription_events
                WHERE event_type = 'QUOTA_RESERVATION'
                  AND metadata->>'status' = 'pending'
                  AND metadata->>'quota_key' = 'banca_dna_generations_per_month'
                  AND user_id = (SELECT id FROM users WHERE email = :e)
            """), {"e": email})
            return int(val or 0)
    finally:
        await eng.dispose()


async def _release_user_reservations(email: str) -> None:
    _assert_isolated_test_database(TEST_DATABASE_URL)
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    try:
        async with eng.begin() as conn:
            await conn.execute(text("""
                UPDATE subscription_events
                SET metadata = jsonb_set(metadata, '{status}', '"released"')
                WHERE event_type = 'QUOTA_RESERVATION'
                  AND user_id = (SELECT id FROM users WHERE email = :e)
            """), {"e": email})
    finally:
        await eng.dispose()


@pytest.mark.usefixtures("moy_test_legal_documents")
@pytest.mark.asyncio
async def test_plan_features_backend_matrix_intelligence_and_bancas():
    random_board = uuid.uuid4()
    async with AsyncClient(base_url=BASE_URL, timeout=30.0) as client:
        # Sem autenticação: bloqueado em /intelligence, /bancas e /banca-dna
        for path in [
            "/api/v1/intelligence/ai-matrix",
            "/api/v1/bancas",
            f"/api/v1/banca-dna/student-strategy?board_id={random_board}",
        ]:
            r = await client.get(path)
            assert r.status_code == 401, f"{path}: {r.status_code} {r.text}"

        # TRIAL ativo: funcionalidades básicas sim, Raio-X/Simulados Inteligentes não
        email_trial, hdr_trial = await _register_and_login(client, "trial_matrix")
        ent_r = await client.get("/api/v1/subscriptions/my-entitlements", headers=hdr_trial)
        assert ent_r.status_code == 200, ent_r.text
        ent_trial = ent_r.json()
        assert ent_trial["plan_code"] == "TRIAL"
        assert ent_trial["quotas"]["banca_dna_generations_per_month"] == 3
        assert ent_trial["features"]["banca_dna_full"] is False
        assert ent_trial["features"]["adaptive_simulated_exams"] is True
        assert ent_trial["features"]["mind_maps"] is True
        assert ent_trial["features"]["audio_summaries"] is False
        assert ent_trial["features"]["tutor_voice"] is False
        assert ent_trial["features"]["score_prediction_pdf"] is False

        r = await client.get("/api/v1/intelligence/ai-matrix", headers=hdr_trial)
        assert r.status_code == 200, r.text
        r = await client.get("/api/v1/intelligence/profile", headers=hdr_trial)
        assert r.status_code == 403, r.text
        assert r.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"
        assert r.json()["detail"]["feature"] == "banca_dna_full"
        r = await client.get("/api/v1/intelligence/profile?basic=true", headers=hdr_trial)
        assert r.status_code == 200, r.text
        assert r.json().get("profile") is None
        assert "dossier" not in r.json()
        r = await client.get("/api/v1/bancas", headers=hdr_trial)
        assert r.status_code == 200, r.text
        r = await client.get(f"/api/v1/bancas/{random_board}/questoes-oficiais", headers=hdr_trial)
        assert r.status_code in (200, 404), r.text
        for path in [
            f"/api/v1/bancas/{random_board}/perfil",
            f"/api/v1/bancas/{random_board}/estrategia",
            f"/api/v1/banca-dna/profiles/{random_board}",
            f"/api/v1/banca-dna/student-strategy?board_id={random_board}",
        ]:
            r = await client.get(path, headers=hdr_trial)
            assert r.status_code == 403, f"{path}: {r.status_code} {r.text}"
            assert r.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"
            assert r.json()["detail"]["feature"] == "banca_dna_full"

        # TRIAL expirado: bloqueado antes de qualquer feature
        email_exp, hdr_exp = await _register_and_login(client, "trial_expired_matrix")
        await _expire_user_trial(email_exp)
        for path in ["/api/v1/intelligence/ai-matrix", "/api/v1/intelligence/profile?basic=true", "/api/v1/bancas"]:
            r = await client.get(path, headers=hdr_exp)
            assert r.status_code == 403, f"{path}: {r.status_code} {r.text}"
            assert r.json()["detail"]["code"] == "ACCESS_EXPIRED"

        # TRIMESTRAL: sem Raio-X, sem Simulados Inteligentes, sem cota BancaDNA
        email_tri, hdr_tri = await _register_and_login(client, "tri_matrix")
        await _set_user_plan(email_tri, "TRIMESTRAL", 90)
        r = await client.get("/api/v1/intelligence/ai-matrix", headers=hdr_tri)
        assert r.status_code == 200, r.text
        r = await client.get("/api/v1/intelligence/profile", headers=hdr_tri)
        assert r.status_code == 403 and r.json()["detail"]["feature"] == "banca_dna_full", r.text
        r = await client.post(
            "/api/v1/intelligence/simulations/generate", headers=hdr_tri, json={"question_count": 1}
        )
        assert r.status_code == 403 and r.json()["detail"]["feature"] == "adaptive_simulated_exams", r.text
        r = await client.post(
            "/api/v1/banca-dna/generate-question",
            headers=hdr_tri,
            json={"discipline": "Direito Constitucional", "topic": "Cota zero"},
        )
        assert r.status_code == 403, r.text
        assert r.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"
        assert r.json()["detail"]["quota"] == "banca_dna_generations_per_month"
        assert r.json()["detail"]["limit"] == 0

        # SEMESTRAL: Raio-X completo sim (bate na banca inexistente, nunca em 403)
        email_sem, hdr_sem = await _register_and_login(client, "sem_matrix")
        await _set_user_plan(email_sem, "SEMESTRAL", 180)
        assert (await client.get("/api/v1/subscriptions/my-entitlements", headers=hdr_sem)).json()["features"]["banca_dna_full"] is True
        r = await client.get("/api/v1/intelligence/profile", headers=hdr_sem)
        assert r.status_code == 200, r.text
        r = await client.get(f"/api/v1/bancas/{random_board}/perfil", headers=hdr_sem)
        assert r.status_code == 404, r.text
        r = await client.get(
            "/api/v1/banca-dna/student-strategy", headers=hdr_sem, params={"board_id": str(random_board)}
        )
        assert r.status_code == 200, r.text

        # ANUAL: features completas e bloqueio durante pausa voluntária
        email_anu, hdr_anu = await _register_and_login(client, "anu_matrix")
        await _set_user_plan(email_anu, "ANUAL", 365)
        r = await client.get("/api/v1/intelligence/profile", headers=hdr_anu)
        assert r.status_code == 200, r.text
        r = await client.get(f"/api/v1/bancas/{random_board}/perfil", headers=hdr_anu)
        assert r.status_code == 404, r.text
        pause = await client.post("/api/v1/subscriptions/pause", headers=hdr_anu)
        assert pause.status_code == 200, pause.text
        for path in ["/api/v1/intelligence/ai-matrix", "/api/v1/intelligence/profile?basic=true", "/api/v1/bancas"]:
            r = await client.get(path, headers=hdr_anu)
            assert r.status_code == 403, f"{path}: {r.status_code} {r.text}"
            assert r.json()["detail"]["code"] == "SUBSCRIPTION_PAUSED"
        resume = await client.post("/api/v1/subscriptions/resume", headers=hdr_anu)
        assert resume.status_code == 200, resume.text
        r = await client.get("/api/v1/intelligence/ai-matrix", headers=hdr_anu)
        assert r.status_code == 200, r.text

        # ADMIN: acesso total mesmo sem cota comercial
        email_adm, hdr_adm = await _register_and_login(client, "admin_matrix")
        await _set_user_admin(email_adm)
        r = await client.get("/api/v1/intelligence/profile", headers=hdr_adm)
        assert r.status_code == 200, r.text
        r = await client.get(f"/api/v1/bancas/{random_board}/perfil", headers=hdr_adm)
        assert r.status_code == 404, r.text
        r = await client.post(
            f"/api/v1/bancas/{random_board}/generate-questions",
            headers=hdr_adm,
            json={"discipline_name": "Direito Constitucional", "quantity": 1},
        )
        assert r.status_code == 404, r.text


@pytest.mark.usefixtures("moy_test_legal_documents")
@pytest.mark.asyncio
async def test_bancadna_quota_consumption_exhaustion_isolation_and_concurrency():
    random_board = uuid.uuid4()
    async with (
        AsyncClient(base_url=BASE_URL, timeout=30.0) as client_a,
        AsyncClient(base_url=BASE_URL, timeout=30.0) as client_b,
        AsyncClient(base_url=BASE_URL, timeout=30.0) as client_c,
    ):
        email_a, hdr_a = await _register_and_login(client_a, "quota_a")
        email_b, hdr_b = await _register_and_login(client_b, "quota_b")
        email_c, hdr_c = await _register_and_login(client_c, "quota_c")

        # Consumo combinado: 1 questão direta (GeneratedBancaQuestion) + 1 questão por banca (Question)
        await _seed_bancadna_usage(email_a, direct=1, board_questions=1)
        ent_a = (await client_a.get("/api/v1/subscriptions/my-entitlements", headers=hdr_a)).json()
        assert ent_a["usage"]["banca_dna_generations_per_month"] == 2
        assert ent_a["quotas"]["banca_dna_generations_per_month"] == 3

        # Tentativa que falha na validação (banca inexistente) libera a reserva e não consome cota
        r = await client_a.post(
            f"/api/v1/bancas/{random_board}/generate-questions",
            headers=hdr_a,
            json={"discipline_name": "Direito Constitucional", "quantity": 1},
        )
        assert r.status_code == 404, r.text
        assert await _pending_reservations(email_a) == 0
        ent_a = (await client_a.get("/api/v1/subscriptions/my-entitlements", headers=hdr_a)).json()
        assert ent_a["usage"]["banca_dna_generations_per_month"] == 2

        # Isolamento: B com 0 usos passa pela cota e chega à validação da banca (404, não 403)
        r = await client_b.post(
            f"/api/v1/bancas/{random_board}/generate-questions",
            headers=hdr_b,
            json={"discipline_name": "Direito Constitucional", "quantity": 1},
        )
        assert r.status_code == 404, r.text

        # Esgotamento de A (3/3): bloqueado no endpoint direto e no endpoint por banca, e na geração IA
        await _seed_bancadna_usage(email_a, direct=1)
        ent_a = (await client_a.get("/api/v1/subscriptions/my-entitlements", headers=hdr_a)).json()
        assert ent_a["usage"]["banca_dna_generations_per_month"] == 3

        r = await client_a.post(
            "/api/v1/banca-dna/generate-question",
            headers=hdr_a,
            json={"discipline": "Direito Constitucional", "topic": "Esgotamento"},
        )
        assert r.status_code == 403, r.text
        detail = r.json()["detail"]
        assert detail["code"] == "PLAN_QUOTA_EXCEEDED"
        assert detail["quota"] == "banca_dna_generations_per_month"
        assert detail["used"] == 3 and detail["limit"] == 3

        r = await client_a.post(
            f"/api/v1/bancas/{random_board}/generate-questions",
            headers=hdr_a,
            json={"discipline_name": "Direito Constitucional", "quantity": 1},
        )
        assert r.status_code == 403, r.text
        assert r.json()["detail"]["code"] == "PLAN_QUOTA_EXCEEDED"

        r = await client_a.post(
            "/api/v1/intelligence/questions/generate-ai", headers=hdr_a, json={"quantity": 1}
        )
        assert r.status_code == 403, r.text
        assert r.json()["detail"]["code"] == "PLAN_QUOTA_EXCEEDED"

        # Isolamento: B continua sem bloqueio de cota mesmo com A esgotado
        r = await client_b.post(
            f"/api/v1/bancas/{random_board}/generate-questions",
            headers=hdr_b,
            json={"discipline_name": "Direito Constitucional", "quantity": 1},
        )
        assert r.status_code == 404, r.text

        # Concorrência: C com 2/3 usos, duas reservas simultâneas de 1 → exatamente uma passa
        await _seed_bancadna_usage(email_c, direct=2)
        from fastapi import HTTPException
        from sqlalchemy import select
        from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
        from app.models.user import User
        from app.services.entitlement_service import entitlement_service

        eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        SessionLocal = async_sessionmaker(bind=eng, class_=AsyncSession, expire_on_commit=False)
        try:
            async with SessionLocal() as s1, SessionLocal() as s2:
                u1 = (await s1.execute(select(User).where(User.email == email_c))).scalar_one()
                u2 = (await s2.execute(select(User).where(User.email == email_c))).scalar_one()
                results = await asyncio.gather(
                    entitlement_service.reserve_quota(s1, u1, "banca_dna_generations_per_month", increment=1),
                    entitlement_service.reserve_quota(s2, u2, "banca_dna_generations_per_month", increment=1),
                    return_exceptions=True,
                )
        finally:
            await eng.dispose()

        successes = [x for x in results if not isinstance(x, Exception)]
        failures = [x for x in results if isinstance(x, HTTPException)]
        assert len(successes) == 1, results
        assert len(failures) == 1, results
        assert failures[0].status_code == 403
        assert failures[0].detail["code"] == "PLAN_QUOTA_EXCEEDED"

        # Reserva pendente bloqueia nova tentativa até concluir/liberar
        r = await client_c.post(
            f"/api/v1/bancas/{random_board}/generate-questions",
            headers=hdr_c,
            json={"discipline_name": "Direito Constitucional", "quantity": 1},
        )
        assert r.status_code == 403, r.text
        assert r.json()["detail"]["code"] == "PLAN_QUOTA_EXCEEDED"
        await _release_user_reservations(email_c)
        assert await _pending_reservations(email_c) == 0


@pytest.mark.usefixtures("moy_test_legal_documents")
@pytest.mark.asyncio
async def test_antigravity_audit_fixes_audio_mindmap_expired_and_stale_reservation():
    async with AsyncClient(base_url=BASE_URL, timeout=30.0) as client:
        # 1. audio_summaries: bloqueado em TRIAL, TRIMESTRAL e SEMESTRAL
        email_tri, hdr_tri = await _register_and_login(client, "audit_tri")
        await _set_user_plan(email_tri, "TRIMESTRAL", 90)
        r = await client.post(
            "/api/v1/audio/synthesize",
            headers=hdr_tri,
            json={"title": "Teste", "markdown": "Conteudo curto", "voice": "auto"},
        )
        assert r.status_code == 403, r.text
        assert r.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"
        assert r.json()["detail"]["feature"] == "audio_summaries"

        # mind_maps: bloqueado em TRIMESTRAL no endpoint /agents/execute
        r_mm = await client.post(
            "/api/v1/agents/execute",
            headers=hdr_tri,
            json={"agent_type": "resumos", "query": "Mapa mental", "action_mode": "generate_mindmap"},
        )
        assert r_mm.status_code == 403, r_mm.text
        assert r_mm.json()["detail"]["code"] == "PLAN_UPGRADE_REQUIRED"
        assert r_mm.json()["detail"]["feature"] == "mind_maps"

        email_sem, hdr_sem = await _register_and_login(client, "audit_sem")
        await _set_user_plan(email_sem, "SEMESTRAL", 180)
        r_sem = await client.post(
            "/api/v1/audio/synthesize",
            headers=hdr_sem,
            json={"title": "Teste", "markdown": "Conteudo curto", "voice": "auto"},
        )
        assert r_sem.status_code == 403, r_sem.text
        assert r_sem.json()["detail"]["feature"] == "audio_summaries"

        # 2. Defesa em profundidade no serviço: usuário com trial expirado bloqueado direto em enforce_feature e reserve_quota
        email_exp, _ = await _register_and_login(client, "audit_exp")
        await _expire_user_trial(email_exp)

        # 3. increment <= 0 rejeitado com 422 e reserva pendente expirada (> 15min) não trava cota
        email_stale, hdr_stale = await _register_and_login(client, "audit_stale")
        await _seed_bancadna_usage(email_stale, direct=2)

        from fastapi import HTTPException
        from sqlalchemy import select
        from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
        from app.models.user import User
        from app.services.entitlement_service import entitlement_service

        eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        SessionLocal = async_sessionmaker(bind=eng, class_=AsyncSession, expire_on_commit=False)
        try:
            async with SessionLocal() as s:
                u_exp = (await s.execute(select(User).where(User.email == email_exp))).scalar_one()
                with pytest.raises(HTTPException) as exc_f:
                    await entitlement_service.enforce_feature(s, u_exp, "mind_maps")
                assert exc_f.value.status_code == 403
                assert exc_f.value.detail["code"] == "ACCESS_EXPIRED"

                with pytest.raises(HTTPException) as exc_q:
                    await entitlement_service.reserve_quota(s, u_exp, "banca_dna_generations_per_month", increment=1)
                assert exc_q.value.status_code == 403
                assert exc_q.value.detail["code"] == "ACCESS_EXPIRED"

                u_stale = (await s.execute(select(User).where(User.email == email_stale))).scalar_one()
                with pytest.raises(HTTPException) as exc_inc:
                    await entitlement_service.reserve_quota(s, u_stale, "banca_dna_generations_per_month", increment=0)
                assert exc_inc.value.status_code == 422
                assert exc_inc.value.detail["code"] == "INVALID_QUOTA_INCREMENT"

            # Insere uma reserva pendente obsoleta (20 min atrás) e confirma que não trava a 3ª geração
            async with eng.begin() as conn:
                await conn.execute(text("""
                    INSERT INTO subscription_events (id, user_id, event_type, metadata, created_at)
                    VALUES (
                        gen_random_uuid(),
                        (SELECT id FROM users WHERE email = :e),
                        'QUOTA_RESERVATION',
                        '{"quota_key": "banca_dna_generations_per_month", "amount": 1, "status": "pending"}'::jsonb,
                        NOW() - INTERVAL '20 minutes'
                    )
                """), {"e": email_stale})

            async with SessionLocal() as s:
                u_stale = (await s.execute(select(User).where(User.email == email_stale))).scalar_one()
                res_id = await entitlement_service.reserve_quota(s, u_stale, "banca_dna_generations_per_month", increment=1)
                assert res_id is not None
                await entitlement_service.release_quota_reservation(s, res_id)
        finally:
            await eng.dispose()


@pytest.mark.usefixtures("moy_test_legal_documents")
@pytest.mark.asyncio
async def test_item27_full_history_preserved_across_expiration_and_reactivation():
    """Item 27: compara registros por aluno em todas as categorias antes da expiração e após reativação."""

    async with (
        AsyncClient(base_url=BASE_URL, timeout=30.0) as client_a,
        AsyncClient(base_url=BASE_URL, timeout=30.0) as client_b,
    ):
        email_a, hdr_a = await _register_and_login(client_a, "item27_a")
        email_b, hdr_b = await _register_and_login(client_b, "item27_b")

        eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        seeded_ids = {}
        try:
            async with eng.begin() as conn:
                uid_a = (await conn.execute(text("SELECT id FROM users WHERE email = :e"), {"e": email_a})).scalar_one()
                uid_b = (await conn.execute(text("SELECT id FROM users WHERE email = :e"), {"e": email_b})).scalar_one()

                # Exam + Board + Question base
                board_row = (await conn.execute(text("SELECT id FROM exam_boards ORDER BY created_at ASC LIMIT 1"))).first()
                if board_row is None:
                    board_id = (await conn.execute(text("""
                        INSERT INTO exam_boards (id, name, description, historical_tendencies, created_at, updated_at)
                        VALUES (gen_random_uuid(), :n, 'Item27', '{}'::jsonb, NOW(), NOW()) RETURNING id
                    """), {"n": f"Banca27-{uuid.uuid4().hex[:6]}"})).scalar_one()
                else:
                    board_id = board_row[0]

                exam_row = (await conn.execute(text("SELECT id FROM exams ORDER BY created_at ASC LIMIT 1"))).first()
                if exam_row is None:
                    exam_id = (await conn.execute(text("""
                        INSERT INTO exams (id, title, board_id, organization, year, is_active, created_at, updated_at)
                        VALUES (gen_random_uuid(), :t, :bid, 'fixture', 2000, true, NOW(), NOW()) RETURNING id
                    """), {"t": f"Concurso27-{uuid.uuid4().hex[:6]}", "bid": board_id})).scalar_one()
                else:
                    exam_id = exam_row[0]

                q_id = (await conn.execute(text("""
                    INSERT INTO questions (
                        id, board_id, question_type, difficulty_level, statement, options_json,
                        correct_option, justification, distractor_explanations, source_reference,
                        cognitive_skill, is_ai_generated, is_annulled, answer_changed, taxonomic_metadata,
                        review_status, created_at, updated_at
                    ) VALUES (
                        gen_random_uuid(), :bid, 'multipla_escolha_5', 3, :stmt,
                        '[{"key":"A","text":"A"},{"key":"B","text":"B"}]'::jsonb, 'A', 'Justificativa', '{}'::jsonb,
                        'item27', 'Aplicacao', true, false, false,
                        jsonb_build_object('generated_by_user_id', CAST(:uid_t AS text)),
                        'validated', NOW(), NOW()
                    ) RETURNING id
                """), {"eid": exam_id, "bid": board_id, "stmt": f"Q27 {uuid.uuid4().hex}", "uid_t": str(uid_a)})).scalar_one()

                seeded_ids["user_exams"] = str((await conn.execute(text("""
                    INSERT INTO user_exams (id, user_id, exam_id, is_primary, custom_hours_per_day, created_at, updated_at)
                    VALUES (gen_random_uuid(), :uid, :eid, true, 3.0, NOW(), NOW()) RETURNING id
                """), {"uid": uid_a, "eid": exam_id})).scalar_one())

                seeded_ids["documents"] = str((await conn.execute(text("""
                    INSERT INTO documents (
                        id, user_id, title, original_filename, storage_path, file_type, file_size_bytes, sha256_hash, created_at, updated_at
                    ) VALUES (
                        gen_random_uuid(), :uid, 'Apostila Item 27', 'apostila27.pdf', '/tmp/apostila27.pdf', 'pdf', 1024, :h, NOW(), NOW()
                    ) RETURNING id
                """), {"uid": uid_a, "h": uuid.uuid4().hex + uuid.uuid4().hex})).scalar_one())

                seeded_ids["study_summaries"] = str((await conn.execute(text("""
                    INSERT INTO study_summaries (id, user_id, title, content_markdown, created_at, updated_at)
                    VALUES (gen_random_uuid(), :uid, 'Resumo Item 27', '# Conteudo preservado', NOW(), NOW()) RETURNING id
                """), {"uid": uid_a})).scalar_one())

                seeded_ids["flashcards"] = str((await conn.execute(text("""
                    INSERT INTO flashcards (id, user_id, front, back, created_at, updated_at)
                    VALUES (gen_random_uuid(), :uid, 'Frente 27', 'Verso 27', NOW(), NOW()) RETURNING id
                """), {"uid": uid_a})).scalar_one())

                seeded_ids["essays"] = str((await conn.execute(text("""
                    INSERT INTO essays (id, user_id, topic_title, essay_text, created_at, updated_at)
                    VALUES (gen_random_uuid(), :uid, 'Tema 27', 'Texto da redacao preservada.', NOW(), NOW()) RETURNING id
                """), {"uid": uid_a})).scalar_one())

                seeded_ids["simulated_exams"] = str((await conn.execute(text("""
                    INSERT INTO simulated_exams (id, user_id, title, created_at, updated_at)
                    VALUES (gen_random_uuid(), :uid, 'Simulado Item 27', NOW(), NOW()) RETURNING id
                """), {"uid": uid_a, "eid": exam_id})).scalar_one())

                seeded_ids["question_attempts"] = str((await conn.execute(text("""
                    INSERT INTO question_attempts (id, user_id, question_id, selected_option, is_correct, created_at)
                    VALUES (gen_random_uuid(), :uid, :qid, 'B', false, NOW()) RETURNING id
                """), {"uid": uid_a, "qid": q_id})).scalar_one())

                seeded_ids["moy_error_notebook_entries"] = str((await conn.execute(text("""
                    INSERT INTO moy_error_notebook_entries (id, user_id, question_id, selected_option, correct_option, created_at, updated_at)
                    VALUES (gen_random_uuid(), :uid, :qid, 'B', 'A', NOW(), NOW()) RETURNING id
                """), {"uid": uid_a, "qid": q_id})).scalar_one())

                seeded_ids["generated_banca_questions"] = str((await conn.execute(text("""
                    INSERT INTO generated_banca_questions (
                        id, board_id, generated_by_user_id, discipline, topic, difficulty_level,
                        statement, options, correct_option, explanation, distractor_mechanisms_used,
                        fidelity_score, fidelity_dimensions, validation_pipeline_result, is_validated, created_at
                    ) VALUES (
                        gen_random_uuid(), :bid, :uid, 'Direito', 'Preservacao', 3,
                        :stmt, '[{"key":"A","text":"A"}]'::jsonb, 'A', 'Exp', '[]'::jsonb,
                        95.0, '{}'::jsonb, '{}'::jsonb, true, NOW()
                    ) RETURNING id
                """), {"bid": board_id, "uid": uid_a, "stmt": f"Banca27 {uuid.uuid4().hex}"})).scalar_one())

            async def _snapshot(uid):
                snap = {}
                async with eng.connect() as conn:
                    for tbl, col in [
                        ("user_exams", "user_id"),
                        ("documents", "user_id"),
                        ("study_summaries", "user_id"),
                        ("flashcards", "user_id"),
                        ("essays", "user_id"),
                        ("simulated_exams", "user_id"),
                        ("question_attempts", "user_id"),
                        ("moy_error_notebook_entries", "user_id"),
                        ("generated_banca_questions", "generated_by_user_id"),
                    ]:
                        rows = (await conn.execute(
                            text(f"SELECT id::text FROM {tbl} WHERE {col} = :uid ORDER BY id"),
                            {"uid": uid},
                        )).scalars().all()
                        snap[tbl] = list(rows)
                return snap

            before_a = await _snapshot(uid_a)
            before_b = await _snapshot(uid_b)
            assert all(len(v) == 1 for v in before_a.values()), before_a
            assert all(len(v) == 0 for v in before_b.values()), before_b

            # 1. Expiração do trial: bloqueia acesso nas rotas protegidas sem apagar dados
            await _expire_user_trial(email_a)
            for path in ["/api/v1/intelligence/ai-matrix", "/api/v1/intelligence/error-notebook", "/api/v1/bancas"]:
                r_exp = await client_a.get(path, headers=hdr_a)
                assert r_exp.status_code == 403 and r_exp.json()["detail"]["code"] == "ACCESS_EXPIRED", (path, r_exp.text)

            # 2. Reativação via plano pago: acesso recuperado + 100% dos registros idênticos em todas as 9 categorias
            await _set_user_plan(email_a, "SEMESTRAL", 180)
            for path in [
                "/api/v1/intelligence/ai-matrix",
                "/api/v1/intelligence/profile?basic=true",
                "/api/v1/intelligence/error-notebook",
                "/api/v1/bancas",
            ]:
                r_ok = await client_a.get(path, headers=hdr_a)
                assert r_ok.status_code == 200, (path, r_ok.status_code, r_ok.text)

            after_a = await _snapshot(uid_a)
            after_b = await _snapshot(uid_b)
            assert after_a == before_a, f"Divergencia antes/depois: {before_a} vs {after_a}"
            assert after_b == before_b, f"Vazamento para outro aluno: {after_b}"
        finally:
            await eng.dispose()
