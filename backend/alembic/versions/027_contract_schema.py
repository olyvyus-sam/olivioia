"""Provision the contract tables before the first financial request.

Frozen from contracts_service at 6a0e565. No legal seeding, activation or payments.
"""
from alembic import op
import sqlalchemy as sa

revision = "027_contract_schema"
down_revision = "026_simulated_exam_mode"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    for ddl in (
        """
        CREATE TABLE IF NOT EXISTS contract_templates (
            id UUID PRIMARY KEY,
            slug VARCHAR(60) UNIQUE NOT NULL,
            name VARCHAR(255) NOT NULL,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_versions (
            id UUID PRIMARY KEY,
            template_id UUID NOT NULL REFERENCES contract_templates(id),
            version VARCHAR(20) NOT NULL,
            title VARCHAR(255) NOT NULL,
            content_template TEXT NOT NULL,
            content_sha256 VARCHAR(64) NOT NULL,
            change_summary TEXT,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            published_by VARCHAR(120),
            published_at TIMESTAMPTZ NULL,
            effective_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (template_id, version)
        )
        """,
        "ALTER TABLE contract_versions ALTER COLUMN published_at DROP NOT NULL",
        """
        CREATE TABLE IF NOT EXISTS commercial_offer_snapshots (
            id UUID PRIMARY KEY,
            offer_code VARCHAR(40) UNIQUE NOT NULL,
            plan_code VARCHAR(30) NOT NULL,
            plan_name VARCHAR(120) NOT NULL,
            duration_months INTEGER NOT NULL,
            duration_days INTEGER NOT NULL,
            modality VARCHAR(40) NOT NULL,
            auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
            original_price_cents INTEGER NOT NULL,
            discount_percentage INTEGER NOT NULL DEFAULT 0,
            final_price_cents INTEGER NOT NULL,
            payment_method VARCHAR(40) NOT NULL DEFAULT 'PIX (AbacatePay)',
            benefits_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            limits_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            cancellation_rules TEXT NOT NULL,
            withdrawal_rules TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS customer_contracts (
            id UUID PRIMARY KEY,
            contract_number VARCHAR(32) UNIQUE NOT NULL,
            verification_code VARCHAR(64) UNIQUE NOT NULL,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            contract_version_id UUID NOT NULL REFERENCES contract_versions(id),
            contract_version_label VARCHAR(20) NOT NULL,
            offer_snapshot_id UUID NOT NULL REFERENCES commercial_offer_snapshots(id),
            terms_version VARCHAR(20) NOT NULL DEFAULT '1.0',
            privacy_version VARCHAR(20) NOT NULL DEFAULT '1.0',
            contract_status VARCHAR(32) NOT NULL DEFAULT 'awaiting_payment',
            payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
            subscription_status VARCHAR(32) NOT NULL DEFAULT 'inactive',
            rendered_text TEXT NOT NULL,
            content_sha256 VARCHAR(64) NOT NULL,
            external_payment_id VARCHAR(120),
            starts_at TIMESTAMPTZ,
            expires_at TIMESTAMPTZ,
            accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            formalized_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_customer_contracts_user
        ON customer_contracts (user_id, created_at DESC)
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_customer_contracts_payment
        ON customer_contracts (external_payment_id)
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_acceptances (
            id UUID PRIMARY KEY,
            contract_id UUID NOT NULL REFERENCES customer_contracts(id) ON DELETE CASCADE,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            contract_version_label VARCHAR(20) NOT NULL,
            offer_snapshot_id UUID NOT NULL REFERENCES commercial_offer_snapshots(id),
            session_id VARCHAR(80),
            content_sha256 VARCHAR(64) NOT NULL,
            checkbox_text TEXT NOT NULL,
            ip_hash VARCHAR(64),
            user_agent VARCHAR(255),
            accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_events (
            id UUID PRIMARY KEY,
            contract_id UUID NOT NULL REFERENCES customer_contracts(id) ON DELETE CASCADE,
            user_id UUID REFERENCES users(id) ON DELETE SET NULL,
            event_type VARCHAR(60) NOT NULL,
            actor VARCHAR(120) NOT NULL DEFAULT 'system',
            details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS contract_documents (
            id UUID PRIMARY KEY,
            contract_id UUID NOT NULL REFERENCES customer_contracts(id) ON DELETE CASCADE,
            filename VARCHAR(180) NOT NULL,
            file_path TEXT NOT NULL,
            file_sha256 VARCHAR(64) NOT NULL,
            size_bytes INTEGER NOT NULL,
            generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """,
    ):
        bind.exec_driver_sql(ddl)
    columns = {c["name"]: c["type"] for c in sa.inspect(bind).get_columns("customer_contracts")}
    for name in ("terms_version", "privacy_version"):
        if isinstance(columns[name], sa.String) and 0 < (columns[name].length or 0) < 32:
            op.alter_column("customer_contracts", name, type_=sa.String(32))


def downgrade():
    # 026 already uses these tables and may have created them at runtime.
    # Never drop contracts, audit records or pre-existing data.
    pass
