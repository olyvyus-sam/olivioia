"""adaptive learning fsrs and study plans

Revision ID: 006
Revises: 005
Create Date: 2026-11-15 11:40:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '006'
down_revision = '005_questions'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Enums com proteção contra duplicação
    op.execute("DO $$ BEGIN CREATE TYPE flashcard_state_enum AS ENUM ('new', 'learning', 'review', 'relearning'); EXCEPTION WHEN duplicate_object THEN null; END $$;")
    flashcard_state = postgresql.ENUM('new', 'learning', 'review', 'relearning', name='flashcard_state_enum', create_type=False)

    op.execute("DO $$ BEGIN CREATE TYPE flashcard_rating_enum AS ENUM ('again', 'hard', 'good', 'easy'); EXCEPTION WHEN duplicate_object THEN null; END $$;")
    flashcard_rating = postgresql.ENUM('again', 'hard', 'good', 'easy', name='flashcard_rating_enum', create_type=False)

    # 1. Flashcards
    op.create_table(
        'flashcards',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('exam_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id', ondelete='SET NULL'), nullable=True),
        sa.Column('discipline_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('disciplines.id', ondelete='SET NULL'), nullable=True),
        sa.Column('topic_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('topics.id', ondelete='SET NULL'), nullable=True),
        sa.Column('front', sa.Text(), nullable=False),
        sa.Column('back', sa.Text(), nullable=False),
        sa.Column('source_reference', sa.String(length=255), server_default='Material do Aluno', nullable=False),
        sa.Column('difficulty', sa.Float(), server_default='5.0', nullable=False),
        sa.Column('stability', sa.Float(), server_default='1.0', nullable=False),
        sa.Column('reps', sa.Integer(), server_default='0', nullable=False),
        sa.Column('lapses', sa.Integer(), server_default='0', nullable=False),
        sa.Column('state', flashcard_state, server_default='new', nullable=False),
        sa.Column('next_review_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('last_review_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_flashcards_user_id', 'flashcards', ['user_id'])
    op.create_index('ix_flashcards_exam_id', 'flashcards', ['exam_id'])
    op.create_index('ix_flashcards_discipline_id', 'flashcards', ['discipline_id'])
    op.create_index('ix_flashcards_state', 'flashcards', ['state'])
    op.create_index('ix_flashcards_next_review_at', 'flashcards', ['next_review_at'])

    # 2. Flashcard Reviews
    op.create_table(
        'flashcard_reviews',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('flashcard_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('flashcards.id', ondelete='CASCADE'), nullable=False),
        sa.Column('rating', flashcard_rating, nullable=False),
        sa.Column('review_duration_ms', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_flashcard_reviews_flashcard_id', 'flashcard_reviews', ['flashcard_id'])

    # 3. Study Plans
    op.create_table(
        'study_plans',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('exam_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('exams.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('hours_per_day', sa.Float(), server_default='3.0', nullable=False),
        sa.Column('days_per_week', sa.Integer(), server_default='6', nullable=False),
        sa.Column('target_date', sa.Date(), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_study_plans_user_id', 'study_plans', ['user_id'])
    op.create_index('ix_study_plans_exam_id', 'study_plans', ['exam_id'])
    op.create_index('ix_study_plans_is_active', 'study_plans', ['is_active'])

    # 4. Study Plan Items
    op.create_table(
        'study_plan_items',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('study_plan_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('study_plans.id', ondelete='CASCADE'), nullable=False),
        sa.Column('discipline_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('disciplines.id', ondelete='SET NULL'), nullable=True),
        sa.Column('topic_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('topics.id', ondelete='SET NULL'), nullable=True),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('item_type', sa.String(length=50), server_default='theory', nullable=False),
        sa.Column('target_date', sa.Date(), nullable=False),
        sa.Column('allocated_minutes', sa.Integer(), server_default='60', nullable=False),
        sa.Column('is_completed', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_study_plan_items_study_plan_id', 'study_plan_items', ['study_plan_id'])
    op.create_index('ix_study_plan_items_target_date', 'study_plan_items', ['target_date'])
    op.create_index('ix_study_plan_items_is_completed', 'study_plan_items', ['is_completed'])

    # 5. Student Topic Mastery
    op.create_table(
        'student_topic_mastery',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('topic_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('topics.id', ondelete='CASCADE'), nullable=False),
        sa.Column('discipline_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('disciplines.id', ondelete='CASCADE'), nullable=False),
        sa.Column('mastery_score', sa.Float(), server_default='0.0', nullable=False),
        sa.Column('total_questions_attempted', sa.Integer(), server_default='0', nullable=False),
        sa.Column('correct_questions_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('flashcards_reviewed_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_student_topic_mastery_user_id', 'student_topic_mastery', ['user_id'])
    op.create_index('ix_student_topic_mastery_topic_id', 'student_topic_mastery', ['topic_id'])


def downgrade() -> None:
    op.drop_table('student_topic_mastery')
    op.drop_table('study_plan_items')
    op.drop_table('study_plans')
    op.drop_table('flashcard_reviews')
    op.drop_table('flashcards')
    op.execute('DROP TYPE IF EXISTS flashcard_rating_enum;')
    op.execute('DROP TYPE IF EXISTS flashcard_state_enum;')
