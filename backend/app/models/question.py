from datetime import datetime
import enum
from typing import List, Optional
from sqlalchemy import func, DateTime, UniqueConstraint, Boolean, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import SSOTArtifactMixin, TimestampMixin, UUIDMixin


class QuestionTypeEnum(str, enum.Enum):
    MULTIPLA_ESCOLHA_4 = "multipla_escolha_4"
    MULTIPLA_ESCOLHA_5 = "multipla_escolha_5"
    MULTIPLA_ESCOLHA_8 = "multipla_escolha_8"
    MULTIPLA_ESCOLHA_16 = "multipla_escolha_16"
    COMBINATORIA = "combinatoria"
    CERTO_ERRADO = "certo_errado"
    DISCURSIVA = "discursiva"


class Question(Base, UUIDMixin, TimestampMixin, SSOTArtifactMixin):
    __tablename__ = "questions"

    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    discipline_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("disciplines.id", ondelete="SET NULL"), nullable=True, index=True
    )
    topic_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("topics.id", ondelete="SET NULL"), nullable=True, index=True
    )
    board_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="SET NULL"), nullable=True, index=True
    )
    paper_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_papers.id", ondelete="SET NULL"), nullable=True, index=True
    )

    question_type: Mapped[QuestionTypeEnum] = mapped_column(
        Enum(QuestionTypeEnum, name="question_type_enum", values_callable=lambda obj: [e.value for e in obj]),
        default=QuestionTypeEnum.MULTIPLA_ESCOLHA_5,
        nullable=False,
        index=True,
    )
    difficulty_level: Mapped[int] = mapped_column(
        Integer, default=3, nullable=False, index=True
    ) # 1=Fundamentos, 2=Básico Aplicado, 3=Intermediário, 4=Avançado, 5=Alta Complexidade

    statement: Mapped[str] = mapped_column(Text, nullable=False)
    options_json: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    correct_option: Mapped[str] = mapped_column(String(10), nullable=False) # 'A', 'B', 'C', 'D', 'E' ou 'Certo'/'Errado'
    justification: Mapped[str] = mapped_column(Text, nullable=False)
    distractor_explanations: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    source_reference: Mapped[str] = mapped_column(String(255), nullable=False)
    cognitive_skill: Mapped[str] = mapped_column(String(100), default="Aplicação de Norma", nullable=False)

    is_ai_generated: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    official_exam_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Campos enriquecidos do Motor de Inteligência de Bancas
    question_number_in_paper: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    is_annulled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    answer_changed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    content_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    taxonomic_metadata: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    review_status: Mapped[str] = mapped_column(String(50), default="approved", nullable=False, index=True)

    attempts: Mapped[List["QuestionAttempt"]] = relationship(
        "QuestionAttempt", back_populates="question", cascade="all, delete-orphan"
    )
    exam_paper: Mapped[Optional["ExamPaper"]] = relationship(
        "ExamPaper", back_populates="questions"
    )


class QuestionAttempt(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "question_attempts"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    simulated_exam_attempt_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("simulated_exam_attempts.id", ondelete="SET NULL"), nullable=True, index=True
    )

    selected_option: Mapped[str] = mapped_column(String(10), nullable=False)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, index=True)
    time_spent_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    assertion_judgments: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    error_classification: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)

    question: Mapped["Question"] = relationship("Question", back_populates="attempts")


class SimulatedExam(Base, UUIDMixin, TimestampMixin, SSOTArtifactMixin):
    __tablename__ = "simulated_exams"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    total_questions: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    question_ids: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    study_session_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("study_plan_items.id", ondelete="SET NULL"), nullable=True, index=True
    )
    question_format: Mapped[str] = mapped_column(String(30), default="multipla_escolha_5", nullable=False)
    mode: Mapped[str] = mapped_column(String(30), default="standard", server_default="standard", nullable=False)
    answers_draft: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    assertion_judgments_draft: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="in_progress", nullable=False)
    elapsed_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class SimulatedExamAttempt(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "simulated_exam_attempts"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    simulated_exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("simulated_exams.id", ondelete="CASCADE"), nullable=False, index=True
    )

    total_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    correct_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    incorrect_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    time_spent_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    breakdown_by_discipline: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)


class UserQuestionExposure(Base, UUIDMixin, TimestampMixin):
    """
    Controle rígido anti-repetição por usuário:
    - seen_in_practice_count > 0: questão já entregue/vista na geração normal (NUNCA mais repetir em geração normal).
    - review_served_count >= 1: questão já retornou na sua ÚNICA revisão permitida (NUNCA mais retornar).
    """
    __tablename__ = "user_question_exposures"
    __table_args__ = (UniqueConstraint("user_id", "question_id", name="uq_user_question_exposure"),)

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    seen_in_practice_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    review_served_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=True
    )
    last_reviewed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
