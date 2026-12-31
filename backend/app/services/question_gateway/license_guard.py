"""Motor de conformidade de licenciamento do MOY Question Gateway (Cláusulas 1–7 API das Questões Pro)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.question_gateway import ExternalQuestionCache
from app.services.question_gateway.base import LicensePolicy

MAX_LICENSED_CACHE_DAYS = 30

API_DAS_QUESTOES_PRO_LICENSE = LicensePolicy(
    license_name="API das Questões — Plano Pro (Licença Comercial Sob Demanda)",
    license_url="https://www.apidasquestoes.com.br/licenca",
    allows_commercial_display=True,
    allows_ai_processing_for_end_user=True,
    allows_ai_training_or_finetuning=False,
    allows_permanent_storage=False,
    allows_redistribution_or_export=False,
    allows_permanent_embeddings=False,  # Interpretação conservadora: sem embeddings permanentes em Qdrant
    max_cache_days=MAX_LICENSED_CACHE_DAYS,
    post_cancellation_deletion_days=15,
    ai_output_max_retention_days=MAX_LICENSED_CACHE_DAYS,
    allows_permanent_user_id_history=True,
)


class LicenseViolationError(Exception):
    """Bloqueia qualquer operação incompatível com a licença contratada."""


def compute_licensed_expiry(fetched_at: datetime, requested_ttl_days: int = MAX_LICENSED_CACHE_DAYS) -> datetime:
    """Garante rigorosamente expires_at <= fetched_at + 30 dias (Cláusula 2)."""
    clamped = max(1, min(int(requested_ttl_days), MAX_LICENSED_CACHE_DAYS))
    return fetched_at + timedelta(days=clamped)


def assert_not_expired(expires_at: datetime, now: datetime | None = None) -> None:
    """Impede utilização de conteúdo externo após expiração do cache licenciado."""
    ref = now or datetime.now(timezone.utc)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= ref:
        raise LicenseViolationError(
            "Conteúdo externo expirado (> 30 dias). Utilização bloqueada pela Cláusula 2 da licença."
        )


def assert_ai_operation_allowed(
    policy: LicensePolicy,
    *,
    is_training_or_finetuning: bool = False,
    persists_beyond_cache_ttl: bool = False,
    persists_permanent_embedding: bool = False,
    exports_to_third_party: bool = False,
) -> None:
    """Valida operações de IA, embeddings e exportação contra a política de licenciamento."""
    if is_training_or_finetuning and not policy.allows_ai_training_or_finetuning:
        raise LicenseViolationError(
            "Operação bloqueada: Cláusula 3 veda treinamento, fine-tuning ou avaliação de modelos com acervo externo."
        )
    if persists_beyond_cache_ttl and not policy.allows_permanent_storage:
        raise LicenseViolationError(
            "Operação bloqueada: Cláusula 3 veda retenção de saída de IA derivada do acervo além de 30 dias."
        )
    if persists_permanent_embedding and not policy.allows_permanent_embeddings:
        raise LicenseViolationError(
            "Operação bloqueada: interpretação conservadora veda embeddings permanentes de questões externas em banco vetorial."
        )
    if exports_to_third_party and not policy.allows_redistribution_or_export:
        raise LicenseViolationError(
            "Operação bloqueada: Cláusula 4 veda redistribuição, exportação em lote ou exposição por API a terceiros."
        )


async def _redact_mirrors(db, provider_code, *, expired_at=None):
    """Erase licensed material without cascading DELETE to student attempts."""
    from app.models.question import Question

    stmt = select(Question).where(
        Question.taxonomic_metadata["source_layer"].as_string() == "external_licensed_cache"
    ).with_for_update()
    count = 0
    for row in (await db.execute(stmt)).scalars():
        meta = row.taxonomic_metadata
        # Existing RIP mirrors were imported exclusively through API das Questões.
        provider = meta.get("provider_code") or "api_das_questoes"
        if provider_code and provider != provider_code:
            continue
        if expired_at is not None:
            try:
                until = datetime.fromisoformat(str(meta.get("license_expires_at")).replace("Z", "+00:00"))
                if until.tzinfo is not None and until > expired_at:
                    continue
            except ValueError:
                pass  # Missing or invalid expiry cannot authorize retention.
        row.statement = row.correct_option = row.justification = ""
        row.options_json = []
        row.distractor_explanations = {}
        row.source_reference = "Licença encerrada"
        row.official_exam_name = row.content_hash = None
        row.review_status = "expired"
        row.is_annulled = True
        row.taxonomic_metadata = {"source_layer": "external_redacted", "provider_code": provider}
        count += 1
    return count


async def purge_expired_cache(db: AsyncSession, provider_code: str | None = None) -> Dict[str, Any]:
    """Remove fisicamente questões externas expiradas do cache técnico (Cláusula 2)."""
    now = datetime.now(timezone.utc)
    stmt = delete(ExternalQuestionCache).where(ExternalQuestionCache.expires_at <= now)
    if provider_code:
        stmt = stmt.where(ExternalQuestionCache.provider_code == provider_code)
    result = await db.execute(stmt)
    purged_cache = int(result.rowcount or 0)

    purged_mirrors = await _redact_mirrors(db, provider_code, expired_at=now)
    await db.commit()
    return {
        "purged_count": purged_cache,
        "purged_mirrored_questions": purged_mirrors,
        "purged_at": now.isoformat(),
        "scope": "expired_only",
        "provider_code": provider_code or "all",
    }


async def purge_all_provider_content(db: AsyncSession, provider_code: str) -> Dict[str, Any]:
    """
    Eliminação integral de conteúdo externo em cache (Cláusula 5 — encerramento/desativação).
    Preserva `external_question_user_history` pois contém exclusivamente IDs e desempenho do aluno.
    """
    now = datetime.now(timezone.utc)
    result = await db.execute(
        delete(ExternalQuestionCache).where(ExternalQuestionCache.provider_code == provider_code)
    )
    count = await _redact_mirrors(db, provider_code)
    await db.commit()
    return {
        "purged_count": int(result.rowcount or 0),
        "purged_at": now.isoformat(),
        "scope": "full_provider_wipe",
        "purged_mirrored_questions": count,
        "provider_code": provider_code,
        "student_id_history_preserved": True,
    }


async def get_cache_lifecycle_stats(db: AsyncSession, provider_code: str) -> Dict[str, Any]:
    """Estatísticas reais do cache técnico e conformidade de expiração."""
    now = datetime.now(timezone.utc)
    soon = now + timedelta(days=5)

    total = (
        await db.execute(
            select(func.count(ExternalQuestionCache.id)).where(
                ExternalQuestionCache.provider_code == provider_code
            )
        )
    ).scalar_one()

    valid_active = (
        await db.execute(
            select(func.count(ExternalQuestionCache.id)).where(
                ExternalQuestionCache.provider_code == provider_code,
                ExternalQuestionCache.expires_at > now,
                ExternalQuestionCache.validation_status == "valid",
            )
        )
    ).scalar_one()

    expired_pending = (
        await db.execute(
            select(func.count(ExternalQuestionCache.id)).where(
                ExternalQuestionCache.provider_code == provider_code,
                ExternalQuestionCache.expires_at <= now,
            )
        )
    ).scalar_one()

    expiring_in_5d = (
        await db.execute(
            select(func.count(ExternalQuestionCache.id)).where(
                ExternalQuestionCache.provider_code == provider_code,
                ExternalQuestionCache.expires_at > now,
                ExternalQuestionCache.expires_at <= soon,
            )
        )
    ).scalar_one()

    quarantined = (
        await db.execute(
            select(func.count(ExternalQuestionCache.id)).where(
                ExternalQuestionCache.provider_code == provider_code,
                ExternalQuestionCache.validation_status != "valid",
            )
        )
    ).scalar_one()

    with_answer = (
        await db.execute(
            select(func.count(ExternalQuestionCache.id)).where(
                ExternalQuestionCache.provider_code == provider_code,
                ExternalQuestionCache.expires_at > now,
                ExternalQuestionCache.answer_key.is_not(None),
            )
        )
    ).scalar_one()

    return {
        "total_cached": int(total),
        "valid_active": int(valid_active),
        "expired_pending_purge": int(expired_pending),
        "expiring_within_5_days": int(expiring_in_5d),
        "quarantined": int(quarantined),
        "with_cached_answer_key": int(with_answer),
        "max_ttl_days": MAX_LICENSED_CACHE_DAYS,
        "compliant": int(expired_pending) == 0,
    }
