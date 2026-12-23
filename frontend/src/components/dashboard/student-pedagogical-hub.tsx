"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Loader2,
  PlayCircle,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

interface HubData {
  continue_activity?: {
    type: string;
    title: string;
    subtitle: string;
    cta_label: string;
    cta_url: string;
  } | null;
  attention_points: Array<{
    discipline: string;
    topic: string;
    errors_count: number;
    accuracy_percent: number;
    action_url: string;
    action_label: string;
  }>;
  exam_updates: Array<{
    id: string;
    title: string;
    message: string;
    action_url: string;
    created_at?: string | null;
  }>;
  replanning: {
    needed: boolean;
    overdue_items_count: number;
    message: string;
  };
  weekly_report: {
    questions_7d: number;
    correct_7d: number;
    accuracy_7d: number | null;
    narrative: string;
  };
}

export function StudentPedagogicalHub({ examId }: { examId?: string | null }) {
  const [hub, setHub] = useState<HubData | null>(null);
  const [replanningBusy, setReplanningBusy] = useState(false);
  const [replanFeedback, setReplanFeedback] = useState<string | null>(null);
  const hubReqSeqRef = useRef<number>(0);
  const hubAbortRef = useRef<AbortController | null>(null);

  const loadHub = useCallback(async () => {
    const seq = ++hubReqSeqRef.current;
    hubAbortRef.current?.abort();
    const controller = new AbortController();
    hubAbortRef.current = controller;
    try {
      const qs = examId ? `?exam_id=${examId}` : "";
      const res = await fetchApi<HubData>(`/ssot/student/hub${qs}`, {
        signal: controller.signal,
      });
      if (seq !== hubReqSeqRef.current) return;
      setHub(res);
    } catch {
      if (seq !== hubReqSeqRef.current) return;
      setHub(null);
    }
  }, [examId]);

  useEffect(() => {
    void loadHub();
    return () => {
      hubAbortRef.current?.abort();
    };
  }, [loadHub]);

  const handleAutoReplan = async () => {
    setReplanningBusy(true);
    setReplanFeedback(null);
    try {
      const res = await fetchApi<{ message: string }>("/ssot/student/replan", { method: "POST" });
      setReplanFeedback(res.message || "Cronograma replanejado com sucesso!");
      await loadHub();
    } catch (err: unknown) {
      setReplanFeedback(err instanceof Error ? err.message : "Não foi possível replanejar agora.");
    } finally {
      setReplanningBusy(false);
    }
  };

  if (!hub) return null;

  return (
    <div className="row g-3 mb-4">
      {/* Bloco: Continue de onde parou + Replanejamento Automático */}
      <div className="col-12 col-lg-6 d-flex flex-column gap-3">
        {hub.continue_activity && (
          <div className="card border rounded-4 shadow-sm p-4 bg-white">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small fw-bold text-uppercase d-inline-flex align-items-center gap-1.5" style={{ color: "#24674E" }}>
                <PlayCircle className="w-4 h-4" />
                Continue de onde parou
              </span>
            </div>
            <h3 className="h6 fw-bold mb-1" style={{ color: "#132D43" }}>
              {hub.continue_activity.title}
            </h3>
            <p className="small text-secondary mb-3">{hub.continue_activity.subtitle}</p>
            <div>
              <Link
                href={hub.continue_activity.cta_url}
                className="btn btn-sm fw-bold d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3"
                style={{ backgroundColor: "#24674E", color: "#FFFFFF" }}
              >
                <span>{hub.continue_activity.cta_label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {hub.replanning.needed && (
          <div
            className="card border rounded-4 shadow-sm p-4"
            style={{ backgroundColor: "#FEF7E6", borderColor: "#EBD39A" }}
          >
            <div className="d-flex align-items-center gap-2 mb-1 fw-bold small" style={{ color: "#8A6A22" }}>
              <CalendarClock className="w-4 h-4" />
              Replanejamento automático sugerido
            </div>
            <p className="small text-navy mb-3">{hub.replanning.message}</p>
            {replanFeedback && (
              <div className="small fw-semibold text-success mb-2 d-flex align-items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {replanFeedback}
              </div>
            )}
            <div>
              <button
                type="button"
                disabled={replanningBusy}
                onClick={handleAutoReplan}
                className="btn btn-sm btn-navy text-gold fw-bold d-inline-flex align-items-center gap-1.5 px-3 py-2 rounded-3"
              >
                {replanningBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Reorganizando...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    Replanejar atividades atrasadas
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Relatório Semanal Inteligente */}
        <div className="card border rounded-4 shadow-sm p-4 bg-white">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span className="small fw-bold text-uppercase d-inline-flex align-items-center gap-1.5" style={{ color: "#132D43" }}>
              <TrendingUp className="w-4 h-4 text-gold" />
              Resumo da sua semana
            </span>
            {hub.weekly_report.accuracy_7d !== null && (
              <span className="badge rounded-pill" style={{ backgroundColor: "#EAF4EF", color: "#1E4D3B" }}>
                {hub.weekly_report.accuracy_7d}% de acerto ({hub.weekly_report.questions_7d} questões)
              </span>
            )}
          </div>
          <p className="small text-secondary mb-0" style={{ lineHeight: 1.55 }}>
            {hub.weekly_report.narrative}
          </p>
        </div>
      </div>

      {/* Bloco: Pontos de Atenção + Atualizações do Meu Concurso */}
      <div className="col-12 col-lg-6 d-flex flex-column gap-3">
        <div className="card border rounded-4 shadow-sm p-4 bg-white">
          <div className="small fw-bold text-uppercase d-inline-flex align-items-center gap-1.5 mb-2" style={{ color: "#132D43" }}>
            <AlertCircle className="w-4 h-4 text-gold" />
            Pontos de atenção
          </div>
          {hub.attention_points.length === 0 ? (
            <p className="small text-secondary mb-0">
              Nenhum ponto crítico identificado ainda. Assim que você responder questões, destacaremos aqui os tópicos que merecem reforço.
            </p>
          ) : (
            <div className="d-flex flex-column gap-2">
              {hub.attention_points.map((pt, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-3 border d-flex justify-content-between align-items-center gap-2"
                  style={{ backgroundColor: "#FAF8F3", borderColor: "#E5DEC9" }}
                >
                  <div>
                    <div className="small fw-bold text-navy">{pt.topic}</div>
                    <div className="text-secondary" style={{ fontSize: "12px" }}>
                      {pt.discipline} • {pt.errors_count} erro(s) • {pt.accuracy_percent}% de acerto
                    </div>
                  </div>
                  <Link
                    href={pt.action_url}
                    className="btn btn-sm btn-outline-secondary rounded-3 fw-semibold flex-shrink-0"
                    style={{ fontSize: "12px" }}
                  >
                    Revisar
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card border rounded-4 shadow-sm p-4 bg-white">
          <div className="small fw-bold text-uppercase d-inline-flex align-items-center gap-1.5 mb-2" style={{ color: "#132D43" }}>
            <Bell className="w-4 h-4 text-gold" />
            Atualizações do meu concurso
          </div>
          {hub.exam_updates.length === 0 ? (
            <p className="small text-secondary mb-0">
              Nenhuma atualização pendente no momento. Continuamos acompanhando documentos e retificações oficiais.
            </p>
          ) : (
            <div className="d-flex flex-column gap-2">
              {hub.exam_updates.slice(0, 3).map((u) => (
                <Link
                  key={u.id}
                  href={u.action_url || "/concursos/disponiveis"}
                  className="text-decoration-none p-2.5 rounded-3 border d-block"
                  style={{ borderColor: "#E5DEC9", backgroundColor: "#FFFFFF" }}
                >
                  <div className="small fw-bold text-navy">{u.title}</div>
                  <div className="text-secondary text-truncate" style={{ fontSize: "12px" }}>
                    {u.message}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Bloco: Revisão de Véspera (reta final de alto rendimento) */}
        <div
          className="card border rounded-4 shadow-sm p-4"
          style={{ backgroundColor: "#F4F7FA", borderColor: "#D6E0EB" }}
        >
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-bold text-uppercase" style={{ color: "#132D43" }}>
              Revisão de Véspera
            </span>
            <span className="badge rounded-pill" style={{ backgroundColor: "#132D43", color: "#D4B46A", fontSize: "11px" }}>
              Alto rendimento
            </span>
          </div>
          <p className="small text-secondary mb-3">
            Foque apenas nos seus erros recorrentes, flashcards pendentes e resumos essenciais sem sobrecarga.
          </p>
          <div className="d-flex flex-wrap gap-2">
            <Link href="/caderno-erros" className="btn btn-sm btn-navy text-gold fw-semibold rounded-3">
              Erros recorrentes
            </Link>
            <Link href="/flashcards" className="btn btn-sm btn-outline-secondary fw-semibold rounded-3 bg-white text-navy">
              Flashcards do dia
            </Link>
            <Link href="/resumos" className="btn btn-sm btn-outline-secondary fw-semibold rounded-3 bg-white text-navy">
              Resumos práticos
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
