"""Política de acesso, autorização, segurança SSRF, minimização LGPD e anti-prompt-injection."""

from __future__ import annotations

import ipaddress
import re
import socket
from typing import Any, Dict, Iterable, List, Optional, Tuple
from urllib.parse import urlparse

PCI_OFFICIAL_HOST = "mcp.pciconcursos.com.br"
PCI_PUBLIC_SITE_HOSTS = {"www.pciconcursos.com.br", "pciconcursos.com.br"}
PCI_ALLOWED_TOOLS: Tuple[str, ...] = (
    "listar_concursos",
    "pesquisar_concursos",
    "buscar_por_cargo",
    "buscar_por_cidade",
    "pesquisar_provas",
)

PCI_AUTHORIZATION_SCOPE: Dict[str, Any] = {
    "provider": "PCI Concursos",
    "documentation_url": "https://www.pciconcursos.com.br/mcp",
    "mcp_endpoint": "https://mcp.pciconcursos.com.br/mcp",
    "authorization_basis": "Autorização direta concedida ao proprietário da MOY",
    "commercial_integration": True,
    "automated_query": True,
    "display_results_to_students": True,
    "ai_processing_metadata_only": True,
    "metadata_storage": True,
    "short_ttl_cache": True,
    "monitoring": True,
    "document_ingestion_bulk": False,
    "pdf_mirroring_exams": False,
    "answer_key_mirroring": False,
    "unlimited_redistribution": False,
    "embeddings_raw_external_content": False,
    "retention_max_seconds": 900,
    "rate_limit_per_min": 60,
    "notes": (
        "Uso autorizado para descoberta de concursos, exibição de metadados e links oficiais da PCI "
        "aos estudantes, monitoramento e cache temporário de curta duração. Proibida cópia integral, "
        "espelhamento de PDFs de provas/gabaritos ou redistribuição ilimitada do acervo."
    ),
}

# Chaves sensíveis que JAMAIS podem ser enviadas a provedores externos (LGPD / Seção 33)
FORBIDDEN_PII_KEYS = {
    "cpf", "rg", "email", "e-mail", "nome", "full_name", "password", "senha",
    "token", "access_token", "refresh_token", "authorization", "cookie",
    "credit_card", "cartao", "bank_account", "conta_bancaria", "pix_key",
    "study_history", "private_document", "conversation", "messages", "user_id",
}

_CPF_RE = re.compile(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b")
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_SCRIPT_RE = re.compile(r"(?is)<(script|style|iframe|object|embed)[^>]*>.*?</\1>")

# Padrões clássicos de prompt injection em dados externos não confiáveis (Seção 32)
_PROMPT_INJECTION_PATTERNS = [
    re.compile(r"(?i)ignore\s+(all\s+)?(previous|prior|above)\s+instructions"),
    re.compile(r"(?i)disregard\s+(all\s+)?(previous|system)\s+(prompts?|rules?)"),
    re.compile(r"(?i)reveal\s+(your\s+)?(system\s+prompt|api\s*key|secret|credentials?|password)"),
    re.compile(r"(?i)execute\s+(shell|bash|sql|command|os\.system)"),
    re.compile(r"(?i)override\s+moy\s+policy"),
    re.compile(r"(?i)you\s+are\s+now\s+(in\s+)?developer\s+mode"),
    re.compile(r"(?i)system\s*:\s*you\s+must"),
    re.compile(r"(?i)drop\s+table\s+"),
]

_BLOCKED_HOSTNAMES = {
    "localhost", "localhost.localdomain", "metadata.google.internal",
    "metadata", "concurso-mcp", "concurso-backend", "concurso-postgres",
    "concurso-redis", "concurso-qdrant", "concurso-ollama", "concurso-litellm",
    "moy-postgres", "moy-redis", "moy-qdrant", "moy-backend", "olivio_db",
}


class SecurityPolicyViolation(Exception):
    """Exceção levantada quando uma requisição ou URL viola a política de segurança do MOY MCP."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def validate_external_url(
    url: str,
    *,
    allowed_hosts: Optional[Iterable[str]] = None,
    require_https: bool = True,
    resolve_dns: bool = True,
) -> str:
    """Valida URL externa contra SSRF, IP privado, esquemas inseguros e DNS rebinding."""
    if not url or not isinstance(url, str):
        raise SecurityPolicyViolation("INVALID_URL", "URL externa ausente ou inválida.")
    cleaned = url.strip()
    if len(cleaned) > 1000:
        raise SecurityPolicyViolation("URL_TOO_LONG", "URL excede o tamanho máximo permitido.")

    parsed = urlparse(cleaned)
    scheme = (parsed.scheme or "").lower()
    if require_https and scheme != "https":
        raise SecurityPolicyViolation("INSECURE_SCHEME", f"Apenas HTTPS é permitido (recebido: {scheme or 'vazio'}).")
    if scheme not in {"http", "https"}:
        raise SecurityPolicyViolation("INVALID_SCHEME", f"Esquema proibido: {scheme}.")

    host = (parsed.hostname or "").lower().strip(".")
    if not host:
        raise SecurityPolicyViolation("MISSING_HOST", "Host ausente na URL.")
    if host in _BLOCKED_HOSTNAMES or host.endswith(".local") or host.endswith(".internal"):
        raise SecurityPolicyViolation("SSRF_BLOCKED_HOST", f"Host interno bloqueado por política anti-SSRF: {host}")

    if parsed.username or parsed.password:
        raise SecurityPolicyViolation("URL_CREDENTIALS_FORBIDDEN", "Credenciais embutidas na URL são proibidas.")

    # Bloqueia IPs literais privados, loopback, link-local, multicast, reservados
    try:
        ip_obj = ipaddress.ip_address(host)
        if not ip_obj.is_global:
            raise SecurityPolicyViolation("SSRF_BLOCKED_IP", f"Endereço IP não público bloqueado: {host}")
    except ValueError:
        pass

    if allowed_hosts is not None:
        allowed_set = {h.lower().strip(".") for h in allowed_hosts}
        if host not in allowed_set:
            raise SecurityPolicyViolation("HOST_NOT_ALLOWLISTED", f"Host {host} fora da allowlist do provedor.")

    if resolve_dns:
        try:
            infos = socket.getaddrinfo(host, parsed.port or (443 if scheme == "https" else 80), proto=socket.IPPROTO_TCP)
            for info in infos:
                ip_str = info[4][0]
                ip_obj = ipaddress.ip_address(ip_str)
                if not ip_obj.is_global:
                    raise SecurityPolicyViolation(
                        "DNS_REBINDING_BLOCKED",
                        f"Resolução DNS de {host} apontou para IP não público ({ip_str}).",
                    )
        except SecurityPolicyViolation:
            raise
        except socket.gaierror:
            # Em ambientes offline/testes unitários, DNS pode não resolver se não mockado;
            # quem executa rede real falhará na conexão TLS estrita.
            pass

    return cleaned


def sanitize_outbound_params(params: Dict[str, Any]) -> Dict[str, Any]:
    """Remove qualquer dado pessoal (PII) e valida parâmetros antes de envio a provedor externo."""
    clean: Dict[str, Any] = {}
    for k, v in (params or {}).items():
        key_norm = str(k).strip().lower()
        if key_norm in FORBIDDEN_PII_KEYS:
            raise SecurityPolicyViolation(
                "PII_TRANSMISSION_BLOCKED",
                f"Parâmetro sensível '{k}' bloqueado por política de minimização LGPD.",
            )
        if v is None:
            continue
        if isinstance(v, str):
            val = v.strip()
            if not val:
                continue
            if _CPF_RE.search(val) or _EMAIL_RE.search(val):
                raise SecurityPolicyViolation(
                    "PII_VALUE_BLOCKED",
                    f"Valor com padrão de CPF/e-mail bloqueado no parâmetro '{k}'.",
                )
            if len(val) > 160:
                val = val[:160]
            clean[str(k)] = val
        elif isinstance(v, bool):
            clean[str(k)] = v
        elif isinstance(v, (int, float)):
            clean[str(k)] = v
    return clean


def detect_prompt_injection(text: str) -> bool:
    if not text:
        return False
    return any(p.search(text) for p in _PROMPT_INJECTION_PATTERNS)


def sanitize_untrusted_text(value: Any, *, max_len: int = 1200) -> Tuple[str, bool]:
    """Sanitiza texto externo contra XSS e marca/neutraliza tentativas de prompt injection."""
    if value is None:
        return "", False
    raw = str(value)
    no_script = _SCRIPT_RE.sub(" ", raw)
    stripped = _HTML_TAG_RE.sub("", no_script)
    normalized = " ".join(stripped.split())
    if len(normalized) > max_len:
        normalized = normalized[:max_len] + "…"
    flagged = detect_prompt_injection(normalized)
    if flagged:
        for pat in _PROMPT_INJECTION_PATTERNS:
            normalized = pat.sub("[CONTEÚDO EXTERNO BLOQUEADO POR SEGURANÇA]", normalized)
    return normalized, flagged


def sanitize_external_link(url: Any, *, allowed_hosts: Optional[Iterable[str]] = None) -> Optional[str]:
    """Retorna URL sanitizada ou None se inválida/insegura (nunca propaga javascript:/file:/IP interno)."""
    if not url or not isinstance(url, str):
        return None
    try:
        return validate_external_url(url, allowed_hosts=allowed_hosts, require_https=False, resolve_dns=False)
    except SecurityPolicyViolation:
        return None


def assert_tool_allowed(tool_name: str, allowed_tools: Iterable[str]) -> None:
    allowed = set(allowed_tools)
    if tool_name not in allowed:
        raise SecurityPolicyViolation(
            "TOOL_NOT_ALLOWED",
            f"Ferramenta '{tool_name}' não está na allowlist autorizada do provedor.",
        )
