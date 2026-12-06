"""
Serviço de e-mail transacional do Olívio AI via Brevo SMTP 587 (STARTTLS, DKIM + DMARC).
Nunca bloqueia operações críticas se o SMTP estiver temporariamente indisponível.
"""
from email.message import EmailMessage
import os
import smtplib
from typing import Optional


def _send_smtp_sync(to_email: str, subject: str, body_text: str) -> bool:
    host = os.environ.get("SMTP_HOST", "smtp-relay.brevo.com").strip()
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").strip()
    sender = os.environ.get("SMTP_FROM", "Olívio AI <contato@olivio.com.br>").strip()

    if not user or not password or not to_email:
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(body_text)

    try:
        with smtplib.SMTP(host, port, timeout=15) as smtp:
            smtp.ehlo("olivio.com.br")
            smtp.starttls()
            smtp.ehlo("olivio.com.br")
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
    subject = "Seu contrato Olívio AI está disponível"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Sua contratação foi confirmada.\n\n"
        f"Plano: {plan_name}\n"
        f"Vigência: {period_label}\n"
        f"Valor: {amount_formatted}\n"
        f"Contrato: {contract_number}\n\n"
        f"Você pode consultar e baixar seu contrato em PDF a qualquer momento na seção Meus contratos "
        f"em https://olivio.com.br/assinatura.\n\n"
        f"Obrigado por escolher o Olívio AI para sua preparação.\n\n"
        f"Equipe Olívio AI\n"
        f"suporte@olivio.com.br"
    )
    return _send_smtp_sync(to_email, subject, body)


def send_payment_pending_email(
    to_email: str,
    user_name: str,
    plan_name: str,
    amount_formatted: str,
    contract_number: str,
) -> bool:
    subject = f"Olívio AI — Aceite registrado (Contrato {contract_number}) — Aguardando pagamento"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Recebemos o seu aceite eletrônico para o plano {plan_name} ({amount_formatted}).\n"
        f"Número do contrato: {contract_number}\n\n"
        f"Assim que o pagamento via AbacatePay for confirmado, sua assinatura será ativada automaticamente "
        f"e a via definitiva em PDF ficará disponível em Meus contratos (https://olivio.com.br/assinatura).\n\n"
        f"Equipe Olívio AI\n"
        f"suporte@olivio.com.br"
    )
    return _send_smtp_sync(to_email, subject, body)


def send_password_reset_email(
    to_email: str,
    user_name: str,
    reset_url: str,
) -> bool:
    subject = "Olívio AI — Redefinição de senha"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Recebemos uma solicitação para redefinir a senha da sua conta no Olívio AI.\n\n"
        f"Para criar uma nova senha, acesse o link abaixo (válido por 30 minutos):\n"
        f"{reset_url}\n\n"
        f"Se você não solicitou esta alteração, pode ignorar este e-mail com segurança — sua senha atual permanece inalterada.\n\n"
        f"Equipe Olívio AI\n"
        f"contato@olivio.com.br"
    )
    return _send_smtp_sync(to_email, subject, body)


def send_email_verification_email(
    to_email: str,
    user_name: str,
    verify_url: str,
) -> bool:
    subject = "Olívio AI — Confirme seu e-mail para começar a estudar"
    body = (
        f"Olá, {user_name}!\n\n"
        f"Seja bem-vindo(a) ao Olívio AI! Para ativar completamente sua conta e liberar "
        f"suas ferramentas de estudo, confirme seu endereço de e-mail no link abaixo "
        f"(válido por 24 horas):\n"
        f"{verify_url}\n\n"
        f"Se você não criou esta conta, pode ignorar este e-mail com segurança.\n\n"
        f"Equipe Olívio AI\n"
        f"contato@olivio.com.br"
    )
    return _send_smtp_sync(to_email, subject, body)
