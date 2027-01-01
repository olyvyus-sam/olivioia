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
  const [guideError, setGuideError] = useState<{ id: string; message: string } | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);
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
    setGuideError(null);
    setGuideLoading(true);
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
      const pending = err instanceof Error && "code" in err && err.code === "SYLLABUS_PENDING_VALIDATION";
      setGuideError({
        id: session.id,
        message: pending
          ? "O guia estará disponível quando o conteúdo do edital for validado para o seu cargo."
          : "Não foi possível gerar o guia agora. Tente novamente em alguns instantes.",
      });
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

  return (
    <div className="max-w-6xl mx-auto pb-16 space-y-5">
      {/* ================= TOP BAR ================= */}
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link
          href="/cronograma"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#142B45] hover:text-[#174D3A] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Cronograma
        </Link>

        <div className="flex items-center gap-2 relative">
          <span
            className={`text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${
              isRevision
                ? "bg-purple-100 text-purple-800 border border-purple-200"
                : "bg-[#142B45]/10 text-[#142B45]"
            }`}
          >
            {isRevision
              ? `REVISÃO ${session.revision_index || 1}/5`
              : session.item_type === "questions"
              ? "QUESTÕES"
              : "TEORIA"}
          </span>

          {statusBadge}

          {!isCompleted && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Mais opções da sessão"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#142B45] hover:bg-white border border-transparent hover:border-[#E5E7EB]"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white border border-[#E5E7EB] shadow-lg py-1 z-30">
                  <button
                    type="button"
                    onClick={handleSkipSession}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#292D32] hover:bg-[#F4F1E8]"
                  >
                    Pular sessão
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ================= HERO DA SESSÃO ================= */}
      <section className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm p-6 relative overflow-hidden">
        {/* Marca d'água decorativa */}
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none absolute -right-4 -bottom-4 opacity-10 ${
            isCompleted ? "text-[#1CA45D]" : isRevision ? "text-purple-600" : "text-[#142B45]"
          }`}
        >
          {isRevision ? (
            <RotateCw className="w-36 h-36" />
          ) : (
            <BookOpen className="w-36 h-36" />
          )}
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                  isRevision
                    ? "bg-purple-100 text-purple-800"
                    : "bg-blue-50 text-[#142B45] border border-blue-200/70"
                }`}
              >
                {isRevision ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5" /> REVISÃO
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5" /> TEORIA
                  </>
                )}
              </span>
              <span className="text-xs font-medium text-[#6B7280]">
                {session.exam_title} · Banca: <strong className="text-[#142B45]">{session.board_name}</strong>
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45] leading-tight">
                {session.discipline_name}
              </h1>
              <p className="text-base text-[#292D32] font-medium mt-1">{session.topic_title}</p>
            </div>

            {/* Instrução contextual + Mini-Timeline (exclusivo de REVISÃO) */}
            {isRevision && (
              <div className="space-y-3 pt-1">
                <p className="text-xs sm:text-sm text-[#292D32] leading-relaxed">
                  Revisão <strong>{session.revision_index || 1} de 5</strong>
                  {session.source_studied_date
                    ? ` do que você estudou em ${formatShortDate(session.source_studied_date)}`
                    : ""}
                  .{" "}
                  {isPending ? (
                    <>
                      <strong>Inicie a sessão e refaça</strong> o conteúdo com os flashcards e as
                      questões do tópico, em{" "}
                    </>
                  ) : (
                    <>
                      <strong>Refaça</strong> o conteúdo com os flashcards e as questões do tópico,
                      em{" "}
                    </>
                  )}
                  <a
                    href="#ferramentas"
                    className="font-bold text-purple-700 underline hover:text-purple-900"
                  >
                    Ferramentas
                  </a>
                  .
                </p>

                {session.revision_timeline.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {session.revision_timeline.map((rev) => (
                      <Link
                        key={rev.session_id}
                        href={`/sessao/${rev.session_id}`}
                        className={`rounded-xl px-3 py-2 border text-left transition ${
                          rev.is_current
                            ? "bg-purple-50 border-purple-400 ring-1 ring-purple-300"
                            : rev.status === "completed"
                            ? "bg-emerald-50/70 border-emerald-200"
                            : "bg-[#F8F9F7] border-[#E5E7EB] hover:border-purple-300"
                        }`}
                      >
                        <div className="text-xs font-bold text-[#142B45]">
                          {rev.interval_days === 1 ? "1 dia" : `${rev.interval_days} dias`}
                        </div>
                        <div className="text-[11px] text-[#6B7280] tabular-nums">
                          {formatShortDate(rev.target_date)}
                        </div>
                        <div
                          className={`text-[10px] font-semibold mt-0.5 ${
                            rev.status === "completed"
                              ? "text-[#1CA45D]"
                              : rev.is_current
                              ? "text-purple-700"
                              : "text-[#6B7280]"
                          }`}
                        >
                          {rev.status === "completed" ? "feita ✓" : "programada"}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Prática honesta: Questões disponíveis vs Gerar treino com IA */}
            <div
              className="rounded-2xl border border-[#082446]/12 bg-[#F4F1E8]/60 p-4 space-y-2.5 max-w-2xl"
              data-testid="session-practice-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#082446]">
                  Prática desta sessão
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-[#082446]/15 text-[#082446]">
                  {(session.available_questions_count ?? 0) > 0
                    ? `${session.available_questions_count} questão(ões) no acervo`
                    : "0 questões no acervo para esta disciplina"}
                </span>
              </div>

              {(session.available_questions_count ?? 0) > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#082446]/80">
                  <span>Questões verificadas disponíveis para praticar este tópico agora.</span>
                  <button
                    type="button"
                    onClick={() => setSimuladoModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#082446] text-white font-bold text-xs"
                  >
                    Resolver questões disponíveis
                  </button>
                </div>
              ) : session.can_generate_ai_practice ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#082446]/80">
                  <span>
                    Sem questões cadastradas no acervo, mas há fonte substantiva validada para gerar
                    treino com gabarito e justificativa.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSimuladoModalOpen(true)}
                    data-testid="gerar-treino-ia-btn"
                    className="px-3.5 py-1.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-[#082446] font-bold text-xs"
                  >
                    Gerar treino com IA
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#082446]/80">
                  <span>
                    Ainda não há acervo ou fonte substantiva suficiente para treino com IA. Use uma
                    alternativa disponível agora:{" "}
                    <strong>{session.practice_alternative_label || "Guia de Estudo Estruturado"}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => generateGuide(false)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#082446] text-white font-bold text-xs"
                  >
                    Estudar pelo Guia
                  </button>
                </div>
              )}
            </div>

            {/* Display do Cronômetro */}
            <div className="pt-2 space-y-2 max-w-sm">
              <div className="flex items-baseline gap-3">
                <span
                  className={`text-3xl font-extrabold tabular-nums tracking-tight ${
                    isCompleted ? "text-[#1CA45D]" : "text-[#142B45]"
                  }`}
                >
                  {isPending
                    ? `${session.allocated_minutes}m 0s`
                    : formatHumanDuration(elapsedSeconds)}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                  {isPending
                    ? "DURAÇÃO PLANEJADA"
                    : isCompleted
                    ? "TEMPO TOTAL DE ESTUDO"
                    : `TEMPO DE ESTUDO (META: ${session.allocated_minutes}MIN)`}
                </span>
              </div>

              {(isActive || isPaused) && (
                <div className="w-full h-1.5 rounded-full bg-[#EAEDE5] overflow-hidden">
                  <div
                    className="h-1.5 rounded-full bg-[#EA731A] transition-all duration-500"
                    style={{ width: `${timerProgressPct}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Controles da Sessão */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
            {isPending && (
              <button
                type="button"
                onClick={handleStartOrResume}
                className="px-6 py-3.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-[#082446] font-bold text-sm flex items-center gap-2 shadow-sm transition"
              >
                <Play className="w-4 h-4 fill-current" />
                Iniciar Sessão
              </button>
            )}

            {isActive && (
              <>
                <button
                  type="button"
                  onClick={handlePause}
                  className="px-4 py-2.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F1E8] text-[#142B45] font-semibold text-sm flex items-center gap-2 transition"
                >
                  <Pause className="w-4 h-4" />
                  Pausar
                </button>
                <button
                  type="button"
                  onClick={handleOpenCompleteModal}
                  className="px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-[#082446] font-bold text-sm flex items-center gap-2 shadow-sm transition"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  Concluir
                </button>
              </>
            )}

            {isPaused && (
              <>
                <button
                  type="button"
                  onClick={handleStartOrResume}
                  className="px-4 py-2.5 rounded-xl bg-[#142B45] hover:bg-[#0F2136] text-[#F4F1E8] font-semibold text-sm flex items-center gap-2 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Continuar
                </button>
                <button
                  type="button"
                  onClick={handleResetTimer}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F1E8] text-[#6B7280] hover:text-[#142B45] font-semibold text-xs flex items-center gap-1.5 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Zerar cronômetro
                </button>
                <button
                  type="button"
                  onClick={handleOpenCompleteModal}
                  className="px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-[#082446] font-bold text-sm flex items-center gap-2 shadow-sm transition"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  Concluir
                </button>
              </>
            )}

            {isCompleted && (
              <Link
                href="/cronograma"
                className="px-5 py-2.5 rounded-xl border border-[#142B45] text-[#142B45] hover:bg-[#142B45] hover:text-[#F4F1E8] font-semibold text-sm flex items-center gap-2 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar aos Planos
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ================= STEPPER DE TÓPICOS ================= */}
      <section className="rounded-2xl bg-white border border-[#E5E7EB] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 border-2 ${
              session.topic_studied
                ? "bg-[#EA731A] border-[#A9853F] text-[#142B45]"
                : isPending
                ? "bg-[#F8F9F7] border-[#D6B46A]/60 text-[#6B7280]"
                : "bg-[#F4F1E8] border-[#D6B46A] text-[#142B45]"
            }`}
          >
            {session.topic_studied ? <Check className="w-4 h-4 stroke-[3]" /> : "1"}
          </div>
          <span className="text-sm font-semibold text-[#142B45] truncate">
            {session.topic_title}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-bold text-[#6B7280] tabular-nums">
            {session.topic_studied ? (
              <span className="text-[#A9853F]">1/1 ✓</span>
            ) : isPending ? (
              "1/1"
            ) : (
              "1/1 · 0/1"
            )}
          </span>

          {!isPending && !isCompleted && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled
                className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-semibold text-[#6B7280] opacity-40 flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Anterior
              </button>

              {!session.topic_studied ? (
                <button
                  type="button"
                  onClick={handleToggleTopicStudied}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1CA45D] hover:bg-[#168a4d] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  Marcar como Estudado
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-semibold text-[#6B7280] opacity-50 flex items-center gap-1"
                >
                  Próximo
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ================= WORKSPACE 2 COLUNAS (72% / 28% STICKY) ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUNA ESQUERDA: GUIA DE ESTUDO IA + ANOTAÇÕES */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm p-6 space-y-6">
            {/* Barra de ações do Guia */}
            <div className="flex items-center justify-between gap-3 flex-wrap border-b border-[#E5E7EB] pb-4 print:hidden">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#A9853F]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                  Guia de Estudo com IA
                </span>
              </div>
              <div className="flex items-center gap-2">
                {guideData && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F1E8] text-xs font-semibold text-[#142B45] flex items-center gap-1.5 transition"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenTutor()}
                  className="px-3.5 py-1.5 rounded-xl bg-[#142B45] hover:bg-[#0F2136] text-[#F4F1E8] text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D6B46A]" />
                  Perguntar ao Tutor
                </button>
              </div>
            </div>

            {/* Estado 1: Carregando Guia (Pipeline transparente 6 etapas) */}
            {guideError?.id === session.id && (
              <p role="alert" className="text-sm text-[#142B45]">
                {guideError.message}
              </p>
            )}
            {guideLoading ? (
              <div className="py-10 max-w-md mx-auto space-y-5">
                <div className="text-center space-y-1">
                  <Sparkles className="w-8 h-8 text-[#A9853F] mx-auto animate-pulse" />
                  <h2 className="text-lg font-bold text-[#142B45]">Gerando guia de estudo...</h2>
                  <p className="text-xs text-[#6B7280]">Isso pode levar alguns segundos</p>
                </div>

                <div className="space-y-2.5 bg-[#F4F1E8]/60 rounded-2xl p-5 border border-[#E5E7EB]">
                  {GUIDE_LOADING_STEPS.map((step, idx) => {
                    const done = idx < guideStepIdx;
                    const active = idx === guideStepIdx;
                    return (
                      <div key={step} className="flex items-center gap-3 text-sm">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#1CA45D] shrink-0" />
                        ) : active ? (
                          <Loader2 className="w-4 h-4 text-[#A9853F] animate-spin shrink-0" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border-2 border-[#E5E7EB] shrink-0" />
                        )}
                        <span
                          className={
                            done
                              ? "text-[#1CA45D] font-medium"
                              : active
                              ? "text-[#142B45] font-semibold"
                              : "text-[#6B7280]/70"
                          }
                        >
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : !guideData ? (
              /* Estado 2: Empty state antes de iniciar/gerar */
              <div className="py-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EA731A]/20 text-[#A9853F] flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-[#142B45]">
                    Gerar guia de estudo com IA
                  </h2>
                  <p className="text-xs text-[#6B7280]">Guia de estudo sobre o tópico</p>
                  <p className="text-sm font-semibold text-[#292D32]">{session.topic_title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => generateGuide(false)}
                  className="px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-[#082446] font-bold text-sm inline-flex items-center gap-2 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  Gerar Guia de Estudo
                </button>
              </div>
            ) : (
              /* Estado 3: Guia de Estudo Completo Estruturado */
              <article className="space-y-8 text-[#292D32]">
                {/* Cabeçalho do Guia */}
                <header className="space-y-1">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[#A9853F] shrink-0" />
                    <h2 className="text-xl font-bold text-[#142B45] m-0">
                      {session.topic_title}
                    </h2>
                  </div>
                  <p className="text-xs text-[#6B7280] font-medium">
                    {session.discipline_name} · Personalizado para {session.board_name}
                  </p>
                </header>

                {/* 1. Visão geral do tópico */}
                <section className="space-y-3">
                  <h3 className="text-lg font-bold text-[#142B45]">Visão geral do tópico</h3>
                  {guideData.overview_paragraphs.map((p, i) => (
                    <p key={i} className="text-sm sm:text-[15px] leading-relaxed text-[#292D32]">
                      {p}
                    </p>
                  ))}
                </section>

                {/* 2. Pontos essenciais do tópico */}
                {guideData.essential_points.length > 0 && (
                  <section className="space-y-4">
                    <h3 className="text-lg font-bold text-[#142B45]">
                      Pontos essenciais do tópico
                    </h3>
                    <div className="space-y-4">
                      {guideData.essential_points.map((pt, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-[#E5E7EB] bg-[#F8F9F7] p-4 sm:p-5 space-y-2.5"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-base font-bold text-[#142B45] m-0">
                              {idx + 1}. {pt.title}
                            </h4>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                pt.priority === "essencial"
                                  ? "bg-[#EA731A]/30 text-[#142B45]"
                                  : "bg-[#EAEDE5] text-[#174D3A]"
                              }`}
                            >
                              — {pt.priority}
                            </span>
                          </div>
                          <ul className="space-y-1.5 text-sm leading-relaxed list-disc pl-5 m-0">
                            {pt.concept && (
                              <li>
                                <strong className="text-[#142B45]">Conceito:</strong> {pt.concept}
                              </li>
                            )}
                            {pt.rule && (
                              <li>
                                <strong className="text-[#142B45]">Regra:</strong> {pt.rule}
                              </li>
                            )}
                            {pt.foundation && (
                              <li>
                                <strong className="text-[#142B45]">Fundamento:</strong>{" "}
                                {pt.foundation}
                              </li>
                            )}
                            {pt.example && (
                              <li>
                                <strong className="text-[#142B45]">Exemplo:</strong> {pt.example}
                              </li>
                            )}
                            {pt.how_tested && (
                              <li>
                                <strong className="text-[#174D3A]">Como cai:</strong>{" "}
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
                      <h3 className="text-base font-bold text-[#142B45]">
                        {guideData.comparison_table.title || "Quadro comparativo"}
                      </h3>
                      <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                        <table className="w-full text-xs sm:text-sm text-left border-collapse">
                          <thead className="bg-[#142B45] text-[#F4F1E8]">
                            <tr>
                              {guideData.comparison_table.headers.map((h, i) => (
                                <th key={i} className="px-3.5 py-2.5 font-semibold">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E7EB] bg-white">
                            {guideData.comparison_table.rows.map((row, rIdx) => (
                              <tr key={rIdx} className={rIdx % 2 === 1 ? "bg-[#F4F1E8]/40" : ""}>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`px-3.5 py-2.5 align-top ${
                                      cIdx === 0 ? "font-bold text-[#142B45]" : "text-[#292D32]"
                                    }`}
                                  >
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

                {/* 4. Como será cobrado no seu concurso */}
                <section className="space-y-3">
                  <h3 className="text-lg font-bold text-[#142B45]">
                    Como será cobrado no seu concurso
                  </h3>
                  {guideData.exam_pattern && (
                    <p className="text-sm leading-relaxed text-[#292D32]">
                      {guideData.exam_pattern}
                    </p>
                  )}
                  <div className="space-y-2.5">
                    {guideData.exam_traps.map((trap, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm"
                      >
                        <strong className="text-amber-900">
                          Pegadinha clássica — {trap.title}:
                        </strong>{" "}
                        <span className="text-[#292D32]">{trap.description}</span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 5. Pontos-chave para fixação + Callouts "Não confunda..." */}
                <section className="space-y-3">
                  <h3 className="text-lg font-bold text-[#142B45]">Pontos-chave para fixação</h3>
                  <ul className="space-y-1.5 list-disc pl-5 text-sm leading-relaxed">
                    {guideData.key_takeaways.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                  {guideData.dont_confuse_callouts.map((callout, i) => (
                    <blockquote
                      key={i}
                      className="border-l-4 border-[#D6B46A] bg-[#F4F1E8] rounded-r-xl px-4 py-3 text-sm font-medium text-[#142B45]"
                    >
                      {callout}
                    </blockquote>
                  ))}
                </section>

                {/* 6. Aprofundamento e prática */}
                <section className="space-y-3">
                  <h3 className="text-lg font-bold text-[#142B45]">Aprofundamento e prática</h3>
                  <p className="text-sm leading-relaxed">{guideData.practice_guidance}</p>
                  {guideData.suggested_tutor_prompts.length > 0 && (
                    <div className="flex flex-wrap gap-2 print:hidden">
                      {guideData.suggested_tutor_prompts.map((prompt, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleOpenTutor(prompt)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#F4F1E8] hover:bg-[#E8D5A5]/70 border border-[#D6B46A]/60 text-[#142B45] flex items-center gap-1.5 transition"
                        >
                          <Sparkles className="w-3 h-3 text-[#A9853F]" />
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* 7. Accordion expansível: 7 ações práticas */}
                {guideData.practical_actions.length > 0 && (
                  <section className="rounded-xl border border-[#E5E7EB] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setActionsExpanded((e) => !e)}
                      className="w-full px-4 py-3.5 bg-[#F4F1E8]/70 hover:bg-[#F4F1E8] flex items-center justify-between text-left transition"
                    >
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-[#142B45]">
                        <Sparkles className="w-4 h-4 text-[#A9853F]" />
                        {guideData.practical_actions.length} ações práticas
                      </span>
                      {actionsExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#6B7280]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#6B7280]" />
                      )}
                    </button>

                    {actionsExpanded && (
                      <ol className="p-4 bg-[#F8F9F7] space-y-2.5 text-sm list-none m-0">
                        {guideData.practical_actions.map((act, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <span className="w-6 h-6 rounded-full bg-[#EA731A]/30 text-[#A9853F] font-extrabold text-xs flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="leading-relaxed text-[#292D32]">{act}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                )}
              </article>
            )}
          </div>

          {/* ================= ANOTAÇÕES DA SESSÃO ================= */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm p-5 space-y-3 print:hidden">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#142B45] flex items-center gap-2 m-0">
                <FileText className="w-4 h-4 text-[#174D3A]" />
                Anotações
              </h3>
              {notesSavedLabel && (
                <span className="text-[11px] font-semibold text-[#6B7280]">{notesSavedLabel}</span>
              )}
            </div>

            {isPending ? (
              <p className="text-xs text-[#6B7280] italic m-0">
                {notes.trim() ? notes : "Inicie a sessão para registrar suas anotações."}
              </p>
            ) : (
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => handleNotesChange(e.target.value)}
                placeholder="Suas anotações sobre esta sessão..."
                className="w-full rounded-xl border border-[#E5E7EB] p-3 text-sm text-[#292D32] focus:outline-none focus:border-[#142B45] resize-y"
              />
            )}
          </div>
        </div>

        {/* ================= COLUNA DIREITA STICKY (MÉTRICAS + FERRAMENTAS) ================= */}
        <aside
          id="ferramentas"
          className="lg:col-span-4 space-y-4 lg:sticky lg:top-6 print:hidden"
        >
          {/* Métricas */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F4F1E8]/60 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  TEMPO
                </div>
                <div className="text-lg font-extrabold text-[#142B45] tabular-nums mt-0.5">
                  {formatMMSS(elapsedSeconds)}
                </div>
                <div className="text-[11px] text-[#6B7280]">
                  de {session.allocated_minutes} min
                </div>
              </div>

              <div className="rounded-xl bg-[#F4F1E8]/60 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  SESSÕES
                </div>
                <div className="text-lg font-extrabold text-[#142B45] tabular-nums mt-0.5">
                  {session.today_stats.completed_today}/{Math.max(1, session.today_stats.total_today)}
                </div>
                <div className="text-[11px] text-[#6B7280]">hoje</div>
              </div>
            </div>

            {/* TÓPICOS */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                <span className="text-[#6B7280]">TÓPICOS</span>
                <span
                  className={session.topic_studied ? "text-[#1CA45D]" : "text-[#142B45]"}
                >
                  {session.topic_studied ? "1/1 ✓" : "0/1"}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#EAEDE5] overflow-hidden">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    session.topic_studied ? "bg-[#1CA45D] w-full" : "bg-[#EA731A] w-0"
                  }`}
                />
              </div>
            </div>
          </div>

          {/* FERRAMENTAS (abrem em Modal Sobreposto) */}
          <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm p-5 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6B7280] m-0">
              FERRAMENTAS
            </h3>

            {/* Card dinâmico: Continuar Simulado se houver rascunho não finalizado */}
            {session.in_progress_simulado && (
              <button
                type="button"
                onClick={() => {
                  setResumeSimuladoId(session.in_progress_simulado!.id);
                  setSimuladoModalOpen(true);
                }}
                className="w-full p-3.5 rounded-xl border-2 border-[#D6B46A] bg-[#F4F1E8] hover:bg-[#E8D5A5]/50 text-left flex items-center justify-between gap-3 transition"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#142B45] flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#A9853F]" />
                    Continuar Simulado
                  </div>
                  <p className="text-xs text-[#6B7280] mt-0.5 m-0">
                    {session.in_progress_simulado.answered_count} de{" "}
                    {session.in_progress_simulado.total_questions} respondidas
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#142B45] shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setFlashcardsFocusCtx(null);
                setFlashcardsModalOpen(true);
              }}
              className="w-full p-4 rounded-xl border border-[#E5E7EB] hover:border-[#D6B46A] hover:bg-[#F4F1E8]/50 text-left flex items-start gap-3 transition"
            >
              <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#142B45]">Criar Flashcards</div>
                <p className="text-xs text-[#6B7280] mt-0.5 m-0">
                  Gere cards para revisão espaçada
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setResumeSimuladoId(null);
                setSimuladoModalOpen(true);
              }}
              className="w-full p-4 rounded-xl border border-[#E5E7EB] hover:border-[#D6B46A] hover:bg-[#F4F1E8]/50 text-left flex items-start gap-3 transition"
            >
              <div className="w-9 h-9 rounded-xl bg-[#EAEDE5] text-[#174D3A] flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#142B45]">Iniciar Simulado</div>
                <p className="text-xs text-[#6B7280] mt-0.5 m-0">
                  Teste seus conhecimentos com questões
                </p>
              </div>
            </button>
          </div>
        </aside>
      </div>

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
