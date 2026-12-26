from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class FlashcardBase(BaseModel):
    front: str
    back: str
    source_reference: Optional[str] = "Material do Aluno"
    exam_id: Optional[UUID] = None
    discipline_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None


class FlashcardCreate(FlashcardBase):
    pass


class FlashcardGenerateFromRAG(BaseModel):
    theme: str
    document_ids: Optional[List[UUID]] = None
    exam_id: Optional[UUID] = None
    discipline_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    count: int = Field(default=5, ge=1, le=15)
    ai_provider: Optional[Literal["gemini", "nvidia_lightning"]] = None


class FlashcardReviewRequest(BaseModel):
    rating: str = Field(..., description="again, hard, good, easy")
    review_duration_ms: int = Field(default=0, ge=0)


class FlashcardResponse(FlashcardBase):
    id: UUID
    user_id: UUID
    artifact_origin: str = "legacy"
    difficulty: float
    stability: float
    reps: int
    lapses: int
    state: str
    next_review_at: datetime
    last_review_at: Optional[datetime] = None
    created_at: datetime
    context_status: str = "current"

    class Config:
        from_attributes = True


class StudyPlanItemBase(BaseModel):
    title: str
    item_type: str = "theory"
    target_date: date
    allocated_minutes: int = 60
    is_completed: bool = False
    discipline_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None


class StudyPlanItemResponse(StudyPlanItemBase):
    id: UUID
    study_plan_id: UUID
    completed_at: Optional[datetime] = None
    created_at: datetime
    status: str = "pending"
    study_seconds: int = 0
    started_at: Optional[datetime] = None
    notes: Optional[str] = None
    topic_studied: bool = False
    revision_index: Optional[int] = None
    source_item_id: Optional[UUID] = None
    topic_title: Optional[str] = None
    discipline_name: Optional[str] = None

    class Config:
        from_attributes = True


class StudyPlanCreate(BaseModel):
    exam_id: UUID
    position_id: Optional[UUID] = None
    notice_id: Optional[UUID] = None
    title: str
    hours_per_day: float = Field(default=3.0, ge=0.5, le=16.0)
    days_per_week: int = Field(default=6, ge=1, le=7)
    target_date: Optional[date] = None
    experience_level: Optional[str] = None
    idempotency_key: Optional[str] = None
    preserve_completed_on_rectification: bool = True


class StudyPlanResponse(BaseModel):
    id: UUID
    user_id: UUID
    exam_id: UUID
    position_id: Optional[UUID] = None
    notice_id: Optional[UUID] = None
    ssot_snapshot_id: Optional[UUID] = None
    context_status: str = "current"
    title: str
    hours_per_day: float
    days_per_week: int
    target_date: Optional[date] = None
    is_active: bool
    weight_distribution_mode: str = "moy_balanced"
    experience_level: Optional[str] = None
    preserved_completed_sessions: int = 0
    idempotent_reused: bool = False
    items: List[StudyPlanItemResponse] = []
    created_at: datetime

    class Config:
        from_attributes = True


class PerformanceDashboardResponse(BaseModel):
    total_questions_answered: int
    total_questions_correct: int
    global_accuracy_rate: float
    disciplines_performance: List[Dict[str, Any]]
    weak_topics: List[Dict[str, Any]]
    recommendations: List[str]
    flashcards_due_count: int
    flashcards_total_count: int
    current_streak_days: int = 0
    best_streak_days: int = 0
    answered_today: int = 0
    reviewed_flashcards_today: int = 0
    simulated_exams_completed: int = 0
    average_simulated_score: float = 0.0
    fsrs_retention_estimate: float = 0.0
    daily_evolution: List[Dict[str, Any]] = []
    score_prediction: Optional[Dict[str, Any]] = None
    score_prediction_locked: bool = False
