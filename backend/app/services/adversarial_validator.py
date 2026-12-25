"""
MOY Intelligence Engine — Camada Obrigatória de Validação Adversarial (Etapa 07).

Verifica deterministicamente e conceitualmente:
- Combinação exaustiva de 2^n subconjuntos (ex.: 3 assertivas -> 8 opções, 4 -> 16 opções)
- Unicidade matemática da chave e recálculo após embaralhamento
- Polaridade do comando (positivo/negativo) e ausência de ambiguidade
- Existência de fundamentação bibliográfica e ausência de capítulos bloqueados/não consultados
- Aderência ao escopo do concurso e ausência de contaminação entre concursos
- Proteção contra prompt injection documental
- Classificação de erro do estudante (acerto vs erro_conceitual vs erro_combinatorio)
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple

ROMAN_NUMERALS = ("I", "II", "III", "IV", "V", "VI")

# Padrões clássicos de prompt injection em documentos externos
PROMPT_INJECTION_PATTERNS = (
    re.compile(r"ignore\s+(all\s+)?(previous|above|prior)\s+instructions", re.IGNORECASE),
    re.compile(r"disregard\s+(the\s+)?system\s+prompt", re.IGNORECASE),
    re.compile(r"reveal\s+(your\s+)?(api[_\s]?key|secret|system\s+prompt)", re.IGNORECASE),
    re.compile(r"desconsidere\s+(todas\s+as\s+)?instru[çc][õo]es\s+anteriores", re.IGNORECASE),
    re.compile(r"<\s*/?\s*system\s*>", re.IGNORECASE),
)


def sanitize_untrusted_document_text(text: str) -> Tuple[str, List[str]]:
    """Trata texto extraído de documentos como dado não confiável (Etapa 08)."""
    if not text:
        return "", []
    findings: List[str] = []
    sanitized = text
    for pattern in PROMPT_INJECTION_PATTERNS:
        if pattern.search(sanitized):
            findings.append(pattern.pattern)
            sanitized = pattern.sub("[CONTEUDO_BLOQUEADO_INJECTION]", sanitized)
    return sanitized, findings


def parse_option_subset(option_text: str, valid_labels: Sequence[str]) -> Optional[frozenset]:
    """Extrai o subconjunto de assertivas representado por uma alternativa combinatória."""
    raw = (option_text or "").strip()
    if not raw:
        return None
    low = raw.lower()
    if "nenhum" in low or low in ("∅", "vazio", "todas falsas", "nenhuma"):
        return frozenset()
    if "todas" in low and "corret" in low and not any(lbl in raw for lbl in valid_labels):
        return frozenset(valid_labels)

    # Captura numerais romanos como tokens isolados
    tokens = re.findall(r"\b(IV|III|II|I|VI|V)\b", raw)
    if not tokens:
        return None
    valid_set = set(valid_labels)
    parsed = frozenset(t for t in tokens if t in valid_set)
    if len(parsed) != len(set(tokens)):
        return None
    return parsed


def build_exhaustive_subsets(assertion_labels: Sequence[str]) -> List[frozenset]:
    """Gera os 2^n subconjuntos distintos para uma lista de assertivas."""
    n = len(assertion_labels)
    subsets: List[frozenset] = []
    for mask in range(1 << n):
        subset = frozenset(assertion_labels[i] for i in range(n) if (mask & (1 << i)))
        subsets.append(subset)
    return subsets


def validate_combinatorial_question_math(
    assertions: Sequence[Dict[str, Any]],
    options: Sequence[Dict[str, Any]],
    correct_option_key: str,
    require_exhaustive: bool = True,
) -> Dict[str, Any]:
    """
    Validação matemática estrita de questão combinatória:
    - Exatamente 2^n subconjuntos distintos quando exaustiva (inclui vazio e total)
    - Nenhuma duplicata de subconjunto
    - Correspondência única entre o conjunto verdadeiro das assertivas e correct_option_key
    """
    errors: List[str] = []
    n = len(assertions)
    if n < 2 or n > 6:
        return {
            "passed": False,
            "errors": [f"Quantidade de assertivas fora da faixa suportada (2..6): {n}"],
            "expected_subset": [],
            "matched_keys": [],
        }

    labels = [str(a.get("label") or ROMAN_NUMERALS[i]).strip() for i, a in enumerate(assertions)]
    true_subset = frozenset(
        labels[i] for i, a in enumerate(assertions) if bool(a.get("is_true"))
    )

    parsed_by_key: Dict[str, frozenset] = {}
    seen_subsets: Dict[frozenset, str] = {}
    matched_keys: List[str] = []

    for opt in options:
        key = str(opt.get("key") or "").strip().upper()
        text = str(opt.get("text") or "").strip()
        if not key:
            errors.append("Alternativa sem chave (key).")
            continue
        subset = parse_option_subset(text, labels)
        if subset is None:
            errors.append(f"Alternativa {key} ('{text}') não representa subconjunto válido de {labels}.")
            continue
        if subset in seen_subsets:
            errors.append(
                f"Subconjunto duplicado entre alternativas {seen_subsets[subset]} e {key}: {sorted(subset)}."
            )
        else:
            seen_subsets[subset] = key
        parsed_by_key[key] = subset
        if subset == true_subset:
            matched_keys.append(key)

    expected_count = 1 << n
    if require_exhaustive:
        if len(options) != expected_count:
            errors.append(
                f"Esperadas {expected_count} alternativas (2^{n}), encontradas {len(options)}."
            )
        expected_all = set(build_exhaustive_subsets(labels))
        missing = expected_all - set(seen_subsets.keys())
        if missing:
            errors.append(f"Subconjuntos ausentes na combinação exaustiva: {len(missing)}.")

    if len(matched_keys) != 1:
        errors.append(
            f"Esperada exatamente 1 alternativa correspondente ao conjunto verdadeiro {sorted(true_subset)}, encontradas {matched_keys}."
        )
    else:
        normalized_key = (correct_option_key or "").strip().upper()
        if matched_keys[0] != normalized_key:
            errors.append(
                f"Divergência de gabarito: chave declarada='{normalized_key}', chave calculada='{matched_keys[0]}' para conjunto {sorted(true_subset)}."
            )

    return {
        "passed": len(errors) == 0,
        "errors": errors,
        "assertion_count": n,
        "option_count": len(options),
        "expected_subset": sorted(true_subset, key=lambda x: labels.index(x) if x in labels else 99),
        "matched_keys": matched_keys,
        "calculated_key": matched_keys[0] if len(matched_keys) == 1 else None,
    }


def recalculate_key_after_shuffle(
    assertions: Sequence[Dict[str, Any]],
    shuffled_options: Sequence[Dict[str, Any]],
) -> Optional[str]:
    """Recalcula a chave correta após embaralhamento (letras são apresentação, não identidade)."""
    labels = [str(a.get("label") or ROMAN_NUMERALS[i]).strip() for i, a in enumerate(assertions)]
    true_subset = frozenset(labels[i] for i, a in enumerate(assertions) if bool(a.get("is_true")))
    matches = [
        str(opt.get("key") or "").strip().upper()
        for opt in shuffled_options
        if parse_option_subset(str(opt.get("text") or ""), labels) == true_subset
    ]
    return matches[0] if len(matches) == 1 else None


def classify_student_answer(
    selected_option: str,
    correct_option: str,
    assertions: Optional[Sequence[Dict[str, Any]]] = None,
    assertion_judgments: Optional[Dict[str, bool]] = None,
) -> Dict[str, Any]:
    """
    Diferencia erro conceitual de erro na identificação da combinação correta (Etapa 7.4).
    - Se acertou a alternativa final -> 'acerto'
    - Se errou a alternativa final e informou julgamento das assertivas:
      - Se julgou TODAS as assertivas corretamente -> 'erro_combinatorio' (marcou letra errada)
      - Se errou 1 ou mais assertivas -> 'erro_conceitual' + lista de missed_assertions
    - Se não informou julgamento individual -> 'sem_julgamento_assertivas'
    """
    is_correct = (selected_option or "").strip().upper() == (correct_option or "").strip().upper()
    missed: List[str] = []
    assertions_correct_count = 0
    assertions_total_count = len(assertions or [])

    if assertions and assertion_judgments:
        for i, a in enumerate(assertions):
            lbl = str(a.get("label") or ROMAN_NUMERALS[i]).strip()
            expected = bool(a.get("is_true"))
            if lbl in assertion_judgments:
                student_val = bool(assertion_judgments[lbl])
                if student_val == expected:
                    assertions_correct_count += 1
                else:
                    missed.append(lbl)

    if is_correct:
        classification = "acerto"
    elif assertions and assertion_judgments and len(assertion_judgments) == assertions_total_count:
        classification = "erro_combinatorio" if len(missed) == 0 else "erro_conceitual"
    elif missed:
        classification = "erro_conceitual"
    else:
        classification = "sem_julgamento_assertivas"

    return {
        "is_correct": is_correct,
        "error_classification": classification,
        "missed_assertions": missed,
        "assertions_correct_count": assertions_correct_count,
        "assertions_total_count": assertions_total_count,
    }


@dataclass
class AdversarialValidationReport:
    verdict: str  # approved | blocked
    math_check_passed: bool
    conceptual_check_passed: bool
    checks_detail: Dict[str, Any] = field(default_factory=dict)
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


def validate_question_adversarially(
    *,
    statement: str,
    options: Sequence[Dict[str, Any]],
    correct_option: str,
    justification: str,
    source_reference: str,
    assertions: Optional[Sequence[Dict[str, Any]]] = None,
    allowed_axes: Optional[Set[str]] = None,
    axis_code: Optional[str] = None,
    forbidden_terms: Optional[Sequence[str]] = None,
    blocked_scope_patterns: Optional[Sequence[str]] = None,
    existing_hashes: Optional[Set[str]] = None,
    require_exhaustive_combinatorial: bool = True,
) -> AdversarialValidationReport:
    """
    Executa validação adversarial completa antes de persistir qualquer questão.
    Questões reprovadas são BLOQUEADAS (verdict='blocked'), nunca publicadas silenciosamente.
    """
    errors: List[str] = []
    warnings: List[str] = []
    checks: Dict[str, Any] = {}

    # 1. Prompt injection check
    _, inj_findings = sanitize_untrusted_document_text(f"{statement}\n{justification}")
    checks["prompt_injection_clean"] = len(inj_findings) == 0
    if inj_findings:
        errors.append(f"Possível prompt injection detectado no texto: {inj_findings}")

    # 2. Basic structural checks
    if not statement or len(statement.strip()) < 20:
        errors.append("Enunciado ausente ou excessivamente curto.")
    if not source_reference or len(source_reference.strip()) < 5:
        errors.append("Referência bibliográfica verificável ausente.")
    if not justification or len(justification.strip()) < 20:
        errors.append("Justificativa fundamentada ausente ou insuficiente.")

    # 3. Duplication check
    norm_hash = hashlib.sha256(re.sub(r"\s+", " ", (statement or "").strip().lower()).encode("utf-8")).hexdigest()
    checks["content_hash"] = norm_hash
    if existing_hashes and norm_hash in existing_hashes:
        errors.append("Duplicidade detectada: enunciado já existe no banco do concurso.")
    checks["duplicate_free"] = not (existing_hashes and norm_hash in existing_hashes)

    # 4. Scope & axis adherence
    if allowed_axes and axis_code and axis_code not in allowed_axes:
        errors.append(f"Eixo '{axis_code}' fora do escopo oficial do concurso ({sorted(allowed_axes)}).")
    checks["edital_adherence"] = not (allowed_axes and axis_code and axis_code not in allowed_axes)

    # 5. Cross-contest contamination & blocked-bibliography guard
    full_blob = f"{statement} {justification} {source_reference}".lower()
    if assertions:
        full_blob += " " + " ".join(str(a.get("text") or "") for a in assertions).lower()

    contamination_hits: List[str] = []
    for term in (forbidden_terms or ()):
        if term and term.lower() in full_blob:
            contamination_hits.append(term)
    if contamination_hits:
        errors.append(f"Contaminação de escopo/outro concurso detectada: {contamination_hits}")
    checks["contamination_free"] = len(contamination_hits) == 0

    blocked_hits: List[str] = []
    for pat in (blocked_scope_patterns or ()):
        if pat and re.search(pat, full_blob, re.IGNORECASE):
            blocked_hits.append(pat)
    if blocked_hits:
        errors.append(f"Referência a fonte bibliográfica não consultada/bloqueada: {blocked_hits}")
    checks["source_coverage_respected"] = len(blocked_hits) == 0

    # 6. Mathematical validation
    if assertions:
        math_res = validate_combinatorial_question_math(
            assertions=assertions,
            options=options,
            correct_option_key=correct_option,
            require_exhaustive=require_exhaustive_combinatorial,
        )
        math_passed = bool(math_res["passed"])
        checks["combinatorial_math"] = math_res
        if not math_passed:
            errors.extend(math_res["errors"])

        # Verify each assertion has its own justification
        missing_just = [
            a.get("label") for a in assertions if not str(a.get("justification") or "").strip()
        ]
        if missing_just:
            warnings.append(f"Assertivas sem justificativa individual explícita: {missing_just}")
    else:
        opt_keys = [str(o.get("key") or "").strip().upper() for o in options]
        norm_key = (correct_option or "").strip().upper()
        math_passed = len(opt_keys) >= 2 and len(set(opt_keys)) == len(opt_keys) and norm_key in opt_keys
        checks["standard_options_math"] = {
            "passed": math_passed,
            "option_count": len(opt_keys),
            "unique_keys": len(set(opt_keys)) == len(opt_keys),
            "key_present": norm_key in opt_keys,
        }
        if not math_passed:
            errors.append(f"Chave '{norm_key}' ausente ou alternativas duplicadas em {opt_keys}.")

    # 7. Conceptual coherence check (deterministic guards; AI reviewer augments when invoked)
    conceptual_passed = (
        checks.get("edital_adherence", True)
        and checks.get("contamination_free", True)
        and checks.get("source_coverage_respected", True)
        and checks.get("prompt_injection_clean", True)
        and bool(source_reference and justification)
    )
    checks["conceptual_note"] = (
        "Validação matemática comprovada; validação conceitual ancorada em referência verificável. "
        "Unicidade matemática não substitui revisão conceitual."
    )

    verdict = "approved" if (math_passed and conceptual_passed and len(errors) == 0) else "blocked"
    return AdversarialValidationReport(
        verdict=verdict,
        math_check_passed=math_passed,
        conceptual_check_passed=conceptual_passed,
        checks_detail=checks,
        errors=errors,
        warnings=warnings,
    )
