"""MCP Tool: audit_agent_action

Registra auditoria de conformidade para todas as ações executadas pelos agentes.
Garante rastreabilidade e governança estrita.
"""
from datetime import datetime, timezone
import logging
from typing import Any, Dict

logger = logging.getLogger("mcp_audit")


def audit_agent_action(
    agent_name: str,
    tool_name: str,
    action_type: str,
    details: str,
    user_id: str = "system",
) -> Dict[str, Any]:
    """
    Registra um log de auditoria estruturado de execução de ferramenta.
    """
    timestamp = datetime.now(timezone.utc).isoformat()
    entry = {
        "audit_id": f"aud-{int(datetime.now(timezone.utc).timestamp())}",
        "timestamp": timestamp,
        "agent_name": agent_name,
        "tool_name": tool_name,
        "action_type": action_type,
        "user_id": user_id,
        "details": details,
        "status": "logged",
    }
    logger.info(f"[AUDIT] {agent_name} -> {tool_name} ({action_type}): {details}")
    return entry
