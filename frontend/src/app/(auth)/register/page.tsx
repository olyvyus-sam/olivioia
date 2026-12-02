"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CreditCard, GraduationCap, Lock, Mail, User } from "lucide-react";
import { fetchApi } from "@/lib/api";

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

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
        }),
      });

      router.push("/login?registered=true");
    } catch (err: any) {
      setErrorMessage(err.message || "Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3 p-sm-4 bg-navy">
      <div className="card bg-cream text-charcoal border border-gold rounded-4 shadow-lg w-100" style={{ maxWidth: "440px" }}>
        <div className="card-header bg-transparent border-0 text-center pt-4 px-4 pb-2">
          <div className="d-flex justify-content-center mb-3">
            <Link
              href="/"
              className="rounded-3 bg-navy border border-gold d-flex align-items-center justify-content-center text-gold shadow-sm"
              style={{ width: "48px", height: "48px" }}
            >
              <GraduationCap className="w-7 h-7" />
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
              <label className="form-label small fw-bold text-navy mb-1">
                Nome Completo
              </label>
              <div className="input-group">
                <span className="input-group-text bg-white text-secondary">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  required
                  placeholder="Seu nome completo"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="form-control bg-white text-charcoal"
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-bold text-navy mb-1">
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
                  placeholder="000.000.000-00"
                  value={cpf}
                  onChange={(e) => setCpf(formatCpfMask(e.target.value))}
                  className="form-control bg-white text-charcoal font-monospace"
                />
              </div>
            </div>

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
              <label className="form-label small fw-bold text-navy mb-1">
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
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-control bg-white text-charcoal"
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-navy w-100 py-2.5 rounded-3 mb-3"
              disabled={loading}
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
