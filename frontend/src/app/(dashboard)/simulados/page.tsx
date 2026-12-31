"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";
import { useQuestionModal } from "@/contexts/question-modal-context";
import { normalizeQuestion as normalizeModalQuestion } from "@/types/question-modal";
import { PlanLockBadge, useEntitlements } from "@/contexts/entitlements-context";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Flag,
  History,
  Layers,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Scale,
  Sparkles,
  Target,
  Trash2,
  XCircle,
} from "lucide-react";

interface ExamDisciplineSummary {
  id?: string;
  discipline_id?: string;
  name?: string;
  discipline_name?: string;
  question_count?: number;
  questions_count?: number;
  total_questions?: number;
}

interface ExamSummaryItem {
  id?: string;
  exam_id?: string;
  title?: string;
  exam_title?: string;
  name?: string;
  board_name?: string;
  total_questions?: number;
  questions_count?: number;
  disciplines?: ExamDisciplineSummary[];
}

interface NormalizedOption {
  letter: string;
  text: string;
}

interface SimuladoQuestion {
  id: string;
  statement: string;
  options: NormalizedOption[];
  difficulty_level?: string;
  discipline_name?: string;
  question_type?: string;
  official_exam_name?: string;
}

interface SavedSimulado {
  id: string;
  title: string;
  mode?: "adaptive" | "standard" | string;
  exam_id?: string | null;
  discipline_id?: string | null;
  difficulty_level?: string | null;
  total_questions: number;
  duration_minutes: number;
  created_at?: string;
  questions?: unknown[];
  status?: string;
  mode_label?: string;
  answers_draft?: Record<string, string>;
  elapsed_seconds?: number;
}

interface SimuladoHistoryItem {
  id?: string;
  attempt_id?: string;
  simulated_exam_id?: string;
  title?: string;
  simulated_title?: string;
  mode?: string;
  total_score: number;
  total_questions: number;
  correct_count: number;
  incorrect_count?: number;
  time_spent_seconds: number;
  completed_at?: string;
  submitted_at?: string;
  created_at?: string;
}

interface DisciplineBreakdownEntry {
  correct: number;
  total: number;
  accuracy_rate?: number;
  accuracy?: number;
}

interface ReviewItem {
  question_id: string;
  statement: string;
  selected_option: string | null;
  correct_option: string;
  is_correct: boolean;
  justification?: string;
  discipline_name?: string;
  source_reference?: string;
}

interface SubmitResult {
  attempt_id: string;
  total_score: number;
  total_questions: number;
  correct_count: number;
  incorrect_count: number;
  time_spent_seconds: number;
  breakdown_by_discipline: Record<string, DisciplineBreakdownEntry>;
  pedagogical_feedback?: string;
  review_items: ReviewItem[];
}

type ActiveTab = "create" | "saved" | "history";
type ViewMode = "hub" | "running" | "result";

function normalizeOptions(raw: unknown): NormalizedOption[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item, idx) => {
      const fallbackLetter = String.fromCharCode(65 + idx);
      if (typeof item === "string") {
        return { letter: fallbackLetter, text: item };
      }
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const letter = String(
          obj.letter ?? obj.key ?? obj.id ?? obj.label ?? fallbackLetter
        ).toUpperCase();
        const text = String(obj.text ?? obj.content ?? obj.value ?? "");
        return { letter, text };
      }
      return { letter: fallbackLetter, text: String(item) };
    });
  }
  if (typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(
      ([key, value]) => ({
        letter: key.toUpperCase(),
        text: String(value ?? ""),
      })
    );
  }
  return [];
}

function normalizeQuestion(raw: Record<string, unknown>): SimuladoQuestion {
  return {
    id: String(raw.id ?? raw.question_id ?? ""),
    statement: String(
      raw.statement ?? raw.question_text ?? raw.enunciado ?? ""
    ),
    options: normalizeOptions(raw.options ?? raw.alternatives),
    difficulty_level: raw.difficulty_level
      ? String(raw.difficulty_level)
      : undefined,
    discipline_name: raw.discipline_name
      ? String(raw.discipline_name)
      : undefined,
    question_type: raw.question_type ? String(raw.question_type) : undefined,
    official_exam_name: raw.official_exam_name
      ? String(raw.official_exam_name)
      : undefined,
  };
}

function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

function formatHumanDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  if (mins < 60) return `${mins}min ${secs}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}min`;
}

function formatDatePtBr(iso?: string): string {
  if (!iso) return "Recente";
  try {
    return new Date(iso).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function SimuladosPage() {
  const { activeContext } = useStudyContext();
  const [viewMode, setViewMode] = useState<ViewMode>("hub");
  const [activeTab, setActiveTab] = useState<ActiveTab>("create");

  // Dados reais do servidor
  const [examsSummary, setExamsSummary] = useState<ExamSummaryItem[]>([]);
  const [savedSimulados, setSavedSimulados] = useState<SavedSimulado[]>([]);
  const [attemptsHistory, setAttemptsHistory] = useState<SimuladoHistoryItem[]>(
    []
  );
  const [loadingHub, setLoadingHub] = useState<boolean>(true);
  const [hubError, setHubError] = useState<string | null>(null);
  const [partialErrors, setPartialErrors] = useState<Record<string, string>>({});
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavedSimulado | null>(null);
  const [historyActionError, setHistoryActionError] = useState<string | null>(null);
  const [retryingAttemptId, setRetryingAttemptId] = useState<string | null>(null);
  const [reviewingAttemptId, setReviewingAttemptId] = useState<string | null>(null);
  const [historyReview, setHistoryReview] = useState<{
    title: string;
    total_score: number;
    correct_count: number;
    total_questions: number;
    time_spent_seconds: number;
    review_items: ReviewItem[];
  } | null>(null);

  // Formulário de Criação de Novo Simulado
  const { hasFeature, openUpgradeModal } = useEntitlements();
  const canAdaptive = hasFeature("adaptive_simulated_exams");
  const [mode, setMode] = useState<"adaptive" | "standard">("standard");
  const [customTitle, setCustomTitle] = useState<string>("");
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string>("");
  const [difficultyLevel, setDifficultyLevel] = useState<string>("");
  const [totalQuestions, setTotalQuestions] = useState<number>(20);
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [creating, setCreating] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Execução Cronometrada Focada
  const [activeExam, setActiveExam] = useState<{
    id: string;
    title: string;
    mode?: string;
    duration_minutes: number;
    questions: SimuladoQuestion[];
  } | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [loadingExamId, setLoadingExamId] = useState<string | null>(null);
  const [deletingExamId, setDeletingExamId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const { openQuestionModal } = useQuestionModal();
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Resultado & Gabarito Comentado
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [reviewFilter, setReviewFilter] = useState<"all" | "wrong" | "correct">(
    "all"
  );

  const autoSubmittedRef = useRef<boolean>(false);

  const loadHubData = useCallback(async () => {
    setLoadingHub(true);
    setHubError(null);
    setPartialErrors({});
    try {
      const [examsRes, savedRes, historyRes] = await Promise.allSettled([
        fetchApi("/questions/exams-summary"),
        fetchApi("/simulated-exams"),
        fetchApi("/simulated-exams/attempts/history"),
      ]);

      if (
        examsRes.status === "rejected" &&
        savedRes.status === "rejected" &&
        historyRes.status === "rejected"
      ) {
        const reason = savedRes.reason;
        throw new Error(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar a central de simulados."
        );
      }

      const nextPartialErrors: Record<string, string> = {};
      const errorMessage = (reason: unknown, fallback: string) =>
        reason instanceof Error && reason.message ? reason.message : fallback;

      if (examsRes.status === "fulfilled" && examsRes.value) {
        const raw = examsRes.value as
          | ExamSummaryItem[]
          | { exams?: ExamSummaryItem[]; items?: ExamSummaryItem[] };
        const list = Array.isArray(raw)
          ? raw
          : raw.exams ?? raw.items ?? [];
        setExamsSummary(list);
      } else if (examsRes.status === "rejected") {
        nextPartialErrors.exams = errorMessage(
          examsRes.reason,
          "Não foi possível carregar os concursos e disciplinas."
        );
      }

      if (savedRes.status === "fulfilled" && savedRes.value) {
        const raw = savedRes.value as
          | SavedSimulado[]
          | { items?: SavedSimulado[] };
        setSavedSimulados(Array.isArray(raw) ? raw : raw.items ?? []);
      } else if (savedRes.status === "rejected") {
        nextPartialErrors.saved = errorMessage(
          savedRes.reason,
          "Não foi possível carregar seus simulados salvos."
        );
      }

      if (historyRes.status === "fulfilled" && historyRes.value) {
        const raw = historyRes.value as
          | SimuladoHistoryItem[]
          | { items?: SimuladoHistoryItem[]; attempts?: SimuladoHistoryItem[] };
        setAttemptsHistory(
          Array.isArray(raw) ? raw : raw.items ?? raw.attempts ?? []
        );
      } else if (historyRes.status === "rejected") {
        nextPartialErrors.history = errorMessage(
          historyRes.reason,
          "Não foi possível carregar o histórico de simulados concluídos."
        );
      }
      setPartialErrors(nextPartialErrors);
      setRefreshNotice(
        Object.keys(nextPartialErrors).length === 0
          ? "Dados atualizados agora."
          : "Atualização parcial: alguns dados não puderam ser recarregados."
      );
    } catch (err: unknown) {
      setHubError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar simulados e histórico."
      );
    } finally {
      setLoadingHub(false);
    }
  }, []);

  useEffect(() => {
    loadHubData();
  }, [loadHubData]);

  // Disciplinas disponíveis de acordo com o concurso escolhido
  const availableDisciplines = useMemo(() => {
    if (selectedExamId) {
      const found = examsSummary.find(
        (ex) => (ex.exam_id ?? ex.id) === selectedExamId
      );
      return found?.disciplines ?? [];
    }
    const map = new Map<string, ExamDisciplineSummary>();
    examsSummary.forEach((ex) => {
      (ex.disciplines ?? []).forEach((d) => {
        const id = d.discipline_id ?? d.id;
        if (id && !map.has(id)) {
          map.set(id, d);
        }
      });
    });
    return Array.from(map.values());
  }, [examsSummary, selectedExamId]);

  const startExamById = useCallback(async (simuladoId: string) => {
    setLoadingExamId(simuladoId);
    setCreateError(null);
    setSubmitError(null);
    try {
      const detail = (await fetchApi(
        `/simulated-exams/${simuladoId}`
      )) as Record<string, unknown>;

      const rawQuestions = Array.isArray(detail.questions)
        ? (detail.questions as Record<string, unknown>[])
        : [];
      const normalizedQuestions = rawQuestions.map(normalizeQuestion);

      if (normalizedQuestions.length === 0) {
        throw new Error(
          "Este caderno de simulado não contém questões disponíveis para execução."
        );
      }

      const durMins = Math.max(
        5,
        Number(detail.duration_minutes ?? normalizedQuestions.length * 3)
      );

      autoSubmittedRef.current = false;
      setActiveExam({
        id: String(detail.id ?? simuladoId),
        title: String(detail.title ?? "Simulado Personalizado"),
        mode: detail.mode ? String(detail.mode) : undefined,
        duration_minutes: durMins,
        questions: normalizedQuestions,
      });
      const draftAnswers: Record<string, string> =
        detail.answers_draft && typeof detail.answers_draft === "object"
          ? ({ ...(detail.answers_draft as Record<string, string>) } as Record<string, string>)
          : {};
      const draftElapsed = Math.max(0, Number(detail.elapsed_seconds ?? 0) || 0);
      const isResume = Object.keys(draftAnswers).length > 0 || draftElapsed > 0;
      setCurrentIndex(0);
      setAnswers(draftAnswers);
      setFlaggedIds({});
      setRemainingSeconds(Math.max(0, durMins * 60 - draftElapsed));
      setElapsedSeconds(draftElapsed);
      setSubmitResult(null);
      setViewMode("hub");
      openQuestionModal({
        title: String(detail.title ?? "Simulado Personalizado"),
        subtitle: isResume
          ? `${normalizedQuestions.length} questões • Retomando rascunho salvo (${Object.keys(draftAnswers).length} respondidas)`
          : `${normalizedQuestions.length} questões • Tempo estimado: ${durMins} min`,
        mode: "exam",
        questions: normalizedQuestions.map((item: any) => normalizeModalQuestion(item)),
        initialIndex: 0,
        initialAnswers: draftAnswers,
        initialElapsedSeconds: draftElapsed,
        onExamProgress: (progressAnswers, progressElapsed) => {
          fetchApi(`/simulated-exams/${String(detail.id ?? simuladoId)}/progress`, {
            method: "PATCH",
            body: JSON.stringify({
              answers: progressAnswers,
              elapsed_seconds: Math.max(0, Math.round(progressElapsed)),
            }),
          })
            .then(() => {
              setSavedSimulados((prev) =>
                prev.map((item) =>
                  item.id === String(detail.id ?? simuladoId)
                    ? {
                        ...item,
                        answers_draft: progressAnswers,
                        elapsed_seconds: Math.max(0, Math.round(progressElapsed)),
                        status: "in_progress",
                      }
                    : item
                )
              );
            })
            .catch(() => {});
        },
        onSubmitExam: async (modalAnswers, modalElapsed) => {
          const payloadAnswers: Record<string, string> = {};
          Object.entries(modalAnswers).forEach(([k, v]) => {
            if (v) payloadAnswers[k] = v;
          });
          const res = await fetchApi<any>(`/simulated-exams/${String(detail.id ?? simuladoId)}/submit`, {
            method: "POST",
            body: JSON.stringify({
              answers: payloadAnswers,
              time_spent_seconds: modalElapsed,
            }),
          });
          const reviewed = Array.isArray(res?.questions_review || res?.details || res?.results)
            ? (res.questions_review || res.details || res.results).map((r: any) => normalizeModalQuestion(r))
            : normalizedQuestions.map((nq: any) =>
                normalizeModalQuestion({
                  ...nq,
                  selected_option: payloadAnswers[nq.id],
                })
              );
          return {
            score_percentage: Number(res?.score_percentage ?? res?.score ?? 0),
            correct_count: Number(res?.correct_answers ?? res?.correct_count ?? 0),
            total_questions: Number(res?.total_questions ?? normalizedQuestions.length),
            time_spent_seconds: modalElapsed,
            reviewed_questions: reviewed,
          };
        },
        onClose: () => {
          loadHubData();
        },
      });
    } catch (err: unknown) {
      setCreateError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir este simulado."
      );
    } finally {
      setLoadingExamId(null);
    }
  }, [loadHubData]);

  const handleCreateSimulado = async (startImmediately: boolean) => {
    setCreateError(null);
    setCreating(true);
    try {
      const clampedQuestions = Math.min(
        60,
        Math.max(5, Number(totalQuestions) || 20)
      );
      const clampedDuration = Math.min(
        300,
        Math.max(10, Number(durationMinutes) || clampedQuestions * 3)
      );

      const selectedExamObj = examsSummary.find(
        (ex) => (ex.exam_id ?? ex.id) === selectedExamId
      );
      const examLabel =
        selectedExamObj?.exam_title ??
        selectedExamObj?.title ??
        selectedExamObj?.name;

      const defaultTitle =
        mode === "adaptive"
          ? `Simulado Inteligente${examLabel ? ` • ${examLabel}` : ""} (${clampedQuestions}q)`
          : `Simulado Padrão${examLabel ? ` • ${examLabel}` : ""} (${clampedQuestions}q)`;

      const payload = {
        title: customTitle.trim() || defaultTitle,
        exam_id: selectedExamId || null,
        discipline_id: selectedDisciplineId || null,
        difficulty_level: difficultyLevel || null,
        total_questions: clampedQuestions,
        duration_minutes: clampedDuration,
        mode,
      };

      const created = (await fetchApi("/simulated-exams", {
        method: "POST",
        body: JSON.stringify(payload),
      })) as SavedSimulado;

      await loadHubData();

      if (startImmediately && created?.id) {
        await startExamById(created.id);
      } else {
        setCustomTitle("");
        setActiveTab("saved");
      }
    } catch (err: unknown) {
      setCreateError(
        err instanceof Error
          ? err.message
          : "Não foi possível gerar o simulado com os filtros selecionados."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteSimulado = async (simuladoId: string) => {
    setDeletingExamId(simuladoId);
    try {
      await fetchApi(`/simulated-exams/${simuladoId}`, {
        method: "DELETE",
      });
      setSavedSimulados((prev) => prev.filter((item) => item.id !== simuladoId));
      setPendingDelete(null);
    } catch (err: unknown) {
      setPartialErrors((prev) => ({
        ...prev,
        saved:
          err instanceof Error
            ? err.message
            : "Não foi possível excluir o simulado selecionado.",
      }));
    } finally {
      setDeletingExamId(null);
    }
  };

  const handleRetryFromHistory = async (att: SimuladoHistoryItem) => {
    const attemptKey = att.attempt_id ?? att.id ?? "";
    const sourceId = att.simulated_exam_id;
    if (!sourceId) return;
    setHistoryActionError(null);
    setRetryingAttemptId(attemptKey);
    try {
      const clone = (await fetchApi(`/simulated-exams/${sourceId}/retry`, {
        method: "POST",
      })) as SavedSimulado;
      if (!clone?.id) {
        throw new Error("Não foi possível preparar uma nova tentativa.");
      }
      await loadHubData();
      await startExamById(clone.id);
    } catch (err: unknown) {
      setHistoryActionError(
        err instanceof Error
          ? err.message
          : "Não foi possível refazer este simulado agora. Tente novamente."
      );
    } finally {
      setRetryingAttemptId(null);
    }
  };

  const handleReviewAttempt = async (att: SimuladoHistoryItem) => {
    const attemptId = att.attempt_id ?? att.id;
    if (!attemptId) return;
    setHistoryActionError(null);
    setReviewingAttemptId(attemptId);
    try {
      const res = (await fetchApi(
        `/simulated-exams/attempts/${attemptId}/review`
      )) as {
        title?: string;
        total_score?: number;
        correct_count?: number;
        total_questions?: number;
        time_spent_seconds?: number;
        review_items?: ReviewItem[];
      };
      setHistoryReview({
        title: String(res?.title ?? att.simulated_title ?? att.title ?? "Simulado"),
        total_score: Number(res?.total_score ?? att.total_score ?? 0),
        correct_count: Number(res?.correct_count ?? att.correct_count ?? 0),
        total_questions: Number(res?.total_questions ?? att.total_questions ?? 0),
        time_spent_seconds: Number(res?.time_spent_seconds ?? att.time_spent_seconds ?? 0),
        review_items: Array.isArray(res?.review_items) ? res.review_items : [],
      });
    } catch (err: unknown) {
      setHistoryActionError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar o gabarito comentado desta tentativa."
      );
    } finally {
      setReviewingAttemptId(null);
    }
  };

  const handleSubmitExam = useCallback(async () => {
    if (!activeExam || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = (await fetchApi(`/simulated-exams/${activeExam.id}/submit`, {
        method: "POST",
        body: JSON.stringify({
          answers,
          time_spent_seconds: Math.max(1, elapsedSeconds),
        }),
      })) as SubmitResult;

      setSubmitResult(res);
      setViewMode("result");
      setReviewFilter("all");
      loadHubData();
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar suas respostas. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  }, [activeExam, answers, elapsedSeconds, loadHubData, submitting]);

  // Cronômetro regressivo + contador de tempo real durante a execução
  useEffect(() => {
    if (viewMode !== "running" || !activeExam) return;

    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            handleSubmitExam();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [viewMode, activeExam, handleSubmitExam]);

  const toggleFlagQuestion = (questionId: string) => {
    setFlaggedIds((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const selectAnswer = (questionId: string, optionLetter: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionLetter,
    }));
  };

  const clearAnswer = (questionId: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  };

  // =========================================================================
  // MODO 1: EXECUÇÃO CRONOMETRADA FOCADA
  // =========================================================================
  if (viewMode === "running" && activeExam) {
    const currentQuestion = activeExam.questions[currentIndex];
    const answeredCount = Object.keys(answers).length;
    const totalCount = activeExam.questions.length;
    const selectedLetter = currentQuestion
      ? answers[currentQuestion.id]
      : undefined;
    const isFlagged = currentQuestion
      ? Boolean(flaggedIds[currentQuestion.id])
      : false;
    const isTimeCritical = remainingSeconds <= 300;

    return (
      <div className="space-y-5 pb-12">
        {/* Barra Superior de Prova Cronometrada */}
        <header className="sticky top-0 z-20 rounded-2xl bg-navy text-white p-4 md:p-5 shadow-lg border border-white/10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-gold text-[11px] font-bold uppercase tracking-wider">
                  {activeExam.mode === "adaptive"
                    ? "Modo Inteligente"
                    : "Execução Oficial"}
                </span>
                <span className="text-xs text-slate-300">
                   Respondidas: <strong>{answeredCount}</strong> / {totalCount}
                </span>
              </div>
              <h1 className="text-lg md:text-xl font-extrabold text-white mt-1 line-clamp-1">
                {activeExam.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Cronômetro Regressivo */}
              <div
                className={`px-3.5 py-2 rounded-xl border flex items-center gap-2 ${
                  isTimeCritical
                    ? "bg-red-600/30 border-red-400 text-red-100 animate-pulse"
                    : "bg-white/10 border-white/15 text-white"
                }`}
                title="Tempo restante da prova"
              >
                <Clock className="w-4 h-4 text-gold shrink-0" />
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-300">
                    Restante
                  </span>
                  <span className="text-sm font-mono font-extrabold">
                    {formatDurationClock(remainingSeconds)}
                  </span>
                </div>
              </div>

              {/* Tempo Real Decorrido */}
              <div
                className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 flex items-center gap-2"
                title="Tempo líquido decorrido"
              >
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                    Decorrido
                  </span>
                  <span className="text-sm font-mono font-bold">
                    {formatDurationClock(elapsedSeconds)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitExam}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#caa558] text-[#082446] text-sm font-extrabold transition shadow-sm disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                Finalizar Simulado
              </button>
            </div>
          </div>

          {submitError && (
            <div className="mt-3 p-3 rounded-xl bg-red-950/80 border border-red-400/50 text-xs text-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Área Principal da Questão */}
          <div className="lg:col-span-8 xl:col-span-9 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-sm flex flex-col justify-between">
            {currentQuestion && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-lg bg-navy text-gold text-xs font-extrabold">
                      Questão {currentIndex + 1} de {totalCount}
                    </span>
                    {currentQuestion.discipline_name && (
                      <span className="px-2.5 py-1 rounded-lg bg-cream dark:bg-slate-800 text-navy dark:text-slate-200 text-xs font-semibold">
                        {currentQuestion.discipline_name}
                      </span>
                    )}
                    {currentQuestion.difficulty_level && (
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium capitalize">
                        {currentQuestion.difficulty_level}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleFlagQuestion(currentQuestion.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                      isFlagged
                        ? "bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-800 dark:text-amber-300"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    {isFlagged ? "Marcada para Revisão" : "Marcar para Revisão"}
                  </button>
                </div>

                {/* Enunciado */}
                <div className="text-sm md:text-base text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line mb-6">
                  {currentQuestion.statement}
                </div>

                {/* Alternativas */}
                <div className="space-y-3">
                  {currentQuestion.options.map((opt) => {
                    const isSelected = selectedLetter === opt.letter;
                    return (
                      <button
                        key={opt.letter}
                        type="button"
                        onClick={() =>
                          selectAnswer(currentQuestion.id, opt.letter)
                        }
                        className={`w-full text-left p-4 rounded-xl border transition flex items-start gap-3.5 ${
                          isSelected
                            ? "border-navy dark:border-gold bg-cream/70 dark:bg-slate-800 ring-2 ring-navy/20 dark:ring-gold/30"
                            : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${
                            isSelected
                              ? "bg-navy text-gold"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {opt.letter}
                        </span>
                        <span className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                          {opt.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Controles de Navegação Anterior / Limpar / Próxima */}
            <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((idx) => Math.max(0, idx - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </button>

              <div className="flex items-center gap-2">
                {currentQuestion && selectedLetter && (
                  <button
                    type="button"
                    onClick={() => clearAnswer(currentQuestion.id)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition"
                  >
                    Limpar resposta
                  </button>
                )}

                {currentIndex < totalCount - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((idx) => Math.min(totalCount - 1, idx + 1))
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-navy text-white text-xs font-bold hover:opacity-95 transition"
                  >
                    Próxima
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitExam}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest text-white text-xs font-bold hover:opacity-95 disabled:opacity-60 transition"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Concluir e Ver Gabarito
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Mapa Rápido de Questões 1..N */}
          <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm h-fit">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
              Mapa do Caderno (1–{totalCount})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Clique em qualquer número para saltar diretamente.
            </p>

            <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2">
              {activeExam.questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = Boolean(answers[q.id]);
                const flagged = Boolean(flaggedIds[q.id]);

                let btnStyle =
                  "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700";
                if (flagged) {
                  btnStyle =
                    "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-400";
                } else if (isAnswered) {
                  btnStyle =
                    "bg-[#EA731A] text-white border-[#EA731A]";
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-lg border text-xs font-bold transition flex items-center justify-center relative ${btnStyle} ${
                      isCurrent ? "ring-2 ring-navy dark:ring-gold scale-105" : ""
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-[#EA731A] inline-block" />
                <span>Respondida ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-amber-300 border border-amber-500 inline-block" />
                <span>
                  Marcada para revisão (
                  {Object.values(flaggedIds).filter(Boolean).length})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-slate-200 dark:bg-slate-700 inline-block" />
                <span>Em branco ({totalCount - answeredCount})</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setViewMode("hub");
                setActiveExam(null);
              }}
              className="mt-5 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition"
            >
              Sair sem entregar
            </button>
          </aside>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MODO 2: RESULTADO DETALHADO & GABARITO COMENTADO
  // =========================================================================
  if (viewMode === "result" && submitResult) {
    const scorePct = Number(submitResult.total_score ?? 0);
    const breakdownEntries = Object.entries(
      submitResult.breakdown_by_discipline ?? {}
    );
    const filteredReview = (submitResult.review_items ?? []).filter((item) => {
      if (reviewFilter === "wrong") return !item.is_correct;
      if (reviewFilter === "correct") return item.is_correct;
      return true;
    });

    return (
      <div className="space-y-6 pb-12">
        {/* Banner de Resultado */}
        <section className="rounded-2xl bg-navy text-white p-6 md:p-8 shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-gold text-xs font-bold uppercase tracking-wider mb-3">
                <Award className="w-3.5 h-3.5" />
                Resultado Oficial &amp; Diagnóstico
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-white">
                Você atingiu {scorePct.toFixed(1)}% de aproveitamento
              </h1>
              <p className="text-sm text-slate-200 mt-1.5 max-w-2xl">
                Todas as respostas foram sincronizadas com seu Painel de
                Desempenho e eventuais erros já alimentaram automaticamente seu
                Caderno de Erros.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/caderno-erros"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#caa558] text-[#082446] text-sm font-extrabold transition shadow-sm"
              >
                <BookOpen className="w-4 h-4" />
                Abrir Caderno de Erros
              </Link>
              <button
                type="button"
                onClick={() => {
                  setViewMode("hub");
                  setActiveExam(null);
                  setSubmitResult(null);
                  setActiveTab("create");
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition border border-white/15"
              >
                <Plus className="w-4 h-4" />
                Novo Simulado
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10">
            <div className="p-3.5 rounded-xl bg-white/5">
              <span className="text-xs text-slate-300">Nota Percentual</span>
              <p className="text-2xl font-extrabold text-gold mt-0.5">
                {scorePct.toFixed(1)}%
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5">
              <span className="text-xs text-slate-300">Acertos</span>
              <p className="text-2xl font-extrabold text-emerald-400 mt-0.5">
                {submitResult.correct_count} / {submitResult.total_questions}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5">
              <span className="text-xs text-slate-300">Erros / Em Branco</span>
              <p className="text-2xl font-extrabold text-slate-200 mt-0.5">
                {submitResult.incorrect_count}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5">
              <span className="text-xs text-slate-300">Tempo Real Gasto</span>
              <p className="text-2xl font-extrabold text-white mt-0.5">
                {formatHumanDuration(submitResult.time_spent_seconds)}
              </p>
            </div>
          </div>
        </section>

        {/* Parecer Pedagógico & Breakdown por Disciplina */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-cream/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                <Sparkles className="w-5 h-5 text-navy dark:text-gold" />
                Parecer Pedagógico
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {submitResult.pedagogical_feedback ||
                  (scorePct >= 75
                    ? "Excelente desempenho competitivo! Mantenha revisões periódicas com flashcards nos detalhes em que houve dúvida."
                    : scorePct >= 55
                    ? "Desempenho intermediário sólido. Priorize a revisão comentada dos itens incorretos no Caderno de Erros e consulte os dispositivos correlatos no Vade Mecum."
                    : "Atenção redobrada aos fundamentos das disciplinas abaixo. Recomendamos revisar cada justificativa do gabarito e converter seus erros em flashcards.")}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              <Link
                href="/flashcards"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest text-white text-xs font-semibold hover:opacity-95 transition"
              >
                <Brain className="w-3.5 h-3.5" />
                Revisar Flashcards
              </Link>
              <Link
                href="/vade-mecum"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 text-navy dark:text-gold text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:opacity-90 transition"
              >
                <Scale className="w-3.5 h-3.5" />
                Consultar Vade Mecum
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
              <Layers className="w-5 h-5 text-navy dark:text-gold" />
              Desempenho por Disciplina neste Simulado
            </h2>

            {breakdownEntries.length > 0 ? (
              <div className="space-y-3.5">
                {breakdownEntries.map(([discName, stats]) => {
                  const pct = Number(
                    stats.accuracy_rate ??
                      stats.accuracy ??
                      (stats.total > 0
                        ? (stats.correct / stats.total) * 100
                        : 0)
                  );
                  return (
                    <div
                      key={discName}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {discName}
                        </span>
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {stats.correct}/{stats.total} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(0, pct))}%`,
                            backgroundColor:
                              pct >= 75
                                ? "#EA731A"
                                : pct >= 55
                                ? "#EA731A"
                                : "#E11D48",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sem subdivisão adicional de disciplinas neste caderno.
              </p>
            )}
          </div>
        </section>

        {/* Gabarito Comentado Item a Item */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Revisão Comentada Item a Item
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Confira o gabarito oficial e a fundamentação de cada questão do
                simulado.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReviewFilter("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  reviewFilter === "all"
                    ? "bg-navy text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                Todas ({submitResult.review_items?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter("wrong")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  reviewFilter === "wrong"
                    ? "bg-navy text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                Erros ({submitResult.incorrect_count})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter("correct")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  reviewFilter === "correct"
                    ? "bg-[#EA731A] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                Acertos ({submitResult.correct_count})
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {filteredReview.map((item, idx) => (
              <article
                key={`${item.question_id}-${idx}`}
                className={`p-5 rounded-xl border ${
                  item.is_correct
                    ? "border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/20 dark:bg-emerald-950/10"
                    : "border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    {item.is_correct ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Acertou
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-navy dark:text-slate-200">
                        <XCircle className="w-3.5 h-3.5" />
                        {item.selected_option ? "Errou" : "Em branco"}
                      </span>
                    )}
                    {item.discipline_name && (
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        • {item.discipline_name}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      Sua resposta:{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {item.selected_option || "—"}
                      </strong>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-navy text-gold font-bold">
                      Gabarito: {item.correct_option}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line mb-3">
                  {item.statement}
                </p>

                {item.justification && (
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong className="text-navy dark:text-gold block mb-1">
                      Fundamentação Comentada:
                    </strong>
                    {item.justification}
                    {item.source_reference && (
                      <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                        Fonte: {item.source_reference}
                      </p>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // MODO 3: CENTRAL DE SIMULADOS (CRIAR / SALVOS / HISTÓRICO)
  // =========================================================================
  return (
    <div className="space-y-6 pb-12">
      {/* Cabeçalho Navy & Gold */}
      <section className="rounded-2xl bg-navy text-white p-6 md:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-gold text-xs font-semibold uppercase tracking-wider mb-3">
              <Target className="w-3.5 h-3.5" />
              Treinamento Cronometrado • MOY
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              Simulados
            </h1>
            <p className="text-sm md:text-base text-slate-200 mt-1.5 max-w-2xl">
              Monte provas sob medida ou ative o Modo Inteligente para
              atacar prioritariamente suas lacunas e questões inéditas.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start lg:self-auto">
            {refreshNotice && (
              <span
                role="status"
                className="text-xs text-slate-200 bg-white/10 px-3 py-1.5 rounded-lg border border-white/10"
              >
                {refreshNotice}
              </span>
            )}
            <button
              type="button"
              onClick={loadHubData}
              disabled={loadingHub}
              aria-busy={loadingHub}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition border border-white/15 disabled:opacity-70"
            >
              <RefreshCw className={`w-4 h-4 ${loadingHub ? "animate-spin" : ""}`} />
              {loadingHub ? "Atualizando..." : "Atualizar"}
            </button>
          </div>
        </div>

        {/* Abas de Navegação */}
        <div className="flex flex-wrap gap-2 mt-6 pt-5 border-t border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab("create")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeTab === "create"
                ? "bg-[#EA731A] text-[#082446] shadow-sm"
                : "bg-white/10 text-slate-200 hover:bg-white/15"
            }`}
          >
            <Plus className="w-4 h-4" />
            Criar Novo Simulado
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("saved")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeTab === "saved"
                ? "bg-[#EA731A] text-[#082446] shadow-sm"
                : "bg-white/10 text-slate-200 hover:bg-white/15"
            }`}
          >
            <FileText className="w-4 h-4" />
            Meus Simulados Salvos ({savedSimulados.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
              activeTab === "history"
                ? "bg-[#EA731A] text-[#082446] shadow-sm"
                : "bg-white/10 text-slate-200 hover:bg-white/15"
            }`}
          >
            <History className="w-4 h-4" />
            Histórico Concluído ({attemptsHistory.length})
          </button>
        </div>
              {(() => {
          const simTool = activeContext?.document_status?.tools?.find((t) => t.key === "simulados_edital");
          if (!simTool) return null;
          const st = simTool.availability_state || (simTool.available ? "available" : "awaiting_evidence");
          if (st === "available") return null;
          return (
            <div
              data-testid="simulados-readiness-notice"
              data-tool-state={st}
              data-tool-mode={simTool.mode || ""}
              className="mt-4 rounded-xl px-4 py-3 text-sm"
              style={{
                backgroundColor: st === "not_applicable" ? "rgba(255,255,255,0.12)" : "rgba(234,115,26,0.18)",
                border: "1px solid rgba(255,255,255,0.22)",
                color: "#FFFFFF",
              }}
            >
              {(() => {
                const reasonText = String(simTool.reason || "").trim();
                const prefix =
                  st === "not_applicable"
                    ? "Simulado objetivo fiel não aplicável a este certame: "
                    : st === "limited"
                      ? "Modo treino pedagógico: "
                      : "Aguardando evidência documental: ";
                const alreadyPrefixed =
                  st === "limited" &&
                  reasonText.toLowerCase().startsWith("modo treino pedagógico");
                return alreadyPrefixed ? (
                  <span>{reasonText}</span>
                ) : (
                  <>
                    <strong>{prefix}</strong>
                    {reasonText}
                  </>
                );
              })()}
            </div>
          );
        })()}
      </section>

      {loadingHub ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-navy dark:text-gold" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Carregando acervo de concursos, simulados salvos e histórico...
          </p>
        </div>
      ) : hubError ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/50 p-6 flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Erro ao carregar dados de simulados
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {hubError}
            </p>
            <button
              type="button"
              onClick={loadHubData}
              className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Tentar novamente
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* ABA 1: CRIAR NOVO SIMULADO */}
          {activeTab === "create" && (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-sm space-y-6">
              {partialErrors.exams && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-slate-800 dark:text-amber-100 flex items-center justify-between gap-3"
                >
                  <span>
                    {partialErrors.exams} Você ainda pode criar um simulado geral ou tentar atualizar.
                  </span>
                  <button type="button" onClick={loadHubData} className="font-bold underline shrink-0">
                    Tentar novamente
                  </button>
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  1. Escolha a Inteligência de Seleção
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Escolha entre ajuste automático ao seu desempenho ou
                  distribuição clássica de prova.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!canAdaptive) {
                        openUpgradeModal({ feature: "adaptive_simulated_exams" });
                        return;
                      }
                      setMode("adaptive");
                    }}
                    className={`p-5 rounded-2xl border text-left transition relative ${
                      mode === "adaptive"
                        ? "border-navy dark:border-gold bg-cream/70 dark:bg-slate-800 ring-2 ring-navy/20 dark:ring-gold/30"
                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-navy text-gold text-[11px] font-extrabold uppercase">
                        <Sparkles className="w-3.5 h-3.5" />
                        Recomendado • IA
                      </span>
                      {!canAdaptive && <PlanLockBadge plan="SEMESTRAL" />}
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                      Simulado Inteligente (Foco nos seus pontos fracos)
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Prioriza automaticamente as disciplinas em que sua taxa de
                      acerto é menor e seleciona questões ainda inéditas para
                      maximizar seu ganho líquido de pontos.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode("standard")}
                    className={`p-5 rounded-2xl border text-left transition ${
                      mode === "standard"
                        ? "border-navy dark:border-gold bg-cream/70 dark:bg-slate-800 ring-2 ring-navy/20 dark:ring-gold/30"
                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold uppercase">
                        <Layers className="w-3.5 h-3.5" />
                        Simulado Personalizado
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                      Modo Padrão (Prova Geral Aleatória)
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Sorteia questões reais de forma uniforme dentro do
                      concurso e disciplina selecionados, simulando condições
                      tradicionais de prova objetiva.
                    </p>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
                  2. Parâmetros do Caderno de Prova
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="sim_exam_select"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Concurso de Referência
                    </label>
                    <select
                      id="sim_exam_select"
                      value={selectedExamId}
                      onChange={(e) => {
                        setSelectedExamId(e.target.value);
                        setSelectedDisciplineId("");
                      }}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                    >
                      <option value="">
                        Todos os concursos disponíveis no acervo
                      </option>
                      {examsSummary.map((ex, idx) => {
                        const id = ex.exam_id ?? ex.id ?? "";
                        const label =
                          ex.exam_title ??
                          ex.title ??
                          ex.name ??
                          `Concurso ${idx + 1}`;
                        const qCount =
                          ex.total_questions ?? ex.questions_count;
                        return (
                          <option key={`${id}-${idx}`} value={id}>
                            {label}
                            {qCount !== undefined ? ` (${qCount} questões)` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sim_disc_select"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Disciplina Específica (Opcional)
                    </label>
                    <select
                      id="sim_disc_select"
                      value={selectedDisciplineId}
                      onChange={(e) => setSelectedDisciplineId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                    >
                      <option value="">
                        Todas as disciplinas (Multidisciplinar)
                      </option>
                      {availableDisciplines.map((d, idx) => {
                        const id = d.discipline_id ?? d.id ?? "";
                        const name =
                          d.discipline_name ??
                          d.name ??
                          `Disciplina ${idx + 1}`;
                        const count =
                          d.questions_count ??
                          d.question_count ??
                          d.total_questions;
                        return (
                          <option key={`${id}-${idx}`} value={id}>
                            {name}
                            {count !== undefined ? ` (${count}q)` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sim_difficulty"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Nível de Dificuldade (Opcional)
                    </label>
                    <select
                      id="sim_difficulty"
                      value={difficultyLevel}
                      onChange={(e) => setDifficultyLevel(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                    >
                      <option value="">Misto (Fácil, Médio e Difícil)</option>
                      <option value="easy">Fácil (Fixação de Base)</option>
                      <option value="medium">Médio (Padrão Edital)</option>
                      <option value="hard">Difícil (Alta Complexidade)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sim_title"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Título do Caderno (Opcional)
                    </label>
                    <input
                      id="sim_title"
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Ex.: Simulado Diagnóstico Pós-Edital #1"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                    />
                  </div>
                </div>

                {/* Número de questões (5-60) e Duração */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <label
                        htmlFor="sim_q_count"
                        className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                      >
                        Número de Questões (5 a 60)
                      </label>
                      <span className="text-base font-extrabold text-navy dark:text-gold">
                        {totalQuestions} questões
                      </span>
                    </div>
                    <input
                      id="sim_q_count"
                      type="range"
                      min={5}
                      max={60}
                      step={5}
                      value={totalQuestions}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTotalQuestions(val);
                        setDurationMinutes(val * 3);
                      }}
                      className="w-full accent-[#082446]"
                    />
                    <div className="flex items-center gap-2 mt-2">
                      {[10, 20, 30, 40, 60].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setTotalQuestions(preset);
                            setDurationMinutes(preset * 3);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                            totalQuestions === preset
                              ? "bg-navy text-gold"
                              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {preset}q
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                    <label
                      htmlFor="sim_duration"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Duração da Prova (Minutos)
                    </label>
                    <input
                      id="sim_duration"
                      type="number"
                      min={10}
                      max={300}
                      step={5}
                      value={durationMinutes}
                      onChange={(e) =>
                        setDurationMinutes(Number(e.target.value))
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-base font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                      Ritmo sugerido: ~3 minutos por questão ({totalQuestions * 3}{" "}
                      min).
                    </p>
                  </div>
                </div>
              </div>

              {createError && (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">{createError}</p>
                    <p className="mt-1">
                      Você também pode gerar novas questões inéditas em{" "}
                      <Link href="/questoes" className="underline font-bold">
                        Banco de Questões
                      </Link>
                      .
                    </p>
                  </div>
                </div>
              )}

              {(() => {
                const simTool = activeContext?.document_status?.tools?.find(
                  (t) => t.key === "simulados_edital"
                );
                const simState =
                  simTool?.availability_state ||
                  (simTool ? (simTool.available ? "available" : "awaiting_evidence") : "available");
                const isSimBlocked =
                  simState === "awaiting_evidence" || simState === "not_applicable";
                const selectedExamObj = selectedExamId
                  ? examsSummary.find((ex) => (ex.exam_id ?? ex.id) === selectedExamId)
                  : undefined;
                const selectedDiscObj = selectedDisciplineId
                  ? availableDisciplines.find((d) => (d.discipline_id ?? d.id) === selectedDisciplineId)
                  : undefined;
                const availableQCount = selectedDiscObj
                  ? (selectedDiscObj.questions_count ?? selectedDiscObj.question_count ?? selectedDiscObj.total_questions ?? 0)
                  : selectedExamObj
                    ? (selectedExamObj.total_questions ?? selectedExamObj.questions_count ?? 0)
                    : examsSummary.reduce(
                        (acc, ex) => acc + (ex.total_questions ?? ex.questions_count ?? 0),
                        0
                      );
                const hasZeroQuestions = !loadingHub && availableQCount === 0;
                // MOY-RIP-001: acervo interno vazio NÃO bloqueia a criação. A MOY
                // buscará questões licenciadas (API das Questões) e, se necessário,
                // geração inédita validada por IA, sempre com proveniência explícita.
                const disableStart = creating || isSimBlocked;
                return (
                  <>
                    {!isSimBlocked && hasZeroQuestions && (
                      <div
                        data-testid="simulados-empty-bank-notice"
                        className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-slate-800 dark:text-amber-100 flex items-start gap-2.5"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-bold">
                            Nenhuma questão pronta no acervo interno para este filtro.
                          </p>
                          <p>
                            Ao gerar, a MOY aplicará a política MOY-RIP-001: buscará
                            questões licenciadas na API das Questões e, se ainda faltarem,
                            produzirá questões inéditas validadas por IA, identificando a
                            origem de cada uma. Se nenhuma fonte estiver disponível, você
                            verá uma mensagem clara para tentar novamente.
                          </p>
                        </div>
                      </div>
                    )}
                    {creating && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2.5"
                      >
                        <Loader2 className="w-4 h-4 animate-spin text-navy dark:text-gold shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-bold">Seu simulado está sendo preparado.</p>
                          <p>Estamos buscando questões compatíveis com o seu concurso.</p>
                          <p>Depois, validamos cada questão e o gabarito antes de entregar.</p>
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        disabled={disableStart}
                        onClick={() => handleCreateSimulado(false)}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
                      >
                        {creating ? "Preparando simulado..." : "Salvar para Depois"}
                      </button>
                      <button
                        type="button"
                        disabled={disableStart}
                        onClick={() => handleCreateSimulado(true)}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-navy text-white text-sm font-extrabold hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
                      >
                        {creating ? (
                          <Loader2 className="w-4 h-4 animate-spin text-gold" />
                        ) : (
                          <Play className="w-4 h-4 text-gold" />
                        )}
                        {isSimBlocked
                          ? "Indisponível até validação documental"
                          : creating
                            ? "Seu simulado está sendo preparado"
                            : "Gerar e Iniciar Simulado Agora"}
                      </button>
                    </div>
                  </>
                );
              })()}
            </section>
          )}

          {/* ABA 2: MEUS SIMULADOS SALVOS */}
          {activeTab === "saved" && (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Meus Simulados Salvos
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cadernos prontos para execução cronometrada imediata.
                  </p>
                </div>
              </div>

              {partialErrors.saved && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-3 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3"
                >
                  <span>{partialErrors.saved}</span>
                  <button
                    type="button"
                    onClick={loadHubData}
                    className="font-bold underline shrink-0"
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              {savedSimulados.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {savedSimulados.map((sim) => (
                    <div
                      key={sim.id}
                      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-cream dark:bg-slate-800 text-navy dark:text-gold">
                            {sim.mode === "adaptive"
                              ? "Inteligente"
                              : "Modo Padrão"}
                          </span>
                          <span className="text-xs text-slate-400">
                            {formatDatePtBr(sim.created_at)}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {sim.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {sim.total_questions} questões • Duração:{" "}
                          {sim.duration_minutes} min
                        </p>
                        {(() => {
                          const answered = Object.keys(sim.answers_draft ?? {}).length;
                          const elapsed = Number(sim.elapsed_seconds ?? 0);
                          if (answered === 0 && elapsed === 0) return null;
                          return (
                            <p className="text-xs font-semibold text-[#EA731A] mt-1.5">
                              {answered > 0
                                ? `Rascunho salvo: ${answered}/${sim.total_questions} respondidas`
                                : "Rascunho salvo"}
                              {elapsed > 0 ? ` • ${formatHumanDuration(elapsed)} decorridos` : ""}
                            </p>
                          );
                        })()}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-700">
                        {pendingDelete?.id === sim.id ? (
                          <div className="flex items-center gap-2 text-xs" role="alertdialog" aria-label="Confirmar exclusão">
                            <span className="text-slate-700 dark:text-slate-200 font-semibold">
                              Excluir este simulado?
                            </span>
                            <button
                              type="button"
                              disabled={deletingExamId === sim.id}
                              onClick={() => handleDeleteSimulado(sim.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold disabled:opacity-50"
                            >
                              {deletingExamId === sim.id ? "Excluindo..." : "Confirmar"}
                            </button>
                            <button
                              type="button"
                              disabled={deletingExamId === sim.id}
                              onClick={() => setPendingDelete(null)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={deletingExamId === sim.id}
                            onClick={() => setPendingDelete(sim)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-navy hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition"
                          >
                            {deletingExamId === sim.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Excluir
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={loadingExamId === sim.id}
                          onClick={() => startExamById(sim.id)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold hover:opacity-95 disabled:opacity-60 transition"
                        >
                          {loadingExamId === sim.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-gold" />
                          ) : (
                            <Play className="w-3.5 h-3.5 text-gold" />
                          )}
                          {Object.keys(sim.answers_draft ?? {}).length > 0 ? "Retomar Prova" : "Iniciar Prova"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Você ainda não possui simulados salvos
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                    Monte seu primeiro simulado personalizado ou inteligente
                    para treinar gestão de tempo real de prova.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("create")}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-white text-xs font-bold"
                  >
                    <Plus className="w-4 h-4 text-gold" />
                    Criar Novo Simulado
                  </button>
                </div>
              )}
            </section>
          )}

          {/* ABA 3: HISTÓRICO DE SIMULADOS CONCLUÍDOS */}
          {activeTab === "history" && (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Histórico de Simulados Concluídos
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Registro auditável de todas as provas finalizadas na sua
                    conta.
                  </p>
                </div>
                <Link
                  href="/desempenho"
                  className="inline-flex items-center gap-1 text-xs font-bold text-navy dark:text-gold hover:underline"
                >
                  Ver evolução consolidada <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {(partialErrors.history || historyActionError) && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-3 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3"
                >
                  <span>{historyActionError || partialErrors.history}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryActionError(null);
                      loadHubData();
                    }}
                    className="font-bold underline shrink-0"
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              {attemptsHistory.length > 0 ? (
                <div className="space-y-3">
                  {attemptsHistory.map((att, idx) => {
                    const id = att.attempt_id ?? att.id ?? String(idx);
                    const title =
                      att.simulated_title ??
                      att.title ??
                      `Simulado #${attemptsHistory.length - idx}`;
                    const score = Number(att.total_score ?? 0);
                    const dateStr = formatDatePtBr(
                      att.completed_at ?? att.submitted_at ?? att.created_at
                    );

                    return (
                      <div
                        key={id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Concluído em {dateStr} • Tempo:{" "}
                            {formatHumanDuration(att.time_spent_seconds)}
                          </p>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <span className="block text-xs text-slate-500 dark:text-slate-400">
                              Acertos: {att.correct_count}/{att.total_questions}
                            </span>
                            <span
                              className={`text-lg font-extrabold ${
                                score >= 75
                                  ? "text-emerald"
                                  : score >= 55
                                  ? "text-amber-600 dark:text-gold"
                                  : "text-navy"
                              }`}
                            >
                              {score.toFixed(1)}%
                            </span>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <button
                              type="button"
                              disabled={reviewingAttemptId === id}
                              onClick={() => handleReviewAttempt(att)}
                              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-navy dark:text-gold text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition"
                            >
                              {reviewingAttemptId === id ? "Abrindo..." : "Revisar questões"}
                            </button>
                            {att.simulated_exam_id && (
                              <button
                                type="button"
                                disabled={retryingAttemptId === id}
                                onClick={() => handleRetryFromHistory(att)}
                                className="px-3 py-2 rounded-xl bg-cream dark:bg-slate-800 text-navy dark:text-gold text-xs font-bold hover:opacity-90 disabled:opacity-60 transition"
                              >
                                {retryingAttemptId === id ? "Preparando..." : "Refazer"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Nenhum simulado concluído até o momento
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                    Ao finalizar qualquer simulado, sua nota percentual, tempo de
                    prova e evolução ficarão registrados aqui.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("create")}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-white text-xs font-bold"
                  >
                    <Play className="w-4 h-4 text-gold" />
                    Iniciar Primeiro Simulado
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {historyReview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Revisão de questões do simulado"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-3xl max-h-[86vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 md:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {historyReview.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Nota: {historyReview.total_score.toFixed(1)}% • Acertos:{" "}
                  {historyReview.correct_count}/{historyReview.total_questions} • Tempo:{" "}
                  {formatHumanDuration(historyReview.time_spent_seconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryReview(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <XCircle className="w-4 h-4" />
                Fechar
              </button>
            </div>

            {historyReview.review_items.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Esta tentativa não possui questões revisáveis registradas.
              </p>
            ) : (
              <div className="space-y-4">
                {historyReview.review_items.map((item, index) => (
                  <div
                    key={item.question_id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        Questão {index + 1} {item.discipline_name ? `• ${item.discipline_name}` : ""}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                          item.is_correct
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {item.is_correct ? "Acertou" : "Errou"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                      {item.statement}
                    </p>
                    <div className="mt-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                      <p>
                        <strong>Sua resposta:</strong> {item.selected_option || "Não respondida"}
                      </p>
                      <p>
                        <strong>Gabarito:</strong> {item.correct_option}
                      </p>
                      {item.justification && (
                        <p className="mt-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                          <strong>Comentário:</strong> {item.justification}
                        </p>
                      )}
                      {item.source_reference && (
                        <p className="text-slate-500 dark:text-slate-400">
                          Fonte: {item.source_reference}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
