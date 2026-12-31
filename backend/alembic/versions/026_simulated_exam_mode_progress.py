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


# Keep non-default modes on downgrade. 025 ignores this backward-compatible
# extension and its server default covers rows inserted by the old application.
_PRESERVED = "rip026_preserved_mode"


def _columns():
    columns = {c["name"]: c for c in sa.inspect(op.get_bind()).get_columns("simulated_exams")}
    if "mode" in columns and _PRESERVED in columns:
        raise RuntimeError("Ambiguous simulated exam mode columns")
    for name in ("mode", _PRESERVED):
        if name in columns:
            col = columns[name]
            if (not isinstance(col["type"], sa.VARCHAR) or col["type"].length != 30
                    or col["nullable"] or (col["default"] or "").split("::")[0] != "'standard'"):
                raise RuntimeError("Incompatible simulated exam mode column")
    return columns


def upgrade() -> None:
    columns = _columns()
    if _PRESERVED in columns:
        op.alter_column("simulated_exams", _PRESERVED, new_column_name="mode")
    elif "mode" not in columns:
        op.add_column(
            "simulated_exams",
            sa.Column("mode", sa.String(length=30), nullable=False, server_default="standard"),
        )


def downgrade() -> None:
    if "mode" in _columns():
        op.alter_column("simulated_exams", "mode", new_column_name=_PRESERVED)
