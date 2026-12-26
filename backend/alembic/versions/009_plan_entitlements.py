"""add plan_code and pause columns to access_entitlements

Revision ID: 009
Revises: 008
Create Date: 2026-12-03 15:30:00.000000
"""

from alembic import op

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Older installations could have created this table outside Alembic.
    op.execute("""
        CREATE TABLE IF NOT EXISTS access_entitlements (
            id UUID PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            access_type VARCHAR(50) NOT NULL,
            starts_at TIMESTAMPTZ NOT NULL,
            expires_at TIMESTAMPTZ NOT NULL,
            status VARCHAR(50) NOT NULL,
            source VARCHAR(100) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
    """)
    op.execute("""
        ALTER TABLE access_entitlements
            ADD COLUMN IF NOT EXISTS plan_code VARCHAR(50),
            ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS pause_used_count INTEGER NOT NULL DEFAULT 0
    """)
    for column in ("user_id", "access_type", "expires_at", "status", "plan_code"):
        op.execute(
            f"CREATE INDEX IF NOT EXISTS ix_access_entitlements_{column} "
            f"ON access_entitlements ({column})"
        )


def downgrade() -> None:
    # Preserve entitlements because the table might predate Alembic.
    op.drop_index("ix_access_entitlements_plan_code", table_name="access_entitlements")
    op.drop_column("access_entitlements", "pause_used_count")
    op.drop_column("access_entitlements", "paused_at")
    op.drop_column("access_entitlements", "plan_code")
