import sys
from pathlib import Path
from unittest.mock import AsyncMock

import httpx
import pytest

# Add backend and root to sys.path
root_dir = Path(__file__).resolve().parent.parent.parent
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(backend_dir))

from mcp_server.tools.syllabus_tool import search_exam_syllabus
from mcp_server.tools.law_tool import get_law_articles
from mcp_server.tools.planner_tool import schedule_study_task
from mcp_server.tools.flashcard_tool import generate_flashcards_tool
from mcp_server.tools.audit_tool import audit_agent_action
from app.services.agent_orchestrator import agent_orchestrator
from app.services.mcp_client import mcp_client


def test_mcp_tools(monkeypatch):
    def catalog_response(url, *, timeout):
        assert url.endswith("/catalog/public-exams")
        return httpx.Response(
            200,
            json=[{"id": "ci-exam", "name": "Concurso sintético", "disciplines_count": 1}],
        )

    monkeypatch.setattr(httpx, "get", catalog_response)
    # 1. Syllabus tool
    s_res = search_exam_syllabus(exam_title="Concurso sintético")
    assert s_res["source"] == "olivio_catalog_live"
    assert s_res["total_matches"] == 1
    assert s_res["exams"][0]["exam_id"] == "ci-exam"
    assert s_res["exams"][0]["disciplines_count"] == 1

    # 2. Law tool
    l_res = get_law_articles("cf88_art37")
    assert l_res["total_matches"] == 1
    assert l_res["articles"][0]["id"] == "cf88_art37"
    assert "Art. 37" in l_res["articles"][0]["text"]
    assert "LIMPE" in l_res["articles"][0]["title"]
    print("✓ MCP get_law_articles OK:", l_res["articles"][0]["title"])

    # 3. Planner tool
    p_res = schedule_study_task(
        title="Simulado de Fixação",
        item_type="simulated_exam",
        target_date="Sábado",
        allocated_minutes=120,
    )
    assert p_res["status"] == "scheduled"
    assert "task-" in p_res["task_id"]
    print("✓ MCP schedule_study_task OK:", p_res["task_id"])

    # 4. Flashcard tool
    f_res = generate_flashcards_tool(
        front="Qual o prazo de validade do concurso público?",
        back="Até 2 anos, prorrogável uma vez por igual período (CF/88, art. 37, III).",
    )
    assert f_res["status"] == "created"
    assert f_res["fsrs_initial_stability"] == 1.0
    print("✓ MCP generate_flashcards_tool OK:", f_res["card_id"])

    # 5. Audit tool
    a_res = audit_agent_action(
        agent_name="Agente Examinador",
        tool_name="generate_flashcards_tool",
        action_type="card_creation",
        details="Flashcard de validade de concurso registrado.",
    )
    assert a_res["status"] == "logged"
    print("✓ MCP audit_agent_action OK:", a_res["audit_id"])


@pytest.mark.asyncio
async def test_agent_orchestrator(monkeypatch):
    audit = AsyncMock(return_value={"status": "logged"})
    monkeypatch.setattr(mcp_client, "call_tool", audit)
    # 1. Consulta com viés de planejamento (deve selecionar Coach)
    r1 = await agent_orchestrator.execute_task("Como devo organizar meu cronograma e rotina de estudos para o TJ-SP?")
    assert r1["agent_id"] == "coach"
    assert r1["tools_count"] >= 1
    print("✓ Orchestrator Coach Selection OK:", r1["agent_name"])

    # 2. Consulta jurídica seleciona Scholar e audita o modo de explicação.
    r2 = await agent_orchestrator.execute_task("Quais são os requisitos do Artigo 37 da Constituição para posse em cargo público?")
    assert r2["agent_id"] == "scholar"
    assert r2["tool_calls"][-1] == {
        "tool": "audit_agent_action",
        "result": {"status": "logged"},
    }
    assert audit.await_args.args[1]["tool_name"] == "explain_and_summarize"

    # 3. Consulta de bancas e pegadinhas (deve selecionar Examiner)
    r3 = await agent_orchestrator.execute_task("Quais as principais pegadinhas da banca Cebraspe em Direito Constitucional?")
    assert r3["agent_id"] == "examiner"
    print("✓ Orchestrator Examiner Selection OK:", r3["agent_name"])
