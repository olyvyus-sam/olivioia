"""
Integração experimental direta com NVIDIA Nemotron 3.5 Lightning 30B-A3B.

Regras de governança:
- Exclusivo de homologação (ENVIRONMENT=staging) e desativado por padrão
  (NVIDIA_LIGHTNING_STAGING_ENABLED=false).
- Restrito ao piloto de resumos e flashcards (task_type in {'summary', 'flashcards'}).
- Credencial lida exclusivamente de os.environ['NVIDIA_API_KEY'] (nunca hardcoded, nunca logada).
- Streaming via AsyncOpenAI reunindo somente choice.delta.content e validando finish_reason == 'stop'.
- Campos internos de raciocínio (reasoning_content, blocos <think>) nunca entram na UI, logs ou materiais salvos.
- Sem alteração do provedor padrão (Gemini) e sem fallback automático silencioso.
"""
from __future__ import annotations

import asyncio
import os
import re
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

from app.core.config import settings
from app.core.log_redact import redact_text

try:
    import httpx
    HAS_HTTPX = True
except ImportError:
    httpx = None  # type: ignore[assignment]
    HAS_HTTPX = False

try:
    from openai import (
        APIConnectionError,
        APIStatusError,
        APITimeoutError,
        AsyncOpenAI,
        AuthenticationError,
        PermissionDeniedError,
        RateLimitError,
    )
    HAS_OPENAI = True
except ImportError:
    class _UnavailableOpenAIError(Exception):
        pass

    AsyncOpenAI = None  # type: ignore[assignment]
    APIConnectionError = _UnavailableOpenAIError  # type: ignore[assignment,misc]
    APIStatusError = _UnavailableOpenAIError  # type: ignore[assignment,misc]
    APITimeoutError = _UnavailableOpenAIError  # type: ignore[assignment,misc]
    AuthenticationError = _UnavailableOpenAIError  # type: ignore[assignment,misc]
    PermissionDeniedError = _UnavailableOpenAIError  # type: ignore[assignment,misc]
    RateLimitError = _UnavailableOpenAIError  # type: ignore[assignment,misc]
    HAS_OPENAI = False

NVIDIA_LIGHTNING_PROVIDER_NAME = "nvidia_lightning"
NVIDIA_LIGHTNING_DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"
NVIDIA_LIGHTNING_DEFAULT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b"
NVIDIA_LIGHTNING_ALLOWED_TASKS = frozenset({"summary", "flashcards"})

_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>", re.IGNORECASE | re.DOTALL)
_UNCLOSED_THINK_RE = re.compile(r"<think>.*$", re.IGNORECASE | re.DOTALL)
_TRUTHY_VALUES = frozenset({"1", "true", "yes", "on"})


class NvidiaLightningError(RuntimeError):
    """Erro controlado do provedor experimental NVIDIA Lightning."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "NVIDIA_LIGHTNING_UNAVAILABLE",
        retryable: bool = True,
        http_status: int = 503,
        user_message: Optional[str] = None,
    ) -> None:
        safe_msg = redact_text(message)
        super().__init__(safe_msg)
        self.code = code
        self.retryable = retryable
        self.http_status = http_status
        self.user_message = user_message or (
            "O provedor experimental de IA está temporariamente indisponível. Tente novamente em instantes."
        )


class NvidiaLightningDisabledError(NvidiaLightningError):
    """Levantada quando o Lightning é solicitado fora de homologação, com flag desligada ou fora do escopo."""

    def __init__(self, message: str) -> None:
        super().__init__(
            message,
            code="EXPERIMENTAL_PROVIDER_DISABLED",
            retryable=False,
            http_status=403,
            user_message="O provedor experimental NVIDIA Lightning está disponível apenas em homologação quando habilitado.",
        )


class NvidiaLightningPrivacyError(NvidiaLightningDisabledError):
    """Levantada quando a barreira de privacidade/proveniência bloqueia envio ao NVIDIA Lightning."""

    def __init__(self, message: str, *, reason: str = "privacy_policy") -> None:
        NvidiaLightningError.__init__(
            self,
            message,
            code="NVIDIA_LIGHTNING_PRIVACY_BLOCKED",
            retryable=False,
            http_status=403,
            user_message=(
                "O provedor experimental NVIDIA Lightning permite apenas fontes oficiais públicas "
                "com origem comprovada e sem dados pessoais."
            ),
        )
        self.reason = reason


class NvidiaLightningAuthError(NvidiaLightningError):
    """Falha de autenticação (chave ausente, 401 ou 403)."""

    def __init__(self, message: str = "Falha de autenticação na API NVIDIA Lightning.") -> None:
        super().__init__(
            message,
            code="NVIDIA_LIGHTNING_AUTH_ERROR",
            retryable=False,
            http_status=503,
            user_message="Não foi possível autenticar no provedor experimental de IA. Contate o administrador da homologação.",
        )


class NvidiaLightningRateLimitError(NvidiaLightningError):
    """Limite de taxa atingido (HTTP 429)."""

    def __init__(self, message: str = "Limite de requisições (429) atingido na API NVIDIA Lightning.") -> None:
        super().__init__(
            message,
            code="NVIDIA_LIGHTNING_RATE_LIMITED",
            retryable=True,
            http_status=503,
            user_message="O provedor experimental de IA atingiu o limite temporário de requisições. Tente novamente em instantes.",
        )


class NvidiaLightningTimeoutError(NvidiaLightningError):
    """Timeout na chamada à API NVIDIA Lightning."""

    def __init__(self, message: str = "Timeout ao aguardar resposta do NVIDIA Lightning.") -> None:
        super().__init__(
            message,
            code="NVIDIA_LIGHTNING_TIMEOUT",
            retryable=True,
            http_status=503,
            user_message="O provedor experimental de IA demorou mais do que o esperado para responder. Tente novamente.",
        )


class NvidiaLightningIncompleteResponseError(NvidiaLightningError):
    """Resposta vazia ou truncada (finish_reason != 'stop')."""

    def __init__(self, message: str = "O Lightning retornou uma resposta vazia ou incompleta.") -> None:
        super().__init__(
            message,
            code="NVIDIA_LIGHTNING_INCOMPLETE_RESPONSE",
            retryable=True,
            http_status=503,
            user_message="O provedor experimental retornou uma resposta incompleta. Nenhum material foi salvo; tente novamente.",
        )


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return bool(default)
    return raw.strip().lower() in _TRUTHY_VALUES


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return float(default)
    try:
        return float(raw.strip())
    except ValueError:
        return float(default)


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return int(default)
    try:
        return int(raw.strip())
    except ValueError:
        return int(default)


def get_current_environment() -> str:
    return (os.getenv("ENVIRONMENT") or getattr(settings, "ENVIRONMENT", "development") or "").strip().lower()


def is_nvidia_lightning_staging_enabled() -> bool:
    if get_current_environment() != "staging":
        return False
    return _env_bool(
        "NVIDIA_LIGHTNING_STAGING_ENABLED",
        getattr(settings, "NVIDIA_LIGHTNING_STAGING_ENABLED", False),
    )


_CPF_FORMATTED_RE = re.compile(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b")
_CPF_LABELED_RE = re.compile(r"(?i)\bcpf\s*[:#-]?\s*\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b")
_RG_LABELED_RE = re.compile(r"(?i)\brg\s*[:#-]?\s*[0-9][0-9A-Za-z.\-]{4,14}\b")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b")
_MOBILE_BR_RE = re.compile(r"(?<!\d)(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?9\d{4}[-\s.]?\d{4}(?!\d)")
_PERSONAL_LABEL_RE = re.compile(
    r"(?i)\b(?:nome\s+completo|endere[çc]o\s+residencial|data\s+de\s+nascimento|telefone\s+pessoal|celular\s+pessoal)\s*:"
)
_PUBLIC_INSTITUTIONAL_EMAIL_SUFFIXES = (
    ".gov.br",
    ".edu.br",
    ".ufrn.br",
    ".usp.br",
    ".unicamp.br",
    ".ufmg.br",
    ".jus.br",
    ".leg.br",
    ".mp.br",
)


def detect_pii_in_text(text: str, *, allow_public_institutional_email: bool = False) -> List[str]:
    """Detecta indícios de dados pessoais (PII) no conteúdo final que sairia do backend."""
    if not text:
        return []
    findings: List[str] = []
    if _CPF_FORMATTED_RE.search(text) or _CPF_LABELED_RE.search(text):
        findings.append("cpf")
    if _RG_LABELED_RE.search(text):
        findings.append("rg")
    if _MOBILE_BR_RE.search(text):
        findings.append("mobile_phone")
    if _PERSONAL_LABEL_RE.search(text):
        findings.append("personal_label")
    for m in _EMAIL_RE.finditer(text):
        domain = m.group(1).lower()
        if allow_public_institutional_email and any(domain.endswith(suf) for suf in _PUBLIC_INSTITUTIONAL_EMAIL_SUFFIXES):
            continue
        findings.append("email")
        break
    return findings


def evaluate_lightning_privacy_gate(
    *,
    task_type: str,
    messages: List[Dict[str, str]],
    source_provenances: Optional[List[Dict[str, Any]]] = None,
    contains_pii: bool = False,
) -> None:
    """
    Barreira fail-closed obrigatória antes de qualquer chamada ao NVIDIA Lightning.

    Permite SOMENTE:
    - ENVIRONMENT=staging com NVIDIA_LIGHTNING_STAGING_ENABLED=true
    - task_type em {'summary', 'flashcards'}
    - source_provenances não vazio onde TODOS os trechos têm origin='official_public',
      verified=True, is_private!=True e document_id preenchido
    - zero PII no conteúdo final das mensagens e contains_pii=False
    """
    assert_nvidia_lightning_allowed(task_type=task_type, contains_pii=False)

    if contains_pii:
        raise NvidiaLightningPrivacyError(
            "Envio ao NVIDIA Lightning bloqueado: contains_pii=True.",
            reason="contains_pii_flag",
        )

    if not source_provenances:
        raise NvidiaLightningPrivacyError(
            "Envio ao NVIDIA Lightning bloqueado: proveniência dos trechos ausente ou não comprovada.",
            reason="missing_provenance",
        )

    origins_seen = set()
    for prov in source_provenances:
        if not isinstance(prov, dict):
            raise NvidiaLightningPrivacyError(
                "Envio ao NVIDIA Lightning bloqueado: metadado de proveniência inválido.",
                reason="invalid_provenance",
            )
        origin = str(prov.get("origin") or "unknown").strip().lower()
        verified = prov.get("verified") is True
        is_private = prov.get("is_private") is True
        doc_id = str(prov.get("document_id") or "").strip()
        origins_seen.add(origin)

        if is_private or origin == "private":
            raise NvidiaLightningPrivacyError(
                "Envio ao NVIDIA Lightning bloqueado: contexto contém material privado.",
                reason="private_material",
            )
        if origin != "official_public" or not verified or not doc_id:
            raise NvidiaLightningPrivacyError(
                f"Envio ao NVIDIA Lightning bloqueado: trecho com origem não comprovada ({origin}, verified={verified}).",
                reason="unverified_or_unknown_origin",
            )

    combined_text = "\n".join(str(m.get("content") or "") for m in messages)
    pii_hits = detect_pii_in_text(combined_text, allow_public_institutional_email=True)
    if pii_hits:
        raise NvidiaLightningPrivacyError(
            f"Envio ao NVIDIA Lightning bloqueado: PII detectado no conteúdo final ({','.join(pii_hits)}).",
            reason="pii_detected_in_outbound_content",
        )


def assert_nvidia_lightning_allowed(*, task_type: str, contains_pii: bool = False) -> None:
    if get_current_environment() != "staging":
        raise NvidiaLightningDisabledError("NVIDIA Lightning é permitido exclusivamente em ENVIRONMENT=staging.")
    if not is_nvidia_lightning_staging_enabled():
        raise NvidiaLightningDisabledError("NVIDIA Lightning está desativado por padrão em homologação.")
    if contains_pii:
        raise NvidiaLightningPrivacyError("NVIDIA Lightning não pode ser usado em fluxos com PII.", reason="contains_pii_flag")
    if task_type not in NVIDIA_LIGHTNING_ALLOWED_TASKS:
        raise NvidiaLightningDisabledError(
            f"NVIDIA Lightning restrito a resumos e flashcards (task_type='{task_type}' não permitido)."
        )


def sanitize_lightning_content(raw_text: str) -> str:
    """Garante que nenhum bloco interno de raciocínio (<think>) vaze no conteúdo final."""
    if not raw_text:
        return ""
    cleaned = _THINK_BLOCK_RE.sub("", raw_text)
    cleaned = _UNCLOSED_THINK_RE.sub("", cleaned)
    return cleaned.strip()


def resolve_lightning_runtime_params(
    *,
    temperature: Optional[float] = None,
    top_p: Optional[float] = None,
    max_tokens: Optional[int] = None,
    enable_thinking: Optional[bool] = None,
    reasoning_budget: Optional[int] = None,
    timeout: Optional[float] = None,
) -> Dict[str, Any]:
    return {
        "base_url": (
            os.getenv("NVIDIA_LIGHTNING_BASE_URL")
            or getattr(settings, "NVIDIA_LIGHTNING_BASE_URL", NVIDIA_LIGHTNING_DEFAULT_BASE_URL)
        ).strip().rstrip("/"),
        "model": (
            os.getenv("NVIDIA_LIGHTNING_MODEL")
            or getattr(settings, "NVIDIA_LIGHTNING_MODEL", NVIDIA_LIGHTNING_DEFAULT_MODEL)
        ).strip(),
        "temperature": (
            float(temperature)
            if temperature is not None
            else _env_float("NVIDIA_LIGHTNING_TEMPERATURE", getattr(settings, "NVIDIA_LIGHTNING_TEMPERATURE", 0.6))
        ),
        "top_p": (
            float(top_p)
            if top_p is not None
            else _env_float("NVIDIA_LIGHTNING_TOP_P", getattr(settings, "NVIDIA_LIGHTNING_TOP_P", 0.95))
        ),
        "max_tokens": (
            int(max_tokens)
            if max_tokens is not None
            else _env_int("NVIDIA_LIGHTNING_MAX_TOKENS", getattr(settings, "NVIDIA_LIGHTNING_MAX_TOKENS", 4096))
        ),
        "enable_thinking": (
            bool(enable_thinking)
            if enable_thinking is not None
            else _env_bool("NVIDIA_LIGHTNING_ENABLE_THINKING", getattr(settings, "NVIDIA_LIGHTNING_ENABLE_THINKING", True))
        ),
        "reasoning_budget": (
            int(reasoning_budget)
            if reasoning_budget is not None
            else _env_int("NVIDIA_LIGHTNING_REASONING_BUDGET", getattr(settings, "NVIDIA_LIGHTNING_REASONING_BUDGET", 2048))
        ),
        "timeout": (
            float(timeout)
            if timeout is not None
            else _env_float("NVIDIA_LIGHTNING_TIMEOUT_SECONDS", getattr(settings, "NVIDIA_LIGHTNING_TIMEOUT_SECONDS", 30.0))
        ),
    }


def _classify_provider_exception(exc: Exception) -> NvidiaLightningError:
    if isinstance(exc, NvidiaLightningError):
        return exc

    status_code = getattr(exc, "status_code", None)
    if status_code is None:
        resp = getattr(exc, "response", None)
        status_code = getattr(resp, "status_code", None)

    if isinstance(exc, (AuthenticationError, PermissionDeniedError)) or status_code in (401, 403):
        return NvidiaLightningAuthError(f"Falha de autenticação NVIDIA Lightning (HTTP {status_code or 401}).")

    if isinstance(exc, RateLimitError) or status_code == 429:
        return NvidiaLightningRateLimitError("Limite de taxa (HTTP 429) na API NVIDIA Lightning.")

    timeout_types = (APITimeoutError, asyncio.TimeoutError, TimeoutError)
    if HAS_HTTPX and httpx is not None:
        timeout_types = timeout_types + (httpx.TimeoutException,)  # type: ignore[assignment]
    if isinstance(exc, timeout_types):
        return NvidiaLightningTimeoutError("Timeout na chamada à API NVIDIA Lightning.")

    if isinstance(exc, APIStatusError) and status_code is not None:
        return NvidiaLightningError(
            f"Erro HTTP {status_code} na API NVIDIA Lightning.",
            code="NVIDIA_LIGHTNING_HTTP_ERROR",
            retryable=status_code >= 500,
            http_status=503,
        )

    if isinstance(exc, APIConnectionError):
        return NvidiaLightningError(
            "Falha de conexão com a API NVIDIA Lightning.",
            code="NVIDIA_LIGHTNING_CONNECTION_ERROR",
            retryable=True,
            http_status=503,
        )

    return NvidiaLightningError(
        f"Erro inesperado no provedor NVIDIA Lightning ({type(exc).__name__}).",
        code="NVIDIA_LIGHTNING_UNAVAILABLE",
        retryable=True,
        http_status=503,
    )


async def generate_with_lightning(
    messages: List[Dict[str, str]],
    *,
    temperature: Optional[float] = None,
    top_p: Optional[float] = None,
    max_tokens: Optional[int] = None,
    enable_thinking: Optional[bool] = None,
    reasoning_budget: Optional[int] = None,
    timeout: Optional[float] = None,
    client_factory: Optional[Callable[..., Any]] = None,
) -> Tuple[str, Dict[str, Any]]:
    """
    Executa chamada streaming assíncrona ao NVIDIA Nemotron 3.5 Lightning 30B-A3B.

    Retorna (content, metadata) com apenas o conteúdo final sanitizado.
    Nunca loga ou retorna NVIDIA_API_KEY nem campos internos de raciocínio.
    """
    api_key = (os.environ.get("NVIDIA_API_KEY") or "").strip()
    if not api_key:
        raise NvidiaLightningAuthError("Variável de ambiente NVIDIA_API_KEY ausente em homologação.")

    if client_factory is None and (not HAS_OPENAI or AsyncOpenAI is None):
        raise NvidiaLightningError(
            "Pacote 'openai' não instalado no ambiente do backend.",
            code="NVIDIA_LIGHTNING_DEPENDENCY_MISSING",
            retryable=False,
            http_status=503,
        )

    params = resolve_lightning_runtime_params(
        temperature=temperature,
        top_p=top_p,
        max_tokens=max_tokens,
        enable_thinking=enable_thinking,
        reasoning_budget=reasoning_budget,
        timeout=timeout,
    )

    factory = client_factory or AsyncOpenAI
    t0 = time.monotonic()
    parts: List[str] = []
    finish_reason: Optional[str] = None
    prompt_tokens = 0
    completion_tokens = 0

    extra_body: Dict[str, Any] = {
        "chat_template_kwargs": {"enable_thinking": params["enable_thinking"]},
        "reasoning_budget": params["reasoning_budget"],
    }

    try:
        async with factory(
            base_url=params["base_url"],
            api_key=api_key,
            timeout=params["timeout"],
            max_retries=0,
        ) as client:
            stream_ctx = await client.chat.completions.create(
                model=params["model"],
                messages=messages,
                temperature=params["temperature"],
                top_p=params["top_p"],
                max_tokens=params["max_tokens"],
                extra_body=extra_body,
                stream=True,
            )
            async with stream_ctx as completion:
                async for chunk in completion:
                    usage = getattr(chunk, "usage", None)
                    if usage is not None:
                        prompt_tokens = int(getattr(usage, "prompt_tokens", 0) or prompt_tokens)
                        completion_tokens = int(getattr(usage, "completion_tokens", 0) or completion_tokens)

                    choices = getattr(chunk, "choices", None)
                    if not choices:
                        continue

                    choice = choices[0]
                    delta = getattr(choice, "delta", None)
                    delta_content = getattr(delta, "content", None) if delta is not None else None
                    if delta_content:
                        parts.append(delta_content)

                    chunk_finish = getattr(choice, "finish_reason", None)
                    if chunk_finish is not None:
                        finish_reason = chunk_finish
    except Exception as exc:
        raise _classify_provider_exception(exc) from exc

    content = sanitize_lightning_content("".join(parts))
    if finish_reason != "stop" or not content:
        raise NvidiaLightningIncompleteResponseError(
            f"O Lightning retornou uma resposta vazia ou incompleta (finish_reason={finish_reason!r})."
        )

    latency_ms = int((time.monotonic() - t0) * 1000)
    metadata: Dict[str, Any] = {
        "provider": NVIDIA_LIGHTNING_PROVIDER_NAME,
        "model": params["model"],
        "finish_reason": finish_reason,
        "latency_ms": latency_ms,
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "params": {
            "temperature": params["temperature"],
            "top_p": params["top_p"],
            "max_tokens": params["max_tokens"],
            "enable_thinking": params["enable_thinking"],
            "reasoning_budget": params["reasoning_budget"],
            "timeout": params["timeout"],
        },
    }
    return content, metadata


async def verify_lightning_auth_minimal(
    *,
    client_factory: Optional[Callable[..., Any]] = None,
) -> Dict[str, Any]:
    """Chamada mínima de validação de autenticação em homologação (sem registrar credenciais)."""
    content, meta = await generate_with_lightning(
        messages=[
            {"role": "system", "content": "Responda apenas com OK."},
            {"role": "user", "content": "Confirme conectividade respondendo apenas OK."},
        ],
        temperature=0.0,
        top_p=0.95,
        max_tokens=32,
        enable_thinking=False,
        reasoning_budget=0,
        timeout=20.0,
        client_factory=client_factory,
    )
    return {
        "ok": True,
        "model": meta["model"],
        "finish_reason": meta["finish_reason"],
        "latency_ms": meta["latency_ms"],
        "response_preview": content[:32],
    }
