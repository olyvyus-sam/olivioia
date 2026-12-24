import uuid
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field
from app.models.summary import SummaryTypeEnum


class StudySummaryCreateRequest(BaseModel):
    topic_title: str = Field(..., min_length=2, max_length=255)
    summary_type: SummaryTypeEnum = SummaryTypeEnum.TOPICOS
    exam_id: Optional[uuid.UUID] = None
    position_id: Optional[uuid.UUID] = None
    notice_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None
    ai_provider: Optional[Literal["gemini", "nvidia_lightning"]] = None


class StudySummarySave(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    summary_type: SummaryTypeEnum = SummaryTypeEnum.TOPICOS
    content_markdown: str = Field(..., min_length=10)
    exam_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None
    topic_id: Optional[uuid.UUID] = None
    tags: List[str] = []
    is_favorite: bool = False


class StudySummaryUpdate(BaseModel):
    title: Optional[str] = None
    content_markdown: Optional[str] = None
    is_favorite: Optional[bool] = None
    tags: Optional[List[str]] = None


class StudySummaryRead(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    exam_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None
    topic_id: Optional[uuid.UUID] = None
    ssot_snapshot_id: Optional[uuid.UUID] = None
    artifact_origin: str = "legacy"
    context_status: str = "historical"
    title: str
    summary_type: SummaryTypeEnum
    content_markdown: str
    sources_cited_json: Dict[str, Any] = {}
    tags: List[str] = []
    is_favorite: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
