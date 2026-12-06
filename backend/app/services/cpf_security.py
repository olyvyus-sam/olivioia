"""
Validação matemática oficial de CPF, normalização, mascaramento LGPD,
HMAC-SHA-256 com chave secreta e detecção gratuita de e-mails descartáveis.

NOTA LEGAL: A validação matemática verifica exclusivamente a integridade dos
dígitos verificadores do CPF e NÃO comprova existência na Receita Federal nem
titularidade do documento.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import re
from typing import Optional

from app.core.config import settings

# Lista gratuita e curada de domínios descartáveis/temporários conhecidos.
# NÃO inclui provedores legítimos (Gmail, Outlook, Yahoo, UOL, iCloud, Proton, etc.).
DISPOSABLE_EMAIL_DOMAINS = frozenset({
    "10minutemail.com",
    "10minutemail.net",
    "20minutemail.com",
    "burnermail.io",
    "dispostable.com",
    "dropmail.me",
    "emailondeck.com",
    "fakeinbox.com",
    "getairmail.com",
    "getnada.com",
    "guerrillamail.biz",
    "guerrillamail.com",
    "guerrillamail.de",
    "guerrillamail.info",
    "guerrillamail.net",
    "guerrillamail.org",
    "guerrillamailblock.com",
    "harakirimail.com",
    "inboxbear.com",
    "jetable.org",
    "mailcatch.com",
    "maildrop.cc",
    "mailinator.com",
    "mailinator.net",
    "mailnesia.com",
    "mintemail.com",
    "mohmal.com",
    "mytemp.email",
    "nada.email",
    "sharklasers.com",
    "spam4.me",
    "spamgourmet.com",
    "temp-mail.io",
    "temp-mail.org",
    "tempail.com",
    "tempinbox.com",
    "tempmail.com",
    "tempmail.net",
    "tempmailaddress.com",
    "throwawaymail.com",
    "trashmail.com",
    "trashmail.net",
    "yopmail.com",
    "yopmail.fr",
    "yopmail.net",
})


def strip_cpf(raw_cpf: Optional[str]) -> str:
    return re.sub(r"\D", "", raw_cpf or "")


def format_cpf(raw_cpf: Optional[str]) -> str:
    digits = strip_cpf(raw_cpf)
    if len(digits) == 11:
        return f"{digits[:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:]}"
    return digits


def mask_cpf(raw_cpf: Optional[str]) -> str:
    """Mascara CPF para exibição segura conforme LGPD: ***.456.789-**."""
    digits = strip_cpf(raw_cpf)
    if len(digits) != 11:
        return "***.***.***-**"
    return f"***.{digits[3:6]}.{digits[6:9]}-**"


def is_valid_cpf(raw_cpf: Optional[str]) -> bool:
    """
    Valida matematicamente um CPF brasileiro conforme o algoritmo oficial dos
    dois dígitos verificadores (módulo 11) e rejeita sequências repetidas.
    """
    digits = strip_cpf(raw_cpf)
    if len(digits) != 11:
        return False
    if digits == digits[0] * 11:
        return False

    # 1º dígito verificador (pesos 10 a 2)
    sum1 = sum(int(digits[i]) * (10 - i) for i in range(9))
    rem1 = (sum1 * 10) % 11
    dv1 = 0 if rem1 == 10 else rem1
    if dv1 != int(digits[9]):
        return False

    # 2º dígito verificador (pesos 11 a 2)
    sum2 = sum(int(digits[i]) * (11 - i) for i in range(10))
    rem2 = (sum2 * 10) % 11
    dv2 = 0 if rem2 == 10 else rem2
    return dv2 == int(digits[10])


def _get_cpf_hmac_key() -> bytes:
    """
    Obtém chave secreta para HMAC-SHA-256 fora do banco de dados.
    Usa CPF_HMAC_KEY dedicada se definida, ou chave derivada do SECRET_KEY.
    """
    dedicated = os.getenv("CPF_HMAC_KEY", "").strip()
    if dedicated:
        return dedicated.encode("utf-8")
    base_secret = (getattr(settings, "SECRET_KEY", "") or "olivio-fallback-secret").encode("utf-8")
    return hmac.new(base_secret, b"olivio:cpf-hmac-key:v1", hashlib.sha256).digest()


def compute_cpf_hmac(raw_cpf: Optional[str]) -> str:
    """Gera identificador pseudonimizado irreversível HMAC-SHA-256 para o CPF normalizado."""
    digits = strip_cpf(raw_cpf)
    if len(digits) != 11:
        return ""
    return hmac.new(_get_cpf_hmac_key(), digits.encode("utf-8"), hashlib.sha256).hexdigest()


def normalize_email(raw_email: Optional[str]) -> str:
    return (raw_email or "").strip().lower()


def is_disposable_email(raw_email: Optional[str]) -> bool:
    email = normalize_email(raw_email)
    if "@" not in email:
        return False
    domain = email.rsplit("@", 1)[1].strip().lower()
    if domain in DISPOSABLE_EMAIL_DOMAINS:
        return True
    # Verifica subdomínios de domínios descartáveis conhecidos
    for bad in DISPOSABLE_EMAIL_DOMAINS:
        if domain.endswith("." + bad):
            return True
    return False


def mask_email(raw_email: Optional[str]) -> str:
    email = normalize_email(raw_email)
    if "@" not in email:
        return "***"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked = local[0] + "*" * max(1, len(local) - 1)
    else:
        masked = f"{local[0]}{'*' * (len(local) - 2)}{local[-1]}"
    return f"{masked}@{domain}"
