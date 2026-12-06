"""
Middleware de Segurança HTTP (Headers OWASP) e Rate-Limiting em Redis (Anti-Brute-Force
e Anti-Abuso de IA) — Olívio AI.
"""
from __future__ import annotations

import os
from typing import Optional, Tuple

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

try:
    import redis.asyncio as aioredis
    HAS_REDIS = True
except ImportError:
    HAS_REDIS = False

_REDIS_URL = os.getenv("REDIS_URL", "")
_REDIS_CLIENT: Optional["aioredis.Redis"] = None


def _get_redis_client():
    global _REDIS_CLIENT
    if not HAS_REDIS or not _REDIS_URL:
        return None
    if _REDIS_CLIENT is None:
        _REDIS_CLIENT = aioredis.from_url(
            _REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=1.0,
            socket_timeout=1.0,
            max_connections=32,
        )
    return _REDIS_CLIENT


def _extract_client_ip(request: Request) -> str:
    from app.services.fraud_risk_engine import extract_trusted_client_ip
    return extract_trusted_client_ip(request)


def _rate_limit_rule_for_path(path: str, method: str) -> Tuple[str, int, int]:
    """Retorna (bucket, max_requests, window_seconds) ou ('', 0, 0) se sem limite estrito."""
    if method in ("GET", "HEAD", "OPTIONS"):
        return "", 0, 0
    if path.startswith("/api/v1/auth/resend-verification"):
        return "email_verify_resend", 3, 600
    if path.startswith("/api/v1/auth/verify-email"):
        return "email_verify_confirm", 10, 60
    if path.startswith("/api/v1/auth/forgot-password") or path.startswith("/api/v1/auth/reset-password"):
        return "auth_reset", 5, 60
    if path.startswith("/api/v1/auth/login") or path.startswith("/api/v1/auth/register"):
        return "auth_strict", 12, 60
    if path.startswith("/api/v1/contact"):
        return "contact_write", 5, 60
    if path.startswith("/api/v1/subscriptions") and not path.startswith("/api/v1/subscriptions/webhooks"):
        return "sub_write", 15, 60
    if path.startswith("/api/v1/audio-summary"):
        return "audio_write", 15, 60
    if any(
        path.startswith(p)
        for p in (
            "/api/v1/rag",
            "/api/v1/essays",
            "/api/v1/questions",
            "/api/v1/summaries",
            "/api/v1/journey/ingest-",
        )
    ):
        return "ai_write", 30, 60
    return "", 0, 0


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        bucket, limit, window = _rate_limit_rule_for_path(request.url.path, request.method)
        client = _get_redis_client() if bucket else None
        if bucket and client is not None:
            ip = _extract_client_ip(request)
            r_key = f"olivio:rl:{bucket}:{ip}"
            try:
                count = await client.incr(r_key)
                if count == 1:
                    await client.expire(r_key, window)
                if count > limit:
                    return JSONResponse(
                        status_code=429,
                        content={
                            "detail": "Muitas requisições em pouco tempo. Aguarde alguns segundos e tente novamente."
                        },
                        headers={"Retry-After": str(window)},
                    )
            except Exception:
                pass

        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(self), geolocation=()")
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
        return response
