"""MOY MCP Intelligence Gateway — Modelos SQLAlchemy canônicos.

Persistência governada para:
- Registro central de provedores MCP e fontes de informação (Seção 20)
- Auditoria, telemetria e consumo por provedor/ferramenta (Seções 32, 35, 37)
- Objeto canônico de oportunidade de concurso com proveniência (Seções 23, 25)
- Watchlist / monitoramento isolado por estudante (Seções 21, 22, 33)
- Rastreamento de retificações e alterações documentais (Seção 27)
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional
from uuid import UUID as PyUUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin

JsonVariant = JSON().with_variant(JSONB(), "postgresql")


class MoyMcpProviderConfig(Base, UUIDMixin, TimestampMixin):
    """Registro central canônico de provedores do MOY MCP Intelligence Gateway."""

    __tablename__ = "moy_mcp_provider_configs"
    __table_args__ = (
        CheckConstraint("priority >= 1 AND priority <= 1000", name="ck_mcp_prov_priority_range"),
        CheckConstraint("rate_limit_per_min >= 1", name="ck_mcp_prov_rate_limit_pos"),
        CheckConstraint("cache_ttl_seconds >= 0", name="ck_mcp_prov_cache_ttl_nonneg"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    display_name: Mapped[str] = mapped_column(String(140), nullable=False)
    category: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        index=True,
        comment="PRIMARY_DISCOVERY | OFFICIAL_DOCUMENT_VALIDATION | STRUCTURED_QUESTIONS",
    )
    classification_label: Mapped[str] = mapped_column(String(140), nullable=False)
    endpoint_url: Mapped[str] = mapped_column(String(500), nullable=False)
    protocol_version: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    priority: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="configured", nullable=False, index=True)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Autorização, licenciamento e retenção
    authorization_status: Mapped[str] = mapped_column(
        String(48), default="AUTHORIZED_RESTRICTED", nullable=False
    )
    authorization_scope_json: Mapped[dict[str, Any]] = mapped_column(
        JsonVariant, default=dict, nullable=False
    )
    terms_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    retention_policy_json: Mapped[dict[str, Any]] = mapped_column(
        JsonVariant, default=dict, nullable=False
    )
    cache_policy_json: Mapped[dict[str, Any]] = mapped_column(
        JsonVariant, default=dict, nullable=False
    )
    cache_ttl_seconds: Mapped[int] = mapped_column(Integer, default=900, nullable=False)
    rate_limit_per_min: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    auth_mode: Mapped[str] = mapped_column(String(48), default="none", nullable=False)

    # Descoberta dinâmica de ferramentas & allowlist
    capabilities_json: Mapped[dict[str, Any]] = mapped_column(
        JsonVariant, default=dict, nullable=False
    )
    discovered_tools_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JsonVariant, default=list, nullable=False
    )
    allowed_tools_json: Mapped[list[str]] = mapped_column(
        JsonVariant, default=list, nullable=False
    )

    # Saúde, latência e circuit breaker
    last_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_query_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_response_summary: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    last_latency_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    success_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    circuit_state: Mapped[str] = mapped_column(String(24), default="CLOSED", nullable=False)
    circuit_opened_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    failure_history_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JsonVariant, default=list, nullable=False
    )


class MoyMcpToolAuditLog(Base, UUIDMixin, TimestampMixin):
    """Trilha de auditoria e telemetria de chamadas do MOY MCP Intelligence Gateway."""

    __tablename__ = "moy_mcp_tool_audit_logs"
    __table_args__ = (
        Index("ix_mcp_audit_provider_created", "provider_code", "created_at"),
        Index("ix_mcp_audit_tool_status", "tool_name", "status"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    tool_name: Mapped[str] = mapped_column(String(96), nullable=False, index=True)
    action_type: Mapped[str] = mapped_column(
        String(48), default="tool_call", nullable=False
    )
    user_id: Mapped[Optional[PyUUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    sanitized_params_json: Mapped[dict[str, Any]] = mapped_column(
        JsonVariant, default=dict, nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, index=True,
        comment="success | empty | blocked | error | circuit_open | rate_limited",
    )
    http_status: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    latency_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    result_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_found: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    cache_hit: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    error_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    provenance_json: Mapped[dict[str, Any]] = mapped_column(
        JsonVariant, default=dict, nullable=False
    )


class MoyMcpContestOpportunity(Base, UUIDMixin, TimestampMixin):
    """Objeto canônico de oportunidade de concurso descoberta via MCP com proveniência."""

    __tablename__ = "moy_mcp_contest_opportunities"
    __table_args__ = (
        UniqueConstraint("provider_code", "external_id", name="uq_mcp_opp_provider_external"),
        Index("ix_mcp_opp_uf_open", "state", "is_open"),
        Index("ix_mcp_opp_provenance", "provenance_status"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    external_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    canonical_key: Mapped[str] = mapped_column(String(160), nullable=False, index=True)

    title: Mapped[str] = mapped_column(String(300), nullable=False)
    organization: Mapped[Optional[str]] = mapped_column(String(220), nullable=True)
    institution: Mapped[Optional[str]] = mapped_column(String(220), nullable=True)
    board_name: Mapped[Optional[str]] = mapped_column(String(140), nullable=True)
    sphere: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(16), nullable=True, index=True)
    city: Mapped[Optional[str]] = mapped_column(String(140), nullable=True)
    region: Mapped[Optional[str]] = mapped_column(String(32), nullable=True, index=True)
    location_scope: Mapped[Optional[str]] = mapped_column(String(48), nullable=True)

    positions_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    positions_json: Mapped[list[str]] = mapped_column(JsonVariant, default=list, nullable=False)
    positions_total: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    area: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    education_level: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    vacancies_salary_raw: Mapped[Optional[str]] = mapped_column(String(240), nullable=True)
    registration_fee: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)

    registration_start: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    registration_end: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    exam_date: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    status_label: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    is_open: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    is_upcoming: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    days_to_start: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    days_to_end: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    notice_number: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(String(700), nullable=True)
    official_url: Mapped[Optional[str]] = mapped_column(String(700), nullable=True)

    provenance_status: Mapped[str] = mapped_column(
        String(48),
        default="INFORMACAO_DESCOBERTA",
        nullable=False,
        comment="REFERENCIA_LOCALIZADA | INFORMACAO_DESCOBERTA | URL_DECLARADA | DOCUMENTO_RECEBIDO | DOCUMENTO_EXTRAIDO | DOCUMENTO_VALIDADO | DOCUMENTO_OFICIALMENTE_VERIFICADO | INFORMACAO_PENDENTE | LACUNA_DOCUMENTAL",
    )
    provenance_json: Mapped[dict[str, Any]] = mapped_column(JsonVariant, default=dict, nullable=False)
    evidences_json: Mapped[list[dict[str, Any]]] = mapped_column(JsonVariant, default=list, nullable=False)
    gaps_json: Mapped[list[str]] = mapped_column(JsonVariant, default=list, nullable=False)

    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    version_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    linked_exam_id: Mapped[Optional[PyUUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )

    discovered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    cache_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)


class MoyMcpUserWatchlist(Base, UUIDMixin, TimestampMixin):
    """Oportunidades salvas e monitoradas isoladamente por estudante."""

    __tablename__ = "moy_mcp_user_watchlists"
    __table_args__ = (
        UniqueConstraint("user_id", "opportunity_id", name="uq_mcp_watchlist_user_opp"),
        Index("ix_mcp_watchlist_user_status", "user_id", "status"),
    )

    user_id: Mapped[PyUUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    opportunity_id: Mapped[PyUUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_mcp_contest_opportunities.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    target_position: Mapped[Optional[str]] = mapped_column(String(220), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="monitoring", nullable=False)
    user_preferences_json: Mapped[dict[str, Any]] = mapped_column(JsonVariant, default=dict, nullable=False)
    notify_rectifications: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_checked_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class MoyMcpRectificationEvent(Base, UUIDMixin, TimestampMixin):
    """Monitoramento de alterações, prorrogações e retificações de concursos."""

    __tablename__ = "moy_mcp_rectification_events"
    __table_args__ = (
        Index("ix_mcp_rect_opp_detected", "opportunity_id", "detected_at"),
    )

    opportunity_id: Mapped[PyUUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_mcp_contest_opportunities.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    source_provider: Mapped[str] = mapped_column(String(64), nullable=False)
    source_url: Mapped[Optional[str]] = mapped_column(String(700), nullable=True)
    previous_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    new_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    diff_summary_json: Mapped[dict[str, Any]] = mapped_column(JsonVariant, default=dict, nullable=False)
    pedagogical_impact: Mapped[str] = mapped_column(String(32), default="REVIEW_REQUIRED", nullable=False)
    validation_status: Mapped[str] = mapped_column(
        String(32), default="UNVALIDATED_DISCOVERY", nullable=False
    )
    auto_applied_to_schedule: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    validated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
