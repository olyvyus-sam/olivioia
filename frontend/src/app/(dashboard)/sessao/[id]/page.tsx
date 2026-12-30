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
  ListChecks,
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
import styles from "@/components/sessao/session-workspace.module.css";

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

  // Ticker do cronômetro quando em andamento
  useEffect(() => {
    if (!session || session.status !== "in_progress") return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [session?.status]);

  // Heartbeat a cada 30s para persistir tempo estudado contra refresh
  useEffect(() => {
    if (!session || session.status !== "in_progress") return;
    if (elapsedSeconds > 0 && elapsedSeconds % 30 === 0) {
      fetchApi(`/study-sessions/${session.id}/progress`, {
        method: "PATCH",
        body: JSON.stringify({ study_seconds: elapsedSeconds }),
      }).catch(() => {});
    }
  }, [elapsedSeconds, session?.id, session?.status]);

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
    } catch (err) {
      console.error("Erro ao gerar guia:", err);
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
        <Loader2 className="w-8 h-8 animate-spin text-[#142B45] mx-auto" />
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
          <span className="w-2 h-2 rounded-full bg-[#A9853F] animate-pulse" />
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

  const canPracticeNow = (session.available_questions_count ?? 0) > 0 || Boolean(session.can_generate_ai_practice);
  const handleOpenPractice = () => {
    if (canPracticeNow) {
      setResumeSimuladoId(null);
      setSimuladoModalOpen(true);
    } else {
      generateGuide(false);
    }
  };

  return (
    <div
      className={`${styles.workspace} w-full max-w-[1280px] mx-auto px-3 sm:px-5 lg:px-6 pt-3 sm:pt-4 pb-12 space-y-4`}
      data-testid="study-session-workspace"
    >
      {/* ================= FAIXA 1 — CABEÇALHO DA SESSÃO + PROGRESSO INTEGRADO ================= */}
      <section
        aria-label="Cabeçalho e progresso da sessão de estudo"
        className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-6 space-y-5"
      >
        {/* Bloco superior: Navegação + Título + Temporizador + Ação Principal */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap print:hidden">
              <Link
                href="/cronograma"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#082446]/65 hover:text-[#082446] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] rounded-md py-0.5"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Voltar ao cronograma</span>
              </Link>
              {statusBadge}
              {!isCompleted && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-label="Mais opções da sessão"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    className="p-1.5 rounded-lg text-[#082446]/60 hover:text-[#082446] hover:bg-[#F4F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-w-[32px] min-h-[32px] inline-flex items-center justify-center"
                  >
                    <MoreVertical className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {menuOpen && (
                    <div
                      role="menu"
                      className="absolute left-0 sm:right-0 sm:left-auto mt-1 w-44 rounded-xl bg-white border border-[#082446]/12 shadow-lg py-1 z-30"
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

            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-[#082446] leading-tight tracking-tight break-words m-0">
              {cleanTopicTitle}
            </h1>

            <p className="olivio-no-justify text-xs sm:text-sm font-medium text-[#082446]/65 m-0">
              {session.discipline_name} · {sessionTypeLabel}
              {hasRealBoard ? ` · Banca ${session.board_name}` : ""}
            </p>
          </div>

          {/* Temporizador e Ação Principal */}
          <div className="flex flex-col sm:items-end gap-2.5 shrink-0 print:hidden">
            <div className="flex items-baseline sm:justify-end gap-2">
              <span
                className={`text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight leading-none ${
                  isCompleted ? "text-[#1CA45D]" : "text-[#082446]"
                }`}
                data-testid="session-timer-display"
              >
                {isPending
                  ? formatPlannedDuration(plannedMinutes)
                  : formatHumanDuration(elapsedSeconds)}
              </span>
              {!isPending && (
                <span className="text-xs font-semibold text-[#082446]/55">
                  {isCompleted ? "estudados" : `/ ${plannedMinutes} min`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {isPending && (
                <button
                  type="button"
                  onClick={handleStartOrResume}
                  data-testid="session-primary-action"
                  className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] active:scale-[0.99] text-white font-bold text-sm inline-flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082446] focus-visible:ring-offset-2 min-h-[44px]"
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
                    className="flex-1 sm:flex-none justify-center px-4 py-2.5 rounded-xl border border-[#082446]/15 bg-white hover:bg-[#F4F1E8] text-[#082446] font-semibold text-sm inline-flex items-center gap-2 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                  >
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>Pausar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCompleteModal}
                    data-testid="session-primary-action"
                    className="flex-1 sm:flex-none justify-center px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm inline-flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082446] focus-visible:ring-offset-2 min-h-[44px]"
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
                    className="flex-1 sm:flex-none justify-center px-4 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm inline-flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#082446] min-h-[44px]"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Continuar estudo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCompleteModal}
                    className="px-4 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-semibold text-sm inline-flex items-center gap-1.5 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                    <span>Concluir</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetTimer}
                    className="px-3 py-2 rounded-xl border border-[#082446]/12 bg-white hover:bg-[#F4F1E8] text-[#082446]/70 hover:text-[#082446] font-semibold text-xs inline-flex items-center gap-1.5 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
                    title="Zerar cronômetro"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Zerar</span>
                  </button>
                </>
              )}

              {isCompleted && (
                <Link
                  href={session.next_session ? `/sessao/${session.next_session.id}` : "/cronograma"}
                  className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-sm inline-flex items-center gap-2 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px]"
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

        {/* Timeline de revisões (exclusivo de REVISÃO) */}
        {isRevision && (
          <div className="space-y-2.5 pt-1 border-t border-[#082446]/8">
            <p className="olivio-no-justify text-xs sm:text-sm text-[#082446]/75 leading-relaxed m-0">
              Revisão <strong>{session.revision_index || 1} de 5</strong>
              {session.source_studied_date
                ? ` do conteúdo estudado em ${formatShortDate(session.source_studied_date)}`
                : ""}
              .{" "}
              {isPending
                ? "Inicie o estudo e revise os pontos principais usando flashcards e questões."
                : "Revise os pontos principais usando flashcards e questões abaixo."}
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

        {/* Indicadores horizontais de progresso (sem cartões aninhados) */}
        <div
          aria-label="Indicadores de progresso da sessão"
          className="border-t border-[#082446]/8 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 print:hidden"
        >
          {/* 1. Tempo estudado */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#082446]/65">Tempo estudado</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-extrabold text-[#082446] tabular-nums">
                {formatMMSS(elapsedSeconds)}
              </span>
              <span className="text-xs font-medium text-[#082446]/55">
                / {formatPlannedDuration(plannedMinutes)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Progresso do tempo estudado"
              aria-valuenow={timeProgressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1 rounded-full bg-[#082446]/10 overflow-hidden"
            >
              <div
                className={`h-1 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                  timeProgressPct >= 100 ? "bg-[#1CA45D]" : "bg-[#EA731A]"
                }`}
                style={{ width: `${timeProgressPct}%` }}
              />
            </div>
          </div>

          {/* 2. Sessões hoje */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#082446]/65">Sessões hoje</div>
            <div className="text-base sm:text-lg font-extrabold text-[#082446] tabular-nums">
              {todayTotal > 0 ? `${todayCompleted}/${todayTotal}` : `${todayCompleted}`}
            </div>
            <div
              role="progressbar"
              aria-label="Sessões concluídas hoje"
              aria-valuenow={sessionsProgressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1 rounded-full bg-[#082446]/10 overflow-hidden"
            >
              <div
                className="h-1 rounded-full bg-[#082446] transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${sessionsProgressPct}%` }}
              />
            </div>
          </div>

          {/* 3. Tópicos concluídos */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#082446]/65">Tópicos concluídos</div>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-base sm:text-lg font-extrabold tabular-nums ${
                  session.topic_studied ? "text-[#1CA45D]" : "text-[#082446]"
                }`}
              >
                {topicsCompletedCount}/{topicsTotalCount}
              </span>
              {session.topic_studied && (
                <span className="text-xs font-semibold text-[#1CA45D]">Concluído</span>
              )}
            </div>
            <div
              role="progressbar"
              aria-label="Tópicos concluídos na sessão"
              aria-valuenow={topicsProgressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1 rounded-full bg-[#082446]/10 overflow-hidden"
            >
              <div
                className={`h-1 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                  session.topic_studied ? "bg-[#1CA45D]" : "bg-[#082446]/25"
                }`}
                style={{ width: `${topicsProgressPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ================= FAIXA 2 — GUIA DE ESTUDO (LARGURA INTEGRAL) ================= */}
      <section
        aria-label="Guia de estudo"
        className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-6"
      >
        {/* Estado 1: Carregando Guia */}
        {guideLoading ? (
          <div role="status" aria-live="polite" className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#F4F1E8] text-[#EA731A] flex items-center justify-center shrink-0">
                <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-[#082446] m-0">
                  Preparando seu guia de estudo
                </h2>
                <p className="olivio-no-justify text-xs sm:text-sm text-[#082446]/65 m-0">
                  Organizando o material personalizado para este tópico.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 border-t border-[#082446]/8 pt-4">
              {GUIDE_LOADING_STEPS.map((step, idx) => {
                const done = idx < guideStepIdx;
                const active = idx === guideStepIdx;
                return (
                  <div key={step} className="flex items-center gap-2 text-xs sm:text-sm">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#1CA45D] shrink-0" aria-hidden="true" />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 text-[#EA731A] animate-spin motion-reduce:animate-none shrink-0" aria-hidden="true" />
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
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#082446] m-0">
                  Não foi possível carregar o guia
                </h2>
                <p className="olivio-no-justify text-xs sm:text-sm text-[#082446]/70 m-0 mt-0.5">
                  {guideError}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => generateGuide(false)}
              disabled={guideLoading}
              className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-sm inline-flex items-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[44px] shrink-0"
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          </div>
        ) : !guideData ? (
          /* Estado 2: Faixa horizontal compacta antes da geração */
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#F4F1E8] text-[#EA731A] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-[#082446] m-0">
                  Seu guia de estudo
                </h2>
                <p className="olivio-no-justify text-xs sm:text-sm text-[#082446]/65 m-0 mt-0.5">
                  Material personalizado para aprofundar este tópico.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => generateGuide(false)}
              disabled={guideLoading}
              data-testid="generate-guide-btn"
              className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white font-bold text-sm inline-flex items-center gap-2 shadow-sm transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] focus-visible:ring-offset-2 min-h-[44px] shrink-0"
            >
              <Sparkles className="w-4 h-4 text-[#EA731A]" aria-hidden="true" />
              <span>Gerar guia</span>
            </button>
          </div>
        ) : (
          /* Estado 3: Guia de Estudo Completo Estruturado com largura editorial confortável */
          <article className="space-y-6 text-[#082446]/90">
            <header className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#082446]/10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#F4F1E8] text-[#EA731A] flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#082446] m-0 leading-snug">
                    {cleanTopicTitle}
                  </h2>
                  <p className="olivio-no-justify text-xs text-[#082446]/65 font-medium m-0">
                    {session.discipline_name}
                    {hasRealBoard ? ` · Personalizado para ${session.board_name}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl border border-[#082446]/15 bg-white hover:bg-[#F4F1E8] text-xs font-semibold text-[#082446] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[38px]"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTutor()}
                  className="px-3.5 py-2 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[38px]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#EA731A]" aria-hidden="true" />
                  <span>Perguntar ao Tutor</span>
                </button>
              </div>
            </header>

            {/* 1. Visão geral do tópico */}
            <section className="space-y-3 max-w-[74ch]">
              <h3 className="text-base sm:text-lg font-bold text-[#082446] m-0">
                Visão geral do tópico
              </h3>
              {guideData.overview_paragraphs.map((p, i) => (
                <p
                  key={i}
                  className="olivio-no-justify text-sm sm:text-[15px] leading-7 text-[#082446]/85 m-0"
                >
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
                      <ul className="space-y-1.5 text-sm leading-relaxed list-disc pl-5 m-0 max-w-[74ch]">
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
                      <p className="olivio-no-justify text-xs sm:text-sm text-amber-900/85 leading-relaxed m-0">
                        {trap.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 5. Síntese */}
            {guideData.key_takeaways.length > 0 && (
              <section className="space-y-2.5 rounded-xl bg-[#F4F1E8]/65 border border-[#082446]/10 p-4 sm:p-5 max-w-[74ch]">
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
              <section className="space-y-2 max-w-[74ch]">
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

      {/* ================= FAIXA 3 — FERRAMENTAS DE APRENDIZAGEM (4 COLUNAS HORIZONTAIS) ================= */}
      <section
        id="ferramentas"
        aria-label="Ferramentas de aprendizagem"
        className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:p-6 space-y-4 print:hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#082446] m-0">
            Ferramentas de aprendizagem
          </h2>

          {session.in_progress_simulado && (
            <button
              type="button"
              onClick={() => {
                setResumeSimuladoId(session.in_progress_simulado!.id);
                setSimuladoModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-xl border border-[#EA731A]/40 bg-[#F4F1E8] hover:bg-[#F4F1E8]/80 text-xs font-bold text-[#082446] inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A]"
            >
              <Clock className="w-3.5 h-3.5 text-[#EA731A]" aria-hidden="true" />
              <span>
                Continuar simulado ({session.in_progress_simulado.answered_count}/
                {session.in_progress_simulado.total_questions})
              </span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Treino */}
          <button
            type="button"
            onClick={handleOpenPractice}
            data-testid="generate-ai-practice-btn"
            className="group rounded-xl border border-[#082446]/12 bg-white hover:border-[#082446]/30 hover:bg-[#F4F1E8]/55 p-4 text-left flex flex-col gap-1.5 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[96px]"
          >
            <ListChecks className="w-5 h-5 text-[#EA731A] mb-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm font-bold text-[#082446]">Treino</div>
            <p className="olivio-no-justify text-xs text-[#082446]/65 leading-snug m-0">
              {(session.available_questions_count ?? 0) > 0
                ? `${session.available_questions_count} questão(ões) disponíveis`
                : canPracticeNow
                ? "Pratique o tópico"
                : "Estude pelo guia"}
            </p>
          </button>

          {/* 2. Flashcards */}
          <button
            type="button"
            onClick={() => {
              setFlashcardsFocusCtx(null);
              setFlashcardsModalOpen(true);
            }}
            data-testid="tool-flashcards-btn"
            className="group rounded-xl border border-[#082446]/12 bg-white hover:border-[#082446]/30 hover:bg-[#F4F1E8]/55 p-4 text-left flex flex-col gap-1.5 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[96px]"
          >
            <Layers className="w-5 h-5 text-[#EA731A] mb-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm font-bold text-[#082446]">Flashcards</div>
            <p className="olivio-no-justify text-xs text-[#082446]/65 leading-snug m-0">
              Memorize conceitos
            </p>
          </button>

          {/* 3. Simulado */}
          <button
            type="button"
            onClick={() => {
              setResumeSimuladoId(null);
              setSimuladoModalOpen(true);
            }}
            data-testid="tool-simulado-btn"
            className="group rounded-xl border border-[#082446]/12 bg-white hover:border-[#082446]/30 hover:bg-[#F4F1E8]/55 p-4 text-left flex flex-col gap-1.5 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[96px]"
          >
            <Award className="w-5 h-5 text-[#EA731A] mb-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm font-bold text-[#082446]">Simulado</div>
            <p className="olivio-no-justify text-xs text-[#082446]/65 leading-snug m-0">
              Teste seus conhecimentos
            </p>
          </button>

          {/* 4. Tutor Virtual */}
          <button
            type="button"
            onClick={() => handleOpenTutor()}
            data-testid="tool-tutor-btn"
            className="group rounded-xl border border-[#082446]/12 bg-white hover:border-[#082446]/30 hover:bg-[#F4F1E8]/55 p-4 text-left flex flex-col gap-1.5 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] min-h-[96px]"
          >
            <Sparkles className="w-5 h-5 text-[#EA731A] mb-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm font-bold text-[#082446]">Tutor Virtual</div>
            <p className="olivio-no-justify text-xs text-[#082446]/65 leading-snug m-0">
              Esclareça suas dúvidas
            </p>
          </button>
        </div>
      </section>

      {/* ================= FAIXA 4 — MINHAS ANOTAÇÕES (LARGURA INTEGRAL) ================= */}
      <section
        aria-label="Minhas anotações"
        className="rounded-2xl bg-white border border-[#082446]/10 shadow-sm p-4 sm:px-6 sm:py-5 print:hidden"
      >
        {isPending ? (
          <div className="flex items-center gap-3.5 min-w-0">
            <FileText className="w-5 h-5 text-[#EA731A] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#082446] m-0">
                Minhas anotações
              </h2>
              <p className="olivio-no-justify text-xs sm:text-sm text-[#082446]/65 m-0 mt-0.5">
                {notes.trim() ? notes : "Inicie o estudo para registrar suas anotações."}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#082446] flex items-center gap-2 m-0">
                <FileText className="w-4 h-4 text-[#EA731A]" aria-hidden="true" />
                <span>Minhas anotações</span>
              </h2>
              {notesSavedLabel && (
                <span className="text-xs font-semibold text-[#1CA45D]">{notesSavedLabel}</span>
              )}
            </div>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              aria-label="Anotações da sessão de estudo"
              placeholder="Registre conceitos-chave, dúvidas ou resumos rápidos desta sessão..."
              className="w-full rounded-xl border border-[#082446]/15 bg-[#F4F1E8]/30 focus:bg-white p-3.5 text-sm text-[#082446] placeholder:text-[#082446]/45 focus:outline-none focus:ring-2 focus:ring-[#EA731A]/40 focus:border-[#EA731A] resize-y min-h-[112px] scroll-mb-24 transition-colors"
            />
          </div>
        )}
      </section>

      {/* ================= FAIXA 5 — PRÓXIMA SESSÃO PROGRAMADA (QUANDO EXISTIR) ================= */}
      {session.next_session && (
        <Link
          href={`/sessao/${session.next_session.id}`}
          aria-label="Abrir próxima sessão programada"
          className="rounded-2xl bg-white border border-[#082446]/10 hover:border-[#082446]/25 hover:bg-[#F4F1E8]/40 shadow-sm px-4 sm:px-6 py-4 flex items-center justify-between gap-4 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA731A] print:hidden no-underline"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#082446]/60">
              Próxima sessão programada
            </div>
            <div className="text-sm sm:text-base font-extrabold text-[#082446] truncate mt-0.5">
              {session.next_session.discipline_name} ·{" "}
              {formatCleanTopicTitle(
                session.next_session.discipline_name,
                session.next_session.topic_title
              )}
              <span className="font-semibold text-[#082446]/60">
                {" "}
                · {formatPlannedDuration(session.next_session.allocated_minutes)}
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#082446]/60 shrink-0" aria-hidden="true" />
        </Link>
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
