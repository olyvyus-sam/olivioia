"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CreditCard, Lock, Mail, User } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { fetchApi } from "@/lib/api";
import { getOrCreateDeviceId, isValidCpf } from "@/lib/cpf";

function formatCpfMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9)
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(
    6,
    9
  )}-${digits.slice(9, 11)}`;
}

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [website, setWebsite] = useState(""); // honeypot anti-bot
  const cpfDigits = cpf.replace(/\D/g, "");
  const cpfInvalidLive = cpfDigits.length === 11 && !isValidCpf(cpfDigits);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    if (!acceptedTerms) {
      setErrorMessage("Para criar sua conta, é necessário ler e aceitar os Termos de Uso.");
      setLoading(false);
      return;
    }

    const rawDigits = cpf.replace(/\D/g, "");
    if (rawDigits.length !== 11) {
      setErrorMessage("Informe um CPF válido com 11 dígitos.");
      setLoading(false);
      return;
    }

    try {
      await fetchApi("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          cpf,
          email,
          password,
          role: "student",
          accepted_terms: acceptedTerms,
          marketing_opt_in: marketingOptIn,
        }),
      });

      if (typeof window !== "undefined") {
        const w = window as unknown as { dataLayer?: Array<Record<string, unknown>> };
        w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({
          event: "cadastro_trial_7_dias",
          value: 20.0,
          currency: "BRL",
        });
        w.dataLayer.push({
          event: "sign_up",
          method: "email",
        });
      }

      router.push("/login?registered=true");
    } catch (err: any) {
      setErrorMessage(err.message || "Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3 p-sm-4 bg-navy">
      <div className="card bg-cream text-charcoal border border-gold rounded-4 shadow-lg w-100" style={{ maxWidth: "460px" }}>
        <div className="card-header bg-transparent border-0 text-center pt-4 px-4 pb-2">
          <div className="d-flex justify-content-center mb-3">
            <Link href="/" className="text-decoration-none d-inline-flex">
              <BrandLogo variant="vertical" theme="light" size={56} showTagline />
            </Link>
          </div>
          <h1 className="h4 fw-extrabold text-navy mb-1">
            Criar conta de estudante
          </h1>
          <p className="text-secondary small mb-0">
            Comece hoje sua preparação personalizada para concursos
          </p>
        </div>

        <div className="card-body p-4 pt-3">
          <form onSubmit={handleSubmit}>
            {errorMessage && (
              <div className="alert alert-danger py-2 px-3 small mb-3">
                {errorMessage}
              </div>
            )}

            <div className="mb-3">
              <label htmlFor="register-fullname" className="form-label small fw-bold text-navy mb-1">
                Nome Completo
              </label>
              <div className="input-group">
                <span className="input-group-text bg-white text-secondary">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  required
                  id="register-fullname"
                  autoComplete="name"
                  placeholder="Seu nome completo"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="form-control bg-white text-charcoal"
                />
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="register-cpf" className="form-label small fw-bold text-navy mb-1">
                CPF
              </label>
              <div className="input-group">
                <span className="input-group-text bg-white text-secondary">
                  <CreditCard className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={14}
                  id="register-cpf"
                  aria-describedby="register-cpf-help"
                  placeholder="000.000.000-00"
                  value={cpf}
                  onChange={(e) => setCpf(formatCpfMask(e.target.value))}
                  className="form-control bg-white text-charcoal font-monospace"
                />
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="register-email" className="form-label small fw-bold text-navy mb-1">
                E-mail
              </label>
              <div className="input-group">
                <span className="input-group-text bg-white text-secondary">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  required
                  id="register-email"
                  autoComplete="email"
                  placeholder="seu.email@exemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="form-control bg-white text-charcoal"
                />
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="register-password" className="form-label small fw-bold text-navy mb-1">
                Senha (mínimo 8 caracteres)
              </label>
              <div className="input-group">
                <span className="input-group-text bg-white text-secondary">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  id="register-password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-control bg-white text-charcoal"
                />
              </div>
            </div>

            {/* Campo invisível honeypot anti-robô */}
            <div style={{ position: "absolute", left: "-9999px", opacity: 0, pointerEvents: "none" }} aria-hidden="true">
              <label htmlFor="register-website">Website</label>
              <input id="register-website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>

            {/* Aceite obrigatório dos Termos de Uso */}
            <div className="form-check mb-2">
              <input
                id="accept-terms-checkbox"
                type="checkbox"
                required
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="form-check-input"
              />
              <label htmlFor="accept-terms-checkbox" className="form-check-label small text-charcoal" style={{ lineHeight: 1.45 }}>
                Li e aceito os{" "}
                <Link href="/termos-de-uso" target="_blank" className="text-forest fw-bold text-decoration-underline">
                  Termos de Uso
                </Link>{" "}
                e declaro estar ciente da{" "}
                <Link href="/politica-de-privacidade" target="_blank" className="text-forest fw-bold text-decoration-underline">
                  Política de Privacidade
                </Link>{" "}
                do Olívio AI.
              </label>
            </div>

            {/* Consentimento opcional e independente para comunicações promocionais */}
            <div className="form-check mb-4">
              <input
                id="marketing-optin-checkbox"
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                className="form-check-input"
              />
              <label htmlFor="marketing-optin-checkbox" className="form-check-label small text-secondary" style={{ lineHeight: 1.45 }}>
                Desejo receber novidades, informações sobre concursos, conteúdos educacionais e ofertas do Olívio AI. <span className="text-muted">(opcional)</span>
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-navy w-100 py-2.5 rounded-3 mb-3"
              disabled={loading || !acceptedTerms}
            >
              {loading ? "Criando conta..." : "Criar Minha Conta"}
            </button>

            <div className="text-center small text-secondary">
              Já tem conta?{" "}
              <Link href="/login" className="text-forest fw-bold text-decoration-underline">
                Faça login
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
