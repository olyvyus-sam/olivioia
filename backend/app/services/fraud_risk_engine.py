"""
Motor Determinístico e Gratuito (R$ 0,00) de Classificação de Risco Cadastral,
Monitoramento de IP Confiável, Turnstile (opcional) e Registro de Eventos de Segurança.
"""
from __future__ import annotations

import hashlib
import ipaddress
import os
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple
import uuid

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.security import SecurityEvent, SecurityRuleConfig, TrialCpfLedger
from app.services.cpf_security import mask_cpf, mask_email


def _is_trusted_proxy_ip(host: str) -> bool:
    if not host:
        return False
    try:
        ip = ipaddress.ip_address(host.strip())
        return ip.is_private or ip.is_loopback
    except ValueError:
        return False


def extract_trusted_client_ip(request: Request) -> str:
    """
    Extrai o IP real do cliente prevenindo falsificação de cabeçalhos HTTP.
    Só confia em CF-Connecting-IP / X-Forwarded-For quando a conexão direta
    vem do proxy reverso / túnel local confiável (rede privada Docker/loopback).
    """
    peer = request.client.host if request.client else ""
    if _is_trusted_proxy_ip(peer):
        cf_ip = (request.headers.get("CF-Connecting-IP") or "").strip()
        if cf_ip:
            return cf_ip[:45]
        xff = (request.headers.get("X-Forwarded-For") or "").strip()
        if xff:
            return xff.split(",")[0].strip()[:45]
    return (peer or "unknown")[:45]


def hash_device_id(raw_device_id: Optional[str]) -> Optional[str]:
    clean = (raw_device_id or "").strip()
    if not clean or len(clean) < 8:
        return None
    return hashlib.sha256(f"olivio:dev:{clean}".encode("utf-8")).hexdigest()


async def get_security_rules(db: AsyncSession) -> SecurityRuleConfig:
    res = await db.execute(
        select(SecurityRuleConfig).where(SecurityRuleConfig.rule_key == "default")
    )
    cfg = res.scalar_one_or_none()
    if not cfg:
        cfg = SecurityRuleConfig(rule_key="default")
        db.add(cfg)
        await db.flush()
    return cfg


async def verify_turnstile_if_enabled(
    token: Optional[str],
    client_ip: str,
    rules: SecurityRuleConfig,
) -> Tuple[bool, str]:
    """
    Valida Cloudflare Turnstile (gratuito) no backend quando habilitado e com
    TURNSTILE_SECRET_KEY configurada. Se indisponível externamente, degrada com
    segurança sem derrubar usuários legítimos.
    """
    secret = os.getenv("TURNSTILE_SECRET_KEY", "").strip()
    if not rules.turnstile_enabled or not secret:
        return True, "disabled"
    if not token:
        return False, "missing_token"
    try:
        import httpx
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(
                "https://challenges.cloudflare.com/turnstile/v0/siteverify",
                data={"secret": secret, "response": token, "remoteip": client_ip},
            )
            data = resp.json()
            return bool(data.get("success")), "verified" if data.get("success") else "failed"
    except Exception:
        # Fail-open controlado em indisponibilidade externa (nunca derruba cadastro legítimo)
        return True, "provider_unavailable"


@dataclass
class RiskAssessment:
    score: int = 0
    level: str = "low"  # low | medium | high
    reasons: List[str] = field(default_factory=list)
    should_block: bool = False
    trial_already_used: bool = False


async def evaluate_registration_risk(
    db: AsyncSession,
    *,
    client_ip: str,
    device_hash: Optional[str],
    cpf_hmac: str,
    disposable_email: bool,
    honeypot_triggered: bool,
    rules: SecurityRuleConfig,
) -> RiskAssessment:
    """
    Classificação determinística de risco cadastral (sem IA nem APIs pagas).
    Nunca aplica bloqueio definitivo isoladamente por IP ou dispositivo compartilhado.
    """
    assessment = RiskAssessment()

    if honeypot_triggered:
        assessment.score += 85
        assessment.reasons.append("honeypot_triggered")

    if disposable_email:
        assessment.score += 45
        assessment.reasons.append("disposable_email_domain")

    # Verifica histórico pseudonimizado de trial (sobrevive à exclusão de conta)
    if cpf_hmac:
        ledger_res = await db.execute(
            select(TrialCpfLedger).where(TrialCpfLedger.cpf_hmac == cpf_hmac)
        )
        if ledger_res.scalar_one_or_none():
            assessment.trial_already_used = True
            assessment.score += 30
            assessment.reasons.append("cpf_trial_already_used")

    # Frequência de cadastros no mesmo IP nas últimas 24h (sinal proporcional, não banimento definitivo)
    since_24h = datetime.now(timezone.utc) - timedelta(hours=24)
    if client_ip and client_ip != "unknown":
        ip_cnt = (
            await db.execute(
                select(func.count(SecurityEvent.id)).where(
                    SecurityEvent.ip_address == client_ip,
                    SecurityEvent.event_type.in_(["register_success", "register_risk_medium", "register_risk_high", "register_duplicate"]),
                    SecurityEvent.created_at >= since_24h,
                )
            )
        ).scalar() or 0
        if ip_cnt >= rules.max_registrations_per_ip_24h:
            assessment.score += 35
            assessment.reasons.append(f"ip_velocity_24h:{ip_cnt}")

    # Quantidade de cadastros associados ao mesmo dispositivo nos últimos 30 dias
    since_30d = datetime.now(timezone.utc) - timedelta(days=30)
    if device_hash:
        dev_cnt = (
            await db.execute(
                select(func.count(SecurityEvent.id)).where(
                    SecurityEvent.device_hash == device_hash,
                    SecurityEvent.event_type.in_(["register_success", "register_risk_medium"]),
                    SecurityEvent.created_at >= since_30d,
                )
            )
        ).scalar() or 0
        if dev_cnt >= rules.max_accounts_per_device_30d:
            assessment.score += 30
            assessment.reasons.append(f"device_velocity_30d:{dev_cnt}")

    assessment.score = min(100, assessment.score)
    if assessment.score >= rules.high_risk_threshold:
        assessment.level = "high"
        assessment.should_block = True
    elif assessment.score >= rules.medium_risk_threshold:
        assessment.level = "medium"
    else:
        assessment.level = "low"

    return assessment


async def record_security_event(
    db: AsyncSession,
    *,
    event_type: str,
    risk_level: str = "low",
    risk_score: int = 0,
    ip_address: Optional[str] = None,
    device_hash: Optional[str] = None,
    cpf_hmac: Optional[str] = None,
    raw_cpf: Optional[str] = None,
    raw_email: Optional[str] = None,
    user_id: Optional[uuid.UUID] = None,
    status: str = "logged",
    details: Optional[dict] = None,
) -> SecurityEvent:
    ev = SecurityEvent(
        event_type=event_type,
        risk_level=risk_level,
        risk_score=risk_score,
        ip_address=ip_address,
        device_hash=device_hash,
        cpf_hmac=cpf_hmac or None,
        masked_cpf=mask_cpf(raw_cpf) if raw_cpf else None,
        email_masked=mask_email(raw_email) if raw_email else None,
        user_id=user_id,
        status=status,
        details=details or {},
    )
    db.add(ev)
    await db.flush()
    return ev


async def register_trial_in_ledger(
    db: AsyncSession,
    *,
    cpf_hmac: str,
    user_id: uuid.UUID,
    now_utc: Optional[datetime] = None,
) -> bool:
    """
    Registra a concessão única do período gratuito para o CPF pseudonimizado.
    Retorna True se elegível (primeira vez); False se já houve utilização anterior.
    Retenção limitada a 365 dias conforme princípio da necessidade (LGPD).
    """
    if not cpf_hmac:
        return True
    now = now_utc or datetime.now(timezone.utc)
    existing = (
        await db.execute(select(TrialCpfLedger).where(TrialCpfLedger.cpf_hmac == cpf_hmac))
    ).scalar_one_or_none()
    if existing:
        return False

    entry = TrialCpfLedger(
        cpf_hmac=cpf_hmac,
        first_user_id=user_id,
        first_trial_granted_at=now,
        retention_until=now + timedelta(days=365),
        notes="Concessão inicial do período gratuito de 7 dias",
    )
    db.add(entry)
    await db.flush()
    return True
