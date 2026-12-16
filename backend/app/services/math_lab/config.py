"""Fail-closed settings for the temporary GroqCloud math lab."""
from __future__ import annotations

import os
import tempfile
from dataclasses import dataclass
from pathlib import Path


MODEL_ID = "openai/gpt-oss-120b"
CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions"
MODELS_URL = "https://api.groq.com/openai/v1/models"
ALLOWED_MODELS = frozenset({MODEL_ID})


class MathLabPolicyError(RuntimeError):
    """Local policy rejected an experimental request before network access."""


def _read_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    normalized = raw.strip().lower()
    if normalized not in {"true", "false"}:
        raise MathLabPolicyError(f"Invalid boolean setting: {name}")
    return normalized == "true"


def _read_int(name: str, default: int, *, lower: int, upper: int) -> int:
    raw = os.getenv(name)
    try:
        value = default if raw is None else int(raw)
    except ValueError as exc:
        raise MathLabPolicyError(f"Invalid integer setting: {name}") from exc
    if not lower <= value <= upper:
        raise MathLabPolicyError(f"Setting outside allowed range: {name}")
    return value


@dataclass(frozen=True)
class GroqMathLabConfig:
    enabled: bool = False
    model: str = MODEL_ID
    timeout_seconds: int = 45
    max_requests_per_minute: int = 2
    max_requests_per_day: int = 50
    max_tokens_per_minute: int = 8_000
    max_tokens_per_day: int = 100_000
    max_requests_per_run: int = 25
    max_completion_tokens: int = 1_600
    allow_paid: bool = False
    ledger_path: Path = Path(tempfile.gettempdir()) / f"moy-math-groq-lab-{os.getuid()}" / "usage.sqlite3"

    @classmethod
    def from_env(cls) -> "GroqMathLabConfig":
        configured_model = os.getenv("MOY_GROQ_MODEL", MODEL_ID).strip()
        if configured_model not in ALLOWED_MODELS:
            raise MathLabPolicyError("Model is not in the experimental allowlist")
        allow_paid = _read_bool("MOY_GROQ_ALLOW_PAID", False)
        if allow_paid:
            raise MathLabPolicyError("Paid provider usage is prohibited by this lab")

        default_path = Path(tempfile.gettempdir()) / f"moy-math-groq-lab-{os.getuid()}" / "usage.sqlite3"
        return cls(
            enabled=_read_bool("MOY_GROQ_ENABLED", False),
            model=configured_model,
            timeout_seconds=_read_int("MOY_GROQ_TIMEOUT_SECONDS", 45, lower=1, upper=45),
            max_requests_per_minute=_read_int("MOY_GROQ_MAX_REQUESTS_PER_MINUTE", 2, lower=1, upper=10),
            max_requests_per_day=_read_int("MOY_GROQ_MAX_REQUESTS_PER_DAY", 50, lower=1, upper=50),
            max_tokens_per_minute=_read_int("MOY_GROQ_MAX_TOKENS_PER_MINUTE", 8_000, lower=1, upper=8_000),
            max_tokens_per_day=_read_int("MOY_GROQ_MAX_TOKENS_PER_DAY", 100_000, lower=1, upper=100_000),
            max_requests_per_run=_read_int("MOY_GROQ_MAX_REQUESTS_PER_RUN", 25, lower=1, upper=25),
            max_completion_tokens=_read_int("MOY_GROQ_MAX_COMPLETION_TOKENS", 1_600, lower=64, upper=2_048),
            allow_paid=False,
            ledger_path=default_path,
        )

    def validate_static(self) -> None:
        if not self.enabled:
            raise MathLabPolicyError("Groq lab is disabled; set MOY_GROQ_ENABLED=true for an explicit run")
        if self.allow_paid:
            raise MathLabPolicyError("Paid provider usage is prohibited by this lab")
        if self.model not in ALLOWED_MODELS:
            raise MathLabPolicyError("Model is not in the experimental allowlist")
        bounded = (
            (self.timeout_seconds, 1, 45),
            (self.max_requests_per_minute, 1, 10),
            (self.max_requests_per_day, 1, 50),
            (self.max_tokens_per_minute, 1, 8_000),
            (self.max_tokens_per_day, 1, 100_000),
            (self.max_requests_per_run, 1, 25),
            (self.max_completion_tokens, 64, 2_048),
        )
        if any(not low <= value <= high for value, low, high in bounded):
            raise MathLabPolicyError("A configured laboratory limit is outside the approved range")

    def validate_for_run(self, *, free_tier_confirmed: bool) -> None:
        self.validate_static()
        if not free_tier_confirmed:
            raise MathLabPolicyError("Free-tier confirmation is required before network access")
