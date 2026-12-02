"""exam_positions

Revision ID: 003_exam_positions
Revises: 002_documents_and_rag
Create Date: 2026-11-15 11:15:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '003_exam_positions'
down_revision: Union[str, None] = '002_documents_and_rag'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'exam_positions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('notice_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('exam_notices.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('education_level', sa.String(length=100), server_default='não informado', nullable=False),
        sa.Column('requirements', sa.Text(), server_default='não informado', nullable=False),
        sa.Column('salary_raw', sa.String(length=100), server_default='não informado', nullable=False),
        sa.Column('vacancies_direct', sa.Integer(), server_default='0', nullable=False),
        sa.Column('vacancies_cr', sa.Boolean(), server_default='false', nullable=False),
        sa.Column('test_stages', postgresql.JSONB(astext_type=sa.Text()), server_default='{}', nullable=False),
        sa.Column('discursive_test_rules', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index(op.f('ix_exam_positions_notice_id'), 'exam_positions', ['notice_id'], unique=False)
    op.create_index(op.f('ix_exam_positions_title'), 'exam_positions', ['title'], unique=False)


def downgrade() -> None:
    op.drop_table('exam_positions')
