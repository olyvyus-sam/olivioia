"""Add MOY Question Gateway tables (provider config, dual quota cycles, 30d licensed cache, audit, taxonomy, contestations, ID-only history, authorial sync)

Revision ID: 017
Revises: 016
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "017"
down_revision = "016_cc"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "question_provider_configs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("provider_code", sa.String(64), nullable=False, unique=True),
        sa.Column("display_name", sa.String(128), nullable=False),
        sa.Column("base_url", sa.String(255), nullable=False),
        sa.Column("plan_name", sa.String(64), nullable=False, server_default="PRO"),
        sa.Column("monthly_cost_brl", sa.Numeric(10, 2), nullable=False, server_default="39.90"),
        sa.Column("annual_cost_brl", sa.Numeric(10, 2), nullable=False, server_default="478.80"),
        sa.Column("is_enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("monthly_request_limit", sa.Integer(), nullable=False, server_default="50000"),
        sa.Column("monthly_question_limit", sa.Integer(), nullable=False, server_default="20000"),
        sa.Column("rate_limit_per_min", sa.Integer(), nullable=False, server_default="120"),
        sa.Column("cache_ttl_days", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("homolog_request_budget", sa.Integer(), nullable=False, server_default="50"),
        sa.Column("homolog_question_budget", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("enforce_homolog_budget", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("alert_thresholds_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'[50, 75, 90, 95]'::jsonb")),
        sa.Column("feature_limits_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("renewal_cycle_day", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("renewal_cycle_notes", sa.String(255), nullable=False, server_default="Renovação automática mensal no início de cada mês conforme documentação oficial."),
        sa.Column("license_url", sa.String(255), nullable=False, server_default="https://www.apidasquestoes.com.br/licenca"),
        sa.Column("license_policy_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("circuit_breaker_state", sa.String(24), nullable=False, server_default="closed"),
        sa.Column("circuit_opened_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("consecutive_failures", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_health_check_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_health_status", sa.String(32), nullable=False, server_default="unknown"),
        sa.Column("last_health_latency_ms", sa.Integer(), nullable=True),
        sa.Column("last_official_plan", sa.String(32), nullable=True),
        sa.Column("last_official_req_limit", sa.Integer(), nullable=True),
        sa.Column("last_official_req_remaining", sa.Integer(), nullable=True),
        sa.Column("last_official_q_limit", sa.Integer(), nullable=True),
        sa.Column("last_official_q_remaining", sa.Integer(), nullable=True),
        sa.Column("last_official_daily_q_limit", sa.Integer(), nullable=True),
        sa.Column("last_official_daily_q_remaining", sa.Integer(), nullable=True),
        sa.Column("last_official_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("cache_ttl_days >= 1 AND cache_ttl_days <= 30", name="ck_qpc_cache_ttl_max_30d"),
        sa.CheckConstraint("monthly_request_limit >= 0", name="ck_qpc_req_limit_nonneg"),
        sa.CheckConstraint("monthly_question_limit >= 0", name="ck_qpc_q_limit_nonneg"),
    )

    op.create_table(
        "question_provider_quota_cycles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("provider_code", sa.String(64), nullable=False),
        sa.Column("cycle_key", sa.String(16), nullable=False),
        sa.Column("cycle_start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("cycle_end_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("local_requests_used", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("local_questions_delivered", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("local_gabaritos_fetched", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("local_contagem_calls", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("local_report_calls", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("local_failed_requests", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("local_cache_hits", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("local_distinct_question_ids_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("official_requests_limit", sa.Integer(), nullable=True),
        sa.Column("official_requests_remaining", sa.Integer(), nullable=True),
        sa.Column("official_questions_limit", sa.Integer(), nullable=True),
        sa.Column("official_questions_remaining", sa.Integer(), nullable=True),
        sa.Column("official_daily_questions_limit", sa.Integer(), nullable=True),
        sa.Column("official_daily_questions_remaining", sa.Integer(), nullable=True),
        sa.Column("official_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("usage_by_feature_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("triggered_alerts_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("contracted_monthly_brl", sa.Numeric(10, 2), nullable=False, server_default="39.90"),
        sa.Column("projected_expense_brl", sa.Numeric(10, 2), nullable=False, server_default="39.90"),
        sa.Column("paid_expense_brl", sa.Numeric(10, 2), nullable=True),
        sa.Column("payment_receipt_ref", sa.String(255), nullable=True),
        sa.UniqueConstraint("provider_code", "cycle_key", name="uq_qpqc_provider_cycle"),
    )
    op.create_index("ix_qpqc_provider_cycle", "question_provider_quota_cycles", ["provider_code", "cycle_key"])

    op.create_table(
        "external_question_cache",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("provider_code", sa.String(64), nullable=False),
        sa.Column("external_id", sa.BigInteger(), nullable=False),
        sa.Column("source_code", sa.String(64), nullable=True),
        sa.Column("origin_classification", sa.String(48), nullable=False, server_default="external_commercial"),
        sa.Column("is_officially_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("license_name", sa.String(128), nullable=False, server_default="API das Questões Pro"),
        sa.Column("license_allows_commercial", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("license_allows_ai_processing", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("license_allows_training", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("license_allows_permanent_storage", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("license_allows_redistribution", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("fetched_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("purged_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("statement_html_raw", sa.Text(), nullable=False),
        sa.Column("statement_html_sanitized", sa.Text(), nullable=False),
        sa.Column("statement_text_plain", sa.Text(), nullable=False),
        sa.Column("base_text_id", sa.BigInteger(), nullable=True),
        sa.Column("base_text_title", sa.String(500), nullable=True),
        sa.Column("base_text_html_sanitized", sa.Text(), nullable=True),
        sa.Column("base_text_source", sa.Text(), nullable=True),
        sa.Column("base_text_image_url", sa.String(1024), nullable=True),
        sa.Column("options_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("question_format", sa.String(32), nullable=False, server_default="multipla_escolha_5"),
        sa.Column("image_url", sa.String(1024), nullable=True),
        sa.Column("has_table", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("has_assertions", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("board_external_id", sa.BigInteger(), nullable=True),
        sa.Column("board_name", sa.String(255), nullable=True),
        sa.Column("institution_external_id", sa.BigInteger(), nullable=True),
        sa.Column("institution_name", sa.String(255), nullable=True),
        sa.Column("exam_name", sa.String(500), nullable=True),
        sa.Column("year", sa.Integer(), nullable=True),
        sa.Column("job_names_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("level", sa.String(32), nullable=True),
        sa.Column("difficulty", sa.String(32), nullable=True),
        sa.Column("subject_external_id", sa.BigInteger(), nullable=True),
        sa.Column("subject_name", sa.String(255), nullable=True),
        sa.Column("topic_external_id", sa.BigInteger(), nullable=True),
        sa.Column("topic_name", sa.String(255), nullable=True),
        sa.Column("area_name", sa.String(255), nullable=True),
        sa.Column("scope_name", sa.String(128), nullable=True),
        sa.Column("is_annulled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_outdated", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_rectified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("answer_key", sa.String(32), nullable=True),
        sa.Column("answer_fetched_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("answer_origin", sa.String(64), nullable=True),
        sa.Column("answer_anulada", sa.Boolean(), nullable=True),
        sa.Column("validation_status", sa.String(32), nullable=False, server_default="valid"),
        sa.Column("validation_issues_json", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("content_hash", sa.String(64), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.UniqueConstraint("provider_code", "external_id", name="uq_eqc_provider_external_id"),
        sa.CheckConstraint("expires_at <= fetched_at + interval '30 days'", name="ck_eqc_max_30d_ttl"),
    )
    op.create_index("ix_eqc_expires_at", "external_question_cache", ["expires_at"])
    op.create_index("ix_eqc_content_hash", "external_question_cache", ["content_hash"])
    op.create_index("ix_eqc_board_subject", "external_question_cache", ["provider_code", "board_external_id", "subject_external_id"])

    op.create_table(
        "question_provider_audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("provider_code", sa.String(64), nullable=False),
        sa.Column("endpoint", sa.String(255), nullable=False),
        sa.Column("http_method", sa.String(10), nullable=False, server_default="GET"),
        sa.Column("query_params_sanitized", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("http_status", sa.Integer(), nullable=True),
        sa.Column("latency_ms", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("requests_charged", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("questions_charged", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("cache_hit", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("feature_origin", sa.String(64), nullable=False, server_default="gateway"),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("ssot_snapshot_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("error_code", sa.String(64), nullable=True),
        sa.Column("error_message_sanitized", sa.String(500), nullable=True),
        sa.Column("official_rate_remaining", sa.Integer(), nullable=True),
        sa.Column("official_quota_remaining", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_qpal_provider_created", "question_provider_audit_logs", ["provider_code", "created_at"])

    op.create_table(
        "taxonomy_provider_mappings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("provider_code", sa.String(64), nullable=False),
        sa.Column("entity_type", sa.String(32), nullable=False),
        sa.Column("moy_entity_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("moy_label", sa.String(255), nullable=False),
        sa.Column("provider_entity_id", sa.BigInteger(), nullable=False),
        sa.Column("provider_label", sa.String(255), nullable=False),
        sa.Column("match_classification", sa.String(32), nullable=False, server_default="approximate"),
        sa.Column("confidence_score", sa.Float(), nullable=False, server_default="0.5"),
        sa.Column("validated_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.UniqueConstraint("provider_code", "entity_type", "moy_label", "provider_entity_id", name="uq_tpm_provider_entity_map"),
    )
    op.create_index("ix_tpm_lookup", "taxonomy_provider_mappings", ["provider_code", "entity_type", "match_classification"])

    op.create_table(
        "question_contestations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("provider_code", sa.String(64), nullable=False),
        sa.Column("external_question_id", sa.BigInteger(), nullable=True),
        sa.Column("internal_question_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("reason_type", sa.String(48), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("forwarded_to_provider", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("provider_report_id", sa.BigInteger(), nullable=True),
        sa.Column("status", sa.String(32), nullable=False, server_default="open"),
        sa.Column("resolution_notes", sa.Text(), nullable=True),
    )

    op.create_table(
        "external_question_user_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider_code", sa.String(64), nullable=False),
        sa.Column("external_question_id", sa.BigInteger(), nullable=False),
        sa.Column("selected_option", sa.String(32), nullable=False),
        sa.Column("is_correct", sa.Boolean(), nullable=True),
        sa.Column("was_annulled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("time_spent_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("study_session_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("answered_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index("ix_equh_user_provider_ext", "external_question_user_history", ["user_id", "provider_code", "external_question_id"])

    op.create_table(
        "authorial_question_sync_registry",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("internal_question_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("questions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider_code", sa.String(64), nullable=False, server_default="api_das_questoes"),
        sa.Column("provider_external_id", sa.BigInteger(), nullable=True),
        sa.Column("sync_status", sa.String(40), nullable=False, server_default="draft"),
        sa.Column("approved_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("content_version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("license_clearance_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_student_private", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_third_party_protected", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.UniqueConstraint("internal_question_id", "provider_code", name="uq_aqsr_q_provider"),
        sa.CheckConstraint("is_student_private = false", name="ck_aqsr_no_student_private"),
        sa.CheckConstraint("is_third_party_protected = false", name="ck_aqsr_no_third_party"),
    )


def downgrade() -> None:
    op.drop_table("authorial_question_sync_registry")
    op.drop_index("ix_equh_user_provider_ext", table_name="external_question_user_history")
    op.drop_table("external_question_user_history")
    op.drop_table("question_contestations")
    op.drop_index("ix_tpm_lookup", table_name="taxonomy_provider_mappings")
    op.drop_table("taxonomy_provider_mappings")
    op.drop_index("ix_qpal_provider_created", table_name="question_provider_audit_logs")
    op.drop_table("question_provider_audit_logs")
    op.drop_index("ix_eqc_board_subject", table_name="external_question_cache")
    op.drop_index("ix_eqc_content_hash", table_name="external_question_cache")
    op.drop_index("ix_eqc_expires_at", table_name="external_question_cache")
    op.drop_table("external_question_cache")
    op.drop_index("ix_qpqc_provider_cycle", table_name="question_provider_quota_cycles")
    op.drop_table("question_provider_quota_cycles")
    op.drop_table("question_provider_configs")
