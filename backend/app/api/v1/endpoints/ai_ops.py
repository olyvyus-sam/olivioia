"""
Endpoints Administrativos da Central de IA, Roteamento, Telemetria e Benchmarks — Moy IA.
"""
from __future__ import annotations

import time
from typing import Annotated, Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.admin_rbac import require_admin_user
from app.core.database import get_db
from app.models.user import User, UserRoleEnum
from app.services.ai_telemetry import (
    ensure_ai_ops_schema,
    get_runtime_ai_settings,
    probe_ai_infrastructure,
    update_runtime_ai_settings,
)
from app.services.ollama_client import ollama_client

router = APIRouter()


def _require_admin(user: User) -> None:
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role_str != "admin" and user.role != UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores autorizados.",
        )


class AiSettingsUpdateRequest(BaseModel):
    zero_external_cost_mode: Optional[bool] = None
    litellm_enabled: Optional[bool] = None
    redis_cache_enabled: Optional[bool] = None
    ollama_max_concurrency: Optional[int] = Field(default=None, ge=1, le=4)


@router.get("/dashboard")
async def get_ai_ops_dashboard(
    current_user: Annotated[User, Depends(require_admin_user("ai:read"))],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Retorna status ao vivo da infraestrutura de IA, telemetria real e configurações dinâmicas."""
    _require_admin(current_user)
    await ensure_ai_ops_schema(db)

    infra = await probe_ai_infrastructure()
    runtime_settings = await get_runtime_ai_settings(force_refresh=True)

    summary = (
        await db.execute(
            sa_text("""
                SELECT
                    COUNT(*) AS total_requests,
                    COUNT(*) FILTER (WHERE cache_hit = TRUE) AS cache_hits,
                    COUNT(*) FILTER (WHERE status != 'ok') AS error_count,
                    COALESCE(SUM(prompt_tokens), 0) AS total_prompt_tokens,
                    COALESCE(SUM(completion_tokens), 0) AS total_completion_tokens,
                    COALESCE(ROUND(AVG(latency_ms)), 0) AS avg_latency_ms
                FROM ai_usage_telemetry
                WHERE created_at >= NOW() - INTERVAL '30 days'
            """)
        )
    ).mappings().first()

    by_provider = (
        await db.execute(
            sa_text("""
                SELECT
                    provider,
                    COUNT(*) AS requests,
                    COALESCE(SUM(prompt_tokens + completion_tokens), 0) AS total_tokens,
                    COALESCE(ROUND(AVG(latency_ms)), 0) AS avg_latency_ms
                FROM ai_usage_telemetry
                WHERE created_at >= NOW() - INTERVAL '30 days'
                GROUP BY provider
                ORDER BY requests DESC
            """)
        )
    ).mappings().all()

    total_req = int(summary["total_requests"] or 0)
    cache_hits = int(summary["cache_hits"] or 0)
    cache_hit_rate = round((cache_hits / total_req) * 100, 1) if total_req > 0 else 0.0

    return {
        "infrastructure": infra,
        "settings": runtime_settings,
        "telemetry_30d": {
            "total_requests": total_req,
            "cache_hits": cache_hits,
            "cache_hit_rate_percent": cache_hit_rate,
            "error_count": int(summary["error_count"] or 0),
            "total_prompt_tokens": int(summary["total_prompt_tokens"] or 0),
            "total_completion_tokens": int(summary["total_completion_tokens"] or 0),
            "avg_latency_ms": int(summary["avg_latency_ms"] or 0),
        },
        "by_provider": [
            {
                "provider": r["provider"],
                "requests": int(r["requests"] or 0),
                "total_tokens": int(r["total_tokens"] or 0),
                "avg_latency_ms": int(r["avg_latency_ms"] or 0),
            }
            for r in by_provider
        ],
    }


@router.put("/settings")
async def put_ai_ops_settings(
    body: AiSettingsUpdateRequest,
    current_user: Annotated[User, Depends(require_admin_user("ai:write"))],
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Atualiza em tempo real as regras operacionais do roteador de IA (ex.: Modo Custo Zero)."""
    _require_admin(current_user)
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    updated = await update_runtime_ai_settings(db, updates)
    return {"updated": True, "settings": updated}


@router.post("/benchmark-quick")
async def run_quick_controlled_benchmark(
    current_user: Annotated[User, Depends(require_admin_user("ai:write"))],
) -> Dict[str, Any]:
    """Executa 1 teste controlado e leve comparando Ollama local vs provedor cloud em JSON estrito."""
    _require_admin(current_user)
    sys_p = "Responda APENAS em JSON válido com as chaves: disciplina, assunto, dificuldade."
    usr_p = "Classifique a questão de concurso: 'Nos termos do art. 37 da Constituição Federal, a administração pública obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência.'"

    results = {}
    for label, prefer_local in [("ollama_local", True), ("cloud_route", False)]:
        t0 = time.monotonic()
        resp = await ollama_client.generate_chat_response(
            user_prompt=usr_p,
            system_prompt=sys_p,
            temperature=0.0,
            format_json=True,
            num_predict=180,
            task_type=f"benchmark_{label}",
            prefer_local=prefer_local,
        )
        ms = int((time.monotonic() - t0) * 1000)
        results[label] = {
            "latency_ms": ms,
            "preview": (resp or "")[:240],
        }
    return {"benchmark": results}
