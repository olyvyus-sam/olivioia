from __future__ import annotations

import json
from pathlib import Path

import httpx
import pytest

from app.services.math_lab.budget import BudgetExceeded, BudgetLedger
from app.services.math_lab.config import (
    CHAT_COMPLETIONS_URL, MODEL_ID, MODEL_URL, GroqMathLabConfig, MathLabPolicyError,
)
from app.services.math_lab.corpus import REFERENCES
from app.services.math_lab.oracle import calculate_compound_interest, compute_corpus_reference, verify_question_shape
from app.services.math_lab.provider import GroqMathProvider, ProviderFailure


def config(tmp_path: Path, **kwargs) -> GroqMathLabConfig:
    defaults = dict(enabled=True, ledger_path=tmp_path / "private" / "ledger.sqlite3")
    defaults.update(kwargs)
    return GroqMathLabConfig(**defaults)


def model_response(request: httpx.Request) -> httpx.Response:
    assert request.url == httpx.URL(MODEL_URL)
    assert request.headers.get("authorization") == "Bearer secret-test-only"
    return httpx.Response(200, json={"id": MODEL_ID, "owned_by": "openai"}, headers={"x-ratelimit-limit-requests": "50"})


def completion(content: dict | str | None = None, *, status: int = 200, finish: str = "stop") -> httpx.Response:
    if content is None:
        content = {
            "discipline": "Matemática Financeira", "subject": "Juros compostos", "data_used": ["10000", "0.02", "2"],
            "formula": "M=C*(1+i)^n", "substitution": "10000*(1+0.02)^2", "steps": ["M=C*(1+i)^n", "10000*(1+0.02)^2", "10404.00"],
            "result": "10404.00", "correct_option": "C", "pedagogical_explanation": "Cálculo demonstrado.",
            "distractor_explanations": {"A": "Confunde juros simples.", "B": "Trunca os centavos.", "D": "Erro de multiplicação.", "E": "Usa taxa incorreta."},
            "common_errors": ["Somar taxas sem capitalização"],
        }
    raw = content if isinstance(content, str) else json.dumps(content)
    return httpx.Response(status, json={"model": MODEL_ID, "choices": [{"finish_reason": finish, "message": {"content": raw}}],
                                         "usage": {"prompt_tokens": 10, "completion_tokens": 20}})


def provider(tmp_path: Path, handler, **cfg) -> GroqMathProvider:
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler), follow_redirects=False)
    return GroqMathProvider(api_key="secret-test-only", config=config(tmp_path, **cfg),
                            ledger=BudgetLedger(config(tmp_path, **cfg)), free_tier_confirmed=True, client=client)


def test_reference_math_and_initial_question_are_independent():
    first = REFERENCES[0]
    assert first.prompt.startswith("Um capital de R$ 10.000,00")
    assert first.correct_option == "C"
    assert calculate_compound_interest("10000", "0.02", 2).as_tuple().exponent == -2
    assert str(calculate_compound_interest("10000", "0.02", 2)) == "10404.00"
    assert len(REFERENCES) == 20
    assert len({question.question_id for question in REFERENCES}) == 20
    assert all(question.options[question.correct_option] for question in REFERENCES)
    assert all(compute_corpus_reference(question.question_id) == question.result for question in REFERENCES)
    assert all(len(set(question.options.values())) == 5 for question in REFERENCES)


def test_valid_numeric_payload_is_not_mistaken_for_full_pedagogical_approval():
    question = REFERENCES[0]
    payload = json.loads(completion().json()["choices"][0]["message"]["content"])
    passed, disposition = verify_question_shape(payload, question)
    assert passed is True
    assert disposition == "pending_independent_pedagogical_review"


def test_explicit_safe_math_typography_is_equivalent_but_keeps_operators():
    payload = json.loads(completion().json()["choices"][0]["message"]["content"])
    payload["formula"] = "M = C × (1 + i) ^ n"
    payload["substitution"] = "10000 × (1 + 0.02) ^ 2"
    accepted, disposition = verify_question_shape(payload, REFERENCES[0])
    assert accepted
    assert disposition == "pending_independent_pedagogical_review"


@pytest.mark.parametrize("mutator,expected", [
    (lambda p: p.update(formula="M=C*(1-i)^n"), "formula_mismatch"),
    (lambda p: p.update(substitution="10000*(1+2)^2"), "substitution_mismatch"),
    (lambda p: p.update(correct_option="B"), "answer_key_mismatch"),
    (lambda p: p.update(result="10400.00"), "result_mismatch"),
    (lambda p: p.update(distractor_explanations={"A": "only one"}), "distractor_coverage_mismatch"),
    (lambda p: p.update(pedagogical_explanation=" "), "missing_explanation"),
])
def test_deterministic_oracle_blocks_bad_math_or_incomplete_payload(mutator, expected):
    payload = json.loads(completion().json()["choices"][0]["message"]["content"])
    mutator(payload)
    assert verify_question_shape(payload, REFERENCES[0]) == (False, expected)


@pytest.mark.parametrize("field,value", [("discipline", "Contabilidade"), ("subject", "Outro cargo"), ("data_used", [])])
def test_scope_and_input_data_must_match_context(field, value):
    payload = json.loads(completion().json()["choices"][0]["message"]["content"])
    payload[field] = value
    accepted, reason = verify_question_shape(payload, REFERENCES[0])
    assert accepted is False
    assert reason in {"scope_mismatch", "missing_or_invalid_data"}


@pytest.mark.asyncio
async def test_model_availability_and_positive_payload_are_handled_without_logging_secret(tmp_path, caplog):
    def handler(request):
        return model_response(request) if request.method == "GET" else completion()
    instance = provider(tmp_path, handler)
    assert (await instance.check_model())["available"]
    result = await instance.generate(REFERENCES[0].prompt)
    assert result.content["correct_option"] == "C"
    assert result.model == MODEL_ID
    assert "secret-test-only" not in caplog.text
    await instance._client.aclose()


@pytest.mark.asyncio
async def test_neg01_missing_credential_fails_before_network(tmp_path):
    cfg = config(tmp_path)
    with pytest.raises(ProviderFailure, match="credential"):
        GroqMathProvider(api_key="", config=cfg, ledger=BudgetLedger(cfg), free_tier_confirmed=True)


def test_integration_requires_enabled_and_explicit_free_confirmation(tmp_path):
    disabled = config(tmp_path, enabled=False)
    with pytest.raises(MathLabPolicyError, match="disabled"):
        GroqMathProvider(api_key="dummy", config=disabled, ledger=BudgetLedger(disabled), free_tier_confirmed=True)
    enabled = config(tmp_path)
    with pytest.raises(MathLabPolicyError, match="confirmation"):
        GroqMathProvider(api_key="dummy", config=enabled, ledger=BudgetLedger(enabled), free_tier_confirmed=False)


@pytest.mark.asyncio
@pytest.mark.parametrize("status,code", [(401, "authentication"), (402, "payment_required"), (403, "permission"), (429, "rate_limited")])
async def test_http_errors_fail_closed_without_retry(tmp_path, status, code):
    calls = []
    def handler(request):
        calls.append(request)
        return httpx.Response(status, headers={"retry-after": "60"})
    instance = provider(tmp_path, handler)
    with pytest.raises(ProviderFailure) as error:
        await instance.check_model()
    assert error.value.code == code
    assert len(calls) == 1
    if status == 429:
        assert error.value.retry_after == 60
    if status == 402:
        with pytest.raises(ProviderFailure, match="disabled"):
            await instance.check_model()
        assert len(calls) == 1
    await instance._client.aclose()


@pytest.mark.asyncio
async def test_neg05_timeout_is_sanitized(tmp_path):
    async def handler(request):
        raise httpx.ReadTimeout("secret-test-only transport detail")
    instance = provider(tmp_path, handler)
    with pytest.raises(ProviderFailure) as error:
        await instance.check_model()
    assert error.value.code == "timeout"
    assert "secret-test-only" not in str(error.value)
    await instance._client.aclose()


@pytest.mark.asyncio
@pytest.mark.parametrize("raw,finish", [("{bad", "stop"), ("{}", "stop"), ("{}", "length")])
async def test_neg06_and_neg07_invalid_or_incomplete_provider_content(tmp_path, raw, finish):
    def handler(request):
        return completion(raw, finish=finish)
    instance = provider(tmp_path, handler)
    with pytest.raises(ProviderFailure) as error:
        await instance.generate(REFERENCES[0].prompt)
    assert error.value.code == "invalid_response"
    await instance._client.aclose()


def test_neg08_only_allowlisted_model_and_neg18_paid_policy(tmp_path, monkeypatch):
    monkeypatch.setenv("MOY_GROQ_MODEL", "some-paid-model")
    with pytest.raises(MathLabPolicyError):
        GroqMathLabConfig.from_env()
    monkeypatch.setenv("MOY_GROQ_MODEL", MODEL_ID)
    monkeypatch.setenv("MOY_GROQ_ALLOW_PAID", "true")
    with pytest.raises(MathLabPolicyError):
        GroqMathLabConfig.from_env()


def test_neg09_request_daily_budget_is_enforced(tmp_path):
    cfg = config(tmp_path, max_requests_per_day=1, max_requests_per_run=1)
    ledger = BudgetLedger(cfg)
    ledger.reserve(run_id="r", estimated_tokens=1, model=MODEL_ID)
    with pytest.raises(BudgetExceeded):
        ledger.reserve(run_id="r", estimated_tokens=1, model=MODEL_ID)


def test_neg10_secret_is_never_stored_in_usage_ledger(tmp_path):
    cfg = config(tmp_path)
    ledger = BudgetLedger(cfg)
    reservation = ledger.reserve(run_id="r", estimated_tokens=5, model=MODEL_ID)
    ledger.finish(reservation, status="success", actual_tokens=3)
    assert "secret-test-only" not in cfg.ledger_path.read_text(errors="ignore")
    assert cfg.ledger_path.stat().st_mode & 0o777 == 0o600


def test_neg17_lab_has_no_official_persistence_surface():
    import app.services.math_lab.experiment as experiment
    assert not hasattr(experiment, "persist_official_question")
    assert "database" not in experiment.__dict__


@pytest.mark.parametrize("mutation,reason", [
    (lambda p: p.update(formula="M=C*(1-i)^n"), "formula_mismatch"),
    (lambda p: p.update(formula="M=C*(1+i)/n"), "formula_mismatch"),
    (lambda p: p.update(formula="M=C*(1+i)n"), "formula_mismatch"),
    (lambda p: p.update(formula="M=C*(1+i)^3"), "formula_mismatch"),
    (lambda p: p.update(formula="M=C*1.02^2"), "formula_mismatch"),
    (lambda p: p.update(formula="M=-C*(1+i)^n"), "formula_mismatch"),
    (lambda p: p.update(formula="10404 < M"), "formula_mismatch"),
    (lambda p: p.update(substitution="10000*(1+0.02)^3"), "substitution_mismatch"),
    (lambda p: p.update(substitution="10000*(1+0.02)^(2 years)"), "substitution_mismatch"),
])
def test_math_adversarial_neg11_to_neg14_and_neg16_are_not_approved(mutation, reason):
    candidate = json.loads(completion().json()["choices"][0]["message"]["content"])
    mutation(candidate)
    assert verify_question_shape(candidate, REFERENCES[0]) == (False, reason)


def test_neg15_contradiction_in_free_text_is_never_auto_approved():
    candidate = json.loads(completion().json()["choices"][0]["message"]["content"])
    candidate["pedagogical_explanation"] += " Apesar disso, a alternativa B também está correta."
    passed, disposition = verify_question_shape(candidate, REFERENCES[0])
    assert passed
    assert disposition == "pending_independent_pedagogical_review"


def test_neg15_distractor_mismatch_can_never_be_publication_approved():
    candidate = json.loads(completion().json()["choices"][0]["message"]["content"])
    candidate["distractor_explanations"]["A"] = "Explicação referente à alternativa E, não à A."
    passed, disposition = verify_question_shape(candidate, REFERENCES[0])
    assert passed
    assert disposition == "pending_independent_pedagogical_review"


def test_experimental_outputs_are_not_autopublished_even_when_numeric_oracle_passes():
    payload = json.loads(completion().json()["choices"][0]["message"]["content"])
    passed, disposition = verify_question_shape(payload, REFERENCES[0])
    assert passed
    assert disposition == "pending_independent_pedagogical_review"
