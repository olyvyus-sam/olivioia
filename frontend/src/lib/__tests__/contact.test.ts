import { describe, expect, it } from "vitest";
import {
  buildContactMailtoUrl,
  checkContactRateLimit,
  CONTACT_DELIVERY_MODE,
  CONTACT_EMAIL,
  CONTACT_SUBJECTS,
  PRIVACY_EMAIL,
  isLikelySpamSubmission,
  validateContactForm,
} from "../contact";

describe("contact utilities", () => {
  it("publishes owner-confirmed official channels and keeps all 6 required subjects", () => {
    expect(CONTACT_EMAIL).toBe("suporte@moy.ia.br");
    expect(PRIVACY_EMAIL).toBe("privacidade@moy.ia.br");
    expect(CONTACT_DELIVERY_MODE).toBe("mailto");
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

  it("builds a functional mailto link for the confirmed official support channel", () => {
    const url = buildContactMailtoUrl({
      fullName: "João Oliveira",
      email: "joao@exemplo.com",
      subject: "Parcerias",
      message: "Olá! Temos interesse em parceria institucional com a MOY.",
    });

    expect(url).toMatch(/^mailto:suporte@moy\.ia\.br\?subject=/);
    expect(decodeURIComponent(url)).toContain("[MOY] Parcerias — João Oliveira");
    expect(decodeURIComponent(url)).toContain("Olá! Temos interesse em parceria institucional com a MOY.");
    expect(url).not.toContain("olivio");
    expect(url).not.toContain("gmail.com");
  });
});
