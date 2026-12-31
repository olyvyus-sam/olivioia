"""Question authorization predicates. Apply before ranking, counting or reading."""
from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy import String, cast, func, select

from app.models.question import Question as Q
from app.models.question_gateway import ExternalQuestionCache as Cache, QuestionProviderConfig as Provider


def private_origin(user_id):
    return {"owner_user_id": str(user_id) if user_id else None, "source_layer": "ai_generated"}


def reusable_question(user_id, *, attempt=False):
    meta = Q.taxonomic_metadata
    legacy = meta["generated_by_user_id"].as_string()
    owner = func.coalesce(meta["owner_user_id"].as_string(), legacy)
    layer = meta["source_layer"].as_string()
    valid = (
        Q.review_status.in_(("approved", "validated"))
        & Q.is_annulled.is_(False) & Q.answer_changed.is_(False)
        & (func.jsonb_typeof(meta) == "object")
        & ~meta.has_key("revoked_at")
        & ~meta.has_key("expires_at")
        & ~meta.has_key("revoked")
    )
    public = (
        Q.is_ai_generated.is_(False)
        & ~meta.has_key("generated_by_user_id") & ~meta.has_key("owner_user_id")
        & ~meta.has_key("engine")
        & ~meta.has_key("source_layer")
    )
    internal = public
    if user_id is not None:
        mine = (owner == str(user_id)) & (~meta.has_key("generated_by_user_id") | (legacy == str(user_id)))
        internal = internal | (mine & (layer.in_(("internal", "ai_generated")) | ~meta.has_key("source_layer")))
    allowed = internal & ~meta.has_key("external_id") & ~meta.has_key("license_expires_at")
    if attempt and user_id is not None:
        # Mirrors are readable only within the owner's original attempt.
        live = (
            select(Cache.id).join(Provider, Provider.provider_code == Cache.provider_code)
            .where(
                Provider.is_enabled.is_(True),
                Cache.provider_code == func.coalesce(meta["provider_code"].as_string(), "api_das_questoes"),
                cast(Cache.external_id, String) == meta["external_id"].as_string(),
                live_cache(),
            ).correlate(Q).exists()
        )
        allowed = allowed | (mine & (layer == "external_licensed_cache") & live)
    return valid & allowed


def require_available(meta, user_id):
    owner = meta.get("owner_user_id", meta.get("generated_by_user_id"))
    if (owner is not None and owner != str(user_id)) or (meta.get("engine") == "MOY-RIP-001" and not owner):
        raise HTTPException(409, "Questão indisponível para esta tentativa.")
    if meta.get("source_layer") == "external_redacted":
        raise HTTPException(409, "Licença encerrada.")
    if meta.get("source_layer") == "external_licensed_cache":
        try:
            expiry = datetime.fromisoformat(str(meta.get("license_expires_at")).replace("Z", "+00:00"))
            if expiry.tzinfo is not None and expiry > datetime.now(timezone.utc):
                return
        except ValueError:
            pass
        raise HTTPException(409, "Licença indisponível para esta questão.")


async def practice_scope(db, user_id, exam_id, *, historical_bank=False):
    """Global search never silently aggregates multiple preparation contexts."""
    from uuid import UUID
    from app.services.ssot_engine import get_enrolled_snapshot
    if not exam_id:
        return (Q.exam_id.is_(None) & Q.ssot_snapshot_id.is_(None)
                & Q.discipline_id.is_(None) & Q.topic_id.is_(None))
    snapshot = await get_enrolled_snapshot(db, user_id, exam_id) if user_id else None
    # The Intelligence Engine also serves curated, non-SSOT historical papers.
    from app.models.catalog import UserExam
    enrolled = select(UserExam.id).where(
        UserExam.user_id == user_id, UserExam.exam_id == exam_id
    ).exists()
    scope = (Q.exam_id == exam_id) & enrolled
    paper = Q.ssot_snapshot_id.is_(None) & reusable_question(None) if historical_bank else False
    if not snapshot or not snapshot["readiness_matrix"]["questoes_contextuais"]["allowed"]:
        return scope & paper
    topics = [UUID(t["id"]) for d in snapshot["official_facts"]["validated_disciplines"]
              for t in d["topics"] if t.get("validation_status") == "VALIDATED"]
    current = ((Q.ssot_snapshot_id == UUID(snapshot["snapshot_id"]))
               & Q.topic_id.in_(topics) & (Q.review_status == "validated"))
    return scope & (current | paper)


def shared_document():
    from app.models.document import Document as D
    return ((D.official_verification_status == "verified") & D.official_notice_id.is_not(None)
            & D.metadata_payload["is_shared_catalog"].as_boolean().is_(True)
            & ~D.metadata_payload.has_key("revoked_at") & ~D.metadata_payload.has_key("expires_at"))


def live_cache():
    return (Cache.license_allows_commercial.is_(True) & Cache.purged_at.is_(None)
            & (Cache.expires_at > func.now()) & (Cache.validation_status == "valid")
            & Cache.is_annulled.is_(False) & Cache.answer_anulada.is_not(True)
            & Cache.is_outdated.is_(False) & Cache.is_rectified.is_(False))


def private_document(user_id):
    from app.models.document import Document as D, DocumentStatusEnum
    return ((D.user_id == user_id) & D.user_id.is_not(None)
            & (D.status == DocumentStatusEnum.COMPLETED)
            & ~D.metadata_payload.has_key("revoked_at") & ~D.metadata_payload.has_key("expires_at"))
