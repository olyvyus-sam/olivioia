"""
Regressões para geração de resumos (Etapa 1 — Pendência 3):
1. Falha/indisponibilidade do provedor nunca grava mensagem de erro como resumo e retorna HTTP 503 recuperável.
2. Geração bem-sucedida vincula exam_id, discipline_id, topic_id, ssot_snapshot_id e repetição não duplica.
3. Programa pendente bloqueia geração com HTTP 422 sem invocar o motor de IA.
"""
from datetime import datetime, timezone
from types import SimpleNamespace
import uuid
import pytest
from fastapi import HTTPException


def test_is_invalid_summary_output_detects_provider_errors_and_short_text():
    from app.services.summary_generator import is_invalid_summary_output

    assert is_invalid_summary_output("") is True
    assert is_invalid_summary_output("curto demais") is True
    assert is_invalid_summary_output(
        "Os motores de IA estão temporariamente ocupados. Tente novamente em alguns segundos."
    ) is True
    assert is_invalid_summary_output(
        "[Tutor Concurso IA] erro interno ao consultar modelo local." + "x" * 100
    ) is True

    valid_md = (
        "## Tradição do Conflito\n\n"
        "- A tradição do conflito analisa a sociedade a partir das disputas de poder, recursos e dominação.\n"
        "- Autores centrais incluem Karl Marx, Max Weber e Randall Collins.\n"
    )
    assert is_invalid_summary_output(valid_md) is False


@pytest.mark.asyncio
async def test_generate_summary_returns_503_and_does_not_persist_on_provider_failure(monkeypatch):
    from app.api.v1.endpoints import summaries as mod
    from app.schemas.summary import StudySummaryCreateRequest
    from app.models.summary import SummaryTypeEnum
    from app.services.summary_generator import SummaryGenerationUnavailableError

    exam_id = uuid.uuid4()
    disc_id = uuid.uuid4()
    topic_id = uuid.uuid4()
    snap_id = uuid.uuid4()
    user = SimpleNamespace(id=uuid.uuid4())

    async def fake_access(db, u):
        return None

    async def fake_enforce(db, eid, module, **kwargs):
        return {
            "snapshot_id": str(snap_id),
            "official_facts": {
                "validated_disciplines": [
                    {
                        "id": str(disc_id),
                        "name": "Ciências Sociais",
                        "topics": [{"id": str(topic_id), "title": "Tradição do conflito", "validation_status": "VALIDATED"}],
                    }
                ]
            },
        }

    async def fake_fail_gen(**kwargs):
        raise SummaryGenerationUnavailableError()

    class FakeDB:
        def __init__(self):
            self.added = []
            self.committed = 0

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

    monkeypatch.setattr(mod.access_control_service, "enforce_active_access", fake_access)
    import app.services.ssot_engine as ssot_eng
    monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_enforce)
    monkeypatch.setattr(mod.summary_generator, "generate_summary", fake_fail_gen)

    db = FakeDB()
    req = StudySummaryCreateRequest(
        exam_id=exam_id,
        discipline_id=disc_id,
        topic_title="Tradição do conflito",
        summary_type=SummaryTypeEnum.TOPICOS,
    )

    with pytest.raises(HTTPException) as exc_info:
        await mod.generate_and_save_summary(req, user, db)

    assert exc_info.value.status_code == 503
    assert exc_info.value.detail["code"] == "AI_PROVIDER_UNAVAILABLE"
    assert exc_info.value.detail["retryable"] is True
    assert db.added == []
    assert db.committed == 0


@pytest.mark.asyncio
async def test_generate_summary_success_and_retry_does_not_duplicate(monkeypatch):
    from app.api.v1.endpoints import summaries as mod
    from app.schemas.summary import StudySummaryCreateRequest
    from app.models.summary import SummaryTypeEnum

    exam_id = uuid.uuid4()
    disc_id = uuid.uuid4()
    topic_id = uuid.uuid4()
    snap_id = uuid.uuid4()
    user = SimpleNamespace(id=uuid.uuid4())

    async def fake_access(db, u):
        return None

    async def fake_enforce(db, eid, module, **kwargs):
        return {
            "snapshot_id": str(snap_id),
            "official_facts": {
                "validated_disciplines": [
                    {
                        "id": str(disc_id),
                        "name": "Ciências Sociais",
                        "topics": [{"id": str(topic_id), "title": "Tradição do conflito", "validation_status": "VALIDATED"}],
                    }
                ]
            },
        }

    valid_md = (
        "## Tradição do conflito\n\n"
        "- A tradição do conflito interpreta a ordem social como resultado de lutas entre grupos e classes.\n"
        "- Referência oficial: COLLINS, Randall. Quatro tradições sociológicas.\n"
    )

    async def fake_ok_gen(**kwargs):
        return {
            "title": "Resumo (Topicos): Tradição do conflito",
            "content_markdown": valid_md,
            "sources_cited": [{"title": "COLLINS", "page": 12}],
            "summary_type": SummaryTypeEnum.TOPICOS,
            "tags": ["Tradição do conflito", "topicos"],
        }

    class FakeResult:
        def __init__(self, row):
            self._row = row

        def scalar_one_or_none(self):
            return self._row

    class FakeDB:
        def __init__(self):
            self.rows = []

        async def execute(self, stmt):
            return FakeResult(self.rows[0] if self.rows else None)

        def add(self, obj):
            obj.id = uuid.uuid4()
            obj.created_at = datetime.now(timezone.utc)
            obj.updated_at = obj.created_at
            self.rows.append(obj)

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    async def fake_resp(db, u, summary):
        return {
            "id": str(summary.id),
            "exam_id": str(summary.exam_id),
            "discipline_id": str(summary.discipline_id),
            "topic_id": str(summary.topic_id),
            "ssot_snapshot_id": str(summary.ssot_snapshot_id),
            "title": summary.title,
            "content_markdown": summary.content_markdown,
            "artifact_origin": summary.artifact_origin,
        }

    monkeypatch.setattr(mod.access_control_service, "enforce_active_access", fake_access)
    import app.services.ssot_engine as ssot_eng
    monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_enforce)
    monkeypatch.setattr(mod.summary_generator, "generate_summary", fake_ok_gen)
    monkeypatch.setattr(mod, "_summary_response", fake_resp)

    db = FakeDB()
    req = StudySummaryCreateRequest(
        exam_id=exam_id,
        discipline_id=disc_id,
        topic_title="Tradição do conflito",
        summary_type=SummaryTypeEnum.TOPICOS,
    )

    first = await mod.generate_and_save_summary(req, user, db)
    second = await mod.generate_and_save_summary(req, user, db)

    assert len(db.rows) == 1
    assert first["id"] == second["id"]
    assert first["exam_id"] == str(exam_id)
    assert first["discipline_id"] == str(disc_id)
    assert first["topic_id"] == str(topic_id)
    assert first["ssot_snapshot_id"] == str(snap_id)
    assert first["artifact_origin"] == "official"


@pytest.mark.asyncio
async def test_generate_summary_blocks_pending_syllabus_with_422(monkeypatch):
    from app.api.v1.endpoints import summaries as mod
    from app.schemas.summary import StudySummaryCreateRequest
    from app.models.summary import SummaryTypeEnum

    user = SimpleNamespace(id=uuid.uuid4())
    called = {"gen": 0}

    async def fake_access(db, u):
        return None

    async def fake_enforce(db, eid, module, **kwargs):
        raise HTTPException(status_code=422, detail={"code": "SYLLABUS_PENDING_VALIDATION", "message": "Programa pendente"})

    async def fake_gen(**kwargs):
        called["gen"] += 1
        return {}

    monkeypatch.setattr(mod.access_control_service, "enforce_active_access", fake_access)
    import app.services.ssot_engine as ssot_eng
    monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_enforce)
    monkeypatch.setattr(mod.summary_generator, "generate_summary", fake_gen)

    req = StudySummaryCreateRequest(
        exam_id=uuid.uuid4(),
        topic_title="Matemática",
        summary_type=SummaryTypeEnum.TOPICOS,
    )
    with pytest.raises(HTTPException) as exc_info:
        await mod.generate_and_save_summary(req, user, None)

    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["code"] == "SYLLABUS_PENDING_VALIDATION"
    assert called["gen"] == 0
