"""Question authorization predicates. Apply before ranking, counting or reading."""
from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy import String, cast, func, select

from app.models.question import Question as Q
from app.models.question_gateway import ExternalQuestionCache as Cache, QuestionProviderConfig as Provider


def private_origin(user_id):
    return {"generated_by_user_id": str(user_id) if user_id else None, "source_layer": "ai_generated"}


def reusable_question(user_id, *, attempt=False):
    meta = Q.taxonomic_metadata
    owner = meta["generated_by_user_id"].as_string()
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
        & ~meta.has_key("generated_by_user_id")
        & ~meta.has_key("engine")
        & ~meta.has_key("source_layer")
    )
    internal = public
    if user_id is not None:
        mine = owner == str(user_id)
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
                Cache.expires_at > func.now(), Cache.validation_status == "valid",
                Cache.is_annulled.is_(False), Cache.is_outdated.is_(False), Cache.is_rectified.is_(False),
            ).correlate(Q).exists()
        )
        allowed = allowed | (mine & (layer == "external_licensed_cache") & live)
    return valid & allowed


def require_available(meta, user_id):
    owner = meta.get("generated_by_user_id")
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
