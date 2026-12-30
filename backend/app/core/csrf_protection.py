"""
MOY — Proteção CSRF (Signed Double-Submit + Validação de Origin/Referer + Cookies Seguros).

Implementa integralmente a Seção 3.2 e 3.3 da Ordem Executiva Go-Live (B1):
- Token CSRF assinado com HMAC-SHA256 vinculado à sessão/identidade.
- Cookie `moy_csrf_token` (`HttpOnly=False`, `SameSite=Lax`, `Secure` em produção).
- Cookie de sessão do estudante `moy_student_session` (`HttpOnly=True`, `SameSite=Lax`, `Secure` em produção).
- Validação obrigatória do header `X-CSRF-Token` == cookie + assinatura válida + Origin/Referer autorizado
  em operações mutáveis (`POST`, `PUT`, `PATCH`, `DELETE`) autenticadas via cookie.
- Webhooks externos (`/api/v1/subscriptions/webhooks/*`) preservam sua própria assinatura/segredo.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
from typing import Optional
from urllib.parse import urlparse

from fastapi import HTTPException, Request, Response, status

from app.core.config import settings

CSRF_COOKIE_NAME = "moy_csrf_token"
CSRF_HEADER_NAME = "X-CSRF-Token"
STUDENT_COOKIE_NAME = "moy_student_session"
MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

# Rotas isentas de CSRF por serem autenticação inicial (sem sessão prévia) ou webhooks com assinatura própria
CSRF_EXEMPT_PREFIXES = (
    "/api/v1/subscriptions/webhooks/",
    "/api/v1/auth/login",
    "/api/v1/auth/admin/login",
    "/api/v1/auth/register",
    "/api/v1/auth/forgot-password",
    "/api/v1/auth/reset-password",
    "/api/v1/auth/verify-email",
)


def is_secure_cookie_env() -> bool:
    return str(getattr(settings, "ENVIRONMENT", "")).lower() == "production"


def generate_csrf_token(subject: str) -> str:
    nonce = secrets.token_urlsafe(24)
    sig = hmac.new(
        f"moy-csrf-v1:{settings.SECRET_KEY}".encode("utf-8"),
        f"{subject}:{nonce}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:32]
    return f"{nonce}.{sig}"


def hash_csrf_token(token: str) -> str:
    return hashlib.sha256(f"moy-csrf-hash:{token}:{settings.SECRET_KEY}".encode("utf-8")).hexdigest()


def verify_csrf_signature(token: str, subject: Optional[str] = None) -> bool:
    if not token or "." not in token:
        return False
    nonce, sig = token.rsplit(".", 1)
    if len(nonce) < 16 or len(sig) != 32:
        return False
    if subject is not None:
        expected = hmac.new(
            f"moy-csrf-v1:{settings.SECRET_KEY}".encode("utf-8"),
            f"{subject}:{nonce}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()[:32]
        return hmac.compare_digest(sig, expected)
    return True


def set_csrf_cookie(response: Response, subject: str, max_age: int = 8 * 3600) -> str:
    token = generate_csrf_token(subject)
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=token,
        max_age=max_age,
        httponly=False,  # Lido pelo frontend para enviar em X-CSRF-Token (double-submit)
        secure=is_secure_cookie_env(),
        samesite="lax",
        path="/",
    )
    return token


def set_student_session_cookie(response: Response, access_token: str, max_age: int = 7 * 24 * 3600) -> None:
    response.set_cookie(
        key=STUDENT_COOKIE_NAME,
        value=access_token,
        max_age=max_age,
        httponly=True,
        secure=is_secure_cookie_env(),
        samesite="lax",
        path="/",
    )


def clear_auth_cookies(response: Response) -> None:
    for name, http_only in ((STUDENT_COOKIE_NAME, True), (CSRF_COOKIE_NAME, False)):
        response.delete_cookie(
            key=name,
            path="/",
            httponly=http_only,
            secure=is_secure_cookie_env(),
            samesite="lax",
        )


def _allowed_origins(request: Request) -> set[str]:
    if settings.BRAND_NAME.strip().casefold() == "moy":
        if "ALLOWED_ORIGINS" not in settings.model_fields_set:
            return set()
        return {origin.rstrip("/") for origin in settings.ALLOWED_ORIGINS}
    allowed = {
        "https://moy.ia.br",
        "https://www.moy.ia.br",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://100.79.16.96:3060",
        "http://100.79.16.96:3040",
        "http://100.79.16.96:3062",
        "http://100.79.16.96:3064",
        "http://100.79.16.96:3066",
        "http://100.79.16.96:3068",
    }
    host = request.headers.get("host")
    if host:
        scheme = request.headers.get("x-forwarded-proto") or request.url.scheme or "http"
        allowed.add(f"{scheme}://{host}")
        allowed.add(f"https://{host}")
        allowed.add(f"http://{host}")
    for orig in getattr(settings, "BACKEND_CORS_ORIGINS", []) or []:
        allowed.add(str(orig).rstrip("/"))
    return allowed


def validate_csrf_and_origin(
    request: Request,
    *,
    expected_subject: Optional[str] = None,
    require_when_cookie_present: bool = True,
) -> None:
    """
    Valida CSRF (double-submit assinado + Origin/Referer) para métodos mutáveis.
    Se a requisição usa autenticação via cookie (moy_admin_session ou moy_student_session),
    o header X-CSRF-Token é OBRIGATÓRIO e deve bater com o cookie moy_csrf_token.
    """
    if request.method.upper() not in MUTATING_METHODS:
        return

    path = request.url.path or ""
    if any(path.startswith(prefix) for prefix in CSRF_EXEMPT_PREFIXES):
        return

    has_session_cookie = bool(
        request.cookies.get("moy_admin_session") or request.cookies.get(STUDENT_COOKIE_NAME)
    )
    if require_when_cookie_present and not has_session_cookie:
        # Chamadas puramente programáticas (Bearer sem cookie) ainda validam Origin se enviado
        origin = (request.headers.get("origin") or "").rstrip("/")
        if origin and origin not in _allowed_origins(request):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "CSRF_ORIGIN_REJECTED", "message": "Origem cross-origin não autorizada."},
            )
        return

    # 1. Validação de Origin / Referer
    origin = (request.headers.get("origin") or "").rstrip("/")
    referer = request.headers.get("referer") or ""
    allowed = _allowed_origins(request)
    if origin and origin not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CSRF_ORIGIN_REJECTED", "message": "Origem cross-origin não autorizada."},
        )
    if not origin and referer:
        parsed = urlparse(referer)
        ref_origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
        if ref_origin not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "CSRF_REFERER_REJECTED", "message": "Referer cross-origin não autorizado."},
            )

    # 2. Validação Double-Submit Assinado (cookie moy_csrf_token == header X-CSRF-Token)
    cookie_csrf = (request.cookies.get(CSRF_COOKIE_NAME) or "").strip()
    header_csrf = (request.headers.get(CSRF_HEADER_NAME) or "").strip()
    if not cookie_csrf or not header_csrf or not hmac.compare_digest(cookie_csrf, header_csrf):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CSRF_TOKEN_INVALID", "message": "Token CSRF ausente ou inválido."},
        )
    if not verify_csrf_signature(header_csrf, subject=expected_subject):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "CSRF_SIGNATURE_INVALID", "message": "Assinatura CSRF inválida para a sessão."},
        )
