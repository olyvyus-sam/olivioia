import json
import logging
import os
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)

try:
    import httpx
    HAS_HTTPX = True
except ImportError:
    HAS_HTTPX = False


class MCPClientService:
    def __init__(self, base_url: Optional[str] = None):
        self.base_url = base_url or os.getenv("CONCURSO_MCP_URL", "http://concurso-mcp:8080")
        self.request_id = 1

    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        """
        Executa uma ferramenta no servidor MCP via JSON-RPC 2.0.
        Se o servidor estiver indisponível (ex: teste em ambiente offline), utiliza fallback nativo.
        """
        self.request_id += 1
        rpc_payload = {
            "jsonrpc": "2.0",
            "id": self.request_id,
            "method": "tools/call",
            "params": {
                "name": tool_name,
                "arguments": arguments,
            },
        }

        legacy_enabled = os.getenv("MOY_MCP_LEGACY_FALLBACK_ENABLED", "false").lower() == "true"
        if HAS_HTTPX and legacy_enabled:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    res = await client.post(f"{self.base_url}/mcp", json=rpc_payload)
                    if res.status_code == 200:
                        data = res.json()
                        result = data.get("result", {})
                        content = result.get("content", [])
                        if content and isinstance(content, list):
                            raw_text = content[0].get("text", "{}")
                            try:
                                return json.loads(raw_text)
                            except Exception:
                                return {"raw_text": raw_text}
                        return result
                    else:
                        logger.warning(f"MCP server retornou HTTP {res.status_code}")
            except Exception as e:
                logger.info(f"Container MCP não acessível na rede direta ({e}). Utilizando execução nativa local.")
        else:
            logger.info("httpx não instalado no ambiente do host; utilizando fallback nativo.")

        # Fallback local nativo de alta fidelidade
        return self._local_fallback_tool(tool_name, arguments)

    def _local_fallback_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        """Execução direta em caso de contingência para garantir resiliência máxima."""
        if tool_name == "get_law_articles":
            from mcp_server.tools.law_tool import get_law_articles
            return get_law_articles(arguments.get("law_query", ""))
        elif tool_name == "search_exam_syllabus":
            from mcp_server.tools.syllabus_tool import search_exam_syllabus
            return search_exam_syllabus(arguments.get("exam_title", ""), arguments.get("query", ""))
        elif tool_name == "schedule_study_task":
            from mcp_server.tools.planner_tool import schedule_study_task
            return schedule_study_task(
                title=arguments.get("title", ""),
                item_type=arguments.get("item_type", "theory"),
                target_date=arguments.get("target_date", "Hoje"),
                allocated_minutes=arguments.get("allocated_minutes", 60),
                discipline_name=arguments.get("discipline_name", "Geral"),
            )
        elif tool_name == "generate_flashcards_tool":
            from mcp_server.tools.flashcard_tool import generate_flashcards_tool
            return generate_flashcards_tool(
                front=arguments.get("front", ""),
                back=arguments.get("back", ""),
                source_reference=arguments.get("source_reference", "Agente Especialista MCP"),
            )
        elif tool_name == "audit_agent_action":
            from mcp_server.tools.audit_tool import audit_agent_action
            return audit_agent_action(
                agent_name=arguments.get("agent_name", "Agente"),
                tool_name=arguments.get("tool_name", "local"),
                action_type=arguments.get("action_type", "execution"),
                details=arguments.get("details", ""),
            )
        return {"status": "error", "message": f"Ferramenta {tool_name} não suportada no fallback."}


mcp_client = MCPClientService()
