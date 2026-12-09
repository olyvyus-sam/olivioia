from sqlalchemy import Index, UniqueConstraint
from datetime import date
from typing import List, Optional
from sqlalchemy import Boolean, Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class ExamBoard(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "exam_boards"

    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    historical_tendencies: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    exams: Mapped[List["Exam"]] = relationship("Exam", back_populates="board")


class Exam(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "exams"

    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    organization: Mapped[str] = mapped_column(String(200), nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    state: Mapped[Optional[str]] = mapped_column(String(2), nullable=True) # UF ou 'BR'
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    
    board_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="SET NULL"), nullable=True
    )

    board: Mapped[Optional["ExamBoard"]] = relationship("ExamBoard", back_populates="exams")
    notices: Mapped[List["ExamNotice"]] = relationship("ExamNotice", back_populates="exam", cascade="all, delete-orphan")


class ExamNotice(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "exam_notices"

    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    notice_number: Mapped[str] = mapped_column(String(50), nullable=False)
    version_sequence: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    is_rectification: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    publication_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    test_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    original_file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    parsed_metadata: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    exam: Mapped["Exam"] = relationship("Exam", back_populates="notices")
    disciplines: Mapped[List["Discipline"]] = relationship("Discipline", back_populates="notice", cascade="all, delete-orphan")
    positions: Mapped[List["ExamPosition"]] = relationship("ExamPosition", back_populates="notice", cascade="all, delete-orphan")


class ExamPosition(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "exam_positions"

    notice_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_notices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    position_code: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    area: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    specialty: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    locality: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    validation_status: Mapped[str] = mapped_column(String(40), default="LEGACY_UNVERIFIED", nullable=False)
    education_level: Mapped[str] = mapped_column(String(100), default="não informado", nullable=False)
    requirements: Mapped[str] = mapped_column(Text, default="não informado", nullable=False)
    salary_raw: Mapped[str] = mapped_column(String(100), default="não informado", nullable=False)
    vacancies_direct: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    vacancies_cr: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False) # Cadastro de Reserva
    test_stages: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    discursive_test_rules: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    notice: Mapped["ExamNotice"] = relationship("ExamNotice", back_populates="positions")


class Discipline(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "disciplines"

    notice_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_notices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    weight: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    validation_status: Mapped[str] = mapped_column(String(40), default="LEGACY_UNVERIFIED", nullable=False)
    evidence_document_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("documents.id", ondelete="SET NULL"), nullable=True
    )
    evidence_page: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    evidence_excerpt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    notice: Mapped["ExamNotice"] = relationship("ExamNotice", back_populates="disciplines")
    topics: Mapped[List["Topic"]] = relationship("Topic", back_populates="discipline", cascade="all, delete-orphan")


class Topic(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "topics"

    discipline_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("disciplines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(Text, nullable=False)
    parent_topic_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("topics.id", ondelete="CASCADE"), nullable=True
    )
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    validation_status: Mapped[str] = mapped_column(String(40), default="LEGACY_UNVERIFIED", nullable=False)
    evidence_document_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("documents.id", ondelete="SET NULL"), nullable=True
    )
    evidence_page: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    evidence_excerpt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    scope_position_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_positions.id", ondelete="CASCADE"), nullable=True, index=True
    )

    discipline: Mapped["Discipline"] = relationship("Discipline", back_populates="topics")



class PositionDiscipline(Base, UUIDMixin, TimestampMixin):
    """
    Associação explícita Concurso + Versão Documental (ExamNotice) + Cargo/Especialidade <-> Disciplina.
    Suporta disciplinas comuns (COMMON_ALL, COMMON_GROUP) e exclusivas (SPECIFIC, SPECIALTY_SPECIFIC),
    com rastreabilidade de evidência documental e estado de validação independente.
    """

    __tablename__ = "position_disciplines"
    __table_args__ = (
        UniqueConstraint("notice_id", "position_id", "discipline_id", name="uq_pos_disc_notice"),
    )

    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    notice_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_notices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_positions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    discipline_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("disciplines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    scope_type: Mapped[str] = mapped_column(String(30), default="SPECIFIC", nullable=False)
    weight_override: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    question_count_override: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    validation_status: Mapped[str] = mapped_column(String(40), default="PENDING", nullable=False)
    evidence_document_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("documents.id", ondelete="SET NULL"), nullable=True
    )
    evidence_page: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    evidence_excerpt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
