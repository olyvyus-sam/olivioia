"""add plan_code and pause columns to access_entitlements

Revision ID: 009
Revises: 008
Create Date: 2026-12-03 15:30:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("access_entitlements", sa.Column("plan_code", sa.String(length=50), nullable=True))
    op.add_column("access_entitlements", sa.Column("paused_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        "access_entitlements",
        sa.Column("pause_used_count", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_index("ix_access_entitlements_plan_code", "access_entitlements", ["plan_code"])


def downgrade() -> None:
    op.drop_index("ix_access_entitlements_plan_code", table_name="access_entitlements")
    op.drop_column("access_entitlements", "pause_used_count")
    op.drop_column("access_entitlements", "paused_at")
    op.drop_column("access_entitlements", "plan_code")
