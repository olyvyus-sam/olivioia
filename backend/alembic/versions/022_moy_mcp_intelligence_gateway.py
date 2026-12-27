"""MOY MCP Intelligence Gateway — tabelas canônicas de provedores, auditoria, oportunidades, watchlist e retificações.

Revision ID: 022_moy_mcp_gateway
Revises: 021_b5_contracts_parity
Create Date: 2026-12-27
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "022_moy_mcp_gateway"
down_revision = "021_b5_contracts_parity"
branch_labels = None
depends_on = None


def _json_type():
    return sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "moy_mcp_provider_configs" not in existing:
        op.create_table(
            "moy_mcp_provider_configs",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("provider_code", sa.String(64), nullable=False),
            sa.Column("display_name", sa.String(140), nullable=False),
            sa.Column("category", sa.String(64), nullable=False),
            sa.Column("classification_label", sa.String(140), nullable=False),
            sa.Column("endpoint_url", sa.String(500), nullable=False),
            sa.Column("protocol_version", sa.String(32), nullable=True),
            sa.Column("priority", sa.Integer(), nullable=False, server_default="100"),
            sa.Column("status", sa.String(32), nullable=False, server_default="configured"),
            sa.Column("is_enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("authorization_status", sa.String(48), nullable=False, server_default="AUTHORIZED_RESTRICTED"),
            sa.Column("authorization_scope_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("terms_summary", sa.Text(), nullable=True),
            sa.Column("retention_policy_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("cache_policy_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("cache_ttl_seconds", sa.Integer(), nullable=False, server_default="900"),
            sa.Column("rate_limit_per_min", sa.Integer(), nullable=False, server_default="60"),
            sa.Column("auth_mode", sa.String(48), nullable=False, server_default="none"),
            sa.Column("capabilities_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("discovered_tools_json", _json_type(), nullable=False, server_default=sa.text("'[]'")),
            sa.Column("allowed_tools_json", _json_type(), nullable=False, server_default=sa.text("'[]'")),
            sa.Column("last_checked_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_query_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_response_summary", sa.String(500), nullable=True),
            sa.Column("last_latency_ms", sa.Float(), nullable=True),
            sa.Column("success_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("error_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("circuit_state", sa.String(24), nullable=False, server_default="CLOSED"),
            sa.Column("circuit_opened_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("failure_history_json", _json_type(), nullable=False, server_default=sa.text("'[]'")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.CheckConstraint("priority >= 1 AND priority <= 1000", name="ck_mcp_prov_priority_range"),
            sa.CheckConstraint("rate_limit_per_min >= 1", name="ck_mcp_prov_rate_limit_pos"),
            sa.CheckConstraint("cache_ttl_seconds >= 0", name="ck_mcp_prov_cache_ttl_nonneg"),
            sa.UniqueConstraint("provider_code", name="uq_moy_mcp_provider_code"),
        )
        op.create_index("ix_moy_mcp_provider_configs_provider_code", "moy_mcp_provider_configs", ["provider_code"], unique=True)
        op.create_index("ix_moy_mcp_provider_configs_category", "moy_mcp_provider_configs", ["category"])
        op.create_index("ix_moy_mcp_provider_configs_status", "moy_mcp_provider_configs", ["status"])

    if "moy_mcp_tool_audit_logs" not in existing:
        op.create_table(
            "moy_mcp_tool_audit_logs",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("provider_code", sa.String(64), nullable=False),
            sa.Column("tool_name", sa.String(96), nullable=False),
            sa.Column("action_type", sa.String(48), nullable=False, server_default="tool_call"),
            sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("sanitized_params_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("status", sa.String(32), nullable=False),
            sa.Column("http_status", sa.Integer(), nullable=True),
            sa.Column("latency_ms", sa.Float(), nullable=True),
            sa.Column("result_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("total_found", sa.Integer(), nullable=True),
            sa.Column("cache_hit", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("error_code", sa.String(64), nullable=True),
            sa.Column("error_message", sa.String(500), nullable=True),
            sa.Column("provenance_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )
        op.create_index("ix_mcp_audit_provider_created", "moy_mcp_tool_audit_logs", ["provider_code", "created_at"])
        op.create_index("ix_mcp_audit_tool_status", "moy_mcp_tool_audit_logs", ["tool_name", "status"])
        op.create_index("ix_moy_mcp_tool_audit_logs_user_id", "moy_mcp_tool_audit_logs", ["user_id"])

    if "moy_mcp_contest_opportunities" not in existing:
        op.create_table(
            "moy_mcp_contest_opportunities",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("provider_code", sa.String(64), nullable=False),
            sa.Column("external_id", sa.String(128), nullable=False),
            sa.Column("canonical_key", sa.String(160), nullable=False),
            sa.Column("title", sa.String(300), nullable=False),
            sa.Column("organization", sa.String(220), nullable=True),
            sa.Column("institution", sa.String(220), nullable=True),
            sa.Column("board_name", sa.String(140), nullable=True),
            sa.Column("sphere", sa.String(32), nullable=True),
            sa.Column("state", sa.String(16), nullable=True),
            sa.Column("city", sa.String(140), nullable=True),
            sa.Column("region", sa.String(32), nullable=True),
            sa.Column("location_scope", sa.String(48), nullable=True),
            sa.Column("positions_summary", sa.Text(), nullable=True),
            sa.Column("positions_json", _json_type(), nullable=False, server_default=sa.text("'[]'")),
            sa.Column("positions_total", sa.Integer(), nullable=True),
            sa.Column("area", sa.String(120), nullable=True),
            sa.Column("education_level", sa.String(120), nullable=True),
            sa.Column("vacancies_salary_raw", sa.String(240), nullable=True),
            sa.Column("registration_fee", sa.String(80), nullable=True),
            sa.Column("registration_start", sa.String(32), nullable=True),
            sa.Column("registration_end", sa.String(32), nullable=True),
            sa.Column("exam_date", sa.String(32), nullable=True),
            sa.Column("status_label", sa.String(80), nullable=True),
            sa.Column("is_open", sa.Boolean(), nullable=True),
            sa.Column("is_upcoming", sa.Boolean(), nullable=True),
            sa.Column("days_to_start", sa.Integer(), nullable=True),
            sa.Column("days_to_end", sa.Integer(), nullable=True),
            sa.Column("notice_number", sa.String(120), nullable=True),
            sa.Column("year", sa.Integer(), nullable=True),
            sa.Column("source_url", sa.String(700), nullable=True),
            sa.Column("official_url", sa.String(700), nullable=True),
            sa.Column("provenance_status", sa.String(48), nullable=False, server_default="INFORMACAO_DESCOBERTA"),
            sa.Column("provenance_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("evidences_json", _json_type(), nullable=False, server_default=sa.text("'[]'")),
            sa.Column("gaps_json", _json_type(), nullable=False, server_default=sa.text("'[]'")),
            sa.Column("content_hash", sa.String(64), nullable=False),
            sa.Column("version_number", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("linked_exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="SET NULL"), nullable=True),
            sa.Column("discovered_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("cache_expires_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("provider_code", "external_id", name="uq_mcp_opp_provider_external"),
        )
        op.create_index("ix_mcp_opp_uf_open", "moy_mcp_contest_opportunities", ["state", "is_open"])
        op.create_index("ix_mcp_opp_provenance", "moy_mcp_contest_opportunities", ["provenance_status"])
        op.create_index("ix_moy_mcp_contest_opportunities_canonical_key", "moy_mcp_contest_opportunities", ["canonical_key"])

    if "moy_mcp_user_watchlists" not in existing:
        op.create_table(
            "moy_mcp_user_watchlists",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("opportunity_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_mcp_contest_opportunities.id", ondelete="CASCADE"), nullable=False),
            sa.Column("target_position", sa.String(220), nullable=True),
            sa.Column("status", sa.String(32), nullable=False, server_default="monitoring"),
            sa.Column("user_preferences_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("notify_rectifications", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("last_checked_hash", sa.String(64), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "opportunity_id", name="uq_mcp_watchlist_user_opp"),
        )
        op.create_index("ix_mcp_watchlist_user_status", "moy_mcp_user_watchlists", ["user_id", "status"])

    if "moy_mcp_rectification_events" not in existing:
        op.create_table(
            "moy_mcp_rectification_events",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("opportunity_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_mcp_contest_opportunities.id", ondelete="CASCADE"), nullable=False),
            sa.Column("event_type", sa.String(48), nullable=False),
            sa.Column("source_provider", sa.String(64), nullable=False),
            sa.Column("source_url", sa.String(700), nullable=True),
            sa.Column("previous_hash", sa.String(64), nullable=True),
            sa.Column("new_hash", sa.String(64), nullable=False),
            sa.Column("diff_summary_json", _json_type(), nullable=False, server_default=sa.text("'{}'")),
            sa.Column("pedagogical_impact", sa.String(32), nullable=False, server_default="REVIEW_REQUIRED"),
            sa.Column("validation_status", sa.String(32), nullable=False, server_default="UNVALIDATED_DISCOVERY"),
            sa.Column("auto_applied_to_schedule", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("detected_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("validated_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )
        op.create_index("ix_mcp_rect_opp_detected", "moy_mcp_rectification_events", ["opportunity_id", "detected_at"])


def downgrade() -> None:
    for table in [
        "moy_mcp_rectification_events",
        "moy_mcp_user_watchlists",
        "moy_mcp_contest_opportunities",
        "moy_mcp_tool_audit_logs",
        "moy_mcp_provider_configs",
    ]:
        op.drop_table(table)
