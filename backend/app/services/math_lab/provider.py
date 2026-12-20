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
    async def generate(self, prompt: str, *, correct_option: str | None = None) -> "ProviderResult": ...


class ProviderFailure(RuntimeError):
    def __init__(self, code: str, message: str, *, retry_after: float | None = None,
                 http_status: int | None = None, diagnostics: dict[str, Any] | None = None):
        super().__init__(message)
        self.code = code
        self.retry_after = retry_after
        self.http_status = http_status
        self.diagnostics = diagnostics or {}


_USAGE_MISSING = object()


def _validated_usage_tokens(usage: Any = _USAGE_MISSING) -> tuple[int, int] | None:
    """Return provider-confirmed counts, None if the whole usage object is absent."""
    if usage is _USAGE_MISSING:
        return None
    if not isinstance(usage, dict):
        raise ValueError("usage must be an object")
    counts = []
    for name in ("prompt_tokens", "completion_tokens"):
        value = usage.get(name, _USAGE_MISSING)
        if type(value) is not int or value < 0:
            raise ValueError("usage token counts must be native non-negative integers")
        counts.append(value)
    return counts[0], counts[1]


@dataclass(frozen=True)
class ProviderResult:
    content: dict[str, Any]
    model: str
    prompt_tokens: int | None
    completion_tokens: int | None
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
            if method == "POST":
                try:
                    usage_counts = _validated_usage_tokens(
                        decoded["usage"] if isinstance(decoded, dict) and "usage" in decoded else _USAGE_MISSING
                    )
                except ValueError:
                    status = "invalid_usage"
                    diagnostics["error_type"] = "invalid_usage"
                    diagnostics["error_param"] = "usage"
                    raise ProviderFailure("invalid_usage", "Groq usage metadata was invalid",
                                          http_status=http_status, diagnostics=diagnostics) from None
                if usage_counts is not None:
                    actual_tokens = sum(usage_counts)
                response.extensions["math_lab_usage_tokens"] = usage_counts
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
                               diagnostics=diagnostics)

    async def check_model(self) -> dict[str, Any]:
        started = time.monotonic()
        response = await self._request("GET", MODELS_URL)
        try:
            data = response.json()
        except (ValueError, json.JSONDecodeError):
            raise ProviderFailure("invalid_json", "Model availability response was invalid") from None
        available_models = data.get("data", []) if isinstance(data, dict) else []
        model = next((entry for entry in available_models if entry.get("id") == MODEL_ID), None)
        if model is None:
            raise ProviderFailure("model_mismatch", "Provider model identity did not match allowlist")
        return {
            "available": True,
            "model": model.get("id"),
            "owned_by": model.get("owned_by"),
            "http_status": response.status_code,
            "latency_ms": (time.monotonic() - started) * 1000,
            "rate_limits": _reported_rate_headers(response.headers),
        }

    async def generate(self, prompt: str, *, correct_option: str | None = None) -> ProviderResult:
        if correct_option not in set("ABCDE"):
            raise ProviderFailure("invalid_question_context", "A valid answer option is required for local distractor validation")
        if self.ledger.consecutive_failures() >= 3:
            raise ProviderFailure("circuit_open", "Three consecutive failures; manual retry required")
        schema = {
            "type": "object",
            "additionalProperties": False,
            "required": ["discipline", "subject", "data_used", "formula", "substitution",
                         "steps", "result", "correct_option", "pedagogical_explanation",
                         "distractor_explanations", "common_errors"],
            "properties": {
                "discipline": {"type": "string"}, "subject": {"type": "string"},
                "data_used": {"type": "array", "items": {"type": "string"}},
                "formula": {"type": "string"}, "substitution": {"type": "string"},
                "steps": {"type": "array", "items": {"type": "string"}},
                "result": {"type": "string"},
                "correct_option": {"type": "string", "enum": list("ABCDE")},
                "pedagogical_explanation": {"type": "string"},
                "distractor_explanations": {
                    "type": "array",
                    "minItems": 4,
                    "maxItems": 4,
                    "items": {
                        "type": "object", "additionalProperties": False,
                        "required": ["option", "explanation"],
                        "properties": {
                            "option": {"type": "string", "enum": list("ABCDE")},
                            "explanation": {"type": "string"},
                        },
                    },
                },
                "common_errors": {"type": "array", "items": {"type": "string"}},
            },
        }
        body = {
            "model": self.config.model,
            "messages": [
                {"role": "system", "content": (
                    "Responda em português brasileiro. Apresente resolução didática verificável, "
                    "não raciocínio interno privado. Copie disciplina e assunto exatamente como "
                    "fornecidos no contexto, preservando maiúsculas, acentos e palavras. "
                    "Em distractor_explanations, retorne exatamente uma entrada para cada alternativa "
                    "incorreta, sem repetir nem omitir rótulos. Retorne somente o JSON solicitado."
                )},
                {"role": "user", "content": prompt},
            ],
            "max_completion_tokens": self.config.max_completion_tokens,
            "temperature": 0,
            "n": 1,
            "reasoning_effort": "low",
            "include_reasoning": False,
            "response_format": {"type": "json_schema", "json_schema": {"name": "math_solution", "strict": True, "schema": schema}},
        }
        started = time.monotonic()
        response = await self._request("POST", CHAT_COMPLETIONS_URL, json_body=body)
        latency = (time.monotonic() - started) * 1000
        try:
            payload = response.json()
            choice = payload["choices"][0]
            raw = choice["message"]["content"]
            try:
                content = json.loads(raw)
            except (TypeError, json.JSONDecodeError):
                raise ProviderFailure("invalid_json", "Groq returned invalid structured JSON",
                                      http_status=response.status_code,
                                      diagnostics=_response_diagnostics(response)) from None
            if choice.get("finish_reason") != "stop":
                raise ValueError("incomplete completion")
            if payload.get("model", "").split(":")[0] != self.config.model:
                raise ValueError("unexpected model")
            if not isinstance(content, dict) or set(content) != set(schema["required"]):
                raise ValueError("incomplete output")
            raw_distractors = content.get("distractor_explanations")
            if not isinstance(raw_distractors, list) or len(raw_distractors) != 4:
                raise ProviderFailure(
                    "invalid_distractor_schema", "Generated distractor explanations did not contain four entries",
                    http_status=response.status_code,
                    diagnostics={"error_type": "invalid_distractor_schema", "error_param": "distractor_explanations"},
                )
            normalized_distractors: dict[str, str] = {}
            for entry in raw_distractors:
                if not isinstance(entry, dict) or set(entry) != {"option", "explanation"}:
                    raise ProviderFailure(
                        "invalid_distractor_schema", "Generated distractor entry had an invalid structure",
                        http_status=response.status_code,
                        diagnostics={"error_type": "invalid_distractor_schema", "error_param": "distractor_explanations"},
                    )
                label, explanation = entry.get("option"), entry.get("explanation")
                if label not in set("ABCDE") or label == correct_option or label in normalized_distractors or \
                        not isinstance(explanation, str) or not explanation.strip():
                    raise ProviderFailure(
                        "invalid_distractor_schema", "Generated distractor labels were missing, duplicated, or invalid",
                        http_status=response.status_code,
                        diagnostics={"error_type": "invalid_distractor_schema", "error_param": "distractor_explanations"},
                    )
                normalized_distractors[label] = explanation
            expected_distractors = set("ABCDE") - {correct_option}
            if set(normalized_distractors) != expected_distractors:
                raise ProviderFailure(
                    "invalid_distractor_schema", "Generated distractor labels did not match the incorrect options",
                    http_status=response.status_code,
                    diagnostics={"error_type": "invalid_distractor_schema", "error_param": "distractor_explanations"},
                )
            content["distractor_explanations"] = normalized_distractors
            usage_counts = response.extensions.get("math_lab_usage_tokens")
            if usage_counts is None:
                prompt_tokens = completion_tokens = None
            else:
                prompt_tokens, completion_tokens = usage_counts
        except (ValueError, KeyError, IndexError, TypeError):
            diagnostics = _response_diagnostics(response)
            diagnostics["error_type"] = "structured_contract"
            raise ProviderFailure("invalid_response", "Groq response was invalid or incomplete",
                                  http_status=response.status_code, diagnostics=diagnostics) from None
        # Replace conservative reservation with provider usage; budget ledger remains fail-closed.
        # The response itself is returned only to the local experiment, never to app routes.
        return ProviderResult(content, self.config.model, prompt_tokens, completion_tokens, latency,
                              _reported_rate_headers(response.headers))
