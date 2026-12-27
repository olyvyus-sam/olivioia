"""Proveniência documental rigorosa, hashing e detecção de retificações (Seções 25 e 27)."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

PROVENANCE_STATES = (
    "REFERENCIA_LOCALIZADA",
    "INFORMACAO_DESCOBERTA",
    "URL_DECLARADA",
    "DOCUMENTO_RECEBIDO",
    "DOCUMENTO_EXTRAIDO",
    "DOCUMENTO_VALIDADO",
    "DOCUMENTO_OFICIALMENTE_VERIFICADO",
    "INFORMACAO_PENDENTE",
    "LACUNA_DOCUMENTAL",
    "LACUNA_COBERTURA_PROVEDOR",
)


def compute_canonical_hash(payload: Dict[str, Any]) -> str:
    """Gera SHA-256 determinístico dos campos relevantes de uma oportunidade de concurso."""
    subset = {
        "title": payload.get("title"),
        "positions_summary": payload.get("positions_summary"),
        "positions": payload.get("positions"),
        "vacancies_salary_raw": payload.get("vacancies_salary_raw"),
        "education_level": payload.get("education_level"),
        "registration_start": payload.get("registration_start"),
        "registration_end": payload.get("registration_end"),
        "status_label": payload.get("status_label"),
        "source_url": payload.get("source_url"),
        "official_url": payload.get("official_url"),
    }
    encoded = json.dumps(subset, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def build_discovery_provenance(
    *,
    provider_code: str,
    tool_name: str,
    queried_at: Optional[datetime] = None,
    server_reference_date: Optional[str] = None,
    source_url: Optional[str] = None,
    prompt_injection_flagged: bool = False,
) -> Dict[str, Any]:
    ts = (queried_at or datetime.now(timezone.utc)).isoformat()
    return {
        "discovery_provider": provider_code,
        "discovery_tool": tool_name,
        "queried_at_utc": ts,
        "server_reference_date": server_reference_date,
        "source_url": source_url,
        "authority_level": "DISCOVERY_PRIMARY_NOT_OFFICIAL_AUTHORITY",
        "official_document_verified": False,
        "verification_note": (
            "Informação descoberta via PCI Concursos. A validação definitiva do conteúdo programático, "
            "requisitos e datas exige conferência no edital oficial publicado pelo órgão ou banca."
        ),
        "prompt_injection_sanitized": prompt_injection_flagged,
    }


def detect_opportunity_diff(previous: Dict[str, Any], current: Dict[str, Any]) -> Dict[str, Any]:
    """Compara versões de uma oportunidade diferenciando estritamente alteração PCI vs retificação oficial (Seção 5).

    Categorias de alteração não validada (origem descoberta PCI):
    - ALTERACAO_RESUMO_PCI: mudança apenas no resumo de cargos/texto da PCI (NÃO é retificação oficial)
    - ALTERACAO_METADADOS: mudança de título, vagas/salário ou demais metadados
    - NOVA_PUBLICACAO_REFERENCIA: nova URL de notícia/publicação na fonte
    - INDICACAO_PRORROGACAO_NAO_VALIDADA / INDICACAO_MUDANCA_DATA_NAO_VALIDADA: mudança de datas/status na PCI

    RETIFICACAO_OFICIAL_COMPROVADA só pode ser atribuída mediante comprovação documental oficial.
    """
    tracked_fields = [
        "title", "positions_summary", "vacancies_salary_raw",
        "registration_start", "registration_end", "status_label",
        "source_url", "official_url",
    ]
    changes: Dict[str, Dict[str, Any]] = {}
    for field in tracked_fields:
        old_val = previous.get(field)
        new_val = current.get(field)
        if old_val != new_val:
            changes[field] = {"before": old_val, "after": new_val}

    event_type = "ALTERACAO_METADADOS"
    change_category = "ALTERACAO_METADADOS"
    if "source_url" in changes or "official_url" in changes:
        event_type = "NOVA_PUBLICACAO_REFERENCIA"
        change_category = "NOVA_PUBLICACAO"
    elif "registration_end" in changes or "registration_start" in changes:
        if "registration_end" in changes and (changes["registration_end"]["after"] or "") > (changes["registration_end"]["before"] or ""):
            event_type = "INDICACAO_PRORROGACAO_NAO_VALIDADA"
        else:
            event_type = "INDICACAO_MUDANCA_DATA_NAO_VALIDADA"
        change_category = "ALTERACAO_METADADOS"
    elif "status_label" in changes:
        event_type = "ALTERACAO_STATUS_PCI_NAO_VALIDADA"
        change_category = "ALTERACAO_RESUMO_PCI"
    elif set(changes.keys()) == {"positions_summary"}:
        event_type = "ALTERACAO_RESUMO_PCI"
        change_category = "ALTERACAO_RESUMO_PCI"

    return {
        "has_changes": bool(changes),
        "event_type": event_type,
        "change_category": change_category,
        "changed_fields": changes,
        "official_rectification_proven": False,
        "auto_applied_to_schedule": False,
        "validation_required": True,
        "validation_rule": (
            "Alteração detectada na fonte PCI por diferença de hash. Não constitui retificação oficial "
            "comprovada e não altera o cronograma pedagógico sem validação documental oficial."
        ),
    }


def classify_document_gaps(opportunity: Dict[str, Any]) -> List[str]:
    """Identifica explicitamente lacunas documentais sem nunca preencher por suposição."""
    gaps: List[str] = []
    if not opportunity.get("official_url"):
        gaps.append("EDITAL_OFICIAL_NAO_VINCULADO")
    if not opportunity.get("board_name"):
        gaps.append("BANCA_NAO_INFORMADA_PELA_FONTE")
    if not opportunity.get("exam_date"):
        gaps.append("DATA_PROVA_NAO_INFORMADA")
    if not opportunity.get("registration_fee"):
        gaps.append("TAXA_INSCRICAO_NAO_INFORMADA")
    if not opportunity.get("notice_number"):
        gaps.append("NUMERO_EDITAL_NAO_INFORMADO")
    return gaps
