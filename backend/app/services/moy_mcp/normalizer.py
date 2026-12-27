"""Normalizador canônico de concursos e provas da PCI Concursos (Seções 12–16, 23)."""

from __future__ import annotations

import re
import unicodedata
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.services.moy_mcp.access_policy import sanitize_external_link, sanitize_untrusted_text
from app.services.moy_mcp.provenance import (
    build_discovery_provenance,
    classify_document_gaps,
    compute_canonical_hash,
)

# Expansão controlada e auditável de sinônimos profissionais (Seção 12)
# Máximo estrito de 3 termos por consulta para respeitar limites do provedor.
CONTROLLED_ROLE_SYNONYMS: Dict[str, List[str]] = {
    "advogado": ["advogado", "procurador", "analista juridico"],
    "professor": ["professor", "docente"],
    "professor substituto": ["professor substituto", "professor"],
    "enfermeiro": ["enfermeiro", "enfermagem"],
    "contador": ["contador", "contabilidade"],
    "administrador": ["administrador", "analista administrativo"],
    "auditor": ["auditor", "auditor fiscal"],
    "psicologo": ["psicologo", "psicologia"],
}

VALID_REGIONS = {"norte", "nordeste", "centro-oeste", "sudeste", "sul"}
VALID_UFS = {
    "ac", "al", "ap", "am", "ba", "ce", "df", "es", "go", "ma", "mt", "ms",
    "mg", "pa", "pb", "pr", "pe", "pi", "rj", "rn", "rs", "ro", "rr", "sc",
    "sp", "se", "to",
}


def strip_accents(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text or "")
    return "".join(c for c in nfkd if not unicodedata.combining(c))


def normalize_role_query(role: str, expand_synonyms: bool = False) -> Tuple[List[str], bool]:
    """Normaliza termo de cargo e aplica expansão controlada (máx. 3 variações auditáveis)."""
    cleaned = " ".join((role or "").strip().split())
    if not cleaned:
        return [], False
    key = strip_accents(cleaned).lower()
    if expand_synonyms and key in CONTROLLED_ROLE_SYNONYMS:
        terms = CONTROLLED_ROLE_SYNONYMS[key][:3]
        return terms, len(terms) > 1
    return [cleaned], False


def normalize_uf(uf: Optional[str]) -> Optional[str]:
    if not uf:
        return None
    u = uf.strip().lower()
    return u if u in VALID_UFS else None


def normalize_region(region: Optional[str]) -> Optional[str]:
    if not region:
        return None
    r = strip_accents(region.strip().lower()).replace("_", "-")
    return r if r in VALID_REGIONS else None


def _infer_sphere(title: str) -> Optional[str]:
    t = strip_accents(title or "").lower()
    if any(k in t for k in ("universidade federal", "instituto federal", "ministerio", "inss", "receita federal", "policia federal", "ebserh", "uniao", "uf", "if")):
        if re.search(r"\b(uf[a-z]{1,4}|if[a-z]{1,4}|universidade federal|instituto federal|ministerio|inss|receita federal|policia federal|ebserh)\b", t):
            return "FEDERAL"
    if any(k in t for k in ("prefeitura", "camara municipal", "municipio")):
        return "MUNICIPAL"
    if any(k in t for k in ("governo do estado", "secretaria de estado", "tribunal de justica", "policia civil", "policia militar", "defensoria publica", "universidade estadual")):
        return "ESTADUAL"
    return None


def normalize_pci_contest_item(
    raw: Dict[str, Any],
    *,
    tool_name: str,
    server_reference_date: Optional[str] = None,
    queried_city: Optional[str] = None,
    queried_uf: Optional[str] = None,
) -> Dict[str, Any]:
    """Converte item retornado pela PCI Concursos no Objeto Canônico de Concurso da MOY (Seção 23)."""
    ext_id = str(raw.get("id") or "").strip()
    title, inj_title = sanitize_untrusted_text(raw.get("titulo") or "", max_len=300)
    cargos_resumo, inj_resumo = sanitize_untrusted_text(raw.get("cargos_resumo") or "", max_len=500)
    vagas_salario, inj_sal = sanitize_untrusted_text(raw.get("vagas_salario") or "", max_len=240)
    formacao, inj_form = sanitize_untrusted_text(raw.get("formacao") or "", max_len=120)

    raw_cargos = raw.get("cargos") if isinstance(raw.get("cargos"), list) else []
    positions: List[str] = []
    inj_cargos = False
    for c in raw_cargos[:30]:
        c_clean, c_inj = sanitize_untrusted_text(c, max_len=200)
        if c_clean:
            positions.append(c_clean)
        inj_cargos = inj_cargos or c_inj

    datas = raw.get("datas") if isinstance(raw.get("datas"), dict) else {}
    noticia = raw.get("noticia") if isinstance(raw.get("noticia"), dict) else {}
    source_url = sanitize_external_link(noticia.get("link") or raw.get("link"))

    uf_raw = str(raw.get("uf") or "").strip().upper() or None
    regiao_raw = str(raw.get("regiao") or "").strip().upper() or None

    # Distinção honesta de escopo geográfico (Seção 13)
    location_scope = "NAO_ESPECIFICADO"
    city_value: Optional[str] = None
    if uf_raw in {"BR", "NACIONAL"} or regiao_raw == "NACIONAL":
        location_scope = "ABRANGENCIA_NACIONAL"
    elif queried_city and tool_name == "buscar_por_cidade":
        location_scope = "FILTRO_CIDADE_FONTE"
        city_value = queried_city
    elif uf_raw:
        location_scope = "UF_INFORMADA_FONTE"

    status_label, inj_st = sanitize_untrusted_text(datas.get("texto") or "", max_len=80)
    if not status_label:
        if datas.get("aberto") is True:
            status_label = "Inscrições abertas"
        elif datas.get("em_breve") is True:
            status_label = "Inscrições em breve"
        else:
            status_label = "Situação não detalhada"

    inj_any = inj_title or inj_resumo or inj_sal or inj_form or inj_cargos or inj_st
    now = datetime.now(timezone.utc)

    canonical: Dict[str, Any] = {
        "external_id": ext_id or f"pci-{abs(hash(title))}",
        "provider_code": "pci_concursos",
        "canonical_key": f"pci_concursos:{ext_id}" if ext_id else f"pci_concursos:{strip_accents(title).lower()[:100]}",
        "title": title or "Concurso sem título informado",
        "organization": title or None,
        "institution": title or None,
        "board_name": None,  # PCI listagem não fornece banca estruturada; nunca supor!
        "sphere": _infer_sphere(title),
        "state": uf_raw or (queried_uf.upper() if queried_uf else None),
        "city": city_value,
        "region": regiao_raw,
        "location_scope": location_scope,
        "positions_summary": cargos_resumo or None,
        "positions": positions,
        "positions_total": raw.get("cargos_total") if isinstance(raw.get("cargos_total"), int) else len(positions),
        "area": None,
        "education_level": formacao or None,
        "vacancies_salary_raw": vagas_salario or None,
        "registration_fee": None,
        "registration_start": datas.get("inicio"),
        "registration_end": datas.get("fim"),
        "exam_date": None,
        "status_label": status_label,
        "is_open": datas.get("aberto") if isinstance(datas.get("aberto"), bool) else None,
        "is_upcoming": datas.get("em_breve") if isinstance(datas.get("em_breve"), bool) else None,
        "days_to_start": datas.get("dias_ate_inicio") if isinstance(datas.get("dias_ate_inicio"), int) else None,
        "days_to_end": datas.get("dias_ate_fim") if isinstance(datas.get("dias_ate_fim"), int) else None,
        "notice_number": None,
        "year": now.year,
        "source_url": source_url,
        "official_url": None,  # Exige validação documental oficial separada
        "provenance_status": "INFORMACAO_DESCOBERTA",
        "provenance": build_discovery_provenance(
            provider_code="pci_concursos",
            tool_name=tool_name,
            queried_at=now,
            server_reference_date=server_reference_date,
            source_url=source_url,
            prompt_injection_flagged=inj_any,
        ),
        "evidences": [
            {
                "source": "pci_concursos",
                "tool": tool_name,
                "external_id": ext_id,
                "url": source_url,
                "captured_at": now.isoformat(),
            }
        ],
    }
    canonical["gaps"] = classify_document_gaps(canonical)
    canonical["content_hash"] = compute_canonical_hash(canonical)
    return canonical


def normalize_pci_exam_paper_item(
    raw: Dict[str, Any],
    *,
    server_reference_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Normaliza item retornado por pesquisar_provas sem inventar PDF direto nem gabarito (Seção 16)."""
    ext_id = str(raw.get("id") or "").strip()
    desc, inj_d = sanitize_untrusted_text(raw.get("descricao") or "", max_len=300)
    orgao, inj_o = sanitize_untrusted_text(raw.get("orgao") or "", max_len=200)
    orgz, inj_b = sanitize_untrusted_text(raw.get("organizadora") or "", max_len=160)
    page_url = sanitize_external_link(raw.get("link"))
    ano = raw.get("ano") if isinstance(raw.get("ano"), int) else None

    return {
        "external_id": ext_id,
        "provider_code": "pci_concursos",
        "description": desc,
        "role": desc or None,
        "organization": orgao or None,
        "board_name": orgz or None,
        "year": ano,
        "page_url": page_url,
        "pdf_direct_url": None,  # Regra PCI: link aponta para página da prova, NÃO para PDF direto
        "answer_key_verified": False,  # Nunca fabricar gabarito ausente
        "provenance_status": "REFERENCIA_LOCALIZADA",
        "provenance": build_discovery_provenance(
            provider_code="pci_concursos",
            tool_name="pesquisar_provas",
            server_reference_date=server_reference_date,
            source_url=page_url,
            prompt_injection_flagged=(inj_d or inj_o or inj_b),
        ),
        "notice": (
            "Referência de prova anterior localizada na PCI Concursos. O link aponta para a página "
            "de download no site da PCI; a MOY não espelha arquivos PDF nem fabrica gabaritos."
        ),
    }
