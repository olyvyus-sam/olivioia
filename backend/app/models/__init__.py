from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin
from app.models.adaptive import (
    Flashcard,
    FlashcardRatingEnum,
    FlashcardReview,
    FlashcardStateEnum,
    StudentTopicMastery,
    StudyPlan,
    StudyPlanItem,
    StudySessionGuide,
)
from app.models.catalog import (
    Notification,
    ProcessingJob,
    ProcessingJobEvent,
    ProcessingJobStatusEnum,
    QuestionOriginEnum,
    QuestionTopicLink,
    StudyPlanTemplate,
    UserExam,
)
from app.models.document import Document, DocumentChunk, DocumentStatusEnum, RAGQueryLog
from app.models.exam import Discipline, Exam, ExamBoard, ExamNotice, ExamPosition, PositionDiscipline, Topic
from app.models.question import (
    Question,
    QuestionAttempt,
    QuestionTypeEnum,
    SimulatedExam,
    SimulatedExamAttempt,
)
from app.models.board_intelligence import (
    BoardIntelligenceProfile,
    ExamPaper,
    ExamPaperStatusEnum,
    StudentBoardStrategy,
)
from app.models.banca_dna import (
    OfficialSource,
    MonitoredContest,
    OfficialDocument,
    BancaDistractorPattern,
    BancaDNAProfile,
    GeneratedBancaQuestion,
    DocumentOriginEnum,
    OfficialDocumentTypeEnum,
    EvidenceGateStatusEnum,
)
from app.models.subscription import (
    AIUsageQuotaConfig,
    AccessEntitlement,
    AccessStateEnum,
    Subscription,
    SubscriptionEvent,
    SubscriptionPlan,
)
from app.models.summary import StudySummary, SummaryTypeEnum
from app.models.user import Session, User, UserPreference, UserRoleEnum

__all__ = [
    "Base",
    "UUIDMixin",
    "TimestampMixin",
    "User",
    "UserPreference",
    "Session",
    "UserRoleEnum",
    "Exam",
    "ExamBoard",
    "ExamNotice",
    "ExamPosition",
    "PositionDiscipline",
    "Discipline",
    "Topic",
    "Document",
    "DocumentChunk",
    "DocumentStatusEnum",
    "RAGQueryLog",
    "StudySummary",
    "SummaryTypeEnum",
    "Question",
    "QuestionAttempt",
    "QuestionTypeEnum",
    "SimulatedExam",
    "SimulatedExamAttempt",
    "ExamPaper",
    "ExamPaperStatusEnum",
    "BoardIntelligenceProfile",
    "StudentBoardStrategy",
    "OfficialSource",
    "MonitoredContest",
    "OfficialDocument",
    "BancaDistractorPattern",
    "BancaDNAProfile",
    "GeneratedBancaQuestion",
    "DocumentOriginEnum",
    "OfficialDocumentTypeEnum",
    "EvidenceGateStatusEnum",
    "Flashcard",
    "FlashcardReview",
    "FlashcardStateEnum",
    "FlashcardRatingEnum",
    "StudyPlan",
    "StudyPlanItem",
    "StudentTopicMastery",
    "SubscriptionPlan",
    "Subscription",
    "AccessEntitlement",
    "SubscriptionEvent",
    "AccessStateEnum",
    "AIUsageQuotaConfig",
    "UserExam",
    "StudyPlanTemplate",
    "QuestionTopicLink",
    "ProcessingJob",
    "ProcessingJobEvent",
    "ProcessingJobStatusEnum",
    "QuestionOriginEnum",
    "Notification",
]
from app.models.essay import Essay  # noqa: F401
from app.models.lei_seca import LegalNorm, LegalArticle, UserArticleProgress, UserFeedback  # noqa: F401
from app.models.admin_audit import AdminAuditLog  # noqa: F401

from app.models.question import UserQuestionExposure  # noqa: F401

from app.models.security import TrialCpfLedger, SecurityEvent, SecurityRuleConfig  # noqa: F401

from app.models.intelligence_engine import (  # noqa: F401
    ContestIntelligenceProfile,
    HistoricalQuestionAnalysis,
    BibliographySource,
    TranspositionMatrixEntry,
    TrapMapEntry,
    StudyPriorityItem,
    DidacticTheme,
    DidacticRehearsal,
    DocumentaryGap,
    AdversarialValidationLog,
    ErrorNotebookEntry,
)

from app.models.question_gateway import (
    QuestionProviderConfig,
    QuestionProviderQuotaCycle,
    ExternalQuestionCache,
    QuestionProviderAuditLog,
    TaxonomyProviderMapping,
    QuestionContestation,
    ExternalQuestionUserHistory,
    AuthorialQuestionSyncRegistry,
)

from app.models.control_center import AdminSession, AdminRoleAssignment, MaintenanceScopeState, MaintenanceHistory  # noqa: F401


from app.models.essential_ops import PriorityAction, FinancialVendor, FinancialExpense, FinancialRevenue, WebhookEventLog, CommercialCoupon  # noqa: F401


from app.models.moy_mcp import (  # noqa: F401
    MoyMcpProviderConfig,
    MoyMcpToolAuditLog,
    MoyMcpContestOpportunity,
    MoyMcpUserWatchlist,
    MoyMcpRectificationEvent,
)
