"""Cliente isolado do piloto NVIDIA Nemotron 3.5 Parse (exclusivo homologação).

Regras rígidas de segurança e operação:
- Exclusivo para ENVIRONMENT=staging com NVIDIA_PARSE_STAGING_ENABLED=true (desativado por padrão).
- Extrator complementar: o extrator atual (pypdf) é sempre a primeira opção; o Parse só é
  acionado em páginas com sinais verificáveis de extração insuficiente.
- Credencial lida exclusivamente de os.environ['NVIDIA_API_KEY'] (nunca hardcoded, nunca logada).
- Cabeçalhos, bytes da imagem e conteúdo bruto nunca são gravados em logs.
- Barreira fail-closed obrigatória: autoriza somente páginas de documentos oficiais públicos
  com origem comprovada e sem dados pessoais (PII). Bloqueia material privado, origem
  desconhecida e casos inconclusivos com zero chamadas externas.
- Em qualquer falha (vazio, truncamento, 401/403, 429, timeout, indisponibilidade), preserva
  o material já extraído e sinaliza a página como pendente de validação (nunca valida
  automaticamente campos provenientes de extração incompleta).
"""
from __future__ import annotations

import asyncio
import io
import json
import logging
import os
import re
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Awaitable, Callable, Dict, List, Optional, Sequence, Tuple
from urllib.parse import urlparse

import httpx

from app.core.config import settings
from app.core.log_redact import redact_text
from app.services.nvidia_lightning_client import (
    detect_pii_in_text,
    get_current_environment,
)

logger = logging.getLogger(__name__)

NVIDIA_PARSE_DEFAULT_URL = (
    "https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse"
)
NVIDIA_PARSE_ALLOWED_MIME_TYPES = frozenset({"image/png", "image/jpeg"})
_TRUTHY_VALUES = frozenset({"1", "true", "yes", "on"})

_PUBLIC_OFFICIAL_HOST_SUFFIXES = (
    ".gov.br",
    ".edu.br",
    ".ufrn.br",
    ".usp.br",
    ".unicamp.br",
    ".ufmg.br",
    ".ufpe.br",
    ".ufrj.br",
    ".unb.br",
    ".jus.br",
    ".leg.br",
    ".mp.br",
    ".def.br",
    ".org.br",
)

_PUBLIC_OFFICIAL_CATEGORIES = frozenset({
    "EDITAL_PRINCIPAL",
    "EDITAL_COMPLEMENTAR",
    "RETIFICACAO",
    "PROGRAMA_PROVA",
    "ANEXO_OFICIAL",
})


class NvidiaParseError(RuntimeError):
    """Erro controlado do extrator complementar NVIDIA Nemotron 3.5 Parse."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "NVIDIA_PARSE_UNAVAILABLE",
        retryable: bool = False,
        http_status: Optional[int] = None,
    ) -> None:
        super().__init__(redact_text(message))
        self.code = code
        self.retryable = retryable
        self.http_status = http_status


class NvidiaParseDisabledError(NvidiaParseError):
    def __init__(self, message: str) -> None:
        super().__init__(message, code="NVIDIA_PARSE_DISABLED", retryable=False, http_status=403)


class NvidiaParsePrivacyError(NvidiaParseError):
    def __init__(self, message: str, *, reason: str = "privacy_policy") -> None:
        super().__init__(message, code="NVIDIA_PARSE_PRIVACY_BLOCKED", retryable=False, http_status=403)
        self.reason = reason


class NvidiaParseAuthError(NvidiaParseError):
    def __init__(self, message: str, *, http_status: Optional[int] = 401) -> None:
        super().__init__(message, code="NVIDIA_PARSE_AUTH_ERROR", retryable=False, http_status=http_status)


class NvidiaParseRateLimitError(NvidiaParseError):
    def __init__(self, message: str = "Limite de requisições (429) atingido no NVIDIA Parse.") -> None:
        super().__init__(message, code="NVIDIA_PARSE_RATE_LIMITED", retryable=True, http_status=429)


class NvidiaParseTimeoutError(NvidiaParseError):
    def __init__(self, message: str = "Timeout na chamada ao NVIDIA Parse.") -> None:
        super().__init__(message, code="NVIDIA_PARSE_TIMEOUT", retryable=True, http_status=504)


class NvidiaParseIncompleteResponseError(NvidiaParseError):
    def __init__(self, message: str, *, truncated: bool = False) -> None:
        super().__init__(
            message,
            code="NVIDIA_PARSE_TRUNCATED" if truncated else "NVIDIA_PARSE_EMPTY_RESPONSE",
            retryable=False,
            http_status=502,
        )
        self.truncated = truncated


@dataclass
class PageInsufficiencyAssessment:
    page_number: int
    insufficient: bool
    reasons: List[str] = field(default_factory=list)
    char_count: int = 0
    line_count: int = 0
    short_line_ratio: float = 0.0
    has_table_signals: bool = False
    has_markdown_table: bool = False


@dataclass
class ParsePageCallResult:
    content: str
    latency_ms: float
    truncated: bool = False
    finish_reason: Optional[str] = None
    usage: Dict[str, Any] = field(default_factory=dict)
    raw_metadata_keys: List[str] = field(default_factory=list)


@dataclass
class PageExtractionEvidence:
    page_number: int
    extractor: str  # 'pypdf', 'pypdf+tesseract', 'nvidia_nemotron_parse'
    extraction_status: str  # 'extracted', 'pending_validation', 'fallback_preserved'
    document_id: Optional[str] = None
    source_url: Optional[str] = None
    notice_version: Optional[int] = None
    insufficiency_reasons: List[str] = field(default_factory=list)
    parse_attempted: bool = False
    parse_succeeded: bool = False
    parse_blocked_reason: Optional[str] = None
    parse_error_code: Optional[str] = None
    truncated: bool = False
    latency_ms: Optional[float] = None
    char_count: int = 0

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class StructuredVacancyRow:
    page_number: int
    cargo: str
    area: str
    unidade: str
    carga_horaria: str
    vagas_raw: str
    vacancies_direct: Optional[int]
    vacancy_kind: str  # 'numeric', 'zero', 'cr', 'numeric_plus_cr', 'empty', 'illegible'
    vacancies_cr: bool
    needs_manual_validation: bool = False
    source_url: Optional[str] = None
    notice_version: Optional[int] = None
    document_id: Optional[str] = None


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return bool(default)
    return raw.strip().lower() in _TRUTHY_VALUES


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None:
        return int(default)
    try:
        return int(raw.strip())
    except ValueError:
        return int(default)


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None:
        return float(default)
    try:
        return float(raw.strip())
    except ValueError:
        return float(default)


def is_nvidia_parse_staging_enabled() -> bool:
    if get_current_environment() != "staging":
        return False
    return _env_bool(
        "NVIDIA_PARSE_STAGING_ENABLED",
        getattr(settings, "NVIDIA_PARSE_STAGING_ENABLED", False),
    )


def resolve_parse_runtime_params() -> Dict[str, Any]:
    mime = (
        os.getenv("NVIDIA_PARSE_IMAGE_FORMAT")
        or getattr(settings, "NVIDIA_PARSE_IMAGE_FORMAT", "image/png")
        or "image/png"
    ).strip().lower()
    if mime not in NVIDIA_PARSE_ALLOWED_MIME_TYPES:
        mime = "image/png"
    return {
        "url": (
            os.getenv("NVIDIA_PARSE_URL")
            or getattr(settings, "NVIDIA_PARSE_URL", NVIDIA_PARSE_DEFAULT_URL)
        ).strip(),
        "max_output_tokens": max(
            128,
            _env_int("NVIDIA_PARSE_MAX_OUTPUT_TOKENS", getattr(settings, "NVIDIA_PARSE_MAX_OUTPUT_TOKENS", 1024)),
        ),
        "connect_timeout": max(
            1.0,
            _env_float(
                "NVIDIA_PARSE_CONNECT_TIMEOUT_SECONDS",
                getattr(settings, "NVIDIA_PARSE_CONNECT_TIMEOUT_SECONDS", 5.0),
            ),
        ),
        "read_timeout": max(
            5.0,
            _env_float(
                "NVIDIA_PARSE_READ_TIMEOUT_SECONDS",
                getattr(settings, "NVIDIA_PARSE_READ_TIMEOUT_SECONDS", 30.0),
            ),
        ),
        "max_pages_per_document": max(
            1,
            _env_int(
                "NVIDIA_PARSE_MAX_PAGES_PER_DOCUMENT",
                getattr(settings, "NVIDIA_PARSE_MAX_PAGES_PER_DOCUMENT", 12),
            ),
        ),
        "max_concurrency": max(
            1,
            _env_int(
                "NVIDIA_PARSE_MAX_CONCURRENCY",
                getattr(settings, "NVIDIA_PARSE_MAX_CONCURRENCY", 2),
            ),
        ),
        "max_retries": max(
            0,
            _env_int("NVIDIA_PARSE_MAX_RETRIES", getattr(settings, "NVIDIA_PARSE_MAX_RETRIES", 1)),
        ),
        "render_dpi": max(
            72,
            min(300, _env_int("NVIDIA_PARSE_RENDER_DPI", getattr(settings, "NVIDIA_PARSE_RENDER_DPI", 150))),
        ),
        "image_format": mime,
    }


def is_official_public_url(url: Optional[str]) -> bool:
    if not url or not isinstance(url, str):
        return False
    try:
        parsed = urlparse(url.strip())
    except Exception:
        return False
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        return False
    host = parsed.hostname.lower().strip(".")
    if host in {"localhost", "127.0.0.1", "0.0.0.0"}:
        return False
    return any(host == suf.lstrip(".") or host.endswith(suf) for suf in _PUBLIC_OFFICIAL_HOST_SUFFIXES)


def evaluate_parse_privacy_gate(
    *,
    provenance: Optional[Dict[str, Any]],
    pre_extracted_text: str = "",
) -> None:
    """Barreira fail-closed obrigatória antes de enviar qualquer página à NVIDIA."""
    if get_current_environment() != "staging":
        raise NvidiaParseDisabledError("NVIDIA Parse é permitido exclusivamente em ENVIRONMENT=staging.")
    if not is_nvidia_parse_staging_enabled():
        raise NvidiaParseDisabledError("NVIDIA Parse está desativado por padrão em homologação.")

    if not isinstance(provenance, dict) or not provenance:
        raise NvidiaParsePrivacyError(
            "Envio ao NVIDIA Parse bloqueado: proveniência do documento ausente.",
            reason="missing_provenance",
        )

    origin = str(provenance.get("origin") or "unknown").strip().lower()
    verified = provenance.get("verified") is True
    is_private = provenance.get("is_private") is True
    contains_pii = provenance.get("contains_pii") is True
    source_url = str(provenance.get("source_url") or "").strip()
    doc_id = str(provenance.get("document_id") or provenance.get("document_sha256") or "").strip()
    doc_category = str(provenance.get("doc_category") or "").strip().upper()
    verification_status = str(provenance.get("verification_status") or "").strip().lower()

    if contains_pii:
        raise NvidiaParsePrivacyError(
            "Envio ao NVIDIA Parse bloqueado: sinalização de dados pessoais (contains_pii=True).",
            reason="contains_pii_flag",
        )
    if is_private or origin == "private" or doc_category == "MATERIAL_ESTUDO":
        raise NvidiaParsePrivacyError(
            "Envio ao NVIDIA Parse bloqueado: material privado não pode ser enviado à API externa.",
            reason="private_material",
        )
    if verification_status == "inconclusive" or provenance.get("privacy_check_inconclusive") is True:
        raise NvidiaParsePrivacyError(
            "Envio ao NVIDIA Parse bloqueado: verificação de privacidade/proveniência inconclusiva.",
            reason="inconclusive_verification",
        )
    if origin != "official_public" or not verified or not doc_id:
        raise NvidiaParsePrivacyError(
            "Envio ao NVIDIA Parse bloqueado: origem pública oficial não comprovada.",
            reason="unverified_or_unknown_origin",
        )
    if not is_official_public_url(source_url):
        raise NvidiaParsePrivacyError(
            "Envio ao NVIDIA Parse bloqueado: URL oficial pública HTTPS ausente ou não autorizada.",
            reason="unverified_source_url",
        )

    # Verifica dados pessoais no conteúdo já extraído ou nos metadados do documento
    text_to_scan = pre_extracted_text or ""
    pii_hits = detect_pii_in_text(text_to_scan, allow_public_institutional_email=True)
    if pii_hits:
        raise NvidiaParsePrivacyError(
            f"Envio ao NVIDIA Parse bloqueado: PII detectado no conteúdo da página ({','.join(pii_hits)}).",
            reason="pii_detected_in_page_content",
        )

    # Para páginas completamente sem texto (digitalizadas), exige classificação explícita
    # de categoria oficial pública de edital para evitar envio inconclusivo de imagem desconhecida.
    if len(text_to_scan.strip()) < 20:
        if doc_category and doc_category not in _PUBLIC_OFFICIAL_CATEGORIES:
            raise NvidiaParsePrivacyError(
                "Envio ao NVIDIA Parse bloqueado: página sem texto em categoria não autorizada.",
                reason="inconclusive_scanned_document_category",
            )
        if not doc_category and provenance.get("pii_screened_public_notice") is not True:
            raise NvidiaParsePrivacyError(
                "Envio ao NVIDIA Parse bloqueado: página digitalizada sem confirmação de categoria oficial pública.",
                reason="inconclusive_scanned_provenance",
            )


_TABLE_HEADER_RE = re.compile(
    r"(?i)\b(?:unidade\s+de\s+lota[çc][ãa]o|disciplina/[áa]rea|regime\s+de\s+trabalho|carga\s+hor[áa]ria|titula[çc][ãa]o\s*/\s*requisitos|quadro\s+de\s+vagas|tabela\s+de\s+vagas|qtd\.?\s+de\s+admiss[õo]es|cadastro\s+utilizado)\b"
)
_TABLE_ROW_METRIC_RE = re.compile(
    r"(?i)(?:\b\d{2}h\b|\bDE\b|\bCR\b|\b0?\d\s+(?:vaga|vagas)\b|\b(?:gradua[çc][ãa]o|p[óo]s-gradua[çc][ãa]o|resid[êe]ncia|especializa[çc][ãa]o|doutorado|mestrado)\b)"
)
_CID_ARTIFACT_RE = re.compile(r"\(cid:\d+\)|\ufffd")


def detect_insufficient_page_extraction(
    page_number: int,
    extracted_text: str,
) -> PageInsufficiencyAssessment:
    """Identifica sinais verificáveis de extração insuficiente pelo extrator atual."""
    text = (extracted_text or "").strip()
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    char_count = len(text)
    line_count = len(lines)
    reasons: List[str] = []

    if char_count < 40:
        reasons.append("empty_or_scanned_page")

    if _CID_ARTIFACT_RE.search(text):
        reasons.append("garbled_encoding_or_cid_artifacts")

    short_lines = sum(1 for ln in lines if len(ln) <= 32)
    short_line_ratio = round(short_lines / line_count, 3) if line_count else 1.0

    has_markdown_table = any(
        ln.count("|") >= 2 for ln in lines
    )
    table_header_hits = len(_TABLE_HEADER_RE.findall(text))
    table_metric_hits = len(_TABLE_ROW_METRIC_RE.findall(text))
    has_table_signals = (table_header_hits >= 1 and table_metric_hits >= 2) or table_metric_hits >= 5

    # Tabela detectada sem delimitadores de coluna preservados e com alta fragmentação de linhas
    if has_table_signals and not has_markdown_table and line_count >= 12 and short_line_ratio >= 0.42:
        reasons.append("broken_table_row_column_alignment")

    # Ordem de leitura quebrada: muitas linhas curtíssimas (<= 18 chars) em página densa
    very_short_lines = sum(1 for ln in lines if len(ln) <= 18)
    very_short_ratio = (very_short_lines / line_count) if line_count else 0.0
    if line_count >= 18 and very_short_ratio >= 0.45 and not has_markdown_table:
        reasons.append("broken_reading_order")

    return PageInsufficiencyAssessment(
        page_number=page_number,
        insufficient=bool(reasons),
        reasons=reasons,
        char_count=char_count,
        line_count=line_count,
        short_line_ratio=short_line_ratio,
        has_table_signals=has_table_signals,
        has_markdown_table=has_markdown_table,
    )


def render_pdf_page_to_image_bytes(
    pdf_path: Path,
    page_number: int,
    *,
    dpi: int = 150,
    mime_type: str = "image/png",
) -> Tuple[bytes, str, str]:
    """Renderiza uma única página do PDF em PNG ou JPEG usando pdf2image/poppler."""
    if mime_type not in NVIDIA_PARSE_ALLOWED_MIME_TYPES:
        raise ValueError("A página deve ser renderizada como PNG ou JPEG.")
    from pdf2image import convert_from_path

    images = convert_from_path(
        str(pdf_path),
        dpi=dpi,
        first_page=page_number,
        last_page=page_number,
        thread_count=1,
        timeout=15,
    )
    if not images:
        raise ValueError(f"Não foi possível renderizar a página {page_number} do PDF.")

    img = images[0]
    buf = io.BytesIO()
    if mime_type == "image/jpeg":
        img.convert("RGB").save(buf, format="JPEG", quality=88)
        ext = "jpg"
    else:
        img.save(buf, format="PNG")
        ext = "png"
    image_bytes = buf.getvalue()
    if not image_bytes:
        raise ValueError("A imagem da página renderizada está vazia.")
    return image_bytes, f"page_{page_number:04d}.{ext}", mime_type


def _detect_response_truncation(result: Dict[str, Any], content: str, max_output_tokens: int) -> Tuple[bool, Optional[str]]:
    """Confirma se a resposta JSON da NVIDIA sinaliza truncamento."""
    finish_reason = (
        result.get("finish_reason")
        or result.get("stop_reason")
        or (result.get("metadata") or {}).get("finish_reason")
        or (result.get("metadata") or {}).get("stop_reason")
    )
    if isinstance(finish_reason, str) and finish_reason.strip().lower() in {"length", "max_tokens", "truncated"}:
        return True, finish_reason.strip().lower()

    if result.get("truncated") is True or result.get("is_truncated") is True:
        return True, "truncated_flag"

    usage = result.get("usage") if isinstance(result.get("usage"), dict) else {}
    completion_tokens = usage.get("completion_tokens") or usage.get("output_tokens")
    if isinstance(completion_tokens, int) and completion_tokens >= max_output_tokens:
        return True, "max_output_tokens_reached"

    # Heurística complementar para tabela HTML/Markdown abruptamente cortada sem fechamento
    stripped = content.rstrip()
    if "<table" in stripped.lower() and "</table>" not in stripped.lower():
        return True, "unclosed_html_table"

    return False, str(finish_reason).strip().lower() if finish_reason else None


async def parse_rendered_page_async(
    client: httpx.AsyncClient,
    *,
    image_bytes: bytes,
    filename: str,
    mime_type: str,
    max_output_tokens: int = 1024,
    parse_url: Optional[str] = None,
    connect_timeout: float = 5.0,
    read_timeout: float = 30.0,
) -> ParsePageCallResult:
    """Chama o endpoint oficial NVIDIA Nemotron 3.5 Parse de forma assíncrona.

    Mantém cabeçalhos, bytes da imagem e conteúdo bruto fora dos logs.
    """
    if mime_type not in NVIDIA_PARSE_ALLOWED_MIME_TYPES:
        raise ValueError("A página deve ser renderizada como PNG ou JPEG.")
    if not image_bytes:
        raise ValueError("A imagem da página está vazia.")

    api_key = (os.environ.get("NVIDIA_API_KEY") or "").strip()
    if not api_key:
        raise NvidiaParseAuthError("NVIDIA_API_KEY ausente no ambiente de homologação.", http_status=401)

    target_url = (parse_url or NVIDIA_PARSE_DEFAULT_URL).strip()
    t0 = time.monotonic()
    try:
        response = await client.post(
            target_url,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Accept": "application/json",
            },
            files={
                "document": (filename, image_bytes, mime_type),
                "options": (
                    None,
                    json.dumps({"decoding": {"max_output_tokens": max_output_tokens}}),
                    "application/json",
                ),
            },
            timeout=httpx.Timeout(
                connect=connect_timeout,
                read=read_timeout,
                write=15.0,
                pool=5.0,
            ),
        )
    except httpx.TimeoutException as exc:
        raise NvidiaParseTimeoutError("Timeout ao aguardar resposta do NVIDIA Nemotron 3.5 Parse.") from exc
    except httpx.HTTPError as exc:
        raise NvidiaParseError(
            f"Erro de transporte ao chamar NVIDIA Parse ({type(exc).__name__}).",
            code="NVIDIA_PARSE_TRANSPORT_ERROR",
            retryable=True,
        ) from exc

    latency_ms = round((time.monotonic() - t0) * 1000, 1)

    if response.status_code in (401, 403):
        raise NvidiaParseAuthError(
            f"Falha de autenticação/autorização no NVIDIA Parse (HTTP {response.status_code}).",
            http_status=response.status_code,
        )
    if response.status_code == 429:
        raise NvidiaParseRateLimitError()
    if response.status_code >= 500:
        raise NvidiaParseError(
            f"Serviço NVIDIA Parse indisponível (HTTP {response.status_code}).",
            code="NVIDIA_PARSE_UPSTREAM_5XX",
            retryable=True,
            http_status=response.status_code,
        )
    if response.status_code >= 400:
        raise NvidiaParseError(
            f"Requisição rejeitada pelo NVIDIA Parse (HTTP {response.status_code}).",
            code="NVIDIA_PARSE_CLIENT_ERROR",
            retryable=False,
            http_status=response.status_code,
        )

    try:
        result = response.json()
    except Exception as exc:
        raise NvidiaParseIncompleteResponseError("O Parse retornou resposta JSON inválida.") from exc

    content = result.get("content") if isinstance(result, dict) else None
    if not isinstance(content, str) or not content.strip():
        raise NvidiaParseIncompleteResponseError("O Parse retornou uma página sem conteúdo utilizável.")

    truncated, finish_reason = _detect_response_truncation(result, content, max_output_tokens)
    if truncated:
        raise NvidiaParseIncompleteResponseError(
            f"O Parse retornou conteúdo truncado ({finish_reason}).",
            truncated=True,
        )

    usage = result.get("usage") if isinstance(result.get("usage"), dict) else {}
    raw_keys = sorted(str(k) for k in result.keys() if k != "content")
    return ParsePageCallResult(
        content=content.strip(),
        latency_ms=latency_ms,
        truncated=False,
        finish_reason=finish_reason,
        usage=usage,
        raw_metadata_keys=raw_keys,
    )


def classify_vacancy_cell(raw_value: Optional[str]) -> Tuple[Optional[int], str, bool, bool]:
    """Classifica o campo de vagas preservando distinção estrita entre 0, vazio, ilegível e CR.

    Retorna: (vacancies_direct, vacancy_kind, vacancies_cr, needs_manual_validation)
    """
    text = (raw_value or "").strip()
    if not text or text in {"-", "—", "–", "n/a", "N/A", "N/I"}:
        return None, "empty", False, False

    lower = text.lower()
    if any(tok in lower for tok in ("ilegível", "ilegivel", "???", "[ileg", "indecifr", "borrado")):
        return None, "illegible", False, True

    has_cr = bool(re.search(r"(?i)\b(?:cr|cadastro\s+de\s+reserva)\b", text))
    num_match = re.search(r"\b(\d+)\b", text)

    if has_cr and num_match:
        val = int(num_match.group(1))
        return val, "numeric_plus_cr", True, False
    if has_cr:
        return None, "cr", True, False
    if num_match:
        val = int(num_match.group(1))
        if val == 0:
            return 0, "zero", False, False
        return val, "numeric", False, False

    return None, "illegible", False, True


def _normalize_header(cell: str) -> str:
    s = re.sub(r"\s+", " ", cell.strip().lower())
    replacements = {
        "á": "a", "à": "a", "ã": "a", "â": "a",
        "é": "e", "ê": "e", "í": "i",
        "ó": "o", "ô": "o", "õ": "o",
        "ú": "u", "ç": "c",
    }
    for k, v in replacements.items():
        s = s.replace(k, v)
    return s


def parse_structured_vacancy_table(
    markdown_text: str,
    *,
    page_number: int,
    document_id: Optional[str] = None,
    source_url: Optional[str] = None,
    notice_version: Optional[int] = None,
) -> List[StructuredVacancyRow]:
    """Extrai linhas estruturadas de tabela Markdown preservando cargo, área, unidade, carga horária e vagas."""
    rows: List[StructuredVacancyRow] = []
    if not markdown_text:
        return rows

    lines = [ln.strip() for ln in markdown_text.splitlines() if ln.strip()]
    header_map: Optional[Dict[str, int]] = None
    last_unidade = ""
    last_cargo = ""

    for ln in lines:
        if "|" not in ln:
            continue
        raw_cells = [c.strip() for c in ln.strip().strip("|").split("|")]
        if not raw_cells:
            continue
        # Ignora linha separadora Markdown (| --- | --- |)
        if all(re.fullmatch(r":?-{2,}:?", c.replace(" ", "")) or c == "" for c in raw_cells):
            continue

        norm_cells = [_normalize_header(c) for c in raw_cells]
        if any("vaga" in c for c in norm_cells) and any(
            k in " ".join(norm_cells) for k in ("cargo", "area", "disciplina", "unidade", "lotacao")
        ):
            header_map = {}
            for idx, col in enumerate(norm_cells):
                if "cargo" in col or "funcao" in col:
                    header_map["cargo"] = idx
                elif "area" in col or "disciplina" in col or "especialidade" in col:
                    header_map["area"] = idx
                elif "unidade" in col or "lotacao" in col or "departamento" in col or "campus" in col:
                    header_map["unidade"] = idx
                elif "carga" in col or "regime" in col or "jornada" in col:
                    header_map["carga_horaria"] = idx
                elif "vaga" in col:
                    header_map["vagas"] = idx
            continue

        if not header_map:
            continue

        def _get(key: str) -> str:
            idx = header_map.get(key)
            if idx is None or idx >= len(raw_cells):
                return ""
            return raw_cells[idx].strip()

        cargo = _get("cargo")
        area = _get("area")
        unidade = _get("unidade")
        carga = _get("carga_horaria")
        vagas_raw = _get("vagas")

        if unidade:
            last_unidade = unidade
        elif last_unidade and (cargo or area):
            unidade = last_unidade

        if cargo:
            last_cargo = cargo
        elif last_cargo and area:
            cargo = last_cargo

        if not (cargo or area):
            continue

        v_direct, v_kind, v_cr, needs_manual = classify_vacancy_cell(vagas_raw)
        rows.append(
            StructuredVacancyRow(
                page_number=page_number,
                cargo=cargo,
                area=area,
                unidade=unidade,
                carga_horaria=carga,
                vagas_raw=vagas_raw,
                vacancies_direct=v_direct,
                vacancy_kind=v_kind,
                vacancies_cr=v_cr,
                needs_manual_validation=needs_manual,
                source_url=source_url,
                notice_version=notice_version,
                document_id=document_id,
            )
        )
    return rows


async def apply_nvidia_parse_fallback_to_pages(
    *,
    pdf_path: Path,
    base_pages: List[Tuple[int, str]],
    provenance: Optional[Dict[str, Any]],
    parse_caller: Optional[Callable[..., Awaitable[ParsePageCallResult]]] = None,
    page_renderer: Optional[Callable[..., Tuple[bytes, str, str]]] = None,
) -> Tuple[List[Tuple[int, str]], List[PageExtractionEvidence], Dict[str, Any]]:
    """Aplica o NVIDIA Nemotron 3.5 Parse como fallback controlado página a página.

    - Mantém o extrator atual (base_pages) como primeira opção.
    - Só aciona o Parse em páginas com extração insuficiente verificável.
    - Aplica barreira fail-closed de privacidade/proveniência antes de qualquer chamada.
    - Respeita limites de páginas por documento, concorrência e tentativas.
    - Em falha, truncamento, timeout ou bloqueio, preserva o texto anterior e sinaliza
      a página como pending_validation quando insuficiente.
    """
    params = resolve_parse_runtime_params()
    doc_id = str((provenance or {}).get("document_id") or "") or None
    source_url = str((provenance or {}).get("source_url") or "") or None
    notice_version = (provenance or {}).get("notice_version")

    evidences: Dict[int, PageExtractionEvidence] = {}
    insufficient_pages: List[Tuple[int, str, PageInsufficiencyAssessment]] = []

    for page_num, text in base_pages:
        assessment = detect_insufficient_page_extraction(page_num, text)
        ev = PageExtractionEvidence(
            page_number=page_num,
            extractor="pypdf",
            extraction_status="extracted",
            document_id=doc_id,
            source_url=source_url,
            notice_version=notice_version,
            insufficiency_reasons=list(assessment.reasons),
            char_count=len((text or "").strip()),
        )
        evidences[page_num] = ev
        if assessment.insufficient:
            insufficient_pages.append((page_num, text, assessment))

    summary_stats: Dict[str, Any] = {
        "parse_enabled": is_nvidia_parse_staging_enabled(),
        "total_pages": len(base_pages),
        "insufficient_pages_detected": [p for p, _, _ in insufficient_pages],
        "parse_calls_attempted": 0,
        "parse_calls_succeeded": 0,
        "parse_calls_blocked": 0,
        "parse_calls_failed": 0,
        "pending_pages": [],
        "limits": {
            "max_pages_per_document": params["max_pages_per_document"],
            "max_concurrency": params["max_concurrency"],
            "max_retries": params["max_retries"],
            "max_output_tokens": params["max_output_tokens"],
            "connect_timeout": params["connect_timeout"],
            "read_timeout": params["read_timeout"],
        },
    }

    if not insufficient_pages or not is_nvidia_parse_staging_enabled():
        ordered_ev = [evidences[p] for p, _ in base_pages]
        return list(base_pages), ordered_ev, summary_stats

    updated_map: Dict[int, str] = {p: t for p, t in base_pages}
    semaphore = asyncio.Semaphore(params["max_concurrency"])
    renderer = page_renderer or render_pdf_page_to_image_bytes
    caller = parse_caller or parse_rendered_page_async

    eligible_pages = insufficient_pages[: params["max_pages_per_document"]]
    overflow_pages = insufficient_pages[params["max_pages_per_document"] :]

    for page_num, _, _ in overflow_pages:
        ev = evidences[page_num]
        ev.extraction_status = "pending_validation"
        ev.parse_blocked_reason = "max_pages_per_document_exceeded"

    async with httpx.AsyncClient() as http_client:
        async def _process_one(page_num: int, base_text: str) -> None:
            ev = evidences[page_num]
            try:
                evaluate_parse_privacy_gate(
                    provenance=provenance,
                    pre_extracted_text=base_text,
                )
            except NvidiaParsePrivacyError as p_exc:
                ev.extraction_status = "pending_validation"
                ev.parse_blocked_reason = p_exc.reason
                ev.parse_error_code = p_exc.code
                summary_stats["parse_calls_blocked"] += 1
                logger.info(
                    "[nvidia_parse] Página %s bloqueada pela barreira de privacidade (%s).",
                    page_num,
                    p_exc.reason,
                )
                return
            except NvidiaParseDisabledError as d_exc:
                ev.parse_blocked_reason = "disabled"
                ev.parse_error_code = d_exc.code
                summary_stats["parse_calls_blocked"] += 1
                return

            async with semaphore:
                ev.parse_attempted = True
                try:
                    image_bytes, filename, mime_type = await asyncio.to_thread(
                        renderer,
                        pdf_path,
                        page_num,
                        dpi=params["render_dpi"],
                        mime_type=params["image_format"],
                    )
                except Exception as r_exc:
                    ev.extraction_status = "pending_validation"
                    ev.parse_error_code = f"RENDER_ERROR:{type(r_exc).__name__}"
                    summary_stats["parse_calls_failed"] += 1
                    logger.warning(
                        "[nvidia_parse] Falha ao renderizar página %s (%s).",
                        page_num,
                        type(r_exc).__name__,
                    )
                    return

                attempts = 0
                max_attempts = 1 + params["max_retries"]
                last_exc: Optional[NvidiaParseError] = None
                while attempts < max_attempts:
                    attempts += 1
                    summary_stats["parse_calls_attempted"] += 1
                    try:
                        res = await caller(
                            http_client,
                            image_bytes=image_bytes,
                            filename=filename,
                            mime_type=mime_type,
                            max_output_tokens=params["max_output_tokens"],
                            parse_url=params["url"],
                            connect_timeout=params["connect_timeout"],
                            read_timeout=params["read_timeout"],
                        )
                        updated_map[page_num] = res.content
                        ev.extractor = "nvidia_nemotron_parse"
                        ev.extraction_status = "extracted"
                        ev.parse_succeeded = True
                        ev.truncated = res.truncated
                        ev.latency_ms = res.latency_ms
                        ev.char_count = len(res.content)
                        summary_stats["parse_calls_succeeded"] += 1
                        logger.info(
                            "[nvidia_parse] Página %s extraída com sucesso (latency_ms=%s, chars=%s).",
                            page_num,
                            res.latency_ms,
                            ev.char_count,
                        )
                        return
                    except NvidiaParseError as exc:
                        last_exc = exc
                        if exc.retryable and attempts < max_attempts:
                            await asyncio.sleep(0.25 * attempts)
                            continue
                        break

                # Preserva o texto anterior e sinaliza a página como pendente
                ev.extraction_status = "pending_validation"
                ev.parse_succeeded = False
                ev.parse_error_code = last_exc.code if last_exc else "NVIDIA_PARSE_UNKNOWN_ERROR"
                ev.truncated = bool(isinstance(last_exc, NvidiaParseIncompleteResponseError) and last_exc.truncated)
                summary_stats["parse_calls_failed"] += 1
                logger.warning(
                    "[nvidia_parse] Falha na página %s (%s); extração anterior preservada e página marcada pendente.",
                    page_num,
                    ev.parse_error_code,
                )

        await asyncio.gather(*(_process_one(p, t) for p, t, _ in eligible_pages))

    final_pages = [(p, updated_map[p]) for p, _ in base_pages]
    ordered_ev = [evidences[p] for p, _ in base_pages]
    summary_stats["pending_pages"] = [
        ev.page_number for ev in ordered_ev if ev.extraction_status == "pending_validation"
    ]
    return final_pages, ordered_ev, summary_stats
