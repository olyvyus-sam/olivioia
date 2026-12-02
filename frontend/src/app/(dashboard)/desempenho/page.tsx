"use client";

import { useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Brain,
  Sparkles,
  Flame,
  ArrowRight,
  BookOpen,
  Layers,
  HelpCircle,
} from "lucide-react";

interface DisciplineStat {
  name: string;
  totalQuestions: number;
  accuracyRate: number;
  weight: number;
}

interface WeakTopic {
  id: string;
  name: string;
  discipline: string;
  accuracyRate: number;
  totalQuestions: number;
  urgency: "alta" | "media";
}

const DISCIPLINE_STATS: DisciplineStat[] = [
  { name: "Direito Constitucional", totalQuestions: 145, accuracyRate: 84.5, weight: 2.0 },
  { name: "Língua Portuguesa", totalQuestions: 180, accuracyRate: 78.2, weight: 1.5 },
  { name: "Direito Processual Civil", totalQuestions: 95, accuracyRate: 72.0, weight: 1.5 },
  { name: "Raciocínio Lógico Matemático", totalQuestions: 110, accuracyRate: 64.5, weight: 1.0 },
  { name: "Direito Administrativo", totalQuestions: 130, accuracyRate: 54.0, weight: 2.0 },
  { name: "Normas da Corregedoria", totalQuestions: 40, accuracyRate: 52.5, weight: 1.0 },
];

const WEAK_TOPICS: WeakTopic[] = [
  {
    id: "wt-1",
    name: "Atos Administrativos - Anulação e Revogação",
    discipline: "Direito Administrativo",
    accuracyRate: 41.6,
    totalQuestions: 24,
    urgency: "alta",
  },
  {
    id: "wt-2",
    name: "Licitações (Lei 14.133/21) - Modalidades e Critérios",
    discipline: "Direito Administrativo",
    accuracyRate: 48.0,
    totalQuestions: 25,
    urgency: "alta",
  },
  {
    id: "wt-3",
    name: "Estrutura dos Provimentos e Atos de Ofício",
    discipline: "Normas da Corregedoria",
    accuracyRate: 52.5,
    totalQuestions: 40,
    urgency: "media",
  },
  {
    id: "wt-4",
    name: "Equivalências Lógicas e Negação de Proposições",
    discipline: "Raciocínio Lógico",
    accuracyRate: 58.3,
    totalQuestions: 36,
    urgency: "media",
  },
];

export default function DesempenhoPage() {
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>("all");

  const totalQuestionsAnswered = DISCIPLINE_STATS.reduce((acc, d) => acc + d.totalQuestions, 0);
  const weightedAccuracy = Math.round(
    DISCIPLINE_STATS.reduce((acc, d) => acc + d.accuracyRate * d.totalQuestions, 0) /
      totalQuestionsAnswered
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <TrendingUp className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
            Desempenho & Diagnóstico Adaptativo
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Inteligência pedagógica em tempo real. Identifique lacunas antes da banca examinadora.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-full font-medium">
            Últimos 30 dias de estudos
          </span>
        </div>
      </div>

      {/* Hero KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Aproveitamento Global</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              {weightedAccuracy}%
            </span>
            <span className="text-xs text-emerald-600 font-semibold">+4.2% vs mês anterior</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">Média ponderada pelo peso das provas</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Questões Resolvidas</span>
            <HelpCircle className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              {totalQuestionsAnswered}
            </span>
            <span className="text-xs text-blue-600 font-semibold">Meta semanal: 200</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">Caderno ativo com justificativas da banca</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Retenção FSRS (Memória)</span>
            <Brain className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
              91.4%
            </span>
            <span className="text-xs text-indigo-600 font-semibold">Estabilidade alta</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">84 flashcards memorizados sem lapses</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Sequência de Estudos</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-amber-600 dark:text-amber-400">
              18 dias
            </span>
            <span className="text-xs text-amber-600 font-semibold">Recorde pessoal!</span>
          </div>
          <p className="text-xs text-slate-500 mt-2">Estudo diário ininterrupto</p>
        </div>
      </div>

      {/* AI Pedagogical Recommendations */}
      <div className="bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-blue-500/10 border border-indigo-200 dark:border-indigo-900/50 p-6 rounded-2xl space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Diagnóstico Prescritivo do Tutor IA
          </h2>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          Seu desempenho em <strong>Direito Constitucional (84.5%)</strong> já é competitivo para aprovação. No entanto, sua taxa em <strong>Direito Administrativo (54.0%)</strong> representa o maior risco de reprovação, principalmente nos tópicos de <em>Atos Administrativos</em> e <em>Nova Lei de Licitações</em>. Sugerimos priorizar a resolução de questões comentadas e revisar os flashcards destes dois temas nesta semana.
        </p>
      </div>

      {/* Critical Weak Points Alert Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Pontos Críticos Identificados (&lt; 60% de acerto)
            </h2>
          </div>
          <span className="text-xs text-slate-400">Ação corretiva recomendada</span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {WEAK_TOPICS.map((topic) => (
            <div
              key={topic.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2 py-0.5 rounded font-semibold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {topic.accuracyRate}% de acerto
                  </span>
                  <span className="text-xs text-slate-400">{topic.discipline}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {topic.name}
                </p>
                <p className="text-xs text-slate-500">
                  Baseado em {topic.totalQuestions} questões resolvidas
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/questoes"
                  className="px-3.5 py-2 bg-slate-900 dark:bg-slate-100 hover:opacity-90 text-white dark:text-slate-900 rounded-lg text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Treinar Questões
                </Link>
                <Link
                  href="/resumos"
                  className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Gerar Resumo
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Discipline Performance Bars */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Aproveitamento Detalhado por Disciplina
        </h2>

        <div className="space-y-4 pt-2">
          {DISCIPLINE_STATS.map((disc) => {
            const isGood = disc.accuracyRate >= 75;
            const isFair = disc.accuracyRate >= 60 && disc.accuracyRate < 75;

            return (
              <div key={disc.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {disc.name}
                    </span>
                    <span className="text-slate-400">
                      ({disc.totalQuestions} questões)
                    </span>
                  </div>
                  <span
                    className={`font-bold ${
                      isGood
                        ? "text-emerald-600 dark:text-emerald-400"
                        : isFair
                        ? "text-blue-600 dark:text-blue-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {disc.accuracyRate}%
                  </span>
                </div>

                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full transition-all duration-500 ${
                      isGood
                        ? "bg-emerald-500"
                        : isFair
                        ? "bg-blue-500"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${disc.accuracyRate}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
