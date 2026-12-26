import enum
from datetime import datetime
from typing import Optional, List
from sqlalchemy import Boolean, DateTime, Enum, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class ProcessingJobStatusEnum(str, enum.Enum):
    QUEUED = "QUEUED"
    VALIDATING = "VALIDATING"
    EXTRACTING = "EXTRACTING"
    IDENTIFYING = "IDENTIFYING"
    RESEARCHING = "RESEARCHING"
    INDEXING = "INDEXING"
    BUILDING_STUDY_PLAN = "BUILDING_STUDY_PLAN"
    VALIDATING_OUTPUT = "VALIDATING_OUTPUT"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    RETRYING = "RETRYING"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    CANCELLED = "CANCELLED"


class QuestionOriginEnum(str, enum.Enum):
    OFFICIAL_EXAM = "official_exam"            # Questão original de prova oficial
    AI_GENERATED = "ai_generated"              # Questão autoral gerada por IA
    ADAPTED_AUTHORIZED = "adapted_authorized"  # Questão adaptada de material autorizado
    MANUAL_ENTRY = "manual_entry"              # Questão cadastrada manualmente


class UserExam(Base, UUIDMixin, TimestampMixin):
    """Concursos do catálogo compartilhado adicionados à área pessoal de cada aluno."""
    __tablename__ = "user_exams"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_positions.id", ondelete="SET NULL"), nullable=True
    )
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    custom_hours_per_day: Mapped[float] = mapped_column(Float, default=3.0, nullable=False)

    exam = relationship("Exam")
    position = relationship("ExamPosition")


class StudyPlanTemplate(Base, UUIDMixin, TimestampMixin):
    """Plano-base compartilhado gerado para um concurso/edital/cargo validado."""
    __tablename__ = "study_plan_templates"

    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    notice_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_notices.id", ondelete="SET NULL"), nullable=True
    )
    position_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_positions.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    structure_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    total_disciplines: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_topics: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_validated: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    exam = relationship("Exam")


class QuestionTopicLink(Base, UUIDMixin):
    """Relação N:N entre questões da base permanente e tópicos/assuntos."""
    __tablename__ = "question_topics"

    question_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    topic_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("topics.id", ondelete="CASCADE"), nullable=False, index=True
    )
    relevance_score: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)


class ProcessingJob(Base, UUIDMixin, TimestampMixin):
    """Tarefa assíncrona real de processamento de edital/documento por IA em segundo plano."""
    __tablename__ = "processing_jobs"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    document_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("documents.id", ondelete="SET NULL"), nullable=True, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    content_fingerprint: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)

    status: Mapped[str] = mapped_column(
        String(40), default=ProcessingJobStatusEnum.QUEUED.value, nullable=False, index=True
    )
    current_stage_message: Mapped[str] = mapped_column(
        String(255), default="Na fila de processamento.", nullable=False
    )
    completed_steps: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_steps: Mapped[int] = mapped_column(Integer, default=8, nullable=False)
    progress_percent: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    estimated_minutes: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    estimated_message: Mapped[str] = mapped_column(
        String(255),
        default="Estamos calculando o tempo necessário para processar seu edital.",
        nullable=False,
    )
    retry_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_retries: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    is_duplicate_reused: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    dedup_resolution: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    result_metadata: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    events = relationship("ProcessingJobEvent", cascade="all, delete-orphan", order_by="ProcessingJobEvent.created_at.asc()")
    exam = relationship("Exam")


class ProcessingJobEvent(Base, UUIDMixin):
    """Histórico real verificável de cada etapa do pipeline autônomo de IA."""
    __tablename__ = "processing_job_events"

    job_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("processing_jobs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stage: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    message: Mapped[str] = mapped_column(String(500), nullable=False)
    details_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )


class Notification(Base, UUIDMixin, TimestampMixin):
    """Notificações persistentes para o usuário (ex: 'Seu plano de estudos está pronto!')."""
    __tablename__ = "notifications"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True
    )
    job_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("processing_jobs.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    action_label: Mapped[str] = mapped_column(String(100), default="ACESSAR MEU PLANO DE ESTUDOS", nullable=False)
    action_url: Mapped[str] = mapped_column(String(255), default="/cronograma", nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
