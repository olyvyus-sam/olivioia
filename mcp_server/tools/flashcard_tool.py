"""MCP Tool: generate_flashcards_tool

Permite ao Agente Redator ou Agente Examinador registrar novos flashcards FSRS.
"""
from datetime import datetime, timezone
from typing import Any, Dict


def generate_flashcards_tool(
    front: str,
    back: str,
    source_reference: str = "Agente Especialista MCP",
) -> Dict[str, Any]:
    """
    Cria um flashcard com parâmetros iniciais FSRS.
    """
    card_id = f"fc-{int(datetime.now(timezone.utc).timestamp())}"
    return {
        "status": "created",
        "card_id": card_id,
        "front": front,
        "back": back,
        "source_reference": source_reference,
        "fsrs_initial_stability": 1.0,
        "fsrs_initial_difficulty": 5.0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
