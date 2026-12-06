"""
Modelos de Segurança Cadastral, Prevenção de Fraudes e Governança LGPD — Olívio AI.
"""
from datetime import datetime
from typing import Optional
import uuid

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class TrialCpfLedger(Base, UUIDMixin, TimestampMixin):
    """
    Registro pseudonimizado (HMAC-SHA-256) de concessão do período gratuito de 7 dias.
    Sobrevive à exclusão de conta para impedir reinício abusivo do trial,
    com prazo máximo legal de retenção (retention_until) em conformidade com a LGPD.
    """
    __tablename__ = "trial_cpf_ledger"

    cpf_hmac: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    first_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    first_trial_granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    retention_until: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)


class SecurityEvent(Base, UUIDMixin, TimestampMixin):
    """
    Registro proporcional de eventos de segurança cadastral e prevenção de fraudes.
    Nunca armazena CPF ou senha em texto puro.
    """
    __tablename__ = "security_events"

    event_type: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(16), default="low", index=True, nullable=False)
    risk_score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    ip_address: Mapped[Optional[str]] = mapped_column(String(45), index=True, nullable=True)
    device_hash: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    cpf_hmac: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    masked_cpf: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    email_masked: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), index=True, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="logged", index=True, nullable=False)
    details: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)


class SecurityRuleConfig(Base, UUIDMixin, TimestampMixin):
    """Configurações dinâmicas de limites e classificação de risco (sem deploy de código)."""
    __tablename__ = "security_rule_configs"

    rule_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, default="default")
    max_registrations_per_ip_24h: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    max_accounts_per_device_30d: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    medium_risk_threshold: Mapped[int] = mapped_column(Integer, default=35, nullable=False)
    high_risk_threshold: Mapped[int] = mapped_column(Integer, default=70, nullable=False)
    block_disposable_emails: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    require_email_verification: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    turnstile_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
