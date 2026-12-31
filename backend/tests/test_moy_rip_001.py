"""Testes MOY-RIP-001 / MOY-FIX-01 (sem chamadas externas reais).

Cobrem o núcleo de recuperação pedagógica (política MOY-RIP-001), a validação de
questões e o ciclo salvar rascunho -> retomar -> concluir -> histórico -> revisão
-> refazer. Provedores externos simulados; a API é exercitada via
ASGI real com PostgreSQL descartável (fixture `client`).
"""
from __future__ import annotations

import uuid

import pytest
from httpx import AsyncClient
import pytest_asyncio
from sqlalchemy import text
from app.core.database import AsyncSessionLocal, engine
from app.services.access_control import AccessControlService


@pytest_asyncio.fixture
async def db_session():
    if engine.url.host != "127.0.0.1" or engine.url.database != "olivio_ci":
        pytest.fail("Execute no PostgreSQL efêmero RIP em loopback.")
    async with AsyncSessionLocal() as db:
        assert await db.scalar(text("select current_database()")) == "olivio_ci"
        yield db


from app.schemas.question import (
    DisciplineSummary,
    ExamIngestedSummary,
    QuestionRead,
    SimulatedExamProgressUpdate,
)
from app.services.pedagogical_retrieval import (
    ORIGIN_AI_NOVEL,
    ORIGIN_AUTHORIZED_BANK,
    ORIGIN_EXTERNAL_LICENSED,
    PedagogicalRetrievalOrchestrator,
    SourceMetadata,
    _fold,
)




def _make_cpf() -> str:
    nums = [int(d) for d in f"{uuid.uuid4().int % 1000000000:09d}"]
    if len(set(nums)) == 1:
        nums[0] = (nums[0] + 1) % 10
    s1 = sum(nums[i] * (10 - i) for i in range(9))
    nums.append((s1 * 10 % 11) % 10)
    s2 = sum(nums[i] * (11 - i) for i in range(10))
    nums.append((s2 * 10 % 11) % 10)
    return "".join(str(x) for x in nums)

def _candidate(**overrides):
    from app.services.universal_question_engine import QuestionCandidate

    base = dict(
        id="q-1",
        statement="Sobre o princípio da legalidade na Administração Pública, assinale a alternativa correta.",
        options=[
            {"letter": "A", "text": "A Administração pode agir sem lei quando conveniente."},
            {"letter": "B", "text": "A Administração só pode agir conforme a lei."},
        ],
        correct_option="B",
        justification="O princípio da legalidade vincula a atuação administrativa à lei.",
        question_origin="internal_bank",
    )
    base.update(overrides)
    return QuestionCandidate(**base)


# ---------------------------------------------------------------------------
# Contratos de resumo (MOY-FIX-01: contagem real de questões)
# ---------------------------------------------------------------------------


def test_summary_schemas_expose_question_counts():
    disc = DisciplineSummary(
        id=uuid.uuid4(), name="Direito", weight=1.0, topics_count=1,
        topics=["Legalidade"], documents_count=1, chunks_count=10, questions_count=7,
    )
    exam = ExamIngestedSummary(
        id=uuid.uuid4(), title="Concurso", organization="Org", year=2026,
        board_name="Banca", total_documents=1, total_chunks=10,
        disciplines=[disc], total_questions=7,
    )
    assert exam.total_questions == 7
    assert exam.disciplines[0].questions_count == 7


def test_simulated_exam_progress_schema_limits_elapsed():
    parsed = SimulatedExamProgressUpdate(answers={"a": "B"}, elapsed_seconds=10)
    assert parsed.elapsed_seconds == 10
    with pytest.raises(Exception):
        SimulatedExamProgressUpdate(answers={}, elapsed_seconds=-1)


def test_question_read_exposes_provenance_fields():
    fields = QuestionRead.model_fields
    assert "question_origin" in fields
    assert "source_reference" in fields


# ---------------------------------------------------------------------------
# Cenários A–F e contexto oficial (MOY-RIP-001)
# ---------------------------------------------------------------------------


def test_scenario_classification_covers_a_to_e_and_free_study():
    o = PedagogicalRetrievalOrchestrator()
    base = {
        "has_official_snapshot": True,
        "curriculum_confirmed": True,
        "program_generic": False,
        "structure_known": True,
    }
    assert o.classify_scenario(
        context={"mode": "free_study", "has_official_snapshot": False},
        internal_evidence_count=0, internal_question_count=0,
    ) == "free_study"
    # A: previsto no edital, sem material didático.
    assert o.classify_scenario(context=base, internal_evidence_count=0, internal_question_count=2) == "A"
    # B: previsto no edital, sem questões no acervo interno.
    assert o.classify_scenario(
        context=base, internal_evidence_count=2, internal_question_count=0, requested_questions=10,
    ) == "B"
    # C: programa genérico (tópico não literal).
    assert o.classify_scenario(
        context={**base, "curriculum_confirmed": False, "program_generic": True},
        internal_evidence_count=2, internal_question_count=2,
    ) == "C"  # programa genérico: desdobramento pedagógico interpretativo
    # D: estrutura da prova não publicada.
    assert o.classify_scenario(
        context={**base, "structure_known": False},
        internal_evidence_count=2, internal_question_count=2,
    ) == "D"
    # E: tópico fora do programa oficial.
    assert o.classify_scenario(
        context={**base, "curriculum_confirmed": False, "program_generic": False},
        internal_evidence_count=0, internal_question_count=0, requested_questions=1,
    ) == "E"


def test_program_generic_scenario_c_when_curriculum_confirmed_stays_generic(monkeypatch):
    o = PedagogicalRetrievalOrchestrator()
    # curriculum_confirmed=True e program_generic=True -> C (interpretação pedagógica)
    scenario = o.classify_scenario(
        context={
            "has_official_snapshot": True,
            "curriculum_confirmed": True,
            "program_generic": True,
            "structure_known": True,
        },
        internal_evidence_count=3,
        internal_question_count=3,
    )
    assert scenario == "C"


# ---------------------------------------------------------------------------
# Validação e proveniência
# ---------------------------------------------------------------------------


def test_candidate_validation_rejects_invalid_questions():
    o = PedagogicalRetrievalOrchestrator()
    assert o._validate_question_candidate(_candidate()) is True
    assert o._validate_question_candidate(_candidate(statement="curta")) is False
    assert o._validate_question_candidate(_candidate(justification="")) is False
    assert o._validate_question_candidate(_candidate(is_annulled=True)) is False
    assert o._validate_question_candidate(_candidate(compatible_with_scope=False)) is False
    assert o._validate_question_candidate(_candidate(correct_option="Z")) is False
    assert o._validate_question_candidate(_candidate(options=[])) is False


@pytest.mark.parametrize(
    "origin,expected_source,expected_ai",
    [
        (ORIGIN_AUTHORIZED_BANK, "MOY acervo interno", False),
        (ORIGIN_EXTERNAL_LICENSED, "API das Questões (QG-01)", False),
        (ORIGIN_AI_NOVEL, "MOY geração por IA (Nível 5)", True),
    ],
)
def test_candidate_provenance_is_explicit(origin, expected_source, expected_ai):
    o = PedagogicalRetrievalOrchestrator()
    cand = _candidate(id="123", question_origin="internal_bank")
    q = o._candidate_to_question(cand, origin=origin, board_name="CEBRASPE")
    prov = q["provenance"]
    assert prov["source_type"] == origin
    assert prov["provider"] == expected_source
    assert q["is_ai_generated"] is expected_ai
    assert prov["validation_status"] == "validated"
    if origin == ORIGIN_EXTERNAL_LICENSED:
        assert q["external_id"] == "123"


def test_source_metadata_roundtrip():
    meta = SourceMetadata(
        source_type=ORIGIN_EXTERNAL_LICENSED, source_id="42", provider="API das Questões (QG-01)",
        license_expires_at="2026-12-31T00:00:00+00:00",
    )
    data = meta.to_dict()
    assert data["source_type"] == ORIGIN_EXTERNAL_LICENSED
    assert data["license_expires_at"] == "2026-12-31T00:00:00+00:00"
    assert data["validation_status"] == "pending"


# ---------------------------------------------------------------------------
# Política progressiva: acervo interno suficiente evita fontes externas
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_internal_pool_sufficient_skips_external_sources(monkeypatch):
    o = PedagogicalRetrievalOrchestrator()

    async def _fake_context(*args, **kwargs):
        return {"mode": "free_study", "has_official_snapshot": False, "warnings": []}

    async def _fake_evidence(*args, **kwargs):
        from app.services.pedagogical_retrieval import PedagogicalRetrievalResult

        return PedagogicalRetrievalResult(
            resource_type="study_content", strategy="retrieved_authorized_sources",
            scenario="free_study", warnings=[],
        )

    async def _forbidden_select(*args, **kwargs):
        raise AssertionError("Nível 3/5 não deve ser acionado quando o acervo interno supre a demanda")

    monkeypatch.setattr(o, "resolve_official_context", _fake_context)
    monkeypatch.setattr(o, "collect_study_evidence", _fake_evidence)
    from app.services.universal_question_engine import UniversalQuestionEngine

    monkeypatch.setattr(UniversalQuestionEngine, "select_questions", _forbidden_select)

    pool = [_candidate(id=f"q-{i}") for i in range(3)]
    result = await o.retrieve_questions(
        None, user_id=uuid.uuid4(), quantity=3, topic_title="Legalidade",
        discipline_name="Direito Administrativo", internal_pool=pool,
    )
    assert len(result.questions) == 3
    assert result.strategy == "internal_bank_sufficient"
    assert result.sources_used == ["internal_acervo"]
    assert all(r["origin"] == ORIGIN_AUTHORIZED_BANK for r in result.questions)
    assert "api_das_questoes" not in result.sources_used


@pytest.mark.asyncio
async def test_all_sources_unavailable_returns_transparent_failure(monkeypatch):
    o = PedagogicalRetrievalOrchestrator()

    async def _fake_context(*args, **kwargs):
        return {"mode": "free_study", "has_official_snapshot": False, "warnings": []}

    async def _fake_evidence(*args, **kwargs):
        from app.services.pedagogical_retrieval import PedagogicalRetrievalResult, RetrievedEvidence

        return PedagogicalRetrievalResult(
            resource_type="study_content", strategy="requires_ai_generation",
            scenario="free_study",
            evidence=[
                RetrievedEvidence(
                    title="Fonte pública", text="A" * 80,
                    source=SourceMetadata(source_type="external_authorized_reference", provider="BCB"),
                )
            ],
            warnings=[],
        )

    class _EmptySelection:
        strategy_used = "unavailable"
        warnings = ["Nível 3 indisponível", "Nível 5 indisponível"]
        ai_provider_used = None
        questions = []
        blocked_reason = "ALL_SOURCES_UNAVAILABLE"

    async def _empty_select(*args, **kwargs):
        return _EmptySelection()

    monkeypatch.setattr(o, "resolve_official_context", _fake_context)
    monkeypatch.setattr(o, "collect_study_evidence", _fake_evidence)
    from app.services.universal_question_engine import UniversalQuestionEngine

    monkeypatch.setattr(UniversalQuestionEngine, "select_questions", _empty_select)

    result = await o.retrieve_questions(
        None, user_id=uuid.uuid4(), quantity=5, topic_title="Tema",
        discipline_name="Disciplina", internal_pool=[],
    )
    assert result.questions == []
    assert result.blocked_reason == "ALL_SOURCES_UNAVAILABLE"
    assert any("Não foi possível compor questões" in w for w in result.warnings)
    assert result.generated_by_ai is False


@pytest.mark.asyncio
async def test_retrieve_questions_marks_ai_questions_when_internal_insufficient(monkeypatch):
    o = PedagogicalRetrievalOrchestrator()

    async def _fake_context(*args, **kwargs):
        return {"mode": "free_study", "has_official_snapshot": False, "warnings": []}

    async def _fake_evidence(*args, **kwargs):
        from app.services.pedagogical_retrieval import PedagogicalRetrievalResult, RetrievedEvidence

        return PedagogicalRetrievalResult(
            resource_type="study_content", strategy="requires_ai_generation",
            scenario="free_study",
            evidence=[
                RetrievedEvidence(
                    title="Fonte pública", text="A" * 120,
                    source=SourceMetadata(source_type="external_authorized_reference", provider="BCB"),
                )
            ],
            warnings=[],
        )

    ai = _candidate(
        id="ai-1",
        question_origin="ai_generated_grounded",
        statement="Questão inédita sobre o princípio da legalidade e seus desdobramentos práticos.",
    )
    internal = _candidate(id="int-1")

    class _Selection:
        strategy_used = "hybrid_with_ai_fallback"
        warnings = []
        ai_provider_used = "qwen_local"
        questions = [internal, ai]
        blocked_reason = None

    async def _select(*args, **kwargs):
        return _Selection()

    monkeypatch.setattr(o, "resolve_official_context", _fake_context)
    monkeypatch.setattr(o, "collect_study_evidence", _fake_evidence)
    from app.services.universal_question_engine import UniversalQuestionEngine

    monkeypatch.setattr(UniversalQuestionEngine, "select_questions", _select)

    result = await o.retrieve_questions(
        None, user_id=uuid.uuid4(), quantity=2, topic_title="Tema",
        discipline_name="Disciplina", internal_pool=[internal],
    )
    origins = {q["origin"] for q in result.questions}
    assert origins == {ORIGIN_AUTHORIZED_BANK, ORIGIN_AI_NOVEL}
    assert result.generated_by_ai is True
    assert "ai_generation" in result.sources_used


def test_keyword_folding_handles_accents():
    assert _fold("Direito Administrativo — Legalidade") == "direito administrativo legalidade"


# ---------------------------------------------------------------------------
# API real (ASGI + PostgreSQL descartável): ciclo salvar -> retomar -> concluir -> revisar -> refazer
# ---------------------------------------------------------------------------




async def _make_student_headers(db_session, email: str) -> dict:
    """Cria usuário diretamente no banco de teste e emite JWT (sem endpoint de cadastro)."""
    from app.core.security import create_access_token
    from app.models.user import User, UserRoleEnum

    user = User(
        email=email,
        full_name="Estudante Teste RIP",
        hashed_password="not-used-in-tests",
        role=UserRoleEnum.STUDENT,
        is_active=True,
        is_verified=True,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    await AccessControlService.create_single_trial_for_user(db_session, user.id)
    await db_session.commit()
    token = create_access_token(subject=user.id)
    return {"Authorization": f"Bearer {token}"}, user

@pytest.mark.asyncio
async def test_simulated_exam_saved_progress_history_review_retry(client: AsyncClient, db_session):
    from sqlalchemy import select

    from app.models.question import Question

    headers, _user = await _make_student_headers(db_session, f"rip_{uuid.uuid4().hex[:8]}@olivio.com.br")

    # Acervo interno (free study): questão validada sem vínculo de edital.
    questions = []
    for i in range(5):
        q = Question(
            taxonomic_metadata={"generated_by_user_id": str(_user.id)}, statement=f"Questão {i + 1}: a Administração Pública pode agir sem previsão legal?",
            options_json=[{"letter": "A", "text": "Sim, sempre."}, {"letter": "B", "text": "Não; deve observar a lei."}],
            correct_option="B",
            justification="O princípio da legalidade exige atuação conforme a lei.",
            review_status="validated",
            is_ai_generated=False,
            source_reference="MOY teste",
        )
        db_session.add(q)
        questions.append(q)
    await db_session.commit()
    q = questions[0]

    created = await client.post(
        "/api/v1/simulated-exams",
        headers=headers,
        json={"title": "Simulado RIP QA", "mode": "standard", "total_questions": 5, "duration_minutes": 10},
    )
    assert created.status_code == 201, created.text
    data = created.json()
    sim_id = data["id"]
    assert data["mode"] == "standard"
    assert data["status"] == "in_progress"
    assert len(data["questions"]) == 5
    assert data["questions"][0]["question_origin"] == ORIGIN_AUTHORIZED_BANK
    assert data["questions"][0]["source_reference"] == "MOY teste"

    # Salvar rascunho
    saved = await client.patch(
        f"/api/v1/simulated-exams/{sim_id}/progress",
        headers=headers,
        json={"answers": {str(q.id): "B"}, "elapsed_seconds": 42},
    )
    assert saved.status_code == 200, saved.text
    assert saved.json()["answers_draft"] == {str(q.id): "B"}
    assert saved.json()["elapsed_seconds"] == 42

    # Lista de salvos retorna o simulado em andamento
    listed = await client.get("/api/v1/simulated-exams", headers=headers)
    assert listed.status_code == 200
    assert any(item["id"] == sim_id for item in listed.json())

    # Concluir
    submitted = await client.post(
        f"/api/v1/simulated-exams/{sim_id}/submit",
        headers=headers,
        json={"answers": {str(q.id): "B"}, "time_spent_seconds": 50},
    )
    assert submitted.status_code == 200, submitted.text
    result = submitted.json()
    assert result["correct_count"] == 1
    assert result["incorrect_count"] == 4
    assert result["total_score"] == 20.0
    duplicate = await client.post(f"/api/v1/simulated-exams/{sim_id}/submit", headers=headers, json={"answers": {str(q.id): "B"}, "time_spent_seconds": 50})
    assert duplicate.status_code == 409

    # Sai dos salvos e entra no histórico
    listed_after = await client.get("/api/v1/simulated-exams", headers=headers)
    assert all(item["id"] != sim_id for item in listed_after.json())

    history = await client.get("/api/v1/simulated-exams/attempts/history", headers=headers)
    assert history.status_code == 200
    hist_items = history.json()
    assert len(hist_items) == 1
    att = hist_items[0]
    assert att["simulated_exam_id"] == sim_id
    assert att["completed_at"] is not None
    assert att["total_questions"] == 5
    attempt_id = att["attempt_id"]

    # Revisão da tentativa (gabarito comentado)
    review = await client.get(f"/api/v1/simulated-exams/attempts/{attempt_id}/review", headers=headers)
    assert review.status_code == 200, review.text
    review_data = review.json()
    assert len(review_data["review_items"]) == 5
    item = next(r for r in review_data["review_items"] if r["selected_option"] == "B")
    assert item["selected_option"] == "B"
    assert item["correct_option"] == "B"
    assert item["is_correct"] is True
    assert "legalidade" in item["justification"].lower()

    # Refazer cria novo caderno (não reenvia o simulado histórico)
    retried = await client.post(f"/api/v1/simulated-exams/{sim_id}/retry", headers=headers)
    assert retried.status_code == 201, retried.text
    clone = retried.json()
    assert clone["id"] != sim_id
    assert clone["status"] == "in_progress"
    assert len(clone["questions"]) == 5
    assert clone["context_status"] == "free_study"

    # Isolamento: outro estudante não acessa revisão/retry deste simulado
    headers_b, _user_b = await _make_student_headers(db_session, f"rip_b_{uuid.uuid4().hex[:8]}@olivio.com.br")
    cross_review = await client.get(
        f"/api/v1/simulated-exams/attempts/{attempt_id}/review", headers=headers_b,
    )
    assert cross_review.status_code == 404
    cross_retry = await client.post(f"/api/v1/simulated-exams/{sim_id}/retry", headers=headers_b)
    assert cross_retry.status_code == 404


@pytest.mark.asyncio
async def test_simulated_exam_retry_requires_questions_and_ownership(client: AsyncClient, db_session):
    from app.models.question import SimulatedExam
    from app.models.user import User
    from sqlalchemy import select

    headers, _user = await _make_student_headers(db_session, f"rip_empty_{uuid.uuid4().hex[:8]}@olivio.com.br")
    missing = await client.post(f"/api/v1/simulated-exams/{uuid.uuid4()}/retry", headers=headers)
    assert missing.status_code == 404
    missing_progress = await client.patch(
        f"/api/v1/simulated-exams/{uuid.uuid4()}/progress", headers=headers,
        json={"answers": {}, "elapsed_seconds": 1},
    )
    assert missing_progress.status_code == 404


@pytest.mark.asyncio
async def test_private_pool_and_licensed_mirrors(db_session):
    from app.api.v1.endpoints.simulated_exams import _base_simulator_question_query
    from app.models.question import Question

    owner = uuid.uuid4()
    tagged_ids = []
    for layer in ("ai_generated", "external_licensed_cache"):
        tagged_ids.append(uuid.uuid4())
        db_session.add(Question(
            id=tagged_ids[-1], statement="Synthetic QA", options_json=[], correct_option="A",
            justification="synthetic", source_reference="QA", review_status="validated",
            taxonomic_metadata={"generated_by_user_id": str(owner), "source_layer": layer},
        ))
    await db_session.flush()
    for uid, count in ((owner, 1), (uuid.uuid4(), 0), (None, 0)):
        assert len((await db_session.execute(_base_simulator_question_query(None, user_id=uid).where(Question.id.in_(tagged_ids)))).all()) == count


@pytest.mark.parametrize("expiry", [None, "invalid", "2000-01-01T00:00:00Z", "2099-01-01T00:00:00"])
def test_licensed_mirror_requires_valid_expiry(expiry):
    from fastapi import HTTPException
    from app.api.v1.endpoints.simulated_exams import _require_available

    with pytest.raises(HTTPException) as exc:
        _require_available({"source_layer": "external_licensed_cache", "license_expires_at": expiry}, uuid.uuid4())
    assert exc.value.status_code == 409


@pytest.mark.asyncio
async def test_expired_question_preserves_attempt(db_session):
    from app.models.question import Question, QuestionAttempt
    from app.services.question_gateway.license_guard import purge_expired_cache, purge_all_provider_content
    from sqlalchemy import select

    _, student = await _make_student_headers(db_session, f"{uuid.uuid4().hex}@example.invalid")
    q = Question(statement="QA", options_json=[], correct_option="A", justification="test",
                 source_reference="QA", taxonomic_metadata={"source_layer": "external_licensed_cache",
                 "provider_code": "rip_test", "license_expires_at": "2000-01-01T00:00:00Z"})
    db_session.add(q)
    await db_session.flush()
    attempt = QuestionAttempt(user_id=student.id, question_id=q.id, selected_option="A", is_correct=True)
    db_session.add(attempt)
    await db_session.commit()
    assert (await purge_expired_cache(db_session, "other_test"))["purged_mirrored_questions"] == 0
    assert (await purge_expired_cache(db_session, "rip_test"))["purged_mirrored_questions"] == 1
    await db_session.refresh(q)
    assert not q.statement and not q.correct_option and q.review_status == "expired"
    assert await db_session.scalar(select(QuestionAttempt.is_correct).where(QuestionAttempt.id == attempt.id))
    assert (await purge_all_provider_content(db_session, "rip_test"))["purged_mirrored_questions"] == 0


@pytest.mark.asyncio
async def test_partial_pool_requests_only_gap(client, db_session, monkeypatch):
    from types import SimpleNamespace
    from app.services.pedagogical_retrieval import pedagogical_retrieval
    from app.models.question import Question
    from sqlalchemy import select

    headers, user = await _make_student_headers(db_session, f"{uuid.uuid4().hex}@example.invalid")
    calls = []
    for i in range(4):
        db_session.add(Question(
            statement=f"Questão exclusiva do cenário parcial {i}", options_json=[], correct_option="A",
            justification="QA", source_reference="QA", review_status="validated",
            taxonomic_metadata={"generated_by_user_id": str(user.id)},
        ))
    await db_session.commit()

    async def fill(db, **kwargs):
        calls.append(kwargs["quantity"])
        item = dict(statement="Questão nova somente para o titular", origin=ORIGIN_AI_NOVEL,
                    options=[{"letter":"A", "text":"Sim"}, {"letter":"B", "text":"Não"}],
                    correct_option="A", justification="QA")
        return SimpleNamespace(blocked_reason=None, questions=[item, item], ai_provider="test")

    monkeypatch.setattr(pedagogical_retrieval, "retrieve_questions", fill)
    result = await client.post("/api/v1/simulated-exams", headers=headers,
        json={"title":"QA parcial", "total_questions": 5, "duration_minutes": 10})
    assert result.status_code == 201
    assert calls == [1]
    items = (await db_session.execute(select(Question).where(
        Question.statement == "Questão nova somente para o titular"))).scalars().all()
    assert len(items) == 1
    assert items[0].taxonomic_metadata["generated_by_user_id"] == str(user.id)


@pytest.mark.asyncio
async def test_cr_question_visibility(client, db_session):
    from app.models.question import Question
    from app.api.v1.endpoints.simulated_exams import _base_simulator_question_query

    a, first = await _make_student_headers(db_session, f"{uuid.uuid4().hex}@example.invalid")
    b, second = await _make_student_headers(db_session, f"{uuid.uuid4().hex}@example.invalid")
    q = Question(statement="Synthetic QA", options_json=[{"letter":"A","text":"QA"}],
        correct_option="A", justification="QA", source_reference="QA", review_status="validated",
        taxonomic_metadata={"engine":"MOY-RIP-001","source_layer":"ai_generated",
                            "generated_by_user_id":str(first.id)})
    db_session.add(q)
    await db_session.commit()
    assert await db_session.scalar(_base_simulator_question_query(None, user_id=second.id)) is None
    async def visible(headers):
        r = await client.get("/api/v1/questions", headers=headers)
        assert r.status_code == 200
        return any(item["id"] == str(q.id) for item in r.json())
    assert await visible(a)
    assert not await visible(b), "Private item visible across synthetic accounts"
    path = f"/api/v1/questions/{q.id}"
    assert (await client.get(path, headers=a)).status_code == 200
    assert (await client.get(path, headers=b)).status_code == 404
    for headers, code in ((b, 404), (a, 200)):
        assert (await client.post(path + "/attempt", headers=headers, json={"selected_option": "A"})).status_code == code
    for headers, expected in ((a, True), (b, False)):
        r = await client.get("/api/v1/questions/search", headers=headers)
        assert r.status_code == 200
        assert (str(q.id) in r.text) == expected


@pytest.mark.asyncio
async def test_private_material_and_derivatives(db_session):
    from app.models.document import Document, DocumentChunk, DocumentStatusEnum
    from app.models.question import Question
    from app.services.content_access import private_origin
    from app.services.pedagogical_retrieval import PedagogicalRetrievalOrchestrator
    db = db_session
    _, a = await _make_student_headers(db, f"{uuid.uuid4().hex}@example.invalid")
    _, b = await _make_student_headers(db, f"{uuid.uuid4().hex}@example.invalid")
    doc = Document(user_id=a.id, title="QA", original_filename="qa.txt", storage_path="qa",
                   file_type="text/plain", file_size_bytes=1, sha256_hash="a"*64,
                   status=DocumentStatusEnum.COMPLETED)
    db.add(doc)
    await db.flush()
    token = "isolamentopedagogico"
    db.add(DocumentChunk(document_id=doc.id, qdrant_point_id=str(uuid.uuid4()),
                         chunk_index=0, text_content=token))
    def question(meta, ai=True):
        return Question(statement=token, options_json=[], correct_option="A", justification="QA",
                        source_reference="QA", review_status="validated", taxonomic_metadata=meta,
                        is_ai_generated=ai)
    own = question(private_origin(a.id))
    assert "generated_by_user_id" not in own.taxonomic_metadata
    public = question({}, False)
    public.official_exam_name = "QA"
    db.add_all([public, own, question({}), question({}, False), question({"revoked_at":"QA"}, False),
                question({"source_layer":"external_redacted"}, False)])
    await db.flush()
    rip = PedagogicalRetrievalOrchestrator()
    for student, expected in [(a, True), (b, False)]:
        docs = await rip.search_internal_documents(db, user_id=student.id, query=token)
        assert bool(docs) == expected
        items = await rip.search_internal_questions(db, user_id=student.id, query=token)
        assert {i.source.source_id for i in items} == ({str(public.id), str(own.id)} if expected else {str(public.id)})
    from app.services.qdrant_client import QdrantClientService
    from app.api.v1.endpoints.documents import process_document_pipeline
    from pathlib import Path
    from sqlalchemy import select
    pid = await db.scalar(select(DocumentChunk.qdrant_point_id).where(DocumentChunk.document_id == doc.id))
    await db.commit()
    async def dense(uid):
        return await QdrantClientService._authorized(
            [{"id": pid, "payload": {"text_content": "stale"}}],
            [{"key": "user_id", "match": {"value": str(uid)}}])
    assert not await dense(b.id)
    assert (await dense(a.id))[0]["payload"]["text_content"] == token
    doc.status = DocumentStatusEnum.PROCESSING
    await db.commit()
    await process_document_pipeline(doc.id, Path(doc.storage_path), doc.file_type, None, None, b.id, doc.title)
    await db.refresh(doc)
    assert doc.status == DocumentStatusEnum.PROCESSING
    assert not await dense(a.id)
    doc.status = DocumentStatusEnum.PENDING
    await db.flush()
    assert not await rip.search_internal_documents(db, user_id=a.id, query=token)


@pytest.mark.asyncio
async def test_mirror_requires_live_grant(db_session):
    from datetime import datetime, timezone, timedelta
    from sqlalchemy import select
    from app.models.question import Question
    from app.models.question_gateway import QuestionProviderConfig, ExternalQuestionCache
    from app.services.content_access import reusable_question
    now = datetime.now(timezone.utc)
    uid = uuid.uuid4()
    cfg = QuestionProviderConfig(provider_code="qa_test", display_name="QA", base_url="https://example.invalid")
    cache = ExternalQuestionCache(provider_code="qa_test", external_id=1, content_hash="a"*64,
        statement_html_raw="QA", statement_html_sanitized="QA", statement_text_plain="QA",
        fetched_at=now, expires_at=now+timedelta(hours=1))
    q = Question(statement="QA", options_json=[], correct_option="A", justification="QA",
        source_reference="QA", taxonomic_metadata={"source_layer":"external_licensed_cache",
        "generated_by_user_id":str(uid), "provider_code":"qa_test", "external_id":"1",
        "license_expires_at":cache.expires_at.isoformat()})
    db_session.add_all([cfg, cache, q])
    async def visible(user, attempt=True):
        await db_session.flush()
        return await db_session.scalar(select(Question.id).where(
            Question.id == q.id, reusable_question(user, attempt=attempt)))
    assert await visible(uid) == q.id
    assert not await visible(uid, False)
    assert not await visible(uuid.uuid4())
    for obj, key, value in [(cfg,"is_enabled",False), (cache,"license_allows_commercial",False),
                            (cache,"validation_status","pending"), (cache,"is_rectified",True),
                            (cache,"expires_at",now-timedelta(minutes=1))]:
        previous = getattr(obj, key)
        setattr(obj, key, value)
        assert not await visible(uid)
        setattr(obj, key, previous)
