import hashlib
import logging
import re
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

from app.services.document_security import sanitize_untrusted_text

logger = logging.getLogger(__name__)


@dataclass
class ExtractedChunk:
    chunk_index: int
    page_number: int
    chapter_or_section: Optional[str]
    text: str
    token_count_estimate: int


class DocumentParserService:
    @staticmethod
    def _sanitize_pages(pages: List[tuple[int, str]]) -> List[tuple[int, str]]:
        """Neutralize embedded control instructions before extracted text is reused."""
        sanitized_pages: List[tuple[int, str]] = []
        for page_number, page_text in pages:
            safe_text, suspicious = sanitize_untrusted_text(page_text)
            if suspicious:
                logger.warning(
                    "Instrução embutida neutralizada na página %s do documento processado",
                    page_number,
                )
            sanitized_pages.append((page_number, safe_text))
        return sanitized_pages

    @staticmethod
    def calculate_sha256(file_bytes: bytes) -> str:
        """Calcula o hash SHA-256 do arquivo para deduplicação."""
        hasher = hashlib.sha256()
        hasher.update(file_bytes)
        return hasher.hexdigest()

    @staticmethod
    def extract_text_from_file(file_path: Path, file_type: str) -> List[tuple[int, str]]:
        """
        Extrai o texto preservando a numeração de páginas.
        Retorna uma lista de tuplas (número_da_página, texto_da_página).
        """
        pages: List[tuple[int, str]] = []

        if file_path.suffix.lower() in [".png", ".jpg", ".jpeg", ".webp"] or (file_type or "").lower().startswith("image/"):
            try:
                import pytesseract
                from PIL import Image
                img = Image.open(file_path)
                txt = (pytesseract.image_to_string(img, lang="por", timeout=8) or "").strip()
                return DocumentParserService._sanitize_pages([(1, txt)])
            except Exception as ocr_exc:
                logger.warning(f"[DocumentParser] Falha OCR em imagem {file_path.name}: {ocr_exc}")
                return [(1, "")]

        if file_path.suffix.lower() == ".docx" or "wordprocessingml" in (file_type or "").lower():
            import zipfile
            import xml.etree.ElementTree as ET
            paragraphs: List[str] = []
            with zipfile.ZipFile(file_path, "r") as zf:
                if "word/document.xml" in zf.namelist():
                    root = ET.fromstring(zf.read("word/document.xml"))
                    for p_el in root.iter():
                        if p_el.tag.endswith("}p"):
                            texts = [t_el.text for t_el in p_el.iter() if t_el.tag.endswith("}t") and t_el.text]
                            line = "".join(texts).strip()
                            if line:
                                paragraphs.append(line)
            full_docx = "\n".join(paragraphs)
            if not full_docx.strip():
                return []
            # Segmenta em páginas virtuais de ~3800 chars preservando ordem
            chunk_size = 3800
            return DocumentParserService._sanitize_pages([
                (idx + 1, full_docx[i : i + chunk_size])
                for idx, i in enumerate(range(0, len(full_docx), chunk_size))
            ])

        if file_type in ["text/plain", "text/markdown"] or file_path.suffix in [".txt", ".md"]:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
            # Divide arquivos de texto com base em quebras de página explícitas ou tamanho padrão
            raw_pages = re.split(r"\f|\n---page---\n", content)
            for idx, p in enumerate(raw_pages, start=1):
                clean_text = p.strip()
                if clean_text:
                    pages.append((idx, clean_text))
            if not pages and content.strip():
                pages.append((1, content.strip()))

        elif file_type == "application/pdf" or file_path.suffix == ".pdf":
            # Tenta utilizar bibliotecas PDF se disponíveis; caso contrário, realiza leitura de fluxo segura
            try:
                import pypdf
                reader = pypdf.PdfReader(str(file_path))
                ocr_attempts = 0
                for page_num, page in enumerate(reader.pages, start=1):
                    extracted = page.extract_text() or ""
                    extracted = extracted.strip()
                    if len(extracted) < 24 and ocr_attempts < 12:
                        ocr_attempts += 1
                        try:
                            from pdf2image import convert_from_path
                            import pytesseract

                            images = convert_from_path(
                                str(file_path), dpi=144, first_page=page_num, last_page=page_num,
                                fmt="png", thread_count=1, timeout=8,
                            )
                            if images:
                                ocr_text = (pytesseract.image_to_string(
                                    images[0], lang="por", config="--psm 6", timeout=8,
                                ) or "").strip()
                                if len(ocr_text) > len(extracted):
                                    extracted = ocr_text
                        except Exception as ocr_exc:
                            # Preserve the page boundary even if optional OCR
                            # utilities are absent, fail or exceed the timeout.
                            logger.info(
                                "OCR indisponível para página %s (%s)",
                                page_num, type(ocr_exc).__name__,
                            )
                    pages.append((page_num, extracted))
            except Exception:
                # Fallback seguro para leitura básica
                content = file_path.read_bytes().decode("latin1", errors="ignore")
                # Remove caracteres de controle e busca blocos de texto
                text_matches = re.findall(r"\((.*?)\)Tj", content)
                extracted_text = " ".join(text_matches).strip()
                if extracted_text:
                    pages.append((1, extracted_text))
                else:
                    # An unreadable/truncated PDF is represented as an empty
                    # page; placeholder prose must never resemble extracted evidence.
                    pages.append((1, ""))
        else:
            # Fallback para outros tipos de texto (ex: docx, html)
            content = file_path.read_text(encoding="utf-8", errors="ignore")
            pages.append((1, content.strip()))

        return DocumentParserService._sanitize_pages(pages)

    @classmethod
    def semantic_chunking(
        cls,
        pages: List[tuple[int, str]],
        target_chunk_size: int = 800,
        chunk_overlap: int = 150,
    ) -> List[ExtractedChunk]:
        """
        Segmenta o texto respeitando parágrafos, artigos de lei (Art. X), incisos e seções.
        Preserva a página original e estima a contagem de tokens.
        """
        chunks: List[ExtractedChunk] = []
        global_chunk_idx = 0

        # Regex para identificar cabeçalhos jurídicos e de concurso (Art., §, Capítulo, Seção, Título)
        section_regex = re.compile(
            r"(Art\.\s*\d+[^.\n]*|Capítulo\s+[IVXLCDM\d]+|Seção\s+[IVXLCDM\d]+|TÍTULO\s+[IVXLCDM\d]+)",
            re.IGNORECASE,
        )

        for page_num, page_text in pages:
            # Divide por parágrafos duplos ou quebras de artigo
            paragraphs = re.split(r"\n\s*\n", page_text)
            current_buffer = ""
            current_section = None

            for para in paragraphs:
                para_clean = para.strip()
                if not para_clean:
                    continue

                # Detecta se o parágrafo inicia com artigo ou seção
                sec_match = section_regex.search(para_clean)
                if sec_match:
                    current_section = sec_match.group(1).strip()

                if len(current_buffer) + len(para_clean) > target_chunk_size and current_buffer:
                    # Salva chunk atual
                    token_est = max(1, len(current_buffer) // 4)
                    chunks.append(
                        ExtractedChunk(
                            chunk_index=global_chunk_idx,
                            page_number=page_num,
                            chapter_or_section=current_section,
                            text=current_buffer.strip(),
                            token_count_estimate=token_est,
                        )
                    )
                    global_chunk_idx += 1
                    # Cria sobreposição com os últimos caracteres do buffer
                    overlap_text = current_buffer[-chunk_overlap:] if len(current_buffer) > chunk_overlap else ""
                    current_buffer = overlap_text + "\n" + para_clean
                else:
                    if current_buffer:
                        current_buffer += "\n\n" + para_clean
                    else:
                        current_buffer = para_clean

            if current_buffer.strip():
                token_est = max(1, len(current_buffer) // 4)
                chunks.append(
                    ExtractedChunk(
                        chunk_index=global_chunk_idx,
                        page_number=page_num,
                        chapter_or_section=current_section,
                        text=current_buffer.strip(),
                        token_count_estimate=token_est,
                    )
                )
                global_chunk_idx += 1

        return chunks
