"""
Telemetria Real de IA, Cache Redis de Respostas LLM e Configurações Dinâmicas
de Roteamento (incluindo Modo Custo Externo Zero) — Olívio AI.
"""
from __future__ import annotations

import hashlib
import json
import os
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import httpx
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal

try:
    import redis.asyncio as aioredis
    HAS_REDIS = True
except ImportError:
    HAS_REDIS = False

DEFAULT_AI_SETTINGS: Dict[str, Any] = {
    "zero_external_cost_mode": False,
    "litellm_enabled": True,
    "redis_cache_enabled": True,
    "ollama_max_concurrency": 2,
}

_RUNTIME_SETTINGS_CACHE: Dict[str, Any] = dict(DEFAULT_AI_SETTINGS)
_RUNTIME_SETTINGS_TS: float = 0.0
_SCHEMA_READY: bool = False


async def ensure_ai_ops_schema(db: AsyncSession) -> None:
    global _SCHEMA_READY
    if _SCHEMA_READY:
        return
    stmts = [
        """
        CREATE TABLE IF NOT EXISTS ai_usage_telemetry (
            id UUID PRIMARY KEY,
            provider VARCHAR(40) NOT NULL,
            model VARCHAR(120) NOT NULL,
            task_type VARCHAR(60) NOT NULL DEFAULT 'general',
            prompt_tokens INTEGER NOT NULL DEFAULT 0,
            completion_tokens INTEGER NOT NULL DEFAULT 0,
            latency_ms INTEGER NOT NULL DEFAULT 0,
            cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
            status VARCHAR(20) NOT NULL DEFAULT 'ok',
            error_message TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS ai_runtime_settings (
            key VARCHAR(64) PRIMARY KEY,
            value_json JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
    ]
    for s in stmts:
        await db.execute(sa_text(s))
    await db.commit()
    _SCHEMA_READY = True


async def get_runtime_ai_settings(force_refresh: bool = False) -> Dict[str, Any]:
    global _RUNTIME_SETTINGS_TS
    now = time.monotonic()
    if not force_refresh and (now - _RUNTIME_SETTINGS_TS) < 20.0:
        return dict(_RUNTIME_SETTINGS_CACHE)
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ai_ops_schema(db)
            rows = (
                await db.execute(sa_text("SELECT key, value_json FROM ai_runtime_settings"))
            ).mappings().all()
            merged = dict(DEFAULT_AI_SETTINGS)
            for r in rows:
                merged[r["key"]] = r["value_json"]
            _RUNTIME_SETTINGS_CACHE.clear()
            _RUNTIME_SETTINGS_CACHE.update(merged)
            _RUNTIME_SETTINGS_TS = now
            return dict(_RUNTIME_SETTINGS_CACHE)
    except Exception:
        return dict(_RUNTIME_SETTINGS_CACHE)


async def update_runtime_ai_settings(db: AsyncSession, updates: Dict[str, Any]) -> Dict[str, Any]:
    await ensure_ai_ops_schema(db)
    for k, v in updates.items():
        if k not in DEFAULT_AI_SETTINGS:
            continue
        await db.execute(
            sa_text("""
                INSERT INTO ai_runtime_settings (key, value_json, updated_at)
                VALUES (:k, CAST(:v AS jsonb), NOW())
                ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = NOW()
            """),
            {"k": k, "v": json.dumps(v)},
        )
    await db.commit()
    return await get_runtime_ai_settings(force_refresh=True)


def _get_redis_client():
    if not HAS_REDIS:
        return None
    url = os.getenv("REDIS_URL") or getattr(settings, "REDIS_URL", None)
    if not url:
        return None
    return aioredis.from_url(url, decode_responses=True, socket_connect_timeout=1.5, socket_timeout=1.5)


def make_llm_cache_key(system_prompt: str, user_prompt: str, format_json: bool, task_type: str) -> str:
    raw = f"{task_type}|{int(format_json)}|{system_prompt.strip()}|{user_prompt.strip()}"
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    return f"olivio:ai_cache:v1:{digest}"


async def get_cached_llm_response(cache_key: str) -> Optional[str]:
    client = _get_redis_client()
    if not client:
        return None
    try:
        val = await client.get(cache_key)
        await client.aclose()
        return val
    except Exception:
        try:
            await client.aclose()
        except Exception:
            pass
        return None


async def set_cached_llm_response(cache_key: str, response_text: str, ttl_seconds: int = 86400) -> None:
    if not response_text or len(response_text) < 5:
        return
    client = _get_redis_client()
    if not client:
        return
    try:
        await client.setex(cache_key, ttl_seconds, response_text)
        await client.aclose()
    except Exception:
        try:
            await client.aclose()
        except Exception:
            pass


async def record_ai_telemetry(
    provider: str,
    model: str,
    task_type: str = "general",
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    latency_ms: int = 0,
    cache_hit: bool = False,
    status_val: str = "ok",
    error_message: Optional[str] = None,
) -> None:
    """Registra telemetria real em PostgreSQL de forma não-bloqueante/resiliente."""
    try:
        async with AsyncSessionLocal() as db:
            await ensure_ai_ops_schema(db)
            await db.execute(
                sa_text("""
                    INSERT INTO ai_usage_telemetry
                        (id, provider, model, task_type, prompt_tokens, completion_tokens,
                         latency_ms, cache_hit, status, error_message, created_at)
                    VALUES
                        (:id, :prov, :mod, :tt, :pt, :ct, :lat, :ch, :st, :err, :now)
                """),
                {
                    "id": str(uuid.uuid4()),
                    "prov": provider[:40],
                    "mod": model[:120],
                    "tt": task_type[:60],
                    "pt": int(prompt_tokens or 0),
                    "ct": int(completion_tokens or 0),
                    "lat": int(latency_ms or 0),
                    "ch": bool(cache_hit),
                    "st": status_val[:20],
                    "err": (error_message or "")[:300] or None,
                    "now": datetime.now(timezone.utc),
                },
            )
            await db.commit()
    except Exception:
        pass


async def probe_ai_infrastructure() -> Dict[str, Any]:
    """Verifica ao vivo o status do Ollama exclusivo, LiteLLM Proxy OSS, Redis e Gemini."""
    ollama_url = (os.getenv("CONCURSO_OLLAMA_BASE_URL") or "http://concurso-ollama:11434").rstrip("/")
    litellm_url = (os.getenv("LITELLM_BASE_URL") or "http://concurso-litellm:4000").rstrip("/")

    ollama_info: Dict[str, Any] = {"status": "offline", "models": [], "loaded_models": []}
    litellm_info: Dict[str, Any] = {"status": "offline", "url": litellm_url}
    redis_ok = False

    async with httpx.AsyncClient(timeout=3.0) as client:
        try:
            r_tags = await client.get(f"{ollama_url}/api/tags")
            if r_tags.status_code == 200:
                ollama_info["status"] = "online"
                ollama_info["models"] = [
                    {"name": m.get("name"), "size_mb": round((m.get("size") or 0) / (1024**2), 1)}
                    for m in (r_tags.json().get("models") or [])
                ]
            r_ps = await client.get(f"{ollama_url}/api/ps")
            if r_ps.status_code == 200:
                ollama_info["loaded_models"] = [
                    {"name": m.get("name"), "size_mb": round((m.get("size") or 0) / (1024**2), 1)}
                    for m in (r_ps.json().get("models") or [])
                ]
        except Exception as exc:
            ollama_info["error"] = str(exc)[:100]

        try:
            r_lite = await client.get(f"{litellm_url}/health/liveliness")
            if r_lite.status_code == 200:
                litellm_info["status"] = "online"
        except Exception:
            litellm_info["status"] = "offline"

    client_r = _get_redis_client()
    if client_r:
        try:
            redis_ok = bool(await client_r.ping())
            await client_r.aclose()
        except Exception:
            redis_ok = False

    gemini_configured = bool((os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip())
    groq_configured = bool((os.getenv("GROQ_API_KEY") or "").strip())
    cerebras_configured = bool((os.getenv("CEREBRAS_API_KEY") or "").strip())

    return {
        "ollama": ollama_info,
        "litellm": litellm_info,
        "redis_cache": {"status": "online" if redis_ok else "offline"},
        "providers_configured": {
            "gemini": gemini_configured,
            "groq": groq_configured,
            "cerebras": cerebras_configured,
        },
    }
