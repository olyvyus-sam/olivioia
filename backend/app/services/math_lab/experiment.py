"""Sequential local benchmark runner; outputs are experimental, never official."""
from __future__ import annotations

import asyncio
import json
import re
import statistics
import time
from pathlib import Path
from typing import Any

from .corpus import REFERENCES
from .oracle import compute_corpus_reference, evaluate_question
from .preflight import run_reference_preflight
from .provider import GroqMathProvider, ProviderFailure


def _prompt_for_reference(reference) -> str:
    return (
        "Rótulos de contexto — copie exatamente, sem alterar caixa, acentos ou palavras:\n"
        f"Disciplina: {reference.discipline}\nAssunto: {reference.subject}\n\n"
        f"{reference.prompt}\n\n"
        "Forneça uma explicação para cada alternativa incorreta, sem omitir nem repetir rótulos."
    )


def _safe_model_field(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    text = " ".join("".join(char for char in value if char.isprintable()).split())
    text = re.sub(r"(?i)\bbearer\s+\S+", "Bearer [REDACTED]", text)
    text = re.sub(r"\bgsk_[A-Za-z0-9_-]+", "[REDACTED]", text)
    text = re.sub(r"(?i)\b(api[_-]?key\s*[:=]\s*)\S+", r"\1[REDACTED]", text)
    return text[:240]


def _is_distractor_schema_rejection(exc: ProviderFailure) -> bool:
    if exc.code != "provider_error" or exc.http_status != 400:
        return False
    if exc.diagnostics.get("error_code") != "json_validate_failed":
        return False
    location = " ".join((
        str(exc.diagnostics.get("error_param") or ""),
        str(exc.diagnostics.get("error_message") or ""),
    )).casefold()
    return "distractor_explanations" in location


async def run_single_question(provider: GroqMathProvider, output_path: Path) -> dict[str, Any]:
    """Run only the pre-registered MATH-01 compound-interest item; exactly one inference call."""
    reference = REFERENCES[0]
    started = time.monotonic()
    try:
        answer = await provider.generate(_prompt_for_reference(reference), correct_option=reference.correct_option)
        diagnostics = evaluate_question(answer.content, reference)
        disposition = diagnostics["validation_status"]
        independently_calculated = compute_corpus_reference(reference.question_id)
        result = {
            "experiment": "MATH-01.2-pilot",
            "provider": "GroqCloud",
            "model": answer.model,
            "real_inference_executed": True,
            "questions_attempted": 1,
            "api_inference_calls": 1,
            "question": {
                "id": reference.question_id,
                "discipline": reference.discipline,
                "subject": reference.subject,
                "expected_option": reference.correct_option,
                "received_option": answer.content.get("correct_option"),
                "expected_result": reference.result,
                "independent_calculation": independently_calculated,
                "received_result": answer.content.get("result"),
                "formula_expected": reference.formula,
                "formula_received": _safe_model_field(answer.content.get("formula")),
                "substitution_expected": reference.substitution,
                "substitution_received": _safe_model_field(answer.content.get("substitution")),
                **diagnostics,
                "validation_status": disposition,
                "publication_status": "PENDING_INDEPENDENT_PEDAGOGICAL_REVIEW"
                if diagnostics["publication_eligibility"] != "BLOCKED" else "REJECTED",
                "pedagogical_response": answer.content,
                "prompt_tokens": answer.prompt_tokens,
                "completion_tokens": answer.completion_tokens,
                "total_tokens": (
                    answer.prompt_tokens + answer.completion_tokens
                    if answer.prompt_tokens is not None and answer.completion_tokens is not None else None
                ),
                "latency_ms": answer.latency_ms,
                "inference_rate_limit_headers": answer.rate_limits,
            },
            "notice": "Single experimental inference only; never persisted to the official question bank.",
        }
    except ProviderFailure as exc:
        result = {
            "experiment": "MATH-01.2-pilot", "provider": "GroqCloud", "model": provider.config.model,
            "real_inference_executed": False, "questions_attempted": 1,
            "api_inference_calls": 0 if exc.code in {"budget_exceeded", "provider_blocked", "circuit_open"} else 1,
            "validation_status": exc.code, "auto_approved": False,
            "latency_ms": (time.monotonic() - started) * 1000,
            "http_status": exc.http_status,
            "retry_after_seconds": exc.retry_after,
            "diagnostics": exc.diagnostics,
            "notice": "Provider failure is sanitized; no answer persisted.",
        }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    return result


async def run_experiment(provider: GroqMathProvider, output_path: Path, *, pacing_seconds: int = 60) -> dict[str, Any]:
    if not run_reference_preflight()["passed"]:
        raise ProviderFailure("preflight_failed", "Offline benchmark preflight failed; no provider request was made")
    availability = await provider.check_model()
    rows: list[dict[str, Any]] = []
    stop_condition = "corpus_completed"
    for index, reference in enumerate(REFERENCES):
        if index:
            await asyncio.sleep(pacing_seconds)
        started = time.monotonic()
        try:
            answer = await provider.generate(_prompt_for_reference(reference), correct_option=reference.correct_option)
            diagnostics = evaluate_question(answer.content, reference)
            disposition = diagnostics["validation_status"]
            rows.append({
                "question_id": reference.question_id, "discipline": reference.discipline,
                "subject": reference.subject, "expected_answer": reference.correct_option,
                "received_answer": answer.content.get("correct_option"),
                "expected_result": reference.result, "received_result": answer.content.get("result"),
                "formula_expected": reference.formula,
                "formula_received": _safe_model_field(answer.content.get("formula")),
                "substitution_expected": reference.substitution,
                "substitution_received": _safe_model_field(answer.content.get("substitution")),
                **diagnostics,
                "oracle_result": disposition,
                "content_rejected": diagnostics["publication_eligibility"] == "BLOCKED",
                "inference_request_made": True,
                "publication_status": "PENDING_INDEPENDENT_PEDAGOGICAL_REVIEW"
                if diagnostics["publication_eligibility"] != "BLOCKED" else "REJECTED",
                "prompt_tokens": answer.prompt_tokens, "completion_tokens": answer.completion_tokens,
                "latency_ms": answer.latency_ms, "rate_limits": answer.rate_limits,
            })
        except ProviderFailure as exc:
            no_request_codes = {"budget_exceeded", "provider_blocked", "circuit_open"}
            request_made = exc.code not in no_request_codes
            generation_rejected = _is_distractor_schema_rejection(exc)
            rows.append({
                "question_id": reference.question_id, "discipline": reference.discipline,
                "subject": reference.subject, "oracle_result": exc.code,
                "failure_class": (
                    "generation_rejection" if generation_rejected else
                    "budget_limit" if exc.code == "budget_exceeded" else "operational_failure"
                ),
                "generation_rejected": generation_rejected,
                "inference_request_made": request_made,
                "publication_status": "REJECTED_GENERATION" if generation_rejected else "NOT_APPROVED",
                "publication_eligibility": "BLOCKED",
                "auto_approved": False, "error_message": str(exc),
                "http_status": exc.http_status, "diagnostics": exc.diagnostics,
                "latency_ms": (time.monotonic() - started) * 1000,
            })
            _write(output_path, availability, rows)
            if generation_rejected:
                continue
            stop_condition = "budget_limit" if exc.code == "budget_exceeded" else f"operational_failure:{exc.code}"
            break
        _write(output_path, availability, rows)

    latencies = sorted(row["latency_ms"] for row in rows if row.get("latency_ms") is not None)
    p95 = latencies[min(len(latencies) - 1, int(0.95 * len(latencies)))] if latencies else None
    known = [row for row in rows if "received_answer" in row]
    math_checks = ("formula_match", "substitution_match", "result_match")
    summary = {
        "questions_attempted": len(rows),
        "responses_received": len(known),
        "content_rejections": sum(row.get("content_rejected") is True for row in rows),
        "generation_rejections": sum(row.get("generation_rejected") is True for row in rows),
        "scope_rejections": sum(row.get("scope_match") is False for row in rows if "received_answer" in row),
        "scope_inconclusive": sum(row.get("scope_match") is None for row in rows if "received_answer" in row),
        "scope_match_rate": _rate(known, lambda row: row.get("scope_match") is True),
        "gabarito_accuracy": _rate(known, lambda r: r.get("received_answer") == r.get("expected_answer")),
        "answer_key_match_rate": _rate(known, lambda row: row.get("answer_key_match") is True),
        "formula_match_rate": _rate(known, lambda row: row.get("formula_match") is True),
        "substitution_match_rate": _rate(known, lambda row: row.get("substitution_match") is True),
        "result_match_rate": _rate(known, lambda row: row.get("result_match") is True),
        "numeric_formula_match_rate": _rate(
            known, lambda row: all(row.get(field) is True for field in math_checks)
        ),
        "mathematical_inconsistencies": sum(
            any(row.get(field) is False for field in math_checks)
            or row.get("distractor_calculation_status") == "INCONSISTENT"
            for row in known
        ),
        "mathematical_inconclusive": sum(
            any(row.get(field) is None for field in math_checks)
            or row.get("distractor_calculation_status") == "INSUFFICIENT"
            for row in known
        ),
        "silent_math_errors": sum(
            r.get("received_answer") == r.get("expected_answer")
            and (any(r.get(field) is False for field in math_checks)
                 or r.get("distractor_calculation_status") == "INCONSISTENT")
            for r in known
        ),
        "distractor_calculation_failures": sum(r.get("distractor_calculation_status") == "INCONSISTENT" for r in known),
        "distractor_calculation_inconclusive": sum(r.get("distractor_calculation_status") == "INSUFFICIENT" for r in known),
        "operational_failures": sum(row.get("failure_class") == "operational_failure" for row in rows),
        "budget_limited_attempts": sum(row.get("failure_class") == "budget_limit" for row in rows),
        "pending_independent_review": sum(r.get("publication_status") == "PENDING_INDEPENDENT_PEDAGOGICAL_REVIEW" for r in rows),
        "invalid_or_failed": sum(r.get("publication_status") in {"NOT_APPROVED", "REJECTED", "REJECTED_GENERATION"} for r in rows),
        "mean_latency_ms": statistics.mean(latencies) if latencies else None,
        "median_latency_ms": statistics.median(latencies) if latencies else None,
        "p95_latency_ms": p95,
        "observed_prompt_tokens": sum(r.get("prompt_tokens") or 0 for r in rows),
        "observed_completion_tokens": sum(r.get("completion_tokens") or 0 for r in rows),
        "usage_unknown_requests": sum(
            row.get("inference_request_made") is True
            and (row.get("prompt_tokens") is None or row.get("completion_tokens") is None)
            for row in rows
        ),
        "confirmed_inference_tokens": sum(r.get("prompt_tokens") or 0 for r in rows)
        + sum(r.get("completion_tokens") or 0 for r in rows),
        "confirmed_prompt_tokens": sum(r.get("prompt_tokens") or 0 for r in rows),
        "confirmed_completion_tokens": sum(r.get("completion_tokens") or 0 for r in rows),
        "responses_with_confirmed_usage": sum(
            row.get("prompt_tokens") is not None and row.get("completion_tokens") is not None for row in rows
        ),
        "api_calls": 1 + sum(row.get("inference_request_made") is True for row in rows),
        "stop_condition": stop_condition,
        "metric_definitions": {
            "numeric_formula_match_rate": "fraction of model responses passing formula, substitution, and result checks; excludes scope and answer-key checks",
            "mathematical_inconsistencies": "responses with at least one explicitly false formula, substitution, or result check, or an inconsistent distractor calculation; excludes unknown checks",
            "mathematical_inconclusive": "responses with at least one unavailable check or a distractor claim that cannot be verified by the bounded parser",
            "silent_math_errors": "correct answer key paired with an explicitly false formula/substitution/result check or an inconsistent distractor calculation; excludes inconclusive checks",
            "scope_rejections": "responses blocked because the discipline or subject differs from the authorized reference",
            "distractor_calculation_inconclusive": "responses with at least one distractor calculation not verifiable by the supported parser",
            "usage_unknown_requests": "inference requests made without both provider-confirmed prompt and completion token counts",
            "api_calls": "one model-availability request plus inference requests; failed inference requests without usage are counted separately as usage unknown",
        },
    }
    data = json.loads(output_path.read_text())
    data["summary"] = summary
    output_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return summary


def _rate(rows: list[dict[str, Any]], predicate) -> float | None:
    return sum(predicate(row) for row in rows) / len(rows) if rows else None


def _write(path: Path, availability: dict[str, Any], rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({
        "experiment": "MATH-01", "provider": "GroqCloud", "model": availability.get("model"),
        "availability": availability, "questions": rows,
        "notice": "Experimental only; no official student-bank persistence. Account tier and billing require console verification.",
    }, ensure_ascii=False, indent=2) + "\n")
