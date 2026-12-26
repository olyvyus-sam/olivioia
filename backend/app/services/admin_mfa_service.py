"""
MOY — Serviço de MFA Administrativo (TOTP RFC 6238 + Fernet + Recovery Codes de uso único).

Implementa integralmente a Seção 3.1 da Ordem Executiva Go-Live (B1):
- Segredo TOTP criptografado em repouso via Fernet (chave derivada de SECRET_KEY via SHA-256).
- URI otpauth:// compatível com Google Authenticator / Authy / 1Password.
- Confirmação inicial obrigatória do TOTP antes de ativar MFA.
- 8 códigos de recuperação de uso único armazenados exclusivamente como hashes SHA-256 com salt.
- Proteção anti-replay (`last_totp_step` rejeita reutilização na mesma janela ou anterior).
- Bloqueio por tentativas excessivas (`MAX_FAILED_ATTEMPTS = 5`, `LOCKOUT_MINUTES = 15`).
- Revogação, recuperação auditada e verificação de reautenticação recente para operações sensíveis.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import struct
import time
import urllib.parse
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple

from cryptography.fernet import Fernet
from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Integer, String, Text, select
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column

from app.core.config import settings
from app.core.database import Base
from app.models.base import TimestampMixin, UUIDMixin

TOTP_PERIOD_SECONDS = 30
TOTP_DIGITS = 6
TOTP_WINDOW_SKEW = 1
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15
SENSITIVE_OP_REAUTH_MINUTES = 15
RECOVERY_CODES_COUNT = 8


class AdminMfaCredential(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "admin_mfa_credentials"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    encrypted_secret: Mapped[str] = mapped_column(Text, nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_totp_step: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    locked_until: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    recovery_codes_hashes: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)


def _fernet() -> Fernet:
    raw = f"moy-admin-mfa-v1:{settings.SECRET_KEY}".encode("utf-8")
    key = base64.urlsafe_b64encode(hashlib.sha256(raw).digest())
    return Fernet(key)


def encrypt_totp_secret(secret_b32: str) -> str:
    return _fernet().encrypt(secret_b32.encode("utf-8")).decode("utf-8")


def decrypt_totp_secret(encrypted: str) -> str:
    return _fernet().decrypt(encrypted.encode("utf-8")).decode("utf-8")


def generate_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def build_otpauth_uri(email: str, secret_b32: str, issuer: str = "MOY Gestao") -> str:
    label = urllib.parse.quote(f"{issuer}:{email}")
    params = urllib.parse.urlencode({
        "secret": secret_b32,
        "issuer": issuer,
        "algorithm": "SHA1",
        "digits": str(TOTP_DIGITS),
        "period": str(TOTP_PERIOD_SECONDS),
    })
    return f"otpauth://totp/{label}?{params}"


def compute_totp_code(secret_b32: str, step: Optional[int] = None) -> Tuple[str, int]:
    if step is None:
        step = int(time.time()) // TOTP_PERIOD_SECONDS
    padded = secret_b32.upper() + "=" * ((8 - len(secret_b32) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    msg = struct.pack(">Q", step)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = (struct.unpack(">I", digest[offset: offset + 4])[0] & 0x7FFFFFFF) % (10 ** TOTP_DIGITS)
    return f"{code_int:0{TOTP_DIGITS}d}", step


def verify_totp_code(
    secret_b32: str,
    code: str,
    *,
    last_totp_step: Optional[int] = None,
    now_ts: Optional[float] = None,
) -> Tuple[bool, Optional[int], str]:
    """Valida código TOTP de 6 dígitos com proteção anti-replay estrita."""
    cleaned = "".join(ch for ch in (code or "") if ch.isdigit())
    if len(cleaned) != TOTP_DIGITS:
        return False, None, "invalid_format"

    current_step = int(now_ts if now_ts is not None else time.time()) // TOTP_PERIOD_SECONDS
    for delta in range(-TOTP_WINDOW_SKEW, TOTP_WINDOW_SKEW + 1):
        candidate_step = current_step + delta
        expected, _ = compute_totp_code(secret_b32, step=candidate_step)
        if hmac.compare_digest(expected, cleaned):
            if last_totp_step is not None and candidate_step <= last_totp_step:
                return False, None, "replayed_totp"
            return True, candidate_step, "ok"
    return False, None, "invalid_code"


def generate_recovery_codes(count: int = RECOVERY_CODES_COUNT) -> Tuple[List[str], List[str]]:
    """Gera códigos de recuperação de uso único e retorna (plain_codes, salted_hashes)."""
    plain_codes: List[str] = []
    hashed_codes: List[str] = []
    for _ in range(count):
        part1 = secrets.token_hex(2).upper()
        part2 = secrets.token_hex(2).upper()
        code = f"MOY-{part1}-{part2}"
        salt = secrets.token_hex(8)
        digest = hashlib.sha256(f"{salt}:{code}:{settings.SECRET_KEY}".encode("utf-8")).hexdigest()
        plain_codes.append(code)
        hashed_codes.append(f"{salt}${digest}")
    return plain_codes, hashed_codes


def verify_and_consume_recovery_code(
    code: str,
    stored_hashes: List[str],
) -> Tuple[bool, List[str]]:
    """Valida um recovery code e remove-o da lista (uso único)."""
    normalized = (code or "").strip().upper()
    if not normalized or not stored_hashes:
        return False, list(stored_hashes or [])

    for idx, entry in enumerate(stored_hashes):
        if "$" not in str(entry):
            continue
        salt, expected_digest = str(entry).split("$", 1)
        actual = hashlib.sha256(f"{salt}:{normalized}:{settings.SECRET_KEY}".encode("utf-8")).hexdigest()
        if hmac.compare_digest(actual, expected_digest):
            remaining = [h for i, h in enumerate(stored_hashes) if i != idx]
            return True, remaining
    return False, list(stored_hashes)


async def get_admin_mfa_credential(db: AsyncSession, user_id: uuid.UUID) -> Optional[AdminMfaCredential]:
    return (
        await db.execute(select(AdminMfaCredential).where(AdminMfaCredential.user_id == user_id))
    ).scalar_one_or_none()


def check_mfa_lockout(cred: AdminMfaCredential, now: Optional[datetime] = None) -> Tuple[bool, Optional[int]]:
    now = now or datetime.now(timezone.utc)
    if cred.locked_until and cred.locked_until > now:
        remaining_sec = int((cred.locked_until - now).total_seconds())
        return True, max(remaining_sec, 1)
    return False, None


def record_mfa_failure(cred: AdminMfaCredential, now: Optional[datetime] = None) -> None:
    now = now or datetime.now(timezone.utc)
    cred.failed_attempts = int(cred.failed_attempts or 0) + 1
    if cred.failed_attempts >= MAX_FAILED_ATTEMPTS:
        cred.locked_until = now + timedelta(minutes=LOCKOUT_MINUTES)


def record_mfa_success(cred: AdminMfaCredential, matched_step: Optional[int] = None) -> None:
    cred.failed_attempts = 0
    cred.locked_until = None
    if matched_step is not None:
        cred.last_totp_step = matched_step


def is_recent_mfa_valid(mfa_verified_at: Optional[datetime], now: Optional[datetime] = None) -> bool:
    if mfa_verified_at is None:
        return False
    now = now or datetime.now(timezone.utc)
    return (now - mfa_verified_at) <= timedelta(minutes=SENSITIVE_OP_REAUTH_MINUTES)
