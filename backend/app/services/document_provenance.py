"""
MOY — Proveniência Documental Formal (Etapa 5-A.1).

Separa explicitamente as 10 dimensões de governança documental:
1. Origem declarada (declared_origin)
2. Origem comprovada (provenance_status)
3. Integridade (sha256_hash / content_fingerprint — NUNCA autenticidade institucional)
4. Extração (extraction_status)
5. Validação estrutural (structural_validation_status)
6. Validação programática (syllabus_validation_status)
7. Verificação oficial (official_verification_status — proibido upload://)
8. Revisão humana (human_review_status — nunca inventada)
9. Elegibilidade pedagógica (pedagogical_eligibility)
10. Estado de homologação (homologation_state)
"""

from __future__ import annotations

import re
import uuid
from typing import Any, Dict, Optional

SYNTHETIC_MARKER_RE = re.compile(
    r"(?i)(edital\s+sint[eé]tico|homologacao\s+moy|homologa[çc][ãa]o\s+moy|fixture\s+sint[eé]tica|universidade\s+federal\s+de\s+homologacao)"
)


def is_real_institutional_url(url: Optional[str]) -> bool:
    """Somente URLs institucionais HTTPS/HTTP reais são válidas como origem oficial; upload:// é proibido."""
    if not url or not isinstance(url, str):
        return False
    clean = url.strip().lower()
    if clean.startswith("upload://"):
        return False
    return clean.startswith("https://") or clean.startswith("http://")


def is_synthetic_document(filename: Optional[str] = None, text_sample: Optional[str] = None) -> bool:
    haystack = f"{filename or ''}\n{(text_sample or '')[:2000]}"
    return bool(SYNTHETIC_MARKER_RE.search(haystack))


def build_document_provenance(
    *,
    declared_origin: str,
    sha256_hash: str,
    content_fingerprint: Optional[str] = None,
    official_source_url: Optional[str] = None,
    extraction_status: str = "completed",
    structural_validation_status: str = "valid",
    syllabus_validation_status: str = "missing",
    human_review_status: str = "not_reviewed",
    human_reviewer_id: Optional[str] = None,
    is_duplicate: bool = False,
    is_rectification: bool = False,
    is_synthetic: bool = False,
    incompatible_position: bool = False,
    institutional_fetch_verified: bool = False,
) -> Dict[str, Any]:
    """Constrói o registro formal das 10 dimensões sem jamais falsificar verificação oficial ou revisão humana.

    Regra de Consolidação (Sec. 5):
    - O hash de um arquivo NUNCA comprova autenticidade institucional.
    - Uma URL institucional, isoladamente, TAMBÉM NÃO comprova autenticidade (exige coleta institucional
      verificada `institutional_fetch_verified=True` ou revisão humana aprovada com revisor identificado).
    """
    real_url = is_real_institutional_url(official_source_url)

    if is_synthetic:
        declared = "synthetic_test"
        provenance_status = "synthetic"
        official_verif = "pending"
        homologation_state = "synthetic_isolated"
    elif real_url and declared_origin == "official_portal" and institutional_fetch_verified:
        declared = "official_portal"
        provenance_status = "official_confirmed"
        official_verif = "verified"
        homologation_state = "approved" if syllabus_validation_status == "validated" else "pending"
    elif human_review_status == "approved" and human_reviewer_id and real_url:
        declared = declared_origin
        provenance_status = "official_confirmed"
        official_verif = "verified"
        homologation_state = "approved" if syllabus_validation_status == "validated" else "pending"
    elif real_url and declared_origin == "official_portal" and not institutional_fetch_verified:
        declared = "official_portal"
        provenance_status = "url_declared_unverified"
        official_verif = "pending"
        homologation_state = "pending" if syllabus_validation_status == "validated" else "blocked"
    else:
        declared = declared_origin or "user_upload"
        provenance_status = "user_supplied" if declared == "user_upload" else "unverified"
        official_verif = "pending"
        homologation_state = "pending" if syllabus_validation_status == "validated" else "blocked"

    if (
        incompatible_position
        or structural_validation_status in ("invalid", "incomplete")
        or syllabus_validation_status != "validated"
    ):
        pedagogical_eligibility = "ineligible"
    elif official_verif == "verified":
        pedagogical_eligibility = "eligible_official_shared"
    elif is_synthetic:
        pedagogical_eligibility = "eligible_synthetic_sandbox"
    else:
        pedagogical_eligibility = "eligible_user_scope"

    return {
        "schema_version": "5a1-provenance-v1",
        "1_declared_origin": declared,
        "2_provenance_status": provenance_status,
        "3_integrity": {
            "sha256_hash": sha256_hash,
            "content_fingerprint": content_fingerprint,
            "integrity_is_not_official_authenticity": True,
            "is_duplicate": bool(is_duplicate),
        },
        "4_extraction_status": extraction_status,
        "5_structural_validation_status": structural_validation_status,
        "6_syllabus_validation_status": syllabus_validation_status,
        "7_official_verification_status": official_verif,
        "8_human_review_status": human_review_status,
        "9_pedagogical_eligibility": pedagogical_eligibility,
        "10_homologation_state": homologation_state,
        "is_rectification": bool(is_rectification),
        "is_synthetic": bool(is_synthetic),
        "official_source_url": official_source_url if real_url else None,
    }


def is_document_pedagogically_eligible(
    doc: Any,
    *,
    notice_id: uuid.UUID,
    position_id: Optional[uuid.UUID] = None,
    user_id: Optional[uuid.UUID] = None,
    require_official_shared: bool = False,
) -> bool:
    """
    Avalia se um documento pode sustentar atividades pedagógicas (plano, sessão, simulado)
    sem jamais confundir documento do usuário/sintético com documento oficial institucional.
    """
    metadata = getattr(doc, "metadata_payload", None) or {}
    prov = metadata.get("provenance") or {}
    if metadata.get("source_authority") == "material_autoral_secundario_verificado":
        return False
    if "revoked_at" in metadata or "expires_at" in metadata:
        return False
    category = metadata.get("doc_category")
    doc_position = metadata.get("position_id")

    if category not in ("EDITAL_PRINCIPAL", "EDITAL_COMPLEMENTAR"):
        return False

    doc_notice_id = getattr(doc, "official_notice_id", None) or metadata.get("notice_id")
    if str(doc_notice_id) != str(notice_id):
        return False

    if doc_position is not None and (position_id is None or str(doc_position) != str(position_id)):
        return False

    official_verified = (
        getattr(doc, "official_verification_status", None) == "verified"
        and is_real_institutional_url(getattr(doc, "official_source_url", None))
        and metadata.get("is_shared_catalog") is True
    )
    if official_verified:
        return True

    if require_official_shared:
        return False

    elig = prov.get("9_pedagogical_eligibility")
    syl = prov.get("6_syllabus_validation_status")
    if elig in ("eligible_user_scope", "eligible_synthetic_sandbox") and syl == "validated":
        doc_owner = getattr(doc, "user_id", None)
        if user_id is not None and doc_owner is not None and str(doc_owner) != str(user_id):
            return False
        return True

    return False
