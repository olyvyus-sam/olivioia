"""Add nullable user CPF lookup identifiers required by the current model.

Revision ID: 016
Revises: 015
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "016"
down_revision: Union[str, None] = "015"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("cpf", sa.String(length=14), nullable=True))
    op.add_column("users", sa.Column("cpf_hmac", sa.String(length=64), nullable=True))
    op.create_index("ix_users_cpf", "users", ["cpf"], unique=True)
    op.create_index("ix_users_cpf_hmac", "users", ["cpf_hmac"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_users_cpf_hmac", table_name="users")
    op.drop_index("ix_users_cpf", table_name="users")
    op.drop_column("users", "cpf_hmac")
    op.drop_column("users", "cpf")
