"use client";

import Link from "next/link";
import { Clock, Mail, RefreshCw, ShieldAlert, Wrench, ArrowRight, CalendarClock } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export interface MaintenanceScreenProps {
  scopeKey?: string;
  scopeLabel?: string;
  title?: string;
  message?: string;
  startedAt?: string | null;
  estimatedReturnAt?: string | null;
  studentAreaOperational?: boolean;
  supportChannel?: string;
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
  scopeLabel = "Manutenção programada",
  title = "Estamos preparando melhorias para você.",
  message = "A MOY está passando por uma manutenção programada para oferecer uma experiência de estudos ainda melhor. Voltaremos em breve.",
  startedAt,
  estimatedReturnAt,
  studentAreaOperational,
  supportChannel,
  preview = false,
  onRetry,
}: MaintenanceScreenProps) {
  const formattedStart = formatRecifeDate(startedAt);
  const formattedReturn = formatRecifeDate(estimatedReturnAt);
  const showStudentLogin =
    typeof studentAreaOperational === "boolean"
      ? studentAreaOperational
      : scopeKey === "landing_page";

  return (
    <main
      className="min-vh-100 d-flex flex-column justify-content-center align-items-center px-3 py-5"
      style={{
        background: "linear-gradient(155deg, #061B35 0%, #082446 60%, #0B2E59 100%)",
        color: "#F4F1E8",
      }}
    >
      {preview && (
        <div
          role="status"
          data-testid="maintenance-preview-banner"
          className="mb-4 px-3 py-2 rounded-pill d-inline-flex align-items-center gap-2 small fw-semibold"
          style={{
            background: "rgba(234, 115, 26, 0.2)",
            border: "1px solid rgba(234, 115, 26, 0.65)",
            color: "#F4F1E8",
          }}
        >
          <ShieldAlert size={16} style={{ color: "#EA731A" }} />
          Pré-visualização Administrativa — Escopo: <code>{scopeKey}</code> (não altera o estado real)
        </div>
      )}

      <div
        data-testid="maintenance-screen-card"
        className="w-100 rounded-4 p-4 p-md-5 shadow-lg text-center"
        style={{
          maxWidth: 640,
          background: "rgba(244, 241, 232, 0.06)",
          border: "1px solid rgba(244, 241, 232, 0.16)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div className="d-flex justify-content-center mb-4">
          <BrandLogo variant="horizontal" theme="dark" />
        </div>

        <div
          className="mx-auto mb-3 d-inline-flex align-items-center justify-content-center rounded-circle"
          style={{
            width: 64,
            height: 64,
            background: "rgba(234, 115, 26, 0.16)",
            border: "1px solid rgba(234, 115, 26, 0.55)",
            color: "#EA731A",
          }}
        >
          <Wrench size={28} />
        </div>

        <div className="mb-2">
          <span
            className="badge rounded-pill px-3 py-2 fw-semibold"
            style={{
              background: "rgba(234, 115, 26, 0.2)",
              color: "#F4F1E8",
              border: "1px solid rgba(234, 115, 26, 0.45)",
              fontSize: "0.78rem",
            }}
          >
            {scopeLabel}
          </span>
        </div>

        <h1 className="h3 fw-bold mb-3" style={{ color: "#F4F1E8" }}>
          {title}
        </h1>
        <p className="mb-4" style={{ color: "rgba(244, 241, 232, 0.86)", lineHeight: 1.65 }}>
          {message}
        </p>

        {(formattedStart || formattedReturn) && (
          <div
            className="d-flex flex-column flex-sm-row justify-content-center align-items-center gap-3 px-3 py-3 rounded-3 mb-4 small"
            style={{
              background: "rgba(8, 36, 70, 0.72)",
              border: "1px solid rgba(244, 241, 232, 0.18)",
              color: "#F4F1E8",
            }}
          >
            {formattedStart && (
              <div className="d-inline-flex align-items-center gap-2">
                <CalendarClock size={16} style={{ color: "#EA731A" }} />
                <span>
                  Início: <strong>{formattedStart}</strong>
                </span>
              </div>
            )}
            {formattedReturn && (
              <div className="d-inline-flex align-items-center gap-2">
                <Clock size={16} style={{ color: "#EA731A" }} />
                <span>
                  Previsão de retorno: <strong>{formattedReturn} (Recife/Brasília)</strong>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="d-flex flex-wrap justify-content-center gap-3 mt-2">
          {showStudentLogin && (
            <Link
              href="/login"
              data-testid="maintenance-login-cta"
              className="btn fw-semibold px-4 py-2 d-inline-flex align-items-center gap-2"
              style={{
                background: "#EA731A",
                color: "#FFFFFF",
                border: "1px solid #EA731A",
              }}
            >
              Entrar na Área do Estudante
              <ArrowRight size={16} />
            </Link>
          )}
          <button
            type="button"
            onClick={() => (onRetry ? onRetry() : window.location.reload())}
            className="btn px-4 py-2 d-inline-flex align-items-center gap-2"
            style={{
              background: "transparent",
              color: "#F4F1E8",
              border: "1px solid rgba(244, 241, 232, 0.4)",
            }}
          >
            <RefreshCw size={16} />
            Verificar novamente
          </button>
        </div>

        <div
          className="mt-4 pt-3 small d-flex flex-column align-items-center gap-1"
          style={{
            borderTop: "1px solid rgba(244, 241, 232, 0.15)",
            color: "rgba(244, 241, 232, 0.72)",
          }}
        >
          <div className="d-inline-flex align-items-center gap-2">
            <Mail size={14} style={{ color: "#EA731A" }} />
            {supportChannel ? (
              <span>
                Atendimento oficial:{" "}
                <a
                  href={`mailto:${supportChannel}`}
                  style={{ color: "#F4F1E8", textDecoration: "underline" }}
                >
                  {supportChannel}
                </a>
              </span>
            ) : (
              <span>Canais oficiais de atendimento em processo de homologação.</span>
            )}
          </div>
          <div>
            MOY — Mind Over Yesterday • Plataforma de Inteligência Estratégica para Concursos
          </div>
        </div>
      </div>
    </main>
  );
}
