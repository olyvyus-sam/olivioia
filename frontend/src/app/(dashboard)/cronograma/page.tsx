"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  Clock,
  Sparkles,
  RefreshCw,
  BookOpen,
  Award,
  ChevronRight,
  Sliders,
  GraduationCap,
  Plus,
  AlertCircle,
  RotateCcw,
  Layers,
  CalendarCheck,
  Check,
  X,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { fetchApi } from "@/lib/api";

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
}

export default function CronogramaPage() {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string>("");

  const [activePlan, setActivePlan] = useState<StudyPlan | null>(null);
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

  // Modal de Conteúdo Teórico (IA)
  const [theoryItem, setTheoryItem] = useState<StudyPlanItem | null>(null);
  const [theoryLoading, setTheoryLoading] = useState(false);
  const [theoryContent, setTheoryContent] = useState<string>("");
  const [theoryFormat, setTheoryFormat] = useState<string>("topicos");

  // Carrega lista de concursos disponíveis
  const loadExams = async () => {
    try {
      setLoadingExams(true);
      const data = await fetchApi<ExamSummary[]>("/questions/exams-summary");
      setExams(data);
      if (data.length > 0) {
        setSelectedExamId(data[0].id);
      }
    } catch (err) {
      console.error("Erro ao carregar lista de concursos:", err);
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    loadExams();
  }, []);

  // Carrega o plano ativo do concurso selecionado
  const loadActivePlan = async (examId: string) => {
    if (!examId) return;
    try {
      setLoadingPlan(true);
      const plan = await fetchApi<StudyPlan | null>(`/study-plans/active?exam_id=${examId}`);
      setActivePlan(plan);
    } catch (err) {
      console.error("Erro ao carregar plano ativo:", err);
      setActivePlan(null);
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
  }, [selectedExamId, exams]);

  // Alterna status da tarefa (completo/pendente)
  const toggleItem = async (itemId: string) => {
    if (!activePlan) return;
    setActivePlan((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        items: prev.items.map((it) =>
          it.id === itemId ? { ...it, is_completed: !it.is_completed } : it
        ),
      };
    });

    try {
      await fetchApi(`/study-plans/items/${itemId}/toggle`, { method: "PATCH" });
    } catch (err) {
      console.error("Erro ao alternar status do item:", err);
      loadActivePlan(selectedExamId);
    }
  };

  // Abre e sintetiza o conteúdo teórico com a IA
  const openTheoryContent = async (item: StudyPlanItem, requestedFormat?: string) => {
    setTheoryItem(item);
    setTheoryLoading(true);
    setTheoryContent("");
    const fmt = requestedFormat || theoryFormat;

    try {
      // 1. Tenta buscar resumo existente na base
      const summaries = await fetchApi<any[]>(`/summaries?exam_id=${selectedExamId}`);
      const existing = summaries?.find(
        (s) => s.title && s.title.toLowerCase().includes(item.title.toLowerCase())
      );

      if (existing && !requestedFormat) {
        setTheoryContent(existing.content_markdown);
      } else {
        // 2. Se não existir ou mudou formato, sintetiza na hora via IA
        const generated = await fetchApi<any>("/summaries/generate", {
          method: "POST",
          body: JSON.stringify({
            topic_title: item.title,
            summary_type: fmt,
            exam_id: selectedExamId,
            discipline_id: item.discipline_id || null,
          }),
        });
        setTheoryContent(generated.content_markdown);
      }
    } catch (err: any) {
      setTheoryContent(
        `### ${item.title}\n\n*A síntese pedagógica com IA está sendo processada ou não pôde ser gerada no momento (${err.message || "Erro de conexão"}).*\n\nVocê também pode consultar o material oficial deste tópico na seção **Biblioteca & Editais**.`
      );
    } finally {
      setTheoryLoading(false);
    }
  };

  // Clique no card de estudo: se for Teoria, abre o conteúdo a ser estudado
  const handleCardClick = (item: StudyPlanItem) => {
    if (item.item_type === "theory") {
      openTheoryContent(item);
    } else {
      toggleItem(item.id);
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

  // Métricas do plano
  const items = activePlan?.items || [];
  const completedCount = items.filter((s) => s.is_completed).length;
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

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
    if (selectedFilter === "pending") return !item.is_completed;
    if (selectedFilter === "completed") return item.is_completed;
    if (selectedFilter === "theory") return item.item_type === "theory";
    if (selectedFilter === "questions") return item.item_type === "questions";
    if (selectedFilter === "revision") return item.item_type === "revision";
    return true;
  });

  const getItemBadge = (type: string) => {
    switch (type) {
      case "theory":
        return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">Teoria</span>;
      case "questions":
        return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">Questões</span>;
      case "revision":
        return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">Revisão Espaçada</span>;
      case "simulated_exam":
        return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">Simulado</span>;
      default:
        return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">Estudo</span>;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-3">
            <CalendarIcon className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            Cronograma Adaptativo de Estudos
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Planejamento inteligente com prática intercalada de matérias e rebalanceamento dinâmico de tarefas.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activePlan && (
            <button
              onClick={handleRecalculate}
              disabled={isRecalculating}
              className="flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 font-medium rounded-lg shadow-sm transition text-sm disabled:opacity-50"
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

      {/* Seletor do Concurso Alvo do Planejamento */}
      <Card className="shadow-sm border-slate-200 dark:border-slate-800">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 flex items-center justify-center font-bold text-xs shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Concurso em Planejamento:
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {selectedExam ? selectedExam.title : "Carregando concursos..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 shrink-0">
              Trocar Concurso:
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.board_name || "LEGALLE"})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {loadingPlan ? (
        <div className="py-20 text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
          <p className="text-sm text-slate-500">Buscando cronograma adaptativo do concurso...</p>
        </div>
      ) : !activePlan ? (
        /* Estado Vazio: Nenhum plano gerado ainda para este concurso */
        <Card className="p-12 text-center space-y-4 border-dashed border-2">
          <CalendarCheck className="w-12 h-12 text-blue-500 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Nenhum cronograma gerado para {selectedExam?.title || "este concurso"}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              A inteligência artificial distribuirá todas as disciplinas (Português, Legislação, Sociologia e Específicas) intercalando teoria, resolução de questões e revisões de acordo com sua disponibilidade diária.
            </p>
          </div>
          <Button onClick={() => setShowGenerateModal(true)} className="gap-2">
            <Sparkles className="w-4 h-4" />
            Configurar e Gerar Cronograma com IA
          </Button>
        </Card>
      ) : (
        /* Plano Ativo Encontrado */
        <div className="space-y-6">
          {/* Cockpit de Progresso e Métricas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium uppercase tracking-wider mb-2">
                  <span>Progresso Geral</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{progressPct}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-3">
                {completedCount} de {items.length} blocos de estudo concluídos
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Carga Horária Programada</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {activePlan.hours_per_day}h
                </span>
                <span className="text-xs text-slate-500">/ dia ({activePlan.days_per_week} dias/semana)</span>
              </div>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
                ✓ Prática intercalada entre matérias
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Previsão / Prova</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {daysRemaining !== null ? `${daysRemaining} dias` : "Em aberto"}
                </span>
                <span className="text-xs text-slate-500">{daysRemaining !== null ? "restantes" : ""}</span>
              </div>
              <p className="text-xs text-slate-500 mt-2 truncate">
                {activePlan.title}
              </p>
            </div>
          </div>

          {/* Filtros de Tarefas */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              {[
                { id: "all", label: "Todas as Tarefas" },
                { id: "pending", label: "Pendentes" },
                { id: "completed", label: "Concluídas" },
                { id: "theory", label: "Teoria" },
                { id: "questions", label: "Questões" },
                { id: "revision", label: "Revisão" },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSelectedFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition ${
                    selectedFilter === f.id
                      ? "bg-blue-600 text-white font-bold"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <span className="text-xs text-slate-400">
              Exibindo {filteredItems.length} blocos
            </span>
          </div>

          {/* Lista Interativa de Tarefas do Cronograma */}
          <div className="space-y-2.5">
            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                Nenhuma tarefa encontrada com o filtro selecionado.
              </div>
            ) : (
              filteredItems.map((item) => {
                return (
                  <div
                    key={item.id}
                    onClick={() => handleCardClick(item)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                      item.is_completed
                        ? "bg-slate-50/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 shadow-sm"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 flex-1 min-w-0">
                      {/* Botão de Checkbox para marcar conclusão */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleItem(item.id);
                        }}
                        className={`w-6 h-6 rounded-md border flex items-center justify-center transition shrink-0 ${
                          item.is_completed
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-slate-300 hover:border-blue-500 bg-white dark:bg-slate-800"
                        }`}
                      >
                        {item.is_completed && <Check className="w-4 h-4 stroke-[3]" />}
                      </button>

                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {getItemBadge(item.item_type)}
                          <span
                            className={`text-sm font-semibold truncate ${
                              item.is_completed
                                ? "line-through text-slate-400 dark:text-slate-500"
                                : "text-slate-900 dark:text-slate-100"
                            }`}
                          >
                            {item.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-2">
                          <span>Data planejada: {item.target_date}</span>
                          <span>•</span>
                          <span>Duração: {item.allocated_minutes} min</span>
                        </p>
                      </div>
                    </div>

                    {/* Botões de Ação Direta */}
                    <div className="shrink-0 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      {item.item_type === "theory" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs gap-1.5 h-8 border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950"
                          onClick={() => openTheoryContent(item)}
                        >
                          <BookOpen className="w-3.5 h-3.5" /> Estudar Teoria
                        </Button>
                      )}

                      {item.item_type === "questions" && (
                        <Link href="/questoes">
                          <Button size="sm" variant="outline" className="text-xs gap-1.5 h-8">
                            Resolver Questões <ChevronRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* MODAL DE CONTEÚDO TEÓRICO (IA) */}
      {theoryItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <CardHeader className="flex flex-row items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    Conteúdo Teórico com IA
                  </span>
                  <span className="text-xs text-slate-500">
                    {theoryItem.allocated_minutes} min de estudo planejado
                  </span>
                </div>
                <CardTitle className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {theoryItem.title}
                </CardTitle>
                <div className="flex items-center gap-2 pt-1">
                  <label className="text-xs text-slate-500">Formato:</label>
                  <select
                    value={theoryFormat}
                    onChange={(e) => {
                      setTheoryFormat(e.target.value);
                      openTheoryContent(theoryItem, e.target.value);
                    }}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium"
                  >
                    <option value="topicos">Em Tópicos (Resumo Direto)</option>
                    <option value="quadro_comparativo">Quadro Comparativo</option>
                    <option value="completo">Completo & Aprofundado</option>
                    <option value="mapa_conceitual">Mapa Conceitual</option>
                    <option value="revisao_ultima_hora">Revisão de Véspera</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTheoryItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </CardHeader>

            <CardContent className="flex-1 overflow-y-auto p-6 space-y-4">
              {theoryLoading ? (
                <div className="py-20 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Consultando acervo e sintetizando teoria com IA...
                  </p>
                </div>
              ) : (
                <div className="prose dark:prose-invert max-w-none text-sm leading-relaxed whitespace-pre-wrap font-sans text-slate-800 dark:text-slate-200">
                  {theoryContent}
                </div>
              )}
            </CardContent>

            <div className="border-t border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/50">
              <Link href="/questoes">
                <Button variant="outline" size="sm" className="gap-2 text-xs">
                  Praticar Questões deste Tema <ChevronRight className="w-4 h-4" />
                </Button>
              </Link>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTheoryItem(null)}
                  className="text-xs"
                >
                  Fechar
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    if (!theoryItem.is_completed) {
                      toggleItem(theoryItem.id);
                    }
                    setTheoryItem(null);
                  }}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-xs"
                >
                  <Check className="w-4 h-4" /> Marcar como Estudado
                </Button>
              </div>
            </div>
          </Card>
        </div>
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
                    <select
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
                    <select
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
