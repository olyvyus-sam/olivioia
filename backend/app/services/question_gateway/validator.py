"""Validação estrutural, deduplicação determinística (SHA-256) e quarentena de questões externas."""

from __future__ import annotations

import hashlib
import re
from typing import List, Tuple

from app.services.question_gateway.base import CanonicalQuestion
from app.services.question_gateway.sanitizer import detect_prompt_injection_signals

ASSERTION_PATTERN = re.compile(
    r"(?:^|\n|\s)(?:I{1,3}|IV|V|VI|1|2|3|4)[\)\.\-]\s+",
    re.MULTILINE,
)


def compute_canonical_content_hash(statement_plain: str, option_texts: List[str]) -> str:
    """Gera hash SHA-256 determinístico para deduplicação entre acervo interno e externo."""
    norm_stmt = re.sub(r"\s+", " ", (statement_plain or "").strip().lower())
    norm_opts = "|".join(re.sub(r"\s+", " ", (t or "").strip().lower()) for t in option_texts)
    payload = f"{norm_stmt}||{norm_opts}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def infer_question_format(certo_ou_errado: bool, num_options: int, statement_plain: str) -> Tuple[str, bool]:
    """Classifica o formato preservando todos os formatos da MOY (C/E, 4, 5, 8, 16, combinatória)."""
    has_assertions = len(ASSERTION_PATTERN.findall(statement_plain or "")) >= 2
    if certo_ou_errado:
        return "certo_errado", has_assertions
    if num_options == 4:
        return "multipla_escolha_4", has_assertions
    if num_options == 5:
        return "multipla_escolha_5", has_assertions
    if num_options == 8:
        return "multipla_escolha_8", has_assertions
    if num_options == 16:
        return "multipla_escolha_16", has_assertions
    if num_options in {2, 3}:
        return "multipla_escolha_4", has_assertions
    return "multipla_escolha_5", has_assertions


def validate_canonical_question(q: CanonicalQuestion) -> Tuple[str, List[str]]:
    """
    Valida integridade estrutural de uma questão externa antes de disponibilizá-la.
    Retorna (validation_status, issues):
      - 'valid': apta para exibição e uso pedagógico
      - 'quarantined': inconsistência estrutural grave (não exibir em simulados automáticos)
      - 'invalid_structure': enunciado ou alternativas ausentes
    """
    issues: List[str] = []

    if not q.statement_text_plain or len(q.statement_text_plain.strip()) < 12:
        issues.append("enunciado_ausente_ou_muito_curto")

    if q.question_format != "certo_errado":
        if not q.options or len(q.options) < 2:
            issues.append("alternativas_ausentes_ou_insuficientes")
        else:
            keys = [o.key.strip().lower() for o in q.options]
            if len(set(keys)) != len(keys):
                issues.append("chaves_de_alternativas_duplicadas")
            empty_opts = [o.key for o in q.options if not o.text_plain.strip()]
            if empty_opts:
                issues.append(f"alternativas_vazias:{','.join(empty_opts)}")
            texts_norm = [re.sub(r"\s+", " ", o.text_plain.strip().lower()) for o in q.options if o.text_plain.strip()]
            if len(texts_norm) >= 2 and len(set(texts_norm)) < len(texts_norm):
                issues.append("alternativas_com_texto_duplicado")

    if q.answer_key is not None and not q.is_annulled:
        ans = q.answer_key.strip().lower()
        if q.question_format == "certo_errado":
            if ans not in {"certo", "errado", "c", "e"}:
                issues.append(f"gabarito_incompativel_ce:{ans}")
        else:
            valid_keys = {o.key.strip().lower() for o in q.options}
            if valid_keys and ans not in valid_keys:
                issues.append(f"gabarito_fora_das_alternativas:{ans}")

    if detect_prompt_injection_signals(q.statement_text_plain):
        issues.append("sinal_prompt_injection_neutralizavel")

    if q.is_annulled:
        issues.append("questao_anulada_pela_banca")
    if q.is_outdated:
        issues.append("questao_desatualizada")

    severe = {
        "enunciado_ausente_ou_muito_curto",
        "alternativas_ausentes_ou_insuficientes",
        "chaves_de_alternativas_duplicadas",
    }
    if any(i in severe for i in issues):
        return "invalid_structure", issues
    if any(i.startswith("gabarito_") or i.startswith("alternativas_vazias") for i in issues):
        return "quarantined", issues
    return "valid", issues
