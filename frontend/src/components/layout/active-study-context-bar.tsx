"use client";

import React from "react";
import Link from "next/link";
import {
  Briefcase,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  RefreshCw,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { useStudyContext } from "@/contexts/study-context";

export function ActiveStudyContextBar() {
  const {
    activeContext,
    confirmationBanner,
    dismissBanner,
    openSelectorModal,
  } = useStudyContext();

  const exam = activeContext?.exam;
  const position = activeContext?.position;
  const hasActiveContext = activeContext?.has_active_context && exam;

  return (
    <>
      {/* ═══ BANNER DE SUCESSO: SUA PREPARAÇÃO ESTÁ CONFIGURADA ═══ */}
      {confirmationBanner && (
        <div className="bg-navy text-white px-3 px-md-4 py-3 shadow-sm border-bottom d-flex align-items-center justify-content-between animate-fadeIn">
          <div className="d-flex align-items-start gap-3">
            <div className="rounded-circle bg-white text-navy p-2 mt-0.5 shrink-0 shadow-sm">
              <CheckCircle2 className="w-5 h-5 text-navy" />
            </div>
            <div>
              <div className="fw-extrabold fs-6 tracking-tight mb-1 text-white">
                {confirmationBanner.title}
              </div>
              <div className="small text-white opacity-95">
                <strong>Edital:</strong> {confirmationBanner.edital} &nbsp;|&nbsp;{" "}
                <strong>Cargo:</strong> {confirmationBanner.cargo}
              </div>
              <div className="small text-white opacity-80 mt-0.5">
                ✨ {confirmationBanner.subtext}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissBanner}
            className="btn btn-sm btn-link text-white p-1 opacity-75 hover:opacity-100"
            title="Fechar aviso"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* ═══ BARRA PERMANENTE DE CONTEXTO ATIVO ═══ */}
      <div className="bg-navy text-cream border-bottom border-white border-opacity-10 px-3 px-md-4 py-2 d-flex flex-wrap align-items-center justify-content-between gap-2 shadow-sm">
        {hasActiveContext ? (
          <div className="d-flex flex-wrap align-items-center gap-2 gap-md-3 small">
            {/* Tag de Foco */}
            <span className="badge rounded-pill bg-white bg-opacity-10 text-white border border-white border-opacity-25 px-2.5 py-1 d-inline-flex align-items-center gap-1.5 fw-bold">
              <Target className="w-3.5 h-3.5 text-white" />
              PREPARAÇÃO ATIVA
            </span>

            {/* Nome do Concurso */}
            <div className="d-flex align-items-center gap-1.5 fw-bold text-cream">
              <GraduationCap className="w-4 h-4 text-white shrink-0" />
              <span>{exam.title}</span>
              <span className="d-none d-sm-inline" style={{ color: "rgba(244, 241, 232, 0.72)" }}>
                ({exam.board_name})
              </span>
            </div>

            <span className="text-white opacity-50 d-none d-sm-inline">|</span>

            {/* Cargo Ativo */}
            <div className="d-flex align-items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 shrink-0" style={{ color: "#EA731A" }} aria-hidden="true" />
              <span className="badge fw-bold px-2.5 py-1 rounded-3 text-wrap text-start" style={{ backgroundColor: "rgba(244, 241, 232, 0.14)", color: "#F4F1E8", border: "1px solid rgba(244, 241, 232, 0.24)" }}>
                {position?.title || "Cargo não selecionado"}
              </span>
              {position?.salary_raw && (
                <span className="text-white opacity-90 d-none d-md-inline" style={{ fontSize: "11px" }}>
                  • {position.salary_raw}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="d-flex align-items-center gap-2 small text-cream opacity-85">
            <Target className="w-4 h-4 text-warning shrink-0" />
            <span>
              Você ainda não selecionou seu edital e cargo de estudo. Selecione um concurso para personalizar o tutor e simulados.
            </span>
          </div>
        )}

        {/* Botão de Alteração */}
        <div className="d-flex align-items-center gap-2">
          {hasActiveContext ? (
            <button
              type="button"
              onClick={() => openSelectorModal()}
              className="btn btn-sm btn-outline-light px-3 py-1 rounded-3 small fw-semibold d-inline-flex align-items-center gap-1.5 transition-all"
              title="Trocar de cargo ou edital mantendo seu progresso"
            >
              <RefreshCw className="w-3 h-3 text-white" />
              <span>Alterar Cargo</span>
            </button>
          ) : (
            <Link
              href="/concursos"
              className="btn btn-sm moy-btn-accent px-3 py-1 rounded-3 small fw-bold d-inline-flex align-items-center gap-1 shadow-sm"
            >
              <Sparkles className="w-3 h-3 text-white" />
              <span>Escolher Concurso & Cargo</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          )}
        </div>
      </div>
      {hasActiveContext && activeContext?.document_status && (() => {
        const ds = activeContext.document_status;
        const stateMeta: Record<string, { label: string; bg: string; fg: string; border: string }> = {
          available: { label: "Disponível", bg: "#EAF3EE", fg: "#1D4F38", border: "#B7D8C7" },
          limited: { label: "Modo limitado", bg: "#FEF2E6", fg: "#9A4306", border: "#F5C69A" },
          not_applicable: { label: "Não aplicável", bg: "#EEF1F5", fg: "#4A5A6E", border: "#CBD5E1" },
          awaiting_evidence: { label: "Aguardando evidência", bg: "#FEF3C7", fg: "#92400E", border: "#FCD34D" },
          temporarily_unavailable: { label: "Temporariamente indisponível", bg: "#FEE2E2", fg: "#991B1B", border: "#FCA5A5" },
        };
        const getToolState = (tool: (typeof ds.tools)[number]) =>
          tool.availability_state || (tool.available ? "available" : "awaiting_evidence");
        const toolsWithNotice = ds.tools.filter((t) => {
          const st = getToolState(t);
          return st !== "available" && (t.reason || t.action);
        });
        return (
          <section
            role="status"
            aria-label="Situação da validação do edital"
            data-document-status={ds.status}
            data-snapshot-id={ds.snapshot_id || ""}
            className="moy-status-strip px-3 px-md-4 py-1.5 small"
          >
            <div className="fw-semibold">{ds.message}</div>
            {ds.identified_fields && ds.identified_fields.length > 0 && (
              <div className="mt-1 d-flex flex-wrap align-items-center gap-2" data-testid="identified-fields-bar">
                {ds.identified_fields.map((item) => (
                  <span key={item.label} className="badge rounded-pill px-2 py-1 fw-medium" style={{ backgroundColor: "#EAF3EE", color: "#1D4F38", border: "1px solid #B7D8C7" }}>
                    {item.label}: {item.status}
                    {item.details && item.details.length > 0 ? ` (${item.details.join(", ")})` : ""}
                  </span>
                ))}
              </div>
            )}
            {ds.tools.length > 0 && (
              <div className="mt-1 d-flex flex-wrap gap-1.5" data-testid="tools-readiness-pills">
                {ds.tools.map((tool) => {
                  const st = getToolState(tool);
                  const meta = stateMeta[st] || stateMeta.awaiting_evidence;
                  return (
                    <span
                      key={tool.key || tool.label}
                      data-tool-key={tool.key || tool.label}
                      data-tool-state={st}
                      data-tool-mode={tool.mode || ""}
                      title={tool.reason || meta.label}
                      className="badge rounded-pill px-2 py-1 fw-medium"
                      style={{ backgroundColor: meta.bg, color: meta.fg, border: `1px solid ${meta.border}`, fontSize: "11px" }}
                    >
                      {tool.label} · {meta.label}
                    </span>
                  );
                })}
              </div>
            )}
            {toolsWithNotice.length > 0 && (
              <div className="mt-1 d-flex flex-column gap-1">
                {toolsWithNotice.slice(0, 3).map((tool) => (
                  <div key={`notice-${tool.key || tool.label}`} className="text-navy" style={{ fontSize: "12px" }}>
                    <strong>{tool.label}:</strong> {tool.reason}
                    {tool.action && (
                      <> {" "}
                        <Link href={tool.action.url} className="fw-semibold text-decoration-underline">
                          {tool.action.label}
                        </Link>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            {ds.pending_fields.length > 0 && (
              <details className="mt-1">
                <summary className="cursor-pointer" data-testid="pending-fields-summary">
                  Informações do edital ainda em confirmação ({ds.pending_fields_total ?? ds.pending_fields.length})
                </summary>
                <ul className="mb-1 mt-1 ps-3 overflow-auto" style={{ maxHeight: "min(45vh, 22rem)" }}>
                  {ds.pending_fields.map((field) => (
                    <li key={field.label} className="mb-2">
                      <strong>{field.label}:</strong> {field.status}.
                      <div>{field.why || "Precisamos confirmar esta informação em uma fonte oficial."}</div>
                      {field.effects.length > 0 && <div>Usada por: {field.effects.join(", ")}.</div>}
                      <div>{field.action || "Envie o documento oficial correspondente para análise."}</div>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {(ds.status === "absent" || ds.status === "pending") && (
              <Link
                href={`/concursos?documento=${encodeURIComponent(exam.id)}${position?.id ? `&position_id=${encodeURIComponent(position.id)}` : ""}`}
                className="d-inline-block mt-1 fw-semibold"
              >
                Enviar documento complementar do concurso
              </Link>
            )}
          </section>
        );
      })()}
    </>
  );
}
