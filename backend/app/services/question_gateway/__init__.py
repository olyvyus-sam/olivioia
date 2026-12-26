"""MOY Question Gateway — Provider-agnostic question ingestion, caching, quota, and licensing layer."""

from app.services.question_gateway.base import (
    CanonicalAnswer,
    CanonicalCountGroup,
    CanonicalCountResult,
    CanonicalOption,
    CanonicalPage,
    CanonicalQuestion,
    CanonicalSearchFilters,
    ContentOrigin,
    LicensePolicy,
    ProviderError,
    ProviderHealthResult,
    QuestionProviderAdapter,
    QuotaHeaderSnapshot,
    TaxonomyMatchLevel,
)

__all__ = [
    "CanonicalAnswer",
    "CanonicalCountGroup",
    "CanonicalCountResult",
    "CanonicalOption",
    "CanonicalPage",
    "CanonicalQuestion",
    "CanonicalSearchFilters",
    "ContentOrigin",
    "LicensePolicy",
    "ProviderError",
    "ProviderHealthResult",
    "QuestionProviderAdapter",
    "QuotaHeaderSnapshot",
    "TaxonomyMatchLevel",
]
