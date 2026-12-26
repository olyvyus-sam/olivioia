"use client";

import Link from "next/link";
import { Clock, RefreshCw, ShieldAlert, Wrench, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export interface MaintenanceScreenProps {
  scopeKey?: string;
  title?: string;
  message?: string;
  estimatedReturnAt?: string | null;
  preview?: boolean;
  onRetry?: () => void;
}

function formatRecifeDate(iso?: string | null): string | null {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Recife",
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function MaintenanceScreen({
  scopeKey = "global_system",
  title = "MOY em manutenção programada",
  message = "Estamos realizando melhorias técnicas para elevar a estabilidade e o desempenho da plataforma. Em breve o acesso será restabelecido.",
  estimatedReturnAt,
  preview = false,
  onRetry,
}: MaintenanceScreenProps) {
  const formattedReturn = formatRecifeDate(estimatedReturnAt);
  const isLandingOnly = scopeKey === "landing_page";

  return (
    <main
      className="min-vh-100 d-flex flex-column justify-content-center align-items-center px-3 py-5"
      style={{
        background: "linear-gradient(155deg, #061B35 0%, #082446 55%, #0D3461 100%)",
        color: "#F8FAFC",
      }}
    >
      {preview && (
        <div
          role="status"
          className="mb-4 px-3 py-2 rounded-pill d-inline-flex align-items-center gap-2 small fw-semibold"
          style={{
            background: "rgba(245, 158, 11, 0.18)",
            border: "1px solid rgba(245, 158, 11, 0.55)",
            color: "#FDE68A",
          }}
        >
          <ShieldAlert size={16} />
          Pré-visualização Administrativa — Escopo: <code>{scopeKey}</code>
        </div>
      )}

      <div
        className="w-100 rounded-4 p-4 p-md-5 shadow-lg text-center"
        style={{
          maxWidth: 620,
          background: "rgba(255, 255, 255, 0.06)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div className="d-flex justify-content-center mb-4">
          <BrandLogo variant="horizontal" theme="dark" />
        </div>

        <div
          className="mx-auto mb-3 d-inline-flex align-items-center justify-content-center rounded-circle"
          style={{
            width: 60,
            height: 60,
            background: "rgba(56, 189, 248, 0.15)",
            border: "1px solid rgba(56, 189, 248, 0.35)",
            color: "#38BDF8",
          }}
        >
          <Wrench size={26} />
        </div>

        <h1 className="h3 fw-bold mb-3 text-white">{title}</h1>
        <p className="mb-4" style={{ color: "#CBD5E1", lineHeight: 1.65 }}>
          {message}
        </p>

        {formattedReturn && (
          <div
            className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3 mb-4 small"
            style={{
              background: "rgba(15, 23, 42, 0.55)",
              border: "1px solid rgba(148, 163, 184, 0.25)",
              color: "#E2E8F0",
            }}
          >
            <Clock size={16} className="text-info" />
            <span>
              Previsão de retorno: <strong>{formattedReturn} (Horário de Brasília/Recife)</strong>
            </span>
          </div>
        )}

        <div className="d-flex flex-wrap justify-content-center gap-3 mt-2">
          {isLandingOnly && (
            <Link
              href="/login"
              className="btn btn-info fw-semibold px-4 py-2 d-inline-flex align-items-center gap-2 text-dark"
            >
              Já sou estudante — Acessar Área de Estudos
              <ArrowRight size={16} />
            </Link>
          )}
          <button
            type="button"
            onClick={() => (onRetry ? onRetry() : window.location.reload())}
            className="btn btn-outline-light px-4 py-2 d-inline-flex align-items-center gap-2"
          >
            <RefreshCw size={16} />
            Verificar novamente
          </button>
        </div>

        <div className="mt-4 pt-3 border-top border-secondary border-opacity-25 small" style={{ color: "#94A3B8" }}>
          MOY — Mind Over Yesterday • Plataforma de Inteligência Estratégica para Concursos
        </div>
      </div>
    </main>
  );
}
