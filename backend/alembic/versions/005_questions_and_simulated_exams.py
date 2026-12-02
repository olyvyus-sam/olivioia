"""questions_and_simulated_exams

Revision ID: 005_questions_and_simulated_exams
Revises: 004_study_summaries
Create Date: 2026-11-15 11:30:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '005_questions'
down_revision: Union[str, None] = '004_study_summaries'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("DO $$ BEGIN CREATE TYPE question_type_enum AS ENUM ('multipla_escolha_4', 'multipla_escolha_5', 'certo_errado', 'discursiva'); EXCEPTION WHEN duplicate_object THEN null; END $$;")
    question_type_enum = postgresql.ENUM(
        'multipla_escolha_4',
        'multipla_escolha_5',
        'certo_errado',
        'discursiva',
        name='question_type_enum',
        create_type=False,
    )

    # 1. Tabela questions
    op.create_table(
        'questions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('exam_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id', ondelete='SET NULL'), nullable=True),
        sa.Column('discipline_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('disciplines.id', ondelete='SET NULL'), nullable=True),
        sa.Column('topic_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('topics.id', ondelete='SET NULL'), nullable=True),
        sa.Column('board_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('exam_boards.id', ondelete='SET NULL'), nullable=True),
        sa.Column('question_type', question_type_enum, server_default='multipla_escolha_5', nullable=False),
        sa.Column('difficulty_level', sa.Integer(), server_default='3', nullable=False),
        sa.Column('statement', sa.Text(), nullable=False),
        sa.Column('options_json', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
        sa.Column('correct_option', sa.String(length=10), nullable=False),
        sa.Column('justification', sa.Text(), nullable=False),
        sa.Column('distractor_explanations', postgresql.JSONB(astext_type=sa.Text()), server_default='{}', nullable=False),
        sa.Column('source_reference', sa.String(length=255), nullable=False),
        sa.Column('cognitive_skill', sa.String(length=100), server_default='Aplicação de Norma', nullable=False),
        sa.Column('is_ai_generated', sa.Boolean(), server_default='true', nullable=False),
        sa.Column('official_exam_name', sa.String(length=255), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index(op.f('ix_questions_exam_id'), 'questions', ['exam_id'], unique=False)
    op.create_index(op.f('ix_questions_discipline_id'), 'questions', ['discipline_id'], unique=False)
    op.create_index(op.f('ix_questions_difficulty_level'), 'questions', ['difficulty_level'], unique=False)
    op.create_index(op.f('ix_questions_is_ai_generated'), 'questions', ['is_ai_generated'], unique=False)

    # 2. Tabela simulated_exams
    op.create_table(
        'simulated_exams',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('exam_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id', ondelete='SET NULL'), nullable=True),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('total_questions', sa.Integer(), server_default='20', nullable=False),
        sa.Column('duration_minutes', sa.Integer(), server_default='60', nullable=False),
        sa.Column('question_ids', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index(op.f('ix_simulated_exams_user_id'), 'simulated_exams', ['user_id'], unique=False)

    # 3. Tabela simulated_exam_attempts
    op.create_table(
        'simulated_exam_attempts',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('simulated_exam_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('simulated_exams.id', ondelete='CASCADE'), nullable=False),
        sa.Column('total_score', sa.Float(), server_default='0.0', nullable=False),
        sa.Column('correct_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('incorrect_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('time_spent_seconds', sa.Integer(), server_default='0', nullable=False),
        sa.Column('breakdown_by_discipline', postgresql.JSONB(astext_type=sa.Text()), server_default='{}', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index(op.f('ix_simulated_exam_attempts_user_id'), 'simulated_exam_attempts', ['user_id'], unique=False)
    op.create_index(op.f('ix_simulated_exam_attempts_simulated_exam_id'), 'simulated_exam_attempts', ['simulated_exam_id'], unique=False)

    # 4. Tabela question_attempts
    op.create_table(
        'question_attempts',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('question_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('questions.id', ondelete='CASCADE'), nullable=False),
        sa.Column('simulated_exam_attempt_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('simulated_exam_attempts.id', ondelete='SET NULL'), nullable=True),
        sa.Column('selected_option', sa.String(length=10), nullable=False),
        sa.Column('is_correct', sa.Boolean(), nullable=False),
        sa.Column('time_spent_seconds', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index(op.f('ix_question_attempts_user_id'), 'question_attempts', ['user_id'], unique=False)
    op.create_index(op.f('ix_question_attempts_question_id'), 'question_attempts', ['question_id'], unique=False)
    op.create_index(op.f('ix_question_attempts_is_correct'), 'question_attempts', ['is_correct'], unique=False)


def downgrade() -> None:
    op.drop_table('question_attempts')
    op.drop_table('simulated_exam_attempts')
    op.drop_table('simulated_exams')
    op.drop_table('questions')
    op.execute('DROP TYPE IF EXISTS question_type_enum')
