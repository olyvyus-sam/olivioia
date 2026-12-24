"""
MOY — Official Portal Enrichment Adapters
Busca e reconciliação automática em portais oficiais de concursos (HTML, tabelas paginadas,
seleção de vagas, anexos, retificações e comunicados) quando o PDF do edital estiver
incompleto ou ambíguo.

Princípios:
- Reuso de proteção SSRF (`is_safe_public_url`) e domínios oficiais confiáveis.
- Vínculo obrigatório com o edital (número/ano/órgão); registros sem vínculo comprovado são rejeitados.
- Proveniência obrigatória por registro: URL de origem + trecho/linha comprobatória.
- Separação explícita entre contagem de registros, vagas abertas, registros com zero vagas e CR.
- Conflitos entre telas (ex.: total listado na capa vs. soma das linhas) são preservados e sinalizados.
- Extensível por adaptadores: `SigrhPortalAdapter` (UFRN e demais SIGRH) + `GenericOfficialPortalAdapter`.
"""

from __future__ import annotations

import json
import logging
import re
import unicodedata
import urllib.parse
import uuid
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from html.parser import HTMLParser
from typing import Any, Dict, List, Optional, Tuple

import httpx
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.exam import Exam, ExamNotice, ExamPosition

logger = logging.getLogger(__name__)

MAX_PORTAL_PAGES = 15
PORTAL_HTTP_TIMEOUT = 15.0
MAX_HTML_BYTES = 1_500_000


def _norm_text(value: str) -> str:
    if not value:
        return ""
    decomposed = unicodedata.normalize("NFKD", value)
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", ascii_only).strip().lower()


def _extract_notice_num_year(notice_number: str, year: Optional[int]) -> Tuple[Optional[str], Optional[str]]:
    raw = (notice_number or "").strip()
    m = re.search(r"(\d+)\s*/\s*(\d{4})", raw)
    if m:
        return m.group(1).lstrip("0") or m.group(1), m.group(2)
    m_num = re.search(r"(\d+)", raw)
    num = (m_num.group(1).lstrip("0") or m_num.group(1)) if m_num else None
    yr = str(year) if year else None
    return num, yr


def _matches_notice(text_sample: str, notice_num: Optional[str], notice_year: Optional[str]) -> bool:
    if not notice_num:
        return False
    norm = _norm_text(text_sample)
    if notice_year:
        patterns = [
            rf"\b0*{re.escape(notice_num)}\s*/\s*{re.escape(notice_year)}\b",
            rf"\bedital\s*(?:n[oº°.]?\s*)?0*{re.escape(notice_num)}\b.*?\b{re.escape(notice_year)}\b",
        ]
        return any(re.search(p, norm) for p in patterns)
    return bool(re.search(rf"\bedital\s*(?:n[oº°.]?\s*)?0*{re.escape(notice_num)}\b", norm))


def _matches_org(text_sample: str, organization: str) -> bool:
    norm_txt = _norm_text(text_sample)
    tokens = [
        t for t in re.split(r"[^a-z0-9]+", _norm_text(organization))
        if len(t) >= 3 and t not in {
            "de", "do", "da", "dos", "das", "para", "concurso",
            "edital", "publico", "estado", "prefeitura", "agencia",
        }
    ]
    if not tokens:
        return True
    hits = sum(1 for t in tokens if t in norm_txt)
    return hits >= max(1, min(2, len(tokens)))


class _RichTableParser(HTMLParser):
    """Extrai todas as tabelas HTML preservando células e links (`href`) por célula."""

    def __init__(self) -> None:
        super().__init__()
        self.tables: List[List[List[Dict[str, Any]]]] = []
        self._depth = 0
        self._cur_table: Optional[List[List[Dict[str, Any]]]] = None
        self._cur_row: Optional[List[Dict[str, Any]]] = None
        self._cur_cell_text: Optional[List[str]] = None
        self._cur_cell_links: Optional[List[Dict[str, str]]] = None
        self._cur_link_href: Optional[str] = None
        self._cur_link_text: Optional[List[str]] = None
        self._in_cell = False

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        t = tag.lower()
        if t == "table":
            self._depth += 1
            if self._depth == 1:
                self._cur_table = []
        elif self._depth == 1 and t == "tr":
            self._cur_row = []
        elif self._depth == 1 and t in ("td", "th"):
            self._cur_cell_text = []
            self._cur_cell_links = []
            self._in_cell = True
        elif self._in_cell and t == "a":
            href = dict(attrs).get("href")
            if href:
                self._cur_link_href = href
                self._cur_link_text = []

    def handle_data(self, data: str) -> None:
        if self._in_cell and self._cur_cell_text is not None:
            self._cur_cell_text.append(data)
            if self._cur_link_href is not None and self._cur_link_text is not None:
                self._cur_link_text.append(data)

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if self._in_cell and t == "a" and self._cur_link_href is not None:
            link_label = " ".join("".join(self._cur_link_text or []).split())
            if self._cur_cell_links is not None:
                self._cur_cell_links.append({"href": self._cur_link_href, "label": link_label})
            self._cur_link_href = None
            self._cur_link_text = None
        elif self._depth == 1 and t in ("td", "th") and self._in_cell:
            cell_txt = " ".join("".join(self._cur_cell_text or []).split())
            if self._cur_row is not None:
                self._cur_row.append({"text": cell_txt, "links": self._cur_cell_links or []})
            self._in_cell = False
            self._cur_cell_text = None
            self._cur_cell_links = None
        elif self._depth == 1 and t == "tr" and self._cur_row is not None:
            if any(c["text"] or c["links"] for c in self._cur_row):
                if self._cur_table is not None:
                    self._cur_table.append(self._cur_row)
            self._cur_row = None
        elif t == "table" and self._depth > 0:
            if self._depth == 1 and self._cur_table is not None:
                self.tables.append(self._cur_table)
                self._cur_table = None
            self._depth -= 1


class _PageLinkExtractor(HTMLParser):
    """Extrai todos os links `<a>` com texto limpo."""

    def __init__(self) -> None:
        super().__init__()
        self.links: List[Tuple[str, str]] = []
        self._href: Optional[str] = None
        self._text: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag.lower() == "a":
            href = dict(attrs).get("href")
            if href:
                self._href = href
                self._text = []

    def handle_data(self, data: str) -> None:
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._href is not None:
            label = " ".join("".join(self._text).split())
            self.links.append((self._href, label))
            self._href = None
            self._text = []


@dataclass
class DiscoveredPositionRecord:
    title: str
    area: Optional[str] = None
    locality: Optional[str] = None
    position_code: Optional[str] = None
    vacancy_class: Optional[str] = None
    workload: Optional[str] = None
    vacancies_direct: int = 0
    vacancies_cr: bool = False
    vacancy_status: str = "UNKNOWN"  # OPEN | ZERO_VACANCIES | CR | UNKNOWN
    has_syllabus_link: bool = False
    syllabus_url: Optional[str] = None
    source_url: str = ""
    evidence_excerpt: str = ""
    edital_binding_confirmed: bool = False
    edital_binding_excerpt: str = ""


@dataclass
class DiscoveredAttachment:
    kind: str  # EDITAL | RETIFICACAO | NOTA_INFORMATIVA | ANEXO | RESOLUCAO | PROGRAMA | COMUNICADO
    title: str
    url: str
    date_ref: Optional[str] = None
    evidence_excerpt: str = ""


@dataclass
class PortalEnrichmentResult:
    portal_name: str
    source_url: str
    notice_binding_confirmed: bool = False
    notice_binding_excerpt: str = ""
    records: List[DiscoveredPositionRecord] = field(default_factory=list)
    rejected_records: List[Dict[str, Any]] = field(default_factory=list)
    attachments: List[DiscoveredAttachment] = field(default_factory=list)
    reconciliation: Dict[str, Any] = field(default_factory=dict)
    inconclusive_reason: Optional[str] = None

    def to_summary_dict(self) -> Dict[str, Any]:
        return {
            "portal_name": self.portal_name,
            "source_url": self.source_url,
            "notice_binding_confirmed": self.notice_binding_confirmed,
            "notice_binding_excerpt": self.notice_binding_excerpt,
            "records_count": len(self.records),
            "rejected_count": len(self.rejected_records),
            "attachments_count": len(self.attachments),
            "attachments": [asdict(a) for a in self.attachments],
            "reconciliation": self.reconciliation,
            "inconclusive_reason": self.inconclusive_reason,
        }


def _classify_attachment_kind(label: str, url: str) -> Optional[str]:
    combo = _norm_text(f"{label} {url}")
    if "retific" in combo:
        return "RETIFICACAO"
    if "nota informativa" in combo or "/nota/" in combo:
        return "NOTA_INFORMATIVA"
    if "comunicado" in combo or "prorrogacao" in combo:
        return "COMUNICADO"
    if "resolucao" in combo or "/resolucao/" in combo:
        return "RESOLUCAO"
    if "conteudo" in combo or "programa" in combo or "pontos" in combo:
        return "PROGRAMA"
    if "anexo" in combo:
        return "ANEXO"
    if "edital" in combo and (".pdf" in combo or "/edital/" in combo):
        return "EDITAL"
    return None


def _parse_vacancy_cell(raw: str) -> Tuple[int, bool, str]:
    txt = (raw or "").strip()
    norm = _norm_text(txt)
    has_cr = bool(re.search(r"\bcr\b|cadastro\s+de\s+reserva", norm))
    m_int = re.search(r"\d+", txt)
    if m_int:
        n = int(m_int.group(0))
        if n > 0:
            return n, has_cr, "OPEN"
        return 0, has_cr, ("CR" if has_cr else "ZERO_VACANCIES")
    if has_cr:
        return 0, True, "CR"
    return 0, False, "UNKNOWN"


def _row_key(area: Optional[str], title: str, locality: Optional[str]) -> Tuple[str, str, str]:
    return (_norm_text(area or ""), _norm_text(title or ""), _norm_text(locality or ""))


def _extract_sigrh_vaga_id(url: str) -> Optional[str]:
    m = re.search(r"/vaga/(\d+)(?:/|\?|$)", url or "")
    return m.group(1) if m else None


def parse_sigrh_listing_match(
    html: str,
    base_url: str,
    notice_number: str,
    year: Optional[int],
) -> Optional[Dict[str, Any]]:
    """Localiza o concurso exato na tela `/publico/concursos/abertos` do SIGRH."""
    num, yr = _extract_notice_num_year(notice_number, year)
    if not num:
        return None
    tp = _RichTableParser()
    tp.feed(html)
    for table in tp.tables:
        for row in table:
            row_txt = " | ".join(c["text"] for c in row if c["text"])
            if not _matches_notice(row_txt, num, yr):
                continue
            detail_url = None
            select_url = None
            listed_vacancies = None
            for cell in row:
                if listed_vacancies is None and re.fullmatch(r"\d{1,4}", cell["text"].strip()):
                    listed_vacancies = int(cell["text"].strip())
                for lnk in cell["links"]:
                    abs_u = urllib.parse.urljoin(base_url, lnk["href"])
                    if "/selecionar-vaga" in abs_u:
                        select_url = abs_u
                    elif re.search(r"/publico/concursos/\d+", abs_u):
                        detail_url = abs_u
            if detail_url:
                return {
                    "detail_url": detail_url,
                    "select_url": select_url,
                    "listed_vacancies": listed_vacancies,
                    "excerpt": row_txt[:300],
                }
    return None


def parse_sigrh_detail_page(
    html: str,
    page_url: str,
    notice_number: str,
    year: Optional[int],
) -> Dict[str, Any]:
    """Faz parse determinístico de uma página `/publico/concursos/<id>?...&aba=vagas` do SIGRH."""
    num, yr = _extract_notice_num_year(notice_number, year)
    tp = _RichTableParser()
    tp.feed(html)

    binding_ok = False
    binding_excerpt = ""
    attachments: List[DiscoveredAttachment] = []
    vagas_rows: List[DiscoveredPositionRecord] = []
    rejected: List[Dict[str, Any]] = []

    for table in tp.tables:
        if not table:
            continue
        header = [_norm_text(c["text"]) for c in table[0]]
        joined_header = " ".join(header)

        # Tabela de Edital de Abertura (vínculo oficial)
        if "do edital" in joined_header or "data do edital" in joined_header:
            for row in table[1:]:
                if len(row) < 3:
                    continue
                ed_num = row[0]["text"].strip()
                ed_date = row[1]["text"].strip()
                ed_title = row[2]["text"].strip()
                row_excerpt = " | ".join(c["text"] for c in row if c["text"])
                if num and ed_num.lstrip("0") == num and (not yr or yr in ed_date or yr in ed_title):
                    binding_ok = True
                    binding_excerpt = row_excerpt[:300]
                for lnk in row[-1]["links"]:
                    abs_u = urllib.parse.urljoin(page_url, lnk["href"])
                    attachments.append(
                        DiscoveredAttachment(
                            kind="EDITAL",
                            title=ed_title or f"Edital {ed_num}",
                            url=abs_u,
                            date_ref=ed_date or None,
                            evidence_excerpt=row_excerpt[:300],
                        )
                    )
            continue

        # Tabela de Resoluções
        if "resolucao" in joined_header and "data" in joined_header:
            for row in table[1:]:
                if len(row) < 3 or "nenhum registro" in _norm_text(row[0]["text"]):
                    continue
                row_excerpt = " | ".join(c["text"] for c in row if c["text"])
                for lnk in row[-1]["links"]:
                    abs_u = urllib.parse.urljoin(page_url, lnk["href"])
                    attachments.append(
                        DiscoveredAttachment(
                            kind="RESOLUCAO",
                            title=f"Resolução {row[0]['text']} ({row[2]['text']})",
                            url=abs_u,
                            date_ref=row[1]["text"].strip() or None,
                            evidence_excerpt=row_excerpt[:300],
                        )
                    )
            continue

        # Tabela de Notas / Retificações / Comunicados
        if "denominacao" in joined_header and "data de referencia" in joined_header:
            for row in table[1:]:
                if len(row) < 2 or "nenhum registro" in _norm_text(row[0]["text"]):
                    continue
                date_ref = row[0]["text"].strip()
                denom = row[1]["text"].strip()
                row_excerpt = " | ".join(c["text"] for c in row if c["text"])
                kind = _classify_attachment_kind(denom, "") or "NOTA_INFORMATIVA"
                for lnk in (row[-1]["links"] if len(row) >= 3 else []):
                    abs_u = urllib.parse.urljoin(page_url, lnk["href"])
                    attachments.append(
                        DiscoveredAttachment(
                            kind=kind,
                            title=denom,
                            url=abs_u,
                            date_ref=date_ref or None,
                            evidence_excerpt=row_excerpt[:300],
                        )
                    )
            continue

        # Tabela de Vagas / Conteúdos
        if "area" in joined_header and "cargo" in joined_header and "vagas" in joined_header:
            for row in table[1:]:
                if len(row) < 4 or "nenhum registro" in _norm_text(row[0]["text"]):
                    continue
                area = row[0]["text"].strip()
                cargo = row[1]["text"].strip()
                unidade = row[2]["text"].strip()
                vagas_raw = row[3]["text"].strip()
                v_direct, v_cr, v_status = _parse_vacancy_cell(vagas_raw)
                syllabus_url = None
                vaga_id = None
                for cell in row[4:]:
                    for lnk in cell["links"]:
                        abs_u = urllib.parse.urljoin(page_url, lnk["href"])
                        if "/conteudo" in abs_u:
                            syllabus_url = abs_u
                            vaga_id = _extract_sigrh_vaga_id(abs_u)
                row_excerpt = f"Área: {area} | Cargo: {cargo} | Unidade: {unidade} | Total de vagas: {vagas_raw}"
                pos_code = f"sigrh:vaga:{vaga_id}" if vaga_id else None
                rec = DiscoveredPositionRecord(
                    title=cargo,
                    area=area or None,
                    locality=unidade or None,
                    position_code=pos_code,
                    vacancies_direct=v_direct,
                    vacancies_cr=v_cr,
                    vacancy_status=v_status,
                    has_syllabus_link=bool(syllabus_url),
                    syllabus_url=syllabus_url,
                    source_url=page_url,
                    evidence_excerpt=row_excerpt[:500],
                    edital_binding_confirmed=False,
                    edital_binding_excerpt="",
                )
                vagas_rows.append(rec)

    page_nums = sorted({int(m) for m in re.findall(r"page=(\d+)&(?:amp;)?aba=vagas\b", html)})
    comissao_vaga_ids = sorted(set(re.findall(r"/publico/concursos/\d+/vaga/(\d+)\?", html)))

    return {
        "binding_ok": binding_ok,
        "binding_excerpt": binding_excerpt,
        "attachments": attachments,
        "vagas_rows": vagas_rows,
        "rejected": rejected,
        "page_nums": page_nums,
        "comissao_vaga_ids": comissao_vaga_ids,
    }


def parse_sigrh_selecionar_vaga_page(
    html: str,
    page_url: str,
    notice_number: str,
    year: Optional[int],
) -> Dict[str, Any]:
    """Faz parse de `/publico/concursos/<id>/selecionar-vaga?page=N`, validando coluna Edital por linha."""
    num, yr = _extract_notice_num_year(notice_number, year)
    tp = _RichTableParser()
    tp.feed(html)
    records: List[Dict[str, Any]] = []
    rejected: List[Dict[str, Any]] = []

    for table in tp.tables:
        if not table:
            continue
        header = [_norm_text(c["text"]) for c in table[0]]
        joined_header = " ".join(header)
        if "cargo" not in joined_header or "edital" not in joined_header:
            continue
        for row in table[1:]:
            if len(row) < 6 or "nenhum registro" in _norm_text(row[0]["text"]):
                continue
            cargo = row[0]["text"].strip()
            edital_col = row[1]["text"].strip()
            classe = row[2]["text"].strip()
            carga_horaria = row[3]["text"].strip()
            depto = row[4]["text"].strip()
            area = row[5]["text"].strip()
            excerpt = (
                f"Cargo: {cargo} | Edital: {edital_col} | Classe: {classe} | "
                f"Carga horária: {carga_horaria} | Departamento: {depto} | Área: {area}"
            )
            if not _matches_notice(edital_col, num, yr):
                rejected.append({
                    "source_url": page_url,
                    "reason": f"Coluna Edital '{edital_col}' não corresponde ao edital {notice_number}.",
                    "excerpt": excerpt[:300],
                })
                continue
            records.append({
                "title": cargo,
                "edital_col": edital_col,
                "vacancy_class": classe or None,
                "workload": carga_horaria or None,
                "locality": depto or None,
                "area": area or None,
                "source_url": page_url,
                "excerpt": excerpt[:500],
            })

    page_nums = sorted({int(m) for m in re.findall(r"page=(\d+)", html)})
    return {"records": records, "rejected": rejected, "page_nums": page_nums}


def reconcile_sigrh_data(
    detail_pages: List[Dict[str, Any]],
    select_pages: List[Dict[str, Any]],
    *,
    listed_vacancies_header: Optional[int] = None,
    detail_url: str = "",
) -> PortalEnrichmentResult:
    """Reconcilia as telas `aba=vagas` e `selecionar-vaga` do SIGRH com rastreabilidade total."""
    binding_ok = any(p["binding_ok"] for p in detail_pages)
    binding_excerpt = next((p["binding_excerpt"] for p in detail_pages if p["binding_excerpt"]), "")

    result = PortalEnrichmentResult(
        portal_name="sigrh",
        source_url=detail_url,
        notice_binding_confirmed=binding_ok,
        notice_binding_excerpt=binding_excerpt,
    )

    seen_att_urls = set()
    for p in detail_pages:
        for att in p["attachments"]:
            if att.url not in seen_att_urls:
                seen_att_urls.add(att.url)
                result.attachments.append(att)

    select_index: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    select_total = 0
    for sp in select_pages:
        result.rejected_records.extend(sp["rejected"])
        for srec in sp["records"]:
            select_total += 1
            select_index[_row_key(srec["area"], srec["title"], srec["locality"])] = srec

    all_vagas: List[DiscoveredPositionRecord] = []
    comissao_ids = set()
    for p in detail_pages:
        all_vagas.extend(p["vagas_rows"])
        comissao_ids.update(p.get("comissao_vaga_ids") or [])

    if not binding_ok and select_total == 0:
        for rec in all_vagas:
            result.rejected_records.append({
                "source_url": rec.source_url,
                "reason": "Vínculo com o edital não comprovado na tabela de Edital de Abertura nem na seleção de vagas.",
                "excerpt": rec.evidence_excerpt[:300],
            })
        result.inconclusive_reason = (
            "A página oficial consultada não confirmou vínculo inequívoco com o número e ano do edital."
        )
        result.reconciliation = {
            "pages_fetched_vagas": len(detail_pages),
            "pages_fetched_selecionar_vaga": len(select_pages),
            "records_total": 0,
            "rejected_count": len(result.rejected_records),
            "reconciled": False,
        }
        return result

    missing_syllabus_ids: List[str] = []
    seen_syllabus_ids = set()
    for rec in all_vagas:
        k = _row_key(rec.area, rec.title, rec.locality)
        matched_sel = select_index.get(k)
        if matched_sel:
            rec.workload = matched_sel.get("workload")
            rec.vacancy_class = matched_sel.get("vacancy_class")
            rec.edital_binding_confirmed = True
            rec.edital_binding_excerpt = matched_sel["excerpt"]
            rec.evidence_excerpt = f"{rec.evidence_excerpt} || {matched_sel['excerpt']}"[:700]
        elif binding_ok:
            rec.edital_binding_confirmed = True
            rec.edital_binding_excerpt = binding_excerpt
        else:
            result.rejected_records.append({
                "source_url": rec.source_url,
                "reason": "Registro sem correspondência confirmada na tela de seleção de vagas do edital.",
                "excerpt": rec.evidence_excerpt[:300],
            })
            continue

        if rec.position_code:
            vid = rec.position_code.split(":")[-1]
            seen_syllabus_ids.add(vid)
        elif not rec.has_syllabus_link:
            missing_syllabus_ids.append(f"{rec.title} — {rec.area or 'sem área'}")

        result.records.append(rec)

    unlinked_ids = sorted(cid for cid in comissao_ids if cid not in seen_syllabus_ids)
    for uid in unlinked_ids:
        missing_syllabus_ids.append(f"vaga:{uid}")

    records_open = sum(1 for r in result.records if r.vacancies_direct > 0)
    records_zero = sum(1 for r in result.records if r.vacancies_direct == 0 and not r.vacancies_cr)
    records_cr = sum(1 for r in result.records if r.vacancies_cr)
    vacancies_sum = sum(r.vacancies_direct for r in result.records)

    conflicts: List[str] = []
    if select_total > 0 and len(result.records) != select_total:
        conflicts.append(
            f"Contagem divergente entre aba de vagas ({len(result.records)} registros) "
            f"e seleção de vagas ({select_total} registros)."
        )
    if listed_vacancies_header is not None and listed_vacancies_header != vacancies_sum:
        conflicts.append(
            f"Total de vagas exibido na listagem oficial ({listed_vacancies_header}) difere da soma "
            f"da coluna 'Total de vagas' nas linhas paginadas ({vacancies_sum})."
        )
    if unlinked_ids:
        conflicts.append(
            f"{len(unlinked_ids)} registro(s) sem link de conteúdo programático na tabela oficial "
            f"(IDs: {', '.join(unlinked_ids[:10])})."
        )

    result.reconciliation = {
        "pages_fetched_vagas": len(detail_pages),
        "pages_fetched_selecionar_vaga": len(select_pages),
        "records_total": len(result.records),
        "records_with_open_vacancies": records_open,
        "records_zero_vacancies": records_zero,
        "records_cr": records_cr,
        "vacancies_direct_sum": vacancies_sum,
        "selecionar_vaga_records": select_total if select_pages else None,
        "abertos_listed_vacancies": listed_vacancies_header,
        "comissao_unique_ids": len(comissao_ids) if comissao_ids else None,
        "missing_syllabus_links": missing_syllabus_ids,
        "reconciled": (select_total == 0 or len(result.records) == select_total) and len(result.records) > 0,
        "conflicts": conflicts,
    }
    return result


def parse_generic_official_page(
    html: str,
    page_url: str,
    *,
    organization: str,
    notice_number: str,
    year: Optional[int],
    portal_name: str = "generic_official_html",
) -> PortalEnrichmentResult:
    """
    Adaptador genérico para outros portais oficiais (FGV, Cebraspe, Vunesp, .gov.br, .edu.br).
    Verifica vínculo com órgão/edital/ano, extrai anexos/retificações/comunicados e tabelas de cargos.
    """
    num, yr = _extract_notice_num_year(notice_number, year)
    plain = re.sub(r"<script.*?</script>|<style.*?</style>", " ", html, flags=re.S | re.I)
    plain = " ".join(re.sub(r"<[^>]+>", " ", plain).split())

    org_ok = _matches_org(plain, organization)
    notice_ok = _matches_notice(plain, num, yr) if num else False
    url_norm = _norm_text(page_url)
    year_in_url = bool(yr and (yr in url_norm or yr[-2:] in url_norm))
    org_in_url = _matches_org(page_url, organization)
    binding_ok = (org_ok and notice_ok) or (org_in_url and year_in_url and (notice_ok or org_ok))

    binding_excerpt = ""
    if binding_ok:
        idx = _norm_text(plain).find(str(num)) if num else -1
        if idx == -1:
            idx = 0
        binding_excerpt = plain[max(0, idx - 60): idx + 200].strip()

    result = PortalEnrichmentResult(
        portal_name=portal_name,
        source_url=page_url,
        notice_binding_confirmed=binding_ok,
        notice_binding_excerpt=binding_excerpt,
    )

    if not binding_ok:
        result.inconclusive_reason = (
            f"Página oficial ({page_url}) não confirmou vínculo suficiente com '{organization}' "
            f"e edital '{notice_number}'."
        )
        result.reconciliation = {
            "pages_fetched": 1,
            "records_total": 0,
            "attachments_found": 0,
            "reconciled": False,
            "conflicts": [],
        }
        return result

    le = _PageLinkExtractor()
    le.feed(html)
    seen_urls = set()
    for href, label in le.links:
        if not href or href.strip().startswith("#"):
            continue
        abs_u = urllib.parse.urljoin(page_url, href)
        if abs_u in seen_urls or not abs_u.lower().startswith(("http://", "https://")):
            continue
        norm_label = _norm_text(label)
        if norm_label.startswith("pular para") or "conteudo principal" in norm_label:
            continue
        low_u = abs_u.lower()
        if any(skip in low_u for skip in ("termos-de-uso", "privacidade", "cookies", "lgpd", "politica")):
            continue
        kind = _classify_attachment_kind(label, abs_u)
        if kind and (low_u.endswith(".pdf") or kind in ("RETIFICACAO", "COMUNICADO", "NOTA_INFORMATIVA", "ANEXO", "PROGRAMA")):
            seen_urls.add(abs_u)
            result.attachments.append(
                DiscoveredAttachment(
                    kind=kind,
                    title=(label or abs_u.split("/")[-1])[:200],
                    url=abs_u,
                    evidence_excerpt=f"{label} -> {abs_u}"[:300],
                )
            )

    tp = _RichTableParser()
    tp.feed(html)
    for table in tp.tables:
        if len(table) < 2:
            continue
        header = [_norm_text(c["text"]) for c in table[0]]
        cargo_idx = next((i for i, h in enumerate(header) if any(k in h for k in ("cargo", "funcao", "emprego"))), None)
        vagas_idx = next((i for i, h in enumerate(header) if "vaga" in h), None)
        if cargo_idx is None or vagas_idx is None:
            continue
        area_idx = next((i for i, h in enumerate(header) if "area" in h or "especialidade" in h), None)
        loc_idx = next((i for i, h in enumerate(header) if any(k in h for k in ("unidade", "departamento", "localidade", "lotacao"))), None)
        wl_idx = next((i for i, h in enumerate(header) if "carga" in h or "jornada" in h), None)
        for row in table[1:]:
            if max(cargo_idx, vagas_idx) >= len(row):
                continue
            title = row[cargo_idx]["text"].strip()
            if not title or "nenhum" in _norm_text(title):
                continue
            v_direct, v_cr, v_status = _parse_vacancy_cell(row[vagas_idx]["text"])
            area = row[area_idx]["text"].strip() if area_idx is not None and area_idx < len(row) else None
            loc = row[loc_idx]["text"].strip() if loc_idx is not None and loc_idx < len(row) else None
            wl = row[wl_idx]["text"].strip() if wl_idx is not None and wl_idx < len(row) else None
            excerpt = " | ".join(c["text"] for c in row if c["text"])
            result.records.append(
                DiscoveredPositionRecord(
                    title=title,
                    area=area or None,
                    locality=loc or None,
                    workload=wl or None,
                    vacancies_direct=v_direct,
                    vacancies_cr=v_cr,
                    vacancy_status=v_status,
                    source_url=page_url,
                    evidence_excerpt=excerpt[:500],
                    edital_binding_confirmed=True,
                    edital_binding_excerpt=binding_excerpt,
                )
            )

    if not result.records and not result.attachments:
        result.inconclusive_reason = (
            "A página oficial foi vinculada ao edital, mas não expôs tabelas de cargos nem anexos PDF legíveis."
        )

    result.reconciliation = {
        "pages_fetched": 1,
        "records_total": len(result.records),
        "records_with_open_vacancies": sum(1 for r in result.records if r.vacancies_direct > 0),
        "records_zero_vacancies": sum(1 for r in result.records if r.vacancies_direct == 0 and not r.vacancies_cr),
        "records_cr": sum(1 for r in result.records if r.vacancies_cr),
        "vacancies_direct_sum": sum(r.vacancies_direct for r in result.records),
        "attachments_found": len(result.attachments),
        "reconciled": bool(result.records or result.attachments),
        "conflicts": [],
    }
    return result


async def _safe_get_html(client: httpx.AsyncClient, url: str) -> Optional[Tuple[str, str]]:
    from app.services.document_research_agent import is_safe_public_url

    safe, reason = is_safe_public_url(url)
    if not safe:
        logger.warning("Official portal fetch blocked (SSRF): %s (%s)", url, reason)
        return None
    try:
        resp = await client.get(url, follow_redirects=True, timeout=PORTAL_HTTP_TIMEOUT)
        if resp.status_code != 200:
            logger.info("Official portal returned HTTP %s for %s", resp.status_code, url)
            return None
        raw = resp.content[:MAX_HTML_BYTES]
        ctype = (resp.headers.get("content-type") or "").lower()
        if "text/html" not in ctype and b"<html" not in raw[:500].lower():
            return None
        return str(resp.url), raw.decode("utf-8", errors="replace")
    except Exception as exc:
        logger.warning("Official portal fetch error for %s: %s", url, exc)
        return None


async def run_sigrh_adapter(
    client: httpx.AsyncClient,
    seed_url: str,
    *,
    notice_number: str,
    year: Optional[int],
) -> PortalEnrichmentResult:
    """Executa descoberta + paginação + reconciliação completa no portal SIGRH."""
    parsed = urllib.parse.urlparse(seed_url)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    listed_vacancies_header: Optional[int] = None

    m_cid = re.search(r"/publico/concursos/(\d+)", parsed.path)
    if m_cid:
        concurso_id = m_cid.group(1)
        detail_base = f"{origin}/publico/concursos/{concurso_id}?previousLink=abertos"
        select_base = f"{origin}/publico/concursos/{concurso_id}/selecionar-vaga"
    else:
        match = None
        for list_path in ("/publico/concursos/abertos", "/publico/concursos/em-andamento", "/publico/concursos/andamento"):
            fetched = await _safe_get_html(client, f"{origin}{list_path}")
            if not fetched:
                continue
            final_u, html_list = fetched
            match = parse_sigrh_listing_match(html_list, final_u, notice_number, year)
            if match:
                break
        if not match:
            return PortalEnrichmentResult(
                portal_name="sigrh",
                source_url=f"{origin}/publico/concursos/abertos",
                inconclusive_reason=(
                    f"Não foi localizado concurso correspondente ao edital '{notice_number}' nas listagens públicas do SIGRH ({origin})."
                ),
                reconciliation={"pages_fetched_vagas": 0, "records_total": 0, "reconciled": False, "conflicts": []},
            )
        detail_base = match["detail_url"]
        select_base = match.get("select_url")
        listed_vacancies_header = match.get("listed_vacancies")

    if listed_vacancies_header is None:
        for list_path in ("/publico/concursos/abertos", "/publico/concursos/em-andamento", "/publico/concursos/andamento"):
            fetched_list = await _safe_get_html(client, f"{origin}{list_path}")
            if fetched_list:
                m_hdr = parse_sigrh_listing_match(fetched_list[1], fetched_list[0], notice_number, year)
                if m_hdr:
                    listed_vacancies_header = m_hdr.get("listed_vacancies")
                    if not select_base:
                        select_base = m_hdr.get("select_url")
                    break

    detail_pages: List[Dict[str, Any]] = []
    sep = "&" if "?" in detail_base else "?"
    p0_url = f"{detail_base}{sep}page=0&aba=vagas" if "aba=vagas" not in detail_base else detail_base
    p0 = await _safe_get_html(client, p0_url)
    if not p0:
        return PortalEnrichmentResult(
            portal_name="sigrh",
            source_url=detail_base,
            inconclusive_reason=f"Não foi possível acessar a página do concurso no SIGRH ({detail_base}).",
            reconciliation={"pages_fetched_vagas": 0, "records_total": 0, "reconciled": False, "conflicts": []},
        )
    parsed_p0 = parse_sigrh_detail_page(p0[1], p0[0], notice_number, year)
    detail_pages.append(parsed_p0)
    other_pages = [pn for pn in parsed_p0["page_nums"] if pn != 0][: MAX_PORTAL_PAGES - 1]
    for pn in other_pages:
        pu = f"{detail_base}{sep}page={pn}&aba=vagas"
        pf = await _safe_get_html(client, pu)
        if pf:
            detail_pages.append(parse_sigrh_detail_page(pf[1], pf[0], notice_number, year))

    select_pages: List[Dict[str, Any]] = []
    if select_base:
        s0 = await _safe_get_html(client, f"{select_base}?page=0")
        if s0:
            parsed_s0 = parse_sigrh_selecionar_vaga_page(s0[1], s0[0], notice_number, year)
            select_pages.append(parsed_s0)
            s_other = [pn for pn in parsed_s0["page_nums"] if pn != 0][: MAX_PORTAL_PAGES - 1]
            for pn in s_other:
                sf = await _safe_get_html(client, f"{select_base}?page={pn}")
                if sf:
                    select_pages.append(parse_sigrh_selecionar_vaga_page(sf[1], sf[0], notice_number, year))

    return reconcile_sigrh_data(
        detail_pages,
        select_pages,
        listed_vacancies_header=listed_vacancies_header,
        detail_url=detail_base,
    )


def _portal_name_for_url(url: str) -> str:
    host = (urllib.parse.urlparse(url).hostname or "").lower()
    if host.startswith("sigrh.") or ".sigrh." in host:
        return "sigrh"
    if "fgv.br" in host:
        return "fgv"
    if "cebraspe.org.br" in host:
        return "cebraspe"
    if "vunesp.com.br" in host:
        return "vunesp"
    return "generic_official_html"


async def enrich_exam_from_official_portal(
    db: AsyncSession,
    *,
    exam_obj: Exam,
    notice_obj: ExamNotice,
    candidate_urls: List[str],
    persist: bool = True,
) -> Optional[PortalEnrichmentResult]:
    """
    Seleciona o adaptador oficial adequado dentre `candidate_urls`, executa busca/reconciliação
    e (opcionalmente) persiste os cargos verificados com proveniência completa.
    """
    if not candidate_urls:
        return None

    ordered = sorted(
        dict.fromkeys(u.strip() for u in candidate_urls if u and u.strip().startswith(("http://", "https://"))),
        key=lambda u: (
            0 if _portal_name_for_url(u) == "sigrh" else 1,
            0 if "/concurso" in u.lower() else 1,
            0 if not u.lower().endswith(".pdf") else 2,
        ),
    )

    best_result: Optional[PortalEnrichmentResult] = None
    async with httpx.AsyncClient(
        timeout=PORTAL_HTTP_TIMEOUT,
        follow_redirects=True,
        trust_env=False,
        headers={"User-Agent": "Mozilla/5.0 MOY-OfficialPortalEnricher/1.0 (+https://moy.ia.br)"},
    ) as client:
        for url in ordered[:4]:
            if url.lower().endswith(".pdf"):
                continue
            pname = _portal_name_for_url(url)
            if pname == "sigrh":
                res = await run_sigrh_adapter(
                    client,
                    url,
                    notice_number=notice_obj.notice_number,
                    year=exam_obj.year,
                )
            else:
                fetched = await _safe_get_html(client, url)
                if not fetched:
                    continue
                res = parse_generic_official_page(
                    fetched[1],
                    fetched[0],
                    organization=exam_obj.organization,
                    notice_number=notice_obj.notice_number,
                    year=exam_obj.year,
                    portal_name=pname,
                )

            if res.notice_binding_confirmed and (res.records or res.attachments):
                best_result = res
                break
            if best_result is None:
                best_result = res

    if best_result and persist:
        await persist_portal_enrichment(db, exam_obj=exam_obj, notice_obj=notice_obj, result=best_result)

    return best_result


async def persist_portal_enrichment(
    db: AsyncSession,
    *,
    exam_obj: Exam,
    notice_obj: ExamNotice,
    result: PortalEnrichmentResult,
) -> Dict[str, int]:
    """
    Persiste registros verificados em `exam_positions` com proveniência completa em `test_stages`
    e registra o resumo da reconciliação e anexos em `exam_notices.parsed_metadata`.
    Nunca insere registros sem vínculo comprovado ao edital.
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    existing_positions = (
        await db.scalars(select(ExamPosition).where(ExamPosition.notice_id == notice_obj.id))
    ).all()
    by_code = {p.position_code: p for p in existing_positions if p.position_code}
    by_key = {_row_key(p.area, p.title, p.locality): p for p in existing_positions}

    inserted = 0
    updated = 0
    for rec in result.records:
        if not rec.edital_binding_confirmed:
            continue
        provenance = {
            "portal_name": result.portal_name,
            "source_url": rec.source_url,
            "edital_binding_confirmed": True,
            "edital_binding_excerpt": rec.edital_binding_excerpt,
            "evidence_excerpt": rec.evidence_excerpt,
            "vacancy_status": rec.vacancy_status,
            "vacancy_class": rec.vacancy_class,
            "workload": rec.workload,
            "has_syllabus_link": rec.has_syllabus_link,
            "syllabus_url": rec.syllabus_url,
            "fetched_at": now_iso,
        }
        existing = (by_code.get(rec.position_code) if rec.position_code else None) or by_key.get(
            _row_key(rec.area, rec.title, rec.locality)
        )
        if existing:
            existing.title = rec.title[:255]
            existing.area = rec.area[:180] if rec.area else existing.area
            existing.locality = rec.locality[:180] if rec.locality else existing.locality
            if rec.position_code and not existing.position_code:
                existing.position_code = rec.position_code[:80]
            existing.vacancies_direct = rec.vacancies_direct
            existing.vacancies_cr = rec.vacancies_cr
            if existing.validation_status in ("LEGACY_UNVERIFIED", "PENDING"):
                existing.validation_status = "EXTRACTED"
            stages = dict(existing.test_stages or {})
            stages["official_portal_provenance"] = provenance
            existing.test_stages = stages
            updated += 1
        else:
            pos = ExamPosition(
                notice_id=notice_obj.id,
                title=rec.title[:255],
                position_code=rec.position_code[:80] if rec.position_code else None,
                area=rec.area[:180] if rec.area else None,
                locality=rec.locality[:180] if rec.locality else None,
                validation_status="EXTRACTED",
                vacancies_direct=rec.vacancies_direct,
                vacancies_cr=rec.vacancies_cr,
                test_stages={"official_portal_provenance": provenance},
            )
            db.add(pos)
            inserted += 1

    meta = dict(notice_obj.parsed_metadata or {})
    meta["official_portal_enrichment"] = {
        **result.to_summary_dict(),
        "persisted_inserted": inserted,
        "persisted_updated": updated,
        "updated_at": now_iso,
    }
    notice_obj.parsed_metadata = meta

    if result.records:
        existing_dep = (
            await db.execute(
                text("""
                    SELECT id FROM exam_document_dependencies
                    WHERE exam_id = :eid AND notice_id = :nid
                      AND expected_doc_type = 'CARGOS_VAGAS'
                """),
                {"eid": exam_obj.id, "nid": notice_obj.id},
            )
        ).first()
        reason_detail = (
            f"Encontrados e verificados {len(result.records)} registros oficiais no portal "
            f"{result.portal_name} ({result.reconciliation.get('vacancies_direct_sum', 0)} vaga(s) aberta(s), "
            f"{result.reconciliation.get('records_zero_vacancies', 0)} registro(s) com zero vagas)."
        )
        if existing_dep:
            await db.execute(
                text("""
                    UPDATE exam_document_dependencies
                    SET resolution_status = 'RESOLVED_AUTO',
                        sources_consulted_json = CAST(:srcs AS jsonb),
                        reason_detail = :reason,
                        updated_at = NOW()
                    WHERE id = :id
                """),
                {
                    "id": existing_dep[0],
                    "srcs": json.dumps([result.source_url], ensure_ascii=False),
                    "reason": reason_detail,
                },
            )
        else:
            await db.execute(
                text("""
                    INSERT INTO exam_document_dependencies (
                        id, exam_id, notice_id, missing_info, expected_doc_type,
                        evidence_excerpt, referenced_urls_json, sources_consulted_json,
                        criticality, resolution_status, reason_detail, attempts_count
                    ) VALUES (
                        :id, :eid, :nid, :info, 'CARGOS_VAGAS',
                        :exc, CAST(:urls AS jsonb), CAST(:urls AS jsonb),
                        'HIGH', 'RESOLVED_AUTO', :reason, 1
                    )
                """),
                {
                    "id": uuid.uuid4(),
                    "eid": exam_obj.id,
                    "nid": notice_obj.id,
                    "info": "Cargos, áreas e quantitativo de vagas oficiais",
                    "exc": result.notice_binding_excerpt[:500] or result.source_url,
                    "urls": json.dumps([result.source_url], ensure_ascii=False),
                    "reason": reason_detail,
                },
            )

    await db.commit()
    return {"inserted": inserted, "updated": updated}
