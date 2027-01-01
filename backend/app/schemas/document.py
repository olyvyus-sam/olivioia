import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from app.models.document import DocumentStatusEnum


class DocumentBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    exam_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None


class DocumentRead(DocumentBase):
    id: uuid.UUID
    original_filename: str
    file_type: str
    file_size_bytes: int
    status: DocumentStatusEnum
    total_pages: int
    total_chunks: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentUploadResponse(BaseModel):
    document: DocumentRead
    message: str


class CitationItem(BaseModel):
    document_title: str
    page_number: int


class ChunkExcerpt(BaseModel):
    chunk_id: str
    text: str
    page: int
    title: str
    chapter: Optional[str] = None


class RAGQueryRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=1500)
    exam_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None
    study_mode: str = Field("intermediate", pattern="^(iniciante|intermediario|avancado|revisao)$")
    top_k: int = Field(5, ge=1, le=15)


class RAGQueryResponse(BaseModel):
    query: str
    answer: str
    citations: List[CitationItem]
    retrieved_chunks: List[ChunkExcerpt]
    execution_time_ms: int
    study_mode: str
    provenance: List[Dict[str, Any]] = []
    rip_strategy: Optional[str] = None
    rip_scenario: Optional[str] = None
    sources_used: List[str] = []
    warnings: List[str] = []
