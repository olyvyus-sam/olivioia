// Canais oficiais confirmados pelo responsável em 30/12/2026.
// A publicação operacional não altera o conteúdo/versão dos documentos jurídicos.
export const CONTACT_EMAIL = "suporte@moy.ia.br";
export const PRIVACY_EMAIL = "privacidade@moy.ia.br";
export const CONTACT_CHANNEL_LABEL = CONTACT_EMAIL;

export const CONTACT_SUBJECTS = [
  "Informações sobre a plataforma",
  "Planos e assinaturas",
  "Dúvidas comerciais",
  "Sugestões",
  "Parcerias",
  "Outros assuntos",
] as const;

export type ContactSubject = (typeof CONTACT_SUBJECTS)[number];

/**
 * Modo de entrega do formulário de contato.
 * - "mailto": modo ativo; abre o cliente de e-mail do usuário para o canal
 *   oficial confirmado, sem simular envio automático nem armazenar mensagens.
 * - "api": preparado para integração futura com endpoint autenticado no backend
 *   (sem nunca expor credenciais de e-mail no frontend).
 */
export type ContactDeliveryMode = "mailto" | "api";

export const CONTACT_DELIVERY_MODE: ContactDeliveryMode = "mailto";

export const CONTACT_LIMITS = {
  nameMin: 3,
  nameMax: 120,
  emailMax: 160,
  messageMin: 10,
  messageMax: 2000,
  minFillTimeMs: 1500,
  rateLimitCooldownMs: 15000,
} as const;

export interface ContactFormValues {
  fullName: string;
  email: string;
  subject: string;
  message: string;
  /** Campo honeypot invisível para proteção básica contra bots/spam */
  website?: string;
}

export interface ContactFieldErrors {
  fullName?: string;
  email?: string;
  subject?: string;
  message?: string;
}

export type SupportChannelMode =
  | "coming_soon"
  | "email"
  | "chat"
  | "help_center"
  | "ticket";

export interface SupportIntegrationConfig {
  mode: SupportChannelMode;
  label?: string;
  badgeText?: string;
  href?: string;
  onOpen?: () => void;
  ariaDescription?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function sanitizeContactText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

export function validateContactForm(values: ContactFormValues): ContactFieldErrors {
  const errors: ContactFieldErrors = {};

  const fullName = sanitizeContactText(values.fullName);
  const email = sanitizeContactText(values.email);
  const subject = sanitizeContactText(values.subject);
  const message = sanitizeContactText(values.message);

  if (!fullName) {
    errors.fullName = "Informe seu nome completo.";
  } else if (fullName.length < CONTACT_LIMITS.nameMin) {
    errors.fullName = `O nome deve ter pelo menos ${CONTACT_LIMITS.nameMin} caracteres.`;
  } else if (fullName.length > CONTACT_LIMITS.nameMax) {
    errors.fullName = `O nome deve ter no máximo ${CONTACT_LIMITS.nameMax} caracteres.`;
  }

  if (!email) {
    errors.email = "Informe seu endereço de e-mail.";
  } else if (email.length > CONTACT_LIMITS.emailMax || !EMAIL_REGEX.test(email)) {
    errors.email = "Informe um endereço de e-mail válido.";
  }

  if (!subject || !(CONTACT_SUBJECTS as readonly string[]).includes(subject)) {
    errors.subject = "Selecione um assunto válido.";
  }

  if (!message) {
    errors.message = "Escreva sua mensagem.";
  } else if (message.length < CONTACT_LIMITS.messageMin) {
    errors.message = `A mensagem deve ter pelo menos ${CONTACT_LIMITS.messageMin} caracteres.`;
  } else if (message.length > CONTACT_LIMITS.messageMax) {
    errors.message = `A mensagem deve ter no máximo ${CONTACT_LIMITS.messageMax} caracteres.`;
  }

  return errors;
}

export function isLikelySpamSubmission(
  honeypotValue: string | undefined,
  formOpenedAtMs: number,
  nowMs: number = Date.now()
): boolean {
  if (honeypotValue && honeypotValue.trim().length > 0) {
    return true;
  }
  if (nowMs - formOpenedAtMs < CONTACT_LIMITS.minFillTimeMs) {
    return true;
  }
  return false;
}

export function checkContactRateLimit(
  lastSubmittedAtMs: number | null,
  nowMs: number = Date.now()
): { allowed: boolean; remainingSeconds: number } {
  if (lastSubmittedAtMs === null) {
    return { allowed: true, remainingSeconds: 0 };
  }
  const elapsed = nowMs - lastSubmittedAtMs;
  if (elapsed >= CONTACT_LIMITS.rateLimitCooldownMs) {
    return { allowed: true, remainingSeconds: 0 };
  }
  const remainingSeconds = Math.ceil(
    (CONTACT_LIMITS.rateLimitCooldownMs - elapsed) / 1000
  );
  return { allowed: false, remainingSeconds };
}

export function buildContactMailtoUrl(
  values: Pick<ContactFormValues, "fullName" | "email" | "subject" | "message">
): string {
  const fullName = sanitizeContactText(values.fullName);
  const email = sanitizeContactText(values.email);
  const subject = sanitizeContactText(values.subject);
  const message = sanitizeContactText(values.message);

  const mailSubject = `[MOY] ${subject} — ${fullName}`;
  const mailBody = [
    `Nome completo: ${fullName}`,
    `E-mail para retorno: ${email}`,
    `Assunto: ${subject}`,
    "",
    "Mensagem:",
    message,
    "",
    "---",
    "Enviado via formulário de contato da plataforma MOY (moy.ia.br)",
  ].join("\r\n");

  if (!CONTACT_EMAIL) {
    return "#canal-em-homologacao";
  }
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    mailSubject
  )}&body=${encodeURIComponent(mailBody)}`;
}
