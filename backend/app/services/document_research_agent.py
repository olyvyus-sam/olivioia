"""
Olivio AI — Autonomous Document Research Agent
Detecção determinística e semântica de dependências documentais + investigação autônoma segura
de fontes oficiais (protegida contra SSRF, prompt injection e documentos de outros certames).
"""

from __future__ import annotations

import ipaddress
import json
import logging
import re
import socket
import time
import urllib.parse
import uuid
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.document import Document
from app.models.exam import Exam, ExamNotice, ExamPosition
from app.services.document_parser import DocumentParserService
from app.services.ssot_engine import (
    _norm,
    ensure_ssot_schema,
    notify_exam_update,
    validate_and_consolidate_ssot,
)

logger = logging.getLogger(__name__)

# Limites rígidos de segurança e custo operacional
MAX_URLS_PER_INVESTIGATION = 6
MAX_PDF_DOWNLOADS_PER_RUN = 3
MAX_DOWNLOAD_BYTES = 15 * 1024 * 1024
HTTP_TIMEOUT_SECONDS = 10.0
OFFICIAL_DOMAIN_SUFFIXES = ("gov.br", "edu.br", "jus.br", "leg.br", "mp.br")
OFFICIAL_EXAM_DOMAINS = (
    "cebraspe.org.br", "fgv.br", "vunesp.com.br", "ibfc.org.br",
    "institutoaocp.org.br", "quadrix.org.br", "fcc.org.br", "legalleconcursos.com.br",
)

URL_REGEX = re.compile(r"https?://[^\s<>\"'\)\]\},;]+", re.IGNORECASE)

# Padrões explícitos de dependência documental externa
EXPLICIT_DEPENDENCY_PATTERNS: List[Tuple[str, str, str, str]] = [
    (
        r"(conte[úu]do\s+program[áa]tico|programa\s+da\s+prova|programa\s+espec[íi]fico|pontos\s+da\s+prova|objetos\s+de\s+avalia[çc][ãa]o).{0,120}(divulgad[oa]|disponibilizad[oa]|publicad[oa]|portal|site|sigrh|sigaa|anexo|documento\s+complementar|departamento)",
        "Conteúdo programático / programa da prova referenciado em documento externo",
        "PROGRAMA_PROVA",
        "CRITICAL",
    ),
    (
        r"(ser[áa]\s+divulgad[oa]|publica[çc][ãa]o\s+posterior|posteriormente\s+divulgad[oa]|a\s+ser\s+publicad[oa]).{0,100}(programa|conte[úu]do|cronograma|anexo|pontos|edital)",
        "Documento oficial previsto para publicação posterior",
        "PUBLICACAO_FUTURA",
        "CRITICAL",
    ),
    (
        r"(conforme\s+anexo\s+[ivx0-9]+|nos\s+termos\s+do\s+anexo|de\s+acordo\s+com\s+o\s+anexo)",
        "Anexo oficial referenciado no edital",
        "ANEXO",
        "HIGH",
    ),
    (
        r"(edital\s+de\s+retifica[çc][ãa]o|retifica[çc][ãa]o\s+do\s+edital|onde\s+se\s+l[êe]|leia-se|fica\s+alterad[oa]|fica\s+suprimid[oa])",
        "Referência a retificação ou alteração documental",
        "RETIFICACAO",
        "HIGH",
    ),
    (
        r"(nos\s+termos\s+da\s+resolu[çc][ãa]o|conforme\s+regulamento\s+pr[óo]prio|resolu[çc][ãa]o\s+n[º°]?)",
        "Resolução ou regulamento institucional referenciado",
        "REGULAMENTO",
        "MEDIUM",
    ),
]


class _SimpleLinkExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: List[Tuple[str, str]] = []
        self._cur_href: Optional[str] = None
        self._cur_text: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag.lower() == "a":
            attr_map = dict(attrs)
            if attr_map.get("href"):
                self._cur_href = attr_map["href"]
                self._cur_text = []

    def handle_data(self, data: str) -> None:
        if self._cur_href is not None:
            self._cur_text.append(data.strip())

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._cur_href is not None:
            self.links.append((self._cur_href, " ".join(t for t in self._cur_text if t)))
            self._cur_href = None
            self._cur_text = []


def is_safe_public_url(url: str) -> Tuple[bool, str]:
    """
    Bloqueia estritamente SSRF: permite apenas http/https apontando para IPs públicos roteáveis.
    Bloqueia loopback, RFC1918, link-local, metadata cloud (169.254.169.254) e Tailscale (100.64.0.0/10).
    """
    try:
        parsed = urllib.parse.urlparse(url.strip())
        if parsed.scheme not in ("http", "https"):
            return False, f"Esquema não permitido: {parsed.scheme}"
        host = (parsed.hostname or "").strip().lower()
        if not host or host in ("localhost", "localhost.localdomain") or host.endswith(".local") or host.endswith(".internal"):
            return False, f"Host interno bloqueado: {host}"

        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), proto=socket.IPPROTO_TCP)
        if not infos:
            return False, "DNS sem registros."

        cgnat = ipaddress.ip_network("100.64.0.0/10")
        for family, _, _, _, sockaddr in infos:
            ip_str = sockaddr[0]
            ip_obj = ipaddress.ip_address(ip_str)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
                or ip_obj.is_unspecified
            ):
                return False, f"IP privado/interno bloqueado ({ip_str})"
            if isinstance(ip_obj, ipaddress.IPv4Address) and ip_obj in cgnat:
                return False, f"IP CGNAT/Tailscale bloqueado ({ip_str})"
        return True, "ok"
    except Exception as exc:
        return False, f"Falha na validação de URL/DNS: {exc}"


def extract_urls_from_pages(pages: List[Tuple[int, str]]) -> List[str]:
    """Extrai e normaliza URLs oficiais mencionadas nas páginas do edital."""
    found: List[str] = []
    seen = set()
    blocked_domains = ("facebook.com", "instagram.com", "twitter.com", "x.com", "youtube.com", "linkedin.com", "wa.me")
    for _, txt in pages:
        if not txt:
            continue
        for raw_u in URL_REGEX.findall(txt):
            clean = raw_u.rstrip(".,;:)\"'")
            low = clean.lower()
            if any(bd in low for bd in blocked_domains):
                continue
            if clean not in seen:
                seen.add(clean)
                found.append(clean)
    return found[:20]


def _is_trusted_official_host(hostname: Optional[str]) -> bool:
    host = (hostname or "").strip().lower().rstrip(".")
    if not host:
        return False
    return any(
        host == suffix or host.endswith(f".{suffix}")
        for suffix in (*OFFICIAL_DOMAIN_SUFFIXES, *OFFICIAL_EXAM_DOMAINS)
    )


async def _fetch_bounded_response(client: httpx.AsyncClient, url: str) -> Dict[str, Any]:
    """Fetch a public response with per-hop SSRF checks and a hard streamed byte cap."""
    request_url = url
    for redirect_count in range(3):
        async with client.stream("GET", request_url) as response:
            if response.is_redirect:
                location = response.headers.get("location")
                if not location or redirect_count == 2:
                    return {"status": "redirect_limit", "url": request_url}
                next_url = urllib.parse.urljoin(request_url, location)
                safe, reason = is_safe_public_url(next_url)
                if not safe:
                    return {"status": "blocked_ssrf_redirect", "url": next_url, "detail": reason}
                request_url = next_url
                continue

            if response.status_code in (401, 403):
                return {"status": "access_blocked", "url": request_url, "http": response.status_code}
            if response.status_code >= 400:
                return {"status": "unavailable", "url": request_url, "http": response.status_code}

            chunks: List[bytes] = []
            total = 0
            async for chunk in response.aiter_bytes(chunk_size=65536):
                total += len(chunk)
                if total > MAX_DOWNLOAD_BYTES:
                    return {"status": "oversized_response", "url": request_url, "bytes_limit": MAX_DOWNLOAD_BYTES}
                chunks.append(chunk)
            return {
                "status": "ok", "url": request_url,
                "content_type": (response.headers.get("content-type") or "").lower(),
                "content": b"".join(chunks),
            }
    return {"status": "redirect_limit", "url": request_url}


def detect_document_dependencies(
    pages: List[Tuple[int, str]],
    *,
    disciplines_count: int,
    exam_title: str = "",
    organization: str = "",
) -> List[Dict[str, Any]]:
    """
    Analisa determinística e semanticamente todas as páginas do edital para detectar:
    1. Referências explícitas a documentos complementares, anexos, programas de prova e publicações futuras.
    2. Lacunas implícitas (ex.: edital prevê prova escrita/didática/objetiva mas não traz conteúdo programático).
    """
    urls = extract_urls_from_pages(pages)
    detected: List[Dict[str, Any]] = []
    seen_types = set()

    for pnum, txt in pages:
        if not txt:
            continue
        compact = re.sub(r"\s+", " ", txt)
        for pattern, desc, doc_type, crit in EXPLICIT_DEPENDENCY_PATTERNS:
            if doc_type in seen_types:
                continue
            m = re.search(pattern, compact, flags=re.IGNORECASE)
            if m:
                start = max(0, m.start() - 60)
                end = min(len(compact), m.end() + 140)
                excerpt = compact[start:end].strip()
                seen_types.add(doc_type)
                is_future = doc_type == "PUBLICACAO_FUTURA" or bool(
                    re.search(r"posteriormente|ser[áa]\s+divulgad|publica[çc][ãa]o\s+posterior", excerpt, re.I)
                )
                detected.append(
                    {
                        "missing_info": desc,
                        "expected_doc_type": doc_type,
                        "source_page": pnum,
                        "evidence_excerpt": excerpt[:420],
                        "referenced_urls": urls[:8],
                        "criticality": crit,
                        "resolution_status": "AWAITING_PUBLICATION" if is_future else "OPEN",
                    }
                )

    # Detecção de lacuna implícita: edital menciona prova mas não possui disciplinas validadas
    if disciplines_count == 0 and "PROGRAMA_PROVA" not in seen_types:
        full_low = " ".join((t or "").lower() for _, t in pages[:25])
        mentions_prova = any(
            k in full_low
            for k in ("prova escrita", "prova objetiva", "prova didática", "prova didatica", "prova discursiva", "conteúdo programático")
        )
        if mentions_prova:
            detected.insert(
                0,
                {
                    "missing_info": "Conteúdo programático oficial ausente no edital enviado",
                    "expected_doc_type": "PROGRAMA_PROVA",
                    "source_page": 1,
                    "evidence_excerpt": (
                        f"O edital '{exam_title or organization}' prevê etapas avaliativas, mas não apresenta a lista "
                        "oficial de disciplinas/tópicos do conteúdo programático neste arquivo."
                    ),
                    "referenced_urls": urls[:8],
                    "criticality": "CRITICAL",
                    "resolution_status": "OPEN",
                },
            )

    return detected


def verify_document_pertinence(
    candidate_text: str,
    *,
    organization: str,
    notice_number: str,
    year: int,
    exam_title: str = "",
) -> Tuple[bool, str]:
    """
    Valida autenticidade/pertinência antes de incorporar qualquer PDF descoberto na internet.
    Impede misturar documentos de outros concursos mesmo no mesmo domínio oficial.
    """
    if not candidate_text or len(candidate_text.strip()) < 80:
        return False, "Texto insuficiente no documento candidato."

    cand_norm = _norm(candidate_text[:25000])
    org_tokens = [
        t for t in _norm(organization).split()
        if len(t) >= 4 and t not in ("universidade", "federal", "estadual", "prefeitura", "municipal", "fundacao", "instituto", "estado", "municipio")
    ]
    org_match = (
        any(t in cand_norm for t in org_tokens)
        if org_tokens
        else (_norm(organization)[:20] in cand_norm)
    )

    num_digits = re.findall(r"\d+", notice_number or "")
    # Public notices use more than the compact ``Edital 151/2026`` form. Some
    # official headers identify the instrument as ``Edital nº 1 – TCU/AUFC,
    # de 24 de outubro de 2025``. Match the number and year in the same edital
    # reference while allowing a bounded issuer/date phrase between them.
    notice_references = re.finditer(
        r"\bedital\s+(?:(?:n|no|numero)\s+)?(\d+)"
        r"(?:\s+[\w-]+){0,12}\s+(20\d{2})\b",
        cand_norm,
    )
    notice_match = bool(len(num_digits) >= 1 and any(
        int(match.group(1)) == int(num_digits[0]) and int(match.group(2)) == year
        for match in notice_references
    ))

    if org_match and notice_match:
        return True, "Pertinência confirmada pelo órgão e pelo número e ano do edital."
    return False, (
        f"Documento rejeitado por pertinência insuficiente "
        f"(org_match={org_match}, notice_match={notice_match})."
    )



async def _discover_official_urls_via_public_search(
    client: httpx.AsyncClient,
    organization: str,
    notice_number: str,
    year: int,
) -> List[str]:
    """
    Prioridade 5 — Descoberta pública gratuita (sem API paga):
    Consulta DuckDuckGo HTML para localizar páginas/PDFs oficiais (.gov.br, .edu.br, bancas)
    quando o edital não traz links diretos suficientes. Todo resultado passa por SSRF + Pertinência.
    """
    query = f"{organization} edital {notice_number} {year} programa conteudo programatico"
    discovered: List[str] = []
    try:
        resp = await client.post(
            "https://html.duckduckgo.com/html/",
            data={"q": query[:180], "kl": "br-pt"},
        )
        if resp.status_code != 200:
            return []
        parser = _SimpleLinkExtractor()
        parser.feed(resp.text[:180000])
        for href, _ in parser.links:
            target = href
            if "uddg=" in href:
                qs = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
                if qs.get("uddg"):
                    target = qs["uddg"][0]
            low = target.lower()
            if not low.startswith(("http://", "https://")):
                continue
            if any(d in low for d in (".gov.br", ".edu.br", ".jus.br", ".leg.br", ".mp.br", "concurso", "cebraspe", "fgv.br", "vunesp", "legalle", "ibfc", "aocp", "fcc.org.br")):
                if target not in discovered:
                    discovered.append(target)
            if len(discovered) >= 4:
                break
    except Exception:
        return []
    return discovered


async def investigate_exam_official_sources(
    db: AsyncSession,
    exam_id: uuid.UUID,
    *,
    user_id: Optional[uuid.UUID] = None,
    position_id: Optional[uuid.UUID] = None,
    notice_id: Optional[uuid.UUID] = None,
    trigger: str = "auto_upload",
    extra_urls: Optional[List[str]] = None,
    system_ingestion: bool = False,
) -> Dict[str, Any]:
    """
    Executa o ciclo completo do Olivio Autonomous Document Research Agent:
    1. Lê o edital já armazenado e detecta dependências explícitas e implícitas.
    2. Registra as dependências em `exam_document_dependencies`.
    3. Investiga autonomamente URLs oficiais referenciadas (com proteção SSRF, limites rígidos e verificação de pertinência).
    4. Incorpora automaticamente documentos oficiais pertinentes encontrados.
    5. Atualiza a SSOT e notifica estudantes afetados.
    """
    from app.services.catalog_pipeline import catalog_pipeline_service

    if user_id is None and not (system_ingestion and trigger == "scheduled_monitor"):
        raise ValueError("Document research requires an authenticated owner or the scheduled system monitor.")

    t0 = time.time()
    await ensure_ssot_schema(db)

    exam_obj = (
        await db.execute(
            select(Exam)
            .where(Exam.id == exam_id)
            .options(
                selectinload(Exam.notices).selectinload(ExamNotice.disciplines),
                selectinload(Exam.notices).selectinload(ExamNotice.positions),
            )
        )
    ).scalar_one_or_none()
    if not exam_obj:
        raise ValueError("Concurso não encontrado.")

    notices = [
        notice for notice in exam_obj.notices
        if (notice_id is None or notice.id == notice_id)
        and (position_id is None or any(position.id == position_id for position in notice.positions))
    ]
    target_notice = max(notices, key=lambda notice: notice.version_sequence, default=None)
    if target_notice is None:
        raise ValueError("Não foi encontrada uma versão do edital para o concurso e cargo informados.")
    notice_id = target_notice.id
    approved_urls = (await db.scalars(
        select(Document.official_source_url).where(
            Document.exam_id == exam_id,
            Document.official_notice_id == notice_id,
            Document.official_verification_status == "verified",
            Document.official_verification_method == "reviewed_source",
        )
    )).all()
    approved_hosts = {urllib.parse.urlparse(url).hostname for url in approved_urls if url}
    disc_count = len(target_notice.disciplines or [])
    notice_num = target_notice.notice_number

    pages: List[Tuple[int, str]] = []
    if target_notice.original_file_path:
        fpath = Path(target_notice.original_file_path)
        if fpath.exists():
            mime = "text/plain" if fpath.suffix.lower() in (".txt", ".md") else "application/pdf"
            pages = DocumentParserService.extract_text_from_file(fpath, mime)

    detected_deps = detect_document_dependencies(
        pages,
        disciplines_count=disc_count,
        exam_title=exam_obj.title,
        organization=exam_obj.organization,
    )

    # Persiste dependências novas sem duplicar
    existing_deps = (
        await db.execute(
            text("""
                SELECT id, expected_doc_type, resolution_status FROM exam_document_dependencies
                WHERE exam_id = :eid AND notice_id = :nid AND position_id IS NOT DISTINCT FROM :pid
            """),
            {"eid": exam_id, "nid": notice_id, "pid": position_id},
        )
    ).mappings().all()
    existing_types = {d["expected_doc_type"]: d for d in existing_deps}

    candidate_urls: List[str] = []
    for u in (extra_urls or []):
        if u and u.strip() and u.strip() not in candidate_urls:
            candidate_urls.append(u.strip())

    for dep in detected_deps:
        for u in dep.get("referenced_urls") or []:
            if u not in candidate_urls:
                candidate_urls.append(u)
        if dep["expected_doc_type"] not in existing_types:
            await db.execute(
                text(
                    """
                    INSERT INTO exam_document_dependencies (
                        id, exam_id, notice_id, position_id, missing_info, expected_doc_type,
                        source_page, evidence_excerpt, referenced_urls_json,
                        criticality, resolution_status, attempts_count
                    ) VALUES (
                        :id, :eid, :nid, :pid, :info, :dtype,
                        :page, :exc, CAST(:urls AS jsonb),
                        :crit, :rstat, 0
                    )
                    """
                ),
                {
                    "id": uuid.uuid4(),
                    "eid": exam_id,
                    "nid": notice_id,
                    "pid": position_id,
                    "info": dep["missing_info"][:155],
                    "dtype": dep["expected_doc_type"],
                    "page": dep.get("source_page"),
                    "exc": dep.get("evidence_excerpt"),
                    "urls": json.dumps(dep.get("referenced_urls") or [], ensure_ascii=False),
                    "crit": dep.get("criticality", "CRITICAL"),
                    "rstat": dep.get("resolution_status", "OPEN"),
                },
            )
    await db.commit()

    # Investigação autônoma das fontes oficiais dentro de limites seguros
    urls_inspected: List[Dict[str, Any]] = []
    docs_discovered: List[Dict[str, Any]] = []
    pdf_downloads = 0
    dependencies_resolved = 0
    verified_complete_position_ids: set[uuid.UUID] = set()

    async with httpx.AsyncClient(
        timeout=HTTP_TIMEOUT_SECONDS,
        follow_redirects=False,
        trust_env=False,
        headers={"User-Agent": "OlivioAI-OfficialDocVerifier/1.0 (+https://olivio.com.br)"},
    ) as client:
        if len(candidate_urls) < 3:
            extra_pub = await _discover_official_urls_via_public_search(
                client, exam_obj.organization, notice_num, exam_obj.year
            )
            for pu in extra_pub:
                if pu not in candidate_urls:
                    candidate_urls.append(pu)
        queue = list(candidate_urls[:MAX_URLS_PER_INVESTIGATION])
        visited = set()

    # Enriquecimento estruturado via adaptadores de portal oficial (SIGRH, FGV, Cebraspe, etc.)
    # Acionado automaticamente sempre que faltar cargo/vaga, programa ou houver pendência aberta.
    portal_enrichment_summary = None
    needs_portal_enrichment = (
        len(target_notice.positions or []) == 0
        or disc_count == 0
        or bool(detected_deps)
    )
    if needs_portal_enrichment and candidate_urls:
        try:
            from app.services.official_portal_enrichment import enrich_exam_from_official_portal
            portal_res = await enrich_exam_from_official_portal(
                db,
                exam_obj=exam_obj,
                notice_obj=target_notice,
                candidate_urls=candidate_urls,
                persist=True,
            )
            if portal_res is not None:
                portal_enrichment_summary = portal_res.to_summary_dict()
                urls_inspected.append({
                    "url": portal_res.source_url,
                    "status": "portal_enriched" if portal_res.records or portal_res.attachments else "portal_inconclusive",
                    "portal_name": portal_res.portal_name,
                    "records_found": len(portal_res.records),
                    "attachments_found": len(portal_res.attachments),
                    "reconciled": portal_res.reconciliation.get("reconciled", False),
                })
                if portal_res.records:
                    dependencies_resolved += 1
        except Exception as enrich_exc:
            logger.warning("Official portal enrichment failed for exam %s: %s", exam_id, enrich_exc)

    async with httpx.AsyncClient(
        timeout=HTTP_TIMEOUT_SECONDS,
        follow_redirects=False,
        trust_env=False,
        headers={"User-Agent": "MOY-OfficialDocVerifier/1.0 (+https://moy.ia.br)"},
    ) as client:

        while queue and len(urls_inspected) < MAX_URLS_PER_INVESTIGATION:
            url = queue.pop(0)
            if url in visited:
                continue
            visited.add(url)

            safe, safe_reason = is_safe_public_url(url)
            if not safe:
                urls_inspected.append({"url": url, "status": "blocked_ssrf", "detail": safe_reason})
                continue

            try:
                fetched = await _fetch_bounded_response(client, url)
                if fetched["status"] != "ok":
                    urls_inspected.append({"url": fetched.get("url", url), **fetched})
                    continue
                url = fetched["url"]
                ctype = fetched["content_type"]
                raw_bytes = fetched["content"]
                # Caso 1: PDF oficial direto
                if ("application/pdf" in ctype or url.lower().endswith(".pdf")) and pdf_downloads < MAX_PDF_DOWNLOADS_PER_RUN:
                    if len(raw_bytes) > MAX_DOWNLOAD_BYTES or not raw_bytes[:8].startswith(b"%PDF"):
                        urls_inspected.append({"url": url, "status": "invalid_pdf", "bytes": len(raw_bytes)})
                        continue
                    pdf_downloads += 1
                    tmp_path = Path("/tmp") / f"olivio_research_{uuid.uuid4().hex[:12]}.pdf"
                    try:
                        tmp_path.write_bytes(raw_bytes)
                        cand_pages = DocumentParserService.extract_text_from_file(tmp_path, "application/pdf")
                    finally:
                        tmp_path.unlink(missing_ok=True)
                    cand_text = "\n".join(t for _, t in cand_pages[:15])
                    pert_ok, pert_note = verify_document_pertinence(
                        cand_text,
                        organization=exam_obj.organization,
                        notice_number=notice_num,
                        year=exam_obj.year,
                        exam_title=exam_obj.title,
                    )
                    urls_inspected.append({"url": url, "status": "pdf_checked", "pertinent": pert_ok, "detail": pert_note})
                    final_url = url
                    final_source = urllib.parse.urlparse(final_url)
                    if (
                        pert_ok and (user_id is not None or system_ingestion)
                        and final_source.scheme == "https"
                        and (final_source.hostname in approved_hosts or _is_trusted_official_host(final_source.hostname))
                    ):
                        fname = Path(urllib.parse.urlparse(url).path).name or "documento_oficial_complementar.pdf"
                        ing = await catalog_pipeline_service.ingest_exam_document(
                            db,
                            user_id=user_id,
                            exam_id=exam_id,
                            filename=fname,
                            file_bytes=raw_bytes,
                            content_type="application/pdf",
                            doc_category="EDITAL_COMPLEMENTAR",
                            doc_subtype="PROGRAMA_PROVA",
                            title=f"Documento Oficial ({fname})",
                            position_id=position_id,
                            notice_id=notice_id,
                            extract_syllabus=True,
                            is_shared_catalog=True,
                            verified_source_url=final_url,
                            system_ingestion=system_ingestion,
                        )
                        docs_discovered.append({"url": url, **ing})
                        for raw_position_id in ing.get("complete_syllabus_positions") or []:
                            try:
                                candidate_position_id = uuid.UUID(raw_position_id)
                                candidate_snapshot = await validate_and_consolidate_ssot(
                                    db, exam_id, position_id=candidate_position_id,
                                    notice_id=notice_id, trigger=f"research_evidence:{trigger}",
                                )
                                summary = candidate_snapshot.get("readiness_matrix", {}).get("summary", {})
                                scoped_disciplines = candidate_snapshot.get("official_facts", {}).get(
                                    "validated_disciplines", []
                                )
                                if (
                                    summary.get("has_validated_syllabus") is True
                                    and summary.get("has_open_conflicts") is False
                                    and scoped_disciplines
                                    and all(item.get("topics") for item in scoped_disciplines)
                                ):
                                    verified_complete_position_ids.add(candidate_position_id)
                            except (ValueError, TypeError):
                                logger.warning("Ignoring invalid position scope in verified document metadata")

                # Caso 2: Página HTML oficial -> extrai links candidatos relevantes
                elif "text/html" in ctype:
                    html_txt = raw_bytes[:250000].decode("utf-8", errors="replace")
                    if any(k in html_txt.lower() for k in ("captcha", "g-recaptcha", "hcaptcha")):
                        urls_inspected.append({"url": url, "status": "captcha_protected"})
                        continue
                    parser = _SimpleLinkExtractor()
                    parser.feed(html_txt)
                    matched_links = 0
                    for href, label in parser.links:
                        abs_url = urllib.parse.urljoin(url, href)
                        low_combo = f"{abs_url} {label}".lower()
                        is_candidate = (
                            abs_url.lower().endswith(".pdf")
                            or any(k in low_combo for k in ("programa", "conteudo", "conteúdo", "anexo", "retific", "pontos", "edital"))
                        )
                        if is_candidate and abs_url not in visited and len(queue) < MAX_URLS_PER_INVESTIGATION:
                            queue.append(abs_url)
                            matched_links += 1
                    urls_inspected.append({"url": url, "status": "html_scanned", "candidate_links_found": matched_links})
                else:
                    urls_inspected.append({"url": url, "status": "ignored_content_type", "content_type": ctype[:60]})
            except Exception as req_exc:
                urls_inspected.append({"url": url, "status": "fetch_error", "detail": str(req_exc)[:160]})

    # Atualiza status das dependências conforme resultado real da investigação
    if verified_complete_position_ids:
        all_position_ids = set((await db.scalars(
            select(ExamPosition.id).where(ExamPosition.notice_id == notice_id)
        )).all())
        dependency_rows = (await db.execute(text("""
            SELECT id, position_id FROM exam_document_dependencies
            WHERE exam_id = :eid AND notice_id = :nid
              AND expected_doc_type = 'PROGRAMA_PROVA'
              AND resolution_status IN ('OPEN', 'NOT_FOUND', 'AWAITING_PUBLICATION', 'ACCESS_BLOCKED')
        """), {"eid": exam_id, "nid": notice_id})).all()
        resolved_ids = []
        for dependency_id, dependency_position_id in dependency_rows:
            scope_is_complete = (
                dependency_position_id in verified_complete_position_ids
                if dependency_position_id is not None
                else bool(all_position_ids) and all_position_ids.issubset(verified_complete_position_ids)
            )
            if scope_is_complete:
                resolved_ids.append(dependency_id)
        if resolved_ids:
            await db.execute(
                text("""
                    UPDATE exam_document_dependencies
                    SET resolution_status = 'RESOLVED_AUTO',
                        attempts_count = attempts_count + 1,
                        sources_consulted_json = CAST(:srcs AS jsonb),
                        reason_detail = 'Programa oficial completo validado por cargo e versão documental.',
                        updated_at = NOW()
                    WHERE id = ANY(:ids)
                """),
                {"ids": resolved_ids, "srcs": json.dumps(urls_inspected, ensure_ascii=False)},
            )
            dependencies_resolved = len(resolved_ids)
    if dependencies_resolved > 0:
        await notify_exam_update(
            db,
            exam_id,
            title="Novo documento oficial encontrado!",
            message=(
                f"Localizamos e incorporamos automaticamente documentação complementar oficial para '{exam_obj.title}'. "
                "Confira a documentação no seu concurso."
            ),
        )
    else:
        any_blocked = any(u.get("status") in ("access_blocked", "captcha_protected") for u in urls_inspected)
        final_reason = (
            "Portal oficial exige autenticação/proteção ou bloqueou acesso automatizado; envie o documento complementar manualmente."
            if any_blocked
            else (
                "Documento localizado, mas a evidência do programa completo não cobriu todos os cargos da pendência."
                if verified_complete_position_ids
                else "Fontes oficiais referenciadas foram consultadas, mas o programa de provas ainda não foi localizado automaticamente."
            )
        )
        await db.execute(
            text(
                """
                UPDATE exam_document_dependencies
                SET attempts_count = attempts_count + 1,
                    sources_consulted_json = CAST(:srcs AS jsonb),
                    resolution_status = CASE
                        WHEN resolution_status = 'AWAITING_PUBLICATION' THEN 'AWAITING_PUBLICATION'
                        WHEN :blocked THEN 'ACCESS_BLOCKED'
                        ELSE 'NOT_FOUND'
                    END,
                    reason_detail = :reason,
                    updated_at = NOW()
                WHERE exam_id = :eid AND notice_id = :nid AND position_id IS NOT DISTINCT FROM :pid
                  AND resolution_status NOT IN ('RESOLVED_AUTO', 'RESOLVED_USER')
                """
            ),
            {
                "eid": exam_id,
                "nid": notice_id,
                "pid": position_id,
                "srcs": json.dumps(urls_inspected, ensure_ascii=False),
                "blocked": any_blocked,
                "reason": final_reason,
            },
        )

    duration_ms = int((time.time() - t0) * 1000)
    await db.execute(
        text(
            """
            INSERT INTO exam_research_runs (
                id, exam_id, notice_id, position_id, trigger_source, status,
                urls_inspected_json, documents_discovered_json,
                dependencies_resolved, duration_ms
            ) VALUES (
                :id, :eid, :nid, :pid, :trig, 'COMPLETED',
                CAST(:urls AS jsonb), CAST(:docs AS jsonb),
                :res_cnt, :dur
            )
            """
        ),
        {
            "id": uuid.uuid4(),
            "eid": exam_id,
            "nid": notice_id,
            "pid": position_id,
            "trig": trigger,
            "urls": json.dumps(urls_inspected, ensure_ascii=False),
            "docs": json.dumps(docs_discovered, ensure_ascii=False),
            "res_cnt": dependencies_resolved,
            "dur": duration_ms,
        },
    )
    await db.commit()

    ssot = await validate_and_consolidate_ssot(
        db, exam_id, position_id=position_id, notice_id=notice_id, trigger=f"research:{trigger}",
    )
    return {
        "exam_id": str(exam_id),
        "trigger": trigger,
        "duration_ms": duration_ms,
        "urls_inspected": urls_inspected,
        "documents_discovered": docs_discovered,
        "dependencies_resolved": dependencies_resolved,
        "portal_enrichment": portal_enrichment_summary,
        "ssot": ssot,
    }


async def run_ssot_monitoring_cycle() -> int:
    """Run one bounded monitoring pass as the non-human system ingestion actor."""
    from app.core.database import AsyncSessionLocal
    from app.models.catalog import UserExam
    from app.services.catalog_pipeline import catalog_pipeline_service

    processed = 0
    async with AsyncSessionLocal() as db:
        await ensure_ssot_schema(db)
        pending_exams = (await db.execute(text("""
            SELECT DISTINCT exam_id, notice_id, position_id FROM exam_document_dependencies
            WHERE notice_id IS NOT NULL
              AND resolution_status IN ('OPEN', 'AWAITING_PUBLICATION', 'NOT_FOUND', 'ACCESS_BLOCKED')
            ORDER BY exam_id, notice_id, position_id
            LIMIT 5
        """))).all()
        for exam_id, notice_id, position_id in pending_exams:
            try:
                result = await investigate_exam_official_sources(
                    db, exam_id, notice_id=notice_id, position_id=position_id,
                    trigger="scheduled_monitor", system_ingestion=True,
                )
                enrollments = (await db.execute(
                    select(UserExam.user_id, UserExam.position_id).where(UserExam.exam_id == exam_id)
                )).all()
                for enrolled_user_id, enrolled_position_id in enrollments:
                    if enrolled_position_id is not None:
                        # A fresh identity map sees the latest official evidence
                        # after every scheduled investigation (idempotent retrieval).
                        async with AsyncSessionLocal() as plan_db:
                            await catalog_pipeline_service._ensure_user_study_plan_from_exam(
                                plan_db, enrolled_user_id, exam_id,
                            )
                            await plan_db.commit()
                processed += 1
            except Exception as exc:
                logger.warning("[SSOT Monitor] Falha ao monitorar exam %s: %s", exam_id, exc)
    return processed


async def continuous_ssot_monitoring_loop() -> None:
    """
    Loop contínuo de monitoramento documental (Fase XV):
    A cada 6 horas, verifica até 5 concursos com dependências abertas ou aguardando publicação,
    respeitando limites de requisições, SSRF e custo.
    """
    import asyncio
    await asyncio.sleep(120)
    while True:
        try:
            await run_ssot_monitoring_cycle()
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning(f"[SSOT Monitor] Erro no ciclo de monitoramento: {exc}")
        await asyncio.sleep(6 * 3600)
