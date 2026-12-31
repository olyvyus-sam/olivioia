"""MOY-FIX-01: persist simulated exam mode (standard/adaptive) for saved/retake flows.

Revision ID: 026_simulated_exam_mode
Revises: 025_cancellation_requests
Create Date: 2026-12-31
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "026_simulated_exam_mode"
down_revision: Union[str, None] = "025_cancellation_requests"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    columns = {col["name"] for col in inspector.get_columns("simulated_exams")}
    if "mode" not in columns:
        op.add_column(
            "simulated_exams",
            sa.Column("mode", sa.String(length=30), nullable=False, server_default="standard"),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    columns = {col["name"] for col in inspector.get_columns("simulated_exams")}
    if "mode" in columns:
        op.drop_column("simulated_exams", "mode")
