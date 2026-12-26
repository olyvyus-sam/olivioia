"""B5 Commercial parity: provision pix_discount_usages via Alembic idempotently.

Revision ID: 019_b5_pix_discount_usages
Revises: 018_b1_security_mfa_csrf
Create Date: 2026-12-25
"""

from alembic import op

revision = "019_b5_pix_discount_usages"
down_revision = "018_b1_security_mfa_csrf"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS pix_discount_usages (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            cpf VARCHAR(14) NOT NULL UNIQUE,
            user_id UUID REFERENCES users(id) ON DELETE SET NULL,
            plan_code VARCHAR(50) NOT NULL,
            discount_percentage NUMERIC(5,2) NOT NULL,
            original_price_cents INT NOT NULL,
            discounted_price_cents INT NOT NULL,
            provider_payment_id VARCHAR(100),
            status VARCHAR(50) DEFAULT 'PENDING',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_pix_discount_usages_provider_payment_id ON pix_discount_usages (provider_payment_id);"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_pix_discount_usages_provider_payment_id;")
    op.execute("DROP TABLE IF EXISTS pix_discount_usages;")
