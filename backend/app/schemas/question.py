import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from app.models.question import QuestionTypeEnum


class QuestionOption(BaseModel):
    letter: str
    text: str


class QuestionGenerateRequest(BaseModel):
    topic_title: str = Field(..., min_length=2, max_length=255)
    board_name: str = Field("VUNESP", min_length=2, max_length=50)
    difficulty_level: int = Field(3, ge=1, le=5)
    question_type: QuestionTypeEnum = QuestionTypeEnum.MULTIPLA_ESCOLHA_5
    exam_id: Optional[uuid.UUID] = None
    position_id: Optional[uuid.UUID] = None
    notice_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None


class QuestionRead(BaseModel):
    id: uuid.UUID
    statement: str
    options: List[Dict[str, Any]]
    difficulty_level: int
    question_type: QuestionTypeEnum
    cognitive_skill: str
    is_ai_generated: bool
    official_exam_name: Optional[str] = None
    discipline_name: Optional[str] = None
    created_at: datetime
    question_origin: Optional[str] = None
    source_reference: Optional[str] = None

    class Config:
        from_attributes = True


class QuestionDetailRead(QuestionRead):
    correct_option: str
    justification: str
    distractor_explanations: Dict[str, str]
    source_reference: str


class QuestionAttemptSubmit(BaseModel):
    selected_option: str = Field(..., min_length=1, max_length=10)
    time_spent_seconds: int = Field(0, ge=0)


class QuestionAttemptResult(BaseModel):
    is_correct: bool
    selected_option: str
    correct_option: str
    justification: str
    distractor_explanations: Dict[str, str]
    source_reference: str
    time_spent_seconds: int


class SimulatedExamCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    exam_id: Optional[uuid.UUID] = None
    position_id: Optional[uuid.UUID] = None
    notice_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None
    difficulty_level: Optional[int] = Field(default=None, ge=1, le=5)
    mode: str = Field(default="adaptive", max_length=30)
    total_questions: int = Field(20, ge=5, le=120)
    duration_minutes: int = Field(60, ge=10, le=300)


class SimulatedExamRead(BaseModel):
    id: uuid.UUID
    title: str
    total_questions: int
    duration_minutes: int
    questions: List[QuestionRead] = []
    created_at: datetime
    context_status: str = "historical"
    mode: str = "standard"
    status: str = "in_progress"
    answers_draft: Dict[str, str] = {}
    elapsed_seconds: int = 0

    class Config:
        from_attributes = True


class SimulatedExamProgressUpdate(BaseModel):
    answers: Dict[str, str] = {}
    elapsed_seconds: int = Field(0, ge=0, le=24 * 3600)


class SimulatedExamSubmit(BaseModel):
    answers: Dict[str, str]
    time_spent_seconds: int = 0


class SimulatedExamResult(BaseModel):
    attempt_id: Optional[uuid.UUID] = None
    total_score: float
    total_questions: int
    correct_count: int
    incorrect_count: int
    time_spent_seconds: int
    breakdown_by_discipline: Dict[str, Any]
    pedagogical_feedback: str
    review_items: List[Dict[str, Any]] = []


class QuestionBatchGenerateRequest(BaseModel):
    exam_id: uuid.UUID
    position_id: Optional[uuid.UUID] = None
    notice_id: Optional[uuid.UUID] = None
    discipline_id: Optional[uuid.UUID] = None
    board_name: Optional[str] = "LEGALLE"
    difficulty_level: int = Field(3, ge=1, le=5)
    quantity: int = Field(10, ge=1, le=60)
    question_type: QuestionTypeEnum = QuestionTypeEnum.MULTIPLA_ESCOLHA_5


class QuestionBatchGenerateResponse(BaseModel):
    exam_id: uuid.UUID
    exam_title: str
    discipline_name: Optional[str] = None
    board_name: str
    total_questions: int
    requested_quantity: int = 0
    shortfall: int = 0
    reused_questions_count: int = 0
    newly_generated_count: int = 0
    pedagogical_provenance: List[Dict[str, Any]] = []
    questions: List[QuestionDetailRead]


class DisciplineSummary(BaseModel):
    id: uuid.UUID
    name: str
    weight: float
    topics_count: int
    topics: List[str]
    documents_count: int
    chunks_count: int
    questions_count: int = 0


class ExamIngestedSummary(BaseModel):
    id: uuid.UUID
    title: str
    organization: str
    year: int
    state: Optional[str] = None
    board_name: str
    total_documents: int
    total_chunks: int
    disciplines: List[DisciplineSummary]
    # Contagem real de questões elegíveis (mesmo critério do pool de simulados).
    total_questions: int = 0
