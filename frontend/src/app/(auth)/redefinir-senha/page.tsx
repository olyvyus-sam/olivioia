"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { fetchApi } from "@/lib/api";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Link de redefinição ausente ou inválido. Solicite um novo na tela de login.");
      return;
    }
    if (newPassword.length < 8) {
      setError("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("As senhas digitadas não coincidem.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetchApi<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      setSuccessMsg(res.message || "Senha redefinida com sucesso!");
    } catch (err: any) {
      setError(err?.message || "Não foi possível redefinir sua senha. Solicite um novo link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3 p-sm-4 bg-navy">
      <div className="card bg-cream text-charcoal border border-gold rounded-4 shadow-lg w-100" style={{ maxWidth: "440px" }}>
        <div className="card-header bg-transparent border-0 text-center pt-4 px-4 pb-2">
          <div className="d-flex justify-content-center mb-3">
            <Link href="/" className="text-decoration-none d-inline-flex">
              <BrandLogo variant="vertical" theme="light" size={56} showTagline />
            </Link>
          </div>
          <h1 className="h4 fw-extrabold text-navy mb-1">Criar nova senha</h1>
          <p className="text-secondary small mb-0">
            Digite abaixo sua nova senha de acesso ao Olivio AI
          </p>
        </div>

        <div className="card-body p-4 pt-3">
          {error && <div className="alert alert-danger py-2 px-3 small mb-3">{error}</div>}

          {successMsg ? (
            <div className="alert alert-success text-center p-3 mb-3">
              <CheckCircle2 className="w-6 h-6 text-emerald mx-auto mb-2" />
              <div className="fw-bold text-navy small mb-1">{successMsg}</div>
              <Link href="/login" className="btn btn-navy btn-sm mt-3 px-4 fw-semibold">
                Ir para o login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label htmlFor="reset-new-password" className="form-label small fw-bold text-navy mb-1">
                  Nova senha (mínimo 8 caracteres)
                </label>
                <div className="input-group">
                  <span className="input-group-text bg-white text-secondary">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    id="reset-new-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="form-control bg-white text-charcoal"
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary bg-white"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="mb-3">
                <label htmlFor="reset-confirm-password" className="form-label small fw-bold text-navy mb-1">
                  Confirmar nova senha
                </label>
                <div className="input-group">
                  <span className="input-group-text bg-white text-secondary">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    id="reset-confirm-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="form-control bg-white text-charcoal"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !token}
                className="btn btn-gold w-100 py-2.5 rounded-3 fw-bold mb-3"
              >
                {loading ? "Salvando nova senha..." : "Salvar nova senha"}
              </button>

              <div className="text-center small">
                <Link href="/login" className="text-navy fw-semibold text-decoration-underline">
                  Voltar para o login
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RedefinirSenhaPage() {
  return (
    <Suspense fallback={<div className="min-vh-100 bg-navy" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
