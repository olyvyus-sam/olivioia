"""Rate limiter por provedor, coalescência de requisições e cache temporário governado."""

from __future__ import annotations

import asyncio
import hashlib
import json
import time
from collections import deque
from dataclasses import dataclass
from typing import Any, Awaitable, Callable, Deque, Dict, Optional, Tuple


class RateLimitExceededError(RuntimeError):
    def __init__(self, provider_code: str, limit_per_min: int):
        super().__init__(f"Limite de requisições atingido para {provider_code} ({limit_per_min}/min).")
        self.provider_code = provider_code
        self.limit_per_min = limit_per_min


@dataclass
class _CacheEntry:
    value: Any
    expires_at: float
    created_at: float


class ProviderRateLimiterAndCache:
    """Controla janelas de taxa por provedor, coalescência in-flight e cache com TTL individualizado."""

    def __init__(self) -> None:
        self._windows: Dict[str, Deque[float]] = {}
        self._cache: Dict[str, _CacheEntry] = {}
        self._inflight: Dict[str, asyncio.Future[Any]] = {}
        self._lock = asyncio.Lock()

    def make_cache_key(self, provider_code: str, tool_name: str, params: Dict[str, Any]) -> str:
        canonical = json.dumps(
            {"p": provider_code, "t": tool_name, "a": params},
            sort_keys=True,
            ensure_ascii=False,
        )
        return hashlib.sha256(canonical.encode("utf-8")).hexdigest()

    def get_cached(self, key: str) -> Optional[Any]:
        entry = self._cache.get(key)
        if not entry:
            return None
        if time.monotonic() >= entry.expires_at:
            self._cache.pop(key, None)
            return None
        return entry.value

    def set_cached(self, key: str, value: Any, ttl_seconds: int) -> None:
        if ttl_seconds <= 0:
            return
        now = time.monotonic()
        self._cache[key] = _CacheEntry(value=value, expires_at=now + ttl_seconds, created_at=now)

    def purge_provider_cache(self, provider_code: Optional[str] = None) -> int:
        # Como as chaves são SHA-256, expurgo limpo remove todas as entradas (ou expiradas)
        removed = len(self._cache)
        self._cache.clear()
        return removed

    def check_rate_limit(self, provider_code: str, limit_per_min: int) -> None:
        now = time.monotonic()
        window = self._windows.setdefault(provider_code, deque())
        cutoff = now - 60.0
        while window and window[0] < cutoff:
            window.popleft()
        if len(window) >= max(1, limit_per_min):
            raise RateLimitExceededError(provider_code, limit_per_min)
        window.append(now)

    async def execute_coalesced(
        self,
        *,
        provider_code: str,
        tool_name: str,
        params: Dict[str, Any],
        ttl_seconds: int,
        limit_per_min: int,
        fetcher: Callable[[], Awaitable[Any]],
        bypass_cache: bool = False,
    ) -> Tuple[Any, bool]:
        """Executa chamada com cache autorizado + coalescência de consultas idênticas em voo."""
        key = self.make_cache_key(provider_code, tool_name, params)
        if not bypass_cache:
            cached = self.get_cached(key)
            if cached is not None:
                return cached, True

        async with self._lock:
            if not bypass_cache:
                cached = self.get_cached(key)
                if cached is not None:
                    return cached, True
            existing_future = self._inflight.get(key)
            if existing_future is not None:
                is_owner = False
                fut = existing_future
            else:
                self.check_rate_limit(provider_code, limit_per_min)
                fut = asyncio.get_running_loop().create_future()
                self._inflight[key] = fut
                is_owner = True

        if not is_owner:
            return await fut, True

        try:
            result = await fetcher()
            if ttl_seconds > 0:
                self.set_cached(key, result, ttl_seconds)
            if not fut.done():
                fut.set_result(result)
            return result, False
        except Exception as exc:
            if not fut.done():
                fut.set_exception(exc)
                fut.exception()  # evita warning Future exception was never retrieved
            raise
        finally:
            async with self._lock:
                self._inflight.pop(key, None)


rate_limiter_cache = ProviderRateLimiterAndCache()
