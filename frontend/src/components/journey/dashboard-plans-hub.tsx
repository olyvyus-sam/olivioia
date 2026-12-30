"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  Plus,
  Calendar,
  BookOpen,
  CheckCircle2,
  Clock,
  ChevronDown,
  AlertCircle,
  ArrowRight,
  Award,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

export interface InProgressSessionItem {
  session_id: string;
  title: string;
  topic_title: string;
  exam_id: string;
  exam_title: string;
  position_label: string;
  status: string;
  elapsed_minutes: number;
  allocated_minutes: number;
  progress_percent: number;
}

export interface MyExamOverviewItem {
  exam_id: string;
  exam_title: string;
  organization: string;
  position_id: string | null;
  position_label: string;
  board_name: string;
  date_status: "confirmed" | "window" | "pending" | "historical";
  exam_date: string | null;
  date_label: string;
  has_validated_syllabus: boolean;
  active_plan_id: string | null;
  completed_sessions: number;
  total_sessions: number;
  progress_percent: number;
  hours_per_week: number | null;
  resume_session_id: string | null;
  is_primary: boolean;
}

interface OverviewPayload {
  in_progress_sessions: InProgressSessionItem[];
  my_exams_overview: MyExamOverviewItem[];
}

export function DashboardPlansHub({
  onSelectExamContext,
}: {
  onSelectExamContext?: (examId: string) => Promise<void> | void;
}) {
  const router = useRouter();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [continuing, setContinuing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetchApi<OverviewPayload>("/study-plans/overview");
        if (!active) return;
        setData(res);
        const primary =
          res.my_exams_overview.find((e) => e.is_primary) ||
          res.my_exams_overview[0];
        if (primary) setSelectedExamId(primary.exam_id);
      } catch (err) {
        console.error("Erro ao carregar visão geral de planos:", err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedOverview =
    data?.my_exams_overview.find((e) => e.exam_id === selectedExamId) ||
    data?.my_exams_overview[0] ||
    null;

  const handleContinueSelected = async () => {
    if (!selectedOverview) {
      router.push("/plano-de-estudos/novo");
      return;
    }
    setContinuing(true);
    try {
      if (onSelectExamContext) {
        await onSelectExamContext(selectedOverview.exam_id);
      }
      if (selectedOverview.resume_session_id) {
        router.push(`/sessao/${selectedOverview.resume_session_id}`);
      } else if (!selectedOverview.position_id) {
        router.push(`/plano-de-estudos/novo?exam=${selectedOverview.exam_id}&step=position`);
      } else if (selectedOverview.has_validated_syllabus) {
        router.push(`/plano-de-estudos/novo?exam=${selectedOverview.exam_id}&step=availability`);
      } else {
        router.push(`/plano-de-estudos/novo?exam=${selectedOverview.exam_id}&step=syllabus`);
      }
    } finally {
      setContinuing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse" data-testid="dashboard-plans-hub-loading">
        <div className="h-28 rounded-2xl bg-[#F4F1E8] border border-[#082446]/10" />
        <div className="h-36 rounded-2xl bg-white border border-[#082446]/10" />
      </div>
    );
  }

  return (
    <section className="space-y-6" data-testid="dashboard-plans-hub">
      {/* 1. Continue de onde você parou */}
      {data && data.in_progress_sessions.length > 0 && (
        <div className="space-y-3" data-testid="continue-where-left-off">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#082446] tracking-tight">
                Continue de onde você parou
              </h2>
              <p className="text-xs text-[#082446]/70">
                Retome sua sessão ativa ou comece a próxima atividade do seu plano.
              </p>
            </div>
          </div>

          <div
            className={
              data.in_progress_sessions.length === 1
                ? "grid grid-cols-1 gap-4"
                : "grid grid-cols-1 md:grid-cols-2 gap-4"
            }
          >
            {data.in_progress_sessions.slice(0, 2).map((sess) => (
              <div
                key={sess.session_id}
                className={
                  data.in_progress_sessions.length === 1
                    ? "rounded-2xl bg-white border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_3px_rgba(8,36,70,0.05)] flex flex-col md:flex-row md:items-center justify-between gap-5"
                    : "rounded-2xl bg-white border border-[#082446]/10 p-5 shadow-[0_1px_2px_rgba(8,36,70,0.04)] flex flex-col justify-between gap-4"
                }
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide bg-[#EA731A]/15 text-[#082446]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#EA731A]" />
                      {sess.status === "in_progress" || sess.status === "paused"
                        ? "Em andamento"
                        : "Próxima sessão"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#082446]/70">
                      <Clock className="w-3.5 h-3.5" />
                      {sess.allocated_minutes} min
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#082446] line-clamp-1">
                    {sess.title}
                  </h3>
                  <p className="text-xs text-[#082446]/75 line-clamp-2">
                    {sess.topic_title}
                  </p>
                  <p className="text-[11px] text-[#082446]/60 line-clamp-1">
                    {sess.exam_title} · {sess.position_label}
                  </p>
                </div>

                <div className={data.in_progress_sessions.length === 1 ? "space-y-2.5 md:min-w-[260px] shrink-0" : "space-y-2 pt-1"}>
                  <div className="flex items-center justify-between text-[11px] text-[#082446]/70">
                    <span>{sess.elapsed_minutes} min estudados</span>
                    <span className="font-semibold tabular-nums">{sess.progress_percent}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#F4F1E8] overflow-hidden">
                    <div
                      className="h-1.5 rounded-full bg-[#EA731A] transition-all"
                      style={{ width: `${Math.max(4, sess.progress_percent)}%` }}
                    />
                  </div>
                  <div className="flex justify-end pt-1">
                    <Link
                      href={`/sessao/${sess.session_id}`}
                      data-testid="continue-session-cta"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm px-5 py-2.5 min-h-[44px] shadow-sm transition whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Continuar
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2 & 3. Todos os Meus Concursos + Dropdown obrigatório com Cargo + Novo Plano de Estudos */}
      <div
        className="rounded-2xl bg-white border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)] space-y-4"
        data-testid="all-my-exams-section"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#082446] tracking-tight">
              Todos os Meus Concursos
            </h2>
            <p className="text-xs text-[#082446]/70">
              Selecione um concurso e cargo para ver o andamento e continuar seus estudos.
            </p>
          </div>

          <Link
            href="/plano-de-estudos/novo"
            data-testid="novo-plano-de-estudos-btn"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm min-h-[44px] shadow-sm transition whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Novo Plano de Estudos
          </Link>
        </div>

        {data && data.my_exams_overview.length > 0 ? (
          <div className="space-y-4">
            <div className="relative">
              <label
                htmlFor="my-exams-dropdown"
                className="block text-xs font-bold uppercase tracking-wider text-[#082446]/70 mb-1.5"
              >
                Concurso e cargo
              </label>
              <div className="relative">
                <select
                  id="my-exams-dropdown"
                  data-testid="my-exams-dropdown"
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#082446]/20 bg-white px-4 py-3 pr-10 text-sm font-semibold text-[#082446] focus:border-[#EA731A] focus:outline-none focus:ring-2 focus:ring-[#EA731A]/20"
                >
                  {data.my_exams_overview.map((item) => (
                    <option key={item.exam_id} value={item.exam_id}>
                      {item.exam_title} — {item.position_label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#082446]/60 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {selectedOverview && (
              <div
                className="rounded-xl bg-white border border-[#082446]/12 p-4 space-y-4 shadow-sm"
                data-testid="selected-exam-summary-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#082446] text-white">
                        <Award className="w-3 h-3 text-[#EA731A]" />
                        {selectedOverview.position_label}
                      </span>
                      <span className="text-xs font-medium text-[#082446]/70">
                        Banca: {selectedOverview.board_name}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#082446]">
                      {selectedOverview.exam_title}
                    </h3>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                      selectedOverview.has_validated_syllabus
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-amber-50 text-amber-900 border border-amber-200"
                    }`}
                  >
                    {selectedOverview.has_validated_syllabus ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Programa validado
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" />
                        Programa pendente
                      </>
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-[#F4F1E8]/70 p-3 space-y-0.5">
                    <span className="text-[#082446]/65 font-semibold flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#EA731A]" />
                      Data do concurso
                    </span>
                    <p className="font-bold text-[#082446]">{selectedOverview.date_label}</p>
                  </div>

                  <div className="rounded-xl bg-[#F4F1E8]/70 p-3 space-y-0.5">
                    <span className="text-[#082446]/65 font-semibold flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#EA731A]" />
                      Andamento dos estudos
                    </span>
                    <p className="font-bold text-[#082446] tabular-nums">
                      {selectedOverview.total_sessions > 0
                        ? `${selectedOverview.completed_sessions}/${selectedOverview.total_sessions} sessões (${selectedOverview.progress_percent}%)`
                        : "Plano ainda não iniciado"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F4F1E8]/70 p-3 space-y-0.5">
                    <span className="text-[#082446]/65 font-semibold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#EA731A]" />
                      Ritmo semanal
                    </span>
                    <p className="font-bold text-[#082446]">
                      {selectedOverview.hours_per_week
                        ? `${selectedOverview.hours_per_week}h/semana`
                        : "Definir disponibilidade"}
                    </p>
                  </div>
                </div>

                {selectedOverview.total_sessions > 0 && (
                  <div className="w-full h-2 rounded-full bg-[#F4F1E8] overflow-hidden">
                    <div
                      className="h-2 rounded-full bg-[#EA731A] transition-all"
                      style={{ width: `${selectedOverview.progress_percent}%` }}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Link
                    href={`/plano-de-estudos/novo?exam=${selectedOverview.exam_id}&step=confirm`}
                    className="text-xs font-semibold text-[#082446]/80 hover:text-[#082446] underline underline-offset-2"
                  >
                    Revisar cargo, documentos ou disponibilidade
                  </Link>

                  <button
                    type="button"
                    onClick={handleContinueSelected}
                    disabled={continuing}
                    data-testid="continuar-de-onde-parei-btn"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3566] text-white font-bold text-sm shadow-sm transition disabled:opacity-60"
                  >
                    <span>Continuar de onde parei</span>
                    <ArrowRight className="w-4 h-4 text-[#EA731A]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-white border border-dashed border-[#082446]/20 p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-[#082446]">
              Você ainda não tem nenhum concurso configurado.
            </p>
            <p className="text-xs text-[#082446]/70">
              Clique em <strong>Novo Plano de Estudos</strong> para enviar seu edital ou escolher no catálogo oficial.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
