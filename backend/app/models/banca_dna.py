import enum
from datetime import datetime, date
from typing import Optional, List
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class DocumentOriginEnum(str, enum.Enum):
    LOCAL_HISTORICAL = "local_historical"
    OFFICIAL_REMOTE = "official_remote"


class OfficialDocumentTypeEnum(str, enum.Enum):
    EDITAL = "edital"
    ANEXO = "anexo"
    RETIFICACAO = "retificacao"
    PROVA = "prova"
    GABARITO_PRELIMINAR = "gabarito_preliminar"
    GABARITO_DEFINITIVO = "gabarito_definitivo"
    ANULACAO = "anulacao"
    RECURSO = "recurso"


class EvidenceGateStatusEnum(str, enum.Enum):
    CONSOLIDADO = "CONSOLIDADO"
    PROVISORIO = "PROVISORIO"
    INSUFICIENTE = "INSUFICIENTE"


class OfficialSource(Base, UUIDMixin, TimestampMixin):
    """Fonte oficial cadastrada de uma banca organizadora ou órgão."""
    __tablename__ = "official_sources"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    base_url: Mapped[str] = mapped_column(String(500), nullable=False)
    source_type: Mapped[str] = mapped_column(String(50), default="portal_banca", nullable=False)
    check_interval_hours: Mapped[int] = mapped_column(Integer, default=24, nullable=False)
    last_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    next_check_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="active", nullable=False, index=True)
    last_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    headers_config: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    board = relationship("ExamBoard")


class MonitoredContest(Base, UUIDMixin, TimestampMixin):
    """Certame acompanhado pelo OfficialExamMonitor com links oficiais."""
    __tablename__ = "monitored_contests"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    institution: Mapped[str] = mapped_column(String(250), nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    contest_url: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="edital_publicado", nullable=False, index=True)
    monitoring_status: Mapped[str] = mapped_column(String(50), default="active", nullable=False)
    roles_list: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    important_dates: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    last_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    board = relationship("ExamBoard")
    documents = relationship("OfficialDocument", back_populates="monitored_contest")


class OfficialDocument(Base, UUIDMixin, TimestampMixin):
    """Documento oficial unificado (Local historico ou Remoto coletado)."""
    __tablename__ = "official_documents"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    monitored_contest_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("monitored_contests.id", ondelete="SET NULL"), nullable=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True
    )
    exam_paper_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_papers.id", ondelete="SET NULL"), nullable=True
    )
    origin_mode: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    document_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_hash_sha256: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    publication_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    ingested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    processing_status: Mapped[str] = mapped_column(String(50), default="processed", nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    board = relationship("ExamBoard")
    monitored_contest = relationship("MonitoredContest", back_populates="documents")


class BancaDistractorPattern(Base, UUIDMixin):
    """Mapeamento empirico dos 14 mecanismos de distratores identificados nas questoes."""
    __tablename__ = "banca_distractor_patterns"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("questions.id", ondelete="SET NULL"), nullable=True
    )
    discipline: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    topic: Mapped[str] = mapped_column(Text, nullable=False)
    mechanism_type: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    option_letter: Mapped[str] = mapped_column(String(10), nullable=False)
    distractor_text: Mapped[str] = mapped_column(Text, nullable=False)
    correct_concept: Mapped[str] = mapped_column(Text, nullable=False)
    operation_performed: Mapped[str] = mapped_column(Text, nullable=False)
    plausibility_rationale: Mapped[str] = mapped_column(Text, nullable=False)
    confidence_score: Mapped[float] = mapped_column(Float, default=0.90, nullable=False)
    evidence_class: Mapped[str] = mapped_column(String(50), default="OBSERVADO", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    board = relationship("ExamBoard")


class BancaDNAProfile(Base, UUIDMixin, TimestampMixin):
    """Perfil empirico hierarquico nas 5 dimensoes e EvidenceGate."""
    __tablename__ = "banca_dna_profiles"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    discipline: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    career: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    education_level: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    evidence_gate_status: Mapped[str] = mapped_column(
        String(50), default="CONSOLIDADO", nullable=False, index=True
    )
    sample_exams_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    sample_questions_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    sample_years_range: Mapped[str] = mapped_column(String(50), default="2023-2026", nullable=False)

    # As 5 Dimensoes Fundamentais do DNA da Banca
    structural_dna: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    linguistic_dna: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    cognitive_dna: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    content_dna: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    difficulty_dna: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    distractor_mechanisms_frequency: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    fidelity_benchmarks: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    calculated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    board = relationship("ExamBoard")


class GeneratedBancaQuestion(Base, UUIDMixin):
    """Questao inedita gerada com QuestionValidationPipeline e BancaFidelityScore."""
    __tablename__ = "generated_banca_questions"

    board_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    generated_by_user_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True
    )
    position_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_positions.id", ondelete="SET NULL"), nullable=True
    )
    discipline: Mapped[str] = mapped_column(Text, nullable=False)
    topic: Mapped[str] = mapped_column(Text, nullable=False)
    difficulty_level: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    statement: Mapped[str] = mapped_column(Text, nullable=False)
    options: Mapped[list] = mapped_column(JSONB, nullable=False)
    correct_option: Mapped[str] = mapped_column(String(10), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    distractor_mechanisms_used: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    fidelity_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    fidelity_dimensions: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    validation_pipeline_result: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    is_validated: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    board = relationship("ExamBoard")
