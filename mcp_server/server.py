"""Servidor MCP (Model Context Protocol) - Concurso IA

Container dedicado 'concurso-mcp' para fornecimento de ferramentas de alta fidelidade
aos agentes autônomos de estudo, com comunicação restrita à 'concurso-network'.
"""
import json
import logging
from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException, Request, status
from pydantic import BaseModel, Field

from tools.syllabus_tool import search_exam_syllabus
from tools.law_tool import get_law_articles
from tools.planner_tool import schedule_study_task
from tools.flashcard_tool import generate_flashcards_tool
from tools.audit_tool import audit_agent_action

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("concurso_mcp_server")

app = FastAPI(
    title="Concurso MCP Server",
    description="Servidor privado Model Context Protocol para orquestração de agentes de concursos públicos",
    version="1.0.0",
)


# Definição das ferramentas MCP disponíveis
MCP_TOOLS_DEFINITIONS = [
    {
        "name": "search_exam_syllabus",
        "description": "Consulta o conteúdo programático verticalizado e disciplinas cobradas em um concurso.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "exam_title": {"type": "string", "description": "Título do concurso (ex: 'TJ-SP', 'Polícia Federal')"},
                "query": {"type": "string", "description": "Termo opcional de busca dentro do edital (ex: 'Licitações', 'Art. 5º')"},
            },
            "required": ["exam_title"],
        },
    },
    {
        "name": "get_law_articles",
        "description": "Retorna o texto oficial de artigos de lei, constituição ou súmulas para fundamentação estrita sem alucinação.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "law_query": {"type": "string", "description": "Código da lei ou artigo (ex: 'cf88_art5', 'lei14133_art28', 'sumula_vinculante_13')"},
            },
            "required": ["law_query"],
        },
    },
    {
        "name": "schedule_study_task",
        "description": "Agenda um bloco ou tarefa de estudos no cronograma adaptativo do aluno.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Título da tarefa a ser cumprida"},
                "item_type": {"type": "string", "enum": ["theory", "questions", "revision", "simulated_exam"]},
                "target_date": {"type": "string", "description": "Data ou momento da tarefa (ex: 'Hoje', 'Amanhã', '2026-11-20')"},
                "allocated_minutes": {"type": "integer", "description": "Duração em minutos"},
                "discipline_name": {"type": "string", "description": "Nome da disciplina associada"},
            },
            "required": ["title", "item_type", "target_date"],
        },
    },
    {
        "name": "generate_flashcards_tool",
        "description": "Cria e registra novos flashcards no baralho com parâmetros FSRS para memorização.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "front": {"type": "string", "description": "Pergunta ou conceito da frente"},
                "back": {"type": "string", "description": "Resposta clara e precisa do verso"},
                "source_reference": {"type": "string", "description": "Fonte jurídica ou doutrinária"},
            },
            "required": ["front", "back"],
        },
    },
    {
        "name": "audit_agent_action",
        "description": "Registra auditoria de conformidade para uma decisão ou ação tomada por um agente.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "agent_name": {"type": "string", "description": "Nome do agente executor (ex: 'Agente Examinador', 'Agente Orientador')"},
                "tool_name": {"type": "string", "description": "Ferramenta invocada"},
                "action_type": {"type": "string", "description": "Tipo de ação executada"},
                "details": {"type": "string", "description": "Detalhes textuais da operação"},
            },
            "required": ["agent_name", "tool_name", "action_type", "details"],
        },
    },
]


@app.get("/health")
async def health_check():
    """Health check endpoint do serviço MCP interno."""
    return {
        "status": "ok",
        "service": "concurso-mcp",
        "tools_count": len(MCP_TOOLS_DEFINITIONS),
        "protocol": "Model Context Protocol v1.0 (JSON-RPC 2.0)",
    }


@app.get("/mcp/tools")
async def list_tools_http():
    """Endpoint HTTP para consulta rápida de ferramentas."""
    return {"tools": MCP_TOOLS_DEFINITIONS}


@app.post("/mcp")
async def handle_mcp_rpc(request: Request):
    """
    Endpoint principal JSON-RPC 2.0 do Model Context Protocol.
    Processa métodos: initialize, tools/list e tools/call.
    """
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="JSON inválido.")

    req_id = body.get("id")
    method = body.get("method")
    params = body.get("params", {})

    logger.info(f"MCP Request: method='{method}', id={req_id}")

    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": {
                    "tools": {"listChanged": False},
                },
                "serverInfo": {
                    "name": "concurso-mcp",
                    "version": "1.0.0",
                },
            },
        }

    elif method == "tools/list":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "tools": MCP_TOOLS_DEFINITIONS,
            },
        }

    elif method == "tools/call":
        tool_name = params.get("name")
        args = params.get("arguments", {})

        result_content = None
        is_error = False

        try:
            if tool_name == "search_exam_syllabus":
                res = search_exam_syllabus(args.get("exam_title", ""), args.get("query", ""))
            elif tool_name == "get_law_articles":
                res = get_law_articles(args.get("law_query", ""))
            elif tool_name == "schedule_study_task":
                res = schedule_study_task(
                    title=args.get("title", ""),
                    item_type=args.get("item_type", "theory"),
                    target_date=args.get("target_date", "Hoje"),
                    allocated_minutes=args.get("allocated_minutes", 60),
                    discipline_name=args.get("discipline_name", "Geral"),
                )
            elif tool_name == "generate_flashcards_tool":
                res = generate_flashcards_tool(
                    front=args.get("front", ""),
                    back=args.get("back", ""),
                    source_reference=args.get("source_reference", "Agente Especialista MCP"),
                )
            elif tool_name == "audit_agent_action":
                res = audit_agent_action(
                    agent_name=args.get("agent_name", "Agente"),
                    tool_name=args.get("tool_name", "general"),
                    action_type=args.get("action_type", "execution"),
                    details=args.get("details", ""),
                )
            else:
                is_error = True
                res = {"error": f"Ferramenta '{tool_name}' não encontrada no servidor MCP."}

            result_content = [{"type": "text", "text": json.dumps(res, ensure_ascii=False, indent=2)}]

        except Exception as e:
            logger.error(f"Erro ao executar tool '{tool_name}': {e}", exc_info=True)
            is_error = True
            result_content = [{"type": "text", "text": f"Erro interno na execução da ferramenta: {str(e)}"}]

        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "content": result_content,
                "isError": is_error,
            },
        }

    else:
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {
                "code": -32601,
                "message": f"Método '{method}' não suportado pelo servidor MCP.",
            },
        }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
