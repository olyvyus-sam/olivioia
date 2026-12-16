"""Sequential local benchmark runner; outputs are experimental, never official."""
from __future__ import annotations

import asyncio
import json
import statistics
import time
from pathlib import Path
from typing import Any

from .corpus import REFERENCES
from .oracle import compute_corpus_reference, math_expression_matches, verify_numeric_claim, verify_question_shape
from .provider import GroqMathProvider, ProviderFailure


async def run_single_question(provider: GroqMathProvider, output_path: Path) -> dict[str, Any]:
    """Run only the pre-registered MATH-01 compound-interest item; exactly one inference call."""
    reference = REFERENCES[0]
    started = time.monotonic()
    try:
        answer = await provider.generate(reference.prompt)
        structurally_valid, disposition = verify_question_shape(answer.content, reference)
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
                "formula_received": answer.content.get("formula"),
                "formula_match": math_expression_matches(str(answer.content.get("formula", "")), reference.formula),
                "substitution_match": math_expression_matches(str(answer.content.get("substitution", "")), reference.substitution),
                "answer_key_match": answer.content.get("correct_option") == reference.correct_option,
                "result_match": verify_numeric_claim(str(answer.content.get("result", "")), independently_calculated),
                "validation_status": disposition,
                "auto_approved": False,
                "publication_status": (
                    "PENDING_INDEPENDENT_PEDAGOGICAL_REVIEW" if structurally_valid else "REJECTED"
                ),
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
    availability = await provider.check_model()
    rows: list[dict[str, Any]] = []
    for index, reference in enumerate(REFERENCES):
        if index:
            await asyncio.sleep(pacing_seconds)
        started = time.monotonic()
        try:
            answer = await provider.generate(reference.prompt)
            structurally_valid, disposition = verify_question_shape(answer.content, reference)
            rows.append({
                "question_id": reference.question_id, "discipline": reference.discipline,
                "subject": reference.subject, "expected_answer": reference.correct_option,
                "received_answer": answer.content.get("correct_option"),
                "expected_result": reference.result, "received_result": answer.content.get("result"),
                "formula_match": answer.content.get("formula") == reference.formula,
                "oracle_result": disposition,
                "publication_status": "PENDING_INDEPENDENT_PEDAGOGICAL_REVIEW" if structurally_valid else "REJECTED",
                "prompt_tokens": answer.prompt_tokens, "completion_tokens": answer.completion_tokens,
                "latency_ms": answer.latency_ms, "rate_limits": answer.rate_limits,
            })
            if index == 0 and not structurally_valid:
                _write(output_path, availability, rows)
                break
        except ProviderFailure as exc:
            rows.append({
                "question_id": reference.question_id, "discipline": reference.discipline,
                "subject": reference.subject, "oracle_result": exc.code,
                "publication_status": "NOT_APPROVED", "error_message": str(exc),
                "http_status": exc.http_status, "diagnostics": exc.diagnostics,
                "latency_ms": (time.monotonic() - started) * 1000,
            })
            _write(output_path, availability, rows)
            break
        _write(output_path, availability, rows)

    latencies = sorted(row["latency_ms"] for row in rows if row.get("latency_ms") is not None)
    p95 = latencies[min(len(latencies) - 1, int(0.95 * len(latencies)))] if latencies else None
    known = [row for row in rows if "received_answer" in row]
    summary = {
        "questions_attempted": len(rows),
        "gabarito_accuracy": _rate(known, lambda r: r.get("received_answer") == r.get("expected_answer")),
        "numeric_formula_match_rate": _rate(known, lambda r: r.get("formula_match") and r.get("received_result") == r.get("expected_result") and r.get("received_answer") == r.get("expected_answer")),
        "silent_math_errors": sum(r.get("received_answer") == r.get("expected_answer") and not (r.get("formula_match") and r.get("received_result") == r.get("expected_result")) for r in known),
        "pending_independent_review": sum(r.get("publication_status") == "PENDING_INDEPENDENT_PEDAGOGICAL_REVIEW" for r in rows),
        "invalid_or_failed": sum(r.get("publication_status") == "NOT_APPROVED" or r.get("publication_status") == "REJECTED" for r in rows),
        "mean_latency_ms": statistics.mean(latencies) if latencies else None,
        "median_latency_ms": statistics.median(latencies) if latencies else None,
        "p95_latency_ms": p95,
        "observed_prompt_tokens": sum(r.get("prompt_tokens") or 0 for r in rows),
        "observed_completion_tokens": sum(r.get("completion_tokens") or 0 for r in rows),
        "usage_unknown_requests": sum(
            "received_answer" in row and (row.get("prompt_tokens") is None or row.get("completion_tokens") is None)
            for row in rows
        ),
        "api_calls": len(rows) + 1,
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
