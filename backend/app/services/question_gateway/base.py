"""Interfaces agnósticas de fornecedor e DTOs canônicos do MOY Question Gateway."""

from __future__ import annotations

import enum
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional


class ContentOrigin(str, enum.Enum):
    EXTERNAL_COMMERCIAL = "external_commercial"
    EXTERNAL_AUTHORIAL_SYNCED = "external_authorial_synced"
    OFFICIAL_CONFIRMED = "official_confirmed"
    HISTORICAL_UNCONFIRMED = "historical_unconfirmed"
    MOY_AUTHORIAL_UNPUBLISHED = "moy_authorial_unpublished"
    STUDENT_UPLOADED = "student_uploaded"


class TaxonomyMatchLevel(str, enum.Enum):
    EXACT = "exact"
    VALIDATED_EQUIVALENT = "validated_equivalent"
    APPROXIMATE = "approximate"
    AMBIGUOUS = "ambiguous"
    INCOMPATIBLE = "incompatible"


@dataclass(frozen=True)
class LicensePolicy:
    license_name: str
    license_url: str
    allows_commercial_display: bool
    allows_ai_processing_for_end_user: bool
    allows_ai_training_or_finetuning: bool
    allows_permanent_storage: bool
    allows_redistribution_or_export: bool
    allows_permanent_embeddings: bool
    max_cache_days: int
    post_cancellation_deletion_days: int
    ai_output_max_retention_days: int
    allows_permanent_user_id_history: bool

    def to_dict(self) -> Dict[str, Any]:
        return {
            "license_name": self.license_name,
            "license_url": self.license_url,
            "allows_commercial_display": self.allows_commercial_display,
            "allows_ai_processing_for_end_user": self.allows_ai_processing_for_end_user,
            "allows_ai_training_or_finetuning": self.allows_ai_training_or_finetuning,
            "allows_permanent_storage": self.allows_permanent_storage,
            "allows_redistribution_or_export": self.allows_redistribution_or_export,
            "allows_permanent_embeddings": self.allows_permanent_embeddings,
            "max_cache_days": self.max_cache_days,
            "post_cancellation_deletion_days": self.post_cancellation_deletion_days,
            "ai_output_max_retention_days": self.ai_output_max_retention_days,
            "allows_permanent_user_id_history": self.allows_permanent_user_id_history,
        }


@dataclass
class QuotaHeaderSnapshot:
    official_plan: Optional[str] = None
    requests_limit: Optional[int] = None
    requests_remaining: Optional[int] = None
    questions_limit: Optional[int] = None
    questions_remaining: Optional[int] = None
    daily_questions_limit: Optional[int] = None
    daily_questions_remaining: Optional[int] = None
    retry_after_seconds: Optional[int] = None


@dataclass
class CanonicalOption:
    key: str
    text_html_sanitized: str
    text_plain: str


@dataclass
class CanonicalQuestion:
    provider_code: str
    external_id: int
    source_code: Optional[str]
    origin_classification: ContentOrigin
    is_officially_verified: bool
    statement_html_raw: str
    statement_html_sanitized: str
    statement_text_plain: str
    options: List[CanonicalOption]
    question_format: str
    base_text_id: Optional[int] = None
    base_text_title: Optional[str] = None
    base_text_html_sanitized: Optional[str] = None
    base_text_source: Optional[str] = None
    base_text_image_url: Optional[str] = None
    image_url: Optional[str] = None
    has_table: bool = False
    has_assertions: bool = False
    board_external_id: Optional[int] = None
    board_name: Optional[str] = None
    institution_external_id: Optional[int] = None
    institution_name: Optional[str] = None
    exam_name: Optional[str] = None
    year: Optional[int] = None
    job_names: List[str] = field(default_factory=list)
    level: Optional[str] = None
    difficulty: Optional[str] = None
    subject_external_id: Optional[int] = None
    subject_name: Optional[str] = None
    topic_external_id: Optional[int] = None
    topic_name: Optional[str] = None
    area_name: Optional[str] = None
    scope_name: Optional[str] = None
    is_annulled: bool = False
    is_outdated: bool = False
    is_rectified: bool = False
    answer_key: Optional[str] = None
    answer_origin: Optional[str] = None
    content_hash: str = ""
    validation_status: str = "valid"
    validation_issues: List[str] = field(default_factory=list)
    fetched_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    cache_hit: bool = False


@dataclass
class CanonicalAnswer:
    provider_code: str
    external_id: int
    answer_key: Optional[str]
    is_annulled: bool
    available: bool
    answer_origin: str = "provider_gabarito_api"
    cache_hit: bool = False
    quota_headers: QuotaHeaderSnapshot = field(default_factory=QuotaHeaderSnapshot)


@dataclass
class CanonicalSearchFilters:
    page: int = 0
    size: int = 20
    sort: Optional[str] = None
    seed: Optional[int] = None
    materia_ids: Optional[List[int]] = None
    banca_ids: Optional[List[int]] = None
    instituicao_ids: Optional[List[int]] = None
    topico_ids: Optional[List[int]] = None
    area_ids: Optional[List[int]] = None
    ambito_ids: Optional[List[int]] = None
    cargo_ids: Optional[List[int]] = None
    prova_ids: Optional[List[int]] = None
    anos: Optional[List[int]] = None
    dificuldades: Optional[List[str]] = None
    niveis: Optional[List[str]] = None
    certo_ou_errado: Optional[bool] = None
    anulada: Optional[bool] = None
    desatualizada: Optional[bool] = None
    cargo: Optional[str] = None
    carreira_ids: Optional[List[int]] = None
    escolaridade_ids: Optional[List[int]] = None
    profissao_ids: Optional[List[int]] = None
    q: Optional[str] = None
    external_ids: Optional[List[str]] = None
    origem: Optional[str] = None  # acervo | proprias | todas


@dataclass
class CanonicalPage:
    items: List[CanonicalQuestion]
    page: int
    size: int
    total_elements: int
    total_pages: int
    first: bool
    last: bool
    quota_headers: QuotaHeaderSnapshot = field(default_factory=QuotaHeaderSnapshot)
    latency_ms: int = 0
    cache_hit: bool = False


@dataclass
class CanonicalCountGroup:
    id: Optional[int]
    nome: str
    detalhe: Optional[str]
    total: int


@dataclass
class CanonicalCountResult:
    total: int
    agrupado_por: Optional[str] = None
    grupos: List[CanonicalCountGroup] = field(default_factory=list)
    quota_headers: QuotaHeaderSnapshot = field(default_factory=QuotaHeaderSnapshot)
    latency_ms: int = 0


@dataclass
class ProviderHealthResult:
    provider_code: str
    reachable: bool
    authenticated: bool
    status: str  # healthy | degraded | unconfigured | auth_error | quota_exhausted | unavailable
    latency_ms: int
    message: str
    quota_headers: QuotaHeaderSnapshot = field(default_factory=QuotaHeaderSnapshot)


class ProviderError(Exception):
    """Erro estruturado e sanitizado do provedor externo (jamais contém credenciais)."""

    def __init__(
        self,
        code: str,
        message: str,
        http_status: Optional[int] = None,
        retryable: bool = False,
        retry_after: Optional[int] = None,
        quota_headers: Optional[QuotaHeaderSnapshot] = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status
        self.retryable = retryable
        self.retry_after = retry_after
        self.quota_headers = quota_headers or QuotaHeaderSnapshot()


class QuestionProviderAdapter(ABC):
    """Contrato abstrato de adaptador de provedor de questões."""

    provider_code: str
    display_name: str

    @abstractmethod
    def is_configured(self) -> bool:
        ...

    @abstractmethod
    def get_license_policy(self) -> LicensePolicy:
        ...

    @abstractmethod
    async def search_questions(self, filters: CanonicalSearchFilters) -> CanonicalPage:
        ...

    @abstractmethod
    async def get_question_by_id(self, external_id: int) -> Optional[CanonicalQuestion]:
        ...

    @abstractmethod
    async def get_answer_key(self, external_id: int) -> CanonicalAnswer:
        ...

    @abstractmethod
    async def count_questions(
        self,
        filters: CanonicalSearchFilters,
        agrupar_por: Optional[str] = None,
    ) -> CanonicalCountResult:
        ...

    @abstractmethod
    async def report_question(
        self,
        external_id: int,
        mal_formatada: bool = False,
        anulada: bool = False,
        descricao: Optional[str] = None,
    ) -> Dict[str, Any]:
        ...

    @abstractmethod
    async def list_reference(self, entity: str, **kwargs: Any) -> List[Dict[str, Any]]:
        ...

    @abstractmethod
    async def health_check(self) -> ProviderHealthResult:
        ...
