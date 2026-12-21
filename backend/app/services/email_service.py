"""
Serviço de e-mail transacional multi-marca via Brevo SMTP 587 (STARTTLS, DKIM + DMARC).
Padrão preserva integralmente Olívio AI; parametrizável por variáveis de ambiente para MOY.
Nunca bloqueia operações críticas se o SMTP estiver temporariamente indisponível.
"""
from email.message import EmailMessage
import os
import smtplib
from urllib.parse import urlparse

from app.core.config import settings


def _brand_ctx() -> dict:
    base_url = (settings.FRONTEND_BASE_URL or "https://olivio.com.br").rstrip("/")
    parsed = urlparse(base_url)
    ehlo_domain = parsed.hostname or "olivio.com.br"
    brand_name = (settings.BRAND_NAME or "Olívio AI").strip()
    support_email = (settings.SUPPORT_EMAIL or "suporte@olivio.com.br").strip()
    contact_email = (settings.CONTACT_EMAIL or "contato@olivio.com.br").strip()
    return {
        "brand_name": brand_name,
        "base_url": base_url,
        "ehlo_domain": ehlo_domain,
        "support_email": support_email,
        "contact_email": contact_email,
        "default_from": f"{brand_name} <{contact_email}>",
    }


def _send_smtp_sync(to_email: str, subject: str, body_text: str) -> bool:
    ctx = _brand_ctx()
    host = os.environ.get("SMTP_HOST", "smtp-relay.brevo.com").strip()
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").strip()
    sender = os.environ.get("SMTP_FROM", ctx["default_from"]).strip()

    if not user or not password or not to_email:
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(body_text)

    try:
        with smtplib.SMTP(host, port, timeout=15) as smtp:
            smtp.ehlo(ctx["ehlo_domain"])
            smtp.starttls()
            smtp.ehlo(ctx["ehlo_domain"])
            smtp.login(user, password)
            smtp.send_message(msg)
        return True
    except Exception:
        return False


def send_contract_confirmed_email(
    to_email: str,
    user_name: str,
    plan_name: str,
    period_label: str,
    amount_formatted: str,
    contract_number: str,
) -> bool:
    ctx = _brand_ctx()
    subject = f"Seu contrato {ctx['brand_name']} está disponível"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Sua contratação foi confirmada.\n\n"
        f"Plano: {plan_name}\n"
        f"Vigência: {period_label}\n"
        f"Valor: {amount_formatted}\n"
        f"Contrato: {contract_number}\n\n"
        f"Você pode consultar e baixar seu contrato em PDF a qualquer momento na seção Meus contratos "
        f"em {ctx['base_url']}/assinatura.\n\n"
        f"Obrigado por escolher {ctx['brand_name']} para sua preparação.\n\n"
        f"Equipe {ctx['brand_name']}\n"
        f"{ctx['support_email']}"
    )
    return _send_smtp_sync(to_email, subject, body)


def send_payment_pending_email(
    to_email: str,
    user_name: str,
    plan_name: str,
    amount_formatted: str,
    contract_number: str,
) -> bool:
    ctx = _brand_ctx()
    subject = f"{ctx['brand_name']} — Aceite registrado (Contrato {contract_number}) — Aguardando pagamento"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Recebemos o seu aceite eletrônico para o plano {plan_name} ({amount_formatted}).\n"
        f"Número do contrato: {contract_number}\n\n"
        f"Assim que o pagamento via AbacatePay for confirmado, sua assinatura será ativada automaticamente "
        f"e a via definitiva em PDF ficará disponível em Meus contratos ({ctx['base_url']}/assinatura).\n\n"
        f"Equipe {ctx['brand_name']}\n"
        f"{ctx['support_email']}"
    )
    return _send_smtp_sync(to_email, subject, body)


def send_password_reset_email(
    to_email: str,
    user_name: str,
    reset_url: str,
) -> bool:
    ctx = _brand_ctx()
    subject = f"{ctx['brand_name']} — Redefinição de senha"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Recebemos uma solicitação para redefinir a senha da sua conta ({ctx['brand_name']}).\n\n"
        f"Para criar uma nova senha, acesse o link abaixo (válido por 30 minutos):\n"
        f"{reset_url}\n\n"
        f"Se você não solicitou esta alteração, pode ignorar este e-mail com segurança — sua senha atual permanece inalterada.\n\n"
        f"Equipe {ctx['brand_name']}\n"
        f"{ctx['contact_email']}"
    )
    return _send_smtp_sync(to_email, subject, body)


def send_email_verification_email(
    to_email: str,
    user_name: str,
    verify_url: str,
) -> bool:
    ctx = _brand_ctx()
    subject = f"{ctx['brand_name']} — Confirme seu e-mail para começar a estudar"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Seja bem-vindo(a) ({ctx['brand_name']})! Para ativar completamente sua conta e liberar "
        f"suas ferramentas de estudo, confirme seu endereço de e-mail no link abaixo "
        f"(válido por 24 horas):\n"
        f"{verify_url}\n\n"
        f"Se você não criou esta conta, pode ignorar este e-mail com segurança.\n\n"
        f"Equipe {ctx['brand_name']}\n"
        f"{ctx['contact_email']}"
    )
    return _send_smtp_sync(to_email, subject, body)
