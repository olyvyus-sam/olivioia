"""Independent, deliberately narrow arithmetic oracle; never evaluates model code."""
from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP, localcontext
from fractions import Fraction
from itertools import combinations, product
from math import factorial, isqrt, prod
import re
from statistics import mean, median
import unicodedata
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
    answer_type: str = "decimal"
    answer_unit: str | None = None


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


def verify_numeric_claim(value: str, expected: str, tolerance: Decimal = Decimal("0"), *,
                         answer_type: str | None = None, answer_unit: str | None = None,
                         require_unit: bool = False) -> bool:
    if answer_type is not None:
        return verify_typed_answer(value, expected, answer_type, answer_unit=answer_unit,
                                   require_unit=require_unit, tolerance=tolerance)
    try:
        return abs(_parse_decimal(value) - Decimal(expected)) <= tolerance
    except (InvalidOperation, ValueError):
        return False


def _normalized_unit(value: str) -> str:
    unit = normalize_classification(value) or ""
    compact = re.sub(r"\s+", "", unit)
    if compact in {"peça", "peças", "peca", "pecas"}:
        return "pecas"
    if compact in {"m/s", "m·s⁻¹", "m.s-1"}:
        return "m/s"
    if compact in {"porano", "aoano", "/ano", "ano-1", "ano⁻¹"}:
        return "porano"
    return compact


def _parse_fraction_value(value: str) -> Fraction:
    text = value.strip()
    if re.search(r"\d\s+\d", text):
        raise ValueError("arbitrary digit spacing")
    if text.endswith("%"):
        return Fraction(_parse_decimal(text[:-1])) / 100
    if text.count("/") == 1:
        numerator, denominator = text.split("/", 1)
        return Fraction(int(numerator.strip()), int(denominator.strip()))
    return Fraction(_parse_decimal(text))


def _parse_typed_value(value: str, answer_type: str, *, answer_unit: str | None = None,
                       require_unit: bool = False) -> Any:
    if not isinstance(value, str) or re.search(r"\d\s+\d", value):
        raise ValueError("invalid answer text")
    normalized = normalize_classification(value)
    if answer_type == "boolean":
        truth_values = {"true", "verdadeiro", "verdadeira"}
        false_values = {"false", "falso", "falsa"}
        if normalized in truth_values:
            return True
        if normalized in false_values:
            return False
        raise ValueError("invalid boolean")
    if answer_type == "roots":
        parts = re.split(r"\s*(?:,|;|\be\b)\s*", value.strip(), flags=re.IGNORECASE)
        if len(parts) < 2 or any(not part for part in parts):
            raise ValueError("invalid root set")
        return frozenset(_parse_decimal(part) for part in parts)
    if answer_type == "ordered_pair":
        text = value.strip()
        if text.startswith("(") and text.endswith(")"):
            text = text[1:-1].strip()
        parts = text.split(",")
        if len(parts) != 2:
            raise ValueError("invalid ordered pair")
        return tuple(_parse_decimal(part) for part in parts)
    if answer_type == "fraction":
        return _parse_fraction_value(value)
    if answer_type in {"integer", "decimal", "currency", "quantity", "currency_rate"}:
        text = value.strip()
        if answer_type == "integer" and re.fullmatch(r"[A-Za-z]\s*=\s*.+", text):
            text = text.split("=", 1)[1].strip()
        if answer_type in {"quantity", "currency_rate"}:
            if text.startswith("R$"):
                text = text[2:].strip()
            token = _NUMBER_TOKEN.match(text)
            if not token:
                raise ValueError("missing number")
            number = _parse_decimal(token.group(0))
            unit = text[token.end():].strip()
            normalized_unit = _normalized_unit(unit) if unit else ""
            if answer_unit and normalized_unit and normalized_unit != _normalized_unit(answer_unit):
                raise ValueError("incompatible unit")
            if require_unit and (not answer_unit or normalized_unit != _normalized_unit(answer_unit)):
                raise ValueError("required unit missing or incompatible")
        else:
            number = _parse_decimal(text)
        if answer_type == "integer" and number != number.to_integral_value():
            raise ValueError("expected integer")
        return number
    raise ValueError("unknown answer type")


def verify_typed_answer(value: str, expected: str, answer_type: str, *, answer_unit: str | None = None,
                        require_unit: bool = False, tolerance: Decimal = Decimal("0")) -> bool:
    try:
        actual = _parse_typed_value(value, answer_type, answer_unit=answer_unit, require_unit=require_unit)
        target = _parse_typed_value(expected, answer_type, answer_unit=answer_unit, require_unit=False)
        if answer_type in {"integer", "decimal", "currency", "quantity", "currency_rate"}:
            return abs(actual - target) <= tolerance
        return actual == target
    except (ArithmeticError, InvalidOperation, ValueError, TypeError, ZeroDivisionError):
        return False


def normalize_classification(value: Any) -> str | None:
    """Normalize only classificatory text; do not use fuzzy matching for scope."""
    if not isinstance(value, str):
        return None
    return " ".join(unicodedata.normalize("NFC", value).split()).casefold()


def _scope_diagnostics(content: dict[str, Any], reference: Reference) -> dict[str, Any]:
    """Keep bounded scope evidence so a mismatch can be audited without raw payloads."""
    fields: dict[str, Any] = {}
    for name in ("discipline", "subject"):
        received = content.get(name)
        if isinstance(received, str):
            received = " ".join("".join(ch for ch in received if ch.isprintable()).split())[:120]
            received = re.sub(r"(?i)\bbearer\s+\S+", "Bearer [REDACTED]", received)
            received = re.sub(r"\bgsk_[A-Za-z0-9_-]+", "[REDACTED]", received)
            received = re.sub(r"(?i)\b(api[_-]?key\s*[:=]\s*)\S+", r"\1[REDACTED]", received)
        else:
            received = None
        expected = getattr(reference, name)
        fields[name] = {
            "expected": expected,
            "received": received,
            "expected_normalized": normalize_classification(expected),
            "received_normalized": normalize_classification(received),
        }
    return fields


_BR_GROUPED = re.compile(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?\Z")
_US_GROUPED = re.compile(r"\d{1,3}(?:,\d{3})+(?:\.\d+)?\Z")
_SIMPLE_DECIMAL = re.compile(r"\d+(?:[.,]\d+)?\Z")


def _number_candidates(raw: str, *, canonical: bool = False) -> set[Decimal]:
    """Parse a bounded numeric token. Candidate punctuation can have multiple meanings."""
    if canonical:
        if not _SIMPLE_DECIMAL.fullmatch(raw):
            return set()
        try:
            return {Decimal(raw.replace(",", "."))}
        except InvalidOperation:
            return set()
    # A leading zero followed by a dot is a decimal in this corpus; it cannot
    # be a thousands group (e.g. 0.015 is unambiguous, unlike 1.234).
    if re.fullmatch(r"0\.\d+", raw):
        try:
            return {Decimal(raw)}
        except InvalidOperation:
            return set()
    # In Brazilian notation, a leading-zero comma token is fractional, not a
    # thousands group. Keep other three-digit comma forms ambiguous below.
    if re.fullmatch(r"0,\d+", raw):
        try:
            return {Decimal(raw.replace(",", "."))}
        except InvalidOperation:
            return set()
    if _BR_GROUPED.fullmatch(raw):
        grouped = Decimal(raw.replace(".", "").replace(",", "."))
        # A three-digit fractional part can also be a decimal; the registered reference
        # must disambiguate it in math_expression_matches().
        if "," not in raw and re.search(r"\.\d{3}\Z", raw):
            return {grouped, Decimal(raw.replace(",", "."))}
        return {grouped}
    if _US_GROUPED.fullmatch(raw):
        grouped = Decimal(raw.replace(",", ""))
        if "." not in raw and re.fullmatch(r"\d+,\d{3}", raw):
            return {grouped, Decimal(raw.replace(",", "."))}
        return {grouped}
    if not _SIMPLE_DECIMAL.fullmatch(raw):
        return set()
    if "," in raw:
        fractional = raw.rsplit(",", 1)[1]
        # Decimal comma is valid at arbitrary precision when no thousands
        # grouping is present. The grouped forms above remain deliberately
        # ambiguous when punctuation could mean either grouping or decimals.
        raw = raw.replace(",", ".")
    try:
        return {Decimal(raw)}
    except InvalidOperation:
        return set()


_NUMBER_TOKEN = re.compile(
    r"(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?)"
)


def _math_tokens(expression: str) -> list[tuple[str, str]] | None:
    if not isinstance(expression, str) or len(expression) > 512:
        return None
    text = unicodedata.normalize("NFC", expression).strip()
    text = text.replace(r"\times", "*").replace(r"\cdot", "*")
    text = text.replace("×", "*").replace("·", "*").replace("−", "-")
    text = re.sub(r"\^\s*\{\s*([A-Za-z]|\d+)\s*\}", r"^\1", text)
    if "\\" in text or "{" in text or "}" in text:
        return None
    tokens: list[tuple[str, str]] = []
    index = 0
    while index < len(text):
        if text[index].isspace():
            index += 1
            continue
        number = _NUMBER_TOKEN.match(text, index)
        if number:
            tokens.append(("number", number.group(0)))
            index = number.end()
        elif text[index].isalpha():
            end = index + 1
            while end < len(text) and text[end].isalpha():
                end += 1
            tokens.append(("identifier", text[index:end]))
            index = end
        elif text[index] in "+-*/^=()%!;":
            tokens.append(("operator", text[index]))
            index += 1
        else:
            return None
        if len(tokens) > 128:
            return None
    return tokens


def math_expression_matches(
    candidate: str, expected: str, *, allow_result_assignment: bool = False
) -> bool:
    """Match a narrow expression grammar, preserving operators and grouping."""
    actual = _math_tokens(candidate)
    reference = _math_tokens(expected)
    if actual is None or reference is None:
        return False
    if allow_result_assignment and len(actual) >= 3 and actual[:2] == [("identifier", "M"), ("operator", "=")]:
        actual = actual[2:]
    normalized_actual: list[tuple[str, Any]] = []
    normalized_reference: list[tuple[str, Any]] = []

    def normalize(tokens: list[tuple[str, str]], *, canonical: bool) -> list[tuple[str, Any]] | None:
        output: list[tuple[str, Any]] = []
        pos = 0
        while pos < len(tokens):
            kind, value = tokens[pos]
            if kind == "number":
                choices = _number_candidates(value, canonical=canonical)
                is_percent = pos + 1 < len(tokens) and tokens[pos + 1] == ("operator", "%")
                if is_percent:
                    choices = {choice / Decimal(100) for choice in choices}
                    pos += 1
                if not choices:
                    return None
                output.append(("number", choices if not canonical else next(iter(choices))))
            elif kind == "operator" and value == "%":
                return None
            else:
                output.append((kind, value))
            pos += 1
        return output

    normalized_actual = normalize(actual, canonical=False)
    normalized_reference = normalize(reference, canonical=True)
    if normalized_actual is None or normalized_reference is None or len(normalized_actual) != len(normalized_reference):
        return False
    for (actual_kind, actual_value), (expected_kind, expected_value) in zip(normalized_actual, normalized_reference):
        if actual_kind != expected_kind:
            return False
        if actual_kind == "number":
            # The pre-registered reference is the explicit context that can resolve
            # a locale separator; an unmatched interpretation fails closed.
            if expected_value not in actual_value:
                return False
        elif actual_value != expected_value:
            return False
    return True


class _DecimalExpressionParser:
    """Small Decimal-only evaluator. It accepts arithmetic syntax, never Python code."""
    def __init__(self, tokens: list[tuple[str, str]]):
        self.tokens = tokens
        self.index = 0

    def peek(self, value: str | None = None) -> bool:
        return self.index < len(self.tokens) and (value is None or self.tokens[self.index] == ("operator", value))

    def take(self, value: str | None = None) -> tuple[str, str]:
        if not self.peek(value):
            raise ValueError("unexpected token")
        token = self.tokens[self.index]
        self.index += 1
        return token

    def expression(self) -> Decimal:
        result = self.term()
        while self.peek("+") or self.peek("-"):
            operator = self.take()[1]
            right = self.term()
            result = result + right if operator == "+" else result - right
        return result

    def term(self) -> Decimal:
        result = self.power()
        while self.peek("*") or self.peek("/"):
            operator = self.take()[1]
            right = self.power()
            if operator == "/" and right == 0:
                raise ValueError("division by zero")
            result = result * right if operator == "*" else result / right
        return result

    def power(self) -> Decimal:
        result = self.unary()
        while self.peek("!"):
            self.take("!")
            if result != result.to_integral_value() or result < 0 or result > 20:
                raise ValueError("factorial outside supported integer range")
            result = Decimal(factorial(int(result)))
        if self.peek("^"):
            self.take("^")
            exponent = self.unary()
            if exponent != exponent.to_integral_value() or abs(exponent) > 12:
                raise ValueError("unsupported exponent")
            result = result ** int(exponent)
        return result

    def unary(self) -> Decimal:
        if self.peek("+"):
            self.take("+")
            return self.unary()
        if self.peek("-"):
            self.take("-")
            return -self.unary()
        if self.peek("("):
            self.take("(")
            value = self.expression()
            self.take(")")
            return value
        kind, value = self.take()
        if kind != "number":
            raise ValueError("number expected")
        if len(value) > 32:
            raise ValueError("numeric token exceeds the safe bound")
        parsed = _number_candidates(value)
        if len(parsed) != 1:
            # In a Portuguese currency context, an explicitly grouped thousands
            # token is interpreted only when the expression also uses decimal comma.
            br_decimal_present = any(k == "number" and "," in v for k, v in self.tokens)
            if br_decimal_present and _BR_GROUPED.fullmatch(value):
                return Decimal(value.replace(".", "").replace(",", "."))
            raise ValueError("ambiguous number format")
        return next(iter(parsed))


def evaluate_arithmetic_claim(expression: str) -> Decimal | bool | None:
    """Evaluate bounded numeric claims for distractor auditing, or return None if unsupported."""
    tokens = _math_tokens(expression)
    if tokens is None or not tokens or any(kind == "operator" and value == ";" for kind, value in tokens):
        return None
    if len(tokens) >= 3 and tokens[0][0] == "identifier" and tokens[1] == ("operator", "="):
        tokens = tokens[2:]
    if any(kind == "identifier" for kind, _ in tokens):
        return None
    # Percent suffixes are exact arithmetic scaling; unsupported units/currency stay pending.
    normalized: list[tuple[str, str]] = []
    i = 0
    while i < len(tokens):
        kind, value = tokens[i]
        if kind == "number" and i + 1 < len(tokens) and tokens[i + 1] == ("operator", "%"):
            parsed = _number_candidates(value)
            if len(parsed) != 1:
                return None
            normalized.append(("number", str(next(iter(parsed)) / Decimal(100))))
            i += 2
            continue
        if kind == "operator" and value == "%":
            return None
        normalized.append((kind, value))
        i += 1
    # Support standard implicit multiplication in arithmetic notation only.
    expanded: list[tuple[str, str]] = []
    for token in normalized:
        if expanded:
            previous = expanded[-1]
            left_value = previous[0] == "number" or previous == ("operator", ")") or previous == ("operator", "!")
            right_value = token[0] == "number" or token == ("operator", "(")
            if left_value and right_value:
                expanded.append(("operator", "*"))
        expanded.append(token)
    normalized = expanded
    equals = [i for i, token in enumerate(normalized) if token == ("operator", "=")]
    try:
        with localcontext() as context:
            context.prec = 64
            if equals:
                if len(equals) != 1:
                    return None
                split = equals[0]
                left = _DecimalExpressionParser(normalized[:split]).expression()
                right = _DecimalExpressionParser(normalized[split + 1:]).expression()
                if not _parser_consumed_all(normalized[:split]) or not _parser_consumed_all(normalized[split + 1:]):
                    return None
                return left == right
            parser = _DecimalExpressionParser(normalized)
            result = parser.expression()
            if parser.index != len(normalized) or not result.is_finite() or abs(result) > Decimal("1e50"):
                return None
            return result
    except (ArithmeticError, InvalidOperation, ValueError, IndexError):
        return None


def _parser_consumed_all(tokens: list[tuple[str, str]]) -> bool:
    parser = _DecimalExpressionParser(tokens)
    parser.expression()
    return parser.index == len(tokens)


def _parenthetical_math_claims(text: str) -> list[str]:
    claims: list[str] = []
    depth = 0
    start = 0
    for index, char in enumerate(text):
        if char == "(":
            if depth == 0:
                start = index + 1
            depth += 1
        elif char == ")" and depth:
            depth -= 1
            if depth == 0:
                claim = text[start:index].strip()
                if re.search(r"\d", claim) and re.search(r"(?:[+*/^=×·]|\\times|\\cdot)", claim):
                    claims.append(claim)
    # Also inspect explicit equations in ordinary prose, not just parentheses.
    number = r"(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?)"
    atom = rf"-?{number}"
    expression = rf"{atom}(?:\s*[+*/^×·−-]\s*{atom})*"
    equation_pattern = re.compile(
        rf"(?<![A-Za-z0-9+*/^×·−-])({expression})\s*=\s*({expression})"
        r"(?:\s+([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+)*))?"
        r"(?=\s*(?:[).,!?:;]|[A-Za-zÀ-ÿ]|$))"
    )
    for match in equation_pattern.finditer(text):
        claim = match.group(0).strip(" .")
        # A comma after a complete number can be punctuation or a truncated
        # numeric token. Preserve it so the bounded evaluator leaves it pending.
        if match.end() < len(text) and text[match.end()] == ",":
            claim += ","
        claims.append(claim)
    return list(dict.fromkeys(claims))


def _explicit_final_option_claim(explanation: str, letter: str) -> bool:
    text = normalize_classification(explanation) or ""
    label = re.escape(letter.casefold())
    return bool(
        re.search(rf"\b(?:alternativa|op[cç][aã]o)\s*{label}\b.{{0,48}}\b(?:resulta|corresponde|equivale|vale|é)\b", text)
        or re.search(rf"\bresultado\s+(?:final\s+)?(?:da\s+)?(?:alternativa|op[cç][aã]o)\s*{label}\b", text)
    )


def _claim_associated_with_option(explanation: str, letter: str, claim: str) -> bool:
    return _claim_associated_option_letter(explanation, claim) == letter


def _claim_associated_option_letter(explanation: str, claim: str) -> str | None:
    start = explanation.find(claim)
    if start < 0:
        return None
    context = explanation[max(0, start - 96):start]
    boundary = max(context.rfind(mark) for mark in ".!?;")
    if boundary >= 0:
        context = context[boundary + 1:]
    for letter in "ABCDE":
        if _explicit_final_option_claim(context, letter):
            return letter
    return None


def _explicit_option_values(explanation: str) -> list[tuple[str, str]]:
    pattern = re.compile(
        r"\b(?:portanto\s+|logo\s+|assim\s+)?(?:a\s+)?(?:alternativa\s+)?([A-E])\s*"
        r"(?:=|é|vale|corresponde\s+a|resulta\s+em)\s*(?:R\$\s*)?"
        r"(\d[\d.,]*(?:\s*(?:por\s+ano|m/s))?)",
        re.IGNORECASE,
    )
    return [(match.group(1).upper(), match.group(2).strip().rstrip(".,")) for match in pattern.finditer(explanation)]


def _equation_values(claim: str) -> tuple[set[Decimal], set[Decimal], str | None] | None:
    equation = re.fullmatch(
        r"\s*(.*?)\s*=\s*(-?\d[\d.,]*(?:\s*[+*/^×·−-]\s*-?\d[\d.,]*)*)"
        r"(?:\s+([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+)*))?\s*",
        claim,
    )
    if not equation or claim.count("=") != 1:
        return None
    left, right, suffix = equation.group(1), equation.group(2), equation.group(3)
    left_values = _arithmetic_candidates(left)
    right_values = _arithmetic_candidates(right)
    if left_values and right_values:
        return left_values, right_values, suffix
    return None


def _arithmetic_candidates(expression: str) -> set[Decimal]:
    tokens = _math_tokens(expression)
    if not tokens or any(kind == "identifier" for kind, _ in tokens):
        return set()
    choices: list[tuple[Decimal, ...] | None] = []
    for kind, value in tokens:
        candidates = _number_candidates(value) if kind == "number" else None
        choices.append(tuple(sorted(candidates)) if candidates else None)
        if kind == "number" and not candidates:
            return set()
    numeric_slots = [index for index, choice in enumerate(choices) if choice is not None]
    candidate_sets = [choices[index] for index in numeric_slots]
    if not candidate_sets or prod(len(values) for values in candidate_sets) > 32:
        return set()
    results: set[Decimal] = set()
    for combination in product(*candidate_sets):
        replacements = dict(zip(numeric_slots, combination))
        rendered = "".join(
            format(replacements[index], "f") if index in replacements else value
            for index, (_, value) in enumerate(tokens)
        )
        result = evaluate_arithmetic_claim(rendered)
        if isinstance(result, Decimal):
            results.add(result)
    return results


def verify_distractor_calculations(content: dict[str, Any], reference: Reference) -> dict[str, Any]:
    explanations = content.get("distractor_explanations")
    if not isinstance(explanations, dict):
        return {"status": "INSUFFICIENT", "issues": []}
    issues: list[dict[str, str]] = []
    checked: list[dict[str, str]] = []
    unresolved = False
    for letter, explanation in explanations.items():
        if not isinstance(explanation, str):
            return {"status": "INSUFFICIENT", "issues": issues}
        claims = _parenthetical_math_claims(explanation)
        if re.search(
            r"(?:\b\d+\s*[+*/^×·-]\s*[A-Za-z]|\b[A-Za-z]\s*[+*/^×·-]\s*\d+|"
            r"\b\d+\s*[+*/^×·-]\s*\d+\s*=\s*[A-Za-z])",
            explanation,
        ):
            unresolved = True
        if not claims and _explicit_final_option_claim(explanation, letter):
            # A stated option/value relationship without a checkable derivation
            # is not evidence; keep it pending instead of treating it as clean.
            unresolved = True
        for claimed_letter, claimed_value in _explicit_option_values(explanation):
            if claimed_letter not in reference.options:
                unresolved = True
                continue
            try:
                claimed_decimal = _parse_decimal(claimed_value)
                expected_decimal = _parse_decimal(reference.options[claimed_letter])
            except (ValueError, InvalidOperation):
                unresolved = True
                continue
            if claimed_decimal != expected_decimal:
                issues.append({"option": claimed_letter, "claim": claimed_value,
                               "calculated_value": str(claimed_decimal),
                               "expected_option_value": str(expected_decimal),
                               "reason": "explicit_final_claim_does_not_match_option"})
            else:
                checked.append({"option": claimed_letter, "claim": claimed_value,
                                "result": "explicit_option_value_matches"})
        for claim in claims:
            values = _equation_values(claim)
            if values:
                viable_pairs = {(left, right) for left in values[0] for right in values[1] if left == right}
                result: Decimal | bool | None = bool(viable_pairs)
            else:
                viable_pairs = set()
                result = evaluate_arithmetic_claim(claim)
            if result is None:
                return {"status": "INCONSISTENT" if issues else "INSUFFICIENT", "issues": issues, "checked": checked}
            if isinstance(result, bool):
                if not result:
                    checked.append({"option": letter, "claim": claim, "result": "contradictory"})
                    issues.append({"option": letter, "claim": claim, "reason": "equation_is_false"})
                    continue
                if values is None or letter not in reference.options:
                    unresolved = True
                    checked.append({"option": letter, "claim": claim, "result": "arithmetic_true_association_unresolved"})
                    continue
                right_values = {right for _, right in viable_pairs}
                suffix = values[2]
                if suffix:
                    normalized_suffix = normalize_classification(suffix) or ""
                    compatible = (
                        normalized_suffix in {"real", "reais"} and reference.answer_type in {"currency", "currency_rate"}
                    ) or (
                        reference.answer_type == "quantity" and reference.answer_unit
                        and _normalized_unit(normalized_suffix) == _normalized_unit(reference.answer_unit)
                    )
                    if not compatible:
                        unresolved = True
                        checked.append({"option": letter, "claim": claim, "result": "unit_unresolved"})
                        continue
                try:
                    option_value = _parse_decimal(reference.options[letter])
                except (ValueError, InvalidOperation):
                    return {"status": "INCONSISTENT" if issues else "INSUFFICIENT", "issues": issues, "checked": checked}
                associated_letter = _claim_associated_option_letter(explanation, claim)
                if associated_letter and associated_letter != letter:
                    issues.append({"option": letter, "claim": claim,
                                   "reason": "equation_associated_with_different_option"})
                    checked.append({"option": letter, "claim": claim, "result": "option_association_mismatch"})
                elif option_value in right_values and associated_letter == letter:
                    if len(right_values) != 1:
                        unresolved = True
                        checked.append({"option": letter, "claim": claim, "result": "numeric_interpretation_ambiguous"})
                    else:
                        checked.append({"option": letter, "claim": claim, "result": "consistent", "matches_option": "true"})
                elif associated_letter == letter:
                    right_value = next(iter(right_values)) if len(right_values) == 1 else None
                    checked.append({"option": letter, "claim": claim, "result": "final_value_mismatch", "matches_option": "false"})
                    issues.append({
                        "option": letter, "claim": claim, "calculated_value": str(right_value) if right_value is not None else "ambiguous",
                        "expected_option_value": str(option_value), "reason": "equation_not_associated_with_option_value",
                    })
                else:
                    checked.append({
                        "option": letter, "claim": claim, "result": "intermediate_or_unresolved",
                        "matches_option": "not_asserted_as_final",
                    })
                continue
            if letter not in reference.options:
                return {"status": "INCONSISTENT" if issues else "INSUFFICIENT", "issues": issues, "checked": checked}
            try:
                option_value = _parse_decimal(reference.options[letter])
            except (ValueError, InvalidOperation):
                return {"status": "INCONSISTENT" if issues else "INSUFFICIENT", "issues": issues, "checked": checked}
            is_option_value = result == option_value
            checked.append({"option": letter, "claim": claim, "result": str(result), "matches_option": str(is_option_value).lower()})
            if not is_option_value:
                issues.append({
                    "option": letter, "claim": claim, "calculated_value": str(result),
                    "expected_option_value": str(option_value), "reason": "calculation_does_not_match_option",
                })
    status = "INCONSISTENT" if issues else "INSUFFICIENT" if unresolved else "VERIFIED_CLAIMS" if checked else "NO_CHECKABLE_CLAIMS"
    return {"status": status,
            "issues": issues, "checked": checked}


def _parse_decimal(value: str) -> Decimal:
    stripped = value.strip()
    if re.search(r"\d\s+\d", stripped):
        raise ValueError("Arbitrary spaces between digits are unsupported")
    stripped = stripped.replace("−", "-")
    text = re.sub(r"\s+", "", stripped)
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
    diagnostics = evaluate_question(content, reference)
    status = diagnostics["validation_status"]
    return status == "pending_independent_pedagogical_review", status


def evaluate_question(content: dict[str, Any], reference: Reference) -> dict[str, Any]:
    """One diagnostic source shared by the pilot and the full local battery."""
    required = {"discipline", "subject", "data_used", "formula", "substitution", "steps", "result",
                "correct_option", "pedagogical_explanation", "distractor_explanations", "common_errors"}
    if set(content) != required:
        return {"validation_status": "invalid_or_incomplete_schema", "scope_match": False,
                "scope_diagnostics": _scope_diagnostics(content, reference),
                "formula_match": False, "substitution_match": False, "answer_key_match": False,
                "result_match": False, "main_math_correct": False,
                "distractor_calculation_status": "INSUFFICIENT", "distractor_calculation_issues": [],
                "pedagogical_completeness": "INCOMPLETE", "auto_approved": False,
                "publication_eligibility": "BLOCKED"}

    scope_match = (
        normalize_classification(content.get("discipline")) == normalize_classification(reference.discipline)
        and normalize_classification(content.get("subject")) == normalize_classification(reference.subject)
    )
    scope_diagnostics = _scope_diagnostics(content, reference)
    formula_match = math_expression_matches(str(content.get("formula", "")), reference.formula)
    substitution_match = math_expression_matches(
        str(content.get("substitution", "")), reference.substitution, allow_result_assignment=True
    )
    answer_key_match = content.get("correct_option") == reference.correct_option
    result_match = verify_typed_answer(
        str(content.get("result", "")), reference.result, reference.answer_type,
        answer_unit=reference.answer_unit,
        require_unit=reference.answer_type in {"quantity", "currency_rate"},
        tolerance=reference.numeric_tolerance,
    )
    expected_distractors = set(reference.options) - {reference.correct_option}
    explanations = content.get("distractor_explanations")
    reference_options_valid = set(reference.options) == set("ABCDE") and len(set(reference.options.values())) == 5
    data_valid = isinstance(content.get("data_used"), list) and bool(content["data_used"])
    steps_valid = isinstance(content.get("steps"), list) and bool(content["steps"])
    explanation_valid = isinstance(content.get("pedagogical_explanation"), str) and bool(content["pedagogical_explanation"].strip())
    distractor_keys_valid = isinstance(explanations, dict) and set(explanations) == expected_distractors
    distractor_text_valid = distractor_keys_valid and all(isinstance(v, str) and v.strip() for v in explanations.values())
    fields_complete = all((reference_options_valid, data_valid, steps_valid, explanation_valid, distractor_text_valid))
    distractors = verify_distractor_calculations(content, reference)
    main_math_correct = all((scope_match, formula_match, substitution_match, answer_key_match, result_match))
    reasons = []
    if not scope_match:
        reasons.append("scope_mismatch")
    if not reference_options_valid:
        reasons.append("reference_options_invalid")
    if not data_valid:
        reasons.append("missing_or_invalid_data")
    if not answer_key_match:
        reasons.append("answer_key_mismatch")
    if not result_match:
        reasons.append("result_mismatch")
    if not formula_match:
        reasons.append("formula_mismatch")
    if not substitution_match:
        reasons.append("substitution_mismatch")
    if not steps_valid:
        reasons.append("missing_steps")
    if not explanation_valid:
        reasons.append("missing_explanation")
    if not distractor_keys_valid:
        reasons.append("distractor_coverage_mismatch")
    elif not distractor_text_valid:
        reasons.append("missing_distractor_explanation")
    if distractors["status"] == "INCONSISTENT":
        reasons.append("distractor_calculation_mismatch")
    status = reasons[0] if reasons else "pending_independent_pedagogical_review"
    approved_for_publication = not reasons and distractors["status"] in {"VERIFIED_CLAIMS", "NO_CHECKABLE_CLAIMS"}
    return {
        "validation_status": status,
        "validation_issues": reasons,
        "scope_match": scope_match,
        "scope_diagnostics": scope_diagnostics,
        "formula_match": formula_match,
        "substitution_match": substitution_match,
        "answer_key_match": answer_key_match,
        "result_match": result_match,
        "main_math_correct": main_math_correct,
        "distractor_calculation_status": distractors["status"],
        "distractor_calculation_checked": distractors.get("checked", []),
        "distractor_calculation_issues": distractors.get("issues", []),
        "pedagogical_completeness": "FIELDS_PRESENT_UNVERIFIED" if fields_complete else "INCOMPLETE",
        "auto_approved": False,
        "publication_eligibility": "PENDING_INDEPENDENT_REVIEW" if approved_for_publication else "BLOCKED",
    }
