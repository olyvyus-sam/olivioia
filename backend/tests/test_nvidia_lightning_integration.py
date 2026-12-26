"""
Testes simulados (offline) da integração experimental NVIDIA Nemotron 3.5 Lightning 30B-A3B.

Valida:
1. Desativado por padrão e restrito exclusivamente a ENVIRONMENT=staging + resumos/flashcards.
2. Preservação do Gemini como padrão e da configuração atual do Qwen (qwen2.5:7b-instruct-q4_K_M).
3. Streaming via AsyncOpenAI coletando apenas delta.content, validando finish_reason == 'stop'
   e isolando completamente reasoning_content / blocos <think>.
4. Redação defensiva de chaves nvapi-... nos logs e mensagens de erro.
5. Resposta vazia, truncada (finish_reason='length'), timeout, HTTP 429 e falha de autenticação (401/ausente)
   retornando HTTP 503 recuperável/sanitizado sem persistir material incompleto em resumos e flashcards.
6. Bloqueio por prontidão (programa pendente -> HTTP 422) sem invocar o provedor Lightning.
7. Fluxo completo simulado de resumo e 5 flashcards em Ciências Sociais (Tradição do conflito)
   mantendo vínculo de concurso, disciplina, tópico e ssot_snapshot_id.
"""
from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from types import SimpleNamespace
import uuid
import pytest
from fastapi import HTTPException


class _FakeStream:
    def __init__(self, chunks, error=None):
        self._chunks = list(chunks)
        self._error = error

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    def __aiter__(self):
        return self._gen()

    async def _gen(self):
        for ch in self._chunks:
            yield ch
        if self._error is not None:
            raise self._error


class _FakeClient:
    def __init__(self, *, chunks=None, create_error=None, stream_error=None, recorder=None):
        self._chunks = chunks or []
        self._create_error = create_error
        self._stream_error = stream_error
        self._recorder = recorder
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def _create(self, **kwargs):
        if self._recorder is not None:
            self._recorder.append(kwargs)
        if self._create_error is not None:
            raise self._create_error
        return _FakeStream(self._chunks, error=self._stream_error)


def _chunk(content=None, finish_reason=None, reasoning_content=None, usage=None):
    delta = SimpleNamespace(content=content, reasoning_content=reasoning_content)
    choice = SimpleNamespace(delta=delta, finish_reason=finish_reason)
    return SimpleNamespace(choices=[choice], usage=usage)


def test_defaults_preserve_gemini_and_qwen_and_disable_lightning_by_default():
    from app.core.config import Settings

    fresh = Settings(_env_file=None)
    assert fresh.NVIDIA_LIGHTNING_STAGING_ENABLED is False
    assert fresh.NVIDIA_LIGHTNING_MODEL == "nvidia/nemotron-3.5-lightning-30b-a3b"
    assert fresh.NVIDIA_LIGHTNING_BASE_URL == "https://integrate.api.nvidia.com/v1"
    assert fresh.CONCURSO_OLLAMA_CHAT_MODEL == "qwen2.5:7b-instruct-q4_K_M"


def test_log_redaction_masks_nvidia_keys():
    from app.core.log_redact import redact_text

    leaked = "Authorization: Bearer nvapi-SecretTestKey1234567890 NVIDIA_API_KEY=nvapi-AnotherKey987654"
    sanitized = redact_text(leaked)
    assert "nvapi-SecretTestKey1234567890" not in sanitized
    assert "nvapi-AnotherKey987654" not in sanitized
    assert "[REDACTED" in sanitized


def test_staging_only_and_scope_guards(monkeypatch):
    from app.services.nvidia_lightning_client import (
        NvidiaLightningDisabledError,
        assert_nvidia_lightning_allowed,
        is_nvidia_lightning_staging_enabled,
    )

    # Produção com flag ligada -> bloqueado
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")
    assert is_nvidia_lightning_staging_enabled() is False
    with pytest.raises(NvidiaLightningDisabledError):
        assert_nvidia_lightning_allowed(task_type="summary")

    # Staging com flag desligada (padrão) -> bloqueado
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "false")
    assert is_nvidia_lightning_staging_enabled() is False
    with pytest.raises(NvidiaLightningDisabledError):
        assert_nvidia_lightning_allowed(task_type="summary")

    # Staging com flag ligada, mas fora do escopo de resumos/flashcards -> bloqueado
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")
    assert is_nvidia_lightning_staging_enabled() is True
    assert_nvidia_lightning_allowed(task_type="summary")
    assert_nvidia_lightning_allowed(task_type="flashcards")
    with pytest.raises(NvidiaLightningDisabledError):
        assert_nvidia_lightning_allowed(task_type="general")
    with pytest.raises(NvidiaLightningDisabledError):
        assert_nvidia_lightning_allowed(task_type="summary", contains_pii=True)


@pytest.mark.asyncio
async def test_generate_with_lightning_streams_content_only_and_strips_reasoning(monkeypatch):
    from app.services.nvidia_lightning_client import generate_with_lightning

    monkeypatch.setenv("NVIDIA_API_KEY", "nvapi-FakeUnitTestKey1234567890")
    client_init_calls = []
    create_calls = []

    chunks = [
        _chunk(content=None, reasoning_content="raciocinio interno secreto 1"),
        _chunk(content="<think>cadeia interna</think>## Tradição do conflito\n", reasoning_content="raciocinio interno 2"),
        _chunk(content="- Karl Marx e Max Weber analisam poder e dominação.", finish_reason="stop"),
    ]

    def factory(**kwargs):
        client_init_calls.append(kwargs)
        return _FakeClient(chunks=chunks, recorder=create_calls)

    content, meta = await generate_with_lightning(
        messages=[{"role": "user", "content": "Resuma Tradição do conflito"}],
        temperature=0.6,
        top_p=0.95,
        max_tokens=2048,
        enable_thinking=True,
        reasoning_budget=1024,
        timeout=30.0,
        client_factory=factory,
    )

    assert client_init_calls[0]["base_url"] == "https://integrate.api.nvidia.com/v1"
    assert client_init_calls[0]["timeout"] == 30.0
    assert client_init_calls[0]["max_retries"] == 0
    assert create_calls[0]["model"] == "nvidia/nemotron-3.5-lightning-30b-a3b"
    assert create_calls[0]["stream"] is True
    assert create_calls[0]["extra_body"] == {
        "chat_template_kwargs": {"enable_thinking": True},
        "reasoning_budget": 1024,
    }
    assert "raciocinio interno" not in content
    assert "cadeia interna" not in content
    assert "<think>" not in content
    assert "Tradição do conflito" in content
    assert meta["finish_reason"] == "stop"
    assert "reasoning" not in json.dumps(meta).lower() or "reasoning_budget" in json.dumps(meta).lower()
    assert "nvapi-" not in json.dumps(meta)


@pytest.mark.asyncio
async def test_generate_with_lightning_error_modes(monkeypatch):
    from app.services.nvidia_lightning_client import (
        NvidiaLightningAuthError,
        NvidiaLightningIncompleteResponseError,
        NvidiaLightningRateLimitError,
        NvidiaLightningTimeoutError,
        generate_with_lightning,
    )

    # 1. Chave ausente
    monkeypatch.delenv("NVIDIA_API_KEY", raising=False)
    with pytest.raises(NvidiaLightningAuthError) as exc_missing:
        await generate_with_lightning([{"role": "user", "content": "oi"}], client_factory=lambda **kw: _FakeClient())
    assert exc_missing.value.code == "NVIDIA_LIGHTNING_AUTH_ERROR"
    assert exc_missing.value.retryable is False

    monkeypatch.setenv("NVIDIA_API_KEY", "nvapi-FakeUnitTestKey1234567890")

    # 2. Resposta vazia com finish_reason='stop'
    with pytest.raises(NvidiaLightningIncompleteResponseError):
        await generate_with_lightning(
            [{"role": "user", "content": "oi"}],
            client_factory=lambda **kw: _FakeClient(chunks=[_chunk(content="   ", finish_reason="stop")]),
        )

    # 3. Resposta truncada (finish_reason='length')
    with pytest.raises(NvidiaLightningIncompleteResponseError):
        await generate_with_lightning(
            [{"role": "user", "content": "oi"}],
            client_factory=lambda **kw: _FakeClient(chunks=[_chunk(content="parcial", finish_reason="length")]),
        )

    # 4. Timeout
    with pytest.raises(NvidiaLightningTimeoutError) as exc_to:
        await generate_with_lightning(
            [{"role": "user", "content": "oi"}],
            client_factory=lambda **kw: _FakeClient(create_error=asyncio.TimeoutError()),
        )
    assert exc_to.value.code == "NVIDIA_LIGHTNING_TIMEOUT"
    assert exc_to.value.retryable is True

    # 5. Rate limit 429
    class _Fake429(Exception):
        status_code = 429

    with pytest.raises(NvidiaLightningRateLimitError) as exc_429:
        await generate_with_lightning(
            [{"role": "user", "content": "oi"}],
            client_factory=lambda **kw: _FakeClient(create_error=_Fake429("rate limited")),
        )
    assert exc_429.value.code == "NVIDIA_LIGHTNING_RATE_LIMITED"
    assert exc_429.value.retryable is True

    # 6. Auth 401 sem vazar chave
    class _Fake401(Exception):
        status_code = 401

    with pytest.raises(NvidiaLightningAuthError) as exc_401:
        await generate_with_lightning(
            [{"role": "user", "content": "oi"}],
            client_factory=lambda **kw: _FakeClient(create_error=_Fake401("invalid nvapi-FakeUnitTestKey1234567890")),
        )
    assert exc_401.value.code == "NVIDIA_LIGHTNING_AUTH_ERROR"
    assert "nvapi-" not in str(exc_401.value)


@pytest.mark.asyncio
async def test_default_provider_routing_does_not_call_lightning(monkeypatch):
    from app.services.ollama_client import OllamaClientService
    import app.services.nvidia_lightning_client as nv_mod

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "fake-gemini-key")

    lightning_calls = []

    async def fail_if_called(**kwargs):
        lightning_calls.append(kwargs)
        raise AssertionError("Lightning não deve ser chamado no fluxo padrão")

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fail_if_called)

    svc = OllamaClientService()

    async def fake_runtime():
        return {"redis_cache_enabled": False, "zero_external_cost_mode": False, "litellm_enabled": False}

    async def fake_telemetry(**kwargs):
        return None

    async def fake_gemini(api_key, user_prompt, system_prompt, temperature, format_json, max_tokens):
        return "Resposta Gemini Padrão", "gemini-flash-lite-latest", 10, 20

    import app.services.ollama_client as oc_mod
    monkeypatch.setattr(oc_mod, "get_runtime_ai_settings", fake_runtime)
    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)
    monkeypatch.setattr(svc, "_try_gemini_api", fake_gemini)

    out = await svc.generate_chat_response(
        user_prompt="Teste",
        system_prompt="Sistema",
        task_type="summary",
    )
    assert out == "Resposta Gemini Padrão"
    assert lightning_calls == []


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "error_cls,expected_code",
    [
        ("incomplete", "NVIDIA_LIGHTNING_INCOMPLETE_RESPONSE"),
        ("timeout", "NVIDIA_LIGHTNING_TIMEOUT"),
        ("rate_limit", "NVIDIA_LIGHTNING_RATE_LIMITED"),
        ("auth", "NVIDIA_LIGHTNING_AUTH_ERROR"),
    ],
)
async def test_summary_endpoint_lightning_errors_never_persist(monkeypatch, error_cls, expected_code):
    from app.api.v1.endpoints import summaries as mod
    from app.models.summary import SummaryTypeEnum
    from app.schemas.summary import StudySummaryCreateRequest
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ollama_client as oc_mod
    from app.services import ssot_engine as ssot_eng

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    exam_id, disc_id, topic_id, snap_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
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
                        "topics": [
                            {
                                "id": str(topic_id),
                                "title": "Tradição do conflito",
                                "validation_status": "VALIDATED",
                                "evidence_document_id": str(uuid.uuid4()),
                                "evidence_document_title": "Edital 151/2026-PROGESP",
                                "evidence_page": 12,
                                "evidence_excerpt": "A tradição do conflito na sociologia analisa a sociedade a partir das relações de poder, da desigualdade estrutural e das disputas por recursos escassos entre grupos com interesses divergentes. Segundo Randall Collins, essa perspectiva tem raízes em Karl Marx e Max Weber, que destacam dominação, estratificação social e mudança histórica como resultados de conflitos permanentes.",
                            }
                        ],
                    }
                ]
            },
        }

    err_map = {
        "incomplete": nv_mod.NvidiaLightningIncompleteResponseError(),
        "timeout": nv_mod.NvidiaLightningTimeoutError(),
        "rate_limit": nv_mod.NvidiaLightningRateLimitError(),
        "auth": nv_mod.NvidiaLightningAuthError(),
    }

    async def fake_lightning(**kwargs):
        raise err_map[error_cls]

    async def fake_telemetry(**kwargs):
        return None

    async def fake_qdrant_search(**kwargs):
        return []

    class FakeDB:
        def __init__(self):
            self.added = []
            self.committed = 0

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

    monkeypatch.setattr(mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_enforce)
    monkeypatch.setattr(nv_mod, "generate_with_lightning", fake_lightning)
    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)
    monkeypatch.setattr(mod.summary_generator, "_clean_chunk_text", staticmethod(lambda x: x))
    import app.services.summary_generator as sg_mod
    monkeypatch.setattr(sg_mod.qdrant_service, "search_similar_chunks", fake_qdrant_search)
    monkeypatch.setattr(sg_mod.ollama_service, "get_embedding", lambda *a, **k: asyncio.sleep(0, result=[0.1] * 8))

    db = FakeDB()
    req = StudySummaryCreateRequest(
        topic_title="Tradição do conflito",
        summary_type=SummaryTypeEnum.OBJETIVO,
        exam_id=exam_id,
        discipline_id=disc_id,
        ai_provider="nvidia_lightning",
    )

    with pytest.raises(HTTPException) as exc_info:
        await mod.generate_and_save_summary(req, user, db)

    assert exc_info.value.status_code == 503
    assert exc_info.value.detail["code"] == expected_code
    assert db.added == []
    assert db.committed == 0


@pytest.mark.asyncio
async def test_pending_syllabus_blocks_lightning_before_provider_call_for_summary_and_flashcards(monkeypatch):
    from app.api.v1.endpoints import flashcards as fc_mod
    from app.api.v1.endpoints import summaries as sum_mod
    from app.models.summary import SummaryTypeEnum
    from app.schemas.adaptive import FlashcardGenerateFromRAG
    from app.schemas.summary import StudySummaryCreateRequest
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ssot_engine as ssot_eng

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    lightning_calls = []

    async def fail_if_called(**kwargs):
        lightning_calls.append(kwargs)
        raise AssertionError("Provedor Lightning não pode ser chamado com programa pendente!")

    async def fake_access(db, u):
        return None

    async def fake_pending_readiness(db, eid, module, **kwargs):
        raise HTTPException(
            status_code=422,
            detail={"code": "SYLLABUS_PENDING_VALIDATION", "message": "Programa oficial ainda pendente."},
        )

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fail_if_called)
    monkeypatch.setattr(sum_mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(fc_mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_pending_readiness)
    monkeypatch.setattr(fc_mod, "enforce_module_readiness", fake_pending_readiness)

    user = SimpleNamespace(id=uuid.uuid4())
    exam_id = uuid.uuid4()
    topic_id = uuid.uuid4()

    with pytest.raises(HTTPException) as sum_exc:
        await sum_mod.generate_and_save_summary(
            StudySummaryCreateRequest(
                topic_title="Tradição do conflito",
                summary_type=SummaryTypeEnum.OBJETIVO,
                exam_id=exam_id,
                ai_provider="nvidia_lightning",
            ),
            user,
            object(),
        )
    assert sum_exc.value.status_code == 422
    assert sum_exc.value.detail["code"] == "SYLLABUS_PENDING_VALIDATION"

    with pytest.raises(HTTPException) as fc_exc:
        await fc_mod.generate_flashcards_from_rag(
            FlashcardGenerateFromRAG(
                theme="Tradição do conflito",
                exam_id=exam_id,
                topic_id=topic_id,
                count=5,
                ai_provider="nvidia_lightning",
            ),
            db=object(),
            current_user=user,
        )
    assert fc_exc.value.status_code == 422
    assert fc_exc.value.detail["code"] == "SYLLABUS_PENDING_VALIDATION"
    assert lightning_calls == []


@pytest.mark.asyncio
async def test_flashcards_lightning_errors_and_empty_response_never_persist(monkeypatch):
    from app.api.v1.endpoints import flashcards as fc_mod
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ollama_client as oc_mod

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    exam_id, disc_id, topic_id, snap_id, doc_id, notice_id = (
        uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    )
    official_topic = {
        "id": str(topic_id),
        "title": "Tradição do conflito",
        "validation_status": "VALIDATED",
        "evidence_document_id": str(doc_id),
        "evidence_document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
        "evidence_page": 1,
        "evidence_excerpt": "1. Tradição do conflito",
    }

    class FakeResult:
        def __init__(self, items):
            self._items = items

        def scalars(self):
            return SimpleNamespace(all=lambda: self._items)

        def all(self):
            return self._items

    class FakeDB:
        def __init__(self):
            self.added = []
            self.committed = 0
            self.calls = 0

        async def execute(self, stmt):
            self.calls += 1
            if self.calls == 1:
                return FakeResult([])
            chunk = SimpleNamespace(
                text_content="A tradição do conflito na sociologia analisa a sociedade a partir das relações de poder, da desigualdade estrutural e das disputas por recursos escassos entre grupos com interesses divergentes. Segundo Randall Collins, essa perspectiva tem raízes em Karl Marx e Max Weber, que destacam dominação, estratificação social e mudança histórica como resultados de conflitos permanentes.",
                page_number=1,
            )
            return FakeResult([(chunk, "Programa Oficial — UFRN 151/2026 — Ciências Sociais", exam_id, disc_id, doc_id, notice_id, "verified")])

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

    async def fake_telemetry(**kwargs):
        return None

    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)

    # Caso 1: Timeout do Lightning -> 503 sem fallback extrativo e sem persistência
    async def fake_timeout(**kwargs):
        raise nv_mod.NvidiaLightningTimeoutError()

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fake_timeout)
    db1 = FakeDB()
    with pytest.raises(HTTPException) as exc1:
        await fc_mod._generate_batch_cards_from_chunks(
            db=db1,
            user_id=uuid.uuid4(),
            count=5,
            theme="Tradição do conflito",
            exam_id=exam_id,
            discipline_id=disc_id,
            topic_id=topic_id,
            snapshot_id=snap_id,
            evidence_document_id=doc_id,
            official_topic=official_topic,
            ai_provider="nvidia_lightning",
        )
    assert exc1.value.status_code == 503
    assert exc1.value.detail["code"] == "NVIDIA_LIGHTNING_TIMEOUT"
    assert db1.added == []
    assert db1.committed == 0

    # Caso 2: JSON válido mas lista vazia -> 503 sem persistência
    async def fake_empty_cards(**kwargs):
        return '{"flashcards": []}', {"model": "nvidia/nemotron-3.5-lightning-30b-a3b", "latency_ms": 12}

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fake_empty_cards)
    db2 = FakeDB()
    with pytest.raises(HTTPException) as exc2:
        await fc_mod._generate_batch_cards_from_chunks(
            db=db2,
            user_id=uuid.uuid4(),
            count=5,
            theme="Tradição do conflito",
            exam_id=exam_id,
            discipline_id=disc_id,
            topic_id=topic_id,
            snapshot_id=snap_id,
            evidence_document_id=doc_id,
            official_topic=official_topic,
            ai_provider="nvidia_lightning",
        )
    assert exc2.value.status_code == 503
    assert exc2.value.detail["code"] == "NVIDIA_LIGHTNING_INCOMPLETE_RESPONSE"
    assert db2.added == []
    assert db2.committed == 0


# ==============================================================================
# BARREIRA DE PRIVACIDADE E PROVENIÊNCIA — TESTES PELOS DOIS ENDPOINTS REAIS
# ==============================================================================

def test_privacy_gate_isolated_client_checks(monkeypatch):
    from app.services.nvidia_lightning_client import (
        NvidiaLightningPrivacyError,
        evaluate_lightning_privacy_gate,
    )

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    ok_prov = [{"origin": "official_public", "verified": True, "is_private": False, "document_id": "doc-1"}]
    ok_msgs = [{"role": "user", "content": "Tradição do conflito — contato institucional dcs@cchla.ufrn.br"}]
    evaluate_lightning_privacy_gate(task_type="summary", messages=ok_msgs, source_provenances=ok_prov)

    # Sem proveniência -> fail-closed
    with pytest.raises(NvidiaLightningPrivacyError):
        evaluate_lightning_privacy_gate(task_type="summary", messages=ok_msgs, source_provenances=[])

    # Material privado sem PII
    with pytest.raises(NvidiaLightningPrivacyError):
        evaluate_lightning_privacy_gate(
            task_type="summary",
            messages=ok_msgs,
            source_provenances=[{"origin": "private", "verified": False, "is_private": True, "document_id": "priv-1"}],
        )

    # Contexto misto (público + desconhecido)
    with pytest.raises(NvidiaLightningPrivacyError):
        evaluate_lightning_privacy_gate(
            task_type="flashcards",
            messages=ok_msgs,
            source_provenances=ok_prov + [{"origin": "unknown", "verified": False, "is_private": False, "document_id": ""}],
        )

    # PII no texto final (CPF / e-mail pessoal / celular)
    for pii_msg in (
        "Resumo do aluno CPF 123.456.789-00",
        "Enviar para joao.silva@gmail.com",
        "Contato (84) 99999-1234",
    ):
        with pytest.raises(NvidiaLightningPrivacyError):
            evaluate_lightning_privacy_gate(
                task_type="summary",
                messages=[{"role": "user", "content": pii_msg}],
                source_provenances=ok_prov,
            )


@pytest.mark.asyncio
@pytest.mark.parametrize("scenario", ["private_no_pii", "text_with_pii", "mixed_context", "unknown_origin"])
async def test_summary_endpoint_privacy_barrier_blocks_disallowed_contexts(monkeypatch, scenario):
    from app.api.v1.endpoints import summaries as mod
    from app.models.summary import SummaryTypeEnum
    from app.schemas.summary import StudySummaryCreateRequest
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ollama_client as oc_mod
    from app.services import ssot_engine as ssot_eng
    from app.services import summary_generator as sg_mod

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    exam_id, disc_id, topic_id, snap_id, doc_id = (
        uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    )
    user = SimpleNamespace(id=uuid.uuid4())
    lightning_calls = []

    async def fail_if_called(**kwargs):
        lightning_calls.append(kwargs)
        raise AssertionError("NVIDIA Lightning NÃO pode ser chamado em contexto bloqueado pela barreira!")

    async def fake_access(db, u):
        return None

    async def fake_telemetry(**kwargs):
        return None

    class FakeResult:
        def __init__(self, items):
            self._items = items

        def all(self):
            return self._items

    class FakeDB:
        def __init__(self, rows=None):
            self.rows = rows or []
            self.added = []
            self.committed = 0

        async def execute(self, stmt):
            return FakeResult(self.rows)

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fail_if_called)
    monkeypatch.setattr(mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)
    monkeypatch.setattr(sg_mod.ollama_service, "get_embedding", lambda *a, **k: asyncio.sleep(0, result=[0.1] * 8))

    if scenario in ("private_no_pii", "mixed_context"):
        priv_chunk = SimpleNamespace(text_content="Anotações particulares sobre sociologia do conflito.", page_number=4)
        if scenario == "private_no_pii":
            db = FakeDB(rows=[(priv_chunk, "Minha Apostila Privada", uuid.uuid4(), None, None, None)])

            async def fake_qdrant(**kwargs):
                return []
        else:
            # Contexto misto: 1 trecho oficial público verificado + 1 trecho privado da conta
            pub_chunk = SimpleNamespace(text_content="1. Tradição do conflito — Programa Oficial UFRN 151/2026.", page_number=1)
            db = FakeDB(rows=[
                (pub_chunk, "Programa Oficial — UFRN 151/2026 — Ciências Sociais", doc_id, exam_id, uuid.uuid4(), "verified"),
                (priv_chunk, "Caderno Particular do Aluno", uuid.uuid4(), None, None, None),
            ])

            async def fake_qdrant(**kwargs):
                return [
                    {
                        "payload": {
                            "document_id": str(doc_id),
                            "document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
                            "page_number": 1,
                            "text_content": "1. Tradição do conflito — Programa Oficial UFRN 151/2026.",
                            "official_notice_id": str(uuid.uuid4()),
                            "official_verification_status": "verified",
                        }
                    },
                    {
                        "payload": {
                            "document_id": str(uuid.uuid4()),
                            "document_title": "Caderno Particular do Aluno",
                            "page_number": 7,
                            "text_content": "Resumo pessoal sobre tradição do conflito em Marx e Weber.",
                            "user_id": str(user.id),
                            "is_private": True,
                        }
                    },
                ]

        monkeypatch.setattr(sg_mod.qdrant_service, "search_similar_chunks", fake_qdrant)
        req = StudySummaryCreateRequest(
            topic_title="Tradição do conflito",
            summary_type=SummaryTypeEnum.OBJETIVO,
            exam_id=None,
            ai_provider="nvidia_lightning",
        )
    else:
        excerpt = (
            "1. Tradição do conflito — contato do candidato: maria.teste@gmail.com CPF 123.456.789-00"
            if scenario == "text_with_pii"
            else "1. Tradição do conflito"
        )
        ev_doc_id = "" if scenario == "unknown_origin" else str(doc_id)

        async def fake_enforce(db_arg, eid, module, **kwargs):
            return {
                "snapshot_id": str(snap_id),
                "official_facts": {
                    "validated_disciplines": [
                        {
                            "id": str(disc_id),
                            "name": "Ciências Sociais",
                            "topics": [
                                {
                                    "id": str(topic_id),
                                    "title": "Tradição do conflito",
                                    "validation_status": "VALIDATED",
                                    "evidence_document_id": ev_doc_id,
                                    "evidence_document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
                                    "evidence_page": 1,
                                    "evidence_excerpt": excerpt,
                                }
                            ],
                        }
                    ]
                },
            }

        monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_enforce)

        if scenario == "mixed_context":
            async def fake_qdrant_mixed(**kwargs):
                return [
                    {
                        "payload": {
                            "document_id": str(uuid.uuid4()),
                            "document_title": "Caderno Particular do Aluno",
                            "page_number": 7,
                            "text_content": "Resumo pessoal sobre tradição do conflito em Marx e Weber.",
                            "user_id": str(user.id),
                            "is_private": True,
                        }
                    }
                ]

            monkeypatch.setattr(sg_mod.qdrant_service, "search_similar_chunks", fake_qdrant_mixed)
        else:
            async def fake_qdrant_empty(**kwargs):
                return []

            monkeypatch.setattr(sg_mod.qdrant_service, "search_similar_chunks", fake_qdrant_empty)

        db = FakeDB()
        req = StudySummaryCreateRequest(
            topic_title="Tradição do conflito",
            summary_type=SummaryTypeEnum.OBJETIVO,
            exam_id=exam_id,
            discipline_id=disc_id,
            ai_provider="nvidia_lightning",
        )

    with pytest.raises(HTTPException) as exc_info:
        await mod.generate_and_save_summary(req, user, db)

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "NVIDIA_LIGHTNING_PRIVACY_BLOCKED"
    assert lightning_calls == []
    assert db.added == []
    assert db.committed == 0


@pytest.mark.asyncio
async def test_summary_endpoint_allows_verified_official_public_context(monkeypatch):
    from app.api.v1.endpoints import summaries as mod
    from app.models.summary import SummaryTypeEnum
    from app.schemas.summary import StudySummaryCreateRequest
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ollama_client as oc_mod
    from app.services import ssot_engine as ssot_eng
    from app.services import summary_generator as sg_mod

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    exam_id, disc_id, topic_id, snap_id, doc_id = (
        uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    )
    user = SimpleNamespace(id=uuid.uuid4())
    lightning_calls = []

    async def fake_lightning(**kwargs):
        lightning_calls.append(kwargs)
        return (
            "## Tradição do Conflito\n\n"
            "- Analisa a sociedade a partir das relações de poder, desigualdade estrutural e dominação (Programa Oficial — UFRN 151/2026).\n"
            "- Referência central: Randall Collins, Karl Marx e Max Weber.",
            {"model": "nvidia/nemotron-3.5-lightning-30b-a3b", "latency_ms": 42, "finish_reason": "stop"},
        )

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
                        "topics": [
                            {
                                "id": str(topic_id),
                                "title": "Tradição do conflito",
                                "validation_status": "VALIDATED",
                                "evidence_document_id": str(doc_id),
                                "evidence_document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
                                "evidence_page": 1,
                                "evidence_excerpt": "A tradição do conflito na sociologia analisa a sociedade a partir das relações de poder, da desigualdade estrutural e das disputas por recursos escassos entre grupos com interesses divergentes. Segundo Randall Collins, essa perspectiva tem raízes em Karl Marx e Max Weber, que destacam dominação, estratificação social e mudança histórica como resultados de conflitos permanentes. Contato institucional: dcs@cchla.ufrn.br.",
                            }
                        ],
                    }
                ]
            },
        }

    class FakeExecResult:
        def scalar_one_or_none(self):
            return None

    class FakeDB:
        def __init__(self):
            self.added = []
            self.committed = 0

        async def execute(self, stmt):
            return FakeExecResult()

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

        async def refresh(self, obj):
            if getattr(obj, "id", None) is None:
                obj.id = uuid.uuid4()
            now = datetime.now(timezone.utc)
            obj.created_at = now
            obj.updated_at = now

    async def fake_telemetry(**kwargs):
        return None

    async def fake_qdrant(**kwargs):
        return []

    async def fake_enrolled(db, uid, eid):
        return {"snapshot_id": str(snap_id)}

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fake_lightning)
    monkeypatch.setattr(mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_enforce)
    monkeypatch.setattr(ssot_eng, "get_enrolled_snapshot", fake_enrolled)
    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)
    monkeypatch.setattr(sg_mod.qdrant_service, "search_similar_chunks", fake_qdrant)
    monkeypatch.setattr(sg_mod.ollama_service, "get_embedding", lambda *a, **k: asyncio.sleep(0, result=[0.1] * 8))

    db = FakeDB()
    req = StudySummaryCreateRequest(
        topic_title="Tradição do conflito",
        summary_type=SummaryTypeEnum.OBJETIVO,
        exam_id=exam_id,
        discipline_id=disc_id,
        ai_provider="nvidia_lightning",
    )
    res = await mod.generate_and_save_summary(req, user, db)
    assert len(lightning_calls) == 1
    assert len(db.added) == 1
    assert db.committed == 1
    assert res.exam_id == exam_id
    assert res.discipline_id == disc_id
    assert res.topic_id == topic_id
    assert res.ssot_snapshot_id == snap_id


@pytest.mark.asyncio
@pytest.mark.parametrize("scenario", ["private_no_pii", "text_with_pii", "mixed_context", "unknown_origin"])
async def test_flashcards_endpoint_privacy_barrier_blocks_disallowed_contexts(monkeypatch, scenario):
    from app.api.v1.endpoints import flashcards as fc_mod
    from app.schemas.adaptive import FlashcardGenerateFromRAG
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ollama_client as oc_mod

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    exam_id, disc_id, topic_id, snap_id, doc_id, notice_id = (
        uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    )
    user = SimpleNamespace(id=uuid.uuid4())
    lightning_calls = []

    async def fail_if_called(**kwargs):
        lightning_calls.append(kwargs)
        raise AssertionError("NVIDIA Lightning NÃO pode ser chamado em flashcards bloqueados pela barreira!")

    async def fake_access(db, u):
        return None

    async def fake_telemetry(**kwargs):
        return None

    class FakeResult:
        def __init__(self, items):
            self._items = items

        def scalars(self):
            return SimpleNamespace(all=lambda: self._items)

        def all(self):
            return self._items

    class FakeDB:
        def __init__(self, chunk_rows):
            self.chunk_rows = chunk_rows
            self.added = []
            self.committed = 0
            self.calls = 0

        async def execute(self, stmt):
            self.calls += 1
            if self.calls == 1:
                return FakeResult([])
            return FakeResult(self.chunk_rows)

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fail_if_called)
    monkeypatch.setattr(fc_mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)

    if scenario == "private_no_pii":
        priv_chunk = SimpleNamespace(
            text_content="Anotações particulares sobre a tradição do conflito na sociologia clássica e contemporânea.",
            page_number=2,
        )
        db = FakeDB([(priv_chunk, "Caderno Privado", None, None, uuid.uuid4(), None, None)])
        payload = FlashcardGenerateFromRAG(
            theme="Tradição do conflito",
            count=5,
            ai_provider="nvidia_lightning",
        )
    else:
        official_topic = {
            "id": str(topic_id),
            "title": "Tradição do conflito",
            "validation_status": "VALIDATED",
            "evidence_document_id": str(doc_id),
            "evidence_document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
            "evidence_page": 1,
            "evidence_excerpt": "1. Tradição do conflito",
        }

        async def fake_scope(db_arg, uid, eid, tid, did=None):
            return {"snapshot_id": str(snap_id)}, disc_id, doc_id, official_topic

        monkeypatch.setattr(fc_mod, "_resolve_official_flashcard_scope", fake_scope)

        if scenario == "text_with_pii":
            c1 = SimpleNamespace(
                text_content="Tradição do conflito — ficha do aluno João (CPF 123.456.789-00, joao@gmail.com) para estudo dirigido.",
                page_number=1,
            )
            rows = [(c1, "Programa Oficial — UFRN 151/2026 — Ciências Sociais", exam_id, disc_id, doc_id, notice_id, "verified")]
        elif scenario == "mixed_context":
            c_pub = SimpleNamespace(
                text_content="Programa Oficial UFRN 151/2026: 1. Tradição do conflito; 2. Tradição racional-utilitarista; Collins.",
                page_number=1,
            )
            c_priv = SimpleNamespace(
                text_content="Anotação privada da conta misturada ao contexto oficial de Ciências Sociais sobre conflito.",
                page_number=3,
            )
            rows = [
                (c_pub, "Programa Oficial — UFRN 151/2026 — Ciências Sociais", exam_id, disc_id, doc_id, notice_id, "verified"),
                (c_priv, "Apostila Privada", None, None, uuid.uuid4(), None, None),
            ]
        else:  # unknown_origin
            c_unk = SimpleNamespace(
                text_content="Trecho de origem não verificada sobre a tradição do conflito na teoria sociológica clássica.",
                page_number=1,
            )
            rows = [(c_unk, "Documento Sem Origem", exam_id, disc_id, doc_id, None, "pending")]

        db = FakeDB(rows)
        payload = FlashcardGenerateFromRAG(
            theme="Tradição do conflito",
            exam_id=exam_id,
            discipline_id=disc_id,
            topic_id=topic_id,
            count=5,
            ai_provider="nvidia_lightning",
        )

    with pytest.raises(HTTPException) as exc_info:
        await fc_mod.generate_flashcards_from_rag(payload, db=db, current_user=user)

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "NVIDIA_LIGHTNING_PRIVACY_BLOCKED"
    assert lightning_calls == []
    assert db.added == []
    assert db.committed == 0


@pytest.mark.asyncio
async def test_flashcards_endpoint_allows_verified_official_public_context(monkeypatch):
    from app.api.v1.endpoints import flashcards as fc_mod
    from app.schemas.adaptive import FlashcardGenerateFromRAG
    from app.services import evidence_validation as ev_mod
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ollama_client as oc_mod

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    exam_id, disc_id, topic_id, snap_id, doc_id, notice_id = (
        uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    )
    user = SimpleNamespace(id=uuid.uuid4())
    lightning_calls = []

    official_topic = {
        "id": str(topic_id),
        "title": "Tradição do conflito",
        "validation_status": "VALIDATED",
        "evidence_document_id": str(doc_id),
        "evidence_document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
        "evidence_page": 1,
        "evidence_excerpt": "1. Tradição do conflito",
    }

    cards_json = json.dumps({
        "flashcards": [
            {
                "front": f"Pergunta {i}: qual o foco da tradição do conflito sobre poder e desigualdade?",
                "back": f"Resposta {i}: analisa relações de poder, dominação, estratificação social e disputas por recursos escassos.",
                "source_reference": "Programa Oficial — UFRN 151/2026 — Ciências Sociais - Pág. 1",
            }
            for i in range(1, 6)
        ]
    })

    async def fake_lightning(**kwargs):
        lightning_calls.append(kwargs)
        return cards_json, {"model": "nvidia/nemotron-3.5-lightning-30b-a3b", "latency_ms": 55, "finish_reason": "stop"}

    async def fake_access(db, u):
        return None

    async def fake_scope(db, uid, eid, tid, did=None):
        return {"snapshot_id": str(snap_id)}, disc_id, doc_id, official_topic

    async def fake_review(topic, card):
        return SimpleNamespace(status=ev_mod.OfficialQuestionValidationStatus.VALIDATED)

    async def fake_telemetry(**kwargs):
        return None

    class FakeResult:
        def __init__(self, items):
            self._items = items

        def scalars(self):
            return SimpleNamespace(all=lambda: self._items)

        def all(self):
            return self._items

    class FakeDB:
        def __init__(self):
            self.added = []
            self.committed = 0
            self.calls = 0

        async def execute(self, stmt):
            self.calls += 1
            if self.calls == 1:
                return FakeResult([])
            c = SimpleNamespace(
                text_content="A tradição do conflito na sociologia analisa a sociedade a partir das relações de poder, da desigualdade estrutural e das disputas por recursos escassos entre grupos com interesses divergentes. Segundo Randall Collins, essa perspectiva tem raízes em Karl Marx e Max Weber, que destacam dominação, estratificação social e mudança histórica como resultados de conflitos permanentes. Contato institucional: dcs@cchla.ufrn.br.",
                page_number=1,
            )
            return FakeResult([(c, "Programa Oficial — UFRN 151/2026 — Ciências Sociais", exam_id, disc_id, doc_id, notice_id, "verified")])

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

        async def refresh(self, obj):
            if getattr(obj, "id", None) is None:
                obj.id = uuid.uuid4()
            obj.created_at = datetime.now(timezone.utc)

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fake_lightning)
    monkeypatch.setattr(fc_mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(fc_mod, "_resolve_official_flashcard_scope", fake_scope)
    monkeypatch.setattr(ev_mod, "review_generated_question_semantics_result", fake_review)
    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)

    db = FakeDB()
    res = await fc_mod.generate_flashcards_from_rag(
        FlashcardGenerateFromRAG(
            theme="Tradição do conflito",
            exam_id=exam_id,
            discipline_id=disc_id,
            topic_id=topic_id,
            count=5,
            ai_provider="nvidia_lightning",
        ),
        db=db,
        current_user=user,
    )
    assert len(lightning_calls) == 1
    assert len(res) == 5
    assert len(db.added) == 5
    assert db.committed == 1
    assert all(c.exam_id == exam_id and c.topic_id == topic_id and c.ssot_snapshot_id == snap_id for c in res)


# ==============================================================================
# SUFICIÊNCIA DE EVIDÊNCIA E VALIDAÇÃO DE GROUNDING / CITAÇÕES (PILOTO LIGHTNING)
# ==============================================================================

@pytest.mark.asyncio
async def test_title_and_bibliography_only_blocks_lightning_with_422_and_zero_calls(monkeypatch):
    from app.api.v1.endpoints import flashcards as fc_mod
    from app.api.v1.endpoints import summaries as sum_mod
    from app.models.summary import SummaryTypeEnum
    from app.schemas.adaptive import FlashcardGenerateFromRAG
    from app.schemas.summary import StudySummaryCreateRequest
    from app.services import nvidia_lightning_client as nv_mod
    from app.services import ollama_client as oc_mod
    from app.services import ssot_engine as ssot_eng
    from app.services import summary_generator as sg_mod

    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("NVIDIA_LIGHTNING_STAGING_ENABLED", "true")

    exam_id, disc_id, topic_id, snap_id, doc_id, notice_id = (
        uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    )
    user = SimpleNamespace(id=uuid.uuid4())
    lightning_calls = []

    async def fail_if_called(**kwargs):
        lightning_calls.append(kwargs)
        raise AssertionError("Lightning NÃO pode ser chamado quando a fonte só tem título/bibliografia!")

    async def fake_access(db, u):
        return None

    async def fake_telemetry(**kwargs):
        return None

    title_biblio_only = (
        "ANEXO II\nUNIVERSIDADE FEDERAL DO RIO GRANDE DO NORTE\n"
        "1. Tradição do conflito\n2. Tradição racional-utilitarista\n"
        "BIBLIOGRAFIA PARA A PROVA OBJETIVA\n"
        "COLLINS, Randall. Quatro tradições sociológicas. Rio de Janeiro, Editora Vozes."
    )

    async def fake_enforce(db, eid, module, **kwargs):
        return {
            "snapshot_id": str(snap_id),
            "official_facts": {
                "validated_disciplines": [
                    {
                        "id": str(disc_id),
                        "name": "Ciências Sociais",
                        "topics": [
                            {
                                "id": str(topic_id),
                                "title": "Tradição do conflito",
                                "validation_status": "VALIDATED",
                                "evidence_document_id": str(doc_id),
                                "evidence_document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
                                "evidence_page": 1,
                                "evidence_excerpt": title_biblio_only,
                            }
                        ],
                    }
                ]
            },
        }

    async def fake_scope(db, uid, eid, tid, did=None):
        return (
            {"snapshot_id": str(snap_id)},
            disc_id,
            doc_id,
            {
                "id": str(topic_id),
                "title": "Tradição do conflito",
                "validation_status": "VALIDATED",
                "evidence_document_id": str(doc_id),
                "evidence_document_title": "Programa Oficial — UFRN 151/2026 — Ciências Sociais",
                "evidence_page": 1,
                "evidence_excerpt": "1. Tradição do conflito",
            },
        )

    class FakeResult:
        def __init__(self, items):
            self._items = items

        def scalars(self):
            return SimpleNamespace(all=lambda: self._items)

        def all(self):
            return self._items

    class FakeDB:
        def __init__(self, rows=None):
            self.rows = rows or []
            self.added = []
            self.committed = 0
            self.calls = 0

        async def execute(self, stmt):
            self.calls += 1
            if self.calls == 1:
                return FakeResult([])
            return FakeResult(self.rows)

        def add(self, obj):
            self.added.append(obj)

        async def commit(self):
            self.committed += 1

    monkeypatch.setattr(nv_mod, "generate_with_lightning", fail_if_called)
    monkeypatch.setattr(sum_mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(fc_mod.access_control_service, "enforce_active_access", fake_access)
    monkeypatch.setattr(ssot_eng, "enforce_module_readiness", fake_enforce)
    monkeypatch.setattr(fc_mod, "_resolve_official_flashcard_scope", fake_scope)
    monkeypatch.setattr(oc_mod, "record_ai_telemetry", fake_telemetry)
    monkeypatch.setattr(sg_mod.qdrant_service, "search_similar_chunks", lambda **kw: asyncio.sleep(0, result=[]))

    db_sum = FakeDB()
    with pytest.raises(HTTPException) as sum_exc:
        await sum_mod.generate_and_save_summary(
            StudySummaryCreateRequest(
                topic_title="Tradição do conflito",
                summary_type=SummaryTypeEnum.TOPICOS,
                exam_id=exam_id,
                discipline_id=disc_id,
                ai_provider="nvidia_lightning",
            ),
            user,
            db_sum,
        )
    assert sum_exc.value.status_code == 422
    assert sum_exc.value.detail["code"] == "INSUFFICIENT_SOURCE_EVIDENCE"
    assert db_sum.added == [] and db_sum.committed == 0

    ch_bib = SimpleNamespace(text_content=title_biblio_only, page_number=1)
    db_fc = FakeDB(rows=[(ch_bib, "Programa Oficial — UFRN 151/2026 — Ciências Sociais", exam_id, disc_id, doc_id, notice_id, "verified")])
    with pytest.raises(HTTPException) as fc_exc:
        await fc_mod.generate_flashcards_from_rag(
            FlashcardGenerateFromRAG(
                theme="Tradição do conflito",
                exam_id=exam_id,
                discipline_id=disc_id,
                topic_id=topic_id,
                count=5,
                ai_provider="nvidia_lightning",
            ),
            db=db_fc,
            current_user=user,
        )
    assert fc_exc.value.status_code == 422
    assert fc_exc.value.detail["code"] == "INSUFFICIENT_SOURCE_EVIDENCE"
    assert db_fc.added == [] and db_fc.committed == 0
    assert lightning_calls == []


def test_grounding_validator_rejects_extrapolated_authors_and_invalid_page_citations():
    from app.services.nvidia_lightning_client import (
        NvidiaLightningGroundingError,
        validate_lightning_flashcards_grounding,
        validate_lightning_summary_grounding,
    )

    chunks = [
        {
            "title": "EDITAL_N_151_2026-PROGESP.pdf",
            "page": 10,
            "text": (
                "A avaliação do concurso público compreende prova escrita de caráter eliminatório e classificatório, "
                "prova didática de caráter eliminatório e classificatório, e prova de títulos de caráter classificatório. "
                "A nota mínima para aprovação na prova escrita é sete vírgula zero na escala de zero a dez."
            ),
        }
    ]

    # 1. Resumo extrapolando Georg Simmel / Código Civil ausentes -> bloqueado
    with pytest.raises(NvidiaLightningGroundingError) as exc_sum:
        validate_lightning_summary_grounding(
            "## Avaliação\nSegundo Georg Simmel e o Código Civil, a prova escrita exige nota sete.",
            chunks=chunks,
            sources_cited=[{"title": "EDITAL_N_151_2026-PROGESP.pdf", "page": 10}],
        )
    assert exc_sum.value.code == "LIGHTNING_GROUNDING_FAILED"

    # 2. Flashcard citando página 99 (não enviada) -> bloqueado
    with pytest.raises(NvidiaLightningGroundingError) as exc_pg:
        validate_lightning_flashcards_grounding(
            [
                {
                    "front": "Qual a nota mínima na prova escrita?",
                    "back": "Sete vírgula zero na escala de zero a dez.",
                    "source_reference": "EDITAL_N_151_2026-PROGESP.pdf - Pág. 99",
                }
            ],
            chunks=chunks,
        )
    assert exc_pg.value.reason == "citation_not_in_chunks"

    # 3. Flashcard fiel com página correta -> aprovado
    validate_lightning_flashcards_grounding(
        [
            {
                "front": "Qual o caráter da prova escrita e da prova didática segundo o edital?",
                "back": "Ambas possuem caráter eliminatório e classificatório, com nota mínima sete vírgula zero.",
                "source_reference": "EDITAL_N_151_2026-PROGESP.pdf - Pág. 10",
            }
        ],
        chunks=chunks,
    )
