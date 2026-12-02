import uuid
from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class TopicRead(BaseModel):
    id: uuid.UUID
    title: str
    parent_topic_id: Optional[uuid.UUID] = None
    order_index: int

    class Config:
        from_attributes = True


class ExamBoardRead(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str] = None
    historical_tendencies: Dict[str, Any] = {}
    created_at: datetime

    class Config:
        from_attributes = True


class DisciplineRead(BaseModel):
    id: uuid.UUID
    name: str
    weight: float
    order_index: int
    topics: List[TopicRead] = []

    class Config:
        from_attributes = True


class ExamPositionRead(BaseModel):
    id: uuid.UUID
    title: str
    education_level: str
    requirements: str
    salary_raw: str
    vacancies_direct: int
    vacancies_cr: bool
    stages: Optional[List[str]] = None

    class Config:
        from_attributes = True


class ExamNoticeRead(BaseModel):
    id: uuid.UUID
    exam_id: uuid.UUID
    notice_number: str
    version_sequence: int
    is_rectification: bool
    publication_date: Optional[date] = None
    test_date: Optional[date] = None
    parsed_metadata: Dict[str, Any] = {}
    positions: List[ExamPositionRead] = []
    disciplines: List[DisciplineRead] = []
    created_at: datetime

    class Config:
        from_attributes = True


class ExamCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    organization: str = Field(..., min_length=2, max_length=200)
    year: int = Field(..., ge=2020, le=2035)
    state: Optional[str] = Field("BR", max_length=2)
    board_name: Optional[str] = "VUNESP"


class ExamRead(BaseModel):
    id: uuid.UUID
    title: str
    organization: str
    year: int
    state: Optional[str] = None
    is_active: bool
    notices: List[ExamNoticeRead] = []
    created_at: datetime

    class Config:
        from_attributes = True


class NoticeDiffResponse(BaseModel):
    has_changes: bool
    total_changes: int
    changes: List[Dict[str, Any]]
    original_version: str
    rectification_version: str
