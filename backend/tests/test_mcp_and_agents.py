import asyncio
import pytest
import sys
from pathlib import Path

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


def test_mcp_tools():
    # 1. Syllabus tool
    s_res = search_exam_syllabus(exam_title="TJ-SP Escrevente", query="Constitucional")
    assert s_res["status"] == "success"
    assert len(s_res["syllabus"]) >= 1
    print("✓ MCP search_exam_syllabus OK:", s_res["syllabus"][0]["discipline"])

    # 2. Law tool
    l_res = get_law_articles("cf88_art37")
    assert l_res["status"] == "success"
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
async def test_agent_orchestrator():
    # 1. Consulta com viés de planejamento (deve selecionar Coach)
    r1 = await agent_orchestrator.execute_task("Como devo organizar meu cronograma e rotina de estudos para o TJ-SP?")
    assert r1["agent_id"] == "coach"
    assert r1["tools_count"] >= 1
    print("✓ Orchestrator Coach Selection OK:", r1["agent_name"])

    # 2. Consulta jurídica sobre artigos de lei (deve selecionar Scholar e acionar get_law_articles)
    r2 = await agent_orchestrator.execute_task("Quais são os requisitos do Artigo 37 da Constituição para posse em cargo público?")
    assert r2["agent_id"] == "scholar"
    has_law_tool = any(t["tool"] == "get_law_articles" for t in r2["tool_calls"])
    assert has_law_tool
    print("✓ Orchestrator Scholar & Law Tool OK:", r2["agent_name"])

    # 3. Consulta de bancas e pegadinhas (deve selecionar Examiner)
    r3 = await agent_orchestrator.execute_task("Quais as principais pegadinhas da banca Cebraspe em Direito Constitucional?")
    assert r3["agent_id"] == "examiner"
    print("✓ Orchestrator Examiner Selection OK:", r3["agent_name"])


if __name__ == "__main__":
    test_mcp_tools()
    asyncio.run(test_agent_orchestrator())
    print("\nTODOS OS TESTES DE MCP E ORQUESTRAÇÃO DE AGENTES PASSARAM COM SUCESSO! 🎯")
