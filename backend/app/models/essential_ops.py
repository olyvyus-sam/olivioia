"""Modelos persistentes da ETAPA 02 — Gestão Essencial (M01, M03, M04, M05 e Central de Ações Prioritárias).

- Todos os valores monetários são armazenados como inteiros em centavos (BigInteger) — zero float binário.
- Nenhuma chave de API externa é armazenada em texto aberto nestas tabelas (Seção 12.3).
"""

from datetime import date, datetime
from typing import Optional
from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.models.base import UUIDMixin


class PriorityAction(Base, UUIDMixin):
    """Fila persistente da Central de Ações Prioritárias (Módulo 01 — Seção 9)."""

    __tablename__ = "priority_actions"

    origin: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(24), nullable=False, default="medium", index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="open", index=True)
    assignee_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    assignee_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    due_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    recommended_action: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    evidence_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    history_json: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    created_by_email: Mapped[str] = mapped_column(String(255), nullable=False, default="system")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class FinancialVendor(Base, UUIDMixin):
    """Cadastro de fornecedores oficiais (ex.: API das Questões Pro, provedores de IA/infra).

    NUNCA armazena chaves de API.
    """

    __tablename__ = "financial_vendors"

    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    vendor_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    category_path: Mapped[str] = mapped_column(String(200), nullable=False)
    plan_name: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    billing_cycle: Mapped[str] = mapped_column(String(32), nullable=False, default="monthly")
    contracted_monthly_cents: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    contracted_annual_cents: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    quotas_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    docs_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    license_terms_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    commercial_use_allowed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="active", index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class FinancialExpense(Base, UUIDMixin):
    """Despesas operacionais e fornecedores (Módulo 04 — precisão em centavos inteiros)."""

    __tablename__ = "financial_expenses"

    vendor_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("financial_vendors.id", ondelete="SET NULL"), nullable=True, index=True
    )
    description: Mapped[str] = mapped_column(String(220), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    subcategory: Mapped[Optional[str]] = mapped_column(String(96), nullable=True)
    cost_center: Mapped[str] = mapped_column(String(64), nullable=False, default="geral", index=True)
    expense_type: Mapped[str] = mapped_column(String(24), nullable=False, default="fixed", index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="contracted", index=True)
    amount_cents: Mapped[int] = mapped_column(BigInteger, nullable=False)
    competence_month: Mapped[str] = mapped_column(String(7), nullable=False, index=True)  # YYYY-MM
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True, index=True)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    is_recurring: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    receipt_ref: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_by_email: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class FinancialRevenue(Base, UUIDMixin):
    """Lançamentos de receita e conciliação financeira multi-meio (Módulo 04 — centavos inteiros)."""

    __tablename__ = "financial_revenues"

    user_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    subscription_id: Mapped[Optional[UUID]] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    plan_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    payment_method: Mapped[str] = mapped_column(String(32), nullable=False, default="pix", index=True)
    gateway_provider: Mapped[str] = mapped_column(String(48), nullable=False, default="abacatepay", index=True)
    gateway_tx_id: Mapped[Optional[str]] = mapped_column(String(128), unique=True, nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending", index=True)
    gross_cents: Mapped[int] = mapped_column(BigInteger, nullable=False)
    fee_cents: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    discount_cents: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    net_cents: Mapped[int] = mapped_column(BigInteger, nullable=False)
    coupon_code: Mapped[Optional[str]] = mapped_column(String(48), nullable=True)
    competence_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    received_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    settled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    reconciliation_status: Mapped[str] = mapped_column(String(32), nullable=False, default="unreconciled", index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class WebhookEventLog(Base, UUIDMixin):
    """Registro idempotente e fila de falhas de webhooks financeiros (Módulo 04)."""

    __tablename__ = "webhook_event_logs"

    provider: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    event_id: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="received", index=True)
    payload_sanitized_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    error_detail: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    processed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )


class CommercialCoupon(Base, UUIDMixin):
    """Cupons comerciais e cortesias controladas (Módulo 05)."""

    __tablename__ = "commercial_coupons"

    code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(String(200), nullable=False)
    discount_type: Mapped[str] = mapped_column(String(32), nullable=False)  # percent | fixed_cents | courtesy_days
    discount_value: Mapped[int] = mapped_column(Integer, nullable=False)
    valid_from: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    valid_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    max_uses: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    current_uses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    applicable_plan_codes: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    created_by_email: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
