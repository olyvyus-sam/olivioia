"""Serviço persistente de Controle Independente do Modo de Manutenção (Requisito P0).

- Persistência primária em PostgreSQL (maintenance_scopes + maintenance_history).
- Cache distribuído em Redis (invalidado imediatamente a cada alteração) para baixa latência
  e consistência entre instâncias, com fallback automático ao PostgreSQL.
- Suporte a ativação imediata, desativação, agendamento início/término, previsão de retorno,
  justificativa obrigatória, histórico auditável e invalidação de cache Cloudflare.
"""

from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
import redis.asyncio as aioredis
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.admin_audit import AdminAuditLog
from app.models.control_center import MaintenanceHistory, MaintenanceScopeState
from app.models.user import User

REDIS_CACHE_KEY = "moy:maintenance:snapshot:v1"
REDIS_CACHE_TTL_SECONDS = 15

# Catálogo oficial de escopos independentes (Adendo Obrigatório P0 + Módulo 18)
DEFAULT_MAINTENANCE_SCOPES: List[Dict[str, str]] = [
    {
        "scope_key": "landing_page",
        "label": "Landing Page Institucional (moy.ia.br)",
        "category": "public",
        "description": "Coloca exclusivamente a Landing Page institucional em manutenção, preservando 100% da área do estudante, sessões autenticadas, IA, simulados, webhooks e console /gestao.",
        "title": "Estamos atualizando a página inicial da MOY",
        "message": "A página institucional da MOY está passando por uma manutenção rápida. Se você já é estudante, sua área de estudos continua operando normalmente.",
    },
    {
        "scope_key": "student_area",
        "label": "Área do Estudante",
        "category": "student",
        "description": "Suspende temporariamente o acesso à área logada de estudos, preservando a Landing Page, webhooks financeiros e o console administrativo.",
        "title": "Área do estudante em manutenção",
        "message": "Estamos realizando melhorias na área de estudos da MOY. Seus dados e progresso estão seguros e o acesso voltará em breve.",
    },
    {
        "scope_key": "new_signups",
        "label": "Novos Cadastros",
        "category": "commerce",
        "description": "Suspende temporariamente a criação de novas contas de estudantes sem afetar usuários já cadastrados.",
        "title": "Novos cadastros temporariamente pausados",
        "message": "Os novos cadastros estão em manutenção programada. Se você já possui conta na MOY, faça login normalmente.",
    },
    {
        "scope_key": "subscriptions",
        "label": "Contratação de Assinaturas",
        "category": "commerce",
        "description": "Suspende novas contratações/checkouts de planos preservando assinaturas vigentes e o recebimento de webhooks financeiros.",
        "title": "Contratação de planos em manutenção",
        "message": "O checkout de novas assinaturas está em manutenção programada. Assinantes ativos continuam com acesso integral.",
    },
    {
        "scope_key": "feature_tutor",
        "label": "Funcionalidade: Tutor Virtual (IA)",
        "category": "feature",
        "description": "Suspende temporariamente apenas o Tutor Virtual e consultas RAG sem interromper o restante da plataforma.",
        "title": "Tutor Virtual em manutenção",
        "message": "O Tutor Virtual da MOY está passando por atualização técnica. Demais ferramentas de estudo permanecem disponíveis.",
    },
    {
        "scope_key": "feature_question_gen",
        "label": "Funcionalidade: Geração de Questões (IA)",
        "category": "feature",
        "description": "Suspende temporariamente a geração de novas questões inéditas por IA preservando o banco já existente.",
        "title": "Geração de questões em manutenção",
        "message": "A geração de novas questões por IA está temporariamente pausada para manutenção. O banco de questões existente continua disponível.",
    },
    {
        "scope_key": "feature_simulated_exams",
        "label": "Funcionalidade: Simulados Cronometrados",
        "category": "feature",
        "description": "Suspende temporariamente a criação/execução de simulados cronometrados.",
        "title": "Simulados em manutenção",
        "message": "O módulo de simulados cronometrados está em manutenção programada. Volte em instantes.",
    },
    {
        "scope_key": "feature_notice_pipeline",
        "label": "Funcionalidade: Processamento de Editais",
        "category": "feature",
        "description": "Pausa temporariamente a ingestão e processamento automático de novos editais.",
        "title": "Processamento de editais em manutenção",
        "message": "O processamento de novos editais está temporariamente pausado para manutenção técnica.",
    },
    {
        "scope_key": "feature_payments",
        "label": "Funcionalidade: Pagamentos / Checkout",
        "category": "feature",
        "description": "Pausa criação de novas cobranças mantendo webhooks financeiros e reconciliação ativos.",
        "title": "Pagamentos em manutenção",
        "message": "O processamento de novos pagamentos está temporariamente em manutenção. Assinaturas vigentes não são afetadas.",
    },
    {
        "scope_key": "global_system",
        "label": "Sistema Geral (Manutenção Total)",
        "category": "global",
        "description": "Coloca toda a plataforma pública e área do estudante em manutenção. Nunca bloqueia /gestao nem webhooks financeiros. Exige confirmação reforçada.",
        "title": "MOY em manutenção programada",
        "message": "Estamos realizando uma manutenção programada na plataforma MOY para elevar a estabilidade e o desempenho. Em breve estaremos de volta.",
    },
]

VALID_SCOPE_KEYS = frozenset(item["scope_key"] for item in DEFAULT_MAINTENANCE_SCOPES)
SCOPE_META_MAP = {item["scope_key"]: item for item in DEFAULT_MAINTENANCE_SCOPES}


def _to_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_scope_effective_state(
    row: MaintenanceScopeState, now: Optional[datetime] = None
) -> Dict[str, Any]:
    """Calcula estado efetivo (imediato ou agendado) e Retry-After confiável."""
    ref_now = _to_utc(now) or datetime.now(timezone.utc)
    sched_start = _to_utc(row.scheduled_start_at)
    sched_end = _to_utc(row.scheduled_end_at)
    est_return = _to_utc(row.estimated_return_at)

    scheduled_active = False
    scheduled_upcoming = False
    if sched_start is not None:
        if sched_end is None:
            scheduled_active = ref_now >= sched_start
            scheduled_upcoming = ref_now < sched_start
        else:
            scheduled_active = sched_start <= ref_now < sched_end
            scheduled_upcoming = ref_now < sched_start

    effective_enabled = bool(row.enabled) or scheduled_active

    # Retry-After somente quando há previsão confiável no futuro
    retry_after_seconds: Optional[int] = None
    target_return = est_return or (sched_end if scheduled_active else None)
    if effective_enabled and target_return and target_return > ref_now:
        retry_after_seconds = max(60, int((target_return - ref_now).total_seconds()))

    return {
        "scope_key": row.scope_key,
        "label": row.label,
        "category": row.category,
        "description": row.description,
        "enabled": bool(row.enabled),
        "scheduled_active": scheduled_active,
        "scheduled_upcoming": scheduled_upcoming,
        "effective_enabled": effective_enabled,
        "title": row.title,
        "message": row.message,
        "scheduled_start_at": sched_start.isoformat() if sched_start else None,
        "scheduled_end_at": sched_end.isoformat() if sched_end else None,
        "estimated_return_at": est_return.isoformat() if est_return else None,
        "retry_after_seconds": retry_after_seconds,
        "updated_by_email": row.updated_by_email,
        "last_reason": row.last_reason,
        "updated_at": _to_utc(row.updated_at).isoformat() if row.updated_at else None,
    }


async def ensure_default_scopes(db: AsyncSession) -> List[MaintenanceScopeState]:
    """Garante de forma idempotente que todos os 10 escopos oficiais existam no PostgreSQL."""
    existing_rows = (await db.execute(select(MaintenanceScopeState))).scalars().all()
    existing_by_key = {r.scope_key: r for r in existing_rows}

    created = False
    for meta in DEFAULT_MAINTENANCE_SCOPES:
        if meta["scope_key"] not in existing_by_key:
            obj = MaintenanceScopeState(
                scope_key=meta["scope_key"],
                label=meta["label"],
                category=meta["category"],
                description=meta["description"],
                enabled=False,
                title=meta["title"],
                message=meta["message"],
            )
            db.add(obj)
            existing_by_key[meta["scope_key"]] = obj
            created = True

    if created:
        await db.commit()
        existing_rows = (await db.execute(select(MaintenanceScopeState))).scalars().all()
        existing_by_key = {r.scope_key: r for r in existing_rows}

    return [existing_by_key[m["scope_key"]] for m in DEFAULT_MAINTENANCE_SCOPES]


async def invalidate_maintenance_cache() -> None:
    """Invalida o snapshot no Redis imediatamente após qualquer mutação."""
    try:
        r = aioredis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=1.0, socket_timeout=1.0)
        try:
            await r.delete(REDIS_CACHE_KEY)
        finally:
            await r.aclose()
    except Exception:
        # Redis indisponível nunca pode impedir persistência no PostgreSQL
        pass


async def check_redis_health() -> Dict[str, Any]:
    try:
        r = aioredis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=0.5, socket_timeout=0.5)
        try:
            pong = await r.ping()
            return {"status": "healthy" if pong else "degraded", "detail": "Redis operacional para cache auxiliar."}
        finally:
            await r.aclose()
    except Exception as exc:
        return {
            "status": "unavailable",
            "detail": f"Redis indisponível ({type(exc).__name__}); PostgreSQL operando como fonte única da verdade.",
        }


async def verify_public_maintenance_state(
    expected_landing_enabled: bool,
    public_url: Optional[str] = None,
) -> Dict[str, Any]:
    """Executa verificação HTTP real no domínio público para comprovar túnel, cache externo e HTTP 200/503."""
    target = (public_url or os.getenv("PUBLIC_SITE_URL", "https://moy.ia.br")).rstrip("/") + "/"
    expected_status = 503 if expected_landing_enabled else 200
    checked_at = datetime.now(timezone.utc).isoformat()

    try:
        async with httpx.AsyncClient(timeout=4.5, follow_redirects=False) as client:
            resp = await client.get(
                target,
                headers={
                    "Cache-Control": "no-cache",
                    "Pragma": "no-cache",
                    "User-Agent": "MOY-Maintenance-Verifier/1.0",
                },
            )
        http_status = resp.status_code
        cf_cache_status = resp.headers.get("cf-cache-status")
        cache_control = resp.headers.get("cache-control") or ""
        retry_after = resp.headers.get("retry-after")
        server_hdr = (resp.headers.get("server") or "").lower()
        cf_ray = resp.headers.get("cf-ray")

        # Túnel operacional se o domínio respondeu sem erro de origem Cloudflare (52x / 530)
        if http_status in (520, 521, 522, 523, 524, 525, 526, 530):
            tunnel_status = "unavailable"
            tunnel_detail = f"Cloudflare Tunnel retornou HTTP {http_status}."
        elif cf_ray or "cloudflare" in server_hdr:
            tunnel_status = "operational"
            tunnel_detail = f"Cloudflare Tunnel operacional (HTTP {http_status}, CF-Ray ativo)."
        else:
            tunnel_status = "operational" if http_status in (200, 503) else "unverified"
            tunnel_detail = f"Origem respondeu HTTP {http_status} sem cabeçalho CF-Ray."

        cc_lower = cache_control.lower()
        cf_upper = (cf_cache_status or "").upper()
        has_stale_smaxage = "s-maxage=" in cc_lower and "s-maxage=0" not in cc_lower
        consistent = http_status == expected_status

        if cf_upper == "HIT" or has_stale_smaxage or not consistent:
            external_cache_status = "inconsistent"
            reasons = []
            if not consistent:
                reasons.append(f"HTTP observado ({http_status}) diverge do esperado ({expected_status})")
            if cf_upper == "HIT":
                reasons.append("CF-Cache-Status=HIT detectado na página dinâmica")
            if has_stale_smaxage:
                reasons.append(f"Cache-Control contém s-maxage longo ({cache_control})")
            external_cache_detail = "; ".join(reasons) + "."
        else:
            external_cache_status = "validated"
            external_cache_detail = (
                f"Política de bypass validada (CF-Cache-Status={cf_cache_status or 'N/A'}, "
                f"Cache-Control={cache_control or 'no-store'})."
            )

        expected_label = "ATIVO (503)" if expected_landing_enabled else "OPERACIONAL (200)"
        return {
            "checked_at": checked_at,
            "url": target,
            "http_status": http_status,
            "expected_http_status": expected_status,
            "consistent": consistent,
            "cf_cache_status": cf_cache_status,
            "cache_control": cache_control,
            "retry_after": retry_after,
            "tunnel_status": tunnel_status,
            "tunnel_detail": tunnel_detail,
            "external_cache_status": external_cache_status,
            "external_cache_detail": external_cache_detail,
            "divergence_detail": None if consistent else (
                f"Divergência detectada: banco configura landing_page={expected_label}, "
                f"mas {target} respondeu HTTP {http_status}."
            ),
        }
    except Exception as exc:
        return {
            "checked_at": checked_at,
            "url": target,
            "http_status": None,
            "expected_http_status": expected_status,
            "consistent": False,
            "cf_cache_status": None,
            "cache_control": None,
            "retry_after": None,
            "tunnel_status": "unverified",
            "tunnel_detail": f"Não foi possível consultar {target}: {type(exc).__name__}.",
            "external_cache_status": "pending",
            "external_cache_detail": "Verificação externa pendente (erro de conexão no probe).",
            "divergence_detail": f"Falha ao verificar domínio público ({type(exc).__name__}).",
        }


async def get_cloudflare_integration_status(
    *,
    expected_landing_enabled: bool = False,
    verify_public: bool = False,
) -> Dict[str, Any]:
    token = os.getenv("CLOUDFLARE_API_TOKEN", "").strip()
    zone_id = os.getenv("CLOUDFLARE_ZONE_ID", "").strip()
    configured = bool(token and zone_id)

    public_probe = (
        await verify_public_maintenance_state(expected_landing_enabled)
        if verify_public
        else None
    )

    return {
        "configured": configured,
        "status": "configured" if configured else "not_configured",
        "purge_integration": {
            "status": "configured" if configured else "not_configured",
            "required": False,
            "env_vars": ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ZONE_ID"],
            "detail": (
                "Integração de purge seletivo pronta via API Cloudflare (privilégio mínimo)."
                if configured
                else "Purge automático opcional não configurado (CLOUDFLARE_API_TOKEN / CLOUDFLARE_ZONE_ID). O modo de manutenção opera normalmente por bypass de cache no servidor."
            ),
        },
        "tunnel": {
            "status": public_probe["tunnel_status"] if public_probe else "unverified",
            "detail": (
                public_probe["tunnel_detail"]
                if public_probe
                else "Clique em Atualizar para verificar o Cloudflare Tunnel no domínio público."
            ),
        },
        "external_cache": {
            "status": public_probe["external_cache_status"] if public_probe else "pending",
            "detail": (
                public_probe["external_cache_detail"]
                if public_probe
                else "Política Cache-Control: no-store / Cloudflare-CDN-Cache-Control: no-store ativa na origem."
            ),
        },
        "public_probe": public_probe,
        "detail": (
            "Integração Cloudflare pronta para invalidação seletiva de cache."
            if configured
            else "Purge API opcional não configurado; manutenção funciona independentemente via Cache-Control: no-store."
        ),
    }


async def purge_cloudflare_cache_for_scope(scope_key: str) -> Tuple[str, str]:
    """Invalida cache Cloudflare para as URLs afetadas. Nunca simula sucesso se não configurado."""
    token = os.getenv("CLOUDFLARE_API_TOKEN", "").strip()
    zone_id = os.getenv("CLOUDFLARE_ZONE_ID", "").strip()
    if not token or not zone_id:
        return (
            "not_configured",
            "CLOUDFLARE_API_TOKEN ou CLOUDFLARE_ZONE_ID não configurados; purge não executado.",
        )

    base_url = os.getenv("PUBLIC_SITE_URL", "https://moy.ia.br").rstrip("/")
    payload: Dict[str, Any]
    if scope_key in ("landing_page", "global_system"):
        payload = {
            "files": [
                f"{base_url}/",
                f"{base_url}/planos",
                f"{base_url}/sobre",
                f"{base_url}/teste-gratis",
                f"{base_url}/manutencao",
            ]
        }
    else:
        payload = {"files": [f"{base_url}/api/v1/health/maintenance"]}

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(
                f"https://api.cloudflare.com/client/v4/zones/{zone_id}/purge_cache",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            if resp.status_code == 200:
                body = resp.json()
                if body.get("success"):
                    return ("purged", f"Cache Cloudflare invalidado para escopo {scope_key}.")
                return ("failed", f"Cloudflare retornou erro: {body.get('errors')}")
            return ("failed", f"Cloudflare HTTP {resp.status_code}")
    except Exception as exc:
        return ("failed", f"Erro de conexão com Cloudflare: {type(exc).__name__}")


async def get_public_maintenance_snapshot(
    db: AsyncSession, use_cache: bool = True, now: Optional[datetime] = None
) -> Dict[str, Any]:
    """Retorna snapshot efetivo de todos os escopos (com cache Redis curto quando now is None)."""
    if use_cache and now is None:
        try:
            r = aioredis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=0.5, socket_timeout=0.5)
            try:
                cached = await r.get(REDIS_CACHE_KEY)
                if cached:
                    return json.loads(cached)
            finally:
                await r.aclose()
        except Exception:
            pass

    ref_now = _to_utc(now) or datetime.now(timezone.utc)
    rows = await ensure_default_scopes(db)
    scopes_dict: Dict[str, Dict[str, Any]] = {}
    active_scopes: List[str] = []

    for row in rows:
        state = compute_scope_effective_state(row, now=ref_now)
        # Versão pública não expõe e-mail interno do admin nem justificativa interna
        public_state = {
            "scope_key": state["scope_key"],
            "label": state["label"],
            "category": state["category"],
            "effective_enabled": state["effective_enabled"],
            "scheduled_active": state["scheduled_active"],
            "scheduled_upcoming": state["scheduled_upcoming"],
            "title": state["title"],
            "message": state["message"],
            "estimated_return_at": state["estimated_return_at"],
            "scheduled_start_at": state["scheduled_start_at"],
            "scheduled_end_at": state["scheduled_end_at"],
            "retry_after_seconds": state["retry_after_seconds"],
            "updated_at": state["updated_at"],
        }
        scopes_dict[row.scope_key] = public_state
        if state["effective_enabled"]:
            active_scopes.append(row.scope_key)

    global_state = scopes_dict["global_system"]
    snapshot: Dict[str, Any] = {
        # Campos retrocompatíveis (global_system)
        "enabled": global_state["effective_enabled"],
        "title": global_state["title"],
        "message": global_state["message"],
        "estimated_return_at": global_state["estimated_return_at"],
        "retry_after_seconds": global_state["retry_after_seconds"],
        "updated_at": global_state["updated_at"],
        # Novos campos estruturados por escopo independente
        "active_scopes": active_scopes,
        "scopes": scopes_dict,
        "evaluated_at": ref_now.isoformat(),
    }

    if use_cache and now is None:
        try:
            r = aioredis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=0.5, socket_timeout=0.5)
            try:
                await r.set(REDIS_CACHE_KEY, json.dumps(snapshot, ensure_ascii=False), ex=REDIS_CACHE_TTL_SECONDS)
            finally:
                await r.aclose()
        except Exception:
            pass

    return snapshot


async def get_admin_maintenance_overview(
    db: AsyncSession, history_limit: int = 30, verify_public: bool = False
) -> Dict[str, Any]:
    rows = await ensure_default_scopes(db)
    now = datetime.now(timezone.utc)
    scopes = [compute_scope_effective_state(r, now=now) for r in rows]

    history_rows = (
        await db.execute(
            select(MaintenanceHistory)
            .order_by(desc(MaintenanceHistory.created_at))
            .limit(history_limit)
        )
    ).scalars().all()

    history = [
        {
            "id": str(h.id),
            "scope_key": h.scope_key,
            "action": h.action,
            "reason": h.reason,
            "actor_email": h.actor_email,
            "previous_state": h.previous_state_json,
            "new_state": h.new_state_json,
            "cloudflare_purge_status": h.cloudflare_purge_status,
            "cloudflare_purge_detail": h.cloudflare_purge_detail,
            "correlation_id": h.correlation_id,
            "created_at": _to_utc(h.created_at).isoformat() if h.created_at else None,
        }
        for h in history_rows
    ]

    active_scope_keys = [s["scope_key"] for s in scopes if s["effective_enabled"]]
    expected_landing_enabled = "landing_page" in active_scope_keys or "global_system" in active_scope_keys
    cf_status = await get_cloudflare_integration_status(
        expected_landing_enabled=expected_landing_enabled,
        verify_public=verify_public,
    )
    redis_status = await check_redis_health()
    return {
        "scopes": scopes,
        "active_scopes": active_scope_keys,
        "cloudflare": cf_status,
        "redis": redis_status,
        "persistence": {"source_of_truth": "postgresql", "status": "healthy"},
        "history": history,
        "evaluated_at": now.isoformat(),
    }


async def update_maintenance_scope(
    db: AsyncSession,
    *,
    scope_key: str,
    actor: User,
    reason: str,
    enabled: Optional[bool] = None,
    title: Optional[str] = None,
    message: Optional[str] = None,
    scheduled_start_at: Optional[datetime] = None,
    scheduled_end_at: Optional[datetime] = None,
    estimated_return_at: Optional[datetime] = None,
    clear_schedule: bool = False,
    clear_estimated_return: bool = False,
    ip_address: Optional[str] = None,
) -> Dict[str, Any]:
    if scope_key not in VALID_SCOPE_KEYS:
        raise ValueError(f"Escopo de manutenção desconhecido: {scope_key}.")

    clean_reason = (reason or "").strip()
    if len(clean_reason) < 5:
        raise ValueError("Justificativa obrigatória com pelo menos 5 caracteres.")

    await ensure_default_scopes(db)
    stmt = select(MaintenanceScopeState).where(MaintenanceScopeState.scope_key == scope_key)
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        stmt = stmt.with_for_update()
    row = (await db.execute(stmt)).scalar_one()

    now = datetime.now(timezone.utc)
    previous_state = compute_scope_effective_state(row, now=now)

    if enabled is not None:
        row.enabled = bool(enabled)
    if title is not None and title.strip():
        row.title = title.strip()[:180]
    if message is not None and message.strip():
        row.message = message.strip()

    if clear_schedule:
        row.scheduled_start_at = None
        row.scheduled_end_at = None
    else:
        if scheduled_start_at is not None:
            row.scheduled_start_at = _to_utc(scheduled_start_at)
        if scheduled_end_at is not None:
            row.scheduled_end_at = _to_utc(scheduled_end_at)
        if row.scheduled_start_at and row.scheduled_end_at and row.scheduled_end_at <= row.scheduled_start_at:
            raise ValueError("Data de término agendada deve ser posterior à data de início.")

    if clear_estimated_return:
        row.estimated_return_at = None
    elif estimated_return_at is not None:
        row.estimated_return_at = _to_utc(estimated_return_at)

    row.updated_by_id = actor.id
    row.updated_by_email = actor.email
    row.last_reason = clean_reason
    row.updated_at = now

    new_state = compute_scope_effective_state(row, now=now)

    if clear_schedule:
        action = "cancel_schedule"
    elif enabled is True and not previous_state["enabled"]:
        action = "enable"
    elif enabled is False and previous_state["enabled"]:
        action = "disable"
    elif scheduled_start_at is not None:
        action = "schedule"
    else:
        action = "update"

    cf_status, cf_detail = await purge_cloudflare_cache_for_scope(scope_key)
    correlation_id = uuid.uuid4().hex[:16]

    db.add(
        MaintenanceHistory(
            scope_key=scope_key,
            action=action,
            previous_state_json=previous_state,
            new_state_json=new_state,
            reason=clean_reason,
            actor_user_id=actor.id,
            actor_email=actor.email,
            cloudflare_purge_status=cf_status,
            cloudflare_purge_detail=cf_detail,
            correlation_id=correlation_id,
        )
    )
    db.add(
        AdminAuditLog(
            admin_user_id=actor.id,
            admin_email=actor.email,
            action=f"maintenance_{action}",
            target_type="maintenance_scope",
            target_id=scope_key,
            details_json={
                "scope_key": scope_key,
                "enabled": row.enabled,
                "effective_enabled": new_state["effective_enabled"],
                "reason": clean_reason,
                "cloudflare_purge_status": cf_status,
                "correlation_id": correlation_id,
            },
            ip_address=ip_address,
        )
    )
    await db.commit()
    await invalidate_maintenance_cache()

    return {
        "scope": new_state,
        "action": action,
        "cloudflare_purge": {"status": cf_status, "detail": cf_detail},
        "correlation_id": correlation_id,
    }
