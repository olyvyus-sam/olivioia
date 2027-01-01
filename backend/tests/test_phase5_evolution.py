import uuid
import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app



# Each scenario has a dedicated TEST-NET peer. Requests within a scenario
# share the same production rate limit, including both students in the first case.
async def _register_temp_student(client: AsyncClient, presented_documents: dict) -> tuple[str, str]:
    suffix = uuid.uuid4().hex[:8]
    email = f"qa_phase5_{suffix}@olivio.com.br"
    password = "StrongQaPassword123!"
    # Gera CPF sintético válido para teste isolado
    nums = [int(d) for d in f"{uuid.uuid4().int % 1000000000:09d}"]
    if len(set(nums)) == 1:
        nums[0] = (nums[0] + 1) % 10
    s1 = sum(nums[i] * (10 - i) for i in range(9))
    d1 = (s1 * 10 % 11) % 10
    nums.append(d1)
    s2 = sum(nums[i] * (11 - i) for i in range(10))
    d2 = (s2 * 10 % 11) % 10
    nums.append(d2)
    cpf = "".join(str(x) for x in nums)

    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Estudante QA Fase 5",
            "password": password,
            "cpf": cpf,
            "accepted_terms": True,
            "presented_documents": presented_documents,
        },
    )
    assert reg.status_code in (200, 201), reg.text
    login = await client.post(
        "/api/v1/auth/login/json",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    # API client authenticated strictly via Bearer token (no cookie session).
    client.cookies.clear()
    return token, password


@pytest.mark.asyncio
async def test_simulated_exams_idor_and_unauthenticated_protection(moy_test_legal_documents, seeded_free_study_questions):
    """Garante que simulados exigem autenticação e bloqueiam leitura/submissão cruzada (IDOR)."""
    async with AsyncClient(transport=ASGITransport(app=app, client=("192.0.2.1", 12345)), base_url="http://test", timeout=20.0) as client:
        fake_id = str(uuid.uuid4())
        unauth = await client.get(f"/api/v1/simulated-exams/{fake_id}")
        assert unauth.status_code == 401

        token_a, _ = await _register_temp_student(client, moy_test_legal_documents)
        token_b, _ = await _register_temp_student(client, moy_test_legal_documents)
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}

        # Usuário A cria simulado adaptativo real
        created = await client.post(
            "/api/v1/simulated-exams",
            headers=headers_a,
            json={
                "title": "Simulado Adaptativo QA",
                "mode": "adaptive",
                "total_questions": 5,
                "duration_minutes": 30,
            },
        )
        assert created.status_code == 201, created.text
        sim_data = created.json()
        sim_id = sim_data["id"]
        assert len(sim_data["questions"]) > 0

        # Usuário B tenta ler ou submeter o simulado do Usuário A -> deve retornar 404 (anti-IDOR)
        idor_read = await client.get(f"/api/v1/simulated-exams/{sim_id}", headers=headers_b)
        assert idor_read.status_code == 404

        idor_submit = await client.post(
            f"/api/v1/simulated-exams/{sim_id}/submit",
            headers=headers_b,
            json={"answers": {}, "time_spent_seconds": 60},
        )
        assert idor_submit.status_code == 404

        # Usuário A submete com tempo exagerado (999999s) -> valida teto anti-distorção e gabarito comentado
        first_q_id = sim_data["questions"][0]["id"]
        sub = await client.post(
            f"/api/v1/simulated-exams/{sim_id}/submit",
            headers=headers_a,
            json={"answers": {first_q_id: "Z"}, "time_spent_seconds": 999999},
        )
        assert sub.status_code == 200, sub.text
        res = sub.json()
        assert res["time_spent_seconds"] <= 30 * 60 * 2
        assert len(res["review_items"]) == len(sim_data["questions"])

        # Verifica histórico real do simulado
        hist = await client.get("/api/v1/simulated-exams/attempts/history", headers=headers_a)
        assert hist.status_code == 200
        assert any(h["simulated_exam_id"] == sim_id for h in hist.json())

        # Verifica que o erro alimentou automaticamente o Caderno de Erros
        err_nb = await client.get("/api/v1/error-notebook", headers=headers_a)
        assert err_nb.status_code == 200
        nb_items = err_nb.json().get("items", [])
        assert any(it["question_id"] == first_q_id for it in nb_items)


@pytest.mark.asyncio
async def test_question_bank_multifilter_search(moy_test_legal_documents, seeded_free_study_questions):
    """Valida a busca multi-filtro e recomendação inteligente no banco de 1.587+ questões."""
    async with AsyncClient(transport=ASGITransport(app=app, client=("192.0.2.2", 12345)), base_url="http://test", timeout=20.0) as client:
        token, _ = await _register_temp_student(client, moy_test_legal_documents)
        headers = {"Authorization": f"Bearer {token}"}

        res = await client.get(
            "/api/v1/questions/search?status_filter=unanswered&sort_by=recommended&limit=10",
            headers=headers,
        )
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["total"] > 0
        assert len(data["items"]) > 0
        assert "discipline_name" in data["items"][0]
        assert data["items"][0]["attempt_status"] == "unanswered"


@pytest.mark.asyncio
async def test_profile_preferences_goals_and_password_security(moy_test_legal_documents):
    """Valida leitura/atualização de metas diárias, perfil e troca segura de senha."""
    async with AsyncClient(transport=ASGITransport(app=app, client=("192.0.2.3", 12345)), base_url="http://test", timeout=20.0) as client:
        token, old_pw = await _register_temp_student(client, moy_test_legal_documents)
        headers = {"Authorization": f"Bearer {token}"}

        prefs = await client.get("/api/v1/users/me/preferences", headers=headers)
        assert prefs.status_code == 200

        upd = await client.put(
            "/api/v1/users/me/preferences",
            headers=headers,
            json={
                "theme": "dark",
                "hours_per_day": 4.5,
                "preferred_study_mode": "intensive",
                "daily_questions_goal": 40,
                "daily_flashcards_goal": 25,
                "target_exam_date": "2027-06-15",
            },
        )
        assert upd.status_code == 200
        u_json = upd.json()
        assert u_json["daily_questions_goal"] == 40
        assert u_json["hours_per_day"] == 4.5

        prof = await client.patch(
            "/api/v1/users/me/profile",
            headers=headers,
            json={"full_name": "Candidato Aprovado Olivio"},
        )
        assert prof.status_code == 200
        assert prof.json()["full_name"] == "Candidato Aprovado Olivio"

        # Senha atual incorreta deve falhar com 400
        bad_pw = await client.post(
            "/api/v1/users/me/change-password",
            headers=headers,
            json={"current_password": "WrongPassword!", "new_password": "NewStrongPassword456!"},
        )
        assert bad_pw.status_code == 400

        # Senha atual correta deve atualizar com sucesso
        ok_pw = await client.post(
            "/api/v1/users/me/change-password",
            headers=headers,
            json={"current_password": old_pw, "new_password": "NewStrongPassword456!"},
        )
        assert ok_pw.status_code == 200


@pytest.mark.asyncio
async def test_analytics_dashboard_predictive_and_vade_mecum_routes(moy_test_legal_documents):
    """Valida previsão com limitações explícitas em /analytics/dashboard e rota /vade-mecum."""
    async with AsyncClient(transport=ASGITransport(app=app, client=("192.0.2.4", 12345)), base_url="http://test", timeout=20.0) as client:
        token, _ = await _register_temp_student(client, moy_test_legal_documents)
        headers = {"Authorization": f"Bearer {token}"}

        dash = await client.get("/api/v1/analytics/dashboard", headers=headers)
        assert dash.status_code == 200, dash.text
        d_json = dash.json()
        assert "score_prediction" in d_json
        assert d_json.get("score_prediction_locked") is True
        assert d_json["score_prediction"] is None
        assert len(d_json["daily_evolution"]) == 14

        vm = await client.get("/api/v1/vade-mecum/norms", headers=headers)
        assert vm.status_code == 200
