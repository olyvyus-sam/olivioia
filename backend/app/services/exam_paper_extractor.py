import hashlib
import json
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


@dataclass
class ExtractedQuestion:
    number: int
    statement: str
    options: List[Dict[str, str]]  # [{"key": "A", "text": "..."}, ...]
    correct_option: str            # "A", "B", "C", "D", "E" ou "Certo"/"Errado"
    is_annulled: bool = False
    answer_changed: bool = False
    original_correct_option: Optional[str] = None
    question_type: str = "multipla_escolha_5"
    content_hash: str = ""
    raw_text: str = ""


class ExamPaperExtractorService:
    """
    Pipeline de Ingestão e Deduplicação em Três Camadas:
    - Camada 1: Hash SHA-256 do arquivo original (Caderno de Prova e Gabarito).
    - Camada 2: Normalização textual profunda e hash SHA-256 de Enunciado + Alternativas.
    - Camada 3: Verificação de duplicidade / quase-duplicatas no banco.
    """

    @staticmethod
    def calculate_file_hash(file_bytes: bytes) -> str:
        """Camada 1: Hash criptográfico SHA-256 do arquivo."""
        return hashlib.sha256(file_bytes).hexdigest()

    @staticmethod
    def normalize_text_for_hash(text: str) -> str:
        """
        Camada 2: Normalização textual rigorosa para deduplicação:
        - Remoção de acentos (Unicode NFKD)
        - Caixa baixa
        - Remoção de pontuações e quebras de linha espúrias
        - Colapso de múltiplos espaços
        """
        # Normalização Unicode (remove diacríticos)
        normalized = unicodedata.normalize("NFKD", text)
        normalized = "".join(c for c in normalized if not unicodedata.combining(c))
        normalized = normalized.lower()
        # Remove caracteres especiais preservando apenas alfanuméricos
        normalized = re.sub(r"[^a-z0-9\s]", " ", normalized)
        # Colapsa espaços
        normalized = re.sub(r"\s+", " ", normalized).strip()
        return normalized

    @classmethod
    def compute_content_hash(cls, statement: str, options: List[Dict[str, str]]) -> str:
        """Calcula o hash de conteúdo determinístico da questão e suas alternativas."""
        norm_stmt = cls.normalize_text_for_hash(statement)
        norm_opts = [f"{opt.get('key', '')}:{cls.normalize_text_for_hash(opt.get('text', ''))}" for opt in options]
        payload = f"{norm_stmt}___{'|'.join(sorted(norm_opts))}"
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    @staticmethod
    def parse_answer_key_text(raw_key_text: str) -> Dict[int, Dict[str, Any]]:
        """
        Extrai o gabarito oficial a partir de texto estruturado ou tabela de gabarito.
        Exemplos suportados:
        '1 - A, 2 - B, 3 - C, 4 - ANULADA, 5 - D (alterado de C)'
        ou linhas:
        1 B
        2 C
        3 Certo
        """
        answer_key: Dict[int, Dict[str, Any]] = {}
        # Linhas ou pares separados por vírgula/quebra
        pattern = re.compile(
            r"(?:Quest[aã]o\s*)?(\d{1,3})\s*[:\-\.]?\s*(ANULADA|CANCELADA|[A-E]|CERTO|ERRADO)(?:\s*\((?:alterad[oa]\s+de\s+([A-E]|CERTO|ERRADO))\))?",
            re.IGNORECASE,
        )

        for match in pattern.finditer(raw_key_text):
            q_num = int(match.group(1))
            val = match.group(2).upper()
            orig = match.group(3).upper() if match.group(3) else None

            is_annulled = val in ["ANULADA", "CANCELADA"]
            answer_changed = orig is not None

            correct = "ANULADA" if is_annulled else ("C" if val == "CERTO" else ("E" if val == "ERRADO" else val))
            answer_key[q_num] = {
                "correct_option": correct,
                "is_annulled": is_annulled,
                "answer_changed": answer_changed,
                "original_correct_option": orig,
            }

        return answer_key

    @classmethod
    def parse_questions_from_text(
        cls,
        text_content: str,
        answer_key: Optional[Dict[int, Dict[str, Any]]] = None,
    ) -> List[ExtractedQuestion]:
        """
        Segmenta e extrai questões estruturadas a partir de texto de caderno de prova.
        Reconhece:
        - Questões Cebraspe (Certo/Errado)
        - Questões FGV, FCC, VUNESP (Múltipla Escolha 4 ou 5 opções)
        """
        answer_key = answer_key or {}
        extracted: List[ExtractedQuestion] = []

        # Padrão para localizar o início de cada questão: QUESTÃO X ou X.
        question_split_regex = re.compile(
            r"(?:^|\n)\s*(?:QUEST[AÃ]O\s+(\d{1,3})|(\d{1,3})\s*[\.\-\)]\s*(?=[A-ZÀ-Ú]))",
            re.IGNORECASE,
        )

        matches = list(question_split_regex.finditer(text_content))
        if not matches:
            return extracted

        for i in range(len(matches)):
            start_pos = matches[i].start()
            end_pos = matches[i + 1].start() if i + 1 < len(matches) else len(text_content)
            q_block = text_content[start_pos:end_pos].strip()

            q_num_str = matches[i].group(1) or matches[i].group(2)
            if not q_num_str:
                continue
            q_num = int(q_num_str)

            # Extrai alternativas (A), (B), (C), (D), (E) ou A), B), etc.
            opt_regex = re.compile(r"(?:^|\n)\s*\(?([A-E])\)?\s*[\.\-\)]?\s*", re.IGNORECASE)
            opt_matches = list(opt_regex.finditer(q_block))

            if len(opt_matches) >= 4:
                # Múltipla Escolha
                statement = q_block[: opt_matches[0].start()].strip()
                # Remove o cabeçalho 'QUESTÃO X' do statement
                statement = re.sub(r"^(?:QUEST[AÃ]O\s+\d{1,3}|\d{1,3}\s*[\.\-\)])\s*", "", statement, flags=re.IGNORECASE).strip()

                options: List[Dict[str, str]] = []
                for j in range(len(opt_matches)):
                    opt_key = opt_matches[j].group(1).upper()
                    opt_start = opt_matches[j].end()
                    opt_end = opt_matches[j + 1].start() if j + 1 < len(opt_matches) else len(q_block)
                    opt_text = q_block[opt_start:opt_end].strip()
                    options.append({"key": opt_key, "text": opt_text})

                q_type = "multipla_escolha_5" if len(options) >= 5 else "multipla_escolha_4"
            else:
                # Estilo Certo / Errado (Cebraspe)
                statement = re.sub(r"^(?:QUEST[AÃ]O\s+\d{1,3}|\d{1,3}\s*[\.\-\)])\s*", "", q_block, flags=re.IGNORECASE).strip()
                options = [
                    {"key": "C", "text": "Certo"},
                    {"key": "E", "text": "Errado"},
                ]
                q_type = "certo_errado"

            # Busca no gabarito
            gabarito_info = answer_key.get(q_num, {})
            correct_opt = gabarito_info.get("correct_option", "A" if q_type.startswith("multipla") else "C")
            is_annulled = gabarito_info.get("is_annulled", False)
            answer_changed = gabarito_info.get("answer_changed", False)
            orig_correct = gabarito_info.get("original_correct_option")

            content_hash = cls.compute_content_hash(statement, options)

            extracted.append(
                ExtractedQuestion(
                    number=q_num,
                    statement=statement,
                    options=options,
                    correct_option=correct_opt,
                    is_annulled=is_annulled,
                    answer_changed=answer_changed,
                    original_correct_option=orig_correct,
                    question_type=q_type,
                    content_hash=content_hash,
                    raw_text=q_block,
                )
            )

        return extracted


exam_paper_extractor = ExamPaperExtractorService()
