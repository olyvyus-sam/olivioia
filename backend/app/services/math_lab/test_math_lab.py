from __future__ import annotations

import json
from pathlib import Path

import httpx
import pytest

from app.services.math_lab.budget import BudgetExceeded, BudgetLedger
from app.services.math_lab.config import (
    CHAT_COMPLETIONS_URL, MODEL_ID, MODELS_URL, GroqMathLabConfig, MathLabPolicyError,
)
from app.services.math_lab.corpus import REFERENCES
from app.services.math_lab.oracle import (
    calculate_compound_interest, compute_corpus_reference, evaluate_arithmetic_claim,
    evaluate_question, math_expression_matches, normalize_classification,
    verify_numeric_claim, verify_question_shape,
)
from app.services.math_lab.provider import GroqMathProvider, ProviderFailure, ProviderResult


def config(tmp_path: Path, **kwargs) -> GroqMathLabConfig:
    defaults = dict(enabled=True, ledger_path=tmp_path / "private" / "ledger.sqlite3")
    defaults.update(kwargs)
    return GroqMathLabConfig(**defaults)


def model_response(request: httpx.Request) -> httpx.Response:
    assert request.url == httpx.URL(MODELS_URL)
    assert request.headers.get("authorization") == "Bearer secret-test-only"
    return httpx.Response(200, json={"data": [{"id": MODEL_ID, "owned_by": "openai"}]}, headers={"x-ratelimit-limit-requests": "50"})


def completion(content: dict | str | None = None, *, status: int = 200, finish: str = "stop", headers: dict | None = None) -> httpx.Response:
    if content is None:
        content = {
            "discipline": "Matemática Financeira", "subject": "Juros compostos", "data_used": ["10000", "0.02", "2"],
            "formula": "M=C*(1+i)^n", "substitution": "10000*(1+0.02)^2", "steps": ["M=C*(1+i)^n", "10000*(1+0.02)^2", "10404.00"],
            "result": "10404.00", "correct_option": "C", "pedagogical_explanation": "Cálculo demonstrado.",
            "distractor_explanations": {"A": "Confunde juros simples.", "B": "Trunca os centavos.", "D": "Erro de multiplicação.", "E": "Usa taxa incorreta."},
            "common_errors": ["Somar taxas sem capitalização"],
        }
    raw = content if isinstance(content, str) else json.dumps(content)
    return httpx.Response(status, headers=headers, json={"model": MODEL_ID, "choices": [{"finish_reason": finish, "message": {"content": raw}}],
                                                         "usage": {"prompt_tokens": 10, "completion_tokens": 20}})


def wire_completion(content: dict | str | None = None, *, status: int = 200, finish: str = "stop",
                    headers: dict | None = None) -> httpx.Response:
    """Encode the provider's strict wire array; the app normalizes it to the oracle's keyed map."""
    response = completion(content, status=status, finish=finish, headers=headers)
    payload = response.json()
    raw = payload["choices"][0]["message"]["content"]
    if isinstance(raw, str):
        parsed = json.loads(raw)
        distractors = parsed.get("distractor_explanations")
        if isinstance(distractors, dict):
            parsed["distractor_explanations"] = [
                {"option": label, "explanation": explanation} for label, explanation in distractors.items()
            ]
        payload["choices"][0]["message"]["content"] = json.dumps(parsed)
    return httpx.Response(response.status_code, headers=response.headers, json=payload)


def wire_response_with_usage(usage: object = None, *, include_usage: bool = True) -> httpx.Response:
    payload = wire_completion().json()
    if include_usage:
        payload["usage"] = usage
    else:
        payload.pop("usage", None)
    return httpx.Response(200, json=payload)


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
    assert verify_numeric_claim("R$ 10.404,00", "10404.00")
    assert verify_numeric_claim("10.404,00", "10404.00")
    assert not verify_numeric_claim("10.404", "10404.00")
    assert "Confira individualmente cada expressão e resultado" in first.prompt
    assert "Diferencie juros acumulados de montante" in first.prompt
    assert "Não invente a origem de um distrator" in first.prompt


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
        return model_response(request) if request.method == "GET" else wire_completion()
    instance = provider(tmp_path, handler)
    assert (await instance.check_model())["available"]
    result = await instance.generate(REFERENCES[0].prompt, correct_option=REFERENCES[0].correct_option)
    assert result.content["correct_option"] == "C"
    assert result.model == MODEL_ID
    assert "secret-test-only" not in caplog.text
    await instance._client.aclose()


@pytest.mark.asyncio
async def test_gpt_oss_payload_is_compatible_and_keeps_strict_json_schema(tmp_path):
    captured = []
    def handler(request):
        captured.append(json.loads(request.content))
        return wire_completion()
    instance = provider(tmp_path, handler)
    await instance.generate(REFERENCES[0].prompt, correct_option=REFERENCES[0].correct_option)
    body = captured[0]
    assert "reasoning_format" not in body
    assert body["include_reasoning"] is False
    assert body["reasoning_effort"] == "low"
    assert "store" not in body  # Groq Chat Completions marks this parameter unsupported.
    assert body["temperature"] == 0
    assert body["max_completion_tokens"] > 0
    assert body["n"] == 1
    fmt = body["response_format"]
    schema = fmt["json_schema"]
    assert fmt["type"] == "json_schema" and schema["strict"] is True
    top = schema["schema"]
    assert top["additionalProperties"] is False
    assert set(top["required"]) == set(top["properties"])
    nested = top["properties"]["distractor_explanations"]
    assert nested["type"] == "array"
    assert nested["items"]["additionalProperties"] is False
    assert set(nested["items"]["required"]) == set(nested["items"]["properties"]) == {"option", "explanation"}
    assert body["messages"][0]["content"].find("exatamente") >= 0
    await instance._client.aclose()


@pytest.mark.asyncio
async def test_distractor_schema_is_strict_and_matches_this_items_non_key_labels(tmp_path):
    captured = []
    def handler(request):
        if request.method == "GET":
            return model_response(request)
        body = json.loads(request.content)
        captured.append(body)
        # MATH-04's independently registered answer is D; the wire output
        # must contain exactly A/B/C/E and is normalized only after checking.
        content = json.loads(completion().json()["choices"][0]["message"]["content"])
        content["correct_option"] = "D"
        content["distractor_explanations"] = {
            label: f"Explicação controlada para {label}." for label in "ABCE"
        }
        return wire_completion(content)
    instance = provider(tmp_path, handler)
    result = await instance.generate(REFERENCES[3].prompt, correct_option="D")
    assert set(result.content["distractor_explanations"]) == set("ABCE")
    schema = captured[0]["response_format"]["json_schema"]["schema"]
    distractors = schema["properties"]["distractor_explanations"]
    assert distractors == {
        "type": "array", "minItems": 4, "maxItems": 4, "items": {
            "type": "object", "additionalProperties": False,
            "required": ["option", "explanation"],
            "properties": {
                "option": {"type": "string", "enum": list("ABCDE")},
                "explanation": {"type": "string"},
            },
        },
    }
    assert "exatamente uma entrada para cada alternativa incorreta" in captured[0]["messages"][0]["content"]
    await instance._client.aclose()


def test_math03_three_place_decimal_and_valid_thousands_group_are_checked_by_distractor_oracle():
    from app.services.math_lab.oracle import verify_distractor_calculations
    reference = REFERENCES[2]
    content = {"distractor_explanations": {"B": "A alternativa B resulta de (2400 × 0,875 = 2100)."}}
    assert evaluate_arithmetic_claim("2400 × 0,875") == 2100
    assert verify_distractor_calculations(content, reference)["status"] == "VERIFIED_CLAIMS"
    content["distractor_explanations"]["B"] = "A alternativa B resulta de (2.400 × 0,875 = 2.100)."
    assert verify_distractor_calculations(content, reference)["status"] == "VERIFIED_CLAIMS"
    content["distractor_explanations"]["B"] = "A alternativa B resulta de (2400 × 0,875 = 2101)."
    result = verify_distractor_calculations(content, reference)
    assert result["status"] == "INCONSISTENT"
    assert any(issue["reason"] == "equation_is_false" for issue in result["issues"])


@pytest.mark.parametrize("expression", ["1,234", "1.234"])
def test_grouped_numeric_forms_remain_ambiguous_without_reference_context(expression):
    # A token may be either grouping or decimal notation; it must not be
    # silently normalized when the equation has no independent expected value.
    assert evaluate_arithmetic_claim(expression) is None


@pytest.mark.asyncio
async def test_json_validate_failed_distractor_is_per_item_rejection_then_next_item_runs_without_retry(tmp_path):
    from app.services.math_lab.experiment import run_experiment
    requests = []
    def handler(request):
        requests.append(request)
        if request.method == "GET":
            return model_response(request)
        if len([item for item in requests if item.method == "POST"]) == 1:
            return httpx.Response(400, json={"error": {
                "type": "invalid_request_error", "code": "json_validate_failed",
                "param": "response_format.json_schema.schema.properties.distractor_explanations",
                "message": "Required distractor_explanations entries were missing",
                "failed_generation": "must not be retained",
            }})
        return httpx.Response(500, json={"error": {
            "type": "server_error", "code": "server_unavailable", "param": "model",
            "message": "simulated terminal operational error",
        }})
    instance = provider(tmp_path, handler, max_requests_per_minute=3)
    output = tmp_path / "schema-rejection-run.json"
    summary = await run_experiment(instance, output, pacing_seconds=0)
    rows = json.loads(output.read_text())["questions"]
    assert len(requests) == 3  # GET availability, one rejected item, next item; no retry.
    assert [request.method for request in requests] == ["GET", "POST", "POST"]
    assert rows[0]["failure_class"] == "generation_rejection"
    assert rows[0]["publication_status"] == "REJECTED_GENERATION"
    assert rows[0]["auto_approved"] is False and rows[0]["publication_eligibility"] == "BLOCKED"
    assert rows[1]["failure_class"] == "operational_failure"
    assert summary["generation_rejections"] == 1
    assert summary["operational_failures"] == 1
    assert summary["questions_attempted"] == 2
    assert summary["api_calls"] == 3
    assert summary["usage_unknown_requests"] == 2
    assert summary["invalid_or_failed"] == 2
    assert summary["stop_condition"] == "operational_failure:provider_error"
    assert "failed_generation" not in output.read_text()
    await instance._client.aclose()


@pytest.mark.asyncio
async def test_http_400_diagnostic_is_allowlisted_sanitized_and_not_retried(tmp_path):
    calls = []
    leaked = "gsk_fake_test"
    body = {"error": {
        "type": "invalid_request_error", "code": "json_schema_invalid", "param": "response_format",
        "message": f"Unsupported field; Bearer {leaked}", "failed_generation": f"private {leaked}",
    }}
    def handler(request):
        calls.append(request)
        return httpx.Response(400, json=body, headers={
            "x-request-id": "req-sim-123", "retry-after": "3",
            "x-ratelimit-limit-requests": "10", "authorization": f"Bearer {leaked}",
            "x-private-debug": "do-not-record",
        })
    instance = provider(tmp_path, handler)
    with pytest.raises(ProviderFailure) as caught:
        await instance.generate(REFERENCES[0].prompt, correct_option=REFERENCES[0].correct_option)
    failure = caught.value
    assert failure.code == "provider_error" and failure.http_status == 400
    assert failure.diagnostics == {
        "http_status": 400, "rate_limit_headers": {"retry-after": "3", "x-ratelimit-limit-requests": "10"},
        "request_id": "req-sim-123", "retry_after": "3", "error_type": "invalid_request_error",
        "error_code": "json_schema_invalid", "error_param": "response_format",
        "error_message": "Unsupported field; Bearer [REDACTED]",
    }
    assert leaked not in str(failure) + json.dumps(failure.diagnostics)
    assert "failed_generation" not in json.dumps(failure.diagnostics)
    assert len(calls) == 1
    details = instance.ledger.summary()["request_details"][0]
    assert details["http_status"] == 400 and details["error_code"] == "json_schema_invalid"
    assert details["actual_tokens"] is None and details["consumption_unknown"] is True
    assert details["provider_request_id"] == "req-sim-123"
    await instance._client.aclose()


@pytest.mark.asyncio
@pytest.mark.parametrize("status,code", [(401, "authentication"), (403, "permission"), (429, "rate_limited"), (500, "provider_error")])
async def test_http_status_diagnostics_are_typed_and_never_retried(tmp_path, status, code):
    calls = []
    def handler(request):
        calls.append(request)
        return httpx.Response(status, json={"error": {
            "type": "provider_error", "code": f"status_{status}", "param": "model",
            "message": "sanitized provider response", "failed_generation": "must not be retained",
        }}, headers={"x-groq-request-id": "req-status", "retry-after": "8"})
    instance = provider(tmp_path, handler)
    with pytest.raises(ProviderFailure) as caught:
        await instance.generate(REFERENCES[0].prompt, correct_option=REFERENCES[0].correct_option)
    assert caught.value.code == code
    assert caught.value.http_status == status
    assert caught.value.diagnostics["error_code"] == f"status_{status}"
    assert caught.value.diagnostics["request_id"] == "req-status"
    assert len(calls) == 1
    if status == 429:
        assert caught.value.retry_after == 8
    await instance._client.aclose()


@pytest.mark.asyncio
async def test_post_without_usage_keeps_actual_null_and_reservation_for_budget(tmp_path):
    cfg = config(tmp_path, max_tokens_per_minute=150, max_tokens_per_day=1000)
    ledger = BudgetLedger(cfg)
    instance = GroqMathProvider(api_key="secret-test-only", config=cfg, ledger=ledger,
                               free_tier_confirmed=True,
                               client=httpx.AsyncClient(transport=httpx.MockTransport(
                                   lambda request: httpx.Response(200, json={"ok": True}))))
    response = await instance._request("POST", CHAT_COMPLETIONS_URL, json_body={"messages": []})
    assert response.status_code == 200
    detail = ledger.summary()["request_details"][0]
    assert detail["actual_tokens"] is None
    assert detail["consumption_unknown"] is True
    assert detail["reserved_tokens"] == 150
    assert detail["budget_tokens_counted"] == 150
    assert detail["status"] == "success"
    with pytest.raises(ProviderFailure) as caught:
        await instance._request("POST", CHAT_COMPLETIONS_URL, json_body={"messages": []})
    assert caught.value.code == "budget_exceeded"
    await instance._client.aclose()


@pytest.mark.asyncio
@pytest.mark.parametrize("usage", [
    {"prompt_tokens": -50, "completion_tokens": 19},  # O.SAM reproduction
    {"prompt_tokens": 10, "completion_tokens": -1},
    {"prompt_tokens": True, "completion_tokens": 19},
    {"prompt_tokens": 10, "completion_tokens": False},
    {"prompt_tokens": "10", "completion_tokens": 19},
    {"prompt_tokens": 10, "completion_tokens": "19"},
    {"prompt_tokens": 10.5, "completion_tokens": 19},
    {"prompt_tokens": 10, "completion_tokens": 19.5},
    {"prompt_tokens": None, "completion_tokens": 19},
    {"prompt_tokens": 10, "completion_tokens": None},
    {"completion_tokens": 19},
    {"prompt_tokens": 10},
    None,
    [],
])
async def test_present_invalid_usage_fails_closed_and_preserves_reservation(tmp_path, usage):
    from app.services.math_lab.experiment import run_single_question
    instance = provider(tmp_path, lambda request: wire_response_with_usage(usage))
    failed_pilot = await run_single_question(instance, tmp_path / "invalid-usage.json")
    assert failed_pilot["validation_status"] == "invalid_usage"
    assert failed_pilot["auto_approved"] is False
    assert failed_pilot["http_status"] == 200
    detail = instance.ledger.summary()["request_details"][0]
    assert detail["status"] == "invalid_usage"
    assert detail["error_type"] == "invalid_usage" and detail["error_param"] == "usage"
    assert detail["actual_tokens"] is None
    assert detail["consumption_unknown"] is True
    assert detail["reserved_tokens"] > 0
    assert detail["budget_tokens_counted"] == detail["reserved_tokens"]
    assert len(instance.ledger.summary()["request_details"]) == 1
    await instance._client.aclose()


@pytest.mark.asyncio
@pytest.mark.parametrize("usage,expected", [
    ({"prompt_tokens": 0, "completion_tokens": 0}, 0),
    ({"prompt_tokens": 10, "completion_tokens": 19}, 29),
])
async def test_zero_and_native_integer_usage_are_recorded_as_confirmed(tmp_path, usage, expected):
    instance = provider(tmp_path, lambda request: wire_response_with_usage(usage))
    result = await instance.generate(REFERENCES[0].prompt, correct_option=REFERENCES[0].correct_option)
    assert (result.prompt_tokens, result.completion_tokens) == (usage["prompt_tokens"], usage["completion_tokens"])
    detail = instance.ledger.summary()["request_details"][0]
    assert detail["status"] == "success"
    assert detail["actual_tokens"] == expected
    assert detail["consumption_unknown"] is False
    assert detail["budget_tokens_counted"] == expected
    await instance._client.aclose()


@pytest.mark.asyncio
async def test_absent_usage_keeps_response_usable_but_token_consumption_unknown(tmp_path):
    from app.services.math_lab.experiment import run_single_question
    instance = provider(tmp_path, lambda request: wire_response_with_usage(include_usage=False))
    result = await run_single_question(instance, tmp_path / "usage-absent.json")
    assert result["real_inference_executed"] is True
    assert result["question"]["pedagogical_response"]["correct_option"] == "C"
    assert result["question"]["prompt_tokens"] is None and result["question"]["completion_tokens"] is None
    assert result["question"]["total_tokens"] is None
    detail = instance.ledger.summary()["request_details"][0]
    assert detail["status"] == "success"
    assert detail["actual_tokens"] is None and detail["consumption_unknown"] is True
    assert detail["budget_tokens_counted"] == detail["reserved_tokens"]
    await instance._client.aclose()


@pytest.mark.parametrize("invalid", [-1, True, 3.5, "12"])
def test_ledger_rejects_invalid_actual_tokens_without_clobbering_reservation(tmp_path, invalid):
    ledger = BudgetLedger(config(tmp_path))
    reservation = ledger.reserve(run_id="r", estimated_tokens=1861, model=MODEL_ID)
    with pytest.raises(ValueError, match="native non-negative integer"):
        ledger.finish(reservation, status="success", actual_tokens=invalid)
    detail = ledger.summary()["request_details"][0]
    assert detail["status"] == "reserved"
    assert detail["actual_tokens"] is None
    assert detail["consumption_unknown"] is True
    assert detail["budget_tokens_counted"] == 1861


@pytest.mark.asyncio
async def test_usage_from_successful_response_replaces_reservation_with_actual_tokens(tmp_path):
    response_body = json.loads(completion().text)
    response_body["usage"] = {"prompt_tokens": 37, "completion_tokens": 19}
    instance = provider(tmp_path, lambda request: httpx.Response(200, json=response_body))
    response = await instance._request("POST", CHAT_COMPLETIONS_URL, json_body={"messages": []})
    assert response.status_code == 200
    detail = instance.ledger.summary()["request_details"][0]
    assert detail["actual_tokens"] == 56
    assert detail["consumption_unknown"] is False
    assert detail["budget_tokens_counted"] == 56
    await instance._client.aclose()


def test_pilot_result_serializes_diagnostics_without_credential_or_raw_response(tmp_path):
    from app.services.math_lab.experiment import run_single_question
    import asyncio
    async def failed_provider(self, _prompt, *, correct_option=None):
        raise ProviderFailure("provider_error", "Groq returned HTTP 400: safe", http_status=400,
                              diagnostics={"http_status": 400, "error_code": "bad_schema"})
    class StubProvider:
        config = type("Config", (), {"model": MODEL_ID})()
        generate = failed_provider
    output = tmp_path / "result.json"
    result = asyncio.run(run_single_question(StubProvider(), output))
    serialized = output.read_text()
    assert result["http_status"] == 400
    assert result["diagnostics"]["error_code"] == "bad_schema"
    assert "Authorization" not in serialized and "failed_generation" not in serialized
    assert "fake-key" not in serialized


@pytest.mark.asyncio
async def test_successful_math_pilot_and_incorrect_math_are_distinguished(tmp_path):
    from app.services.math_lab.experiment import run_single_question
    good = provider(tmp_path / "good", lambda request: wire_completion())
    good_result = await run_single_question(good, tmp_path / "good.json")
    assert good_result["real_inference_executed"] is True
    assert good_result["question"]["independent_calculation"] == "10404.00"
    assert good_result["question"]["validation_status"] == "pending_independent_pedagogical_review"
    await good._client.aclose()

    bad_content = json.loads(completion().json()["choices"][0]["message"]["content"])
    bad_content["result"] = "10400.00"
    bad = provider(tmp_path / "bad", lambda request: wire_completion(bad_content))
    bad_result = await run_single_question(bad, tmp_path / "bad.json")
    assert bad_result["real_inference_executed"] is True
    assert bad_result["question"]["validation_status"] == "result_mismatch"
    assert bad_result["question"]["publication_status"] == "REJECTED"
    assert bad_result["question"]["auto_approved"] is False
    await bad._client.aclose()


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


def test_cli_original_ordering_failure_is_reproduced_and_static_validation_is_separate(tmp_path):
    cfg = config(tmp_path)
    cfg.validate_static()
    # This is exactly the pre-fix CLI call made before asking the operator.
    with pytest.raises(MathLabPolicyError, match="Free-tier confirmation"):
        cfg.validate_for_run(free_tier_confirmed=False)
    cfg.validate_for_run(free_tier_confirmed=True)


def _run_cli_with_mock_provider(monkeypatch, tmp_path, *, tier="FREE", key="fake-key", check_only=True, pilot=False,
                                enabled=True, model=MODEL_ID, allow_paid=False, runner=None):
    import asyncio
    from app.services.math_lab import cli

    cfg = config(tmp_path, enabled=enabled, model=model, allow_paid=allow_paid)
    monkeypatch.setenv("MATH01_RESULTS_PATH", str(tmp_path / "MATH_01_RESULTADOS.json"))
    monkeypatch.setattr(cli.GroqMathLabConfig, "from_env", staticmethod(lambda: cfg))
    monkeypatch.setattr(cli, "_interactive_terminal_available", lambda: True)
    events = []
    monkeypatch.setattr("builtins.input", lambda _: (events.append("free_confirmation"), tier)[1])
    monkeypatch.setattr(cli.getpass, "getpass", lambda _: (events.append("hidden_key_prompt"), key)[1])
    requests = []
    clients = []

    def transport_handler(request):
        events.append("http_request")
        requests.append(request)
        assert request.headers.get("authorization") == "Bearer fake-key"
        if request.method == "GET":
            return httpx.Response(200, json={"data": [{"id": MODEL_ID, "owned_by": "openai"}]})
        return wire_completion(headers={"x-ratelimit-limit-requests": "100", "x-ratelimit-remaining-tokens": "7990"})

    original_provider = cli.GroqMathProvider
    def provider_factory(**kwargs):
        events.append("provider_constructed")
        client = httpx.AsyncClient(transport=httpx.MockTransport(transport_handler), follow_redirects=False)
        clients.append(client)
        return original_provider(**kwargs, client=client)
    monkeypatch.setattr(cli, "GroqMathProvider", provider_factory)
    if runner is not None:
        monkeypatch.setattr(cli, "run_experiment", runner)

    async def invoke():
        try:
            return await cli._main(check_model_only=check_only, pilot=pilot), requests, events
        finally:
            for client in clients:
                await client.aclose()
    return asyncio.run(invoke())


def test_cli_check_model_only_authenticates_once_without_inference(monkeypatch, tmp_path, capsys, caplog):
    async def forbidden_runner(*_args, **_kwargs):
        raise AssertionError("check-only must not start inference")
    code, requests, events = _run_cli_with_mock_provider(monkeypatch, tmp_path, check_only=True, runner=forbidden_runner)
    captured = capsys.readouterr()
    assert code == 0
    assert len(requests) == 1
    assert requests[0].method == "GET"
    assert requests[0].url == httpx.URL(MODELS_URL)
    assert "fake-key" not in captured.out + captured.err + caplog.text
    assert "openai/gpt-oss-120b" in captured.out
    assert events == ["free_confirmation", "hidden_key_prompt", "provider_constructed", "http_request"]


def test_cli_valid_initialization_uses_confirmation_then_hidden_key(monkeypatch, tmp_path):
    async def simulated_run(provider_instance, _path):
        assert (await provider_instance.check_model())["available"]
        return {"questions_attempted": 0, "api_calls": 1, "observed_prompt_tokens": 0, "observed_completion_tokens": 0}
    code, requests, events = _run_cli_with_mock_provider(monkeypatch, tmp_path, check_only=False, runner=simulated_run)
    assert code == 0
    assert len(requests) == 1 and requests[0].method == "GET"
    assert events == ["free_confirmation", "hidden_key_prompt", "provider_constructed", "http_request"]


@pytest.mark.parametrize("options,expected_code", [
    ({"tier": "free", "key": "fake-key"}, 2),
    ({"tier": "FREE", "key": ""}, 2),
    ({"tier": "FREE", "key": "fake-key", "enabled": False}, 2),
    ({"tier": "FREE", "key": "fake-key", "model": "unapproved/model"}, 2),
    ({"tier": "FREE", "key": "fake-key", "allow_paid": True}, 2),
])
def test_cli_rejects_bad_confirmation_credential_or_policy_before_network(
    monkeypatch, tmp_path, capsys, options, expected_code
):
    code, requests, events = _run_cli_with_mock_provider(monkeypatch, tmp_path, **options)
    assert code == expected_code
    assert requests == []
    if options.get("tier") != "FREE":
        assert "hidden_key_prompt" not in events
        assert "provider_constructed" not in events
    if options.get("key") == "":
        assert events == ["free_confirmation", "hidden_key_prompt"]
    if not options.get("enabled", True) or options.get("model", MODEL_ID) != MODEL_ID or options.get("allow_paid", False):
        assert events == []


def test_cli_main_parses_check_only_flag(monkeypatch):
    import sys
    from app.services.math_lab import cli
    observed = []
    async def fake_main(*, check_model_only=False, pilot=False):
        observed.append((check_model_only, pilot))
        return 0
    monkeypatch.setattr(cli, "_main", fake_main)
    monkeypatch.setattr(sys, "argv", ["math-lab", "--check-model-only"])
    with pytest.raises(SystemExit) as exited:
        cli.main()
    assert exited.value.code == 0
    assert observed == [(True, False)]


def test_cli_main_parses_pilot_flag(monkeypatch):
    import sys
    from app.services.math_lab import cli
    observed = []
    async def fake_main(*, check_model_only=False, pilot=False):
        observed.append((check_model_only, pilot))
        return 0
    monkeypatch.setattr(cli, "_main", fake_main)
    monkeypatch.setattr(sys, "argv", ["math-lab", "--pilot"])
    with pytest.raises(SystemExit) as exited:
        cli.main()
    assert exited.value.code == 0
    assert observed == [(False, True)]


def test_cli_pilot_executes_exactly_one_inference_and_records_headers_tokens_and_oracle(
    monkeypatch, tmp_path, capsys
):
    code, requests, events = _run_cli_with_mock_provider(
        monkeypatch, tmp_path, check_only=False, pilot=True
    )
    result_path = tmp_path / "MATH_01_RESULTADOS.json"
    data = json.loads(result_path.read_text())
    assert code == 0
    assert len(requests) == 1 and requests[0].method == "POST"
    assert requests[0].url == httpx.URL(CHAT_COMPLETIONS_URL)
    assert events == ["free_confirmation", "hidden_key_prompt", "provider_constructed", "http_request"]
    assert data["questions_attempted"] == 1
    assert data["api_inference_calls"] == 1
    assert data["question"]["total_tokens"] == 30
    assert data["question"]["independent_calculation"] == "10404.00"
    assert data["question"]["validation_status"] == "pending_independent_pedagogical_review"
    assert data["question"]["inference_rate_limit_headers"]["x-ratelimit-limit-requests"] == "100"
    assert data["question"]["auto_approved"] is False
    assert "Piloto concluído" in capsys.readouterr().out


def test_model_catalog_can_authenticate_without_inference_rate_headers(tmp_path):
    instance = provider(tmp_path, lambda request: httpx.Response(200, json={"data": [{"id": MODEL_ID}]}))
    import asyncio
    result = asyncio.run(instance.check_model())
    asyncio.run(instance._client.aclose())
    assert result["available"] is True
    assert result["rate_limits"] == {}


def test_cli_fails_closed_without_tty_before_any_credential_input(monkeypatch, tmp_path):
    import asyncio
    from app.services.math_lab import cli
    cfg = config(tmp_path)
    monkeypatch.setattr(cli.GroqMathLabConfig, "from_env", staticmethod(lambda: cfg))
    monkeypatch.setattr(cli, "_interactive_terminal_available", lambda: False)
    monkeypatch.setattr(cli.getpass, "getpass", lambda _: pytest.fail("must not request key without a tty"))
    monkeypatch.setattr("builtins.input", lambda _: pytest.fail("must fail before prompts without a tty"))
    assert asyncio.run(cli._main(check_model_only=True)) == 2


def test_model_catalog_lookup_matches_slash_identifier_without_ambiguous_path_routing(tmp_path):
    instance = provider(tmp_path, lambda request: httpx.Response(200, json={"data": [
        {"id": "other/model"}, {"id": MODEL_ID, "owned_by": "openai"}
    ]}))
    import asyncio
    result = asyncio.run(instance.check_model())
    asyncio.run(instance._client.aclose())
    assert result["model"] == "openai/gpt-oss-120b"
    assert httpx.URL(MODELS_URL).path == "/openai/v1/models"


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
@pytest.mark.parametrize("raw,finish,code", [
    ("{bad", "stop", "invalid_json"), ("{}", "stop", "invalid_response"),
    ("{}", "length", "invalid_response"),
])
async def test_neg06_and_neg07_invalid_or_incomplete_provider_content(tmp_path, raw, finish, code):
    def handler(request):
        return completion(raw, finish=finish)
    instance = provider(tmp_path, handler)
    with pytest.raises(ProviderFailure) as error:
        await instance.generate(REFERENCES[0].prompt, correct_option=REFERENCES[0].correct_option)
    assert error.value.code == code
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


def _pilot_original_content() -> tuple[dict, Path]:
    repo_root = Path(__file__).resolve().parents[4]
    path = repo_root / "docs/experimentos/math-engine/MATH-01/evidencias/MATH_01_PILOTO_ORIGINAL.json"
    return json.loads(path.read_text(encoding="utf-8"))["question"]["pedagogical_response"], path


def test_positive_scope_and_math_notation_equivalences_are_narrow():
    ref = REFERENCES[0]
    assert normalize_classification("  JUROS   COMPOSTOS ") == normalize_classification("Juros Compostos")
    assert normalize_classification("Juros simples") != normalize_classification("Juros compostos")
    assert normalize_classification("Cafe\u0301") == normalize_classification("Café")
    assert math_expression_matches("M = C \\times (1 + i)^{n}", ref.formula)
    assert math_expression_matches("M=C\\cdot(1+i)^n", ref.formula)
    assert math_expression_matches("M = C × (1 + i)^n", ref.formula)
    assert math_expression_matches("M = 10.000 \\times (1 + 0,02)^{2}", ref.substitution,
                                   allow_result_assignment=True)
    assert math_expression_matches("10000*(1+2%)^2", ref.substitution)
    assert math_expression_matches("10000*(1+0.020)^2", ref.substitution)
    assert not math_expression_matches("M=C*(1-i)^n", ref.formula)
    assert not math_expression_matches("10000*(1+2)^2", ref.substitution)
    assert evaluate_arithmetic_claim("1.234*2") is None


@pytest.mark.parametrize("case,mutate,expected_issue", [
    ("NEG-01 simple instead of compound", lambda p: p.update(subject="Juros simples"), "scope_mismatch"),
    ("NEG-02 addition changed to subtraction", lambda p: p.update(formula="M=C*(1-i)^n"), "formula_mismatch"),
    ("NEG-03 exponent changed", lambda p: p.update(formula="M=C*(1+i)^3"), "formula_mismatch"),
    ("NEG-04 percent removed", lambda p: p.update(substitution="10000*(1+2)^2"), "substitution_mismatch"),
    ("NEG-05 rate changed to 0.2", lambda p: p.update(substitution="10000*(1+0.2)^2"), "substitution_mismatch"),
    ("NEG-06 capital changed", lambda p: p.update(substitution="10001*(1+0.02)^2"), "substitution_mismatch"),
    ("NEG-07 grouping changed", lambda p: p.update(substitution="10000*1+(0.02)^2"), "substitution_mismatch"),
    ("NEG-08 correct result with wrong formula", lambda p: p.update(formula="M=C*(1-i)^n"), "formula_mismatch"),
    ("NEG-09 incompatible time unit", lambda p: p.update(substitution="10000*(1+0.02)^2 meses"), "substitution_mismatch"),
    ("NEG-10 ambiguous/incompatible separator", lambda p: p.update(substitution="10000*(1+1.234)^2"), "substitution_mismatch"),
    ("NEG-12 valid expression assigned to wrong option", lambda p: p["distractor_explanations"].update(D="(10000*1.02+10000*0.02)"), "distractor_calculation_mismatch"),
    ("NEG-13 confuses interest and amount", lambda p: p.update(result="404.00"), "result_mismatch"),
    ("NEG-14 wrong requested magnitude", lambda p: p.update(formula="J=C*((1+i)^n-1)"), "formula_mismatch"),
    ("NEG-15 outside approved grammar", lambda p: p.update(formula="__import__('os')"), "formula_mismatch"),
])
def test_math014_adversarial_core_cases_fail_closed(case, mutate, expected_issue):
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    mutate(content)
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert expected_issue in diagnostics["validation_issues"], case
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] == "BLOCKED"


def test_neg11_actual_groq_distractor_d_is_calculated_and_blocked():
    content, _ = _pilot_original_content()
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["main_math_correct"] is True
    assert diagnostics["distractor_calculation_status"] == "INCONSISTENT"
    assert diagnostics["distractor_calculation_issues"] == [{
        "option": "D",
        "claim": "10.000 × 1,02 + 10.000 × 0,02",
        "calculated_value": "10400.00",
        "expected_option_value": "10440.00",
        "reason": "calculation_does_not_match_option",
    }]
    assert diagnostics["publication_eligibility"] == "BLOCKED"
    assert diagnostics["auto_approved"] is False


def test_positive_compound_interest_controls_remain_pending_not_rejected():
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["subject"] = "  JUROS   COMPOSTOS "
    content["formula"] = "M = C \\times (1 + i)^{n}"
    content["substitution"] = "M = 10.000 \\times (1 + 0,02)^{2}"
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert all(diagnostics[field] for field in (
        "scope_match", "formula_match", "substitution_match", "answer_key_match", "result_match", "main_math_correct"
    ))
    assert diagnostics["distractor_calculation_status"] == "NO_CHECKABLE_CLAIMS"
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] == "PENDING_INDEPENDENT_REVIEW"


def test_offline_reprocessing_preserves_source_and_flags_real_groq_inconsistency(tmp_path):
    from app.services.math_lab.reprocess_pilot import reprocess_pilot_file
    _, source = _pilot_original_content()
    original_bytes = source.read_bytes()
    output = tmp_path / "reprocessed.json"
    result = reprocess_pilot_file(source, output)
    assert source.read_bytes() == original_bytes
    assert result["source_sha256"] == "d70443a6d3fb0ddc07903b8957674053c2569dfb75a6a7310afbd818e5dd02a8"
    diagnostics = result["evaluation"]
    assert diagnostics["scope_match"] is True
    assert diagnostics["formula_match"] is True
    assert diagnostics["substitution_match"] is True
    assert diagnostics["answer_key_match"] is True
    assert diagnostics["result_match"] is True
    assert diagnostics["main_math_correct"] is True
    assert diagnostics["distractor_calculation_status"] == "INCONSISTENT"
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] == "BLOCKED"
    assert output.exists()


def _distractor_fixture():
    from app.services.math_lab.corpus import REFERENCES
    return {"distractor_explanations": {letter: "Sem cálculo apresentado." for letter in "ABDE"}}, REFERENCES[0]


@pytest.mark.parametrize("letter,text,expected", [
    ("D", "A alternativa D resulta de (10000 + 400 = 10400).", "INCONSISTENT"),
    ("A", "A alternativa D resulta de (10000 + 400 = 10400).", "INCONSISTENT"),
    ("D", "A alternativa D resulta de (10000 + 400 = 10440).", "INCONSISTENT"),
    ("D", "A alternativa D resulta de (10000 * 0.02 = 200); portanto D é 10440.", "INCONSISTENT"),
    ("D", "Os juros são 200; logo o montante da alternativa D é 10440.", "INSUFFICIENT"),
    ("D", "A alternativa D resulta de (10000 + 400 = 10400); a conclusão é 10440.", "INCONSISTENT"),
])
def test_om_sam_distractor_arithmetic_is_associated_with_option_and_final_value(letter, text, expected):
    from app.services.math_lab.oracle import verify_distractor_calculations
    content, reference = _distractor_fixture()
    content["distractor_explanations"][letter] = text
    result = verify_distractor_calculations(content, reference)
    assert result["status"] == expected
    if expected == "INSUFFICIENT":
        assert result["status"] != "VERIFIED_CLAIMS"


def test_swapped_distractor_explanations_never_receive_automatic_approval():
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["distractor_explanations"]["A"], content["distractor_explanations"]["B"] = (
        content["distractor_explanations"]["B"], content["distractor_explanations"]["A"]
    )
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] != "APPROVED"


def test_om_sam_exact_distractor_reproduction_is_blocked_in_full_validation_flow():
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["distractor_explanations"]["D"] = "A alternativa D resulta de (10000 + 400 = 10400)."
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["distractor_calculation_status"] == "INCONSISTENT"
    assert "distractor_calculation_mismatch" in diagnostics["validation_issues"]
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] == "BLOCKED"


@pytest.mark.parametrize("text", [
    "A alternativa D resulta de (10000 + 440 = 10440). Portanto D é 10400.",
    "A alternativa D resulta de (10000 + 440 = 10440). 2+2=5.",
])
def test_nc052_rejects_contradictory_math_after_a_valid_equation(text):
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["distractor_explanations"]["D"] = text
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["distractor_calculation_status"] == "INCONSISTENT"
    assert diagnostics["validation_issues"]
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] == "BLOCKED"


def test_nc052_accepts_consistent_equation_and_leaves_unsupported_math_pending():
    from app.services.math_lab.oracle import verify_distractor_calculations
    content, reference = _distractor_fixture()
    content["distractor_explanations"]["D"] = "A alternativa D resulta de (10000 + 440 = 10440)."
    assert verify_distractor_calculations(content, reference)["status"] == "VERIFIED_CLAIMS"
    content["distractor_explanations"]["D"] += " x+2=4."
    assert verify_distractor_calculations(content, reference)["status"] == "INSUFFICIENT"


@pytest.mark.parametrize("text,expected", [
    ("A alternativa D resulta de (10000 + 440 = 10440). Portanto D = 10400.", "INCONSISTENT"),
    ("A alternativa D resulta de (10000 + 440 = 10440). Portanto D = R$ 10.400,00.", "INCONSISTENT"),
    ("A alternativa D resulta de (10000 + 440 = 10440). Portanto D = 10440.", "VERIFIED_CLAIMS"),
    ("A alternativa D resulta de (10000 + 440 = 10440). Portanto D = R$ 10.440,00.", "VERIFIED_CLAIMS"),
    ("A alternativa D resulta de (10000 + 440 = 10440). 2+2=5 reais.", "INCONSISTENT"),
    ("A alternativa D resulta de (10000 + 440 = 10440). 2+2=5 unidades.", "INCONSISTENT"),
    ("A alternativa D resulta de (10000 + 440 = 10440). 2+2=5 seguido por texto explicativo.", "INCONSISTENT"),
    ("A alternativa D resulta de (10000 + 440 = 10440). 2+2=4.", "VERIFIED_CLAIMS"),
    ("A alternativa D resulta de (10000 + 440 = 10440). 2+2=4; 3+3=6; 4+4=9.", "INCONSISTENT"),
    ("A alternativa D resulta de (10000 + 440 = 10440). x+2=4.", "INSUFFICIENT"),
    ("A alternativa D resulta de (10000 + 440 = 10440). Os passos intermediários 200 e 400 são somados.", "VERIFIED_CLAIMS"),
])
def test_nc053_covers_math_claims_and_option_values_across_the_full_text(text, expected):
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["distractor_explanations"]["D"] = text
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["distractor_calculation_status"] == expected
    assert diagnostics["auto_approved"] is False
    if expected == "INCONSISTENT":
        assert diagnostics["validation_issues"]
        assert diagnostics["publication_eligibility"] == "BLOCKED"


@pytest.mark.parametrize("claim", [
    "2+2=4,5", "2+2=4,50 reais", "2+2=4.5", "2+2=4,01", "2+2=4.99",
    "100+100=200,01", "10000+440=10.440,50",
])
def test_nc054_decimal_claims_are_extracted_whole_and_rejected_when_false(claim):
    from app.services.math_lab.oracle import _parenthetical_math_claims
    explanation = "A alternativa D resulta de (10000 + 440 = 10440). " + claim + "."
    extracted = _parenthetical_math_claims(explanation)
    assert claim in extracted
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["distractor_explanations"]["D"] = explanation
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["distractor_calculation_status"] == "INCONSISTENT"
    assert diagnostics["validation_issues"]
    assert diagnostics["publication_eligibility"] == "BLOCKED"
    assert diagnostics["auto_approved"] is False


@pytest.mark.parametrize("claim", [
    "2+2=4", "2+2=4,00", "2+2=4.00", "100+100=200,00", "10000+440=10.440,00",
])
def test_nc054_valid_decimal_claims_are_preserved_and_checked_without_autoapproval(claim):
    from app.services.math_lab.oracle import _parenthetical_math_claims
    explanation = "A alternativa D resulta de (10000 + 440 = 10440). " + claim + "."
    assert claim in _parenthetical_math_claims(explanation)
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["distractor_explanations"]["D"] = explanation
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["distractor_calculation_status"] == "VERIFIED_CLAIMS"
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] != "APPROVED"


def test_nc054_ambiguous_trailing_comma_remains_pending_in_full_flow():
    from app.services.math_lab.oracle import _parenthetical_math_claims
    claim = "2+2=4,00,"
    explanation = "A alternativa D resulta de (10000 + 440 = 10440). 2+2=4,00, depois."
    assert claim in _parenthetical_math_claims(explanation)
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["distractor_explanations"]["D"] = explanation
    diagnostics = evaluate_question(content, REFERENCES[0])
    assert diagnostics["distractor_calculation_status"] == "INSUFFICIENT"
    assert diagnostics["auto_approved"] is False
    assert diagnostics["publication_eligibility"] == "BLOCKED"


@pytest.mark.parametrize("value,expected,answer_type,valid", [
    ("2, 3", "2, 3", "roots", True),
    ("3 e 2", "2, 3", "roots", True),
    ("4, 3", "4, 3", "ordered_pair", True),
    ("3, 4", "4, 3", "ordered_pair", False),
    ("false", "false", "boolean", True),
    ("1 0 4 0 4", "10404.00", "currency", False),
    ("50%", "1/2", "fraction", True),
    ("60 m/s", "60", "quantity", True),
    ("60 km/h", "60", "quantity", False),
    ("R$ 2.000,00 por ano", "2000", "currency_rate", True),
    ("2.5", "2.50", "decimal", True),
    ("2.5", "2", "integer", False),
])
def test_typed_answer_validation_preserves_structure_units_and_numeric_meaning(value, expected, answer_type, valid):
    from app.services.math_lab.oracle import verify_typed_answer
    assert verify_typed_answer(value, expected, answer_type,
                               answer_unit="m/s" if answer_type == "quantity" else "por ano" if answer_type == "currency_rate" else None,
                               require_unit=answer_type in {"quantity", "currency_rate"}) is valid


def test_verify_numeric_claim_exposes_explicit_typed_mode():
    assert verify_numeric_claim("2, 3", "2, 3", answer_type="roots")
    assert verify_numeric_claim("4, 3", "4, 3", answer_type="ordered_pair")
    assert verify_numeric_claim("false", "false", answer_type="boolean")
    assert not verify_numeric_claim("1 0 4 0 4", "10404.00", answer_type="currency")


def test_reference_preflight_validates_twenty_unique_items_offline():
    from app.services.math_lab.preflight import run_reference_preflight
    report = run_reference_preflight()
    assert report["passed"] is True
    assert report["passed_count"] == report["reference_count"] == 20
    assert report["failed_count"] == 0 and report["api_calls"] == 0
    assert all(row["valid"] and all(row["checks"].values()) for row in report["questions"])


def test_preflight_rejects_duplicate_references_and_formula_tampering(monkeypatch):
    from dataclasses import replace
    from app.services.math_lab import preflight
    original = preflight.REFERENCES
    monkeypatch.setattr(preflight, "REFERENCES", original[:-1] + (original[0],))
    duplicated = preflight.run_reference_preflight()
    assert duplicated["passed"] is False and duplicated["unique_complete_ids"] is False
    altered = replace(original[0], formula="M=C*(1-i)^n",
                      expected_steps=("M=C*(1-i)^n", original[0].substitution, original[0].result))
    monkeypatch.setattr(preflight, "REFERENCES", (altered,) + original[1:])
    tampered = preflight.run_reference_preflight()
    assert tampered["passed"] is False
    assert tampered["questions"][0]["checks"]["formula_and_substitution"] is False


def test_preflight_failure_blocks_battery_before_credentials_or_provider(monkeypatch, tmp_path):
    import asyncio
    from app.services.math_lab import cli
    cfg = config(tmp_path)
    monkeypatch.setattr(cli.GroqMathLabConfig, "from_env", staticmethod(lambda: cfg))
    monkeypatch.setattr(cli, "run_reference_preflight", lambda: {"passed": False, "passed_count": 19})
    monkeypatch.setattr(cli, "_interactive_terminal_available", lambda: True)
    monkeypatch.setattr("builtins.input", lambda *_: pytest.fail("must block before FREE confirmation"))
    monkeypatch.setattr(cli.getpass, "getpass", lambda *_: pytest.fail("must block before credential prompt"))
    code = asyncio.run(cli._main())
    assert code == 2


def test_cli_preflight_only_is_offline_and_does_not_prompt(monkeypatch, capsys):
    import sys
    from app.services.math_lab import cli
    monkeypatch.setattr(sys, "argv", ["math-lab", "--preflight-only"])
    monkeypatch.setattr(cli.getpass, "getpass", lambda *_: pytest.fail("offline mode prompted for a key"))
    with pytest.raises(SystemExit) as exited:
        cli.main()
    report = json.loads(capsys.readouterr().out)
    assert exited.value.code == 0 and report["passed"] is True
    assert report["passed_count"] == 20 and report["api_calls"] == 0


@pytest.mark.asyncio
async def test_neg16_pilot_and_full_battery_share_validation_for_same_response(tmp_path):
    from app.services.math_lab.experiment import run_experiment, run_single_question
    content, _ = _pilot_original_content()

    class OfflineProvider:
        config = type("Config", (), {"model": MODEL_ID})()
        calls = 0
        async def check_model(self):
            return {"available": True, "model": MODEL_ID}
        async def generate(self, _prompt, *, correct_option=None):
            self.calls += 1
            if self.calls == 1:
                return ProviderResult(content, MODEL_ID, 434, 628, 1905.0, {})
            raise ProviderFailure("network", "simulated stop after first-row comparison")

    pilot = await run_single_question(OfflineProvider(), tmp_path / "pilot.json")
    battery = await run_experiment(OfflineProvider(), tmp_path / "battery.json", pacing_seconds=0)
    pilot_question = pilot["question"]
    battery_question = json.loads((tmp_path / "battery.json").read_text())["questions"][0]
    for field in ("scope_match", "formula_match", "substitution_match", "answer_key_match", "result_match",
                  "main_math_correct", "distractor_calculation_status", "validation_status", "publication_eligibility"):
        assert pilot_question[field] == battery_question[field]
    assert pilot_question["publication_status"] == "REJECTED"
    assert battery_question["publication_status"] == "REJECTED"
    assert battery["questions_attempted"] == 2
    assert battery["distractor_calculation_failures"] == 1


@pytest.mark.asyncio
async def test_scope_rejection_is_separate_from_math_metrics_and_does_not_abort_corpus(tmp_path):
    from app.services.math_lab.experiment import run_experiment
    content = json.loads(completion().json()["choices"][0]["message"]["content"])
    content["subject"] = "Conteúdo fora do escopo"

    class SimulatedProvider:
        config = type("Config", (), {"model": MODEL_ID})()
        calls = 0

        async def check_model(self):
            return {"available": True, "model": MODEL_ID}

        async def generate(self, _prompt, *, correct_option=None):
            self.calls += 1
            if self.calls == 1:
                return ProviderResult(content, MODEL_ID, 515, 853, 10.0, {})
            raise ProviderFailure("network", "simulated transport failure")

    simulated = SimulatedProvider()
    output = tmp_path / "scope-rejection.json"
    summary = await run_experiment(simulated, output, pacing_seconds=0)
    data = json.loads(output.read_text())
    row = data["questions"][0]
    assert row["validation_status"] == "scope_mismatch"
    assert row["formula_expected"] == REFERENCES[0].formula
    assert row["formula_received"] == content["formula"]
    assert row["substitution_expected"] == REFERENCES[0].substitution
    assert row["substitution_received"] == content["substitution"]
    assert row["publication_status"] == "REJECTED"
    assert row["publication_eligibility"] == "BLOCKED"
    assert row["auto_approved"] is False
    assert row["scope_diagnostics"]["subject"] == {
        "expected": "Juros compostos", "received": "Conteúdo fora do escopo",
        "expected_normalized": "juros compostos", "received_normalized": "conteúdo fora do escopo",
    }
    assert summary["questions_attempted"] == 2
    assert summary["content_rejections"] == 1
    assert summary["scope_rejections"] == 1
    assert summary["scope_match_rate"] == 0.0
    assert summary["formula_match_rate"] == 1.0
    assert summary["substitution_match_rate"] == 1.0
    assert summary["result_match_rate"] == 1.0
    assert summary["numeric_formula_match_rate"] == 1.0
    assert summary["silent_math_errors"] == 0
    # These simulated distractor texts contain no checkable calculation claim.
    assert summary["distractor_calculation_inconclusive"] == 0
    assert summary["operational_failures"] == 1
    assert summary["api_calls"] == 3  # availability + successful inference + failed network attempt
    assert summary["stop_condition"] == "operational_failure:network"


@pytest.mark.asyncio
@pytest.mark.parametrize("code,expected_stop,expected_calls", [
    ("network", "operational_failure:network", 2),
    ("budget_exceeded", "budget_limit", 1),
])
async def test_operational_and_budget_failures_stop_with_distinct_classification(
    tmp_path, code, expected_stop, expected_calls
):
    from app.services.math_lab.experiment import run_experiment

    class FailingProvider:
        config = type("Config", (), {"model": MODEL_ID})()
        async def check_model(self):
            return {"available": True, "model": MODEL_ID}
        async def generate(self, _prompt, *, correct_option=None):
            raise ProviderFailure(code, "simulated sanitized failure")

    output = tmp_path / f"{code}.json"
    summary = await run_experiment(FailingProvider(), output, pacing_seconds=0)
    row = json.loads(output.read_text())["questions"][0]
    assert summary["questions_attempted"] == 1
    assert summary["api_calls"] == expected_calls
    assert summary["stop_condition"] == expected_stop
    assert summary["content_rejections"] == 0
    assert summary["operational_failures"] == (code != "budget_exceeded")
    assert summary["budget_limited_attempts"] == (code == "budget_exceeded")
    assert row["inference_request_made"] is (code != "budget_exceeded")
    assert row["auto_approved"] is False
