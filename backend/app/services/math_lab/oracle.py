"""Independent, deliberately narrow arithmetic oracle; never evaluates model code."""
from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from fractions import Fraction
from itertools import combinations
from math import isqrt
import re
from statistics import mean, median
from typing import Any


@dataclass(frozen=True)
class Reference:
    question_id: str
    discipline: str
    subject: str
    prompt: str
    options: dict[str, str]
    correct_option: str
    result: str
    formula: str
    substitution: str
    expected_steps: tuple[str, ...]
    numeric_tolerance: Decimal = Decimal("0")


def calculate_compound_interest(capital: str, rate: str, periods: int) -> Decimal:
    c, i = Decimal(capital), Decimal(rate)
    if c < 0 or i < 0 or periods < 0:
        raise ValueError("Inputs must be non-negative")
    return (c * (Decimal(1) + i) ** periods).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_corpus_reference(question_id: str) -> str:
    """Independent benchmark calculations, deliberately enumerated (no expression evaluation)."""
    cases = {
        "MATH-01": lambda: str(calculate_compound_interest("10000", "0.02", 2)),
        "MATH-02": lambda: str((Decimal("5000") * (1 + Decimal("0.015") * 8)).quantize(Decimal("0.01"))),
        "MATH-03": lambda: str((Decimal("2400") * (1 - Decimal("0.15"))).quantize(Decimal("0.01"))),
        "MATH-04": lambda: str((Decimal("1000") * Decimal("1.10") * Decimal("0.90")).quantize(Decimal("0.01"))),
        "MATH-05": lambda: str(Fraction(84 * 12, 7)),
        "MATH-06": lambda: str(Fraction(240 * 9 * 6 * 4, 6 * 8 * 5)),
        "MATH-07": lambda: str(Fraction(64 * 3, 8)),
        "MATH-08": lambda: str(Fraction(34 - 7, 3)),
        "MATH-09": lambda: _quadratic_roots(-5, 6),
        "MATH-10": lambda: "4, 3" if 2 * 4 + 3 == 11 and 4 - 3 == 1 else "invalid",
        "MATH-11": lambda: str(4 + (12 - 1) * 3),
        "MATH-12": lambda: str(3 * 2 ** (6 - 1)),
        "MATH-13": lambda: str(Decimal(5) / Decimal(10)),
        "MATH-14": lambda: str(len(tuple(combinations(range(8), 3)))),
        "MATH-15": lambda: str(mean((6, 8, 10, 12))),
        "MATH-16": lambda: str((7 * 2 + 8 * 3 + 9 * 5) / (2 + 3 + 5)),
        "MATH-17": lambda: str(median((3, 6, 7, 11, 14))),
        "MATH-18": lambda: "false" if True and not False else "true",
        "MATH-19": lambda: str(Fraction(3600, 60)),
        "MATH-20": lambda: str(Fraction(12000 - 2000, 5)),
    }
    if question_id not in cases:
        raise KeyError(question_id)
    return cases[question_id]()


def _quadratic_roots(b: int, c: int) -> str:
    discriminant = b * b - 4 * c
    root = isqrt(discriminant)
    if root * root != discriminant:
        raise ValueError("Reference requires exact integer roots")
    roots = sorted(((-b - root) // 2, (-b + root) // 2))
    return f"{roots[0]}, {roots[1]}"


def verify_numeric_claim(value: str, expected: str, tolerance: Decimal = Decimal("0")) -> bool:
    try:
        return abs(_parse_decimal(value) - Decimal(expected)) <= tolerance
    except (InvalidOperation, ValueError):
        return False


def _parse_decimal(value: str) -> Decimal:
    text = re.sub(r"\s+", "", value.strip())
    if text.startswith("R$"):
        text = text[2:]
    if re.fullmatch(r"-?\d{1,3}(?:\.\d{3})+,\d{2}", text):
        return Decimal(text.replace(".", "").replace(",", "."))
    if re.fullmatch(r"-?\d+,\d{1,2}", text):
        return Decimal(text.replace(",", "."))
    if re.fullmatch(r"-?\d+(?:\.\d+)?", text):
        return Decimal(text)
    raise ValueError("Ambiguous or unsupported numeric representation")


def verify_question_shape(content: dict[str, Any], reference: Reference) -> tuple[bool, str]:
    required = {"discipline", "subject", "data_used", "formula", "substitution", "steps", "result",
                "correct_option", "pedagogical_explanation", "distractor_explanations", "common_errors"}
    if set(content) != required:
        return False, "invalid_or_incomplete_schema"
    if content["discipline"] != reference.discipline or content["subject"] != reference.subject:
        return False, "scope_mismatch"
    if set(reference.options) != set("ABCDE") or len(set(reference.options.values())) != 5:
        return False, "reference_options_invalid"
    if not isinstance(content["data_used"], list) or not content["data_used"]:
        return False, "missing_or_invalid_data"
    if content["correct_option"] != reference.correct_option:
        return False, "answer_key_mismatch"
    if not verify_numeric_claim(str(content["result"]), reference.result, reference.numeric_tolerance):
        return False, "result_mismatch"
    if not math_expression_matches(str(content["formula"]), reference.formula):
        return False, "formula_mismatch"
    if not math_expression_matches(str(content["substitution"]), reference.substitution):
        return False, "substitution_mismatch"
    if not isinstance(content["steps"], list) or not content["steps"]:
        return False, "missing_steps"
    if not isinstance(content["pedagogical_explanation"], str) or not content["pedagogical_explanation"].strip():
        return False, "missing_explanation"
    expected_distractors = set(reference.options) - {reference.correct_option}
    explanations = content["distractor_explanations"]
    if not isinstance(explanations, dict) or set(explanations) != expected_distractors:
        return False, "distractor_coverage_mismatch"
    if any(not isinstance(v, str) or not v.strip() for v in explanations.values()):
        return False, "missing_distractor_explanation"
    # The narrow oracle does not certify free-form pedagogy. It explicitly holds for a separate
    # human/independent review rather than treating model agreement or keywords as proof.
    return True, "pending_independent_pedagogical_review"


def _canonical_math(expression: str) -> str:
    """Allow only whitespace and known typographic glyph variants; preserve every operator."""
    return re.sub(r"\s+", "", expression).replace("×", "*").replace("−", "-")


def math_expression_matches(candidate: str, expected: str) -> bool:
    return _canonical_math(candidate) == _canonical_math(expected)
