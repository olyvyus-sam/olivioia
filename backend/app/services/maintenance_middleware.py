"""Middleware server-side de enforcement do Modo de Manutenção Independente (Requisito P0).

Regras invioláveis:
1. NUNCA bloqueia /api/v1/auth/admin/*, /api/v1/admin/*, /api/v1/health*, /api/v1/subscriptions/webhooks/*.
2. Quando apenas `landing_page` está ativo, NENHUMA rota de API de estudantes, sessões,
   simulados, Tutor Virtual, IA, assinaturas ou webhooks é bloqueada.
3. Retorna HTTP 503 Service Unavailable + Cache-Control: no-store + Retry-After (quando confiável).
"""

from __future__ import annotations

from typing import Optional, Tuple

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.database import AsyncSessionLocal
from app.services.maintenance_service import get_public_maintenance_snapshot

ALWAYS_ALLOWED_PREFIXES: Tuple[str, ...] = (
    "/api/v1/auth/admin",
    "/api/v1/admin",
    "/api/v1/health",
    "/api/v1/subscriptions/webhooks",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/api/v1/openapi.json",
    "/api/v1/docs",
)

STUDENT_AREA_API_PREFIXES: Tuple[str, ...] = (
    "/api/v1/study-plans",
    "/api/v1/study-sessions",
    "/api/v1/questions",
    "/api/v1/error-notebook",
    "/api/v1/simulated-exams",
    "/api/v1/flashcards",
    "/api/v1/summaries",
    "/api/v1/rag",
    "/api/v1/agents",
    "/api/v1/essays",
    "/api/v1/lei-seca",
    "/api/v1/vade-mecum",
    "/api/v1/analytics",
    "/api/v1/audio",
    "/api/v1/context",
    "/api/v1/journey",
    "/api/v1/documents",
    "/api/v1/bancas",
    "/api/v1/banca-dna",
    "/api/v1/intelligence",
    "/api/v1/ssot",
    "/api/v1/question-gateway",
    "/api/v1/exams",
)

FEATURE_PREFIX_MAP: Tuple[Tuple[str, Tuple[str, ...]], ...] = (
    ("feature_tutor", ("/api/v1/rag", "/api/v1/agents")),
    ("feature_question_gen", ("/api/v1/questions/generate", "/api/v1/banca-dna/generate", "/api/v1/question-gateway/generate")),
    ("feature_simulated_exams", ("/api/v1/simulated-exams",)),
    ("feature_notice_pipeline", ("/api/v1/catalog/upload", "/api/v1/catalog/ingest", "/api/v1/ssot/ingest", "/api/v1/documents/upload")),
    ("feature_payments", ("/api/v1/subscriptions/checkout", "/api/v1/subscriptions/pix", "/api/v1/subscriptions/subscribe")),
)


def _match_blocking_scope(path: str, method: str, active_scopes: set[str]) -> Optional[str]:
    if not active_scopes:
        return None

    # Nunca bloquear root, health, console admin (inclusive subrotas /admin/ e /ai-ops) ou webhooks financeiros
    if (
        path == "/"
        or any(path.startswith(prefix) for prefix in ALWAYS_ALLOWED_PREFIXES)
        or "/admin/" in path
        or path.endswith("/admin")
        or path.startswith("/api/v1/ai-ops")
    ):
        return None

    # 1. Manutenção Geral (bloqueia todas as rotas não-isentas)
    if "global_system" in active_scopes:
        return "global_system"

    # 2. Novos cadastros (bloqueia registro)
    if "new_signups" in active_scopes and method.upper() == "POST" and path.rstrip("/") == "/api/v1/auth/register":
        return "new_signups"

    # 3. Contratação de assinaturas (preserva webhooks e consultas de status/planos)
    if "subscriptions" in active_scopes and method.upper() == "POST":
        if any(
            path.startswith(p)
            for p in (
                "/api/v1/subscriptions/checkout",
                "/api/v1/subscriptions/subscribe",
                "/api/v1/subscriptions/pix",
                "/api/v1/contracts/accept",
            )
        ):
            return "subscriptions"

    # 4. Área do estudante (preserva auth/login admin e webhooks)
    if "student_area" in active_scopes:
        if any(path.startswith(prefix) for prefix in STUDENT_AREA_API_PREFIXES):
            return "student_area"

    # 5. Funcionalidades específicas
    for scope_key, prefixes in FEATURE_PREFIX_MAP:
        if scope_key in active_scopes and any(path.startswith(prefix) for prefix in prefixes):
            return scope_key

    # IMPORTANTE: `landing_page` NUNCA bloqueia rotas de API de estudantes, IA, assinaturas ou webhooks!
    return None


class MaintenanceEnforcementMiddleware(BaseHTTPMiddleware):
    """Aplica manutenção no servidor (HTTP 503 + Retry-After) antes de atingir os endpoints."""

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if (
            path == "/"
            or any(path.startswith(prefix) for prefix in ALWAYS_ALLOWED_PREFIXES)
            or "/admin/" in path
            or path.endswith("/admin")
            or path.startswith("/api/v1/ai-ops")
        ):
            return await call_next(request)

        try:
            async with AsyncSessionLocal() as db:
                snapshot = await get_public_maintenance_snapshot(db, use_cache=True)
        except Exception:
            # Em caso de erro transitório ao consultar manutenção, não derruba o tráfego autenticado
            return await call_next(request)

        active_set = set(snapshot.get("active_scopes") or [])
        blocking_scope_key = _match_blocking_scope(path, request.method, active_set)
        if not blocking_scope_key:
            return await call_next(request)

        scope_info = (snapshot.get("scopes") or {}).get(blocking_scope_key, {})
        headers = {"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"}
        retry_after = scope_info.get("retry_after_seconds")
        if isinstance(retry_after, int) and retry_after > 0:
            headers["Retry-After"] = str(retry_after)

        return JSONResponse(
            status_code=503,
            headers=headers,
            content={
                "code": "MAINTENANCE_ACTIVE",
                "scope_key": blocking_scope_key,
                "label": scope_info.get("label") or blocking_scope_key,
                "title": scope_info.get("title") or "Serviço em manutenção",
                "detail": scope_info.get("message") or "Serviço temporariamente em manutenção programada.",
                "estimated_return_at": scope_info.get("estimated_return_at"),
                "retry_after_seconds": retry_after,
            },
        )
