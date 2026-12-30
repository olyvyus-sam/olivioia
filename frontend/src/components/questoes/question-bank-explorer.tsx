"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";

interface QuestionOption {
  letter: string;
  text: string;
}

interface SearchQuestionItem {
  id: string;
  statement: string;
  options: QuestionOption[];
  difficulty_level?: string;
  question_type?: string;
  cognitive_skill?: string;
  is_ai_generated?: boolean;
  official_exam_name?: string;
  discipline_name?: string;
  exam_title?: string;
  attempt_status?: "unanswered" | "correct" | "wrong" | string;
  recommended_for_you?: boolean;
}

interface QuestionSearchResponse {
  total: number;
  skip: number;
  limit: number;
  items: SearchQuestionItem[];
}

interface AttemptResponse {
  is_correct: boolean;
  selected_option: string;
  correct_option: string;
  justification: string;
  distractor_explanations?: Record<string, string>;
  source_reference?: string;
  time_spent_seconds: number;
}

interface DisciplineOption {
  id: string;
  name: string;
  count?: number;
}

interface ExamPropItem {
  id?: string;
  exam_id?: string;
  title?: string;
  exam_title?: string;
  name?: string;
  disciplines?: Array<{
    id?: string;
    discipline_id?: string;
    name?: string;
    discipline_name?: string;
    questions_count?: number;
    question_count?: number;
    total_questions?: number;
  }>;
}

function normalizeOptions(raw: unknown): QuestionOption[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item, idx) => {
      const fallback = String.fromCharCode(65 + idx);
      if (typeof item === "string") {
        return { letter: fallback, text: item };
      }
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        return {
          letter: String(
            obj.letter ?? obj.key ?? obj.id ?? fallback
          ).toUpperCase(),
          text: String(obj.text ?? obj.content ?? ""),
        };
      }
      return { letter: fallback, text: String(item) };
    });
  }
  if (typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(([k, v]) => ({
      letter: k.toUpperCase(),
      text: String(v ?? ""),
    }));
  }
  return [];
}

function formatDifficultyLabel(level?: string): string {
  if (!level) return "Médio";
  const lower = level.toLowerCase();
  if (lower === "easy" || lower === "facil" || lower === "fácil") return "Fácil";
  if (lower === "hard" || lower === "dificil" || lower === "difícil")
    return "Difícil";
  if (lower === "medium" || lower === "medio" || lower === "médio")
    return "Médio";
  return level;
}

export function QuestionBankExplorer({
  exams = [],
}: {
  exams?: ExamPropItem[];
}) {
  const [fallbackExams, setFallbackExams] = useState<ExamPropItem[]>([]);

  // Filtros combinados
  const [searchInput, setSearchInput] = useState<string>("");
  const [appliedQuery, setAppliedQuery] = useState<string>("");
  const [examId, setExamId] = useState<string>("");
  const [disciplineId, setDisciplineId] = useState<string>("");
  const [difficultyLevel, setDifficultyLevel] = useState<string>("");
  const [questionType, setQuestionType] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "unanswered" | "wrong"
  >("all");
  const [sortBy, setSortBy] = useState<
    "recommended" | "recent" | "difficulty_desc"
  >("recommended");

  // Paginação
  const [skip, setSkip] = useState<number>(0);
  const [limit, setLimit] = useState<number>(10);

  // Resultados
  const [questions, setQuestions] = useState<SearchQuestionItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Estado de resolução inline por questão
  const [selectedChoices, setSelectedChoices] = useState<
    Record<string, string>
  >({});
  const [interactionStartMs, setInteractionStartMs] = useState<
    Record<string, number>
  >({});
  const [submittingIds, setSubmittingIds] = useState<Record<string, boolean>>(
    {}
  );
  const [attemptResults, setAttemptResults] = useState<
    Record<string, AttemptResponse>
  >({});
  const [attemptErrors, setAttemptErrors] = useState<Record<string, string>>(
    {}
  );

  // Carrega resumo de concursos caso a prop `exams` venha vazia
  useEffect(() => {
    if (exams && exams.length > 0) return;
    let active = true;
    fetchApi("/questions/exams-summary")
      .then((res: unknown) => {
        if (!active || !res) return;
        const parsed = Array.isArray(res)
          ? (res as ExamPropItem[])
          : ((res as { exams?: ExamPropItem[]; items?: ExamPropItem[] }).exams ??
              (res as { items?: ExamPropItem[] }).items ??
              []);
        setFallbackExams(parsed);
      })
      .catch(() => {
        // Silencioso: usa filtros gerais caso falhe
      });
    return () => {
      active = false;
    };
  }, [exams]);

  const effectiveExams: ExamPropItem[] = useMemo(
    () => (exams && exams.length > 0 ? (exams as ExamPropItem[]) : fallbackExams),
    [exams, fallbackExams]
  );

  const availableDisciplines: DisciplineOption[] = useMemo(() => {
    const map = new Map<string, DisciplineOption>();
    const targetExams = examId
      ? effectiveExams.filter((ex) => (ex.exam_id ?? ex.id) === examId)
      : effectiveExams;

    targetExams.forEach((ex) => {
      (ex.disciplines ?? []).forEach((d) => {
        const id = d.discipline_id ?? d.id;
        const name = d.discipline_name ?? d.name;
        const count =
          d.questions_count ?? d.question_count ?? d.total_questions;
        if (id && name && !map.has(id)) {
          map.set(id, { id, name, count });
        }
      });
    });

    return Array.from(map.values());
  }, [effectiveExams, examId]);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (appliedQuery.trim()) params.set("q", appliedQuery.trim());
      if (examId) params.set("exam_id", examId);
      if (disciplineId) params.set("discipline_id", disciplineId);
      if (difficultyLevel) params.set("difficulty_level", difficultyLevel);
      if (questionType) params.set("question_type", questionType);
      params.set("status_filter", statusFilter);
      params.set("sort_by", sortBy);
      params.set("skip", String(skip));
      params.set("limit", String(limit));

      const raw = (await fetchApi(
        `/questions/search?${params.toString()}`
      )) as QuestionSearchResponse | SearchQuestionItem[];

      if (Array.isArray(raw)) {
        setQuestions(
          raw.map((q) => ({ ...q, options: normalizeOptions(q.options) }))
        );
        setTotal(raw.length);
      } else {
        const items = (raw.items ?? []).map((q) => ({
          ...q,
          options: normalizeOptions(q.options),
        }));
        setQuestions(items);
        setTotal(typeof raw.total === "number" ? raw.total : items.length);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível pesquisar no banco de questões."
      );
    } finally {
      setLoading(false);
    }
  }, [
    appliedQuery,
    examId,
    disciplineId,
    difficultyLevel,
    questionType,
    statusFilter,
    sortBy,
    skip,
    limit,
  ]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSkip(0);
    setAppliedQuery(searchInput);
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setAppliedQuery("");
    setExamId("");
    setDisciplineId("");
    setDifficultyLevel("");
    setQuestionType("");
    setStatusFilter("all");
    setSortBy("recommended");
    setSkip(0);
  };

  const handleSelectOption = (questionId: string, letter: string) => {
    if (attemptResults[questionId]) return;
    setInteractionStartMs((prev) =>
      prev[questionId] ? prev : { ...prev, [questionId]: Date.now() }
    );
    setSelectedChoices((prev) => ({
      ...prev,
      [questionId]: letter,
    }));
  };

  const handleSubmitAttempt = async (questionId: string) => {
    const selected = selectedChoices[questionId];
    if (!selected || submittingIds[questionId]) return;

    const startedAt = interactionStartMs[questionId] ?? Date.now() - 12000;
    const elapsedSec = Math.max(
      1,
      Math.min(600, Math.round((Date.now() - startedAt) / 1000))
    );

    setSubmittingIds((prev) => ({ ...prev, [questionId]: true }));
    setAttemptErrors((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });

    try {
      const result = (await fetchApi(`/questions/${questionId}/attempt`, {
        method: "POST",
        body: JSON.stringify({
          selected_option: selected,
          time_spent_seconds: elapsedSec,
        }),
      })) as AttemptResponse;

      setAttemptResults((prev) => ({
        ...prev,
        [questionId]: result,
      }));

      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? { ...q, attempt_status: result.is_correct ? "correct" : "wrong" }
            : q
        )
      );
    } catch (err: unknown) {
      setAttemptErrors((prev) => ({
        ...prev,
        [questionId]:
          err instanceof Error
            ? err.message
            : "Erro ao registrar sua resposta.",
      }));
    } finally {
      setSubmittingIds((prev) => ({ ...prev, [questionId]: false }));
    }
  };

  const currentPage = Math.floor(skip / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6">
      {/* Painel de Busca Multi-Filtro */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Filter className="w-5 h-5 text-navy dark:text-[#EA731A]" />
              Explorar Acervo de Questões (Multi-Filtro)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Combine palavras-chave, concurso, disciplina, status de resolução e
              recomendação inteligente.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] text-xs font-extrabold self-start sm:self-auto">
            <Target className="w-3.5 h-3.5" />
            {total.toLocaleString("pt-BR")} questões encontradas
          </span>
        </div>

        {/* Barra de Busca por Palavra-Chave */}
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Pesquisar por tema, instituto jurídico, artigo, palavra-chave do enunciado..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-bold hover:opacity-95 transition shrink-0"
          >
            <Search className="w-4 h-4 text-[#EA731A]" />
            Buscar
          </button>
        </form>

        {/* Seletores Combinados */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {/* Concurso */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Concurso
            </label>
            <select
              value={examId}
              onChange={(e) => {
                setExamId(e.target.value);
                setDisciplineId("");
                setSkip(0);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="">Todos os concursos</option>
              {effectiveExams.map((ex, idx) => {
                const id = ex.exam_id ?? ex.id ?? "";
                const label =
                  ex.exam_title ?? ex.title ?? ex.name ?? `Concurso ${idx + 1}`;
                return (
                  <option key={`${id}-${idx}`} value={id}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Disciplina */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Disciplina
            </label>
            <select
              value={disciplineId}
              onChange={(e) => {
                setDisciplineId(e.target.value);
                setSkip(0);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="">Todas as disciplinas</option>
              {availableDisciplines.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                  {d.count !== undefined ? ` (${d.count})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Dificuldade */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Dificuldade
            </label>
            <select
              value={difficultyLevel}
              onChange={(e) => {
                setDifficultyLevel(e.target.value);
                setSkip(0);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="">Todas</option>
              <option value="easy">Fácil</option>
              <option value="medium">Médio</option>
              <option value="hard">Difícil</option>
            </select>
          </div>

          {/* Tipo de Questão */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Formato
            </label>
            <select
              value={questionType}
              onChange={(e) => {
                setQuestionType(e.target.value);
                setSkip(0);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="">Todos os formatos</option>
              <option value="multiple_choice">Múltipla Escolha</option>
              <option value="true_false">Certo / Errado</option>
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Status de Resolução
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(
                  e.target.value as "all" | "unanswered" | "wrong"
                );
                setSkip(0);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="all">Todas do acervo</option>
              <option value="unanswered">Inéditas (Não respondidas)</option>
              <option value="wrong">Que errei anteriormente</option>
            </select>
          </div>

          {/* Ordenação */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Ordenar por
            </label>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(
                  e.target.value as
                    | "recommended"
                    | "recent"
                    | "difficulty_desc"
                );
                setSkip(0);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              <option value="recommended">Recomendadas IA (Lacunas)</option>
              <option value="recent">Mais recentes</option>
              <option value="difficulty_desc">Maior dificuldade</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <span>Itens por página:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setSkip(0);
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-navy dark:text-[#EA731A] hover:underline"
          >
            Limpar todos os filtros
          </button>
        </div>
      </section>

      {/* Lista de Questões e Resolução Inline */}
      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-navy dark:text-[#EA731A]" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Consultando banco de questões...
          </p>
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/50 p-6 flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Falha ao consultar o acervo
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {error}
            </p>
            <button
              type="button"
              onClick={fetchQuestions}
              className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Tentar novamente
            </button>
          </div>
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Nenhuma questão encontrada para a combinação atual de filtros
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Experimente ampliar os filtros, remover termos específicos ou limpar
            a seleção de status para explorar todo o acervo.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold"
          >
            Mostrar Todo o Acervo
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {questions.map((q, idx) => {
            const selected = selectedChoices[q.id];
            const result = attemptResults[q.id];
            const isSubmitting = Boolean(submittingIds[q.id]);
            const errMsg = attemptErrors[q.id];
            const distractorEntries = Object.entries(
              result?.distractor_explanations ?? {}
            ).filter(([, text]) => Boolean(text));

            return (
              <article
                key={q.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 shadow-sm space-y-4"
              >
                {/* Metadados da Questão */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-navy text-[#EA731A] text-xs font-extrabold">
                      #{skip + idx + 1}
                    </span>
                    {q.recommended_for_you && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs font-bold">
                        <Sparkles className="w-3 h-3" />
                        Recomendada para Você
                      </span>
                    )}
                    {q.discipline_name && (
                      <span className="px-2.5 py-1 rounded-lg bg-cream dark:bg-slate-800 text-navy dark:text-slate-200 text-xs font-semibold">
                        {q.discipline_name}
                      </span>
                    )}
                    {q.exam_title && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {q.exam_title}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                      {formatDifficultyLabel(q.difficulty_level)}
                    </span>
                    {q.attempt_status === "correct" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                        Já acertada
                      </span>
                    )}
                    {q.attempt_status === "wrong" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                        Pendente de superação
                      </span>
                    )}
                  </div>
                </div>

                {/* Enunciado */}
                <div className="text-sm md:text-base text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                  {q.statement}
                </div>

                {/* Opções */}
                <div className="space-y-2.5">
                  {q.options.map((opt) => {
                    const isPicked = selected === opt.letter;
                    const isCorrectOption =
                      result && result.correct_option === opt.letter;
                    const isWrongPicked =
                      result &&
                      result.selected_option === opt.letter &&
                      !result.is_correct;

                    let cardClass =
                      "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50";
                    let badgeClass =
                      "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300";

                    if (result) {
                      if (isCorrectOption) {
                        cardClass =
                          "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30";
                        badgeClass = "bg-[#1CA45D] text-white";
                      } else if (isWrongPicked) {
                        cardClass =
                          "border-rose-500 bg-rose-50/70 dark:bg-rose-950/30";
                        badgeClass = "bg-rose-600 text-white";
                      } else {
                        cardClass =
                          "border-slate-200 dark:border-slate-800 opacity-75";
                      }
                    } else if (isPicked) {
                      cardClass =
                        "border-navy dark:border-[#EA731A]/35 bg-cream/70 dark:bg-slate-800 ring-2 ring-navy/20 dark:ring-gold/30";
                      badgeClass = "bg-navy text-[#EA731A]";
                    }

                    return (
                      <button
                        key={opt.letter}
                        type="button"
                        disabled={Boolean(result)}
                        onClick={() => handleSelectOption(q.id, opt.letter)}
                        className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 ${cardClass}`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${badgeClass}`}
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

                {errMsg && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300">
                    {errMsg}
                  </div>
                )}

                {/* Botão Responder ou Gabarito Comentado Inline */}
                {!result ? (
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-slate-400">
                      {q.official_exam_name
                        ? `Referência: ${q.official_exam_name}`
                        : "Selecione uma alternativa para conferir o gabarito comentado"}
                    </span>
                    <button
                      type="button"
                      disabled={!selected || isSubmitting}
                      onClick={() => handleSubmitAttempt(q.id)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-xs font-extrabold hover:opacity-95 disabled:opacity-45 transition"
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#EA731A]" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#EA731A]" />
                      )}
                      Responder Questão
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div
                      className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                        result.is_correct
                          ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60"
                          : "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {result.is_correct ? (
                          <CheckCircle2 className="w-5 h-5 text-[#1CA45D]" />
                        ) : (
                          <XCircle className="w-5 h-5 text-rose-600" />
                        )}
                        <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                          {result.is_correct
                            ? "Excelente! Resposta Correta."
                            : `Resposta incorreta. O gabarito oficial é a alternativa ${result.correct_option}.`}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Tempo registrado: {result.time_spent_seconds}s
                      </span>
                    </div>

                    {/* Justificativa do Gabarito */}
                    {result.justification && (
                      <div className="p-4 rounded-xl bg-cream/60 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy dark:text-[#EA731A] mb-1.5">
                          Gabarito Comentado
                        </h4>
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                          {result.justification}
                        </p>
                      </div>
                    )}

                    {/* Explicações dos Distratores */}
                    {distractorEntries.length > 0 && (
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                          Análise das Alternativas
                        </h4>
                        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          {distractorEntries.map(([letter, explanation]) => (
                            <li key={letter} className="leading-relaxed">
                              <strong className="text-navy dark:text-[#EA731A]">
                                ({letter.toUpperCase()})
                              </strong>{" "}
                              {explanation}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Fonte & Ações Rápidas */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                      <span className="text-slate-500 dark:text-slate-400">
                        <strong>Fonte:</strong>{" "}
                        {result.source_reference ||
                          q.official_exam_name ||
                          q.exam_title ||
                          "Acervo Oficial MOY"}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {!result.is_correct && (
                          <Link
                            href="/caderno-erros"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] font-bold hover:opacity-90 transition"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Revisar no Caderno de Erros
                          </Link>
                        )}
                        <Link
                          href="/vade-mecum"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold hover:opacity-90 transition"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          Vade Mecum
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {/* Controles de Paginação */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Exibindo <strong>{skip + 1}</strong>–
              <strong>{Math.min(skip + questions.length, total)}</strong> de{" "}
              <strong>{total}</strong> questões (Página {currentPage} de{" "}
              {totalPages})
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={skip === 0}
                onClick={() => setSkip((prev) => Math.max(0, prev - limit))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </button>
              <button
                type="button"
                disabled={skip + limit >= total}
                onClick={() => setSkip((prev) => prev + limit)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-bold hover:opacity-95 disabled:opacity-40 transition"
              >
                Próxima
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
