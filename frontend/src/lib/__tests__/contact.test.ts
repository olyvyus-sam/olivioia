import { describe, expect, it } from "vitest";
import {
  buildContactMailtoUrl,
  checkContactRateLimit,
  CONTACT_EMAIL,
  CONTACT_SUBJECTS,
  isLikelySpamSubmission,
  validateContactForm,
} from "../contact";

describe("contact utilities", () => {
  it("exposes official destination email and all 6 required subjects", () => {
    expect(CONTACT_EMAIL).toBe("olivioai.concursos@gmail.com");
    expect(CONTACT_SUBJECTS).toEqual([
      "Informações sobre a plataforma",
      "Planos e assinaturas",
      "Dúvidas comerciais",
      "Sugestões",
      "Parcerias",
      "Outros assuntos",
    ]);
  });

  it("validates missing and invalid fields accurately", () => {
    const errors = validateContactForm({
      fullName: "Jo",
      email: "invalido@",
      subject: "Assunto inexistente",
      message: "Curto",
    });

    expect(errors.fullName).toBeDefined();
    expect(errors.email).toBeDefined();
    expect(errors.subject).toBeDefined();
    expect(errors.message).toBeDefined();
  });

  it("accepts valid form payloads with zero errors", () => {
    const errors = validateContactForm({
      fullName: "Maria Clara Silva",
      email: "maria.clara@exemplo.com.br",
      subject: "Planos e assinaturas",
      message: "Gostaria de confirmar as condições do plano semestral via PIX.",
    });

    expect(errors).toEqual({});
  });

  it("detects spam via honeypot or instant bot submission", () => {
    const now = 1_700_000_000_000;
    expect(isLikelySpamSubmission("https://spam.example", now - 10_000, now)).toBe(true);
    expect(isLikelySpamSubmission("", now - 300, now)).toBe(true);
    expect(isLikelySpamSubmission("", now - 5_000, now)).toBe(false);
  });

  it("enforces rate-limit cooldown between submissions", () => {
    const now = 1_700_000_000_000;
    expect(checkContactRateLimit(null, now)).toEqual({ allowed: true, remainingSeconds: 0 });
    expect(checkContactRateLimit(now - 5_000, now)).toEqual({
      allowed: false,
      remainingSeconds: 10,
    });
    expect(checkContactRateLimit(now - 20_000, now)).toEqual({
      allowed: true,
      remainingSeconds: 0,
    });
  });

  it("builds an encoded mailto link pointing to olivioai.concursos@gmail.com", () => {
    const url = buildContactMailtoUrl({
      fullName: "João Oliveira",
      email: "joao@exemplo.com",
      subject: "Parcerias",
      message: "Olá! Temos interesse em parceria institucional com a OLIVIO AI.",
    });

    expect(url.startsWith("mailto:olivioai.concursos@gmail.com?subject=")).toBe(true);
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain("[OLIVIO AI] Parcerias — João Oliveira");
    expect(decoded).toContain("joao@exemplo.com");
    expect(decoded).toContain("parceria institucional");
  });
});
