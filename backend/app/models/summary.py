import enum
from typing import Optional
from sqlalchemy import Boolean, Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import SSOTArtifactMixin, TimestampMixin, UUIDMixin


class SummaryTypeEnum(str, enum.Enum):
    COMPLETO = "completo"
    OBJETIVO = "objetivo"
    TOPICOS = "topicos"
    QUADRO_COMPARATIVO = "quadro_comparativo"
    GLOSSARIO = "glossario"
    MAPA_CONCEITUAL = "mapa_conceitual"
    REVISAO_ULTIMA_HORA = "revisao_ultima_hora"


class StudySummary(Base, UUIDMixin, TimestampMixin, SSOTArtifactMixin):
    __tablename__ = "study_summaries"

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

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    summary_type: Mapped[SummaryTypeEnum] = mapped_column(
        Enum(SummaryTypeEnum, name="summary_type_enum", values_callable=lambda obj: [e.value for e in obj]),
        default=SummaryTypeEnum.TOPICOS,
        nullable=False,
        index=True,
    )
    content_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    sources_cited_json: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    tags: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    artifact_origin: Mapped[str] = mapped_column(String(20), default="legacy", nullable=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
