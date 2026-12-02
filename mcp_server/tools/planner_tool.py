"""MCP Tool: schedule_study_task

Permite ao Agente Orientador agendar blocos de estudo no cronograma do aluno.
"""
from datetime import datetime, timezone
from typing import Any, Dict


def schedule_study_task(
    title: str,
    item_type: str,
    target_date: str,
    allocated_minutes: int = 60,
    discipline_name: str = "Geral",
) -> Dict[str, Any]:
    """
    Agenda um bloco de estudo (teoria, questões, revisão ou simulado) no cronograma adaptativo.
    """
    task_id = f"task-{int(datetime.now(timezone.utc).timestamp())}"
    return {
        "status": "scheduled",
        "task_id": task_id,
        "title": title,
        "item_type": item_type,
        "target_date": target_date,
        "allocated_minutes": allocated_minutes,
        "discipline_name": discipline_name,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
