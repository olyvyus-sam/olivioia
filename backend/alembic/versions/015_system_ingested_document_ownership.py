"""Allow explicitly system-owned official research documents.

Revision ID: 015
Revises: 014
"""

from alembic import op

revision = "015"
down_revision = "014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Existing subscriber documents remain owned by their original user.
    # NULL is reserved for the explicitly marked official research monitor.
    op.execute("ALTER TABLE documents ALTER COLUMN user_id DROP NOT NULL")


def downgrade() -> None:
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM documents WHERE user_id IS NULL) THEN
                RAISE EXCEPTION 'Cannot restore documents.user_id NOT NULL while system-ingested documents exist';
            END IF;
        END $$
    """)
    op.execute("ALTER TABLE documents ALTER COLUMN user_id SET NOT NULL")
