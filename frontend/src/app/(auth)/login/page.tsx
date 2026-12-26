"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useRouter } from "next/navigation";
import { normalizeAllowedPlan, readPendingPlan, savePendingPlan } from "@/lib/pending-plan";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { AuthTokens } from "@/types/auth";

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

export default function LoginPage() {
  const router = useRouter();
  const getRedirectUrl = () => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const explicitRedirect = params.get("redirect");
      if (explicitRedirect && explicitRedirect.startsWith("/") && !explicitRedirect.startsWith("//")) {
        return explicitRedirect;
      }
      const queryPlan = normalizeAllowedPlan(params.get("plan") || params.get("plano"));
      if (queryPlan) {
        savePendingPlan(queryPlan);
        return `/assinatura?plan=${queryPlan}`;
      }
      const pendingPlan = readPendingPlan();
      if (pendingPlan) {
        return `/assinatura?plan=${pendingPlan}`;
      }
      return "/dashboard";
    }
    return "/dashboard";
  };
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryCpf, setRecoveryCpf] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [maskedEmailResult, setMaskedEmailResult] = useState<string | null>(null);
  const [recoverySuccessMessage, setRecoverySuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    try {
      const data = await fetchApi<AuthTokens>("/auth/login/json", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      if (typeof window !== "undefined") {
        localStorage.removeItem("concurso_token");
        localStorage.removeItem("concurso_refresh_token");
      }

      router.push(getRedirectUrl());
    } catch (err: any) {
      setErrorMessage(err.message || "Erro ao conectar com a API");
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryLoading(true);
    setRecoveryError(null);
    setMaskedEmailResult(null);
                      setRecoverySuccessMessage(null);

    try {
      const res = await fetchApi<{ masked_email: string; message: string }>(
        "/auth/forgot-password-cpf",
        {
          method: "POST",
          body: JSON.stringify({ cpf: recoveryCpf }),
        }
      );
      setMaskedEmailResult(res.masked_email || null);
      setRecoverySuccessMessage(res.message || "Se o CPF informado estiver cadastrado, enviaremos as instruções de recuperação para o e-mail vinculado.");
    } catch (err: any) {
      setRecoveryError(
        err.message || "Não foi possível localizar o CPF informado."
      );
    } finally {
      setRecoveryLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-start align-items-md-center justify-content-center px-3 pt-4 px-sm-4 pt-sm-4 pb-md-4 bg-navy moy-login-shell">
      <style>{`
        .moy-login-shell {
          padding-bottom: 15rem !important;
        }
        @media (max-width: 767.98px) {
          .moy-login-shell {
            padding-bottom: 26rem !important;
          }
        }
      `}</style>
      <div className="card bg-cream text-charcoal border border-gold rounded-4 shadow-lg w-100" style={{ maxWidth: "440px" }}>
        <div className="card-header bg-transparent border-0 text-center pt-4 px-4 pb-2">
          <div className="d-flex justify-content-center mb-3">
            <Link href="/" className="text-decoration-none d-inline-flex">
              <BrandLogo variant="vertical" theme="light" size={56} showTagline />
            </Link>
          </div>
          <h1 className="h4 fw-extrabold text-navy mb-1">
            {recoveryMode ? "Recuperar Senha" : "Acesse sua conta"}
          </h1>
          <p className="text-secondary small mb-0">
            {recoveryMode
              ? "Informe o seu CPF cadastrado para enviarmos o link de redefinição ao seu e-mail"
              : "Entre para continuar seus estudos e revisões personalizadas"}
          </p>
        </div>

        <div className="card-body p-4 pt-3">
          {!recoveryMode ? (
            <form onSubmit={handleSubmit}>
              {errorMessage && (
                <div className="alert alert-danger py-2 px-3 small mb-3">
                  {errorMessage}
                </div>
              )}

              <div className="mb-3">
                <label className="form-label small fw-bold text-navy mb-1">
                  E-mail
                </label>
                <div className="input-group">
                  <span className="input-group-text bg-white text-secondary">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    required
                    placeholder="seu.email@exemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="form-control bg-white text-charcoal"
                  />
                </div>
              </div>

              <div className="mb-4">
                <label htmlFor="login-password" className="form-label small fw-bold text-navy mb-1">
                  Senha
                </label>
                <div className="input-group">
                  <span className="input-group-text bg-white text-secondary">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    id="login-password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="form-control bg-white text-charcoal"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="btn btn-outline-secondary bg-white text-secondary"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    title={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-navy w-100 py-2.5 rounded-3 mb-3"
                disabled={loading}
              >
                {loading ? "Entrando..." : "Acessar Plataforma"}
              </button>

              <div className="text-center small text-secondary">
                <div className="mb-2">
                  Ainda não tem conta?{" "}
                  <Link href="/register" className="text-forest fw-bold text-decoration-underline">
                    Cadastre-se
                  </Link>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryMode(true);
                      setRecoveryError(null);
                      setMaskedEmailResult(null);
                      setRecoverySuccessMessage(null);
                    }}
                    className="btn btn-link btn-sm text-navy fw-semibold text-decoration-underline p-0"
                  >
                    Esqueceu a senha? Clique aqui para recuperar
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRecoverySubmit}>
              {recoveryError && (
                <div className="alert alert-danger py-2 px-3 small mb-3">
                  {recoveryError}
                </div>
              )}

              {recoverySuccessMessage ? (
                <div className="alert alert-success text-center p-3 mb-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald mx-auto mb-2" />
                  <div className="fw-bold text-navy small mb-1">
                    Solicitação processada!
                  </div>
                  <div className="small text-charcoal">
                    {recoverySuccessMessage}
                    {maskedEmailResult && (
                      <div className="mt-2">
                        <strong className="font-monospace bg-white px-2 py-0.5 rounded border border-gold d-inline-block">
                          {maskedEmailResult}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mb-3">
                  <label className="form-label small fw-bold text-navy mb-1">
                    CPF Cadastrado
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
                      placeholder="000.000.000-00"
                      value={recoveryCpf}
                      onChange={(e) => setRecoveryCpf(formatCpfMask(e.target.value))}
                      className="form-control bg-white text-charcoal font-monospace"
                    />
                  </div>
                  <div className="form-text" style={{ fontSize: "11px" }}>
                    Digite apenas os números; a formatação xxx.xxx.xxx-xx é automática.
                  </div>
                </div>
              )}

              {!recoverySuccessMessage && (
                <button
                  type="submit"
                  className="btn btn-gold w-100 py-2.5 rounded-3 mb-3 d-flex align-items-center justify-content-center gap-2"
                  disabled={recoveryLoading || recoveryCpf.length < 14}
                >
                  <KeyRound className="w-4 h-4" />
                  {recoveryLoading ? "Verificando CPF..." : "Recuperar minha senha"}
                </button>
              )}

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryMode(false);
                    setRecoveryCpf("");
                    setRecoveryError(null);
                    setMaskedEmailResult(null);
                      setRecoverySuccessMessage(null);
                  }}
                  className="btn btn-link btn-sm text-navy fw-semibold d-inline-flex align-items-center gap-1 text-decoration-none"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Voltar para o login
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
