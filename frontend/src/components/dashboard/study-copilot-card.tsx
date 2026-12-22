"use client";

import { useEffect, useState, useCallback } from "react";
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
  const { openSelectorModal } = useStudyContext();
  const [minutes, setMinutes] = useState<number>(30);
  const [data, setData] = useState<CopilotResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadRecommendation = useCallback(async (mins: number, eid?: string | null) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ available_minutes: String(mins) });
      if (eid) qs.set("exam_id", eid);
      const res = await fetchApi<CopilotResponse>(`/ssot/copilot/next-action?${qs.toString()}`);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendation(minutes, examId);
  }, [minutes, examId, loadRecommendation]);

  const isDocPending = data?.student_state === "documentation_incomplete";
  const isPosUnavailable = data?.student_state === "positions_unavailable";
  const isNeedsPos = data?.student_state === "needs_position_selection";
  const isReady = data?.student_state === "ready";

  return (
    <div
      className="card border rounded-4 shadow-sm mb-4 overflow-hidden"
      style={{
        borderColor: isDocPending || isPosUnavailable ? "#D4B46A" : "#E5DEC9",
        backgroundColor: "#FFFFFF",
      }}
    >
      <div className="p-4 p-lg-4">
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-3">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span
              className="badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-1.5 fw-bold"
              style={{ backgroundColor: "#132D43", color: "#D4B46A", fontSize: "12px" }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Meu Orientador de Estudos
            </span>
            {data?.ssot && (
              <span
                className="badge rounded-pill px-3 py-1.5 d-inline-flex align-items-center gap-1 fw-semibold"
                style={{
                  backgroundColor: data.ssot.has_validated_syllabus ? "#EAF4EF" : "#FEF7E6",
                  color: data.ssot.has_validated_syllabus ? "#1E4D3B" : "#8A6A22",
                  border: data.ssot.has_validated_syllabus
                    ? "1px solid #B7DEC9"
                    : "1px solid #EBD39A",
                  fontSize: "12px",
                }}
              >
                {data.ssot.has_validated_syllabus ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Edital validado
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5" />
                    Aguardando programa oficial da prova
                  </>
                )}
              </span>
            )}
          </div>

          {/* Seletor: Quanto tempo você tem para estudar agora? */}
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="small text-secondary fw-semibold d-inline-flex align-items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-gold" />
              Tempo disponível agora:
            </span>
            <div className="d-flex gap-1 flex-wrap">
              {TIME_OPTIONS.map((t) => {
                const active = minutes === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMinutes(t)}
                    className="btn btn-sm rounded-pill px-2.5 py-1 fw-semibold"
                    style={{
                      fontSize: "12px",
                      backgroundColor: active ? "#132D43" : "#F7F8FA",
                      color: active ? "#FFFFFF" : "#132D43",
                      border: active ? "1px solid #132D43" : "1px solid #DCE2EA",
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
          <div className="py-3 d-flex align-items-center gap-2 text-secondary small">
            <Loader2 className="w-4 h-4 animate-spin text-gold" />
            Analisando seu objetivo, documentos oficiais e histórico recente...
          </div>
        ) : data ? (
          <div className="row align-items-center g-3">
            <div className="col-12 col-lg-8">
              <h2 className="h5 fw-bold mb-1" style={{ color: "#132D43" }}>
                {data.title}
              </h2>
              <p className="small text-secondary mb-2" style={{ lineHeight: 1.55 }}>
                {data.justification}
              </p>
              {data.selected_position_label && (
                <div className="mb-2">
                  <span
                    className="badge rounded-pill px-3 py-1.5 fw-semibold"
                    style={{
                      backgroundColor: "#EEF4FA",
                      color: "#082446",
                      border: "1px solid #C6D8EB",
                      fontSize: "12px",
                    }}
                  >
                    Cargo selecionado: {data.selected_position_label}
                  </span>
                </div>
              )}
              {data.ssot?.official_facts?.title && (
                <div className="d-flex flex-wrap gap-3 text-secondary" style={{ fontSize: "12.5px" }}>
                  <span className="d-inline-flex align-items-center gap-1">
                    <Compass className="w-3.5 h-3.5 text-gold" />
                    <strong>Concurso:</strong> {data.ssot.official_facts.title}
                  </span>
                  {data.ssot.official_facts.board_name && (
                    <span>
                      <strong>Banca:</strong> {data.ssot.official_facts.board_name}
                    </span>
                  )}
                  {isDocPending && (data.ssot.open_dependencies?.length || 0) > 0 && (
                    <span className="d-inline-flex align-items-center gap-1" style={{ color: "#8A6A22" }}>
                      <FileText className="w-3.5 h-3.5" />
                      <strong>{data.ssot.open_dependencies?.length}</strong> pendência(s) documental(is)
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
                    className="btn fw-bold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2.5 rounded-3 shadow-sm w-100 w-lg-auto"
                    style={{
                      backgroundColor: "#EA731A",
                      color: "#FFFFFF",
                    }}
                  >
                    <span>{data.cta_label || "Selecionar cargo"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <Link
                    href={data.secondary_cta_url || "/concursos/disponiveis"}
                    className="btn btn-sm btn-outline-secondary fw-semibold d-inline-flex align-items-center justify-content-center gap-1.5 px-3 py-1.5 rounded-3 w-100 w-lg-auto"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{data.secondary_cta_label || "Abrir documentos do concurso"}</span>
                  </Link>
                </>
              ) : (
                <Link
                  href={data.cta_url || "/concursos/disponiveis"}
                  className="btn fw-bold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2.5 rounded-3 shadow-sm w-100 w-lg-auto"
                  style={{
                    backgroundColor: isReady ? "#24674E" : "#082446",
                    color: "#FFFFFF",
                  }}
                >
                  <span>{data.cta_label || "Começar meu estudo"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
              {isNeedsPos && (
                <span className="text-secondary" style={{ fontSize: "11.5px" }}>
                  {(data.positions_count || 0) > 0
                    ? `${data.positions_count} opção(ões) verificada(s) no edital`
                    : "Leva menos de 1 minuto"}
                </span>
              )}
              {isReady && (
                <span className="text-secondary" style={{ fontSize: "11.5px" }}>
                  Duração estimada: {data.estimated_minutes} min
                </span>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
