"""
MOY Intelligence Engine — Modelos relacionais permanentes e agnósticos a concurso.

Implementa integralmente o modelo lógico do Protocolo Permanente (v1.0):
- Isolamento estrito por concurso (exam_id) e cargo (position_id)
- Separação explícita entre EVIDÊNCIA, INFERÊNCIA e HIPÓTESE
- Proveniência, versionamento, status de validação e lacunas documentais
- Suporte a provas didáticas, caderno de erros enriquecido e auditoria adversarial
"""

from datetime import datetime
from typing import List, Optional
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class ContestIntelligenceProfile(Base, UUIDMixin, TimestampMixin):
    """Dossiê estratégico centralizado de um concurso/cargo (Protocolo MOY v1.0)."""

    __tablename__ = "moy_contest_intelligence_profiles"
    __table_args__ = (
        UniqueConstraint("exam_id", "protocol_version", name="uq_moy_intel_profile_exam_ver"),
    )

    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exam_positions.id", ondelete="SET NULL"), nullable=True, index=True
    )

    protocol_version: Mapped[str] = mapped_column(String(32), default="1.0", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="aprovado", nullable=False, index=True)
    is_synthetic_fixture: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    institution: Mapped[str] = mapped_column(String(255), nullable=False)
    edital_number: Mapped[str] = mapped_column(String(120), nullable=False)
    cargo: Mapped[str] = mapped_column(String(255), nullable=False)
    area: Mapped[str] = mapped_column(String(255), nullable=False)
    modalidade: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    vagas_info: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    requires_written_exam: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    requires_didactic_exam: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    requires_discursive_exam: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    requires_titles_exam: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    source_document_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    source_document_sha256: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    source_authority: Mapped[str] = mapped_column(
        String(64), default="material_autoral_secundario", nullable=False
    )

    evaluation_rules: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    executive_synthesis: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    corpus_inventory: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    historical_stats: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    dna_mechanisms: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    resolution_method: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    study_plan_template: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    official_links: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    validation_summary: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    historical_analyses: Mapped[List["HistoricalQuestionAnalysis"]] = relationship(
        "HistoricalQuestionAnalysis", back_populates="profile", cascade="all, delete-orphan"
    )
    bibliography_sources: Mapped[List["BibliographySource"]] = relationship(
        "BibliographySource", back_populates="profile", cascade="all, delete-orphan"
    )
    transposition_entries: Mapped[List["TranspositionMatrixEntry"]] = relationship(
        "TranspositionMatrixEntry", back_populates="profile", cascade="all, delete-orphan"
    )
    trap_entries: Mapped[List["TrapMapEntry"]] = relationship(
        "TrapMapEntry", back_populates="profile", cascade="all, delete-orphan"
    )
    study_priorities: Mapped[List["StudyPriorityItem"]] = relationship(
        "StudyPriorityItem", back_populates="profile", cascade="all, delete-orphan"
    )
    didactic_themes: Mapped[List["DidacticTheme"]] = relationship(
        "DidacticTheme", back_populates="profile", cascade="all, delete-orphan"
    )
    documentary_gaps: Mapped[List["DocumentaryGap"]] = relationship(
        "DocumentaryGap", back_populates="profile", cascade="all, delete-orphan"
    )


class HistoricalQuestionAnalysis(Base, UUIDMixin, TimestampMixin):
    """Auditoria individual de questão histórica (sem inventar enunciado oficial ausente)."""

    __tablename__ = "moy_historical_question_analyses"
    __table_args__ = (
        UniqueConstraint("profile_id", "paper_code", "question_number", name="uq_moy_hist_q_paper_num"),
    )

    profile_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )

    paper_code: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    paper_label: Mapped[str] = mapped_column(String(200), nullable=False)
    corpus_role: Mapped[str] = mapped_column(String(32), default="primario", nullable=False)
    question_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    authors: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    work_cited: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    question_format: Mapped[str] = mapped_column(String(80), nullable=False)
    official_key: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    is_annulled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    estimated_difficulty: Mapped[str] = mapped_column(String(40), nullable=False)
    cognitive_reasoning: Mapped[str] = mapped_column(Text, nullable=False)
    assertions_analysis: Mapped[str] = mapped_column(Text, nullable=False)
    central_distractor: Mapped[str] = mapped_column(Text, nullable=False)
    transposition_axes: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    didactic_connections: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    has_original_booklet_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    provenance_note: Mapped[str] = mapped_column(
        Text,
        default="Análise autoral de prova histórica; caderno original deve ser recuperado antes de habilitar resolução integral.",
        nullable=False,
    )

    profile: Mapped["ContestIntelligenceProfile"] = relationship(
        "ContestIntelligenceProfile", back_populates="historical_analyses"
    )


class BibliographySource(Base, UUIDMixin, TimestampMixin):
    """Dossiê bibliográfico com controle rigoroso de edição, cobertura e ressalvas."""

    __tablename__ = "moy_bibliography_sources"
    __table_args__ = (
        UniqueConstraint("profile_id", "source_code", name="uq_moy_bib_profile_code"),
    )

    profile_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )

    source_code: Mapped[str] = mapped_column(String(64), nullable=False)
    author: Mapped[str] = mapped_column(String(200), nullable=False)
    author_role: Mapped[str] = mapped_column(String(40), default="autor", nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    required_edition: Mapped[str] = mapped_column(String(200), nullable=False)
    consulted_edition: Mapped[str] = mapped_column(String(255), nullable=False)
    publisher: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    isbn: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    coverage_status: Mapped[str] = mapped_column(String(40), default="parcial", nullable=False)
    covered_chapters: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    missing_chapters: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    edition_caveat: Mapped[str] = mapped_column(Text, nullable=False)
    thesis: Mapped[str] = mapped_column(Text, nullable=False)
    key_concepts: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    traps: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    directed_reading: Mapped[str] = mapped_column(Text, nullable=False)
    axes_mapped: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    external_verification_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    profile: Mapped["ContestIntelligenceProfile"] = relationship(
        "ContestIntelligenceProfile", back_populates="bibliography_sources"
    )


class TranspositionMatrixEntry(Base, UUIDMixin, TimestampMixin):
    """Matriz de transposição: evidência histórica -> mecanismo -> eixo vigente -> treino."""

    __tablename__ = "moy_transposition_matrix"
    __table_args__ = (
        UniqueConstraint("profile_id", "entry_order", name="uq_moy_transp_profile_order"),
    )

    profile_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    entry_order: Mapped[int] = mapped_column(Integer, nullable=False)
    historical_pattern: Mapped[str] = mapped_column(String(255), nullable=False)
    evidence_ref: Mapped[str] = mapped_column(String(255), nullable=False)
    target_axis_code: Mapped[str] = mapped_column(String(40), nullable=False)
    bibliography_foundation: Mapped[str] = mapped_column(Text, nullable=False)
    training_hypothesis: Mapped[str] = mapped_column(Text, nullable=False)
    trap_description: Mapped[str] = mapped_column(Text, nullable=False)
    confidence_level: Mapped[str] = mapped_column(String(40), default="moderada", nullable=False)
    evidence_class: Mapped[str] = mapped_column(String(32), default="HIPOTESE", nullable=False)

    profile: Mapped["ContestIntelligenceProfile"] = relationship(
        "ContestIntelligenceProfile", back_populates="transposition_entries"
    )


class TrapMapEntry(Base, UUIDMixin, TimestampMixin):
    """Mapa de armadilhas conceituais para memorização ativa."""

    __tablename__ = "moy_trap_map"
    __table_args__ = (
        UniqueConstraint("profile_id", "entry_order", name="uq_moy_trap_profile_order"),
    )

    profile_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    entry_order: Mapped[int] = mapped_column(Integer, nullable=False)
    distinction_title: Mapped[str] = mapped_column(String(255), nullable=False)
    correction_rule: Mapped[str] = mapped_column(Text, nullable=False)
    axis_code: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    source_reference: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    profile: Mapped["ContestIntelligenceProfile"] = relationship(
        "ContestIntelligenceProfile", back_populates="trap_entries"
    )


class StudyPriorityItem(Base, UUIDMixin, TimestampMixin):
    """Priorização pedagógica (recomendação de estudo, nunca probabilidade estatística)."""

    __tablename__ = "moy_study_priorities"
    __table_args__ = (
        UniqueConstraint("profile_id", "entry_order", name="uq_moy_prio_profile_order"),
    )

    profile_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    entry_order: Mapped[int] = mapped_column(Integer, nullable=False)
    priority_level: Mapped[str] = mapped_column(String(16), nullable=False)
    contents: Mapped[str] = mapped_column(Text, nullable=False)
    justification: Mapped[str] = mapped_column(Text, nullable=False)
    axes: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    suggested_question_count: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    profile: Mapped["ContestIntelligenceProfile"] = relationship(
        "ContestIntelligenceProfile", back_populates="study_priorities"
    )


class DidacticTheme(Base, UUIDMixin, TimestampMixin):
    """Tema oficial de Prova Didática para concursos docentes."""

    __tablename__ = "moy_didactic_themes"
    __table_args__ = (
        UniqueConstraint("profile_id", "theme_number", name="uq_moy_didactic_profile_num"),
    )

    profile_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )

    theme_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    reusable_written_core: Mapped[str] = mapped_column(Text, nullable=False)
    specific_complement: Mapped[str] = mapped_column(Text, nullable=False)
    lesson_plan_template: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    script_outline: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    support_materials: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    arguicao_questions: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    rubric: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)

    profile: Mapped["ContestIntelligenceProfile"] = relationship(
        "ContestIntelligenceProfile", back_populates="didactic_themes"
    )
    rehearsals: Mapped[List["DidacticRehearsal"]] = relationship(
        "DidacticRehearsal", back_populates="theme", cascade="all, delete-orphan"
    )


class DidacticRehearsal(Base, UUIDMixin, TimestampMixin):
    """Ensaio cronometrado (~50 min) e arguição do estudante para Prova Didática."""

    __tablename__ = "moy_didactic_rehearsals"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )
    didactic_theme_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("moy_didactic_themes.id", ondelete="CASCADE"), nullable=False, index=True
    )

    duration_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    target_minutes: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    lesson_plan_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    self_evaluation: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    arguicao_responses: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    ai_estimated_feedback: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="em_andamento", nullable=False)

    theme: Mapped["DidacticTheme"] = relationship("DidacticTheme", back_populates="rehearsals")


class DocumentaryGap(Base, UUIDMixin, TimestampMixin):
    """Lacuna documental explicitamente registrada (nunca ocultada)."""

    __tablename__ = "moy_documentary_gaps"
    __table_args__ = (
        UniqueConstraint("profile_id", "gap_code", name="uq_moy_gap_profile_code"),
    )

    profile_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    exam_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
    )

    gap_code: Mapped[str] = mapped_column(String(64), nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    affected_scope: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    recommended_action: Mapped[str] = mapped_column(Text, nullable=False)
    is_resolved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    profile: Mapped["ContestIntelligenceProfile"] = relationship(
        "ContestIntelligenceProfile", back_populates="documentary_gaps"
    )


class AdversarialValidationLog(Base, UUIDMixin, TimestampMixin):
    """Registro auditável da camada de validação adversarial (matemática + conceitual)."""

    __tablename__ = "moy_adversarial_validations"

    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    question_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("questions.id", ondelete="SET NULL"), nullable=True, index=True
    )

    target_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    target_ref: Mapped[str] = mapped_column(String(120), nullable=False)
    generator_provider: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    generator_model: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    reviewer_provider: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    reviewer_model: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)

    math_check_passed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    conceptual_check_passed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    checks_detail: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    verdict: Mapped[str] = mapped_column(String(32), default="blocked", nullable=False, index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class ErrorNotebookEntry(Base, UUIDMixin, TimestampMixin):
    """Caderno de Erros enriquecido com predicado falsificador, motivo do aluno e revisões 24h/72h/7d."""

    __tablename__ = "moy_error_notebook_entries"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    question_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    simulated_exam_attempt_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("simulated_exam_attempts.id", ondelete="SET NULL"), nullable=True, index=True
    )

    axis_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    author_name: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    concept_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    selected_option: Mapped[str] = mapped_column(String(16), nullable=False)
    correct_option: Mapped[str] = mapped_column(String(16), nullable=False)
    missed_assertions: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    error_type: Mapped[str] = mapped_column(String(40), default="conceitual", nullable=False)
    falsifier_predicate: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    user_error_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    justification: Mapped[str] = mapped_column(Text, default="", nullable=False)
    reformulated_assertion: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    next_review_24h: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    next_review_72h: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    next_review_7d: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    review_stage: Mapped[str] = mapped_column(String(24), default="24h", nullable=False, index=True)
    last_reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
