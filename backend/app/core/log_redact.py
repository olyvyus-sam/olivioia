"""
Redacao de query strings sensiveis (ex.: webhookSecret) em logs de acesso e erro.
Aplicado tanto via --log-config do Uvicorn quanto no startup do FastAPI.
"""
import logging
import re
from typing import Any

# Remove query string inteira na rota de webhook AbacatePay (mantendo path limpo)
_WEBHOOK_QS_RE = re.compile(r"(/webhooks/abacatepay)\?[^\s\"']+", re.IGNORECASE)
# Redacao defensiva adicional para qualquer ocorrencia de webhookSecret=
_SECRET_PARAM_RE = re.compile(r"(webhookSecret=)[^&\s\"']+", re.IGNORECASE)
_NVIDIA_KEY_RE = re.compile(r"nvapi-[A-Za-z0-9_-]{8,}")
_NVIDIA_ENV_RE = re.compile(r"(NVIDIA_API_KEY\s*=\s*)[^\s\"']+", re.IGNORECASE)


def redact_text(value: str) -> str:
    value = _WEBHOOK_QS_RE.sub(r"\1", value)
    value = _SECRET_PARAM_RE.sub(r"\1[REDACTED]", value)
    value = _NVIDIA_KEY_RE.sub("[REDACTED_NVIDIA_KEY]", value)
    value = _NVIDIA_ENV_RE.sub(r"\1[REDACTED]", value)
    return value


def _redact_arg(arg: Any) -> Any:
    if isinstance(arg, str):
        return redact_text(arg)
    return arg


class WebhookQueryRedactionFilter(logging.Filter):
    """Omitir query string da rota /webhooks/abacatepay nos logs Uvicorn e aplicacao."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = redact_text(record.msg)
        if record.args:
            if isinstance(record.args, tuple):
                record.args = tuple(_redact_arg(a) for a in record.args)
            elif isinstance(record.args, dict):
                record.args = {k: _redact_arg(v) for k, v in record.args.items()}
        return True


def install_webhook_log_redaction() -> None:
    flt = WebhookQueryRedactionFilter()
    for name in ("uvicorn.access", "uvicorn.error", "uvicorn", ""):
        logger = logging.getLogger(name)
        if not any(isinstance(f, WebhookQueryRedactionFilter) for f in logger.filters):
            logger.addFilter(flt)
        for handler in logger.handlers:
            if not any(isinstance(f, WebhookQueryRedactionFilter) for f in handler.filters):
                handler.addFilter(flt)
