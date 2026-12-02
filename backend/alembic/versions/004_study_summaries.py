"""study_summaries

Revision ID: 004_study_summaries
Revises: 003_exam_positions
Create Date: 2026-11-15 11:25:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '004_study_summaries'
down_revision: Union[str, None] = '003_exam_positions'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Enum de tipos de resumo com proteção contra duplicação
    op.execute("DO $$ BEGIN CREATE TYPE summary_type_enum AS ENUM ('completo', 'objetivo', 'topicos', 'quadro_comparativo', 'glossario', 'mapa_conceitual', 'revisao_ultima_hora'); EXCEPTION WHEN duplicate_object THEN null; END $$;")
    summary_type_enum = postgresql.ENUM(
        'completo',
        'objetivo',
        'topicos',
        'quadro_comparativo',
        'glossario',
        'mapa_conceitual',
        'revisao_ultima_hora',
        name='summary_type_enum',
        create_type=False,
    )

    op.create_table(
        'study_summaries',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('exam_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id', ondelete='SET NULL'), nullable=True),
        sa.Column('discipline_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('disciplines.id', ondelete='SET NULL'), nullable=True),
        sa.Column('topic_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('topics.id', ondelete='SET NULL'), nullable=True),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('summary_type', summary_type_enum, server_default='topicos', nullable=False),
        sa.Column('content_markdown', sa.Text(), nullable=False),
        sa.Column('sources_cited_json', postgresql.JSONB(astext_type=sa.Text()), server_default='{}', nullable=False),
        sa.Column('tags', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
        sa.Column('is_favorite', sa.Boolean(), server_default='false', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index(op.f('ix_study_summaries_user_id'), 'study_summaries', ['user_id'], unique=False)
    op.create_index(op.f('ix_study_summaries_exam_id'), 'study_summaries', ['exam_id'], unique=False)
    op.create_index(op.f('ix_study_summaries_discipline_id'), 'study_summaries', ['discipline_id'], unique=False)
    op.create_index(op.f('ix_study_summaries_summary_type'), 'study_summaries', ['summary_type'], unique=False)


def downgrade() -> None:
    op.drop_table('study_summaries')
    op.execute('DROP TYPE IF EXISTS summary_type_enum')
