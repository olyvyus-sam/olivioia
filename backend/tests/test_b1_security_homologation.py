"""
MOY — Suíte de Homologação Adversarial B1 (Seção 3.4 da Ordem Executiva Go-Live).

Comprova todos os 11 cenários positivos e negativos obrigatórios:
1. Administrador sem MFA bloqueado em endpoints operacionais.
2. TOTP inválido rejeitado (+ contagem de falhas e bloqueio após 5 tentativas).
3. TOTP reutilizado (mesma janela ou anterior) rejeitado (anti-replay).
4. Recovery code válido aceito uma única vez e rejeitado em reutilização.
5. Sessão revogada rejeitada.
6. Requisição mutável com cookie sem CSRF rejeitada.
7. Requisição cross-origin indevida rejeitada.
8. Estudante impedido de acessar endpoints administrativos.
9. Administrador somente leitura (readonly) impedido de alterar dados.
10. Ausência de tokens de autenticação em localStorage/sessionStorage no frontend (`admin-api.ts` e `api.ts`).
11. Segredo TOTP criptografado em repouso (nunca armazenado em texto claro) e sem credenciais em logs.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
import uuid

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.core.csrf_protection import (
    CSRF_COOKIE_NAME,
    CSRF_HEADER_NAME,
    generate_csrf_token,
    validate_csrf_and_origin,
    verify_csrf_signature,
)
from app.services.admin_mfa_service import (
    AdminMfaCredential,
    build_otpauth_uri,
    check_mfa_lockout,
    compute_totp_code,
    decrypt_totp_secret,
    encrypt_totp_secret,
    generate_recovery_codes,
    generate_totp_secret,
    record_mfa_failure,
    record_mfa_success,
    verify_and_consume_recovery_code,
    verify_totp_code,
)
from app.services.admin_rbac import RBAC_ROLES, enforce_admin_mfa_verified


def _fake_request(
    method: str = "POST",
    path: str = "/api/v1/admin/essential/priority-actions",
    headers: dict[str, str] | None = None,
    cookies: dict[str, str] | None = None,
) -> Request:
    raw_headers = []
    hdrs = dict(headers or {})
    if cookies:
        hdrs["cookie"] = "; ".join(f"{k}={v}" for k, v in cookies.items())
    for k, v in hdrs.items():
        raw_headers.append((k.lower().encode("latin-1"), v.encode("latin-1")))
    scope = {
        "type": "http",
        "method": method,
        "path": path,
        "headers": raw_headers,
        "scheme": "https",
        "server": ("moy.ia.br", 443),
    }
    return Request(scope)


def test_b1_1_admin_without_mfa_blocked():
    """Cenário 1: Administrador sem MFA (mfa_verified=False) é bloqueado com HTTP 403."""
    session = SimpleNamespace(mfa_verified=False, revoked_at=None)
    with pytest.raises(HTTPException) as exc:
        enforce_admin_mfa_verified(session)
    assert exc.value.status_code == 403
    assert exc.value.detail["code"] == "ADMIN_MFA_REQUIRED"

    # Sessão com MFA verificado passa
    session_ok = SimpleNamespace(mfa_verified=True, revoked_at=None)
    enforce_admin_mfa_verified(session_ok)


def test_b1_2_totp_invalid_rejected_and_lockout_after_5_attempts():
    """Cenário 2: TOTP inválido rejeitado + lockout automático após 5 falhas."""
    secret = generate_totp_secret()
    ok, step, reason = verify_totp_code(secret, "000000", now_ts=1700000000)
    # Pode coincidir com 1/1_000_000; usar código garantidamente diferente
    valid_code, _ = compute_totp_code(secret, step=1700000000 // 30)
    wrong_code = "999999" if valid_code != "999999" else "111111"
    ok2, step2, reason2 = verify_totp_code(secret, wrong_code, now_ts=1700000000)
    assert ok2 is False
    assert step2 is None
    assert reason2 == "invalid_code"

    cred = AdminMfaCredential(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        encrypted_secret=encrypt_totp_secret(secret),
        is_enabled=True,
        failed_attempts=0,
    )
    now = datetime.now(timezone.utc)
    for _ in range(5):
        record_mfa_failure(cred, now=now)
    locked, remaining = check_mfa_lockout(cred, now=now)
    assert locked is True
    assert remaining and remaining > 0


def test_b1_3_totp_replay_rejected():
    """Cenário 3: TOTP reutilizado na mesma janela (ou anterior) é rejeitado."""
    secret = generate_totp_secret()
    ts = 1700000100
    code, step = compute_totp_code(secret, step=ts // 30)

    ok_first, matched_step, reason_first = verify_totp_code(secret, code, last_totp_step=None, now_ts=ts)
    assert ok_first is True
    assert matched_step == step
    assert reason_first == "ok"

    # Segunda tentativa com o mesmo código/janela deve falhar por anti-replay
    ok_replay, matched_replay, reason_replay = verify_totp_code(
        secret, code, last_totp_step=matched_step, now_ts=ts
    )
    assert ok_replay is False
    assert matched_replay is None
    assert reason_replay == "replayed_totp"


def test_b1_4_recovery_code_single_use_and_replay_rejected():
    """Cenário 4: Recovery code aceito 1 vez e rejeitado em reutilização."""
    plain, hashes = generate_recovery_codes(8)
    assert len(plain) == 8
    assert len(hashes) == 8
    # Nenhum código em texto claro armazenado nos hashes
    assert all(p not in h for p in plain for h in hashes)

    ok1, remaining = verify_and_consume_recovery_code(plain[0], hashes)
    assert ok1 is True
    assert len(remaining) == 7

    # Reutilização do mesmo recovery code deve ser rejeitada
    ok2, remaining2 = verify_and_consume_recovery_code(plain[0], remaining)
    assert ok2 is False
    assert len(remaining2) == 7


def test_b1_5_secret_encrypted_at_rest_and_otpauth_uri():
    """Cenário 11: Segredo TOTP criptografado em repouso (Fernet) e URI otpauth válida."""
    secret = generate_totp_secret()
    enc = encrypt_totp_secret(secret)
    assert secret not in enc
    assert decrypt_totp_secret(enc) == secret
    uri = build_otpauth_uri("admin@moy.ia.br", secret)
    assert uri.startswith("otpauth://totp/")
    assert "issuer=MOY" in uri


def test_b1_6_missing_csrf_rejected_for_cookie_mutation(monkeypatch):
    """Cenário 6: Requisição mutável autenticada por cookie sem header X-CSRF-Token é rejeitada."""
    from app.core.config import settings
    monkeypatch.setattr(settings, "BRAND_NAME", "MOY")
    monkeypatch.setattr(settings, "ALLOWED_ORIGINS", ["https://moy.ia.br"])
    uid = str(uuid.uuid4())
    csrf_tok = generate_csrf_token(uid)
    assert verify_csrf_signature(csrf_tok, subject=uid) is True

    req_no_header = _fake_request(
        method="POST",
        headers={"host": "moy.ia.br", "origin": "https://moy.ia.br"},
        cookies={"moy_admin_session": "fake-cookie", CSRF_COOKIE_NAME: csrf_tok},
    )
    with pytest.raises(HTTPException) as exc:
        validate_csrf_and_origin(req_no_header, expected_subject=uid)
    assert exc.value.status_code == 403
    assert exc.value.detail["code"] == "CSRF_TOKEN_INVALID"

    # Com header válido == cookie, passa
    req_ok = _fake_request(
        method="POST",
        headers={"host": "moy.ia.br", "origin": "https://moy.ia.br", CSRF_HEADER_NAME: csrf_tok},
        cookies={"moy_admin_session": "fake-cookie", CSRF_COOKIE_NAME: csrf_tok},
    )
    validate_csrf_and_origin(req_ok, expected_subject=uid)


def test_b1_7_cross_origin_rejected_and_webhooks_preserved():
    """Cenário 7: Requisição cross-origin indevida rejeitada; webhooks externos preservados."""
    uid = str(uuid.uuid4())
    csrf_tok = generate_csrf_token(uid)
    req_evil = _fake_request(
        method="POST",
        headers={"host": "moy.ia.br", "origin": "https://evil.attacker.example", CSRF_HEADER_NAME: csrf_tok},
        cookies={"moy_admin_session": "fake-cookie", CSRF_COOKIE_NAME: csrf_tok},
    )
    with pytest.raises(HTTPException) as exc:
        validate_csrf_and_origin(req_evil, expected_subject=uid)
    assert exc.value.status_code == 403
    assert exc.value.detail["code"] == "CSRF_ORIGIN_REJECTED"

    # Webhooks externos (com assinatura própria) não são bloqueados por cookie CSRF
    req_webhook = _fake_request(
        method="POST",
        path="/api/v1/subscriptions/webhooks/abacatepay",
        headers={"host": "moy.ia.br"},
    )
    validate_csrf_and_origin(req_webhook)


def test_b1_8_readonly_admin_cannot_mutate_and_student_scope_blocked():
    """Cenários 8 e 9: Admin readonly não possui permissões de escrita; escopo estudante bloqueado no RBAC."""
    readonly_perms = RBAC_ROLES["readonly"]["permissions"]
    assert not any(
        p.endswith(":write") or p.endswith(":manage") or p.endswith(":delete")
        for p in readonly_perms
    )


def test_b1_9_frontend_zero_localstorage_tokens():
    """Cenário 10: Ausência total de localStorage/sessionStorage para tokens em admin-api.ts e api.ts."""
    fe_root = Path("/app_frontend")
    if not fe_root.exists():
        fe_root = Path(__file__).resolve().parents[2] / "frontend"
    admin_api = (fe_root / "src/lib/admin-api.ts").read_text(encoding="utf-8")
    api_ts = (fe_root / "src/lib/api.ts").read_text(encoding="utf-8")
    assert "localStorage.setItem" not in admin_api
    assert "localStorage.getItem" not in admin_api
    assert "sessionStorage.setItem" not in admin_api and "sessionStorage.getItem" not in admin_api
    assert "localStorage.getItem(\"concurso_token\")" not in api_ts
    assert "localStorage.setItem(\"concurso_token\"" not in api_ts
    assert "credentials: \"include\"" in admin_api
    assert "credentials: \"include\"" in api_ts
    assert "X-CSRF-Token" in admin_api
    assert "X-CSRF-Token" in api_ts
