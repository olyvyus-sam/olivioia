import enum
from datetime import datetime
from typing import List, Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class ExamPaperStatusEnum(str, enum.Enum):
    UPLOADED = "uploaded"
    EXTRACTED = "extracted"
    CLASSIFIED = "classified"
    PROCESSED = "processed"
    FAILED = "failed"


class ExamPaper(Base, UUIDMixin, TimestampMixin):
    """Caderno de prova oficial de concurso com gabarito associado."""
    __tablename__ = "exam_papers"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    institution: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    education_level: Mapped[str] = mapped_column(String(100), default="Superior", nullable=False)
    area: Mapped[str] = mapped_column(String(100), default="Geral", nullable=False, index=True)

    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_hash_sha256: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    answer_key_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    answer_key_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    total_questions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_classified: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(
        String(50), default=ExamPaperStatusEnum.UPLOADED.value, nullable=False, index=True
    )
    metadata_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    board: Mapped["ExamBoard"] = relationship("ExamBoard")
    questions: Mapped[List["Question"]] = relationship("Question", back_populates="exam_paper")


class BoardIntelligenceProfile(Base, UUIDMixin, TimestampMixin):
    """Perfil empírico calculado a partir de questões e provas reais da banca."""
    __tablename__ = "board_intelligence_profiles"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    discipline_name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True, index=True)
    area_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    career_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    sample_exams_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    sample_questions_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    sample_years_range: Mapped[str] = mapped_column(String(50), default="Recente", nullable=False)
    robustness_level: Mapped[str] = mapped_column(String(50), default="limited", nullable=False)

    style_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    topic_frequencies: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    cognitive_distribution: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    distractor_analysis: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    temporal_trends: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    calculated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    board: Mapped["ExamBoard"] = relationship("ExamBoard")


class StudentBoardStrategy(Base, UUIDMixin, TimestampMixin):
    """Estratégia personalizada cruzando edital, histórico da banca e erros/acertos do aluno."""
    __tablename__ = "student_board_strategies"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )

    priority_matrix: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    student_weaknesses: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    recommended_actions: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    calculated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
