from typing import Optional
from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class Essay(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "essays"

    user_id: Mapped[UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_id: Mapped[Optional[UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("exams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    board_name: Mapped[str] = mapped_column(String(100), default="Geral", nullable=False)
    topic_title: Mapped[str] = mapped_column(String(500), nullable=False)
    essay_text: Mapped[str] = mapped_column(Text, nullable=False)
    word_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    estimated_lines: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    criteria_scores: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    strengths: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    improvements: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    rewritten_excerpt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    general_feedback: Mapped[str] = mapped_column(Text, default="", nullable=False)
