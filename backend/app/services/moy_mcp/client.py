"""Cliente MCP canônico (Streamable HTTP JSON-RPC 2.0) com TLS estrito e proteção anti-SSRF."""

from __future__ import annotations

import asyncio
import json
import logging
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import httpx

from app.services.moy_mcp.access_policy import SecurityPolicyViolation, validate_external_url

logger = logging.getLogger(__name__)

MCP_PROTOCOL_VERSION = "2025-06-18"
MAX_RESPONSE_BYTES = 2 * 1024 * 1024  # 2 MiB teto de segurança contra payload abusivo


class McpClientError(RuntimeError):
    def __init__(
        self,
        code: str,
        message: str,
        *,
        http_status: Optional[int] = None,
        retryable: bool = False,
    ):
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status
        self.retryable = retryable


@dataclass
class McpRpcResponse:
    result: Dict[str, Any]
    http_status: int
    latency_ms: float
    protocol_version: Optional[str] = None


class StreamableHttpMcpClient:
    """Cliente oficial MCP Streamable HTTP (JSON-RPC 2.0) para servidores externos."""

    def __init__(
        self,
        endpoint_url: str,
        *,
        allowed_hosts: Optional[List[str]] = None,
        timeout_seconds: float = 12.0,
        max_retries: int = 1,
        client_name: str = "moy-mcp-intelligence-gateway",
        client_version: str = "1.0.0",
        transport: Optional[httpx.AsyncBaseTransport] = None,
    ) -> None:
        self.endpoint_url = endpoint_url
        self.allowed_hosts = allowed_hosts
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries
        self.client_name = client_name
        self.client_version = client_version
        self._transport = transport
        self._req_counter = 0

    def _next_id(self) -> int:
        self._req_counter += 1
        return self._req_counter

    async def _rpc_call(self, method: str, params: Dict[str, Any]) -> McpRpcResponse:
        # Valida URL contra SSRF/DNS rebinding antes de toda chamada externa
        resolve_dns = self._transport is None
        safe_url = validate_external_url(
            self.endpoint_url,
            allowed_hosts=self.allowed_hosts,
            require_https=True,
            resolve_dns=resolve_dns,
        )

        payload = {
            "jsonrpc": "2.0",
            "id": self._next_id(),
            "method": method,
            "params": params,
        }
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
            "User-Agent": f"{self.client_name}/{self.client_version} (+https://moy.ia.br)",
        }

        last_err: Optional[Exception] = None
        for attempt in range(self.max_retries + 1):
            t0 = time.perf_counter()
            try:
                async with httpx.AsyncClient(
                    timeout=self.timeout_seconds,
                    verify=True,
                    follow_redirects=False,  # Bloqueia redirecionamentos inseguros / SSRF redirect
                    transport=self._transport,
                ) as client:
                    resp = await client.post(safe_url, json=payload, headers=headers)
                    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

                    if resp.status_code in (301, 302, 303, 307, 308):
                        raise McpClientError(
                            "UNSAFE_REDIRECT_BLOCKED",
                            f"Redirecionamento HTTP {resp.status_code} bloqueado por política de segurança.",
                            http_status=resp.status_code,
                            retryable=False,
                        )
                    if resp.status_code == 429:
                        raise McpClientError(
                            "RATE_LIMITED_UPSTREAM",
                            "Provedor MCP retornou HTTP 429 (Too Many Requests).",
                            http_status=429,
                            retryable=False,
                        )
                    if resp.status_code >= 500:
                        raise McpClientError(
                            "UPSTREAM_5XX",
                            f"Provedor MCP retornou erro HTTP {resp.status_code}.",
                            http_status=resp.status_code,
                            retryable=True,
                        )
                    if resp.status_code != 200:
                        raise McpClientError(
                            "UPSTREAM_HTTP_ERROR",
                            f"Provedor MCP retornou HTTP inesperado {resp.status_code}.",
                            http_status=resp.status_code,
                            retryable=False,
                        )

                    raw_bytes = resp.content
                    if len(raw_bytes) > MAX_RESPONSE_BYTES:
                        raise McpClientError(
                            "PAYLOAD_TOO_LARGE",
                            f"Resposta MCP excede limite de {MAX_RESPONSE_BYTES} bytes.",
                            http_status=resp.status_code,
                            retryable=False,
                        )

                    data = self._parse_mcp_body(resp.headers.get("content-type", ""), raw_bytes)
                    if not isinstance(data, dict):
                        raise McpClientError(
                            "MALFORMED_JSONRPC",
                            "Resposta MCP não é um objeto JSON-RPC 2.0 válido.",
                            http_status=resp.status_code,
                            retryable=False,
                        )
                    if "error" in data and data["error"]:
                        err_obj = data["error"]
                        msg = err_obj.get("message", "Erro JSON-RPC") if isinstance(err_obj, dict) else str(err_obj)
                        raise McpClientError(
                            "JSONRPC_ERROR",
                            msg,
                            http_status=resp.status_code,
                            retryable=False,
                        )
                    result = data.get("result")
                    if not isinstance(result, dict):
                        raise McpClientError(
                            "MISSING_RESULT",
                            "Resposta JSON-RPC sem campo 'result' válido.",
                            http_status=resp.status_code,
                            retryable=False,
                        )
                    return McpRpcResponse(
                        result=result,
                        http_status=resp.status_code,
                        latency_ms=latency_ms,
                        protocol_version=result.get("protocolVersion"),
                    )
            except (SecurityPolicyViolation, McpClientError) as exc:
                last_err = exc
                if isinstance(exc, McpClientError) and exc.retryable and attempt < self.max_retries:
                    await asyncio.sleep(0.35 * (attempt + 1))
                    continue
                raise
            except httpx.TimeoutException as exc:
                last_err = McpClientError(
                    "TIMEOUT",
                    f"Timeout ({self.timeout_seconds}s) na comunicação com MCP externo.",
                    retryable=True,
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(0.35 * (attempt + 1))
                    continue
                raise last_err from exc
            except httpx.HTTPError as exc:
                last_err = McpClientError(
                    "CONNECT_ERROR",
                    f"Falha de transporte HTTPS ao conectar ao MCP externo: {type(exc).__name__}",
                    retryable=True,
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(0.35 * (attempt + 1))
                    continue
                raise last_err from exc

        raise McpClientError("UNKNOWN_MCP_ERROR", str(last_err or "Erro desconhecido"))

    @staticmethod
    def _parse_mcp_body(content_type: str, raw_bytes: bytes) -> Dict[str, Any]:
        text = raw_bytes.decode("utf-8", errors="replace").strip()
        if not text:
            raise McpClientError("EMPTY_RESPONSE", "Resposta vazia do servidor MCP.")
        if "text/event-stream" in (content_type or "").lower():
            # Extrai último evento 'data: {...}' conforme Streamable HTTP SSE
            events = []
            for line in text.splitlines():
                if line.startswith("data:"):
                    chunk = line[5:].strip()
                    if chunk:
                        events.append(chunk)
            if not events:
                raise McpClientError("MALFORMED_SSE", "Stream SSE sem payload JSON-RPC.")
            text = events[-1]
        try:
            return json.loads(text)
        except json.JSONDecodeError as exc:
            raise McpClientError("TRUNCATED_OR_INVALID_JSON", f"JSON inválido/truncado: {exc}") from exc

    async def initialize(self) -> McpRpcResponse:
        return await self._rpc_call(
            "initialize",
            {
                "protocolVersion": MCP_PROTOCOL_VERSION,
                "capabilities": {},
                "clientInfo": {"name": self.client_name, "version": self.client_version},
            },
        )

    async def list_tools(self) -> McpRpcResponse:
        return await self._rpc_call("tools/list", {})

    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> McpRpcResponse:
        return await self._rpc_call(
            "tools/call",
            {"name": tool_name, "arguments": arguments},
        )
