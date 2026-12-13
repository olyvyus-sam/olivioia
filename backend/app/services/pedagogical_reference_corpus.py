"""Small curated public-source corpus for independent pedagogical grounding.

Program authorization remains exclusively in the verified SSOT. This corpus
can support explanations and answers; it cannot add topics to a notice.
"""
from __future__ import annotations

import hashlib
import unicodedata
from typing import Any
from urllib.parse import urlparse


_SOURCES = (
    {
        "id": "bcb-glossary-compound-interest-v1",
        "area": "matematica_financeira",
        "title": "Glossário Simplificado de Termos Financeiros — Juros compostos",
        "institution": "Banco Central do Brasil",
        "url": "https://aprendervalor.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Informacoes_gerais/glossario_cidadania_financeira.pdf",
        "version": "documento público consultado em 2026-12-13",
        "location": "página impressa 40, verbete Juros compostos",
        "excerpt": "O valor dos juros de um período […] é acumulado […] no saldo […] para o cálculo dos juros do período seguinte.",
        "use": "Trecho curto de apoio pedagógico; citar Banco Central, verbete/página impressa e URL.",
        "topics": ["juros compostos", "capitalização", "matemática financeira"],
    },
    {
        "id": "planalto-constitution-art37-v1",
        "area": "administracao_publica",
        "title": "Constituição da República Federativa do Brasil — art. 37",
        "institution": "Presidência da República",
        "url": "https://www4.planalto.gov.br/legislacao/portal-legis/legislacao-1/constituicao",
        "version": "texto constitucional consultado em 2026-12-13",
        "location": "Art. 37, caput",
        "excerpt": "A administração pública obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência.",
        "use": "Texto normativo oficial; citar artigo e URL, confirmando versão vigente antes do uso.",
        "topics": ["administração pública", "princípios administrativos", "LIMPE"],
    },
    {
        "id": "presidency-writing-manual-norm-standard-v1",
        "area": "lingua_portuguesa",
        "title": "Manual de Redação da Presidência da República",
        "institution": "Presidência da República — Casa Civil",
        "url": "https://portaldalegislacao-classico.presidencia.gov.br/assets/docs/manual-de-redacao.pdf",
        "version": "3ª edição, 2018",
        "location": "Parte I — aspectos gerais da redação oficial",
        "excerpt": "uso da norma padrão da língua portuguesa",
        "use": "Referência institucional; o trecho não substitui gramática nem edital.",
        "topics": ["língua portuguesa", "redação oficial", "norma padrão"],
    },
)


def _normalized_host(url: str) -> str | None:
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        return None
    return parsed.hostname.lower().removeprefix("www.")


def get_curated_pedagogical_evidence(topic_title: str) -> list[dict[str, Any]]:
    """Return integrity-checked public references relevant to a validated topic."""
    def fold(value: str) -> str:
        return " ".join("".join(
            char for char in unicodedata.normalize("NFKD", value.casefold())
            if not unicodedata.combining(char)
        ).split())

    normalized = fold(topic_title)
    selected: list[dict[str, Any]] = []
    for source in _SOURCES:
        host = _normalized_host(source["url"])
        if not host or not any(fold(term) in normalized for term in source["topics"]):
            continue
        excerpt = source["excerpt"]
        selected.append({
            **source,
            "excerpt_sha256": hashlib.sha256(excerpt.encode("utf-8")).hexdigest(),
            "source_sha256": None,  # Original bytes are not vendored in this test-sized corpus.
        })
    return selected


def pedagogical_evidence_is_intact(evidence: list[dict[str, Any]]) -> bool:
    """Reject altered snippets or non-HTTPS references before semantic review."""
    for item in evidence:
        excerpt = item.get("excerpt")
        if not isinstance(excerpt, str) or not excerpt.strip():
            return False
        expected = hashlib.sha256(excerpt.encode("utf-8")).hexdigest()
        if item.get("excerpt_sha256") != expected or not _normalized_host(str(item.get("url") or "")):
            return False
        if not item.get("id") or not item.get("location") or not item.get("institution"):
            return False
    return True
