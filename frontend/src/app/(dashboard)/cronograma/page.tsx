"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  Clock,
  Sparkles,
  RefreshCw,
  BookOpen,
  ChevronRight,
  GraduationCap,
  RotateCw,
  CalendarCheck,
  Check,
  Play,
  SkipForward,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fetchApi } from "@/lib/api";
import { formatDateBR } from "@/lib/utils";
import { useStudyContext } from "@/contexts/study-context";
import { subscriberStyles } from "@/components/subscriber";

interface ExamSummary {
  id: string;
  title: string;
  organization: string;
  year: number;
  state?: string;
  board_name: string;
}

interface StudyPlanItem {
  id: string;
  study_plan_id: string;
  discipline_id?: string;
  topic_id?: string;
  title: string;
  item_type: "theory" | "questions" | "revision" | "simulated_exam" | string;
  target_date: string;
  allocated_minutes: number;
  is_completed: boolean;
  completed_at?: string;
  created_at: string;
  status?: string;
  study_seconds?: number;
  revision_index?: number | null;
  source_item_id?: string | null;
  topic_title?: string | null;
  discipline_name?: string | null;
}

interface StudyPlan {
  id: string;
  user_id: string;
  exam_id: string;
  title: string;
  hours_per_day: number;
  days_per_week: number;
  target_date?: string;
  is_active: boolean;
  items: StudyPlanItem[];
  created_at: string;
  position_id?: string | null;
  notice_id?: string | null;
  ssot_snapshot_id?: string | null;
  context_status?: "current" | "historical";
}

export default function CronogramaPage() {
  const { activeContext } = useStudyContext();
  const router = useRouter();
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string>("");

  const [activePlan, setActivePlan] = useState<StudyPlan | null>(null);
  const [historicalPlans, setHistoricalPlans] = useState<StudyPlan[]>([]);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<string>("all");

  // Modal de Criação de Plano
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [hoursPerDay, setHoursPerDay] = useState<number>(3.0);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(6);
  const [targetDate, setTargetDate] = useState<string>("");
  const [generatingPlan, setGeneratingPlan] = useState(false);

  // Carrega lista de concursos disponíveis sem adotar automaticamente nenhum certame sem vínculo ativo
  const loadExams = async () => {
    try {
      setLoadingExams(true);
      const data = await fetchApi<ExamSummary[]>("/questions/exams-summary");
      setExams(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erro ao carregar lista de concursos:", err);
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (activeContext?.has_active_context && activeContext.exam?.id) {
      setSelectedExamId(activeContext.exam.id);
    } else if (activeContext && !activeContext.has_active_context) {
      setSelectedExamId("");
      setActivePlan(null);
    }
  }, [activeContext?.has_active_context, activeContext?.exam?.id, activeContext?.position?.id]);

  // Carrega o plano ativo do concurso selecionado
  const loadActivePlan = async (examId: string) => {
    if (!examId) return;
    try {
      setLoadingPlan(true);
      const [plan, history] = await Promise.all([
        fetchApi<StudyPlan | null>(`/study-plans/active?exam_id=${examId}`),
        fetchApi<StudyPlan[]>(`/study-plans/history?exam_id=${examId}`),
      ]);
      setActivePlan(plan);
      setHistoricalPlans(history.filter((entry) => entry.context_status === "historical"));
    } catch (err) {
      console.error("Erro ao carregar plano ativo:", err);
      setActivePlan(null);
      setHistoricalPlans([]);
    } finally {
      setLoadingPlan(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) {
      loadActivePlan(selectedExamId);
      const selectedExam = exams.find((e) => e.id === selectedExamId);
      if (selectedExam) {
        setPlanTitle(`Cronograma Adaptativo — ${selectedExam.title}`);
        const defaultDate = new Date();
        defaultDate.setDate(defaultDate.getDate() + 90);
        setTargetDate(defaultDate.toISOString().split("T")[0]);
      }
    }
  }, [selectedExamId, exams, activeContext?.exam?.id, activeContext?.position?.id]);

  // Pula uma sessão do cronograma
  const handleSkipItem = async (itemId: string) => {
    try {
      await fetchApi(`/study-sessions/${itemId}/skip`, { method: "POST" });
      setActivePlan((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === itemId ? { ...it, status: "skipped" } : it
          ),
        };
      });
    } catch (err: any) {
      alert(err?.message || "Erro ao pular sessão.");
    }
  };

  // Rebalanceia atrasos
  const handleRecalculate = async () => {
    if (!activePlan) return;
    setIsRecalculating(true);
    try {
      const updated = await fetchApi<StudyPlan>(`/study-plans/${activePlan.id}/recalculate`, {
        method: "POST",
      });
      setActivePlan(updated);
    } catch (err: any) {
      alert(err.message || "Erro ao rebalancear cronograma.");
    } finally {
      setIsRecalculating(false);
    }
  };

  // Gera novo cronograma
  const handleGeneratePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId) return;

    setGeneratingPlan(true);
    try {
      const newPlan = await fetchApi<StudyPlan>("/study-plans/generate", {
        method: "POST",
        body: JSON.stringify({
          exam_id: selectedExamId,
          title: planTitle,
          hours_per_day: hoursPerDay,
          days_per_week: daysPerWeek,
          target_date: targetDate || null,
        }),
      });

      setActivePlan(newPlan);
      setShowGenerateModal(false);
    } catch (err: any) {
      alert(err.message || "Erro ao gerar cronograma adaptativo.");
    } finally {
      setGeneratingPlan(false);
    }
  };

  const selectedExam = exams.find((e) => e.id === selectedExamId);
  const todayIso = new Date().toISOString().split("T")[0];

  // Métricas do plano
  const items = (activePlan?.items || []).filter((s) => s.status !== "skipped");
  const completedCount = items.filter((s) => s.is_completed || s.status === "completed").length;
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  // Próxima sessão pendente (para o card PRÓXIMA SESSÃO — entrada em 2 cliques)
  const sortedPending = [...items]
    .filter((s) => !s.is_completed && s.status !== "completed")
    .sort((a, b) => a.target_date.localeCompare(b.target_date));
  const nextSession = sortedPending.find((s) => s.target_date >= todayIso) || sortedPending[0] || null;

  // Contadores do motor de Revisões Espaçadas (1, 3, 7, 14, 21 dias)
  const revisionItems = items.filter((s) => s.item_type === "revision");
  const revForToday = revisionItems.filter(
    (s) => !s.is_completed && s.status !== "completed" && s.target_date === todayIso
  ).length;
  const revOverdue = revisionItems.filter(
    (s) => !s.is_completed && s.status !== "completed" && s.target_date < todayIso
  ).length;
  const revScheduled = revisionItems.filter(
    (s) => !s.is_completed && s.status !== "completed" && s.target_date > todayIso
  ).length;
  const revDone = revisionItems.filter((s) => s.is_completed || s.status === "completed").length;

  // Dias restantes até a prova
  const calculateDaysRemaining = (dateStr?: string) => {
    if (!dateStr) return null;
    const target = new Date(dateStr);
    const today = new Date();
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const daysRemaining = calculateDaysRemaining(activePlan?.target_date);

  // Itens filtrados
  const filteredItems = items.filter((item) => {
    const done = item.is_completed || item.status === "completed";
    if (selectedFilter === "pending") return !done;
    if (selectedFilter === "completed") return done;
    if (selectedFilter === "theory") return item.item_type === "theory";
    if (selectedFilter === "questions") return item.item_type === "questions";
    if (selectedFilter === "revision") return item.item_type === "revision";
    return true;
  });

  const regularFiltered = filteredItems.filter((i) => i.item_type !== "revision");
  const revisionFiltered = filteredItems.filter((i) => i.item_type === "revision");

  const getItemBadge = (item: StudyPlanItem) => {
    switch (item.item_type) {
      case "theory":
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full moy-surface-subtle text-navy border border-navy">
            Teoria
          </span>
        );
      case "questions":
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full moy-surface-subtle text-navy border border-navy">
            Questões
          </span>
        );
      case "revision":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full moy-surface-subtle text-navy border border-navy">
            <RotateCw className="w-2.5 h-2.5" />
            {item.revision_index ? `Revisão ${item.revision_index}/5` : "Revisão Espaçada"}
          </span>
        );
      case "simulated_exam":
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F4F1E8] text-navy border border-navy">
            Simulado
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
            Estudo
          </span>
        );
    }
  };

  const renderSessionCard = (item: StudyPlanItem) => {
    const done = item.is_completed || item.status === "completed";
    const isRev = item.item_type === "revision";
    return (
      <div
        key={item.id}
        onClick={() => router.push(`/sessao/${item.id}`)}
        className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
          done
            ? "bg-[#F8F9F7] border-[#E5E7EB] hover:border-[#1CA45D]/60"
            : isRev
            ? "bg-white border-navy/30 hover:border-navy shadow-sm"
            : "moy-surface-notice hover:border-navy shadow-sm"
        }`}
      >
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              done
                ? "moy-surface-subtle text-[#1CA45D]"
                : isRev
                ? "moy-surface-subtle text-navy"
                : "bg-[#F4F1E8] text-navy"
            }`}
          >
            {done ? (
              <Check className="w-4 h-4 stroke-[3]" />
            ) : isRev ? (
              <RotateCw className="w-3.5 h-3.5" />
            ) : (
              <BookOpen className="w-3.5 h-3.5" />
            )}
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {getItemBadge(item)}
              <span className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                {item.allocated_minutes}min
              </span>
              {done && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full moy-surface-subtle text-navy">
                  Concluída
                </span>
              )}
              {item.status === "paused" && !done && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  Pausada
                </span>
              )}
            </div>
            <p className="text-sm font-bold text-navy truncate m-0">
              {item.discipline_name || item.title}
            </p>
            {item.topic_title && (
              <p className="text-xs text-[#292D32] truncate m-0">{item.topic_title}</p>
            )}
            <p className="text-[11px] text-[#6B7280] flex items-center gap-2 m-0">
              <span>Programada para {formatDateBR(item.target_date)}</span>
              {done && <span>• Clique para consultar o Guia de Estudo</span>}
            </p>
          </div>
        </div>

        {/* Ações diretas */}
        <div
          className="shrink-0 flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {!done ? (
            <>
              <Link
                href={`/sessao/${item.id}`}
                className="px-3.5 py-1.5 rounded-lg moy-btn-accent font-bold text-xs inline-flex items-center gap-1.5 transition"
              >
                <Play className="w-3 h-3 fill-current" />
                Iniciar
              </Link>
              <button
                type="button"
                onClick={() => handleSkipItem(item.id)}
                className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-semibold text-[#6B7280] hover:text-navy hover:bg-[#F4F1E8] inline-flex items-center gap-1 transition"
              >
                <SkipForward className="w-3 h-3" />
                Pular
              </button>
            </>
          ) : (
            <Link
              href={`/sessao/${item.id}`}
              className="px-3 py-1.5 rounded-lg border moy-surface-notice hover:bg-[#F4F1E8] text-xs font-semibold text-navy inline-flex items-center gap-1 transition"
            >
              Revisar Guia <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`${subscriberStyles.workspace} space-y-5 max-w-[1440px] mx-auto w-full pb-10`}>
      {/* Top Header */}
      <div className="rounded-2xl bg-white border border-[#082446]/10 px-5 py-5 sm:px-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-navy flex items-center gap-3">
            <CalendarIcon className="w-7 h-7" style={{ color: "#EA731A" }} aria-hidden="true" />
            Plano de Estudos
          </h1>
          <p className="text-sm text-[#6B7280] mt-1">
            Inicie sua sessão em 2 cliques com Guia de Estudo gerado por IA, Tutor lateral e revisões espaçadas automáticas.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activePlan && (
            <button
              onClick={handleRecalculate}
              disabled={isRecalculating}
              className="flex items-center gap-2 px-4 py-2 border moy-surface-notice text-navy hover:bg-[#F4F1E8] font-semibold rounded-xl shadow-sm transition text-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRecalculating ? "animate-spin" : ""}`} />
              {isRecalculating ? "Rebalanceando..." : "Rebalancear Atrasos"}
            </button>
          )}

          <Button onClick={() => setShowGenerateModal(true)} className="gap-2">
            <Sparkles className="w-4 h-4" />
            {activePlan ? "Recriar Cronograma" : "Gerar Cronograma"}
          </Button>
        </div>
      </div>

      {/* Seletor do Concurso Alvo */}
      <Card className="shadow-sm moy-surface-notice">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-navy text-cream flex items-center justify-center font-bold text-xs shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                Concurso em Planejamento:
              </span>
              <p
                className="text-sm font-bold text-[#082446] m-0"
                data-active-exam-id={activeContext?.exam?.id || ""}
                data-active-position-id={activeContext?.position?.id || ""}
              >
                {activeContext?.has_active_context
                  ? (activeContext.exam?.title || selectedExam?.title || "Concurso ativo")
                  : "Nenhum concurso ativo selecionado"}
              </p>
              {activeContext?.position?.title && (
                <p className="text-xs font-semibold text-[#526277] m-0">
                  Cargo ativo: {activeContext.position.title}
                  {activeContext.position.syllabus_pending ? " • Programa oficial pendente de validação" : ""}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-[#6B7280] shrink-0">
              Trocar Concurso:
            </label>
            <select aria-label="Selecionar opção"
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="rounded-lg border moy-surface-notice px-3 py-1.5 text-xs font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.board_name || "Banca não informada"})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

            {selectedExam && !(selectedExam as { exam_date?: string | null }).exam_date && (
        <div
          role="status"
          className="moy-status-strip rounded-3 px-3 py-2 small d-flex align-items-center gap-2"
        >
          <CalendarIcon className="w-4 h-4 shrink-0" style={{ color: "#EA731A" }} aria-hidden="true" />
          <span>
            <strong>Plano contínuo ativo (sem data oficial de prova confirmada):</strong> você pode iniciar e acompanhar suas sessões normalmente; assim que a data oficial for publicada ou informada, o ritmo será recalibrado automaticamente.
          </span>
        </div>
      )}

      {loadingPlan ? (
        <div className="py-20 text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin text-navy mx-auto" />
          <p className="text-sm text-[#6B7280]">Buscando cronograma adaptativo do concurso...</p>
        </div>
      ) : !activePlan ? (
        <Card className="p-12 text-center space-y-4 border-dashed border-2 bg-white">
          <CalendarCheck className="w-12 h-12 text-navy mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-navy">
              Nenhum cronograma gerado para {selectedExam?.title || "este concurso"}
            </h3>
            <p className="text-sm text-[#6B7280] max-w-md mx-auto">
              A inteligência artificial distribuirá todas as disciplinas intercalando teoria, resolução de questões e revisões espaçadas de acordo com sua disponibilidade diária.
            </p>
          </div>
          <Button onClick={() => setShowGenerateModal(true)} className="gap-2">
            <Sparkles className="w-4 h-4" />
            Configurar e Gerar Cronograma com IA
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Bloco Superior 65/35: Progresso + Card PRÓXIMA SESSÃO */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 bg-white border border-[#E5E7EB] p-5 rounded-2xl shadow-sm flex flex-col justify-between gap-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#F4F1E8]/70 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    DIAS ATÉ A PROVA
                  </div>
                  <div className="text-xl font-extrabold text-navy tabular-nums mt-0.5">
                    {daysRemaining !== null ? daysRemaining : "—"}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4F1E8]/70 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    CARGA DIÁRIA
                  </div>
                  <div className="text-xl font-extrabold text-navy tabular-nums mt-0.5">
                    {activePlan.hours_per_day}h
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4F1E8]/70 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    SESSÕES
                  </div>
                  <div className="text-xl font-extrabold text-navy tabular-nums mt-0.5">
                    {completedCount}/{items.length}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#6B7280]">
                  <span>
                    {completedCount} de {items.length} sessões · {items.length - completedCount} restantes
                  </span>
                  <span className="font-bold text-navy tabular-nums">{progressPct}%</span>
                </div>
                <div className="w-full bg-[#EAEDE5] rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-navy h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Card PRÓXIMA SESSÃO (CTA de entrada direta em 2 cliques) */}
            <div className="lg:col-span-5 bg-navy text-cream border border-navy p-5 rounded-2xl shadow-sm flex flex-col justify-between gap-4">
              {nextSession ? (
                <>
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-cream">
                      PRÓXIMA SESSÃO
                    </span>
                    <h2 className="text-base font-bold text-[#F4F1E8] leading-snug m-0">
                      {nextSession.discipline_name || nextSession.title}
                    </h2>
                    {nextSession.topic_title && (
                      <p className="text-xs text-[#E8D5A5] line-clamp-2 m-0">
                        {nextSession.topic_title}
                      </p>
                    )}
                    <p className="text-[11px] text-[#F4F1E8]/75 flex items-center gap-1.5 pt-1 m-0">
                      <Clock className="w-3.5 h-3.5 text-cream" />
                      {nextSession.item_type === "revision" ? "Revisão" : "Teoria"} ·{" "}
                      {nextSession.target_date === todayIso ? "Hoje" : formatDateBR(nextSession.target_date)} ·{" "}
                      {nextSession.allocated_minutes} min
                    </p>
                  </div>

                  <Link
                    href={`/sessao/${nextSession.id}`}
                    className="w-full py-3 px-4 rounded-xl moy-btn-accent font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Iniciar sessão
                  </Link>
                </>
              ) : (
                <div className="py-4 text-center space-y-2">
                  <Check className="w-8 h-8 text-cream mx-auto" />
                  <p className="text-sm font-bold text-[#F4F1E8] m-0">
                    Todas as sessões concluídas!
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Widget Revisões Espaçadas (1, 3, 7, 14 e 21 dias) */}
          <div className="rounded-2xl bg-white border border-purple-200/80 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-navy">
                <RotateCw className="w-4 h-4 text-purple-600" />
                Revisões espaçadas
              </div>
              <p className="text-xs text-[#6B7280] m-0">
                Cada assunto que você conclui volta para revisão em{" "}
                <strong className="text-navy">1, 3, 7, 14 e 21 dias</strong>, até a véspera da prova.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:gap-3 shrink-0">
              <div className="rounded-xl moy-surface-subtle px-3 py-2 text-center">
                <div className="text-base font-extrabold text-purple-700 tabular-nums">{revForToday}</div>
                <div className="text-[10px] font-semibold text-[#6B7280]">para hoje</div>
              </div>
              <div className="rounded-xl bg-amber-50 px-3 py-2 text-center">
                <div className="text-base font-extrabold text-amber-700 tabular-nums">{revOverdue}</div>
                <div className="text-[10px] font-semibold text-[#6B7280]">atrasadas</div>
              </div>
              <div className="rounded-xl bg-[#F4F1E8] px-3 py-2 text-center">
                <div className="text-base font-extrabold text-navy tabular-nums">{revScheduled}</div>
                <div className="text-[10px] font-semibold text-[#6B7280]">programadas</div>
              </div>
              <div className="rounded-xl moy-surface-subtle px-3 py-2 text-center">
                <div className="text-base font-extrabold text-[#1CA45D] tabular-nums">{revDone}</div>
                <div className="text-[10px] font-semibold text-[#6B7280]">feitas</div>
              </div>
            </div>
          </div>

          {/* Filtros de Tarefas */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              {[
                { id: "all", label: "Todas as Sessões" },
                { id: "pending", label: "Pendentes" },
                { id: "completed", label: "Concluídas" },
                { id: "theory", label: "Teoria" },
                { id: "revision", label: "Revisões Espaçadas" },
                { id: "questions", label: "Questões" },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSelectedFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    selectedFilter === f.id
                      ? "bg-navy text-cream"
                      : "bg-white border border-[#E5E7EB] text-[#6B7280] hover:text-navy"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <span className="text-xs text-[#6B7280]">
              Exibindo {filteredItems.length} sessões
            </span>
          </div>

          {/* Lista de Sessões de Teoria/Questões */}
          <div className="space-y-2.5">
            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-[#6B7280] text-sm">
                Nenhuma sessão encontrada com o filtro selecionado.
              </div>
            ) : (
              <>
                {regularFiltered.map((item) => renderSessionCard(item))}

                {/* Seção roxa dedicada: REVISÕES ESPAÇADAS */}
                {revisionFiltered.length > 0 && (
                  <div className="pt-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-purple-700">
                      <RotateCw className="w-3.5 h-3.5" />
                      REVISÕES ESPAÇADAS ({revisionFiltered.length})
                    </div>
                    {revisionFiltered.map((item) => renderSessionCard(item))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {historicalPlans.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-amber-950">Histórico de cronogramas</CardTitle>
            <CardDescription>
              Estes planos pertencem a outro cargo ou versão documental e não são usados como plano ativo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {historicalPlans.map((plan) => (
              <div key={plan.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2">
                <span className="text-sm font-semibold text-navy">{plan.title}</span>
                <span className="text-xs text-amber-900">Histórico · {formatDateBR(plan.created_at)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Modal para Gerar / Recriar Cronograma Adaptativo */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg shadow-2xl border-slate-200 dark:border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-600" />
                Gerar Cronograma Adaptativo com IA
              </CardTitle>
              <CardDescription>
                A IA montará o calendário equilibrando teoria, questões e revisões espaçadas para {selectedExam?.title}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGeneratePlanSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Título do Planejamento</label>
                  <Input
                    required
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    placeholder="Ex: Reta Final — Fundação Liberato"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Horas de Estudo / Dia</label>
                    <select aria-label="Selecionar opção"
                      value={hoursPerDay}
                      onChange={(e) => setHoursPerDay(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value={1.5}>1.5 horas / dia</option>
                      <option value={2.0}>2.0 horas / dia</option>
                      <option value={3.0}>3.0 horas / dia (Recomendado)</option>
                      <option value={4.0}>4.0 horas / dia</option>
                      <option value={6.0}>6.0 horas / dia (Intensivo)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Dias por Semana</label>
                    <select aria-label="Selecionar opção"
                      value={daysPerWeek}
                      onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value={5}>5 dias (Seg a Sex)</option>
                      <option value={6}>6 dias (1 dia de folga)</option>
                      <option value={7}>7 dias (Todos os dias)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Data Prevista da Prova / Conclusão</label>
                  <Input
                    type="date"
                    required
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-3 pt-3">
                  <Button type="button" variant="ghost" onClick={() => setShowGenerateModal(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={generatingPlan} className="gap-2">
                    {generatingPlan ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Calculando Cronograma...
                      </>
                    ) : (
                      "Gerar Cronograma"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
