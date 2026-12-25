"""MOY Question Gateway — Modelos SQLAlchemy canônicos, licenciamento 30d e controle dual de cotas."""

from __future__ import annotations

from datetime import datetime
from typing import Optional
from uuid import UUID as PyUUID

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class QuestionProviderConfig(Base, UUIDMixin, TimestampMixin):
    """Registro governado de provedores externos de questões (arquitetura agnóstica)."""

    __tablename__ = "question_provider_configs"
    __table_args__ = (
        CheckConstraint("cache_ttl_days >= 1 AND cache_ttl_days <= 30", name="ck_qpc_cache_ttl_max_30d"),
        CheckConstraint("monthly_request_limit >= 0", name="ck_qpc_req_limit_nonneg"),
        CheckConstraint("monthly_question_limit >= 0", name="ck_qpc_q_limit_nonneg"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    display_name: Mapped[str] = mapped_column(String(128), nullable=False)
    base_url: Mapped[str] = mapped_column(String(255), nullable=False)
    plan_name: Mapped[str] = mapped_column(String(64), default="PRO", nullable=False)
    monthly_cost_brl: Mapped[float] = mapped_column(Numeric(10, 2), default=39.90, nullable=False)
    annual_cost_brl: Mapped[float] = mapped_column(Numeric(10, 2), default=478.80, nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)

    # Limites contratuais independentes
    monthly_request_limit: Mapped[int] = mapped_column(Integer, default=50000, nullable=False)
    monthly_question_limit: Mapped[int] = mapped_column(Integer, default=20000, nullable=False)
    rate_limit_per_min: Mapped[int] = mapped_column(Integer, default=120, nullable=False)
    cache_ttl_days: Mapped[int] = mapped_column(Integer, default=30, nullable=False)

    # Orçamento de segurança de homologação e limites por funcionalidade
    homolog_request_budget: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    homolog_question_budget: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    enforce_homolog_budget: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    alert_thresholds_json: Mapped[list] = mapped_column(JSONB, default=lambda: [50, 75, 90, 95], nullable=False)
    feature_limits_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    # Ciclo de renovação documentado e política de licenciamento
    renewal_cycle_day: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    renewal_cycle_notes: Mapped[str] = mapped_column(
        String(255),
        default="Renovação automática mensal no início de cada mês conforme documentação oficial.",
        nullable=False,
    )
    license_url: Mapped[str] = mapped_column(
        String(255),
        default="https://www.apidasquestoes.com.br/licenca",
        nullable=False,
    )
    license_policy_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    # Circuit breaker e telemetria oficial mais recente
    circuit_breaker_state: Mapped[str] = mapped_column(String(24), default="closed", nullable=False)
    circuit_opened_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    consecutive_failures: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    last_health_check_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_health_status: Mapped[str] = mapped_column(String(32), default="unknown", nullable=False)
    last_health_latency_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Últimos cabeçalhos oficiais recebidos do fornecedor (NUNCA confundidos com estimativas locais)
    last_official_plan: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    last_official_req_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_official_req_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_official_q_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_official_q_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_official_daily_q_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_official_daily_q_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    last_official_synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class QuestionProviderQuotaCycle(Base, UUIDMixin, TimestampMixin):
    """Controle atômico e independente das duas cotas mensais (requisições e questões entregues)."""

    __tablename__ = "question_provider_quota_cycles"
    __table_args__ = (
        UniqueConstraint("provider_code", "cycle_key", name="uq_qpqc_provider_cycle"),
        Index("ix_qpqc_provider_cycle", "provider_code", "cycle_key"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    cycle_key: Mapped[str] = mapped_column(String(16), nullable=False)  # Ex: "2026-12"
    cycle_start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    cycle_end_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    # Contadores locais atômicos (estimativa rastreável interna)
    local_requests_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    local_questions_delivered: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    local_gabaritos_fetched: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    local_contagem_calls: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    local_report_calls: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    local_failed_requests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    local_cache_hits: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    local_distinct_question_ids_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # Referência oficial capturada dos cabeçalhos HTTP do fornecedor
    official_requests_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    official_requests_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    official_questions_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    official_questions_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    official_daily_questions_limit: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    official_daily_questions_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    official_synced_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Quebra por funcionalidade e alertas disparados (50%, 75%, 90%, 95%)
    usage_by_feature_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    triggered_alerts_json: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)

    # Financeiro do ciclo (separando contratado vs efetivamente pago — nunca fabricar pagamento)
    contracted_monthly_brl: Mapped[float] = mapped_column(Numeric(10, 2), default=39.90, nullable=False)
    projected_expense_brl: Mapped[float] = mapped_column(Numeric(10, 2), default=39.90, nullable=False)
    paid_expense_brl: Mapped[Optional[float]] = mapped_column(Numeric(10, 2), nullable=True)
    payment_receipt_ref: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)


class ExternalQuestionCache(Base, UUIDMixin, TimestampMixin):
    """Cache técnico temporário de questões externas (TTL estrito <= 30 dias — Cláusula 2 da licença)."""

    __tablename__ = "external_question_cache"
    __table_args__ = (
        UniqueConstraint("provider_code", "external_id", name="uq_eqc_provider_external_id"),
        CheckConstraint("expires_at <= fetched_at + interval '30 days'", name="ck_eqc_max_30d_ttl"),
        Index("ix_eqc_expires_at", "expires_at"),
        Index("ix_eqc_content_hash", "content_hash"),
        Index("ix_eqc_board_subject", "provider_code", "board_external_id", "subject_external_id"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    external_id: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
    source_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)

    # Proveniência e Licenciamento
    origin_classification: Mapped[str] = mapped_column(
        String(48), default="external_commercial", nullable=False, index=True
    )
    is_officially_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    license_name: Mapped[str] = mapped_column(String(128), default="API das Questões Pro", nullable=False)
    license_allows_commercial: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    license_allows_ai_processing: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    license_allows_training: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    license_allows_permanent_storage: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    license_allows_redistribution: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Ciclo de vida do cache (Cláusula 2 e 5)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    purged_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Conteúdo normalizado e sanitizado
    statement_html_raw: Mapped[str] = mapped_column(Text, nullable=False)
    statement_html_sanitized: Mapped[str] = mapped_column(Text, nullable=False)
    statement_text_plain: Mapped[str] = mapped_column(Text, nullable=False)

    base_text_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True, index=True)
    base_text_title: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    base_text_html_sanitized: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    base_text_source: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    base_text_image_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)

    options_json: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    question_format: Mapped[str] = mapped_column(String(32), default="multipla_escolha_5", nullable=False)
    image_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    has_table: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_assertions: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Metadados acadêmicos / concurso
    board_external_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True, index=True)
    board_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    institution_external_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True, index=True)
    institution_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    exam_name: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    job_names_json: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    level: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    difficulty: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    subject_external_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True, index=True)
    subject_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    topic_external_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True, index=True)
    topic_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    area_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    scope_name: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)

    is_annulled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_outdated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_rectified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Gabarito sob demanda (cacheado <= 30d junto da questão)
    answer_key: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    answer_fetched_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    answer_origin: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    answer_anulada: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)

    # Validação estrutural, deduplicação e quarentena
    validation_status: Mapped[str] = mapped_column(String(32), default="valid", nullable=False, index=True)
    validation_issues_json: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)


class QuestionProviderAuditLog(Base, UUIDMixin):
    """Trilha sanitizada de auditoria de chamadas ao provedor externo (jamais registra API Key)."""

    __tablename__ = "question_provider_audit_logs"
    __table_args__ = (
        Index("ix_qpal_provider_created", "provider_code", "created_at"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    endpoint: Mapped[str] = mapped_column(String(255), nullable=False)
    http_method: Mapped[str] = mapped_column(String(10), default="GET", nullable=False)
    query_params_sanitized: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    http_status: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    requests_charged: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    questions_charged: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    cache_hit: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    feature_origin: Mapped[str] = mapped_column(String(64), default="gateway", nullable=False, index=True)
    user_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    exam_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    ssot_snapshot_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    error_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    error_message_sanitized: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    official_rate_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    official_quota_remaining: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )


class TaxonomyProviderMapping(Base, UUIDMixin, TimestampMixin):
    """Mapeamento explícito entre taxonomia SSOT da MOY e taxonomia de fornecedores externos."""

    __tablename__ = "taxonomy_provider_mappings"
    __table_args__ = (
        UniqueConstraint(
            "provider_code", "entity_type", "moy_label", "provider_entity_id",
            name="uq_tpm_provider_entity_map",
        ),
        Index("ix_tpm_lookup", "provider_code", "entity_type", "match_classification"),
    )

    provider_code: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)  # banca|materia|topico|instituicao|cargo
    moy_entity_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    moy_label: Mapped[str] = mapped_column(String(255), nullable=False)
    provider_entity_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    provider_label: Mapped[str] = mapped_column(String(255), nullable=False)
    match_classification: Mapped[str] = mapped_column(
        String(32), default="approximate", nullable=False
    )  # exact | validated_equivalent | approximate | ambiguous | incompatible
    confidence_score: Mapped[float] = mapped_column(Float, default=0.5, nullable=False)
    validated_by_user_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class QuestionContestation(Base, UUIDMixin, TimestampMixin):
    """Registro de contestação e quarentena de questões externas ou internas."""

    __tablename__ = "question_contestations"

    provider_code: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    external_question_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True, index=True)
    internal_question_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    user_id: Mapped[PyUUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reason_type: Mapped[str] = mapped_column(String(48), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    forwarded_to_provider: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    provider_report_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="open", nullable=False, index=True)
    resolution_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class ExternalQuestionUserHistory(Base, UUIDMixin):
    """Histórico permanente do estudante (Cláusula 2: APENAS IDs e métricas de desempenho, ZERO enunciado/gabarito)."""

    __tablename__ = "external_question_user_history"
    __table_args__ = (
        Index("ix_equh_user_provider_ext", "user_id", "provider_code", "external_question_id"),
    )

    user_id: Mapped[PyUUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    provider_code: Mapped[str] = mapped_column(String(64), nullable=False)
    external_question_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    selected_option: Mapped[str] = mapped_column(String(32), nullable=False)
    is_correct: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    was_annulled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    time_spent_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    exam_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    study_session_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    answered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )


class AuthorialQuestionSyncRegistry(Base, UUIDMixin, TimestampMixin):
    """Governança de questões autorais da MOY (fonte primária na MOY; sincronização controlada)."""

    __tablename__ = "authorial_question_sync_registry"
    __table_args__ = (
        CheckConstraint("is_student_private = false", name="ck_aqsr_no_student_private"),
        CheckConstraint("is_third_party_protected = false", name="ck_aqsr_no_third_party"),
        UniqueConstraint("internal_question_id", "provider_code", name="uq_aqsr_q_provider"),
    )

    internal_question_id: Mapped[PyUUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    provider_code: Mapped[str] = mapped_column(String(64), default="api_das_questoes", nullable=False)
    provider_external_id: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True, index=True)
    sync_status: Mapped[str] = mapped_column(
        String(40), default="draft", nullable=False, index=True
    )  # draft | pending_approval | approved_for_panel_export | synced_confirmed | rejected | revoked
    approved_by_user_id: Mapped[Optional[PyUUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    content_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    license_clearance_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_student_private: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_third_party_protected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
