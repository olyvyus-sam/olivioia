from typing import List, Optional
from uuid import UUID

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin


class LegalNorm(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "legal_norms"

    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    short_name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    norm_number: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    sphere: Mapped[str] = mapped_column(String(50), default="Federal", nullable=False, index=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    official_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    articles: Mapped[List["LegalArticle"]] = relationship(
        "LegalArticle", back_populates="norm", cascade="all, delete-orphan", order_by="LegalArticle.order_index"
    )


class LegalArticle(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "legal_articles"

    norm_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("legal_norms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    article_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    chapter_title: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    exam_relevance: Mapped[str] = mapped_column(String(30), default="Alta", nullable=False)

    norm: Mapped["LegalNorm"] = relationship("LegalNorm", back_populates="articles")
    user_progress: Mapped[List["UserArticleProgress"]] = relationship(
        "UserArticleProgress", back_populates="article", cascade="all, delete-orphan"
    )


class UserArticleProgress(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "user_article_progress"
    __table_args__ = (UniqueConstraint("user_id", "article_id", name="uq_user_article_progress"),)

    user_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    article_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("legal_articles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    article: Mapped["LegalArticle"] = relationship("LegalArticle", back_populates="user_progress")


class UserFeedback(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "user_feedback"

    user_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    page_path: Mapped[str] = mapped_column(String(255), default="/dashboard", nullable=False)
    category: Mapped[str] = mapped_column(String(50), default="bug", nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="open", nullable=False)
