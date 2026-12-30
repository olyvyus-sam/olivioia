"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  RotateCw,
  Play,
  Pause,
  Check,
  RotateCcw,
  MoreVertical,
  Sparkles,
  Printer,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  Award,
  CheckCircle2,
  Loader2,
  AlertCircle,
  FileText,
  Clock,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { StudySessionDetail, StudySessionGuideEnvelope } from "@/types/study-session";
import { SessionTutorDrawer } from "@/components/sessao/SessionTutorDrawer";
import { SessionCompleteModal } from "@/components/sessao/SessionCompleteModal";
import { SessionSimuladoModal } from "@/components/sessao/SessionSimuladoModal";
import { SessionFlashcardsModal } from "@/components/sessao/SessionFlashcardsModal";
import { computeSafePercentage, formatCleanTopicTitle, formatPlannedDuration } from "@/components/sessao/session-formatters";

const GUIDE_LOADING_STEPS = [
  "Resolvendo contexto do plano de estudo...",
  "Buscando informações do tópico...",
  "Carregando contexto do concurso...",
  "Buscando material de referência...",
  "Gerando guia de estudo com IA...",
  "Salvando guia de estudo...",
];

function formatHumanDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}m ${s}s`;
}

function formatMMSS(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatShortDate(isoDate?: string | null): string {
  if (!isoDate) return "";
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function StudySessionPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = String(params?.id || "");

  const [session, setSession] = useState<StudySessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Timer local sincronizado com backend
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  // Guia de Estudo com IA
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [guideStepIdx, setGuideStepIdx] = useState(0);
  const [actionsExpanded, setActionsExpanded] = useState(false);

  // Anotações com autosave
  const [notes, setNotes] = useState("");
  const [notesSavedLabel, setNotesSavedLabel] = useState<string | null>(null);
  const notesTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Drawer Tutor IA
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorInitialPrompt, setTutorInitialPrompt] = useState<string | undefined>(undefined);
  const [quotedSnippet, setQuotedSnippet] = useState<string | null>(null);

  // Modal Conclusão
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completionResult, setCompletionResult] = useState<any>(null);

  // Modais Sobrepostos (Simulado & Flashcards)
  const [simuladoModalOpen, setSimuladoModalOpen] = useState(false);
  const [resumeSimuladoId, setResumeSimuladoId] = useState<string | null>(null);
  const [flashcardsModalOpen, setFlashcardsModalOpen] = useState(false);
  const [flashcardsFocusCtx, setFlashcardsFocusCtx] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    if (!sessionId) return;
    try {
      setLoadError(null);
      const data = await fetchApi<StudySessionDetail>(`/study-sessions/${sessionId}`);
      setSession(data);
      setElapsedSeconds(data.study_seconds || 0);
      setNotes(data.notes || "");
    } catch (err: any) {
      setLoadError(err?.message || "Não foi possível carregar a sessão de estudo.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    setLoading(true);
    loadSession();
  }, [loadSession]);

  const runningId = session?.status === "in_progress" ? session.id : null;
  // Ticker do cronômetro quando em andamento
  useEffect(() => {
    if (!runningId) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [runningId]);

  // Heartbeat a cada 30s para persistir tempo estudado contra refresh
  useEffect(() => {
    if (!runningId) return;
    if (elapsedSeconds > 0 && elapsedSeconds % 30 === 0) {
      fetchApi(`/study-sessions/${runningId}/progress`, {
        method: "PATCH",
        body: JSON.stringify({ study_seconds: elapsedSeconds }),
      }).catch(() => {});
    }
  }, [elapsedSeconds, runningId]);

  // Animação das 6 etapas do Guia IA
  useEffect(() => {
    if (!guideLoading) return;
    setGuideStepIdx(0);
    const interval = setInterval(() => {
      setGuideStepIdx((prev) => (prev < GUIDE_LOADING_STEPS.length - 1 ? prev + 1 : prev));
    }, 2200);
    return () => clearInterval(interval);
  }, [guideLoading]);

  const generateGuide = async (force = false) => {
    if (!session || guideLoading) return;
    setGuideLoading(true);
    setGuideError(null);
    try {
      const res = await fetchApi<{ cached: boolean; guide: StudySessionGuideEnvelope }>(
        `/study-sessions/${session.id}/guide`,
        {
          method: "POST",
          body: JSON.stringify({ force_regenerate: force }),
        }
      );
      setSession((prev) => (prev ? { ...prev, guide: res.guide } : prev));
    } catch {
      setGuideError("Não foi possível gerar o guia de estudo neste momento. Tente novamente em instantes.");
    } finally {
      setGuideLoading(false);
    }
  };

  const handleStartOrResume = async () => {
    if (!session) return;
    const wasPending = session.status === "pending";
    try {
      const res = await fetchApi<any>(`/study-sessions/${session.id}/start`, { method: "POST" });
      setSession((prev) => (prev ? { ...prev, status: res.status || "in_progress" } : prev));

      // Disparo automático do Guia de Estudo com IA no 1º início (se ainda não houver cache)
      if (wasPending && !session.guide) {
        generateGuide(false);
      }
    } catch (err: any) {
      alert(err?.message || "Erro ao iniciar sessão.");
    }
  };

  const handlePause = async () => {
    if (!session) return;
    try {
      await fetchApi(`/study-sessions/${session.id}/pause`, {
        method: "POST",
        body: JSON.stringify({ study_seconds: elapsedSeconds }),
      });
      setSession((prev) =>
        prev ? { ...prev, status: "paused", study_seconds: elapsedSeconds } : prev
      );
    } catch (err: any) {
      alert(err?.message || "Erro ao pausar sessão.");
    }
  };

  const handleResetTimer = async () => {
    if (!session || session.status !== "paused") return;
    try {
      await fetchApi(`/study-sessions/${session.id}/reset-timer`, { method: "POST" });
      setElapsedSeconds(0);
      setSession((prev) => (prev ? { ...prev, study_seconds: 0 } : prev));
    } catch (err: any) {
      alert(err?.message || "Erro ao zerar cronômetro.");
    }
  };

  const handleToggleTopicStudied = async () => {
    if (!session || session.status === "pending") return;
    const nextVal = !session.topic_studied;
    setSession((prev) => (prev ? { ...prev, topic_studied: nextVal } : prev));
    try {
      await fetchApi(`/study-sessions/${session.id}/progress`, {
        method: "PATCH",
        body: JSON.stringify({ topic_studied: nextVal, study_seconds: elapsedSeconds }),
      });
    } catch {
      setSession((prev) => (prev ? { ...prev, topic_studied: !nextVal } : prev));
    }
  };

  const handleNotesChange = (val: string) => {
    setNotes(val);
    setNotesSavedLabel("Salvando...");
    if (notesTimeoutRef.current) clearTimeout(notesTimeoutRef.current);
    notesTimeoutRef.current = setTimeout(async () => {
      if (!session) return;
      try {
        await fetchApi(`/study-sessions/${session.id}/progress`, {
          method: "PATCH",
          body: JSON.stringify({ notes: val }),
        });
        setNotesSavedLabel("Salvo");
      } catch {
        setNotesSavedLabel("Erro ao salvar");
      }
    }, 700);
  };

  const handleSkipSession = async () => {
    if (!session) return;
    setMenuOpen(false);
    try {
      await fetchApi(`/study-sessions/${session.id}/skip`, { method: "POST" });
      router.push("/cronograma");
    } catch (err: any) {
      alert(err?.message || "Não foi possível pular a sessão.");
    }
  };

  const handleOpenCompleteModal = () => {
    setCompletionResult(null);
    setCompleteModalOpen(true);
  };

  const handleConfirmComplete = async () => {
    if (!session || completing) return;
    setCompleting(true);
    try {
      const res = await fetchApi<any>(`/study-sessions/${session.id}/complete`, {
        method: "POST",
        body: JSON.stringify({ study_seconds: elapsedSeconds }),
      });
      setCompletionResult(res);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: "completed",
              study_seconds: res.study_seconds,
              today_stats: {
                ...prev.today_stats,
                completed_today: prev.today_stats.completed_today + 1,
              },
            }
          : prev
      );
    } catch (err: any) {
      alert(err?.message || "Erro ao concluir sessão.");
    } finally {
      setCompleting(false);
    }
  };

  const handleOpenTutor = (customPrompt?: string) => {
    if (typeof window !== "undefined") {
      const selected = window.getSelection()?.toString()?.trim();
      if (selected && selected.length >= 6 && selected.length <= 400 && !customPrompt) {
        setQuotedSnippet(selected);
      }
    }
    setTutorInitialPrompt(customPrompt);
    setTutorOpen(true);
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin motion-reduce:animate-none text-[#142B45] mx-auto" />
        <p className="text-sm text-[#6B7280] font-medium">Preparando sua sala de estudo...</p>
      </div>
    );
  }

  if (loadError || !session) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <h1 className="text-xl font-bold text-[#142B45]">Sessão não encontrada</h1>
        <p className="text-sm text-[#6B7280]">{loadError || "Verifique seu cronograma de estudos."}</p>
        <Link
          href="/cronograma"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#142B45] text-[#F4F1E8] text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar ao Cronograma
        </Link>
      </div>
    );
  }

  const isRevision = session.item_type === "revision";
  const isCompleted = session.status === "completed";
  const isActive = session.status === "in_progress";
  const isPaused = session.status === "paused";
  const isPending = session.status === "pending";

  const goalSeconds = Math.max(60, session.allocated_minutes * 60);
  const timerProgressPct = Math.min(100, Math.round((elapsedSeconds / goalSeconds) * 100));
  const guideData = session.guide?.guide;

  const statusBadge = (() => {
    if (isActive) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#EA731A]/25 text-[#142B45] border border-[#D6B46A]">
          <span className="w-2 h-2 rounded-full bg-[#A9853F] animate-pulse motion-reduce:animate-none" />
          Em andamento
        </span>
      );
    }
    if (isPaused) {
      return (
        <span className="inline-flex items-center text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
          Pausada
        </span>
      );
    }
    if (isCompleted) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-[#174D3A] border border-emerald-200">
          <Check className="w-3.5 h-3.5" /> Concluída
        </span>
      );
    }
    return (
      <span className="inline-flex items-center text-xs font-semibold px-3 py-1 rounded-full bg-[#EAEDE5] text-[#292D32]">
        Pendente
      </span>
    );
  })();

  const cleanTopicTitle = formatCleanTopicTitle(session.discipline_name, session.topic_title);
  const plannedMinutes = Math.max(0, Number(session.allocated_minutes) || 0);
  const plannedSeconds = plannedMinutes * 60;
  const timeProgressPct = computeSafePercentage(elapsedSeconds, plannedSeconds);
  const todayTotal = Math.max(0, Number(session.today_stats?.total_today) || 0);
  const todayCompleted = Math.max(0, Number(session.today_stats?.completed_today) || 0);
  const sessionsProgressPct = computeSafePercentage(todayCompleted, todayTotal);
  const topicsCompletedCount = session.topic_studied ? 1 : 0;
  const topicsTotalCount = 1;
  const topicsProgressPct = Math.round((topicsCompletedCount / topicsTotalCount) * 100);
  const hasRealBoard =
    Boolean(session.board_name) &&
    !/banca n[aã]o informad[ao]|^n[aã]o informad[ao]$/i.test(String(session.board_name).trim());
  const sessionTypeLabel = isRevision
    ? `Revisão ${session.revision_index || 1}/5`
    : session.item_type === "questions"
    ? "Questões"
    : "Teoria";

  return (
    <div
      className="w-full max-w-[1380px] mx-auto px-3 sm:px-5 lg:px-6 pt-3 sm:pt-4 pb-16 space-y-4 sm:space-y-5"
      data-testid="study-session-workspace"
    >
      {/* ================= NÍVEL 1 — NAVEGAÇÃO CONTEXTUAL ================= */}
      <nav
        aria-label="Navegação da sessão de estudo"
        className="flex flex-wrap items-center justify-between gap-2.5 print:hidden"
      >
        <Link
          href="/cronograma"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#082446] hover:text-[#963F08] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] focus-visible:ring-offset-2 rounded-lg px-1.5 py-1 -ml-1.5 min-h-[36px]"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Voltar ao cronograma</span>
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
              isRevision
                ? "bg-purple-50 text-purple-800 border border-purple-200"
                : "bg-[#082446]/8 text-[#082446] border border-[#082446]/12"
            }`}
          >
            {isRevision ? (
              <RotateCw className="w-3 h-3" aria-hidden="true" />
            ) : (
              <BookOpen className="w-3 h-3" aria-hidden="true" />
            )}
            {sessionTypeLabel}
          </span>

          {statusBadge}

          {!isCompleted && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Mais opções da sessão"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="p-2 rounded-lg text-[#082446]/70 hover:text-[#082446] hover:bg-white border border-transparent hover:border-[#082446]/15 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-w-[36px] min-h-[36px] flex items-center justify-center"
              >
                <MoreVertical className="w-4 h-4" aria-hidden="true" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white border border-[#082446]/12 shadow-lg py-1.5 z-30"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSkipSession}
                    className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-[#082446] hover:bg-[#F4F1E8] transition-colors focus-visible:outline-none focus-visible:bg-[#F4F1E8]"
                  >
                    Pular sessão
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* ================= NÍVEL 2 — CABEÇALHO DA SESSÃO ================= */}
      <section
        aria-label="Resumo da sessão de estudo"
        className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Identificação pedagógica */}
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#082446]/65">
              <span>{sessionTypeLabel}</span>
              <span aria-hidden="true">•</span>
              <span>{formatPlannedDuration(plannedMinutes)}</span>
              {hasRealBoard && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="text-[#082446]/80">Banca {session.board_name}</span>
                </>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#963F08] m-0">
                {session.discipline_name}
              </p>
              <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-[#082446] leading-snug tracking-tight break-words m-0">
                {cleanTopicTitle}
              </h1>
            </div>

            {/* Instrução contextual + Mini-Timeline (exclusivo de REVISÃO) */}
            {isRevision && (
              <div className="space-y-3 pt-2">
                <p className="text-xs sm:text-sm text-[#082446]/80 leading-relaxed m-0">
                  Revisão <strong>{session.revision_index || 1} de 5</strong>
                  {session.source_studied_date
                    ? ` do conteúdo estudado em ${formatShortDate(session.source_studied_date)}`
                    : ""}
                  .{" "}
                  {isPending
                    ? "Inicie o estudo e revise os pontos principais usando flashcards e questões."
                    : "Revise os pontos principais usando flashcards e questões nas ferramentas de estudo."}
                </p>

                {session.revision_timeline.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {session.revision_timeline.map((rev) => (
                      <Link
                        key={rev.session_id}
                        href={`/sessao/${rev.session_id}`}
                        className={`rounded-xl px-3 py-2 border text-left transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] ${
                          rev.is_current
                            ? "bg-purple-50 border-purple-400 ring-1 ring-purple-300"
                            : rev.status === "completed"
                            ? "bg-emerald-50/70 border-emerald-200"
                            : "bg-[#F4F1E8]/50 border-[#082446]/10 hover:border-[#082446]/25"
                        }`}
                      >
                        <div className="text-xs font-bold text-[#082446]">
                          {rev.interval_days === 1 ? "1 dia" : `${rev.interval_days} dias`}
                        </div>
                        <div className="text-[11px] text-[#082446]/65 tabular-nums">
                          {formatShortDate(rev.target_date)}
                        </div>
                        <div
                          className={`text-[10px] font-semibold mt-0.5 ${
                            rev.status === "completed"
                              ? "text-[#1CA45D]"
                              : rev.is_current
                              ? "text-purple-700"
                              : "text-[#082446]/60"
                          }`}
                        >
                          {rev.status === "completed" ? "Concluída" : "Programada"}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Painel integrado de Duração / Cronômetro e Ação Principal */}
          <div className="w-full lg:w-auto lg:min-w-[320px] rounded-2xl bg-[#F4F1E8]/75 border border-[#082446]/10 p-4 flex flex-col gap-3 shrink-0 print:hidden">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-[110px]">
                <div
                  className={`text-2xl sm:text-[28px] font-extrabold tabular-nums tracking-tight leading-none ${
                    isCompleted ? "text-[#1CA45D]" : "text-[#082446]"
                  }`}
                  data-testid="session-timer-display"
                >
                  {isPending
                    ? formatPlannedDuration(plannedMinutes)
                    : formatHumanDuration(elapsedSeconds)}
                </div>
                <div className="text-[11px] font-semibold text-[#082446]/65 mt-1">
                  {isPending
                    ? "Duração planejada"
                    : isCompleted
                    ? "Tempo total de estudo"
                    : `Em estudo · meta de ${plannedMinutes} min`}
                </div>
              </div>

              {(isActive || isPaused) && (
                <span className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-full bg-white text-[#082446] border border-[#082446]/10">
                  {timeProgressPct}%
                </span>
              )}
            </div>

            {(isActive || isPaused) && (
              <div
                role="progressbar"
                aria-label="Progresso do tempo da sessão"
                aria-valuenow={timeProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-1.5 rounded-full bg-[#082446]/10 overflow-hidden"
              >
                <div
                  className="h-1.5 rounded-full bg-[#EA731A] transition-all duration-300 motion-reduce:transition-none"
                  style={{ width: `${timerProgressPct}%` }}
                />
              </div>
            )}

            {/* Controles reais da sessão */}
            <div className="flex flex-wrap items-center gap-2">
              {isPending && (
                <button
                  type="button"
                  onClick={handleStartOrResume}
                  data-testid="session-primary-action"
                  className="w-full justify-center px-5 py-3 rounded-xl bg-[#EA731A] hover:bg-[#ff913d] active:scale-[0.99] text-[#082446] font-bold text-sm flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082446] focus-visible:ring-offset-2 min-h-[44px]"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Iniciar estudo</span>
                </button>
              )}

              {isActive && (
                <>
                  <button
                    type="button"
                    onClick={handlePause}
                    className="flex-1 sm:flex-none justify-center px-4 py-2.5 rounded-xl border border-[#082446]/15 bg-white hover:bg-[#F4F1E8] text-[#082446] font-semibold text-sm flex items-center gap-2 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                  >
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>Pausar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCompleteModal}
                    data-testid="session-primary-action"
                    className="flex-1 justify-center px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#ff913d] text-[#082446] font-bold text-sm flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082446] focus-visible:ring-offset-2 min-h-[44px]"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                    <span>Concluir estudo</span>
                  </button>
                </>
              )}

              {isPaused && (
                <>
                  <button
                    type="button"
                    onClick={handleStartOrResume}
                    data-testid="session-primary-action"
                    className="flex-1 justify-center px-4 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#ff913d] text-[#082446] font-bold text-sm flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082446] min-h-[44px]"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Continuar estudo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCompleteModal}
                    className="px-4 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-semibold text-sm flex items-center gap-1.5 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                    <span>Concluir</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetTimer}
                    className="w-full justify-center px-3 py-2 rounded-xl border border-[#082446]/12 bg-white hover:bg-[#F4F1E8] text-[#082446]/70 hover:text-[#082446] font-semibold text-xs flex items-center gap-1.5 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[38px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Zerar cronômetro</span>
                  </button>
                </>
              )}

              {isCompleted && (
                <Link
                  href={session.next_session ? `/sessao/${session.next_session.id}` : "/cronograma"}
                  className="w-full justify-center px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-sm flex items-center gap-2 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                >
                  {session.next_session ? (
                    <>
                      <span>Ir para próxima sessão</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Voltar ao cronograma</span>
                    </>
                  )}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================= NÍVEL 3 — TÓPICOS DESTA SESSÃO ================= */}
      <section
        aria-label="Tópicos desta sessão"
        className="rounded-2xl bg-white border border-[#082446]/10 px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            aria-hidden="true"
            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 border-2 ${
              session.topic_studied
                ? "bg-[#1CA45D] border-[#1CA45D] text-white"
                : isActive
                ? "bg-[#EA731A]/15 border-[#EA731A] text-[#082446]"
                : "bg-[#F4F1E8] border-[#082446]/20 text-[#082446]/70"
            }`}
          >
            {session.topic_studied ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : "1"}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#082446]/55">
                Tópico desta sessão
              </span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  session.topic_studied
                    ? "bg-emerald-50 text-emerald-700"
                    : isActive
                    ? "bg-[#EA731A]/12 text-[#b8540b]"
                    : "bg-[#F4F1E8] text-[#082446]/70"
                }`}
              >
                {session.topic_studied ? "Concluído" : isActive ? "Em estudo" : "Pendente"}
              </span>
            </div>
            <p className="text-sm font-bold text-[#082446] truncate m-0 mt-0.5">
              {cleanTopicTitle}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <span className="text-xs font-semibold text-[#082446]/65 tabular-nums">
            {topicsCompletedCount} de {topicsTotalCount} concluído
          </span>
          {!isPending && session.next_session && (
            <Link
              href={`/sessao/${session.next_session.id}`}
              className="px-3 py-1.5 rounded-lg border border-[#082446]/15 hover:bg-[#F4F1E8] text-xs font-semibold text-[#082446] inline-flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A]"
            >
              <span>Próxima sessão</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </section>

      {/* ================= NÍVEL 4 — AMBIENTE PRINCIPAL DE APRENDIZAGEM (~70% / ~30%) ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* COLUNA PRINCIPAL (~70%): GUIA DE ESTUDO + MINHAS ANOTAÇÕES */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* GUIA DE ESTUDO */}
          <section
            aria-label="Guia de estudo"
            className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-6 space-y-5"
          >
            {/* Cabeçalho da barra do Guia */}
            <div className="flex items-center justify-between gap-3 flex-wrap border-b border-[#082446]/10 pb-3.5 print:hidden">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#F4F1E8] text-[#EA731A] flex items-center justify-center">
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                </div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#082446]">
                  Guia de estudo
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {guideData && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1.5 rounded-xl border border-[#082446]/15 bg-white hover:bg-[#F4F1E8] text-xs font-semibold text-[#082446] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[36px]"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Imprimir</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenTutor()}
                  className="px-3.5 py-1.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[36px]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#EA731A]" aria-hidden="true" />
                  <span>Perguntar ao Tutor</span>
                </button>
              </div>
            </div>

            {/* Estado 1: Carregando Guia */}
            {guideLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="py-6 sm:py-8 max-w-md mx-auto space-y-5"
              >
                <div className="text-center space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#F4F1E8] text-[#EA731A] flex items-center justify-center mx-auto">
                    <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none motion-reduce:animate-none" aria-hidden="true" />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#082446] m-0">
                    Preparando seu guia de estudo
                  </h2>
                  <p className="text-xs text-[#082446]/65 m-0">
                    Organizando o material personalizado para {cleanTopicTitle}
                  </p>
                </div>

                <div className="space-y-2.5 bg-[#F4F1E8]/60 rounded-2xl p-4 sm:p-5 border border-[#082446]/10">
                  {GUIDE_LOADING_STEPS.map((step, idx) => {
                    const done = idx < guideStepIdx;
                    const active = idx === guideStepIdx;
                    return (
                      <div key={step} className="flex items-center gap-3 text-xs sm:text-sm">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#1CA45D] shrink-0" aria-hidden="true" />
                        ) : active ? (
                          <Loader2 className="w-4 h-4 text-[#EA731A] animate-spin motion-reduce:animate-none motion-reduce:animate-none shrink-0" aria-hidden="true" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border-2 border-[#082446]/15 shrink-0" aria-hidden="true" />
                        )}
                        <span
                          className={
                            done
                              ? "text-[#1CA45D] font-semibold"
                              : active
                              ? "text-[#082446] font-bold"
                              : "text-[#082446]/50"
                          }
                        >
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : guideError && !guideData ? (
              /* Estado de Erro recuperável */
              <div
                role="alert"
                className="py-6 sm:py-8 px-4 rounded-2xl bg-red-50/60 border border-red-200/80 text-center space-y-3.5 max-w-lg mx-auto"
              >
                <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-[#082446] m-0">
                    Não foi possível carregar o guia
                  </h2>
                  <p className="text-xs sm:text-sm text-[#082446]/75 m-0">{guideError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => generateGuide(false)}
                  disabled={guideLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-sm inline-flex items-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[42px]"
                >
                  <RotateCw className="w-4 h-4" aria-hidden="true" />
                  <span>Tentar novamente</span>
                </button>
              </div>
            ) : !guideData ? (
              /* Estado 2: Estado vazio elegante e compacto antes da geração */
              <div className="py-6 sm:py-8 px-4 rounded-2xl bg-[#F4F1E8]/55 border border-[#082446]/8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#082446]/10 text-[#EA731A] shadow-sm flex items-center justify-center mx-auto">
                  <BookOpen className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="text-lg font-extrabold text-[#082446] m-0">
                    Seu guia de estudo
                  </h2>
                  <p className="text-xs sm:text-sm text-[#082446]/70 m-0 leading-relaxed">
                    Gere um material de estudo personalizado para o tópico desta sessão.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#082446]/12 text-xs font-bold text-[#082446] max-w-full">
                  <span className="truncate">{cleanTopicTitle}</span>
                </div>
                <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => generateGuide(false)}
                    disabled={guideLoading}
                    data-testid="generate-guide-btn"
                    className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-sm inline-flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] focus-visible:ring-offset-2 min-h-[44px]"
                  >
                    <Sparkles className="w-4 h-4 text-[#EA731A]" aria-hidden="true" />
                    <span>Gerar guia de estudo</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Estado 3: Guia de Estudo Completo Estruturado */
              <article className="space-y-7 text-[#082446]/90">
                <header className="space-y-1 pb-2 border-b border-[#082446]/8">
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#082446] m-0 leading-snug">
                    {cleanTopicTitle}
                  </h2>
                  <p className="text-xs text-[#082446]/65 font-medium m-0">
                    {session.discipline_name}
                    {hasRealBoard ? ` · Personalizado para ${session.board_name}` : ""}
                  </p>
                </header>

                {/* 1. Visão geral do tópico */}
                <section className="space-y-3 max-w-[72ch]">
                  <h3 className="text-base sm:text-lg font-bold text-[#082446] m-0">
                    Visão geral do tópico
                  </h3>
                  {guideData.overview_paragraphs.map((p, i) => (
                    <p key={i} className="text-sm sm:text-[15px] leading-7 text-[#082446]/85 m-0">
                      {p}
                    </p>
                  ))}
                </section>

                {/* 2. Pontos essenciais do tópico */}
                {guideData.essential_points.length > 0 && (
                  <section className="space-y-3.5">
                    <h3 className="text-base sm:text-lg font-bold text-[#082446] m-0">
                      Pontos essenciais do tópico
                    </h3>
                    <div className="space-y-3.5">
                      {guideData.essential_points.map((pt, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-[#082446]/10 bg-[#F4F1E8]/45 p-4 sm:p-5 space-y-2.5"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm sm:text-base font-bold text-[#082446] m-0">
                              {idx + 1}. {pt.title}
                            </h4>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                pt.priority === "essencial"
                                  ? "bg-[#EA731A]/15 text-[#9a4306]"
                                  : "bg-[#082446]/8 text-[#082446]"
                              }`}
                            >
                              {pt.priority}
                            </span>
                          </div>
                          <ul className="space-y-1.5 text-sm leading-relaxed list-disc pl-5 m-0 max-w-[72ch]">
                            {pt.concept && (
                              <li>
                                <strong className="text-[#082446]">Conceito:</strong> {pt.concept}
                              </li>
                            )}
                            {pt.rule && (
                              <li>
                                <strong className="text-[#082446]">Regra:</strong> {pt.rule}
                              </li>
                            )}
                            {pt.foundation && (
                              <li>
                                <strong className="text-[#082446]">Fundamento:</strong>{" "}
                                {pt.foundation}
                              </li>
                            )}
                            {pt.example && (
                              <li>
                                <strong className="text-[#082446]">Exemplo:</strong> {pt.example}
                              </li>
                            )}
                            {pt.how_tested && (
                              <li>
                                <strong className="text-[#EA731A]">Como costuma cair:</strong>{" "}
                                {pt.how_tested}
                              </li>
                            )}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 3. Quadro comparativo */}
                {guideData.comparison_table &&
                  guideData.comparison_table.headers.length > 0 &&
                  guideData.comparison_table.rows.length > 0 && (
                    <section className="space-y-3">
                      <h3 className="text-base font-bold text-[#082446] m-0">
                        {guideData.comparison_table.title || "Quadro comparativo"}
                      </h3>
                      <div className="overflow-x-auto rounded-xl border border-[#082446]/12">
                        <table className="w-full text-xs sm:text-sm text-left border-collapse">
                          <thead className="bg-[#082446] text-[#F4F1E8]">
                            <tr>
                              {guideData.comparison_table.headers.map((h, i) => (
                                <th key={i} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#082446]/10 bg-white">
                            {guideData.comparison_table.rows.map((row, ri) => (
                              <tr key={ri} className="hover:bg-[#F4F1E8]/40">
                                {row.map((cell, ci) => (
                                  <td key={ci} className="px-3.5 py-2.5 text-[#082446]/85">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                {/* 4. Pegadinhas */}
                {guideData.exam_traps.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-base font-bold text-[#082446] m-0">
                      Pontos de atenção em prova
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {guideData.exam_traps.map((trap, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-1"
                        >
                          <div className="text-sm font-bold text-amber-900">{trap.title}</div>
                          <p className="text-xs sm:text-sm text-amber-900/85 leading-relaxed m-0">
                            {trap.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 5. Síntese */}
                {guideData.key_takeaways.length > 0 && (
                  <section className="space-y-2.5 rounded-xl bg-[#F4F1E8]/65 border border-[#082446]/10 p-4 sm:p-5">
                    <h3 className="text-base font-bold text-[#082446] m-0">Síntese rápida</h3>
                    <ul className="space-y-1.5 text-sm leading-relaxed list-disc pl-5 m-0">
                      {guideData.key_takeaways.map((k, i) => (
                        <li key={i} className="text-[#082446]/85">
                          {k}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* 6. Não confunda */}
                {guideData.dont_confuse_callouts.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-base font-bold text-[#082446] m-0">Não confunda</h3>
                    <div className="space-y-2">
                      {guideData.dont_confuse_callouts.map((c, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-[#082446]/12 bg-white px-4 py-3 text-sm text-[#082446]/85"
                        >
                          {c}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 7. Ações práticas */}
                {guideData.practical_actions.length > 0 && (
                  <section className="space-y-2.5 border-t border-[#082446]/10 pt-4">
                    <button
                      type="button"
                      onClick={() => setActionsExpanded((e) => !e)}
                      className="flex items-center justify-between w-full text-left text-sm font-bold text-[#082446] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] rounded-lg py-1"
                    >
                      <span>Ações práticas recomendadas ({guideData.practical_actions.length})</span>
                      <ChevronRight
                        className={`w-4 h-4 transition-transform motion-reduce:transition-none ${
                          actionsExpanded ? "rotate-90" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {actionsExpanded && (
                      <ol className="space-y-2 pl-0 list-none m-0">
                        {guideData.practical_actions.map((act, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-sm bg-[#F4F1E8]/50 rounded-xl p-3"
                          >
                            <span className="w-5 h-5 rounded-full bg-[#082446] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span className="leading-relaxed text-[#082446]/85">{act}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                )}
              </article>
            )}
          </section>

          {/* ================= MINHAS ANOTAÇÕES ================= */}
          <section
            aria-label="Minhas anotações"
            className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-6 space-y-3 print:hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#082446] flex items-center gap-2 m-0">
                <FileText className="w-4 h-4 text-[#EA731A]" aria-hidden="true" />
                <span>Minhas anotações</span>
              </h2>
              {notesSavedLabel && (
                <span role="status" className="text-xs font-semibold text-[#082446]">{notesSavedLabel}</span>
              )}
            </div>

            {isPending ? (
              <div className="rounded-xl bg-[#F4F1E8]/60 border border-[#082446]/8 px-4 py-3 text-xs sm:text-sm text-[#082446]/70">
                {notes.trim() ? notes : "Inicie o estudo para registrar suas anotações nesta sessão."}
              </div>
            ) : (
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
                aria-label="Anotações da sessão de estudo"
                placeholder="Registre conceitos-chave, dúvidas ou resumos rápidos desta sessão..."
                className="w-full rounded-xl border border-[#082446]/15 bg-[#F4F1E8]/30 focus:bg-white p-3.5 text-sm text-[#082446] placeholder:text-[#082446]/45 focus:outline-none focus:ring-2 focus:ring-[#EA731A]/40 focus:border-[#EA731A] resize-y min-h-[112px] scroll-mb-24 transition-colors"
              />
            )}
          </section>
        </div>

        {/* COLUNA AUXILIAR INTERNA (~30% STICKY): PROGRESSO + PRÁTICA + FERRAMENTAS */}
        <aside
          id="ferramentas"
          aria-label="Progresso, prática e ferramentas de estudo"
          className="lg:col-span-4 space-y-4 lg:sticky lg:top-6 print:hidden min-w-0"
        >
          {/* SEU PROGRESSO */}
          <section
            aria-label="Seu progresso"
            className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-5 space-y-4"
          >
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#082446] m-0">
              Seu progresso
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#F4F1E8]/70 border border-[#082446]/6 p-3">
                <div className="text-[11px] font-semibold text-[#082446]/65">Tempo estudado</div>
                <div className="text-lg font-extrabold text-[#082446] tabular-nums mt-0.5">
                  {formatMMSS(elapsedSeconds)}
                </div>
                <div className="text-[11px] text-[#082446]/60">de {plannedMinutes} min</div>
              </div>

              <div className="rounded-xl bg-[#F4F1E8]/70 border border-[#082446]/6 p-3">
                <div className="text-[11px] font-semibold text-[#082446]/65">Sessões hoje</div>
                <div className="text-lg font-extrabold text-[#082446] tabular-nums mt-0.5">
                  {todayTotal > 0 ? `${todayCompleted}/${todayTotal}` : `${todayCompleted}`}
                </div>
                <div className="text-[11px] text-[#082446]/60">
                  {todayTotal > 0 ? `${sessionsProgressPct}% do dia` : "planejadas"}
                </div>
              </div>
            </div>

            {/* Barra de tempo */}
            {plannedSeconds > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#082446]/70">Meta de tempo</span>
                  <span className="font-bold text-[#082446] tabular-nums">{timeProgressPct}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Meta de tempo da sessão"
                  aria-valuenow={timeProgressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="w-full h-2 rounded-full bg-[#F4F1E8] overflow-hidden"
                >
                  <div
                    className={`h-2 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                      timeProgressPct >= 100 ? "bg-[#1CA45D]" : "bg-[#EA731A]"
                    }`}
                    style={{ width: `${timeProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Barra de tópicos */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#082446]/70">Tópicos concluídos</span>
                <span
                  className={`font-bold tabular-nums ${
                    session.topic_studied ? "text-[#1CA45D]" : "text-[#082446]"
                  }`}
                >
                  {topicsCompletedCount}/{topicsTotalCount}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Tópicos concluídos na sessão"
                aria-valuenow={topicsProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-2 rounded-full bg-[#F4F1E8] overflow-hidden"
              >
                <div
                  className={`h-2 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                    session.topic_studied ? "bg-[#1CA45D]" : "bg-[#082446]/25"
                  }`}
                  style={{ width: `${topicsProgressPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* PRATIQUE O QUE APRENDEU */}
          <section
            aria-label="Pratique o que aprendeu"
            className="rounded-2xl border border-[#082446]/10 bg-white shadow-sm p-4 sm:p-5 space-y-3"
            data-testid="session-practice-card"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#082446] m-0">
                Pratique o que aprendeu
              </h2>
              {(session.available_questions_count ?? 0) > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4F1E8] text-[#082446]">
                  {session.available_questions_count} questão(ões)
                </span>
              )}
            </div>

            {(session.available_questions_count ?? 0) > 0 ? (
              <div className="space-y-3 text-xs sm:text-sm text-[#082446]/75">
                <p className="m-0 leading-relaxed">
                  Resolva questões relacionadas ao conteúdo desta sessão.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setResumeSimuladoId(null);
                    setSimuladoModalOpen(true);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-xs sm:text-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                >
                  Praticar questões disponíveis
                </button>
              </div>
            ) : session.can_generate_ai_practice ? (
              <div className="space-y-3 text-xs sm:text-sm text-[#082446]/75">
                <p className="m-0 leading-relaxed">
                  Resolva questões comentadas relacionadas ao conteúdo desta sessão.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setResumeSimuladoId(null);
                    setSimuladoModalOpen(true);
                  }}
                  data-testid="generate-ai-practice-btn"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-xs sm:text-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                >
                  Iniciar treino personalizado
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm text-[#082446]/75">
                <p className="m-0 leading-relaxed">
                  Fixe este tópico usando o recurso disponível agora:{" "}
                  <strong className="text-[#082446]">
                    {session.practice_alternative_label || "Guia de Estudo"}
                  </strong>
                  .
                </p>
                <button
                  type="button"
                  onClick={() => generateGuide(false)}
                  disabled={guideLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-xs sm:text-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                >
                  Estudar pelo guia
                </button>
              </div>
            )}
          </section>

          {/* FERRAMENTAS DE ESTUDO */}
          <section
            aria-label="Ferramentas de estudo"
            className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-5 space-y-2.5"
          >
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#082446] m-0 pb-1">
              Ferramentas de estudo
            </h2>

            {session.in_progress_simulado && (
              <button
                type="button"
                onClick={() => {
                  setResumeSimuladoId(session.in_progress_simulado!.id);
                  setSimuladoModalOpen(true);
                }}
                className="w-full p-3 rounded-xl border border-[#EA731A]/40 bg-[#F4F1E8] hover:bg-[#F4F1E8]/80 text-left flex items-center justify-between gap-3 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[54px]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#082446] flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#EA731A] shrink-0" aria-hidden="true" />
                    <span>Continuar Simulado</span>
                  </div>
                  <p className="text-xs text-[#082446]/65 mt-0.5 m-0">
                    {session.in_progress_simulado.answered_count} de{" "}
                    {session.in_progress_simulado.total_questions} respondidas
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#082446] shrink-0" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setFlashcardsFocusCtx(null);
                setFlashcardsModalOpen(true);
              }}
              className="w-full p-3 rounded-xl border border-[#082446]/10 hover:border-[#082446]/25 hover:bg-[#F4F1E8]/60 text-left flex items-center gap-3 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[54px]"
            >
              <div className="w-9 h-9 rounded-xl bg-[#F4F1E8] text-[#082446] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#082446]">Criar Flashcards</div>
                <p className="text-xs text-[#082446]/65 mt-0.5 m-0">
                  Gere cards para revisão espaçada
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#082446]/40 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setResumeSimuladoId(null);
                setSimuladoModalOpen(true);
              }}
              className="w-full p-3 rounded-xl border border-[#082446]/10 hover:border-[#082446]/25 hover:bg-[#F4F1E8]/60 text-left flex items-center gap-3 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[54px]"
            >
              <div className="w-9 h-9 rounded-xl bg-[#F4F1E8] text-[#082446] flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#082446]">Iniciar Simulado</div>
                <p className="text-xs text-[#082446]/65 mt-0.5 m-0">
                  Teste seus conhecimentos com questões
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#082446]/40 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenTutor()}
              className="w-full p-3 rounded-xl border border-[#082446]/10 hover:border-[#082446]/25 hover:bg-[#F4F1E8]/60 text-left flex items-center gap-3 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[54px]"
            >
              <div className="w-9 h-9 rounded-xl bg-[#F4F1E8] text-[#EA731A] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#082446]">Perguntar ao Tutor</div>
                <p className="text-xs text-[#082446]/65 mt-0.5 m-0">
                  Tire dúvidas sobre este tópico
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#082446]/40 shrink-0" aria-hidden="true" />
            </button>
          </section>
        </aside>
      </div>

      {/* ================= NÍVEL 5 — CONTINUIDADE DA APRENDIZAGEM ================= */}
      {session.next_session && (
        <section
          aria-label="Continuidade da aprendizagem"
          className="rounded-2xl bg-white border border-[#082446]/10 px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#082446]/55">
              Próxima sessão programada
            </div>
            <div className="text-sm font-bold text-[#082446] truncate mt-0.5">
              {session.next_session.discipline_name} ·{" "}
              {formatCleanTopicTitle(
                session.next_session.discipline_name,
                session.next_session.topic_title
              )}
            </div>
            <div className="text-xs text-[#082446]/65 mt-0.5">
              {formatPlannedDuration(session.next_session.allocated_minutes)}
            </div>
          </div>
          <Link
            href={`/sessao/${session.next_session.id}`}
            className="w-full sm:w-auto justify-center px-4 py-2 rounded-xl border border-[#082446]/15 hover:bg-[#F4F1E8] text-xs font-bold text-[#082446] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[40px] shrink-0"
          >
            <span>Abrir próxima sessão</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* ================= OVERLAYS (DRAWER + MODAIS) ================= */}
      <SessionTutorDrawer
        isOpen={tutorOpen}
        onClose={() => setTutorOpen(false)}
        topicTitle={session.topic_title}
        disciplineName={session.discipline_name}
        examId={session.exam_id}
        disciplineId={session.discipline_id}
        initialPrompt={tutorInitialPrompt}
        quotedSnippet={quotedSnippet}
        onClearQuote={() => setQuotedSnippet(null)}
        suggestedPrompts={guideData?.suggested_tutor_prompts || []}
      />

      <SessionCompleteModal
        isOpen={completeModalOpen}
        onClose={() => setCompleteModalOpen(false)}
        studySeconds={elapsedSeconds}
        allocatedMinutes={session.allocated_minutes}
        isSubmitting={completing}
        completionResult={completionResult}
        onConfirmComplete={handleConfirmComplete}
        onGoToNextSession={(nextId) => {
          setCompleteModalOpen(false);
          router.push(`/sessao/${nextId}`);
        }}
        onGoToPlan={() => {
          setCompleteModalOpen(false);
          router.push("/cronograma");
        }}
      />

      <SessionSimuladoModal
        isOpen={simuladoModalOpen}
        onClose={() => {
          setSimuladoModalOpen(false);
          setResumeSimuladoId(null);
          loadSession();
        }}
        sessionId={session.id}
        disciplineName={session.discipline_name}
        topicTitle={session.topic_title}
        resumeSimuladoId={resumeSimuladoId}
        onSimuladoUpdated={loadSession}
        onAskTutor={(prompt) => {
          setSimuladoModalOpen(false);
          handleOpenTutor(prompt);
        }}
        onGenerateFlashcardsFromErrors={(errCtx) => {
          setSimuladoModalOpen(false);
          setFlashcardsFocusCtx(errCtx);
          setFlashcardsModalOpen(true);
        }}
      />

      <SessionFlashcardsModal
        isOpen={flashcardsModalOpen}
        onClose={() => {
          setFlashcardsModalOpen(false);
          setFlashcardsFocusCtx(null);
        }}
        sessionId={session.id}
        disciplineName={session.discipline_name}
        topicTitle={session.topic_title}
        initialFocusContext={flashcardsFocusCtx}
      />
    </div>
  );
}
