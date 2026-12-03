"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { adminLogin } from "@/lib/admin-api";
import { BrandLogo } from "@/components/ui/brand-logo";

interface AdminLoginModalProps {
  onSuccess: () => void;
}

export function AdminLoginModal({ onSuccess }: AdminLoginModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Informe suas credenciais administrativas.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await adminLogin(email.trim(), password);
      onSuccess();
    } catch (err: any) {
      setError(err?.message || "Não foi possível autenticar no console gerencial.");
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
            OLIVIO AI <span className="text-gold">Gestão</span>
          </h1>
          <p className="mb-0" style={{ fontSize: "0.875rem", color: "rgba(244, 241, 232, 0.78)" }}>
            Autenticação administrativa isolada (sessão independente de 8 horas).
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-4 p-sm-5 d-flex flex-column gap-3">
          {error && (
            <div
              className="alert alert-danger d-flex align-items-center gap-2 py-2.5 px-3 mb-1 rounded-3"
              style={{ fontSize: "0.9rem" }}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
              E-mail ou Usuário Administrativo
            </label>
            <div className="input-group">
              <span className="input-group-text">
                <Mail className="w-4 h-4" />
              </span>
              <input
                id="admin-email"
                type="text"
                autoComplete="username"
                className="form-control"
                style={{ minHeight: "44px", fontSize: "0.95rem" }}
                placeholder="admin@olivio.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
              Senha Administrativa
            </label>
            <div className="input-group">
              <span className="input-group-text">
                <Lock className="w-4 h-4" />
              </span>
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="form-control"
                style={{ minHeight: "44px", fontSize: "0.95rem" }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar senha" : "Ver senha"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-gold w-100 py-2.5 fw-extrabold mt-2"
            style={{ minHeight: "46px", fontSize: "0.975rem" }}
          >
            {loading ? "Validando credenciais..." : "Entrar no Console Gerencial"}
          </button>

          <div className="text-center pt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            <Link
              href="/dashboard"
              className="text-decoration-none fw-semibold"
              style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}
            >
              Voltar para a Área do Estudante
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
