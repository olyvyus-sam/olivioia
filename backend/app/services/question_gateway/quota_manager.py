"""Controle independente e atômico das duas cotas mensais (50k req + 20k questões), circuit breaker e coalescência."""

from __future__ import annotations

import asyncio
import calendar
import logging
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any, Awaitable, Callable, Deque, Dict, Optional, Tuple, TypeVar

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.question_gateway import (
    QuestionProviderConfig,
    QuestionProviderQuotaCycle,
)
from app.services.question_gateway.base import ProviderError, QuotaHeaderSnapshot
from app.services.question_gateway.license_guard import API_DAS_QUESTOES_PRO_LICENSE

logger = logging.getLogger(__name__)
T = TypeVar("T")

CIRCUIT_BREAKER_FAILURE_THRESHOLD = 5
CIRCUIT_BREAKER_COOLDOWN_SECONDS = 90


class BurstRateLimiter:
    """Limitador local de rajada (sliding window 60s <= 120 req/min)."""

    def __init__(self, max_per_minute: int = 120) -> None:
        self.max_per_minute = max(1, max_per_minute)
        self._timestamps: Deque[float] = deque()
        self._lock = asyncio.Lock()

    async def acquire(self) -> None:
        async with self._lock:
            now = time.monotonic()
            cutoff = now - 60.0
            while self._timestamps and self._timestamps[0] < cutoff:
                self._timestamps.popleft()
            if len(self._timestamps) >= self.max_per_minute:
                retry_after = max(1, int(60.0 - (now - self._timestamps[0])) + 1)
                raise ProviderError(
                    code="local_burst_rate_limit",
                    message=f"Proteção local de rajada ativa ({self.max_per_minute} req/min). Aguarde {retry_after}s.",
                    http_status=429,
                    retryable=True,
                    retry_after=retry_after,
                )
            self._timestamps.append(now)


class RequestCoalescer:
    """Coalescência de requisições simultâneas idênticas (singleflight) para economizar cotas."""

    def __init__(self) -> None:
        self._inflight: Dict[str, asyncio.Future] = {}
        self._lock = asyncio.Lock()

    async def run(self, key: str, coro_factory: Callable[[], Awaitable[T]]) -> Tuple[T, bool]:
        async with self._lock:
            existing = self._inflight.get(key)
            if existing is not None:
                is_follower = True
                fut = existing
            else:
                is_follower = False
                fut = asyncio.get_running_loop().create_future()
                self._inflight[key] = fut

        if is_follower:
            res = await asyncio.shield(fut)
            return res, True

        try:
            result = await coro_factory()
            if not fut.done():
                fut.set_result(result)
            return result, False
        except asyncio.CancelledError:
            fut.cancel()
            raise
        except Exception as exc:
            if not fut.done():
                fut.set_exception(exc)
                fut.exception()  # Also observe failures without followers.
            raise
        finally:
            async with self._lock:
                self._inflight.pop(key, None)


_burst_limiters: Dict[str, BurstRateLimiter] = {}
request_coalescer = RequestCoalescer()


def get_burst_limiter(provider_code: str, max_per_minute: int = 120) -> BurstRateLimiter:
    limiter = _burst_limiters.get(provider_code)
    if limiter is None or limiter.max_per_minute != max_per_minute:
        limiter = BurstRateLimiter(max_per_minute=max_per_minute)
        _burst_limiters[provider_code] = limiter
    return limiter


def get_current_cycle_bounds(now: Optional[datetime] = None) -> Tuple[str, datetime, datetime]:
    """
    Calcula o ciclo mensal atual conforme documentação oficial da API das Questões
    ('O contador de requisições é zerado automaticamente no início de cada mês').
    """
    ref = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    cycle_key = f"{ref.year:04d}-{ref.month:02d}"
    start = datetime(ref.year, ref.month, 1, 0, 0, 0, tzinfo=timezone.utc)
    last_day = calendar.monthrange(ref.year, ref.month)[1]
    end = datetime(ref.year, ref.month, last_day, 23, 59, 59, tzinfo=timezone.utc)
    return cycle_key, start, end


async def _lock_budget(db: AsyncSession, provider_code: str) -> None:
    """Serialize first creation, admission and accounting through commit/rollback."""
    deadline = time.monotonic() + 3
    while not await db.scalar(
        text("SELECT pg_try_advisory_xact_lock(hashtext(:scope))"),
        {"scope": "moy:question-provider:" + provider_code},
    ):
        if time.monotonic() >= deadline:
            raise ProviderError(code="provider_budget_busy", message="Cota em uso. Tente novamente.",
                                http_status=429, retryable=True, retry_after=1)
        await asyncio.sleep(0.05)
    # Production sessions disable autoflush and retain objects after commit.
    # Preserve pending writes before refreshing a potentially stale identity map.
    await db.flush()


async def ensure_provider_config(
    db: AsyncSession,
    provider_code: str = "api_das_questoes",
) -> QuestionProviderConfig:
    """Garante existência idempotente da configuração do provedor com limites contratuais reais."""
    await _lock_budget(db, provider_code)
    cfg = (
        await db.execute(
            select(QuestionProviderConfig).execution_options(populate_existing=True).where(QuestionProviderConfig.provider_code == provider_code)
        )
    ).scalar_one_or_none()
    if cfg is not None:
        return cfg

    cfg = QuestionProviderConfig(
        provider_code=provider_code,
        display_name="API das Questões",
        base_url=settings.API_DAS_QUESTOES_BASE_URL,
        plan_name=settings.API_DAS_QUESTOES_PLAN,
        monthly_cost_brl=settings.API_DAS_QUESTOES_MONTHLY_COST_BRL,
        annual_cost_brl=round(settings.API_DAS_QUESTOES_MONTHLY_COST_BRL * 12, 2),
        is_enabled=settings.API_DAS_QUESTOES_ENABLED,
        monthly_request_limit=settings.API_DAS_QUESTOES_MONTHLY_REQUEST_LIMIT,
        monthly_question_limit=settings.API_DAS_QUESTOES_MONTHLY_QUESTION_LIMIT,
        rate_limit_per_min=settings.API_DAS_QUESTOES_RATE_LIMIT_PER_MIN,
        cache_ttl_days=min(30, max(1, settings.API_DAS_QUESTOES_CACHE_TTL_DAYS)),
        homolog_request_budget=settings.API_DAS_QUESTOES_HOMOLOG_REQUEST_BUDGET,
        homolog_question_budget=settings.API_DAS_QUESTOES_HOMOLOG_QUESTION_BUDGET,
        enforce_homolog_budget=settings.API_DAS_QUESTOES_ENFORCE_HOMOLOG_BUDGET,
        alert_thresholds_json=list(settings.API_DAS_QUESTOES_ALERT_THRESHOLDS),
        feature_limits_json={
            "simulado_sessao": {"max_questions_per_call": 10},
            "banco_questoes": {"max_questions_per_call": 20},
            "raiox_banca": {"max_questions_per_call": 15},
            "homologacao": {"max_questions_per_call": 20},
        },
        license_url=API_DAS_QUESTOES_PRO_LICENSE.license_url,
        license_policy_json=API_DAS_QUESTOES_PRO_LICENSE.to_dict(),
    )
    db.add(cfg)
    await db.flush()
    return cfg


async def ensure_current_quota_cycle(
    db: AsyncSession,
    provider_code: str = "api_das_questoes",
    cfg: Optional[QuestionProviderConfig] = None,
) -> QuestionProviderQuotaCycle:
    """Obtém ou cria atomicamente o ledger do ciclo mensal vigente."""
    await _lock_budget(db, provider_code)
    cycle_key, start_at, end_at = get_current_cycle_bounds()
    cycle = (
        await db.execute(
            select(QuestionProviderQuotaCycle).execution_options(populate_existing=True).where(
                QuestionProviderQuotaCycle.provider_code == provider_code,
                QuestionProviderQuotaCycle.cycle_key == cycle_key,
            )
        )
    ).scalar_one_or_none()
    if cycle is not None:
        return cycle

    if cfg is None:
        cfg = await ensure_provider_config(db, provider_code)

    cycle = QuestionProviderQuotaCycle(
        provider_code=provider_code,
        cycle_key=cycle_key,
        cycle_start_at=start_at,
        cycle_end_at=end_at,
        contracted_monthly_brl=float(cfg.monthly_cost_brl),
        projected_expense_brl=float(cfg.monthly_cost_brl),
        paid_expense_brl=None,  # Nunca registrar pagamento sem comprovante real
    )
    db.add(cycle)
    await db.flush()
    return cycle


async def check_and_reserve_capacity(
    db: AsyncSession,
    provider_code: str,
    *,
    estimated_requests: int = 1,
    estimated_questions: int = 0,
    feature_origin: str = "gateway",
    reserve_burst: bool = True,
) -> Tuple[QuestionProviderConfig, QuestionProviderQuotaCycle]:
    """
    Valida circuit breaker, estado ativo do provedor, orçamento de homologação,
    cota de requisições (50k/mês), cota de questões (20k/mês) e burst (120/min).
    """
    cfg = await ensure_provider_config(db, provider_code)
    if estimated_requests < 1 or estimated_questions < 0:
        raise ValueError("Invalid provider quota estimate")
    if not cfg.is_enabled:
        raise ProviderError(
            code="provider_disabled",
            message=f"Provedor '{provider_code}' está desativado no MOY Control Center.",
            http_status=503,
            retryable=False,
        )

    # Circuit breaker check
    now = datetime.now(timezone.utc)
    if cfg.circuit_breaker_state == "open":
        if cfg.circuit_opened_at:
            opened_at = cfg.circuit_opened_at
            if opened_at.tzinfo is None:
                opened_at = opened_at.replace(tzinfo=timezone.utc)
            if (now - opened_at) < timedelta(seconds=CIRCUIT_BREAKER_COOLDOWN_SECONDS):
                raise ProviderError(
                    code="circuit_breaker_open",
                    message="Circuit breaker aberto temporariamente devido a falhas consecutivas do provedor externo.",
                    http_status=503,
                    retryable=True,
                    retry_after=CIRCUIT_BREAKER_COOLDOWN_SECONDS,
                )
        cfg.circuit_breaker_state = "half_open"

    cycle = await ensure_current_quota_cycle(db, provider_code, cfg)

    # 1. Orçamento reduzido de homologação (proteção contra queima acidental em staging)
    if cfg.enforce_homolog_budget:
        if (cycle.local_requests_used + estimated_requests) > cfg.homolog_request_budget:
            raise ProviderError(
                code="homolog_request_budget_exceeded",
                message=(
                    f"Orçamento de segurança de homologação atingido para requisições "
                    f"({cycle.local_requests_used}/{cfg.homolog_request_budget})."
                ),
                http_status=429,
                retryable=False,
            )
        if estimated_questions > 0 and (cycle.local_questions_delivered + estimated_questions) > cfg.homolog_question_budget:
            raise ProviderError(
                code="homolog_question_budget_exceeded",
                message=(
                    f"Orçamento de segurança de homologação atingido para questões "
                    f"({cycle.local_questions_delivered}/{cfg.homolog_question_budget})."
                ),
                http_status=429,
                retryable=False,
            )

    # 2. Respeitar o menor limite inclusive quando o provedor informa zero.
    effective_req_limit = min(
        v for v in (cfg.monthly_request_limit, cycle.official_requests_limit) if v is not None
    )
    if cycle.official_requests_remaining is not None and cycle.official_requests_remaining < estimated_requests:
        raise ProviderError(
            code="monthly_request_quota_exhausted",
            message="Cota mensal oficial de requisições esgotada no provedor externo.",
            http_status=429,
            retryable=False,
        )
    if (cycle.local_requests_used + estimated_requests) > effective_req_limit:
        raise ProviderError(
            code="monthly_request_quota_exhausted",
            message=f"Cota mensal local de requisições atingida ({cycle.local_requests_used}/{effective_req_limit}).",
            http_status=429,
            retryable=False,
        )

    # 3. Cota mensal independente de QUESTÕES ENTREGUES (sempre a condição mais restritiva aplicável)
    effective_q_limit = min(
        v for v in (cfg.monthly_question_limit, cycle.official_questions_limit) if v is not None
    )
    if estimated_questions > 0:
        if cycle.official_questions_remaining is not None and cycle.official_questions_remaining < estimated_questions:
            raise ProviderError(
                code="monthly_question_quota_exhausted",
                message=(
                    f"Cota mensal oficial de questões insuficiente no provedor externo "
                    f"(saldo={cycle.official_questions_remaining}, solicitado={estimated_questions})."
                ),
                http_status=429,
                retryable=False,
            )
        if (cycle.local_questions_delivered + estimated_questions) > effective_q_limit:
            raise ProviderError(
                code="monthly_question_quota_exhausted",
                message=f"Cota mensal efetiva de questões atingida ({cycle.local_questions_delivered}/{effective_q_limit}).",
                http_status=429,
                retryable=False,
            )
        # 3b. Cota DIÁRIA oficial de questões (quando retornada pelo fornecedor, ex: x-quota-questoes-dia-restantes)
        if cycle.official_daily_questions_remaining is not None and cycle.official_daily_questions_remaining < estimated_questions:
            raise ProviderError(
                code="daily_question_quota_exhausted",
                message=(
                    f"Cota diária oficial de questões insuficiente no provedor externo "
                    f"(saldo diário={cycle.official_daily_questions_remaining}, solicitado={estimated_questions})."
                ),
                http_status=429,
                retryable=False,
            )

    # 4. Proteção local de rajada (120 req/min) — somente quando haverá chamada externa
    if reserve_burst:
        await get_burst_limiter(provider_code, cfg.rate_limit_per_min).acquire()
    return cfg, cycle


async def record_provider_consumption(
    db: AsyncSession,
    provider_code: str,
    *,
    requests_delta: int = 0,
    questions_delta: int = 0,
    gabaritos_delta: int = 0,
    contagem_delta: int = 0,
    reports_delta: int = 0,
    failed_delta: int = 0,
    cache_hit_delta: int = 0,
    feature_origin: str = "gateway",
    quota_headers: Optional[QuotaHeaderSnapshot] = None,
    success: bool = True,
    latency_ms: Optional[int] = None,
) -> Dict[str, Any]:
    """Atualiza atomicamente os contadores locais, reconcilia cabeçalhos oficiais (mensais e diários) e dispara alertas 50/75/90/95%."""
    now = datetime.now(timezone.utc)
    cfg = await ensure_provider_config(db, provider_code)
    cycle = await ensure_current_quota_cycle(db, provider_code, cfg)

    cycle.local_requests_used += max(0, requests_delta)
    cycle.local_questions_delivered += max(0, questions_delta)
    cycle.local_gabaritos_fetched += max(0, gabaritos_delta)
    cycle.local_contagem_calls += max(0, contagem_delta)
    cycle.local_report_calls += max(0, reports_delta)
    cycle.local_failed_requests += max(0, failed_delta)
    cycle.local_cache_hits += max(0, cache_hit_delta)

    # Quebra por funcionalidade
    by_feat = dict(cycle.usage_by_feature_json or {})
    feat_stats = dict(by_feat.get(feature_origin) or {"requests": 0, "questions": 0, "cache_hits": 0})
    feat_stats["requests"] = int(feat_stats.get("requests", 0)) + max(0, requests_delta)
    feat_stats["questions"] = int(feat_stats.get("questions", 0)) + max(0, questions_delta)
    feat_stats["cache_hits"] = int(feat_stats.get("cache_hits", 0)) + max(0, cache_hit_delta)
    by_feat[feature_origin] = feat_stats
    cycle.usage_by_feature_json = by_feat

    # Reconciliação com cabeçalhos oficiais do fornecedor (mensais, diários e histórico de transição de plano)
    if quota_headers is not None:
        if quota_headers.official_plan:
            new_plan = quota_headers.official_plan.strip().upper()
            prev_plan = (cfg.last_official_plan or "").strip().upper() or None
            if prev_plan != new_plan:
                pol = dict(cfg.license_policy_json or {})
                hist = list(pol.get("plan_transition_history") or [])
                hist.append(
                    {
                        "from_plan": prev_plan,
                        "to_plan": new_plan,
                        "detected_at": now.isoformat(),
                        "questions_limit": quota_headers.questions_limit,
                        "daily_questions_limit": quota_headers.daily_questions_limit,
                    }
                )
                pol["plan_transition_history"] = hist[-20:]
                cfg.license_policy_json = pol
            cfg.last_official_plan = new_plan
        if quota_headers.requests_limit is not None:
            cycle.official_requests_limit = quota_headers.requests_limit
            cfg.last_official_req_limit = quota_headers.requests_limit
        if quota_headers.requests_remaining is not None:
            cycle.official_requests_remaining = quota_headers.requests_remaining
            cfg.last_official_req_remaining = quota_headers.requests_remaining
        if quota_headers.questions_limit is not None:
            cycle.official_questions_limit = quota_headers.questions_limit
            cfg.last_official_q_limit = quota_headers.questions_limit
        if quota_headers.questions_remaining is not None:
            cycle.official_questions_remaining = quota_headers.questions_remaining
            cfg.last_official_q_remaining = quota_headers.questions_remaining
        if quota_headers.daily_questions_limit is not None:
            cycle.official_daily_questions_limit = quota_headers.daily_questions_limit
            cfg.last_official_daily_q_limit = quota_headers.daily_questions_limit
        if quota_headers.daily_questions_remaining is not None:
            cycle.official_daily_questions_remaining = quota_headers.daily_questions_remaining
            cfg.last_official_daily_q_remaining = quota_headers.daily_questions_remaining
        if any(
            v is not None
            for v in (
                quota_headers.official_plan,
                quota_headers.requests_limit,
                quota_headers.requests_remaining,
                quota_headers.questions_limit,
                quota_headers.questions_remaining,
                quota_headers.daily_questions_limit,
                quota_headers.daily_questions_remaining,
            )
        ):
            cycle.official_synced_at = now
            cfg.last_official_synced_at = now

    # Circuit breaker update
    if success and requests_delta > 0:
        cfg.consecutive_failures = 0
        cfg.circuit_breaker_state = "closed"
        cfg.circuit_opened_at = None
        if latency_ms is not None:
            cfg.last_health_latency_ms = latency_ms
    elif failed_delta > 0:
        cfg.consecutive_failures += 1
        if cfg.consecutive_failures >= CIRCUIT_BREAKER_FAILURE_THRESHOLD:
            cfg.circuit_breaker_state = "open"
            cfg.circuit_opened_at = now

    # Alertas progressivos (50%, 75%, 90%, 95%) para ambas as cotas independentes
    thresholds = sorted(set(int(t) for t in (cfg.alert_thresholds_json or [50, 75, 90, 95])))
    triggered = list(cycle.triggered_alerts_json or [])
    existing_keys = {a.get("key") for a in triggered if isinstance(a, dict)}

    req_limit = cycle.official_requests_limit or cfg.monthly_request_limit or 1
    req_used = (
        (req_limit - cycle.official_requests_remaining)
        if (cycle.official_requests_limit is not None and cycle.official_requests_remaining is not None)
        else cycle.local_requests_used
    )
    req_pct = (max(0, req_used) / req_limit) * 100.0

    q_limit = cycle.official_questions_limit or cfg.monthly_question_limit or 1
    q_used = (
        (q_limit - cycle.official_questions_remaining)
        if (cycle.official_questions_limit is not None and cycle.official_questions_remaining is not None)
        else cycle.local_questions_delivered
    )
    q_pct = (max(0, q_used) / q_limit) * 100.0

    for metric_name, pct in (("requests", req_pct), ("questions", q_pct)):
        for th in thresholds:
            key = f"{metric_name}:{th}"
            if pct >= th and key not in existing_keys:
                alert_entry = {
                    "key": key,
                    "metric": metric_name,
                    "threshold_pct": th,
                    "observed_pct": round(pct, 2),
                    "triggered_at": now.isoformat(),
                }
                triggered.append(alert_entry)
                existing_keys.add(key)
                logger.warning(
                    "[MOY-QG-QUOTA-ALERT] provider=%s metric=%s threshold=%s%% observed=%.2f%%",
                    provider_code,
                    metric_name,
                    th,
                    pct,
                )

    cycle.triggered_alerts_json = triggered
    await db.flush()
    return {
        "cycle_key": cycle.cycle_key,
        "local_requests_used": cycle.local_requests_used,
        "local_questions_delivered": cycle.local_questions_delivered,
        "official_requests_remaining": cycle.official_requests_remaining,
        "official_questions_remaining": cycle.official_questions_remaining,
        "alerts_count": len(triggered),
    }
