"""Mapeamento explícito entre taxonomia SSOT da MOY e taxonomia do provedor externo (Seção 15)."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any, Dict, List, Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.question_gateway import TaxonomyProviderMapping
from app.services.question_gateway.base import TaxonomyMatchLevel


def _norm(text: Optional[str]) -> str:
    if not text:
        return ""
    s = unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()
    return s


# Mapeamentos canônicos verificados diretamente contra os catálogos abertos da API das Questões
VERIFIED_BOARD_SEEDS: Dict[str, Dict[str, Any]] = {
    "comperve": {"provider_id": 149, "provider_label": "COMPERVE (UFRN)", "match": TaxonomyMatchLevel.EXACT},
    "comperve ufrn": {"provider_id": 149, "provider_label": "COMPERVE (UFRN)", "match": TaxonomyMatchLevel.EXACT},
    "ufrn": {"provider_id": 149, "provider_label": "COMPERVE (UFRN)", "match": TaxonomyMatchLevel.VALIDATED_EQUIVALENT},
    "cebraspe": {"provider_id": 2, "provider_label": "Cebraspe / Cespe", "match": TaxonomyMatchLevel.EXACT},
    "cespe": {"provider_id": 2, "provider_label": "Cebraspe / Cespe", "match": TaxonomyMatchLevel.EXACT},
    "cebraspe cespe": {"provider_id": 2, "provider_label": "Cebraspe / Cespe", "match": TaxonomyMatchLevel.EXACT},
    "fgv": {"provider_id": 1, "provider_label": "FGV", "match": TaxonomyMatchLevel.EXACT},
    "fundacao getulio vargas": {"provider_id": 1, "provider_label": "FGV", "match": TaxonomyMatchLevel.EXACT},
    "vunesp": {"provider_id": 572, "provider_label": "VUNESP", "match": TaxonomyMatchLevel.EXACT},
    "fcc": {"provider_id": 273, "provider_label": "FCC", "match": TaxonomyMatchLevel.EXACT},
    "ibfc": {"provider_id": 342, "provider_label": "IBFC", "match": TaxonomyMatchLevel.EXACT},
    "aocp": {"provider_id": 399, "provider_label": "Instituto AOCP", "match": TaxonomyMatchLevel.VALIDATED_EQUIVALENT},
    "instituto aocp": {"provider_id": 399, "provider_label": "Instituto AOCP", "match": TaxonomyMatchLevel.EXACT},
}

VERIFIED_SUBJECT_SEEDS: Dict[str, Dict[str, Any]] = {
    "ciencias sociais": {"provider_id": 50, "provider_label": "Ciências Sociais", "match": TaxonomyMatchLevel.EXACT},
    "sociologia": {"provider_id": 189, "provider_label": "Sociologia (Ciências Sociais)", "match": TaxonomyMatchLevel.EXACT},
    "sociologia ciencias sociais": {"provider_id": 189, "provider_label": "Sociologia (Ciências Sociais)", "match": TaxonomyMatchLevel.EXACT},
    "antropologia": {"provider_id": 37, "provider_label": "Antropologia", "match": TaxonomyMatchLevel.EXACT},
    "pedagogia": {"provider_id": 144, "provider_label": "Pedagogia", "match": TaxonomyMatchLevel.EXACT},
    "filosofia": {"provider_id": 101, "provider_label": "Filosofia e Teologia", "match": TaxonomyMatchLevel.APPROXIMATE},
    "direito constitucional": {"provider_id": 5, "provider_label": "Direito Constitucional", "match": TaxonomyMatchLevel.EXACT},
    "direito administrativo": {"provider_id": 4, "provider_label": "Direito Administrativo", "match": TaxonomyMatchLevel.EXACT},
    "lingua portuguesa": {"provider_id": 134, "provider_label": "Língua Portuguesa (Português)", "match": TaxonomyMatchLevel.EXACT},
    "portugues": {"provider_id": 134, "provider_label": "Língua Portuguesa (Português)", "match": TaxonomyMatchLevel.VALIDATED_EQUIVALENT},
    "direito da crianca e do adolescente": {"provider_id": 68, "provider_label": "Direito da Criança e do Adolescente", "match": TaxonomyMatchLevel.EXACT},
}

VERIFIED_INSTITUTION_SEEDS: Dict[str, Dict[str, Any]] = {
    "ufrn": {"provider_id": 4910, "provider_label": "Universidade Federal do Rio Grande do Norte", "match": TaxonomyMatchLevel.EXACT},
    "universidade federal do rio grande do norte": {
        "provider_id": 4910,
        "provider_label": "Universidade Federal do Rio Grande do Norte",
        "match": TaxonomyMatchLevel.EXACT,
    },
}


@dataclass
class ResolvedTaxonomyMatch:
    entity_type: str
    moy_label: str
    provider_entity_id: Optional[int]
    provider_label: Optional[str]
    match_classification: TaxonomyMatchLevel
    confidence_score: float
    auto_simulado_eligible: bool
    reason: str


def is_eligible_for_specific_simulado(level: TaxonomyMatchLevel) -> bool:
    """Seção 15: Não incluir questões ambíguas ou incompatíveis automaticamente em simulados específicos."""
    return level in {TaxonomyMatchLevel.EXACT, TaxonomyMatchLevel.VALIDATED_EQUIVALENT}


async def resolve_taxonomy_entity(
    db: AsyncSession,
    provider_code: str,
    entity_type: str,
    moy_label: Optional[str],
    moy_entity_id: Optional[UUID] = None,
    reference_catalog: Optional[List[Dict[str, Any]]] = None,
) -> ResolvedTaxonomyMatch:
    """
    Resolve entidade SSOT da MOY para ID do provedor com classificação epistemológica explícita:
    exact | validated_equivalent | approximate | ambiguous | incompatible.
    """
    if not moy_label or not moy_label.strip():
        return ResolvedTaxonomyMatch(
            entity_type=entity_type,
            moy_label="",
            provider_entity_id=None,
            provider_label=None,
            match_classification=TaxonomyMatchLevel.INCOMPATIBLE,
            confidence_score=0.0,
            auto_simulado_eligible=False,
            reason="Rótulo SSOT ausente.",
        )

    norm_label = _norm(moy_label)

    # 1. Buscar mapeamento persistido/validado no banco
    db_rows = (
        await db.execute(
            select(TaxonomyProviderMapping).where(
                TaxonomyProviderMapping.provider_code == provider_code,
                TaxonomyProviderMapping.entity_type == entity_type,
            )
        )
    ).scalars().all()
    for row in db_rows:
        if (moy_entity_id and row.moy_entity_id == moy_entity_id) or _norm(row.moy_label) == norm_label:
            lvl = TaxonomyMatchLevel(row.match_classification)
            return ResolvedTaxonomyMatch(
                entity_type=entity_type,
                moy_label=moy_label,
                provider_entity_id=int(row.provider_entity_id),
                provider_label=row.provider_label,
                match_classification=lvl,
                confidence_score=float(row.confidence_score),
                auto_simulado_eligible=is_eligible_for_specific_simulado(lvl),
                reason="Mapeamento governado na tabela taxonomy_provider_mappings.",
            )

    # 2. Mapeamentos verificados canonicamente contra catálogo aberto oficial
    seed_map = (
        VERIFIED_BOARD_SEEDS
        if entity_type == "banca"
        else VERIFIED_SUBJECT_SEEDS
        if entity_type == "materia"
        else VERIFIED_INSTITUTION_SEEDS
        if entity_type == "instituicao"
        else {}
    )
    if norm_label in seed_map:
        s = seed_map[norm_label]
        lvl = s["match"]
        return ResolvedTaxonomyMatch(
            entity_type=entity_type,
            moy_label=moy_label,
            provider_entity_id=int(s["provider_id"]),
            provider_label=s["provider_label"],
            match_classification=lvl,
            confidence_score=0.98 if lvl == TaxonomyMatchLevel.EXACT else 0.90,
            auto_simulado_eligible=is_eligible_for_specific_simulado(lvl),
            reason="Mapeamento canônico verificado no catálogo aberto do provedor.",
        )

    # 3. Correspondência controlada contra catálogo de referência (sem jamais classificar aproximação textual como exata)
    if reference_catalog:
        exact_hits = []
        partial_hits = []
        for entry in reference_catalog:
            e_label = str(entry.get("label") or entry.get("name") or "")
            e_sigla = str(entry.get("sigla") or entry.get("acronym") or "")
            e_id = entry.get("id")
            if e_id is None:
                continue
            if _norm(e_label) == norm_label or (e_sigla and _norm(e_sigla) == norm_label):
                exact_hits.append((int(e_id), e_label))
            elif norm_label and (norm_label in _norm(e_label) or _norm(e_label) in norm_label):
                partial_hits.append((int(e_id), e_label))

        if len(exact_hits) == 1:
            eid, elabel = exact_hits[0]
            return ResolvedTaxonomyMatch(
                entity_type=entity_type,
                moy_label=moy_label,
                provider_entity_id=eid,
                provider_label=elabel,
                match_classification=TaxonomyMatchLevel.EXACT,
                confidence_score=0.95,
                auto_simulado_eligible=True,
                reason="Correspondência exata única no catálogo oficial de referência.",
            )
        if len(exact_hits) > 1:
            return ResolvedTaxonomyMatch(
                entity_type=entity_type,
                moy_label=moy_label,
                provider_entity_id=exact_hits[0][0],
                provider_label=exact_hits[0][1],
                match_classification=TaxonomyMatchLevel.AMBIGUOUS,
                confidence_score=0.45,
                auto_simulado_eligible=False,
                reason=f"Múltiplos candidatos ({len(exact_hits)}) no catálogo oficial; exige validação manual.",
            )
        if len(partial_hits) == 1:
            eid, elabel = partial_hits[0]
            return ResolvedTaxonomyMatch(
                entity_type=entity_type,
                moy_label=moy_label,
                provider_entity_id=eid,
                provider_label=elabel,
                match_classification=TaxonomyMatchLevel.APPROXIMATE,
                confidence_score=0.65,
                auto_simulado_eligible=False,
                reason="Correspondência textual aproximada; bloqueada para inclusão automática em simulado específico.",
            )
        if len(partial_hits) > 1:
            return ResolvedTaxonomyMatch(
                entity_type=entity_type,
                moy_label=moy_label,
                provider_entity_id=None,
                provider_label=None,
                match_classification=TaxonomyMatchLevel.AMBIGUOUS,
                confidence_score=0.30,
                auto_simulado_eligible=False,
                reason=f"Correspondência ambígua ({len(partial_hits)} candidatos parciais).",
            )

    return ResolvedTaxonomyMatch(
        entity_type=entity_type,
        moy_label=moy_label,
        provider_entity_id=None,
        provider_label=None,
        match_classification=TaxonomyMatchLevel.INCOMPATIBLE,
        confidence_score=0.0,
        auto_simulado_eligible=False,
        reason="Nenhuma correspondência compatível encontrada no provedor externo.",
    )
