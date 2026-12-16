"""Restricted GroqCloud adapter for the isolated MATH-01 experiment."""
from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass
from typing import Any, Protocol
from uuid import uuid4

import httpx

from .budget import BudgetExceeded, BudgetLedger, ProviderBlocked
from .config import CHAT_COMPLETIONS_URL, MODEL_ID, MODELS_URL, GroqMathLabConfig


class MathProvider(Protocol):
    async def check_model(self) -> dict[str, Any]: ...
    async def generate(self, prompt: str) -> "ProviderResult": ...


class ProviderFailure(RuntimeError):
    def __init__(self, code: str, message: str, *, retry_after: float | None = None,
                 http_status: int | None = None, diagnostics: dict[str, Any] | None = None):
        super().__init__(message)
        self.code = code
        self.retry_after = retry_after
        self.http_status = http_status
        self.diagnostics = diagnostics or {}


@dataclass(frozen=True)
class ProviderResult:
    content: dict[str, Any]
    model: str
    prompt_tokens: int
    completion_tokens: int
    latency_ms: float
    rate_limits: dict[str, str]


_SAFE_LIMIT_HEADERS = (
    "retry-after",
    "x-ratelimit-limit-requests", "x-ratelimit-limit-tokens",
    "x-ratelimit-remaining-requests", "x-ratelimit-remaining-tokens",
    "x-ratelimit-reset-requests", "x-ratelimit-reset-tokens",
    "ratelimit-limit", "ratelimit-remaining", "ratelimit-reset", "ratelimit-policy",
)
_SAFE_REQUEST_ID_HEADERS = ("x-request-id", "request-id", "groq-request-id", "x-groq-request-id")
_DIAGNOSTIC_TEXT_LIMIT = 240


def _safe_scalar(value: Any, *, limit: int = 96) -> str | None:
    if not isinstance(value, (str, int, float)) or isinstance(value, bool):
        return None
    text = str(value)
    text = re.sub(r"(?i)\bbearer\s+\S+", "Bearer [REDACTED]", text)
    text = re.sub(r"\bgsk_[A-Za-z0-9_-]+", "[REDACTED]", text)
    text = re.sub(r"\bsk-[A-Za-z0-9_-]{12,}", "[REDACTED]", text)
    text = re.sub(r"(?i)(api[_-]?key\s*[:=]\s*)\S+", r"\1[REDACTED]", text)
    text = "".join(ch for ch in text if ch.isprintable())
    return text[:limit]


def _reported_rate_headers(headers: httpx.Headers) -> dict[str, str]:
    allowed = {name.lower() for name in _SAFE_LIMIT_HEADERS}
    return {name.lower(): safe for name, value in headers.items()
            if name.lower() in allowed and (safe := _safe_scalar(value, limit=120)) is not None}


def _response_diagnostics(response: httpx.Response, *, body: Any = None) -> dict[str, Any]:
    """Extract only allowlisted metadata; never retain a raw provider body or headers."""
    result: dict[str, Any] = {
        "http_status": response.status_code,
        "rate_limit_headers": _reported_rate_headers(response.headers),
    }
    for header in _SAFE_REQUEST_ID_HEADERS:
        value = _safe_scalar(response.headers.get(header), limit=120)
        if value:
            result["request_id"] = value
            break
    retry_after = _safe_scalar(response.headers.get("retry-after"), limit=48)
    if retry_after is not None:
        result["retry_after"] = retry_after
    if body is None:
        try:
            body = response.json()
        except (ValueError, json.JSONDecodeError):
            body = None
    error = body.get("error") if isinstance(body, dict) else None
    if isinstance(error, dict):
        for source, target in (("type", "error_type"), ("code", "error_code"), ("param", "error_param")):
            value = _safe_scalar(error.get(source), limit=96)
            if value is not None:
                result[target] = value
        message = _safe_scalar(error.get("message"), limit=_DIAGNOSTIC_TEXT_LIMIT)
        if message:
            result["error_message"] = message
    return result


class GroqMathProvider:
    """Only one allowlisted model, TLS verification on, no redirects or retries."""

    def __init__(
        self,
        *,
        api_key: str,
        config: GroqMathLabConfig,
        ledger: BudgetLedger,
        free_tier_confirmed: bool,
        client: httpx.AsyncClient | None = None,
    ):
        config.validate_for_run(free_tier_confirmed=free_tier_confirmed)
        if not api_key or not api_key.strip():
            raise ProviderFailure("missing_credential", "Groq credential is required")
        self._api_key = api_key.strip()
        self.config = config
        self.ledger = ledger
        self._client = client or httpx.AsyncClient(
            timeout=httpx.Timeout(config.timeout_seconds),
            verify=True,
            follow_redirects=False,
            trust_env=False,
        )
        self._owns_client = client is None
        self._run_id = uuid4().hex

    async def __aenter__(self) -> "GroqMathProvider":
        return self

    async def __aexit__(self, *_: object) -> None:
        if self._owns_client:
            await self._client.aclose()

    async def _request(self, method: str, url: str, *, json_body: dict | None = None) -> httpx.Response:
        body_size = len(json.dumps(json_body, ensure_ascii=False).encode()) if json_body is not None else 0
        reserve = 0 if method == "GET" else min(
            self.config.max_completion_tokens + (body_size // 3) + 256,
            self.config.max_tokens_per_minute,
        )
        try:
            reservation = self.ledger.reserve(
                run_id=self._run_id, estimated_tokens=reserve, model=self.config.model
            )
        except BudgetExceeded as exc:
            raise ProviderFailure("budget_exceeded", str(exc)) from None
        except ProviderBlocked as exc:
            raise ProviderFailure("provider_blocked", str(exc)) from None
        started = time.monotonic()
        status = "network_error"
        http_status: int | None = None
        retry_after: float | None = None
        actual_tokens: int | None = 0 if method == "GET" else None
        diagnostics: dict[str, Any] = {}
        try:
            response = await self._client.request(
                method, url, headers={"Authorization": f"Bearer {self._api_key}"}, json=json_body
            )
            http_status = response.status_code
            diagnostics = _response_diagnostics(response)
            if response.status_code == 402:
                self.ledger.block_after_payment_required()
                status = "http_402"
                raise ProviderFailure("payment_required", "HTTP 402: lab stopped for this UTC day",
                                      http_status=http_status, diagnostics=diagnostics)
            if response.status_code == 429:
                status = "http_429"
                try:
                    retry_after = max(0.0, float(response.headers.get("retry-after", "0")))
                except ValueError:
                    retry_after = None
                diagnostics["http_status"] = http_status
                raise ProviderFailure("rate_limited", "HTTP 429: request stopped; no automatic retry",
                                      retry_after=retry_after, http_status=http_status, diagnostics=diagnostics)
            if response.status_code == 401:
                status = "http_401"
                raise ProviderFailure("authentication", "Groq authentication was rejected",
                                      http_status=http_status, diagnostics=diagnostics)
            if response.status_code == 403:
                status = "http_403"
                raise ProviderFailure("permission", "Groq denied access to the requested model",
                                      http_status=http_status, diagnostics=diagnostics)
            if response.is_error:
                status = f"http_{response.status_code}"
                detail = diagnostics.get("error_message")
                message = f"Groq returned HTTP {response.status_code}"
                if detail:
                    message += f": {detail}"
                raise ProviderFailure("provider_error", message, http_status=http_status,
                                      diagnostics=diagnostics)
            try:
                decoded = response.json()
            except (ValueError, json.JSONDecodeError):
                status = "invalid_json"
                diagnostics["error_type"] = "invalid_json"
                raise ProviderFailure("invalid_json", "Groq returned invalid JSON", http_status=http_status,
                                      diagnostics=diagnostics) from None
            usage = decoded.get("usage") if isinstance(decoded, dict) else None
            if isinstance(usage, dict) and method == "POST":
                try:
                    actual_tokens = int(usage["prompt_tokens"]) + int(usage["completion_tokens"])
                except (KeyError, TypeError, ValueError):
                    status = "invalid_usage"
                    diagnostics["error_type"] = "invalid_usage"
                    raise ProviderFailure("invalid_response", "Groq usage metadata was invalid",
                                          http_status=http_status, diagnostics=diagnostics) from None
            status = "success"
            return response
        except httpx.TimeoutException:
            status = "timeout"
            diagnostics = {"error_type": "timeout"}
            raise ProviderFailure("timeout", "Groq request timed out", diagnostics=diagnostics) from None
        except httpx.RequestError:
            status = "network_error"
            diagnostics = {"error_type": "transport"}
            raise ProviderFailure("network", "Groq request failed; details suppressed",
                                  diagnostics=diagnostics) from None
        finally:
            elapsed = (time.monotonic() - started) * 1000
            self.ledger.finish(reservation, status=status, http_status=http_status,
                               actual_tokens=actual_tokens, latency_ms=elapsed, retry_after=retry_after,
                      …1548 tokens truncated…st, compute_corpus_reference, verify_numeric_claim, verify_question_shape
from app.services.math_lab.provider import GroqMathProvider, ProviderFailure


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
async def test_gpt_oss_payload_is_compatible_and_keeps_strict_json_schema(tmp_path):
    captured = []
    def handler(request):
        captured.append(json.loads(request.content))
        return completion()
    instance = provider(tmp_path, handler)
    await instance.generate(REFERENCES[0].prompt)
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
    assert nested["additionalProperties"] is False
    assert set(nested["required"]) == set(nested["properties"]) == {"A", "B", "D", "E"}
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
        await instance.generate(REFERENCES[0].prompt)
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
        await instance.generate(REFERENCES[0].prompt)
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
    with pytest.raises(ProviderFailure) as caught:
        await instance._request("POST", CHAT_COMPLETIONS_URL, json_body={"messages": []})
    assert caught.value.code == "budget_exceeded"
    await instance._client.aclose()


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
    async def failed_provider(self, _prompt):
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
    good = provider(tmp_path / "good", lambda request: completion())
    good_result = await run_single_question(good, tmp_path / "good.json")
    assert good_result["real_inference_executed"] is True
    assert good_result["question"]["independent_calculation"] == "10404.00"
    assert good_result["question"]["validation_status"] == "pending_independent_pedagogical_review"
    await good._client.aclose()

    bad_content = json.loads(completion().json()["choices"][0]["message"]["content"])
    bad_content["result"] = "10400.00"
    bad = provider(tmp_path / "bad", lambda request: completion(bad_content))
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
        return completion(headers={"x-ratelimit-limit-requests": "100", "x-ratelimit-remaining-tokens": "7990"})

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
        await instance.generate(REFERENCES[0].prompt)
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
