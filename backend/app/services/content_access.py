"""Question authorization predicates. Apply before ranking, counting or reading."""
from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy import String, cast, func, select

from app.models.question import Question as Q
from app.models.question_gateway import ExternalQuestionCache as Cache, QuestionProviderConfig as Provider


def private_origin(user_id):
    return {"owner_user_id": str(user_id) if user_id else None, "source_layer": "ai_generated"}


def _valid_question():
    meta = Q.taxonomic_metadata
    return (
        Q.review_status.in_(("approved", "validated"))
        & Q.is_annulled.is_(False) & Q.answer_changed.is_(False)
        & (func.jsonb_typeof(meta) == "object")
        & ~meta.has_key("revoked_at")
        & ~meta.has_key("expires_at")
        & ~meta.has_key("revoked")
        & ~meta.has_key("visibility") & ~meta.has_key("license_status")
        & ~meta.has_key("is_private") & ~meta.has_key("user_id")
    )


def authorial_question():
    """Authorial material is usable only inside its validated snapshot context."""
    meta = Q.taxonomic_metadata
    return (
        _valid_question()
        & (meta["question_origin"].as_string() == "inedita_autoral")
        & (meta["is_official_exam_question"].as_boolean().is_(False))
    )


def reusable_question(user_id, *, attempt=False):
    meta = Q.taxonomic_metadata
    legacy = meta["generated_by_user_id"].as_string()
    owner = func.coalesce(meta["owner_user_id"].as_string(), legacy)
    layer = meta["source_layer"].as_string()
    valid = _valid_question()
    public = (
        Q.is_ai_generated.is_(False)
        & (Q.paper_id.is_not(None) | (func.length(func.trim(Q.official_exam_name)) > 0))
        & ~meta.has_key("generated_by_user_id") & ~meta.has_key("owner_user_id")
        & ~meta.has_key("engine")
        & ~meta.has_key("source_layer")
        & func.coalesce(meta["question_origin"].as_string(), "").is_distinct_from("inedita_autoral")
        & func.coalesce(meta["is_official_exam_question"].as_boolean(), True).is_(True)
        & func.coalesce(meta["source_authority"].as_string(), "").is_distinct_from("material_autoral_secundario_verificado")
    )
    internal = public & ~meta.has_key("provider_code")
    if user_id is not None:
        mine = (owner == str(user_id)) & (~meta.has_key("generated_by_user_id") | (legacy == str(user_id)))
        private_layer = layer.in_(("internal", "ai_generated")) | ~meta.has_key("source_layer")
        internal = internal | (mine & private_layer & ~meta.has_key("provider_code"))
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


def simulation_question(user_id, *, ssot_snapshot_id=None, exam_id=None, attempt=False):
    """Questions visible in an owned simulation, including authorial ones only in its own context."""
    allowed = reusable_question(user_id, attempt=attempt)
    if ssot_snapshot_id is not None:
        return allowed | (authorial_question() & (Q.ssot_snapshot_id == ssot_snapshot_id))
    if exam_id is not None:
        return allowed | (authorial_question() & (Q.exam_id == exam_id))
    return allowed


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
    if historical_bank:
        snapshot = await authorial_snapshot(db, user_id, exam_id)
    else:
        snapshot = await get_enrolled_snapshot(db, user_id, exam_id, auto_compute=False) if user_id else None
    # The Intelligence Engine also serves curated, non-SSOT historical papers.
    from app.models.catalog import UserExam
    enrolled = select(UserExam.id).where(
        UserExam.user_id == user_id, UserExam.exam_id == exam_id
    ).exists()
    scope = (Q.exam_id == exam_id) & enrolled
    paper = False
    if historical_bank and snapshot and snapshot["state"] == "VALIDATED":
        paper = authorial_question() & (Q.ssot_snapshot_id == UUID(snapshot["snapshot_id"]))
    if not snapshot or not snapshot.get("readiness_matrix", {}).get("questoes_contextuais", {}).get("allowed"):
        return scope & paper
    topics = [UUID(t["id"]) for d in snapshot["official_facts"]["validated_disciplines"]
              for t in d["topics"] if t.get("validation_status") == "VALIDATED"]
    current = ((Q.ssot_snapshot_id == UUID(snapshot["snapshot_id"]))
               & Q.topic_id.in_(topics) & (Q.review_status == "validated"))
    return scope & (current | paper)


def shared_document():
    from app.models.document import Document as D
    return ((D.official_verification_status == "verified") & D.official_notice_id.is_not(None)
            & D.metadata_payload["source_authority"].as_string().is_distinct_from("material_autoral_secundario_verificado")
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


async def authorial_snapshot(db, user_id, exam_id):
    """Read-only binding for the pre-existing curated Intelligence Engine collection.

    Never promote legacy material to official SSOT evidence. A newer pending
    snapshot supersedes a previously approved collection for the same position.
    """
    from sqlalchemy import text
    from app.api.v1.endpoints.context import resolve_user_exam_context, resolve_valid_position_for_notice
    from app.models.exam import ExamNotice, ExamPosition
    enrollment = await resolve_user_exam_context(db, user_id, exam_id)
    if not enrollment or not enrollment.position_id:
        return None
    notice = await db.scalar(select(ExamNotice).where(ExamNotice.exam_id == exam_id)
                             .order_by(ExamNotice.version_sequence.desc()).limit(1))
    position = await db.get(ExamPosition, enrollment.position_id)
    if not resolve_valid_position_for_notice(position, notice):
        return None
    row = (await db.execute(text("""
        SELECT id, state, readiness_matrix_json, official_facts_json,
               to_jsonb(s)->>'is_quarantined' AS quarantined
        FROM exam_ssot_snapshots s
        WHERE exam_id=:exam AND notice_id=:notice AND position_id=:position
        ORDER BY ssot_version DESC LIMIT 1
    """), dict(exam=exam_id, notice=notice.id, position=position.id))).mappings().first()
    if not row or row["state"] != "VALIDATED" or row["quarantined"] == "true":
        return None
    return dict(snapshot_id=str(row["id"]), position_id=str(position.id), notice_id=str(notice.id),
                state=row["state"], readiness_matrix=row["readiness_matrix_json"] or {},
                official_facts=row["official_facts_json"] or {})
