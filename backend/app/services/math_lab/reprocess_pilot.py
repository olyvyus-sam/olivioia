"""Offline-only reprocessor for a preserved, sanitized MATH-01 pilot JSON."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from .corpus import REFERENCES
from .oracle import evaluate_question


def reprocess_pilot_file(input_path: Path, output_path: Path) -> dict[str, Any]:
    source = input_path.resolve()
    target = output_path.resolve()
    if source == target:
        raise ValueError("Input evidence is immutable; output must use a different path")
    raw = source.read_bytes()
    original = json.loads(raw)
    question = original.get("question")
    content = question.get("pedagogical_response") if isinstance(question, dict) else None
    if not isinstance(content, dict):
        raise ValueError("Input does not contain a pilot pedagogical_response object")
    question_id = question.get("id")
    reference = next((item for item in REFERENCES if item.question_id == question_id), None)
    if reference is None:
        raise ValueError("Pilot question is not in the independently registered corpus")
    evaluation = evaluate_question(content, reference)
    result = {
        "evidence_type": "offline_reprocessing_no_provider_call",
        "source_file": source.name,
        "source_sha256": hashlib.sha256(raw).hexdigest(),
        "question_id": question_id,
        "model_recorded_in_source": original.get("model"),
        "expected": {
            "subject": reference.subject,
            "formula": reference.formula,
            "substitution": reference.substitution,
            "result": reference.result,
            "correct_option": reference.correct_option,
        },
        "received": {
            "subject": content.get("subject"),
            "formula": content.get("formula"),
            "substitution": content.get("substitution"),
            "result": content.get("result"),
            "correct_option": content.get("correct_option"),
        },
        "evaluation": evaluation,
        "original_evidence_modified": False,
        "network_calls": 0,
    }
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    result = reprocess_pilot_file(args.input, args.output)
    print(json.dumps({"source_sha256": result["source_sha256"], **result["evaluation"]}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
