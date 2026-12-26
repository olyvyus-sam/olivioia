"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";

interface CopilotResponse {
  student_state: string;
  title: string;
  justification: string;
  basis: string;
  cta_label: string;
  cta_url: string;
  secondary_cta_label?: string | null;
  secondary_cta_url?: string | null;
  exam_id?: string | null;
  exam_title?: string | null;
  positions_count?: number;
  records_total?: number;
  open_vacancies_sum?: number;
  selected_position_label?: string | null;
  estimated_minutes: number;
  available_minutes: number;
  ssot?: {
    state?: string;
    friendly_title?: string;
    has_validated_syllabus?: boolean;
    official_facts?: {
      title?: string;
      organization?: string;
      board_name?: string;
      positions_count?: number;
      validated_disciplines_count?: number;
    };
    open_dependencies?: Array<{
      id: string;
      missing_info: string;
      resolution_status: string;
    }>;
  } | null;
}

const TIME_OPTIONS = [10, 15, 20, 30, 45, 60];

export function StudyCopilotCard({ examId }: { examId?: string | null }) {
  const { openSelectorModal, activeContext } = useStudyContext();
  const activePositionId = activeContext?.position?.id || null;
  const [minutes, setMinutes] = useState<number>(30);
  const [data, setData] = useState<CopilotResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const copilotReqSeqRef = useRef<number>(0);
  const copilotAbortRef = useRef<AbortController | null>(null);

  const loadRecommendation = useCallback(async (mins: number, eid?: string | null) => {
    const seq = ++copilotReqSeqRef.current;
    copilotAbortRef.current?.abort();
    const controller = new AbortController();
    copilotAbortRef.current = controller;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ available_minutes: String(mins) });
      if (eid) qs.set("exam_id", eid);
      const res = await fetchApi<CopilotResponse>(`/ssot/copilot/next-action?${qs.toString()}`, {
        signal: controller.signal,
      });
      if (seq !== copilotReqSeqRef.current) return;
      setData(res);
    } catch {
      if (seq !== copilotReqSeqRef.current) return;
      setData(null);
    } finally {
      if (seq === copilotReqSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadRecommendation(minutes, examId);
    return () => {
      copilotAbortRef.current?.abort();
    };
  }, [minutes, examId, activePositionId, loadRecommendation]);

  const isDocPending = data?.student_state === "documentation_incomplete";
  const isPosUnavailable = data?.student_state === "positions_unavailable";
  const isNeedsPos = data?.student_state === "needs_position_selection";
  const isReady = data?.student_state === "ready";

  const statusTone = data?.ssot?.has_validated_syllabus
    ? { bg: "rgba(8, 36, 70, 0.08)", fg: "var(--text-primary)", border: "rgba(8, 36, 70, 0.18)", label: "Edital validado" }
    : isNeedsPos
      ? { bg: "rgba(234, 115, 26, 0.12)", fg: "var(--text-primary)", border: "rgba(234, 115, 26, 0.35)", label: "Cargo pendente de seleção" }
      : { bg: "#FEF2E6", fg: "#9A4306", border: "#F5C69A", label: "Aguardando programa oficial" };

  return (
    <section
      aria-label="Próxima ação de estudo"
      data-copilot-exam-id={data?.exam_id || examId || ""}
      data-copilot-state={data?.student_state || ""}
      className="card rounded-4 mb-4 overflow-hidden"
      style={{
        backgroundColor: "#FFFFFF",
        border: "1px solid #E2E6EC",
        borderLeft: `4px solid ${isNeedsPos || isReady ? "#EA731A" : "#082446"}`,
        boxShadow: "0 1px 3px rgba(8, 36, 70, 0.04)",
      }}
    >
      <div className="p-4">
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 pb-3 mb-3 border-bottom" style={{ borderColor: "#EEF1F5" }}>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span
              className="badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-1.5 fw-bold"
              style={{ backgroundColor: "#082446", color: "#FFFFFF", fontSize: "11.5px", letterSpacing: "0.02em" }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: "#EA731A" }} />
              Próxima ação
            </span>
            {data?.ssot && (
              <span
                className="badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-1 fw-semibold"
                style={{
                  backgroundColor: statusTone.bg,
                  color: statusTone.fg,
                  border: `1px solid ${statusTone.border}`,
                  fontSize: "12px",
                }}
              >
                {data.ssot.has_validated_syllabus ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                {statusTone.label}
              </span>
            )}
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="small fw-semibold d-inline-flex align-items-center gap-1" style={{ color: "#4A5A6E" }}>
              <Clock className="w-3.5 h-3.5" style={{ color: "#082446" }} />
              Tempo agora:
            </span>
            <div className="d-flex gap-1 flex-wrap" role="group" aria-label="Tempo disponível agora">
              {TIME_OPTIONS.map((t) => {
                const active = minutes === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMinutes(t)}
                    className="btn btn-sm rounded-pill px-2.5 py-1 fw-semibold"
                    style={{
                      fontSize: "12px",
                      backgroundColor: active ? "#082446" : "#F4F1E8",
                      color: active ? "#FFFFFF" : "#082446",
                      border: active ? "1px solid #082446" : "1px solid #E2DDD0",
                    }}
                  >
                    {t} min
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {loading && !data ? (
          <div className="py-3 d-flex align-items-center gap-2 small" style={{ color: "#4A5A6E" }}>
            <Loader2 className="w-4 h-4 animate-spin" style={{ color: "#EA731A" }} />
            Analisando seu concurso, documentos oficiais e histórico recente...
          </div>
        ) : data ? (
          <div className="row align-items-center g-3">
            <div className="col-12 col-lg-8">
              <h2 className="h5 fw-bold text-navy mb-1.5" style={{ letterSpacing: "-0.01em" }}>
                {data.title}
              </h2>
              <p className="small mb-2" style={{ color: "#4A5A6E", lineHeight: 1.55 }}>
                {data.justification}
              </p>

              {data.selected_position_label && (
                <div className="mb-2">
                  <span
                    className="badge rounded-3 px-2.5 py-1.5 fw-semibold text-start text-wrap"
                    style={{
                      backgroundColor: "#F4F1E8",
                      color: "#082446",
                      border: "1px solid #E2DDD0",
                      fontSize: "12px",
                      lineHeight: 1.35,
                    }}
                  >
                    Cargo selecionado: {data.selected_position_label}
                  </span>
                </div>
              )}

              {data.ssot?.official_facts?.title && (
                <div className="d-flex flex-wrap gap-3" style={{ fontSize: "12.5px", color: "#526277" }}>
                  <span className="d-inline-flex align-items-center gap-1">
                    <Compass className="w-3.5 h-3.5" style={{ color: "#082446" }} />
                    <strong>Concurso:</strong> {data.ssot.official_facts.title}
                  </span>
                  {data.ssot.official_facts.board_name && (
                    <span>
                      <strong>Banca:</strong> {data.ssot.official_facts.board_name}
                    </span>
                  )}
                  {(isDocPending || isPosUnavailable) && (data.ssot.open_dependencies?.length || 0) > 0 && (
                    <span className="d-inline-flex align-items-center gap-1 fw-semibold" style={{ color: "#9A4306" }}>
                      <FileText className="w-3.5 h-3.5" />
                      {data.ssot.open_dependencies?.length} pendência(s) documental(is)
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="col-12 col-lg-4 d-flex flex-column align-items-lg-end gap-2">
              {isNeedsPos ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      openSelectorModal(
                        data.exam_id || examId || undefined,
                        data.exam_title || data.ssot?.official_facts?.title || undefined
                      )
                    }
                    className="btn fw-bold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2.5 rounded-3 w-100 w-lg-auto"
                    style={{
                      backgroundColor: "#EA731A",
                      color: "#FFFFFF",
                      border: "none",
                    }}
                  >
                    <span>Selecionar cargo e área</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <Link
                    href={data.secondary_cta_url || "/concursos/disponiveis"}
                    className="btn btn-sm fw-semibold d-inline-flex align-items-center justify-content-center gap-1.5 px-3 py-1.5 rounded-3 w-100 w-lg-auto"
                    style={{
                      backgroundColor: "#FFFFFF",
                      color: "#082446",
                      border: "1px solid #CFD6E0",
                    }}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{data.secondary_cta_label || "Abrir documentos do concurso"}</span>
                  </Link>
                  <span style={{ fontSize: "11.5px", color: "#526277" }}>
                    {(data.positions_count || 0) > 0
                      ? `${data.positions_count} opção(ões) verificada(s) no edital`
                      : "Leva menos de 1 minuto"}
                  </span>
                </>
              ) : (
                <>
                  <Link
                    href={data.cta_url || "/concursos/disponiveis"}
                    className="btn fw-bold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2.5 rounded-3 w-100 w-lg-auto"
                    style={{
                      backgroundColor: isReady ? "#EA731A" : "#082446",
                      color: "#FFFFFF",
                      border: "none",
                    }}
                  >
                    <span>{isReady ? "Continuar estudo" : data.cta_label || "Abrir documentos do concurso"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  {isReady && (
                    <span style={{ fontSize: "11.5px", color: "#526277" }}>
                      Duração estimada: {data.estimated_minutes} min
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
