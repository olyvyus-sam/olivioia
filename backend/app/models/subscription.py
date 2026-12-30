import enum
from datetime import datetime
from typing import Optional
from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class AccessStateEnum(str, enum.Enum):
    TRIAL_ACTIVE = "TRIAL_ACTIVE"
    TRIAL_EXPIRED = "TRIAL_EXPIRED"
    SUBSCRIPTION_ACTIVE = "SUBSCRIPTION_ACTIVE"
    SUBSCRIPTION_EXPIRED = "SUBSCRIPTION_EXPIRED"
    ACCESS_GRANTED_ADMIN = "ACCESS_GRANTED_ADMIN"
    ACCESS_BLOCKED = "ACCESS_BLOCKED"


class SubscriptionPlan(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "subscription_plans"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    duration_months: Mapped[int] = mapped_column(Integer, nullable=False)
    price_cents: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="BRL", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    checkout_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    badge_text: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)


class Subscription(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "subscriptions"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    plan_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subscription_plans.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(50), default="inactive", nullable=False, index=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    payment_provider: Mapped[str] = mapped_column(String(50), default="none", nullable=False)
    external_payment_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)


class AccessEntitlement(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "access_entitlements"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    access_type: Mapped[str] = mapped_column(
        String(50), nullable=False, index=True
    )  # 'trial_7d', 'subscription', 'admin_grant', 'blocked'
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    status: Mapped[str] = mapped_column(
        String(50), default="TRIAL_ACTIVE", nullable=False, index=True
    )  # TRIAL_ACTIVE, TRIAL_EXPIRED, SUBSCRIPTION_ACTIVE, SUBSCRIPTION_EXPIRED, ACCESS_GRANTED_ADMIN, ACCESS_BLOCKED
    source: Mapped[str] = mapped_column(String(100), default="registration_trial", nullable=False)
    plan_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    paused_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    pause_used_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class SubscriptionEvent(Base, UUIDMixin):
    __tablename__ = "subscription_events"

    user_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    event_type: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    event_metadata: Mapped[dict] = mapped_column("metadata", JSONB, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )


class SubscriptionCancellationRequest(Base, UUIDMixin, TimestampMixin):
    """Ciclo de vida de cancelamento/arrependimento/reembolso manual (sem estorno automático)."""

    __tablename__ = "subscription_cancellation_requests"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_cancellation_user_idempotency"),
    )

    protocol: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subscription_id: Mapped[Optional[UUID]] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    contract_id: Mapped[Optional[UUID]] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    contract_number: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    request_type: Mapped[str] = mapped_column(String(40), default="cancellation", nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="requested", nullable=False, index=True)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    within_withdrawal_window: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    withdrawal_reference_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    withdrawal_deadline_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    accepted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    payment_confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    access_starts_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    access_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    amount_paid_cents: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    payment_method: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    decision: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    decision_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    approved_by: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    refund_method: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    refund_reference: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    refund_amount_cents: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    refund_proof_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    refund_operator: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    refund_completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    idempotency_key: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    details_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)


class AIUsageQuotaConfig(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "ai_usage_quota_configs"

    scope: Mapped[str] = mapped_column(String(50), unique=True, default="trial_default", nullable=False)
    max_ai_requests_per_day: Mapped[int] = mapped_column(Integer, default=200, nullable=False)
    max_questions_generated: Mapped[int] = mapped_column(Integer, default=500, nullable=False)
    max_simulated_exams: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    max_documents_processed: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    max_upload_size_mb: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    is_enforced: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
