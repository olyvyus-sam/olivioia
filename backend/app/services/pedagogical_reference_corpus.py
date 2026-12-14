"""Small curated public-source corpus for independent pedagogical grounding.

Program authorization remains exclusively in the verified SSOT. This corpus
can support explanations and answers; it cannot add topics to a notice.
"""
from __future__ import annotations

import hashlib
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import urlparse


_SOURCES = (
    {
        "id": "bcb-glossary-compound-interest-v1",
        "area": "matematica_financeira",
        "title": "Glossário Simplificado de Termos Financeiros — Juros compostos",
        "institution": "Banco Central do Brasil",
        "url": "https://aprendervalor.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Informacoes_gerais/glossario_cidadania_financeira.pdf",
        "version": "PDF original consultado em 2026-12-13",
        "source_filename": "bcb_glossary_financial_terms.pdf",
        "source_sha256": "c5eceb367aedd367cdb899b528ea3b1b39c43e5f40c66828bee6ca459a797b37",
        "source_page": 40,
        "location": "página impressa 40, verbete Juros compostos",
        "excerpt": "Nessa forma, o valor dos juros de um período (dia, mês, ano) é acumulado, em uma determinada data, no saldo devedor ou saldo do investimento, para o cálculo dos juros do período seguinte.",
        "use": "Trecho curto de apoio pedagógico; citar Banco Central, verbete/página impressa e URL.",
        "topics": ["juros compostos", "juros simples e compostos", "capitalização", "matemática financeira"],
    },
    {
        "id": "camara-constitution-art37-v1",
        "area": "administracao_publica",
        "title": "Constituição da República Federativa do Brasil — art. 37",
        "institution": "Câmara dos Deputados — Portal da Constituição",
        "url": "https://www2.camara.leg.br/atividade-legislativa/legislacao/constituicao1988/arquivos/ConstituicaoTextoAtualizado_EC%20142.pdf",
        "version": "Constituição atualizada até EC 142/2026; consultada em 2026-12-13",
        "source_filename": "constitution_federal_ec142_2026.pdf",
        "source_sha256": "149876785c7db2991fdfaee429ede188224f16dc5c5d41319d28f91012382399",
        "source_page": 26,
        "location": "página 26, art. 37, caput",
        "excerpt": "Art. 37. A administração pública direta e indireta de qualquer dos Poderes da União, dos Estados, do Distrito Federal e dos Municípios obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência e, também, ao seguinte:",
        "use": "Texto normativo oficial; citar artigo e URL, confirmando versão vigente antes do uso.",
        "topics": ["administração pública", "princípios administrativos", "LIMPE"],
    },
    {
        "id": "presidency-writing-manual-norm-standard-v1",
        "area": "lingua_portuguesa",
        "title": "Manual de Redação da Presidência da República",
        "institution": "Presidência da República — Casa Civil",
        "url": "https://www.gov.br/cidades/pt-br/midia/documentos/pdf/copy_of_manualderedacao.pdf/@@download/file",
        "version": "3ª edição, 2018",
        "source_filename": "presidency_writing_manual_2018.pdf",
        "source_sha256": "8e0ba1d680baadbd67921d9e5d40e0caa62a49f9bea0fa7943f5414091254bed",
        "source_page": 16,
        "location": "página 16, Parte I — aspectos gerais da redação oficial",
        "excerpt": "A redação oficial deve caracterizar-se por: clareza e precisão; objetividade; concisão; coesão e coerência; impessoalidade; formalidade e padronização; e uso da norma padrão da língua portuguesa.",
        "use": "Referência institucional, página 16, atributos da redação oficial; não substitui o edital nem gramática específica.",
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
        })
    return selected


def _words(value: str) -> str:
    folded = unicodedata.normalize("NFKD", value.casefold())
    plain = "".join(char for char in folded if not unicodedata.combining(char))
    return " ".join(re.findall(r"[a-z0-9]+", plain))


@lru_cache(maxsize=16)
def _verified_source_page_words(
    filename: str, expected_sha256: str, page_number: int, modified_ns: int, file_size: int,
) -> str | None:
    del modified_ns, file_size  # Included in the cache key to invalidate replaced files.
    if Path(filename).name != filename or page_number < 1:
        return None
    path = Path(__file__).resolve().parents[1] / "resources" / "pedagogical_sources" / filename
    try:
        payload = path.read_bytes()
        if hashlib.sha256(payload).hexdigest() != expected_sha256:
            return None
        from pypdf import PdfReader
        from io import BytesIO

        reader = PdfReader(BytesIO(payload), strict=True)
        if page_number > len(reader.pages):
            return None
        return _words(reader.pages[page_number - 1].extract_text() or "")
    except Exception:
        return None


def pedagogical_evidence_is_intact(evidence: list[dict[str, Any]]) -> bool:
    """Verify the citation, full-source bytes and page-local excerpt before review."""
    for item in evidence:
        excerpt = item.get("excerpt")
        if not isinstance(excerpt, str) or not excerpt.strip():
            return False
        expected = hashlib.sha256(excerpt.encode("utf-8")).hexdigest()
        source_sha256 = str(item.get("source_sha256") or "")
        filename = str(item.get("source_filename") or "")
        try:
            page_number = int(item.get("source_page") or 0)
        except (TypeError, ValueError):
            return False
        if (
            item.get("excerpt_sha256") != expected
            or not re.fullmatch(r"[a-f0-9]{64}", source_sha256)
            or not _normalized_host(str(item.get("url") or ""))
        ):
            return False
        if not item.get("id") or not item.get("location") or not item.get("institution"):
            return False
        path = Path(__file__).resolve().parents[1] / "resources" / "pedagogical_sources" / filename
        try:
            stat = path.stat()
        except OSError:
            return False
        source_words = _verified_source_page_words(
            filename, source_sha256, page_number, stat.st_mtime_ns, stat.st_size,
        )
        excerpt_words = _words(excerpt)
        if not source_words or not excerpt_words or f" {excerpt_words} " not in f" {source_words} ":
            return False
    return True
