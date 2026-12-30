"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Mail,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  buildContactMailtoUrl,
  checkContactRateLimit,
  CONTACT_CHANNEL_LABEL,
  CONTACT_DELIVERY_MODE,
  CONTACT_EMAIL,
  CONTACT_LIMITS,
  CONTACT_SUBJECTS,
  isLikelySpamSubmission,
  validateContactForm,
  type ContactFieldErrors,
  type ContactFormValues,
} from "@/lib/contact";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const INITIAL_VALUES: ContactFormValues = {
  fullName: "",
  email: "",
  subject: "",
  message: "",
  website: "",
};

export function ContactModal({ isOpen, onClose }: ContactModalProps) {
  const titleId = useId();
  const descId = useId();
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const openedAtRef = useRef<number>(Date.now());
  const lastSubmittedAtRef = useRef<number | null>(null);

  const [values, setValues] = useState<ContactFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<ContactFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [mailtoHref, setMailtoHref] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Controla foco inicial, bloqueio de scroll e fechamento via tecla Escape
  useEffect(() => {
    if (!isOpen) return;

    openedAtRef.current = Date.now();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFieldChange = (
    field: keyof ContactFormValues,
    value: string
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field !== "website" && errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) setFormError(null);
  };

  const triggerMailto = (href: string) => {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.rel = "noopener noreferrer";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const now = Date.now();

    // Proteção básica anti-spam (honeypot + tempo mínimo de preenchimento)
    if (isLikelySpamSubmission(values.website, openedAtRef.current, now)) {
      setFormError(
        "Não foi possível validar o envio. Aguarde alguns segundos e tente novamente."
      );
      return;
    }

    // Limitação de requisições (cooldown entre envios)
    const rateCheck = checkContactRateLimit(lastSubmittedAtRef.current, now);
    if (!rateCheck.allowed) {
      setFormError(
        `Aguarde ${rateCheck.remainingSeconds}s antes de iniciar um novo envio.`
      );
      return;
    }

    // Validação dos campos
    const validationErrors = validateContactForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setFormError("Verifique os campos destacados antes de continuar.");
      return;
    }

    setErrors({});
    lastSubmittedAtRef.current = now;

    if (CONTACT_DELIVERY_MODE !== "mailto") {
      setFormError(
        "Os canais oficiais de atendimento estão em processo de homologação. Use a área autenticada da plataforma ou a Central de Privacidade."
      );
      return;
    }

    if (CONTACT_DELIVERY_MODE === "mailto") {
      // Sem serviço SMTP/e-mail configurado no servidor: gera link mailto funcional
      // sem simular envio automático.
      const href = buildContactMailtoUrl({
        fullName: values.fullName,
        email: values.email,
        subject: values.subject,
        message: values.message,
      });
      setMailtoHref(href);
      triggerMailto(href);
    }
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_CHANNEL_LABEL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      setCopiedEmail(false);
    }
  };

  const handleBackToForm = () => {
    setMailtoHref(null);
    setFormError(null);
  };

  const handleCloseAndReset = () => {
    setMailtoHref(null);
    setFormError(null);
    setErrors({});
    onClose();
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3 font-sans"
      style={{
        zIndex: 1080,
        backgroundColor: "rgba(15, 33, 54, 0.72)",
        backdropFilter: "blur(4px)",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleCloseAndReset();
        }
      }}
    >
      <div
        className="w-100 rounded-4 overflow-hidden shadow-lg d-flex flex-column"
        style={{
          maxWidth: "560px",
          maxHeight: "92vh",
          backgroundColor: "#FFFDF9",
          border: "1px solid rgba(214, 180, 106, 0.45)",
        }}
      >
        {/* Cabeçalho institucional azul-marinho + dourado */}
        <div
          className="px-4 py-3.5 d-flex align-items-start justify-content-between gap-3"
          style={{
            backgroundColor: "#142B45",
            borderBottom: "1px solid rgba(214, 180, 106, 0.35)",
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
              style={{
                width: "40px",
                height: "40px",
                backgroundColor: "rgba(214, 180, 106, 0.16)",
                border: "1px solid rgba(214, 180, 106, 0.45)",
                color: "#D6B46A",
              }}
            >
              <Mail size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div>
              <h2
                id={titleId}
                className="h5 fw-bold mb-0 font-display"
                style={{ color: "#F4F1E8" }}
              >
                Fale com a MOY
              </h2>
              <p
                id={descId}
                className="small mb-0 mt-1"
                style={{ color: "rgba(244, 241, 232, 0.8)" }}
              >
                Envie sua dúvida, sugestão ou proposta comercial para nossa equipe.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseAndReset}
            className="btn btn-sm d-inline-flex align-items-center justify-content-center rounded-2 p-1.5"
            aria-label="Fechar janela de contato"
            style={{
              color: "#F4F1E8",
              backgroundColor: "rgba(244, 241, 232, 0.08)",
              border: "1px solid rgba(244, 241, 232, 0.16)",
            }}
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Corpo do modal */}
        <div className="p-4 overflow-y-auto">
          {mailtoHref ? (
            <div className="d-flex flex-column gap-3">
              <div
                className="p-3.5 rounded-3 d-flex align-items-start gap-3"
                style={{
                  backgroundColor: "#F4F1E8",
                  border: "1px solid rgba(20, 43, 69, 0.16)",
                }}
              >
                <Mail
                  size={20}
                  strokeWidth={1.8}
                  className="flex-shrink-0 mt-1"
                  style={{ color: "#142B45" }}
                  aria-hidden="true"
                />
                <div className="small" style={{ color: "#292D32", lineHeight: 1.6 }}>
                  <p className="fw-semibold mb-1" style={{ color: "#142B45" }}>
                    Seu aplicativo de e-mail foi aberto para concluir o envio.
                  </p>
                  <p className="mb-0">
                    A mensagem ainda <strong>não foi enviada automaticamente</strong>.
                    Confira os dados preenchidos no seu cliente de e-mail e clique em
                    enviar para{" "}
                    <span className="fw-semibold" style={{ color: "#142B45" }}>
                      {CONTACT_CHANNEL_LABEL}
                    </span>
                    .
                  </p>
                </div>
              </div>

              <div className="d-flex flex-column flex-sm-row gap-2">
                <a
                  href={mailtoHref}
                  className="btn btn-gold flex-grow-1 d-inline-flex align-items-center justify-content-center gap-2 py-2.5"
                >
                  <ExternalLink size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>Abrir aplicativo de e-mail</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="btn d-inline-flex align-items-center justify-content-center gap-2 py-2.5 px-3"
                  style={{
                    backgroundColor: "#F4F1E8",
                    color: "#142B45",
                    border: "1px solid rgba(20, 43, 69, 0.22)",
                    fontWeight: 600,
                  }}
                >
                  {copiedEmail ? (
                    <>
                      <Check size={16} strokeWidth={2} aria-hidden="true" />
                      <span>E-mail copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy size={16} strokeWidth={1.8} aria-hidden="true" />
                      <span>Copiar e-mail</span>
                    </>
                  )}
                </button>
              </div>

              <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                <button
                  type="button"
                  onClick={handleBackToForm}
                  className="btn btn-link btn-sm text-decoration-none px-0 fw-semibold"
                  style={{ color: "#142B45" }}
                >
                  Editar mensagem
                </button>
                <button
                  type="button"
                  onClick={handleCloseAndReset}
                  className="btn btn-sm px-3"
                  style={{
                    color: "#292D32",
                    backgroundColor: "transparent",
                    border: "1px solid rgba(20, 43, 69, 0.2)",
                  }}
                >
                  Fechar
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="d-flex flex-column gap-3">
              {/* Campo honeypot oculto contra spam automatizado */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: "-9999px",
                  width: "1px",
                  height: "1px",
                  overflow: "hidden",
                }}
              >
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={values.website ?? ""}
                  onChange={(e) => handleFieldChange("website", e.target.value)}
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="d-flex align-items-start gap-2 p-3 rounded-3 small"
                  style={{
                    backgroundColor: "rgba(185, 28, 28, 0.08)",
                    border: "1px solid rgba(185, 28, 28, 0.28)",
                    color: "#991B1B",
                  }}
                >
                  <AlertCircle
                    size={16}
                    strokeWidth={2}
                    className="flex-shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="contact-full-name"
                  className="form-label small fw-semibold mb-1"
                  style={{ color: "#142B45" }}
                >
                  Nome completo <span className="text-danger">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="contact-full-name"
                  name="fullName"
                  type="text"
                  required
                  maxLength={CONTACT_LIMITS.nameMax}
                  autoComplete="name"
                  placeholder="Digite seu nome completo"
                  value={values.fullName}
                  onChange={(e) => handleFieldChange("fullName", e.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? "contact-full-name-error" : undefined}
                  className={`form-control ${errors.fullName ? "is-invalid" : ""}`}
                />
                {errors.fullName && (
                  <div
                    id="contact-full-name-error"
                    role="alert"
                    className="invalid-feedback d-block"
                  >
                    {errors.fullName}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="form-label small fw-semibold mb-1"
                  style={{ color: "#142B45" }}
                >
                  E-mail <span className="text-danger">*</span>
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  required
                  maxLength={CONTACT_LIMITS.emailMax}
                  autoComplete="email"
                  placeholder="voce@exemplo.com.br"
                  value={values.email}
                  onChange={(e) => handleFieldChange("email", e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "contact-email-error" : undefined}
                  className={`form-control ${errors.email ? "is-invalid" : ""}`}
                />
                {errors.email && (
                  <div
                    id="contact-email-error"
                    role="alert"
                    className="invalid-feedback d-block"
                  >
                    {errors.email}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="form-label small fw-semibold mb-1"
                  style={{ color: "#142B45" }}
                >
                  Assunto <span className="text-danger">*</span>
                </label>
                <select
                  id="contact-subject"
                  name="subject"
                  required
                  value={values.subject}
                  onChange={(e) => handleFieldChange("subject", e.target.value)}
                  aria-invalid={Boolean(errors.subject)}
                  aria-describedby={errors.subject ? "contact-subject-error" : undefined}
                  className={`form-select ${errors.subject ? "is-invalid" : ""}`}
                >
                  <option value="">Selecione um assunto...</option>
                  {CONTACT_SUBJECTS.map((subjectOption) => (
                    <option key={subjectOption} value={subjectOption}>
                      {subjectOption}
                    </option>
                  ))}
                </select>
                {errors.subject && (
                  <div
                    id="contact-subject-error"
                    role="alert"
                    className="invalid-feedback d-block"
                  >
                    {errors.subject}
                  </div>
                )}
              </div>

              <div>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label
                    htmlFor="contact-message"
                    className="form-label small fw-semibold mb-0"
                    style={{ color: "#142B45" }}
                  >
                    Mensagem <span className="text-danger">*</span>
                  </label>
                  <span
                    className="text-secondary tabular-nums"
                    style={{ fontSize: "0.75rem" }}
                  >
                    {values.message.length}/{CONTACT_LIMITS.messageMax}
                  </span>
                </div>
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  rows={4}
                  maxLength={CONTACT_LIMITS.messageMax}
                  placeholder="Escreva sua mensagem com o máximo de detalhes..."
                  value={values.message}
                  onChange={(e) => handleFieldChange("message", e.target.value)}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? "contact-message-error" : undefined}
                  className={`form-control ${errors.message ? "is-invalid" : ""}`}
                />
                {errors.message && (
                  <div
                    id="contact-message-error"
                    role="alert"
                    className="invalid-feedback d-block"
                  >
                    {errors.message}
                  </div>
                )}
              </div>

              <div
                className="d-flex align-items-start gap-2 p-2.5 rounded-3"
                style={{
                  backgroundColor: "#F4F1E8",
                  border: "1px solid rgba(20, 43, 69, 0.1)",
                  fontSize: "0.78rem",
                  color: "#4B5563",
                  lineHeight: 1.5,
                }}
              >
                <ShieldCheck
                  size={15}
                  strokeWidth={1.8}
                  className="flex-shrink-0 mt-0.5"
                  style={{ color: "#174D3A" }}
                  aria-hidden="true"
                />
                <span>
                  Os canais externos de atendimento estão em processo de homologação.
                  Nenhum e-mail ou WhatsApp não confirmado é publicado.{" "}
                  <span className="fw-semibold" style={{ color: "#142B45" }}>
                    {CONTACT_CHANNEL_LABEL}
                  </span>
                  . Seus dados pessoais são usados exclusivamente para retorno ao contato
                  (LGPD).
                </span>
              </div>

              <div className="d-flex flex-column-reverse flex-sm-row justify-content-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCloseAndReset}
                  className="btn px-4 py-2"
                  style={{
                    color: "#292D32",
                    backgroundColor: "transparent",
                    border: "1px solid rgba(20, 43, 69, 0.22)",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-gold px-4 py-2 d-inline-flex align-items-center justify-content-center gap-2"
                >
                  <Send size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>Enviar mensagem</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
