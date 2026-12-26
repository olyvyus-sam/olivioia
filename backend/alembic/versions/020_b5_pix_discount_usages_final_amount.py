"""B5 Commercial parity: add final_amount_cents to pix_discount_usages idempotently.

Revision ID: 020_b5_pix_final_amount
Revises: 019_b5_pix_discount_usages
Create Date: 2026-12-25
"""

from alembic import op

revision = "020_b5_pix_final_amount"
down_revision = "019_b5_pix_discount_usages"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE pix_discount_usages ADD COLUMN IF NOT EXISTS final_amount_cents INT;")


def downgrade() -> None:
    op.execute("ALTER TABLE pix_discount_usages DROP COLUMN IF EXISTS final_amount_cents;")
