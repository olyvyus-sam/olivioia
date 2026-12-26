"""B5 Commercial parity: provision contracts & commercial offer snapshot tables via Alembic idempotently.

Revision ID: 021_b5_contracts_parity
Revises: 020_b5_pix_final_amount
Create Date: 2026-12-26
"""

from alembic import op

revision = "021_b5_contracts_parity"
down_revision = "020_b5_pix_final_amount"
branch_labels = None
depends_on = None


def upgrade() -> None:
    from app.core.database import Base
    import app.models  # noqa: F401
    try:
        import app.models.contract  # noqa: F401
    except Exception:
        pass
    try:
        import app.models.contracts  # noqa: F401
    except Exception:
        pass
    Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)


def downgrade() -> None:
    pass
