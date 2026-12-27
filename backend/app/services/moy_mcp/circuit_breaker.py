"""Circuit breaker por provedor do MOY MCP Intelligence Gateway."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


class CircuitBreakerOpenError(RuntimeError):
    def __init__(self, provider_code: str, retry_after_seconds: float):
        super().__init__(
            f"Circuit breaker OPEN para provedor '{provider_code}'. "
            f"Nova tentativa automática em {retry_after_seconds:.1f}s."
        )
        self.provider_code = provider_code
        self.retry_after_seconds = retry_after_seconds


@dataclass
class ProviderCircuitState:
    state: str = "CLOSED"  # CLOSED | OPEN | HALF_OPEN
    consecutive_failures: int = 0
    opened_at_mono: Optional[float] = None
    opened_at_utc: Optional[datetime] = None
    last_error: Optional[str] = None
    failure_history: List[Dict[str, Any]] = field(default_factory=list)


class CircuitBreakerRegistry:
    """Gerencia estados de circuit breaker independentes por provedor."""

    def __init__(self, failure_threshold: int = 4, cooldown_seconds: float = 45.0) -> None:
        self.failure_threshold = failure_threshold
        self.cooldown_seconds = cooldown_seconds
        self._states: Dict[str, ProviderCircuitState] = {}

    def get(self, provider_code: str) -> ProviderCircuitState:
        return self._states.setdefault(provider_code, ProviderCircuitState())

    def before_request(self, provider_code: str) -> None:
        st = self.get(provider_code)
        if st.state == "OPEN" and st.opened_at_mono is not None:
            elapsed = time.monotonic() - st.opened_at_mono
            if elapsed >= self.cooldown_seconds:
                st.state = "HALF_OPEN"
            else:
                raise CircuitBreakerOpenError(provider_code, self.cooldown_seconds - elapsed)

    def record_success(self, provider_code: str) -> ProviderCircuitState:
        st = self.get(provider_code)
        st.state = "CLOSED"
        st.consecutive_failures = 0
        st.opened_at_mono = None
        st.opened_at_utc = None
        return st

    def record_failure(self, provider_code: str, error_summary: str) -> ProviderCircuitState:
        st = self.get(provider_code)
        st.consecutive_failures += 1
        st.last_error = error_summary[:300]
        st.failure_history.append(
            {
                "at": datetime.now(timezone.utc).isoformat(),
                "error": st.last_error,
            }
        )
        if len(st.failure_history) > 20:
            st.failure_history = st.failure_history[-20:]

        if st.consecutive_failures >= self.failure_threshold or st.state == "HALF_OPEN":
            st.state = "OPEN"
            st.opened_at_mono = time.monotonic()
            st.opened_at_utc = datetime.now(timezone.utc)
        return st

    def reset(self, provider_code: str) -> ProviderCircuitState:
        st = ProviderCircuitState()
        self._states[provider_code] = st
        return st


circuit_breaker_registry = CircuitBreakerRegistry()
