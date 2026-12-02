from datetime import datetime
from typing import Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class EssaySuggestTopicsRequest(BaseModel):
    board_name: str = Field(default="Cebraspe", max_length=100)
    area: str = Field(default="Conhecimentos Gerais e Administração Pública", max_length=200)


class EssayTopicSuggestion(BaseModel):
    title: str
    command: str
    aspects: List[str] = Field(default_factory=list)


class EssayEvaluateRequest(BaseModel):
    topic_title: str = Field(..., min_length=5, max_length=500)
    essay_text: str = Field(..., min_length=80, max_length=15000)
    board_name: str = Field(default="Cebraspe", max_length=100)
    exam_id: Optional[UUID] = None


class EssayRead(BaseModel):
    id: UUID
    user_id: UUID
    exam_id: Optional[UUID] = None
    board_name: str
    topic_title: str
    essay_text: str
    word_count: int
    estimated_lines: int
    total_score: int
    criteria_scores: Dict[str, int]
    strengths: List[str]
    improvements: List[str]
    rewritten_excerpt: Optional[str] = None
    general_feedback: str
    created_at: datetime

    model_config = {"from_attributes": True}
