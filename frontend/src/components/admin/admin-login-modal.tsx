"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from "lucide-react";
import { adminLogin, fetchAdminApi, fetchAdminMe } from "@/lib/admin-api";
import { BrandLogo } from "@/components/ui/brand-logo";

interface AdminLoginModalProps {
  onSuccess: () => void;
}

type ModalStep = "credentials" | "mfa_verify" | "mfa_setup" | "mfa_recover";

export function AdminLoginModal({ onSuccess }: AdminLoginModalProps) {
  const [step, setStep] = useState<ModalStep>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [setupUri, setSetupUri] = useState<string | null>(null);
  const [issuedRecoveryCodes, setIssuedRecoveryCodes] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminMe()
      .then((me) => {
        if (!active) return;
        if (me.mfa_verified) {
          onSuccess();
        } else {
          setStep("mfa_verify");
        }
      })
      .catch(() => {
        // Not authenticated yet; stay on credentials step
      });
    return () => {
      active = false;
    };
  }, [onSuccess]);

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Informe suas credenciais administrativas.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await adminLogin(email.trim(), password);
      const me = await fetchAdminMe();
      if (me.mfa_verified) {
        onSuccess();
        return;
      }
      setStep("mfa_verify");
    } catch (err: any) {
      setError(err?.message || "Não foi possível autenticar no console gerencial.");
    } finally {
      setLoading(false);
    }
  };

  const handleStartMfaSetup = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminApi<{ secret?: string; manual_entry_key?: string; otpauth_uri?: string }>("/api/v1/auth/admin/mfa/setup", { method: "POST" });
      setSetupSecret(data.secret || data.manual_entry_key || null);
      setSetupUri(data.otpauth_uri || null);
      setStep("mfa_setup");
    } catch (err: any) {
      setError(err?.message || "Falha ao iniciar cadastro do autenticador TOTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleMfaConfirmOrVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpCode.trim()) {
      setError("Informe o código TOTP de 6 dígitos.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const endpoint = step === "mfa_setup" ? "/api/v1/auth/admin/mfa/confirm" : "/api/v1/auth/admin/mfa/verify";
      const data = await fetchAdminApi<{ recovery_codes?: string[] }>(endpoint, {
        method: "POST",
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      if (step === "mfa_setup" && Array.isArray(data?.recovery_codes)) {
        setIssuedRecoveryCodes(data.recovery_codes);
        return;
      }
      onSuccess();
    } catch (err: any) {
      setError(err?.message || "Código TOTP inválido ou expirado.");
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryCode.trim()) {
      setError("Informe um código de recuperação de uso único.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await fetchAdminApi("/api/v1/auth/admin/mfa/recover", {
        method: "POST",
        body: JSON.stringify({ recovery_code: recoveryCode.trim() }),
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || "Código de recuperação inválido.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
      style={{
        zIndex: 2000,
        backgroundColor: "rgba(11, 21, 34, 0.88)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
      }}
    >
      <div
        className="w-100 rounded-4 shadow-lg overflow-hidden"
        style={{
          maxWidth: "460px",
          backgroundColor: "var(--surface)",
          color: "var(--charcoal)",
          border: "1.5px solid rgba(214, 180, 106, 0.45)",
        }}
      >
        <div
          className="px-4 py-4 text-center"
          style={{
            backgroundColor: "var(--navy)",
            color: "#F4F1E8",
            borderBottom: "1px solid rgba(214, 180, 106, 0.35)",
          }}
        >
          <div className="d-flex justify-content-center mb-3">
            <BrandLogo size={54} />
          </div>
          <span
            className="badge rounded-pill px-3 py-1.5 fw-bold mb-2 d-inline-flex align-items-center gap-1.5"
            style={{ backgroundColor: "rgba(23, 77, 58, 0.9)", color: "#DFC079", fontSize: "0.78rem" }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Acesso Restrito • Console Gerencial
          </span>
          <h1 id="admin-login-title" className="h4 fw-extrabold mb-1" style={{ color: "#F4F1E8" }}>
            Moy IA <span className="text-gold">Gestão</span>
          </h1>
          <p className="mb-0" style={{ fontSize: "0.85rem", color: "#D6DEEA" }}>
            Autenticação administrativa isolada com MFA/TOTP obrigatório.
          </p>
        </div>

        <div className="p-4">
          {error && (
            <div className="alert alert-danger d-flex align-items-center gap-2 py-2 px-3 mb-3" style={{ fontSize: "0.85rem" }} role="alert">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {issuedRecoveryCodes ? (
            <div data-testid="admin-mfa-recovery-codes">
              <div className="alert alert-warning small">
                <strong>MFA ativado!</strong> Guarde seus códigos de recuperação de uso único em local seguro. Eles não serão exibidos novamente.
              </div>
              <pre className="bg-light border rounded p-2 small mb-3">{issuedRecoveryCodes.join("\n")}</pre>
              <button type="button" className="btn btn-primary w-100 fw-bold" onClick={onSuccess}>
                Entrar no Console Gerencial
              </button>
            </div>
          ) : step === "credentials" ? (
            <form onSubmit={handleCredentialsSubmit} className="d-flex flex-column gap-3">
              <div>
                <label htmlFor="admin-email" className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
                  E-mail administrativo
                </label>
                <div className="input-group">
                  <span className="input-group-text bg-light"><Mail className="w-4 h-4 text-muted" /></span>
                  <input
                    id="admin-email"
                    type="email"
                    className="form-control"
                    placeholder="admin@moy.ia.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Senha
                </label>
                <div className="input-group">
                  <span className="input-group-text bg-light"><Lock className="w-4 h-4 text-muted" /></span>
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    className="form-control"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary w-100 fw-bold py-2 mt-1">
                {loading ? "Validando..." : "Continuar para verificação MFA"}
              </button>

              <div className="text-center mt-1">
                <Link href="/" className="small text-muted text-decoration-none">
                  Voltar à página inicial
                </Link>
              </div>
            </form>
          ) : step === "mfa_recover" ? (
            <form onSubmit={handleRecoverySubmit} className="d-flex flex-column gap-3" data-testid="admin-mfa-recover-form">
              <div>
                <label htmlFor="admin-recovery-code" className="form-label fw-semibold small">
                  Código de recuperação (uso único)
                </label>
                <input
                  id="admin-recovery-code"
                  type="text"
                  className="form-control font-monospace"
                  placeholder="XXXX-XXXX"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  required
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-warning w-100 fw-bold">
                {loading ? "Validando..." : "Recuperar acesso administrativo"}
              </button>
              <button type="button" className="btn btn-link btn-sm" onClick={() => setStep("mfa_verify")}>
                Voltar ao código TOTP
              </button>
            </form>
          ) : (
            <form onSubmit={handleMfaConfirmOrVerify} className="d-flex flex-column gap-3" data-testid="admin-mfa-form">
              {step === "mfa_setup" && setupSecret && (
                <div className="alert alert-info small mb-1">
                  <div className="fw-bold mb-1">Configure seu autenticador (TOTP):</div>
                  <div className="font-monospace small user-select-all" data-testid="admin-mfa-secret">{setupSecret}</div>
                  {setupUri && <div className="text-muted text-truncate mt-1" style={{ fontSize: "0.72rem" }}>{setupUri}</div>}
                </div>
              )}

              <div>
                <label htmlFor="admin-totp-code" className="form-label fw-semibold small d-flex align-items-center gap-1">
                  <KeyRound className="w-4 h-4" />
                  Código TOTP (6 dígitos)
                </label>
                <input
                  id="admin-totp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  className="form-control text-center font-monospace fs-5"
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  required
                />
              </div>

              <button type="submit" disabled={loading} className="btn btn-primary w-100 fw-bold">
                {loading ? "Verificando..." : step === "mfa_setup" ? "Confirmar e ativar MFA" : "Validar código MFA"}
              </button>

              <div className="d-flex justify-content-between">
                {step === "mfa_verify" && (
                  <button type="button" className="btn btn-link btn-sm p-0" onClick={handleStartMfaSetup} disabled={loading}>
                    Primeiro acesso? Configurar TOTP
                  </button>
                )}
                <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setStep("mfa_recover")}>
                  Usar código de recuperação
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
