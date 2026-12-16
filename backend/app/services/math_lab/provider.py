"""Restricted GroqCloud adapter for the isolated MATH-01 experiment."""
from __future__ import annotations

import json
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
    def __init__(self, code: str, message: str, *, retry_after: float | None = None):
        super().__init__(message)
        self.code = code
        self.retry_after = retry_after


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
    "ratelimit-limit", "ratelimit-remaining", "ratelimit-reset", "ratelimit-policy", )


def _reported_rate_headers(headers: httpx.Headers) -> dict[str, str]:
    allowed = {name.lower() for name in _SAFE_LIMIT_HEADERS}
    return {name.lower(): value for name, value in headers.items()
            if name.lower() in allowed or (name.lower().startswith("x-") and "ratelimit" in name.lower())}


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
        try:
            response = await self._client.request(
                method, url, headers={"Authorization": f"Bearer {self._api_key}"}, json=json_body
            )
            http_status = response.status_code
            if response.status_code == 402:
                self.ledger.block_after_payment_required()
                status = "http_402"
                raise ProviderFailure("payment_required", "HTTP 402: lab stopped for this UTC day")
            if response.status_code == 429:
                status = "http_429"
                try:
                    retry_after = max(0.0, float(response.headers.get("retry-after", "0")))
                except ValueError:
                    retry_after = None
                raise ProviderFailure("rate_limited", "HTTP 429: request stopped; no automatic retry",
                                      retry_after=retry_after)
            if response.status_code == 401:
                status = "http_401"
                raise ProviderFailure("authentication", "Groq authentication was rejected")
            if response.status_code == 403:
                status = "http_403"
                raise ProviderFailure("permission", "Groq denied access to the requested model")
            if response.is_error:
                status = f"http_{response.status_code}"
                raise ProviderFailure("provider_error", f"Groq returned HTTP {response.status_code}")
            try:
                decoded = response.json()
            except (ValueError, json.JSONDecodeError):
                status = "invalid_json"
                raise ProviderFailure("invalid_json", "Groq returned invalid JSON") from None
            usage = decoded.get("usage") if isinstance(decoded, dict) else None
            if isinstance(usage, dict) and method == "POST":
                try:
                    actual_tokens = int(usage["prompt_tokens"]) + int(usage["completion_tokens"])
                except (KeyError, TypeError, ValueError):
                    status = "invalid_usage"
                    raise ProviderFailure("invalid_response", "Groq usage metadata was invalid") from None
            status = "success"
            return response
        except httpx.TimeoutException:
            status = "timeout"
            raise ProviderFailure("timeout", "Groq request timed out") from None
        except httpx.RequestError:
            status = "network_error"
            raise ProviderFailure("network", "Groq request failed; details suppressed") from None
        finally:
            elapsed = (time.monotonic() - started) * 1000
            self.ledger.finish(reservation, status=status, http_status=http_status,
                               actual_tokens=actual_tokens, latency_ms=elapsed, retry_after=retry_after)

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

    async def generate(self, prompt: str) -> ProviderResult:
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
                "distractor_explanations": {"type": "object", "additionalProperties": {"type": "string"}},
                "common_errors": {"type": "array", "items": {"type": "string"}},
            },
        }
        body = {
            "model": self.config.model,
            "messages": [
                {"role": "system", "content": (
                    "Responda em português brasileiro. Apresente resolução didática verificável, "
                    "não raciocínio interno privado. Retorne somente o JSON solicitado."
                )},
                {"role": "user", "content": prompt},
            ],
            "max_completion_tokens": self.config.max_completion_tokens,
            "temperature": 0,
            "n": 1,
            "store": False,
            "reasoning_effort": "low",
            "reasoning_format": "hidden",
            "response_format": {"type": "json_schema", "json_schema": {"name": "math_solution", "strict": True, "schema": schema}},
        }
        started = time.monotonic()
        response = await self._request("POST", CHAT_COMPLETIONS_URL, json_body=body)
        latency = (time.monotonic() - started) * 1000
        try:
            payload = response.json()
            choice = payload["choices"][0]
            raw = choice["message"]["content"]
            content = json.loads(raw)
            usage = payload["usage"]
            if choice.get("finish_reason") != "stop":
                raise ValueError("incomplete completion")
            if payload.get("model", "").split(":")[0] != self.config.model:
                raise ValueError("unexpected model")
            if not isinstance(content, dict) or set(content) != set(schema["required"]):
                raise ValueError("incomplete output")
            prompt_tokens = int(usage["prompt_tokens"])
            completion_tokens = int(usage["completion_tokens"])
            if prompt_tokens < 0 or completion_tokens < 0:
                raise ValueError("invalid token count")
        except (ValueError, KeyError, IndexError, TypeError):
            raise ProviderFailure("invalid_response", "Groq response was invalid or incomplete") from None
        # Replace conservative reservation with provider usage; budget ledger remains fail-closed.
        # The response itself is returned only to the local experiment, never to app routes.
        return ProviderResult(content, self.config.model, prompt_tokens, completion_tokens, latency,
                              _reported_rate_headers(response.headers))
