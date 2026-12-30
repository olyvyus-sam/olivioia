"use client";
import { subscriberStyles } from "@/components/subscriber";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import { PlanLockBadge, useEntitlements } from "@/contexts/entitlements-context";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  FileText,
  Filter,
  Flame,
  Info,
  Layers,
  Loader2,
  Printer,
  RefreshCw,
  Scale,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";

interface ScorePrediction {
  predicted_score: number | null;
  confidence_low?: number | null;
  confidence_high?: number | null;
  confidence_level?: string | null;
  sample_size?: number;
  methodology?: string;
  model_limitations?: string[];
}

interface DailyEvolutionPoint {
  date: string;
  questions_answered?: number;
  questions_count?: number;
  total?: number;
  count?: number;
  correct?: number;
  correct_count?: number;
  correct_answers?: number;
  accuracy?: number;
  accuracy_rate?: number;
}

interface DisciplinePerformance {
  discipline_id?: string;
  discipline_name?: string;
  name?: string;
  total_attempts?: number;
  questions_answered?: number;
  total?: number;
  correct_attempts?: number;
  correct?: number;
  accuracy?: number;
  accuracy_rate?: number;
}

interface WeakTopic {
  topic_id?: string;
  topic_name?: string;
  name?: string;
  discipline_id?: string;
  discipline_name?: string;
  accuracy?: number;
  accuracy_rate?: number;
  attempts?: number;
  total_attempts?: number;
  error_count?: number;
  priority?: string;
}

interface StudyRecommendationObj {
  title?: string;
  description?: string;
  message?: string;
  action_url?: string;
  route?: string;
  action_label?: string;
  priority?: string;
}

type StudyRecommendation = string | StudyRecommendationObj;

interface AnalyticsDashboardData {
  total_questions_answered?: number;
  total_attempts?: number;
  overall_accuracy?: number;
  overall_accuracy_rate?: number;
  global_accuracy?: number;
  current_streak_days?: number;
  best_streak_days?: number;
  simulated_exams_completed?: number;
  average_simulated_score?: number | null;
  fsrs_retention_estimate?: number | null;
  retention_estimate?: number | null;
  average_stability_days?: number | null;
  flashcards_due_count?: number;
  flashcards_total_count?: number;
  answered_today?: number;
  questions_answered_today?: number;
  reviewed_flashcards_today?: number;
  flashcards_reviewed_today?: number;
  daily_questions_goal?: number;
  daily_flashcards_goal?: number;
  score_prediction?: ScorePrediction | null;
  score_prediction_locked?: boolean;
  daily_evolution?: DailyEvolutionPoint[];
  disciplines_performance?: DisciplinePerformance[];
  weak_topics?: WeakTopic[];
  recommendations?: StudyRecommendation[];
}

interface UserPreferencesData {
  daily_questions_goal?: number;
  daily_flashcards_goal?: number;
  hours_per_day?: number;
  preferred_study_mode?: string;
  target_exam_date?: string | null;
  theme?: string;
}

function normalizePercent(
  value: number | null | undefined,
  treatUnitRatioAsPercent = false
): number {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 0;
  }
  const num = Number(value);
  if (treatUnitRatioAsPercent && num > 0 && num <= 1) {
    return Math.min(100, Math.max(0, Number((num * 100).toFixed(1))));
  }
  return Math.min(100, Math.max(0, Number(num.toFixed(1))));
}

function formatShortDate(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.split("T")[0].split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return isoDate;
}

export default function DesempenhoPage() {
  const [analytics, setAnalytics] = useState<AnalyticsDashboardData | null>(
    null
  );
  const [preferences, setPreferences] = useState<UserPreferencesData | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, prefsRes] = await Promise.allSettled([
        fetchApi("/analytics/dashboard"),
        fetchApi("/users/me/preferences"),
      ]);

      if (analyticsRes.status === "rejected") {
        const reason = analyticsRes.reason;
        throw new Error(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar os indicadores de desempenho."
        );
      }

      setAnalytics((analyticsRes.value ?? {}) as AnalyticsDashboardData);

      if (prefsRes.status === "fulfilled" && prefsRes.value) {
        setPreferences(prefsRes.value as UserPreferencesData);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao carregar o painel analítico. Tente novamente."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalAnswered =
    analytics?.total_questions_answered ?? analytics?.total_attempts ?? 0;
  const overallAccuracy = normalizePercent(
    analytics?.overall_accuracy ??
      analytics?.overall_accuracy_rate ??
      analytics?.global_accuracy ??
      0
  );
  const currentStreak = analytics?.current_streak_days ?? 0;
  const bestStreak = analytics?.best_streak_days ?? 0;
  const simuladosCompleted = analytics?.simulated_exams_completed ?? 0;
  const avgSimuladoScore =
    analytics?.average_simulated_score !== null &&
    analytics?.average_simulated_score !== undefined
      ? normalizePercent(analytics.average_simulated_score)
      : null;

  const rawRetention =
    analytics?.fsrs_retention_estimate ?? analytics?.retention_estimate ?? null;
  const fsrsRetention =
    rawRetention !== null && rawRetention !== undefined
      ? normalizePercent(rawRetention, true)
      : null;
  const flashcardsDue = analytics?.flashcards_due_count ?? 0;
  const flashcardsTotal = analytics?.flashcards_total_count ?? 0;

  const answeredToday =
    analytics?.answered_today ?? analytics?.questions_answered_today ?? 0;
  const dailyQuestionsGoal = Math.max(
    1,
    preferences?.daily_questions_goal ?? analytics?.daily_questions_goal ?? 20
  );
  const questionsGoalPct = Math.min(
    100,
    Math.round((answeredToday / dailyQuestionsGoal) * 100)
  );

  const reviewedToday =
    analytics?.reviewed_flashcards_today ??
    analytics?.flashcards_reviewed_today ??
    0;
  const dailyFlashcardsGoal = Math.max(
    1,
    preferences?.daily_flashcards_goal ?? analytics?.daily_flashcards_goal ?? 15
  );
  const flashcardsGoalPct = Math.min(
    100,
    Math.round((reviewedToday / dailyFlashcardsGoal) * 100)
  );

  const dailyEvolution = useMemo(
    () => analytics?.daily_evolution ?? [],
    [analytics?.daily_evolution]
  );

  const maxDailyVolume = useMemo(() => {
    if (!dailyEvolution.length) return 1;
    const maxVal = Math.max(
      ...dailyEvolution.map(
        (d) =>
          d.questions_answered ??
          d.questions_count ??
          d.total ??
          d.count ??
          0
      )
    );
    return maxVal > 0 ? maxVal : 1;
  }, [dailyEvolution]);

  const disciplines = useMemo(
    () => analytics?.disciplines_performance ?? [],
    [analytics?.disciplines_performance]
  );

  const filteredDisciplines = useMemo(() => {
    if (selectedDiscipline === "all") return disciplines;
    return disciplines.filter((d) => {
      const label = d.discipline_name || d.name || "";
      const key = d.discipline_id || label;
      return key === selectedDiscipline || label === selectedDiscipline;
    });
  }, [disciplines, selectedDiscipline]);

  const weakTopics = useMemo(
    () => analytics?.weak_topics ?? [],
    [analytics?.weak_topics]
  );

  const recommendations = useMemo(
    () => analytics?.recommendations ?? [],
    [analytics?.recommendations]
  );

  const { hasFeature, openUpgradeModal } = useEntitlements();
  const canPredict = hasFeature("score_prediction_pdf") && !analytics?.score_prediction_locked;
  const prediction = canPredict ? (analytics?.score_prediction ?? null) : null;

  const handlePrint = () => {
    if (!canPredict) {
      openUpgradeModal({ feature: "score_prediction_pdf" });
      return;
    }
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  if (loading) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center gap-4 p-6">
        <div className="w-14 h-14 rounded-2xl bg-navy text-[#EA731A] flex items-center justify-center shadow-md">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
        <div className="text-center">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Atualizando seu desempenho...
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Organizando seu histórico de questões, simulados e revisões de flashcards.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto my-10 p-6 md:p-8 rounded-2xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Não foi possível carregar seu painel de desempenho
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {error}
            </p>
            <button
              type="button"
              onClick={loadData}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold hover:opacity-95 transition"
            >
              <RefreshCw className="w-4 h-4" />
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full space-y-5 pb-10 print:space-y-4`}>
      {/* Cabeçalho Institucional Navy & Gold */}
      <section className="rounded-2xl bg-white text-[#082446] border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)] relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 text-xs font-semibold uppercase tracking-wider mb-3">
              <BarChart3 className="w-3.5 h-3.5" />
              Seu Progresso • MOY
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight text-[#082446]">
              Meu Desempenho
            </h1>
            <p className="text-xs sm:text-sm text-[#082446]/70 mt-1.5 max-w-2xl leading-relaxed">
              Acompanhe sua evolução com base nas questões resolvidas, simulados e revisões de flashcards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF8F3] hover:bg-[#F4F1E8] text-[#082446] text-sm font-semibold transition border border-[#082446]/15 min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              Atualizar Dados
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#caa558] text-[#082446] text-sm font-bold transition shadow-sm"
            >
              <Printer className="w-4 h-4" />
              Imprimir / Exportar Relatório PDF
            </button>
          </div>
        </div>
      </section>

      {/* KPIs Principais Reais */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Questões Respondidas
            </span>
            <div className="w-9 h-9 rounded-xl bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-3">
            {totalAnswered.toLocaleString("pt-BR")}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Hoje:{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {answeredToday}
            </strong>{" "}
            resolvidas
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Taxa de Acerto Global
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-3">
            {totalAnswered > 0 ? `${overallAccuracy.toFixed(1)}%` : "—"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {totalAnswered > 0
              ? overallAccuracy >= 75
                ? "Faixa competitiva de aprovação"
                : overallAccuracy >= 60
                ? "Em consolidação consistente"
                : "Priorize revisão de base e erros"
              : "Resolva questões para aferir"}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Sequência de Estudos
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-[#EA731A] flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-3">
            {currentStreak} {currentStreak === 1 ? "dia" : "dias"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Recorde pessoal:{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {bestStreak} {bestStreak === 1 ? "dia" : "dias"}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Simulados Concluídos
            </span>
            <div className="w-9 h-9 rounded-xl bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-3">
            {simuladosCompleted}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Média:{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {simuladosCompleted > 0 && avgSimuladoScore !== null
                ? `${avgSimuladoScore.toFixed(1)}%`
                : "Sem nota ainda"}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Fixação nos Flashcards
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#082446]/10 dark:bg-emerald-950/40 text-[#1CA45D] dark:text-emerald-400 flex items-center justify-center">
              <Brain className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-3">
            {fsrsRetention !== null && flashcardsTotal > 0
              ? `${fsrsRetention.toFixed(1)}%`
              : "—"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Para revisar:{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {flashcardsDue}
            </strong>{" "}
            de {flashcardsTotal} flashcards
          </p>
        </div>
      </section>

      {/* Metas Diárias Individuais & Previsão Estatística */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Metas Diárias Individuais */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald" />
                  Metas Diárias Individuais
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Ritmo diário configurado para manter constância até a prova.
                </p>
              </div>
              <Link
                href="/perfil"
                className="print:hidden inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] hover:opacity-90 transition"
              >
                <Settings className="w-3.5 h-3.5" />
                Ajustar em Perfil
              </Link>
            </div>

            <div className="space-y-5 mt-5">
              {/* Meta de Questões */}
              <div>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Questões Resolvidas Hoje
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {answeredToday} / {dailyQuestionsGoal}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      ({questionsGoalPct}%)
                    </span>
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${questionsGoalPct}%`,
                      backgroundColor:
                        questionsGoalPct >= 100 ? "#EA731A" : "#082446",
                    }}
                  />
                </div>
              </div>

              {/* Meta de Flashcards */}
              <div>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Flashcards Revisados Hoje
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {reviewedToday} / {dailyFlashcardsGoal}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      ({flashcardsGoalPct}%)
                    </span>
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${flashcardsGoalPct}%`,
                      backgroundColor:
                        flashcardsGoalPct >= 100 ? "#EA731A" : "#EA731A",
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 print:hidden">
            <span>
              {questionsGoalPct >= 100 && flashcardsGoalPct >= 100
                ? "Parabéns! Você concluiu 100% das metas de hoje."
                : "Complete suas metas diárias para fortalecer sua retenção."}
            </span>
            <Link
              href="/questoes"
              className="font-semibold text-navy dark:text-[#EA731A] inline-flex items-center gap-1 hover:underline"
            >
              Praticar agora <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Previsão de Desempenho */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-navy dark:text-[#EA731A]" />
                Previsão de Desempenho
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Estimativa baseada no seu histórico de acertos, com faixa estimada de
                desempenho e critérios transparentes.
              </p>
            </div>
            {prediction?.confidence_level && (
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] border border-slate-200 dark:border-slate-700">
                Confiança: {prediction.confidence_level}
              </span>
            )}
          </div>

          {!canPredict ? (
            <div className="p-5 rounded-xl border border-dashed border-amber-400/60 bg-cream/50 dark:bg-slate-800/50 text-center space-y-3">
              <div className="flex justify-center">
                <PlanLockBadge plan="ANUAL" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Previsão de Desempenho e Relatório em PDF
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Acompanhe sua faixa estimada de desempenho para a prova e baixe relatórios completos de evolução em PDF no Plano Anual.
              </p>
              <button
                type="button"
                onClick={() => openUpgradeModal({ feature: "score_prediction_pdf" })}
                className="px-4 py-2 rounded-xl bg-navy text-[#EA731A] text-xs font-extrabold hover:opacity-95"
              >
                Desbloquear no Plano Anual
              </button>
            </div>
          ) : prediction &&
          prediction.predicted_score !== null &&
          prediction.predicted_score !== undefined ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-cream/60 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
                    Nota Projetada
                  </span>
                  <p className="text-3xl font-extrabold text-navy dark:text-[#EA731A] mt-1">
                    {normalizePercent(prediction.predicted_score).toFixed(1)}%
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
                    Faixa Estimada de Desempenho (Mín. — Máx.)
                  </span>
                  <p className="text-xl font-bold text-slate-800 dark:text-slate-100 mt-1">
                    [
                    {normalizePercent(
                      prediction.confidence_low ?? prediction.predicted_score
                    ).toFixed(1)}
                    % —{" "}
                    {normalizePercent(
                      prediction.confidence_high ?? prediction.predicted_score
                    ).toFixed(1)}
                    %]
                  </p>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 mt-2 relative overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#082446]"
                      style={{
                        marginLeft: `${normalizePercent(
                          prediction.confidence_low ?? 0
                        )}%`,
                        width: `${Math.max(
                          4,
                          normalizePercent(prediction.confidence_high ?? 0) -
                            normalizePercent(prediction.confidence_low ?? 0)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {prediction.methodology && (
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
                  <strong className="text-slate-900 dark:text-slate-100">
                    Metodologia:
                  </strong>{" "}
                  {prediction.methodology}
                </div>
              )}

              {prediction.model_limitations &&
                prediction.model_limitations.length > 0 && (
                  <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 p-3.5">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5 mb-2">
                      <Info className="w-4 h-4 shrink-0" />
                      Como interpretar esta estimativa
                    </p>
                    <ul className="space-y-1 text-xs text-amber-900/90 dark:text-amber-200/90 list-disc pl-5">
                      {prediction.model_limitations.map((lim, idx) => (
                        <li key={idx}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 bg-slate-50/60 dark:bg-slate-800/30">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Amostra estatística em formação
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {prediction?.methodology ||
                  "Resolva pelo menos 15 questões ou conclua um simulado cronometrado para destravar a projeção estatística com intervalo de confiança real."}
              </p>
              {prediction?.model_limitations &&
                prediction.model_limitations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Limitações do Modelo:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400 list-disc pl-5">
                      {prediction.model_limitations.map((lim, idx) => (
                        <li key={idx}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}
              <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                <Link
                  href="/simulados"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:opacity-95 transition"
                >
                  Iniciar Simulado Adaptativo
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/questoes"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] text-xs font-semibold hover:opacity-90 transition"
                >
                  Resolver Questões
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Evolução dos Últimos 14 Dias */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-navy dark:text-[#EA731A]" />
              Evolução dos Últimos 14 Dias
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Volume diário de questões resolvidas e percentual de acerto por
              dia.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#EA731A] inline-block" />
              &ge; 70% acerto
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#EA731A] inline-block" />
              50–69%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#082446] inline-block" />
              &lt; 50%
            </span>
          </div>
        </div>

        {dailyEvolution.length > 0 &&
        dailyEvolution.some(
          (d) =>
            (d.questions_answered ??
              d.questions_count ??
              d.total ??
              d.count ??
              0) > 0
        ) ? (
          <div className="overflow-x-auto pb-2">
            <div
              className="min-w-[620px] grid gap-2 items-end h-52 pt-6 px-2 border-b border-slate-200 dark:border-slate-800"
              style={{
                gridTemplateColumns: `repeat(${Math.min(
                  14,
                  dailyEvolution.slice(-14).length
                )}, minmax(0, 1fr))`,
              }}
            >
              {dailyEvolution.slice(-14).map((point, idx) => {
                const count =
                  point.questions_answered ??
                  point.questions_count ??
                  point.total ??
                  point.count ??
                  0;
                const correctCount =
                  point.correct ??
                  point.correct_count ??
                  point.correct_answers ??
                  0;
                const rawAcc = point.accuracy ?? point.accuracy_rate;
                const acc =
                  rawAcc !== undefined
                    ? normalizePercent(rawAcc)
                    : count > 0
                    ? normalizePercent((correctCount / count) * 100)
                    : 0;
                const barHeightPct =
                  count > 0
                    ? Math.max(12, Math.round((count / maxDailyVolume) * 100))
                    : 4;

                const barColor =
                  count === 0
                    ? "bg-slate-200 dark:bg-slate-800"
                    : acc >= 70
                    ? "bg-[#EA731A]"
                    : acc >= 50
                    ? "bg-[#EA731A]"
                    : "bg-[#082446] dark:bg-slate-500";

                return (
                  <div
                    key={`${point.date}-${idx}`}
                    className="flex flex-col items-center justify-end h-full"
                    title={`${formatShortDate(
                      point.date
                    )}: ${count} questões (${acc.toFixed(0)}% de acerto)`}
                  >
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {count > 0 ? `${acc.toFixed(0)}%` : ""}
                    </span>
                    <div className="w-full max-w-[34px] flex-1 flex items-end justify-center">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-300 ${barColor}`}
                        style={{ height: `${barHeightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-2">
                      {formatShortDate(point.date)}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">
                      {count}q
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Nenhuma questão registrada nos últimos 14 dias
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Assim que você responder questões no banco ou finalizar simulados,
              sua curva diária de produtividade e acertos aparecerá aqui.
            </p>
            <Link
              href="/questoes"
              className="print:hidden mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:opacity-95 transition"
            >
              Ir para o Banco de Questões
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* Desempenho por Disciplina & Diagnóstico de Lacunas */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Desempenho por Disciplina */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers className="w-5 h-5 text-navy dark:text-[#EA731A]" />
                Desempenho por Disciplina
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Aproveitamento consolidado em cada matéria estudada.
              </p>
            </div>

            {disciplines.length > 0 && (
              <div className="flex items-center gap-2 print:hidden">
                <Filter className="w-4 h-4 text-slate-400 shrink-0" />
                <select
                  aria-label="Filtrar por disciplina"
                  value={selectedDiscipline}
                  onChange={(e) => setSelectedDiscipline(e.target.value)}
                  className="text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-navy"
                >
                  <option value="all">
                    Todas as disciplinas ({disciplines.length})
                  </option>
                  {disciplines.map((d, idx) => {
                    const label =
                      d.discipline_name || d.name || `Disciplina ${idx + 1}`;
                    const val = d.discipline_id || label;
                    return (
                      <option key={`${val}-${idx}`} value={val}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
          </div>

          {filteredDisciplines.length > 0 ? (
            <div className="space-y-4">
              {filteredDisciplines.map((disc, idx) => {
                const name =
                  disc.discipline_name || disc.name || `Disciplina ${idx + 1}`;
                const total =
                  disc.total_attempts ??
                  disc.questions_answered ??
                  disc.total ??
                  0;
                const correct = disc.correct_attempts ?? disc.correct ?? 0;
                const acc = normalizePercent(
                  disc.accuracy ?? disc.accuracy_rate ?? 0
                );

                const barColor =
                  acc >= 75 ? "#EA731A" : acc >= 55 ? "#EA731A" : "#E11D48";

                return (
                  <div
                    key={`${disc.discipline_id || name}-${idx}`}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {name}
                      </span>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">
                          {correct}/{total} acertos
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-slate-100 px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          {acc.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${acc}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Ainda não há estatísticas por disciplina
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Resolva questões categorizadas por matéria para visualizar seu
                domínio relativo em cada área do edital.
              </p>
              <Link
                href="/questoes"
                className="print:hidden mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:opacity-95 transition"
              >
                Explorar Questões por Disciplina
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Diagnóstico Automático de Lacunas */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Diagnóstico Automático de Lacunas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Tópicos e matérias com menor taxa de acerto que exigem reforço
              imediato.
            </p>

            {weakTopics.length > 0 ? (
              <div className="space-y-3">
                {weakTopics.map((wt, idx) => {
                  const title =
                    wt.topic_name ||
                    wt.name ||
                    wt.discipline_name ||
                    `Tópico ${idx + 1}`;
                  const acc = normalizePercent(
                    wt.accuracy ?? wt.accuracy_rate ?? 0
                  );
                  const attempts = wt.attempts ?? wt.total_attempts ?? 0;

                  return (
                    <div
                      key={`${wt.topic_id || title}-${idx}`}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {title}
                          </p>
                          {wt.discipline_name && wt.topic_name && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {wt.discipline_name}
                            </p>
                          )}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-100 dark:bg-slate-800 text-navy dark:text-slate-200 shrink-0">
                          {acc.toFixed(1)}% acerto
                        </span>
                      </div>
                      {attempts > 0 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          Baseado em {attempts}{" "}
                          {attempts === 1 ? "tentativa" : "tentativas"}{" "}
                          registradas
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Nenhuma lacuna crítica detectada no momento
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Continue resolvendo simulados e questões inéditas para que o
                  motor identifique pontos vulneráveis automaticamente.
                </p>
              </div>
            )}
          </div>

          {/* Botões de Ação Direta para Recuperação de Lacunas */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 print:hidden">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Ações Diretas de Recuperação
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/questoes"
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-navy text-white text-xs font-semibold hover:opacity-95 transition"
              >
                <Target className="w-3.5 h-3.5 text-[#EA731A]" />
                Treinar Questões
              </Link>
              <Link
                href="/caderno-erros"
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-cream dark:bg-slate-800 text-navy dark:text-[#EA731A] text-xs font-semibold hover:opacity-90 transition border border-slate-200 dark:border-slate-700"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Caderno de Erros
              </Link>
              <Link
                href="/flashcards"
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#082446] text-white text-xs font-semibold hover:opacity-95 transition"
              >
                <Brain className="w-3.5 h-3.5" />
                Flashcards
              </Link>
              <Link
                href="/vade-mecum"
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                <Scale className="w-3.5 h-3.5 text-navy dark:text-[#EA731A]" />
                Vade Mecum
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Recomendações Diárias de Estudo */}
      <section className="rounded-2xl bg-cream/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-navy dark:text-[#EA731A]" />
              Recomendações Diárias de Estudo
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Orientações táticas personalizadas geradas a partir do seu
              histórico recente.
            </p>
          </div>
        </div>

        {recommendations.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {recommendations.map((rec, idx) => {
              if (typeof rec === "string") {
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-start gap-3"
                  >
                    <div className="w-7 h-7 rounded-lg bg-navy text-[#EA731A] flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {rec}
                    </p>
                  </div>
                );
              }

              const targetHref = rec.action_url || rec.route;

              return (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-lg bg-navy text-[#EA731A] flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </div>
                    <div>
                      {rec.title && (
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {rec.title}
                        </h3>
                      )}
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {rec.description || rec.message}
                      </p>
                    </div>
                  </div>
                  {targetHref && (
                    <div className="pl-10 print:hidden">
                      <Link
                        href={targetHref}
                        className="inline-flex items-center gap-1 text-xs font-bold text-navy dark:text-[#EA731A] hover:underline"
                      >
                        {rec.action_label || "Executar recomendação"}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Inicie seu ciclo ativo de hoje para gerar recomendações
                personalizadas
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Combine resolução de questões, revisão de flashcards pendentes e
                leitura dirigida no Vade Mecum.
              </p>
            </div>
            <Link
              href="/simulados"
              className="print:hidden shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy text-white text-xs font-semibold hover:opacity-95 transition"
            >
              Criar Simulado Adaptativo
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
