"""Vincula questões BancaDNA geradas diretamente ao usuário para contabilizar cota.

Revision ID: 023_banca_question_user
Revises: 022_moy_mcp_gateway
Create Date: 2026-12-28
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "023_banca_question_user"
down_revision = "022_moy_mcp_gateway"
branch_labels = None
depends_on = None

TABLE_NAME = "generated_banca_questions"
COLUMN_NAME = "generated_by_user_id"
FK_NAME = "fk_generated_banca_questions_generated_by_user_id_users"
INDEX_NAME = "ix_generated_banca_questions_generated_by_user_id"


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if TABLE_NAME not in set(inspector.get_table_names()):
        return

    columns = {col["name"] for col in inspector.get_columns(TABLE_NAME)}
    if COLUMN_NAME not in columns:
        op.add_column(
            TABLE_NAME,
            sa.Column(COLUMN_NAME, postgresql.UUID(as_uuid=True), nullable=True),
        )

    fk_names = {fk["name"] for fk in inspector.get_foreign_keys(TABLE_NAME) if fk.get("name")}
    if FK_NAME not in fk_names:
        op.create_foreign_key(
            FK_NAME,
            TABLE_NAME,
            "users",
            [COLUMN_NAME],
            ["id"],
            ondelete="SET NULL",
        )

    index_names = {idx["name"] for idx in inspector.get_indexes(TABLE_NAME) if idx.get("name")}
    if INDEX_NAME not in index_names:
        op.create_index(INDEX_NAME, TABLE_NAME, [COLUMN_NAME])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if TABLE_NAME not in set(inspector.get_table_names()):
        return

    index_names = {idx["name"] for idx in inspector.get_indexes(TABLE_NAME) if idx.get("name")}
    if INDEX_NAME in index_names:
        op.drop_index(INDEX_NAME, table_name=TABLE_NAME)

    fk_names = {fk["name"] for fk in inspector.get_foreign_keys(TABLE_NAME) if fk.get("name")}
    if FK_NAME in fk_names:
        op.drop_constraint(FK_NAME, TABLE_NAME, type_="foreignkey")

    columns = {col["name"] for col in inspector.get_columns(TABLE_NAME)}
    if COLUMN_NAME in columns:
        op.drop_column(TABLE_NAME, COLUMN_NAME)
