"""Offline reference-corpus integrity checks. This module never constructs an API client."""
from __future__ import annotations

import re
from statistics import median
import unicodedata

from .corpus import REFERENCES
from .oracle import (
    compute_corpus_reference, evaluate_arithmetic_claim, math_expression_matches,
    verify_typed_answer,
)


EXPECTED_IDS = tuple(f"MATH-{index:02d}" for index in range(1, 21))
SUPPORTED_ANSWER_TYPES = {"integer", "decimal", "currency", "fraction", "roots", "ordered_pair",
                          "boolean", "quantity", "currency_rate"}
_FORMULA_WITNESSES = (
    "M=C*(1+i)^n", "M=C(1+it)", "P_f=P_i*(1-d)", "V_f=V*(1+a)*(1-d)",
    "x=84*12/7", "P=240*(9/6)*(6/8)*(4/5)", "x=64*3/(3+5)", "3x+7=34",
    "x²−5x+6=(x−2)(x−3)", "2x+y=11; x−y=1", "a_n=a_1+(n−1)r", "a_n=a_1*q^(n−1)",
    "P=casos favoráveis/casos possíveis", "C(n,k)=n!/(k!(n−k)!)", "média=soma/quantidade",
    "MP=soma(nota*peso)/soma(pesos)", "mediana=valor central dos dados ordenados",
    "p→q é falsa somente se p=V e q=F", "v=3600 m/60 s", "D=(custo−residual)/vida útil",
)
_SYMBOLIC_WITNESSES = {
    "MATH-09": ("x²−5x+6=(x−2)(x−3)", "(x−2)(x−3)=0"),
    "MATH-10": ("2x+y=11; x−y=1", "3x=12; x=4; y=3"),
    "MATH-17": ("mediana=valor central dos dados ordenados", "3,6,7,11,14"),
    "MATH-18": ("p→q é falsa somente se p=V e q=F", "V→F=F"),
}


def _compact_math(value: str) -> str:
    return "".join(unicodedata.normalize("NFC", value).casefold().split()).replace("−", "-")


def _symbolic_derivation_valid(reference, calculated: str) -> bool:
    witness = _SYMBOLIC_WITNESSES.get(reference.question_id)
    if not witness or _compact_math(reference.formula) != _compact_math(witness[0]) or \
            _compact_math(reference.substitution) != _compact_math(witness[1]):
        return False
    if reference.question_id == "MATH-09":
        roots = re.findall(r"x-([0-9]+)", _compact_math(reference.substitution))
        return len(roots) == 2 and verify_typed_answer(", ".join(roots), calculated, "roots")
    if reference.question_id == "MATH-10":
        x, y = 4, 3
        return 2 * x + y == 11 and x - y == 1 and verify_typed_answer(f"{x}, {y}", calculated, "ordered_pair")
    if reference.question_id == "MATH-17":
        values = [int(value) for value in re.findall(r"\d+", reference.substitution)]
        return len(values) == 5 and str(median(values)) == calculated
    if reference.question_id == "MATH-18":
        implication = not (True and not False)
        return implication is False and verify_typed_answer("false", calculated, "boolean")
    return False


def _negative_control(value: str, answer_type: str, unit: str | None) -> str:
    if answer_type == "boolean":
        return "true" if value.casefold() in {"false", "falsa", "falso"} else "false"
    if answer_type == "roots":
        return "-991, 997"
    if answer_type == "ordered_pair":
        return "(997, -991)"
    if answer_type == "fraction":
        return "997/991"
    if answer_type == "quantity":
        return f"997991 {unit or 'unidades'}"
    if answer_type == "currency_rate":
        return f"R$ 997.991,00 {unit or 'por ano'}"
    if answer_type == "currency":
        return "R$ 997.991,37"
    return "997991.37"


def _preflight_item(reference) -> dict:
    key_ok = reference.correct_option in reference.options
    options_well_formed = (
        set(reference.options) == set("ABCDE")
        and len(set(reference.options.values())) == 5
        and all(isinstance(option, str) and option.strip() for option in reference.options.values())
    )
    calc = compute_corpus_reference(reference.question_id)
    result_ok = verify_typed_answer(calc, reference.result, reference.answer_type,
                                    answer_unit=reference.answer_unit)
    unit_required = reference.answer_type in {"quantity", "currency_rate"}
    option_matches = [
        letter for letter, option in reference.options.items()
        if verify_typed_answer(option, calc, reference.answer_type,
                               answer_unit=reference.answer_unit,
                               require_unit=unit_required)
    ]
    option_key_ok = key_ok and option_matches == [reference.correct_option]
    option_types_ok = reference.answer_type == "boolean" or all(
        verify_typed_answer(option, option, reference.answer_type,
                            answer_unit=reference.answer_unit, require_unit=unit_required)
        for option in reference.options.values()
    )
    positive_control = verify_typed_answer(calc, calc, reference.answer_type,
                                           answer_unit=reference.answer_unit)
    negative_control = not verify_typed_answer(_negative_control(calc, reference.answer_type, reference.answer_unit),
                                               calc, reference.answer_type,
                                               answer_unit=reference.answer_unit)
    derivation_fields = (
        bool(reference.formula.strip()) and bool(reference.substitution.strip())
        and len(reference.expected_steps) >= 2
        and reference.expected_steps[:2] == (reference.formula, reference.substitution)
    )
    expected_formula = _FORMULA_WITNESSES[int(reference.question_id[-2:]) - 1]
    formula_ok = _compact_math(reference.formula) == _compact_math(expected_formula)
    substitution_value = evaluate_arithmetic_claim(reference.substitution)
    if isinstance(substitution_value, bool):
        derivation_status = "EVALUATED" if verify_typed_answer(str(substitution_value).lower(), calc, "boolean") else "SYMBOLIC_OR_LOGICAL_ORACLE"
    elif substitution_value is not None:
        derivation_status = "EVALUATED" if verify_typed_answer(str(substitution_value), calc, reference.answer_type,
                                                              answer_unit=reference.answer_unit) else "MISMATCH"
    else:
        derivation_status = "SYMBOLIC_VERIFIED" if derivation_fields and _symbolic_derivation_valid(reference, calc) else "MISMATCH"

    # MATH-01 has a pre-registered closed form, compared independently of generated output.
    if reference.question_id == "MATH-01":
        derivation_status = "EVALUATED" if (
            math_expression_matches(reference.formula, "M=C*(1+i)^n")
            and math_expression_matches(reference.substitution, "10000*(1+0.02)^2")
            and verify_typed_answer(str(substitution_value), calc, reference.answer_type)
        ) else "MISMATCH"

    checks = {
        "independent_calculation": result_ok,
        "answer_key_and_option": option_key_ok,
        "answer_type": reference.answer_type in SUPPORTED_ANSWER_TYPES,
        "formula_and_substitution": derivation_fields and formula_ok and derivation_status in {"EVALUATED", "SYMBOLIC_VERIFIED"},
        "positive_control": positive_control,
        "negative_control": negative_control,
        "alternatives_consistent": options_well_formed and option_types_ok and option_matches == [reference.correct_option],
    }
    return {
        "id": reference.question_id,
        "type": reference.answer_type,
        "expected_key": reference.correct_option,
        "independent_result": calc,
        "stored_result": reference.result,
        "correct_option": reference.options.get(reference.correct_option),
        "formula_substitution": derivation_status,
        "checks": checks,
        "valid": all(checks.values()),
    }


def run_reference_preflight() -> dict:
    ids = tuple(reference.question_id for reference in REFERENCES)
    unique_complete = len(REFERENCES) == 20 and len(set(ids)) == 20 and set(ids) == set(EXPECTED_IDS)
    rows = [_preflight_item(reference) for reference in REFERENCES]
    passed_count = sum(row["valid"] for row in rows)
    return {
        "mode": "offline_preflight",
        "passed": unique_complete and passed_count == 20,
        "reference_count": len(REFERENCES),
        "unique_complete_ids": unique_complete,
        "passed_count": passed_count,
        "failed_count": len(rows) - passed_count,
        "api_calls": 0,
        "questions": rows,
    }
