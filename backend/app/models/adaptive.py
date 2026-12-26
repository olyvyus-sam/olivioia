import enum
from datetime import date, datetime
from typing import List, Optional
from sqlalchemy import Boolean, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import SSOTArtifactMixin, TimestampMixin, UUIDMixin


class FlashcardStateEnum(str, enum.Enum):
    NEW = "new"
    LEARNING = "learning"
    REVIEW = "review"
    RELEARNING = "relearning"


class FlashcardRatingEnum(str, enum.Enum):
    AGAIN = "again"  # 1 - Esqueci
    HARD = "hard"    # 2 - Difícil
    GOOD = "good"    # 3 - Bom
    EASY = "easy"    # 4 - Fácil


class Flashcard(Base, UUIDMixin, TimestampMixin, SSOTArtifactMixin):
    __tablename__ = "flashcards"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    discipline_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("disciplines.id", ondelete="SET NULL"), nullable=True, index=True
    )
    topic_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("topics.id", ondelete="SET NULL"), nullable=True
    )

    front: Mapped[str] = mapped_column(Text, nullable=False)
    back: Mapped[str] = mapped_column(Text, nullable=False)
    source_reference: Mapped[str] = mapped_column(String(255), default="Material do Aluno", nullable=False)
    artifact_origin: Mapped[str] = mapped_column(String(20), default="legacy", server_default="legacy", nullable=False)

    # Parâmetros FSRS (Free Spaced Repetition Scheduler)
    difficulty: Mapped[float] = mapped_column(Float, default=5.0, nullable=False) # Escala 1.0 a 10.0
    stability: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)   # Estabilidade em dias
    reps: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    lapses: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    state: Mapped[FlashcardStateEnum] = mapped_column(
        Enum(FlashcardStateEnum, name="flashcard_state_enum", values_callable=lambda obj: [e.value for e in obj]),
        default=FlashcardStateEnum.NEW,
        nullable=False,
        index=True,
    )
    next_review_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )
    last_review_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    reviews: Mapped[List["FlashcardReview"]] = relationship(
        "FlashcardReview", back_populates="flashcard", cascade="all, delete-orphan"
    )


class FlashcardReview(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "flashcard_reviews"

    flashcard_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("flashcards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    rating: Mapped[FlashcardRatingEnum] = mapped_column(
        Enum(FlashcardRatingEnum, name="flashcard_rating_enum", values_callable=lambda obj: [e.value for e in obj]), nullable=False
    )
    review_duration_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    flashcard: Mapped["Flashcard"] = relationship("Flashcard", back_populates="reviews")


class StudyPlan(Base, UUIDMixin, TimestampMixin, SSOTArtifactMixin):
    __tablename__ = "study_plans"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_positions.id", ondelete="SET NULL"), nullable=True
    )
    notice_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_notices.id", ondelete="SET NULL"), nullable=True
    )

    title: Mapped[str] = mapped_column(Text, nullable=False)
    hours_per_day: Mapped[float] = mapped_column(Float, default=3.0, nullable=False)
    days_per_week: Mapped[int] = mapped_column(Integer, default=6, nullable=False)
    target_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)

    items: Mapped[List["StudyPlanItem"]] = relationship(
        "StudyPlanItem", back_populates="plan", cascade="all, delete-orphan"
    )


class StudyPlanItem(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "study_plan_items"

    study_plan_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("study_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    discipline_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("disciplines.id", ondelete="SET NULL"), nullable=True, index=True
    )
    topic_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("topics.id", ondelete="SET NULL"), nullable=True
    )

    title: Mapped[str] = mapped_column(Text, nullable=False)
    item_type: Mapped[str] = mapped_column(String(50), default="theory", nullable=False) # theory, questions, revision, simulated_exam
    target_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    allocated_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Ciclo de vida da Sessão de Estudo + Revisões Espaçadas (1, 3, 7, 14, 21 dias)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False, index=True)
    study_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    topic_studied: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    revision_index: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_item_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("study_plan_items.id", ondelete="SET NULL"), nullable=True, index=True
    )
    topic_title: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    discipline_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    plan: Mapped["StudyPlan"] = relationship("StudyPlan", back_populates="items")


class StudySessionGuide(Base, UUIDMixin, TimestampMixin, SSOTArtifactMixin):
    __tablename__ = "study_session_guides"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True
    )
    discipline_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("disciplines.id", ondelete="SET NULL"), nullable=True
    )
    topic_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("topics.id", ondelete="SET NULL"), nullable=True, index=True
    )
    topic_key: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    topic_title: Mapped[str] = mapped_column(Text, nullable=False)
    discipline_name: Mapped[str] = mapped_column(String(200), nullable=False)
    board_name: Mapped[str] = mapped_column(String(150), default="Geral", nullable=False)
    guide_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)


class StudentTopicMastery(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "student_topic_mastery"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    topic_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("topics.id", ondelete="CASCADE"), nullable=False, index=True
    )
    discipline_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("disciplines.id", ondelete="CASCADE"), nullable=False, index=True
    )

    mastery_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False) # 0.0 a 100.0%
    total_questions_attempted: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    correct_questions_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    flashcards_reviewed_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
