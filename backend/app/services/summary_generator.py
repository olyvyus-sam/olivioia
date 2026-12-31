import re
import uuid
from typing import Any, Dict, List, Optional
from sqlalchemy import case, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.services.content_access import private_document
from app.models.document import Document, DocumentChunk
from app.models.summary import SummaryTypeEnum
from app.services.ollama_client import ollama_service
from app.services.qdrant_client import qdrant_service


PROVIDER_UNAVAILABLE_MARKERS = (
    "os motores de ia estão temporariamente ocupados",
    "os motores de ia estao temporariamente ocupados",
    "nenhum provedor de ia respondeu",
    "[tutor concurso ia]",
)


class SummaryGenerationUnavailableError(RuntimeError):
    """Raised when the AI provider times out, is unavailable, or returns no useful content."""

    def __init__(
        self,
        message: str = "Não foi possível gerar o resumo porque o motor de IA está temporariamente indisponível. Tente novamente em instantes.",
        code: str = "AI_PROVIDER_UNAVAILABLE",
        retryable: bool = True,
    ):
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable


def is_invalid_summary_output(text: str | None) -> bool:
    clean = (text or "").strip()
    if len(clean) < 80:
        return True
    low = clean.lower()
    return any(marker in low for marker in PROVIDER_UNAVAILABLE_MARKERS)



def _classify_doc_provenance(
    *,
    doc_id: Any,
    title: str,
    doc_exam_id: Any,
    official_notice_id: Any,
    official_verification_status: Optional[str],
) -> Dict[str, Any]:
    if doc_exam_id is not None and official_notice_id is not None and official_verification_status == "verified":
        return {
            "origin": "official_public",
            "verified": True,
            "is_private": False,
            "document_id": str(doc_id) if doc_id is not None else "",
            "title": title,
        }
    if doc_exam_id is None and official_notice_id is None:
        return {
            "origin": "private",
            "verified": False,
            "is_private": True,
            "document_id": str(doc_id) if doc_id is not None else "",
            "title": title,
        }
    return {
        "origin": "unknown",
        "verified": False,
        "is_private": False,
        "document_id": str(doc_id) if doc_id is not None else "",
        "title": title,
    }


def _classify_qdrant_hit_provenance(
    payload: Dict[str, Any],
    *,
    official_topic: Optional[Dict[str, Any]],
    exam_id: Optional[uuid.UUID],
) -> Dict[str, Any]:
    title = str(payload.get("document_title") or "Material de Apoio")
    doc_id = payload.get("document_id")
    is_private_flag = payload.get("is_private") is True
    source_origin = str(payload.get("source_origin") or "").strip().lower()
    has_notice = bool(payload.get("official_notice_id"))
    is_verified_payload = payload.get("official_verification_status") == "verified"

    matches_official_topic_doc = (
        exam_id is not None
        and official_topic is not None
        and official_topic.get("validation_status") == "VALIDATED"
        and doc_id is not None
        and str(doc_id) == str(official_topic.get("evidence_document_id") or "")
    )

    if is_private_flag or source_origin == "private":
        return {"origin": "private", "verified": False, "is_private": True, "document_id": str(doc_id or ""), "title": title}
    if exam_id is not None and ((has_notice and is_verified_payload and doc_id) or matches_official_topic_doc):
        return {"origin": "official_public", "verified": True, "is_private": False, "document_id": str(doc_id), "title": title}
    if payload.get("user_id") and not has_notice:
        return {"origin": "private", "verified": False, "is_private": True, "document_id": str(doc_id or ""), "title": title}
    return {"origin": "unknown", "verified": False, "is_private": False, "document_id": str(doc_id or ""), "title": title}


class SummaryGeneratorService:
    @staticmethod
    def get_summary_prompt_instructions(summary_type: SummaryTypeEnum, topic_title: str) -> str:
        instructions = {
            SummaryTypeEnum.COMPLETO: f"""Crie um RESUMO COMPLETO e APROFUNDADO sobre "{topic_title}".
Estrutura obrigatória:
1. Conceito e Fundamentos Centrais
2. Autores / Dispositivos / Previsão Normativa
3. Elementos Essenciais e Características
4. Classificações e Correntes Teóricas
5. Pontos Críticos e Exceções de Prova""",

            SummaryTypeEnum.OBJETIVO: f"""Crie um RESUMO OBJETIVO e DIRETO sobre "{topic_title}".
Estrutura:
- Definição essencial e contexto
- Conceitos-chave e regra geral
- Pontos mais cobrados em provas de concurso""",

            SummaryTypeEnum.TOPICOS: f"""Crie um RESUMO EM TÓPICOS (BULLET-POINTS) sobre "{topic_title}".
Destaque em **negrito** os autores, conceitos-chave, termos técnicos e distinções que bancas examinadoras costumam cobrar.""",

            SummaryTypeEnum.QUADRO_COMPARATIVO: f"""Crie um QUADRO COMPARATIVO em formato de TABELA MARKDOWN sobre "{topic_title}".
A tabela deve conter as colunas: | Autor / Instituto / Conceito | Ideia Central / Regra | Características Principais | Distinção Crucial para Prova |""",

            SummaryTypeEnum.GLOSSARIO: f"""Crie um GLOSSÁRIO TÉCNICO sobre "{topic_title}".
Formato: **Termo/Conceito** -> Definição direta e objetiva baseada na apostila.""",

            SummaryTypeEnum.MAPA_CONCEITUAL: f"""Crie um MAPA CONCEITUAL HIERÁRQUICO sobre "{topic_title}".
Apresente em árvore estruturada mostrando os ramos principais, conceitos derivados e autores associados.""",

            SummaryTypeEnum.REVISAO_ULTIMA_HORA: f"""Crie uma REVISÃO DE VÉSPERA / ÚLTIMA HORA sobre "{topic_title}".
Foco exclusivo em:
- Mnemônicos de memorização rápida
- Prazos e datas que costumam ser cobrados
- Palavras-chave indispensáveis associadas a cada autor/conceito
- Distinções rápidas (o que não confundir na hora da prova)
- Pegadinhas clássicas de banca""",
        }

        return instructions.get(summary_type, instructions[SummaryTypeEnum.TOPICOS])

    @staticmethod
    def _clean_chunk_text(raw_text: str) -> str:
        """Remove cabeçalhos repetitivos de página da apostila para deixar o resumo limpo."""
        lines = raw_text.splitlines()
        cleaned: List[str] = []
        skip_patterns = [
            r"^pcimarkpci\b",
            r"^PROFESSOR DE SOCIOLOGIA\s*/\s*FUNDAÇÃO LIBERATO",
            r"^APOSTILA TEÓRICA$",
            r"^\d{1,3}$",
            r"^\d{1,2}\s*/\s*[A-ZÀ-Ú\s]+$",
            r"^Selecione um capítulo para abrir",
            r"^Sumário$",
        ]
        for line in lines:
            s = line.strip()
            if not s:
                continue
            if any(re.match(pat, s, re.IGNORECASE) for pat in skip_patterns):
                continue
            cleaned.append(s)
        return "\n".join(cleaned)

    @classmethod
    def _build_extractive_summary(
        cls,
        topic_title: str,
        summary_type: SummaryTypeEnum,
        chunks_data: List[Dict[str, Any]],
    ) -> str:
        if not chunks_data:
            return (
                f"# Resumo Estruturado: {topic_title}\n\n"
                f"Nenhum trecho específico sobre **{topic_title}** foi localizado nos documentos enviados. "
                f"Verifique na Biblioteca se a apostila correspondente está cadastrada."
            )

        sections: List[Dict[str, Any]] = []
        seen_snippets = set()

        for item in chunks_data:
            cleaned = cls._clean_chunk_text(item.get("text", ""))
            if not cleaned or len(cleaned) < 40:
                continue
            sig = cleaned[:120]
            if sig in seen_snippets:
                continue
            seen_snippets.add(sig)
            sections.append(
                {
                    "title": item.get("title", "Apostila"),
                    "page": item.get("page", 1),
                    "text": cleaned,
                }
            )

        if summary_type == SummaryTypeEnum.QUADRO_COMPARATIVO:
            rows = []
            for sec in sections[:5]:
                lines = [l.strip() for l in sec["text"].split("\n") if len(l.strip()) > 3]
                heading = lines[0] if lines else topic_title
                body = " ".join(lines[1:])

                pairs = re.findall(r"([A-ZÀ-Ú][^\.\n]{2,40})\.\s+([^\n]+)", body)
                if pairs:
                    for concept, desc in pairs[:4]:
                        rows.append(
                            f"| **{concept.strip()}** | {desc.strip()} | {sec['title']} (pág. {sec['page']}) |"
                        )
                else:
                    snippet = body[:180] + ("..." if len(body) > 180 else "")
                    rows.append(
                        f"| **{heading[:45]}** | {snippet} | {sec['title']} (pág. {sec['page']}) |"
                    )

            table_body = "\n".join(rows[:10])
            return (
                f"# Quadro Comparativo: {topic_title}\n\n"
                f"| Conceito / Autor / Tópico | Síntese Teórica e Caracterização | Fonte no Acervo |\n"
                f"| :--- | :--- | :--- |\n"
                f"{table_body}\n"
            )

        md_parts = [f"# Resumo Estruturado: {topic_title}\n"]

        for idx, sec in enumerate(sections[:4], start=1):
            lines = [l.strip() for l in sec["text"].split("\n") if l.strip()]
            if not lines:
                continue

            # Junta linhas curtas de título quebradas no PDF (ex: "Surgimento e natureza da" + "Sociologia")
            header_idx = 0
            section_header = lines[0]
            if len(lines) > 1 and len(lines[0]) < 35 and lines[0][-1].islower():
                section_header = f"{lines[0]} {lines[1]}"
                header_idx = 1

            if len(section_header) > 85:
                section_header = f"Tópico {idx} — {sec['title']}"
                body_lines = lines
            else:
                body_lines = lines[header_idx + 1 :]

            md_parts.append(f"## {idx}. {section_header} *(pág. {sec['page']})*\n")

            full_paragraph = " ".join(body_lines)
            sentences = re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Ú])", full_paragraph)
            bullet_buffer: List[str] = []

            for sent in sentences:
                s = sent.strip()
                if not s:
                    continue
                if len(s) <= 45 and s.endswith("."):
                    term = s[:-1].strip()
                    bullet_buffer.append(f"__TERM__:{term}")
                elif bullet_buffer and bullet_buffer[-1].startswith("__TERM__:"):
                    term = bullet_buffer.pop().replace("__TERM__:", "")
                    md_parts.append(f"- **{term}:** {s}")
                else:
                    m = re.match(r"^([A-ZÀ-Ú][^.:]{2,38})[.:]\s+(.*)$", s)
                    if m:
                        md_parts.append(f"- **{m.group(1).strip()}:** {m.group(2).strip()}")
                    else:
                        md_parts.append(f"- {s}")

            md_parts.append("")

        sources_footer = ", ".join(
            sorted({f"{s['title']} (pág. {s['page']})" for s in sections[:4]})
        )
        md_parts.append(f"---\n*Fontes extraídas diretamente do seu acervo: {sources_footer}.*")
        return "\n".join(md_parts)

    async def generate_summary(
        self,
        db: AsyncSession,
        user_id: uuid.UUID,
        topic_title: str,
        summary_type: SummaryTypeEnum,
        exam_id: Optional[uuid.UUID] = None,
        discipline_id: Optional[uuid.UUID] = None,
        official_topic: Optional[Dict[str, Any]] = None,
        ai_provider: Optional[str] = None,
    ) -> Dict[str, Any]:
        # 1. Busca Vetorial no Qdrant (prioriza apostilas teóricas em vez do Edital administrativo)
        vector_hits = []
        if official_topic is None:
            query_vector = await ollama_service.get_embedding(topic_title)
            vector_hits = await qdrant_service.search_similar_chunks(
                query_vector=query_vector,
                limit=8,
                filter_user_id=str(user_id),
                filter_exam_id=str(exam_id) if exam_id else None,
                filter_discipline_id=str(discipline_id) if discipline_id else None,
            )

        # 2. Busca Lexical no PostgreSQL priorizando documentos que NÃO sejam edital administrativo
        t_low = topic_title.lower()
        exact_terms = []
        if "maria da penha" in t_low or "11.340" in t_low:
            exact_terms.extend(["11.340", "maria da penha", "violência doméstica"])
        elif "14.498" in t_low or "liberato" in t_low:
            exact_terms.extend(["14.498", "liberato salzano"])
        elif "ldb" in t_low or "9.394" in t_low:
            exact_terms.extend(["9.394", "diretrizes e bases"])
        elif "eca" in t_low or "8.069" in t_low:
            exact_terms.extend(["8.069", "criança e do adolescente"])
        elif "13.146" in t_low or "pcd" in t_low or "deficiência" in t_low:
            exact_terms.extend(["13.146", "pessoa com deficiência"])

        stop_words = {"federal", "2006", "geral", "sobre", "como", "para", "nível", "superior"}
        keywords = [k for k in re.findall(r"\w+", t_low) if len(k) > 3 and k not in stop_words]
        expanded_terms = list(keywords)
        if any(w in t_low for w in ["sociólogo", "sociologo", "sociologia", "clássico", "classico", "fundador", "pioneiro", "autor"]):
            expanded_terms.extend(["saint-simon", "auguste comte", "émile durkheim", "karl marx", "max weber"])

        lexical_chunks: List[Dict[str, Any]] = []
        seen_pages = set()

        # Se há termos exatos específicos, busca com eles primeiro
        if official_topic is not None:
            is_verified_official = (
                exam_id is not None
                and official_topic.get("validation_status") == "VALIDATED"
                and bool(official_topic.get("evidence_document_id"))
            )
            lexical_chunks.append({
                "title": official_topic["evidence_document_title"],
                "page": official_topic["evidence_page"],
                "text": official_topic["evidence_excerpt"],
                "provenance": {
                    "origin": "official_public" if is_verified_official else "unknown",
                    "verified": bool(is_verified_official),
                    "is_private": False,
                    "document_id": str(official_topic.get("evidence_document_id") or ""),
                    "title": str(official_topic.get("evidence_document_title") or ""),
                },
            })
        elif exact_terms:
            exact_conds = [DocumentChunk.text_content.ilike(f"%{t}%") for t in exact_terms]
            stmt_exact = (
                select(
                    DocumentChunk,
                    Document.title,
                    Document.id,
                    Document.exam_id,
                    Document.official_notice_id,
                    Document.official_verification_status,
                )
                .join(Document, DocumentChunk.document_id == Document.id)
                .where(private_document(user_id), Document.exam_id == exam_id, Document.official_notice_id.is_(None))
                .where(or_(*exact_conds))
                .where(~Document.title.ilike("%Edital Completo%"))
            )
            if "legisla" in t_low or any(w in t_low for w in ["lei", "decreto", "art.", "penha", "11.340", "14.498", "9.394"]):
                stmt_exact = stmt_exact.where(Document.title.ilike("%Legisla%"))

            stmt_exact = stmt_exact.order_by(DocumentChunk.page_number.asc()).limit(8)
            res_exact = await db.execute(stmt_exact)
            for row in res_exact.all():
                chunk_obj, doc_title = row[0], row[1]
                doc_id = row[2] if len(row) > 2 else None
                doc_exam_id = row[3] if len(row) > 3 else None
                doc_notice_id = row[4] if len(row) > 4 else None
                doc_verif = row[5] if len(row) > 5 else None
                if "Sumário" in chunk_obj.text_content and chunk_obj.page_number <= 3:
                    continue
                key = (doc_title, chunk_obj.page_number)
                if key not in seen_pages:
                    seen_pages.add(key)
                    lexical_chunks.append(
                        {
                            "title": doc_title,
                            "page": chunk_obj.page_number,
                            "text": chunk_obj.text_content,
                            "provenance": _classify_doc_provenance(
                                doc_id=doc_id,
                                title=doc_title,
                                doc_exam_id=doc_exam_id,
                                official_notice_id=doc_notice_id,
                                official_verification_status=doc_verif,
                            ),
                        }
                    )

        if official_topic is None and len(lexical_chunks) < 6 and expanded_terms:
            conditions = [DocumentChunk.text_content.ilike(f"%{kw}%") for kw in expanded_terms[:8]]
            is_edital_Query = "edital" in topic_title.lower()
            stmt = (
                select(
                    DocumentChunk,
                    Document.title,
                    Document.id,
                    Document.exam_id,
                    Document.official_notice_id,
                    Document.official_verification_status,
                )
                .join(Document, DocumentChunk.document_id == Document.id)
                .where(private_document(user_id), Document.exam_id == exam_id, Document.official_notice_id.is_(None))
                .where(or_(*conditions))
            )
            if not is_edital_Query:
                stmt = stmt.where(~Document.title.ilike("%Edital Completo%"))
            if "legisla" in t_low or any(w in t_low for w in ["lei", "decreto", "art.", "penha", "11.340"]):
                stmt = stmt.where(Document.title.ilike("%Legisla%"))

            stmt = stmt.order_by(DocumentChunk.page_number.asc()).limit(8)
            res = await db.execute(stmt)
            for row in res.all():
                chunk_obj, doc_title = row[0], row[1]
                doc_id = row[2] if len(row) > 2 else None
                doc_exam_id = row[3] if len(row) > 3 else None
                doc_notice_id = row[4] if len(row) > 4 else None
                doc_verif = row[5] if len(row) > 5 else None
                if "Sumário" in chunk_obj.text_content and chunk_obj.page_number <= 3:
                    continue
                key = (doc_title, chunk_obj.page_number)
                if key not in seen_pages:
                    seen_pages.add(key)
                    lexical_chunks.append(
                        {
                            "title": doc_title,
                            "page": chunk_obj.page_number,
                            "text": chunk_obj.text_content,
                            "provenance": _classify_doc_provenance(
                                doc_id=doc_id,
                                title=doc_title,
                                doc_exam_id=doc_exam_id,
                                official_notice_id=doc_notice_id,
                                official_verification_status=doc_verif,
                            ),
                        }
                    )

        combined_chunks: List[Dict[str, Any]] = []
        seen_pages = set()

        # Primeiro adiciona hits vetoriais de apostilas teóricas (excluindo sumário e edital)
        for hit in vector_hits:
            p = hit.get("payload", {})
            title = p.get("document_title", "Material de Apoio")
            page = p.get("page_number", 1)
            text = p.get("text_content", "")
            if ("Sumário" in text and page <= 3) or ("Edital Completo" in title and "edital" not in topic_title.lower()):
                continue
            key = (title, page)
            if key not in seen_pages and text:
                seen_pages.add(key)
                combined_chunks.append({
                    "title": title,
                    "page": page,
                    "text": text,
                    "provenance": _classify_qdrant_hit_provenance(p, official_topic=official_topic, exam_id=exam_id),
                })

        # Complementa com os hits lexicais exatos
        for lx in lexical_chunks:
            key = (lx["title"], lx["page"])
            if key not in seen_pages:
                seen_pages.add(key)
                combined_chunks.append(lx)

        # Ordena pelas páginas mais relevantes onde os termos aparecem com maior densidade
        def chunk_relevance(ch: Dict[str, Any]) -> int:
            txt_lower = ch["text"].lower()
            return sum(1 for term in expanded_terms if term in txt_lower)

        combined_chunks.sort(key=chunk_relevance, reverse=True)

        # ------------------------------------------------------------------
        # MOY-RIP-001: se o acervo imediato (edital + materiais internos) for
        # insuficiente, recupera evidências autorizadas ANTES de gerar.
        # A ausência de material didático no edital nunca bloqueia o resumo.
        # ------------------------------------------------------------------
        if len(combined_chunks) < 2:
            try:
                from app.services.pedagogical_retrieval import pedagogical_retrieval

                rip = await pedagogical_retrieval.collect_study_evidence(
                    db,
                    user_id=user_id,
                    topic_title=topic_title,
                    discipline_name=None,
                    exam_id=exam_id,
                    discipline_id=discipline_id,
                    official_topic=official_topic,
                )
                existing_keys = {(c.get("title"), c.get("page")) for c in combined_chunks}
                for ev in rip.evidence:
                    key = (ev.title, ev.page)
                    if key in existing_keys:
                        continue
                    existing_keys.add(key)
                    combined_chunks.append(
                        {
                            "title": ev.title,
                            "page": ev.page or 0,
                            "text": ev.text,
                            "provenance": {
                                "origin": ev.source.source_type,
                                "verified": ev.source.validation_status == "validated",
                                "is_private": ev.source.source_type == "internal_document",
                                "document_id": ev.source.source_id or "",
                                "title": ev.title,
                            },
                        }
                    )
            except Exception:
                # Recuperação complementar nunca derruba a geração já disponível.
                pass

        context_blocks = []
        sources_cited = []
        source_provenances: List[Dict[str, Any]] = []
        for ch in combined_chunks[:4]:
            cleaned_text = self._clean_chunk_text(ch["text"])
            if official_topic is not None:
                from app.services.document_security import wrap_untrusted_document_block

                cleaned_text = wrap_untrusted_document_block(cleaned_text)
            context_blocks.append(
                f'<fonte titulo="{ch["title"]}" pagina="{ch["page"]}">\n{cleaned_text[:1800]}\n</fonte>'
            )
            sources_cited.append({"title": ch["title"], "page": ch["page"]})
            source_provenances.append(
                ch.get("provenance") or {"origin": "unknown", "verified": False, "is_private": False, "document_id": "", "title": ch["title"]}
            )

        assembled_context = "\n\n".join(context_blocks)
        instructions = self.get_summary_prompt_instructions(summary_type, topic_title)

        system_prompt = (
            "Você é o Especialista em Resumos Pedagógicos para Concursos Públicos. "
            "Sintetize o conteúdo técnico em Markdown bem formatado (com quebras de linha entre cada seção e tópico), "
            "didático e 100% fiel às fontes fornecidas entre as tags <fonte>."
        )

        if not combined_chunks:
            assembled_context = (
                "(Nenhuma fonte documental recuperada. Produza explicação pedagógica geral e introdutória, "
                "sinalizando explicitamente no início que se trata de conteúdo pedagógico interpretativo gerado por IA, "
                "sem inventar dispositivos, números, datas ou referências.)"
            )
        user_prompt = f"FONTES DOCUMENTAIS:\n{assembled_context}\n\nSOLICITAÇÃO:\n{instructions}"

        import os as _os
        gen_timeout = float(_os.getenv("SUMMARY_GENERATION_TIMEOUT_SECONDS", "110.0"))
        gen_predict = int(_os.getenv("SUMMARY_GENERATION_NUM_PREDICT", "900"))
        from app.services.nvidia_lightning_client import (
            NvidiaLightningDisabledError,
            NvidiaLightningError,
            NvidiaLightningGroundingError,
            NvidiaLightningInsufficientEvidenceError,
            detect_pii_in_text,
            evaluate_lightning_evidence_sufficiency,
            evaluate_lightning_privacy_gate,
            validate_lightning_summary_grounding,
        )

        outbound_has_pii = bool(
            detect_pii_in_text(topic_title, allow_public_institutional_email=False)
            or detect_pii_in_text(f"{system_prompt}\n{user_prompt}", allow_public_institutional_email=True)
        )

        effective_system_prompt = system_prompt
        if (ai_provider or "").strip().lower() == "nvidia_lightning":
            effective_system_prompt = (
                system_prompt
                + " Use EXCLUSIVAMENTE informações, autores e conceitos presentes nos trechos fornecidos. "
                "É proibido acrescentar autores, obras ou conceitos externos ausentes da base documental."
            )
            # 1) Barreira de privacidade/proveniencia primeiro (HTTP 403)
            evaluate_lightning_privacy_gate(
                task_type="summary",
                messages=[
                    {"role": "system", "content": effective_system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                source_provenances=source_provenances,
                contains_pii=outbound_has_pii,
            )
            # 2) Barreira de suficiencia de evidencia antes da chamada ao provedor (HTTP 422)
            evaluate_lightning_evidence_sufficiency(combined_chunks[:4], topic_title=topic_title)

        try:
            generated_markdown = await ollama_service.generate_chat_response(
                user_prompt=user_prompt,
                system_prompt=effective_system_prompt,
                temperature=0.25,
                num_ctx=4096,
                num_predict=gen_predict,
                timeout=gen_timeout,
                task_type="summary",
                contains_pii=outbound_has_pii,
                provider_override=ai_provider,
                source_provenances=source_provenances,
            )
        except (NvidiaLightningDisabledError, NvidiaLightningInsufficientEvidenceError, NvidiaLightningGroundingError):
            raise
        except NvidiaLightningError as exc:
            raise SummaryGenerationUnavailableError(
                message=exc.user_message,
                code=exc.code,
                retryable=exc.retryable,
            ) from exc

        if (ai_provider or "").strip().lower() == "nvidia_lightning":
            validate_lightning_summary_grounding(
                generated_markdown,
                chunks=combined_chunks[:4],
                sources_cited=sources_cited,
            )

        if is_invalid_summary_output(generated_markdown):
            raise SummaryGenerationUnavailableError()

        return {
            "title": f"Resumo ({summary_type.value.replace('_', ' ').title()}): {topic_title}",
            "content_markdown": generated_markdown,
            "sources_cited": sources_cited,
            "summary_type": summary_type,
            "tags": [topic_title, summary_type.value],
        }


summary_generator = SummaryGeneratorService()
