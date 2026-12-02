"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  FileText,
  Flag,
  GraduationCap,
  HelpCircle,
  Layers,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchApi } from "@/lib/api";
import { QuestionBankExplorer } from "@/components/questoes/question-bank-explorer";

interface DisciplineSummary {
  id: string;
  name: string;
  weight: number;
  topics_count: number;
  topics: string[];
  documents_count: number;
  chunks_count: number;
}

interface ExamIngestedSummary {
  id: string;
  title: string;
  organization: string;
  year: number;
  state?: string;
  board_name: string;
  total_documents: number;
  total_chunks: number;
  disciplines: DisciplineSummary[];
}

interface QuestionItem {
  id: string;
  statement: string;
  options: Array<{ letter: string; text: string }>;
  difficulty_level: number;
  question_type: string;
  cognitive_skill: string;
  is_ai_generated: boolean;
  official_exam_name?: string;
  correct_option?: string;
  justification?: string;
  distractor_explanations?: Record<string, string>;
  source_reference?: string;
  created_at: string;
}

interface AttemptResult {
  is_correct: boolean;
  selected_option: string;
  correct_option: string;
  justification: string;
  distractor_explanations: Record<string, string>;
  source_reference: string;
  time_spent_seconds: number;
}

interface BatchResponse {
  exam_id: string;
  exam_title: string;
  discipline_name?: string;
  board_name: string;
  total_questions: number;
  questions: QuestionItem[];
}

interface SavedDailySession {
  dateKey: string;
  batchInfo: {
    examTitle: string;
    disciplineTitle: string;
    boardName: string;
  };
  questions: QuestionItem[];
  answers: Record<number, { selectedOption: string; result?: AttemptResult }>;
  currentIndex: number;
  totalTimerSeconds: number;
  savedAt: string;
}

const DAILY_SESSION_STORAGE_KEY = "olivio_daily_simulado_session_v1";

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export default function QuestoesPage() {
  const [activeTabMode, setActiveTabMode] = useState<"generator" | "explorer">("generator");
  const [exams, setExams] = useState<ExamIngestedSummary[]>([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string | null>(null);

  // Configuração do Simulado
  const [quantity, setQuantity] = useState<number>(10);
  const [difficultyLevel, setDifficultyLevel] = useState<number>(3);
  const [boardName, setBoardName] = useState<string>("LEGALLE");
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);

  // Estado do Simulado Ativo
  const [batchInfo, setBatchInfo] = useState<{
    examTitle: string;
    disciplineTitle: string;
    boardName: string;
  } | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [answers, setAnswers] = useState<Record<number, { selectedOption: string; result?: AttemptResult }>>({});
  const [evaluating, setEvaluating] = useState(false);

  // Cronômetros + Controle Play/Pause
  const [questionTimerSeconds, setQuestionTimerSeconds] = useState(0);
  const [totalTimerSeconds, setTotalTimerSeconds] = useState(0);
  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);

  // Sessão salva do dia (para retomar de onde parou)
  const [savedDailySession, setSavedDailySession] = useState<SavedDailySession | null>(null);

  const loadExamsSummary = async () => {
    try {
      setLoadingExams(true);
      const data = await fetchApi<ExamIngestedSummary[]>("/questions/exams-summary");
      setExams(data);
      if (data.length > 0) {
        setSelectedExamId(data[0].id);
        if (data[0].board_name) {
          setBoardName(data[0].board_name);
        }
      }
    } catch (err) {
      console.error("Erro ao carregar resumo de concursos:", err);
    } finally {
      setLoadingExams(false);
    }
  };

  // Verifica se há um simulado iniciado hoje salvo no navegador
  const checkSavedSessionToday = () => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(DAILY_SESSION_STORAGE_KEY);
      if (!raw) {
        setSavedDailySession(null);
        return;
      }
      const parsed: SavedDailySession = JSON.parse(raw);
      if (parsed && parsed.dateKey === getTodayKey() && parsed.questions?.length > 0) {
        setSavedDailySession(parsed);
      } else {
        localStorage.removeItem(DAILY_SESSION_STORAGE_KEY);
        setSavedDailySession(null);
      }
    } catch {
      setSavedDailySession(null);
    }
  };

  useEffect(() => {
    loadExamsSummary();
    checkSavedSessionToday();
  }, []);

  // Salva automaticamente o progresso do dia sempre que o usuário avança, responde ou corre o tempo
  useEffect(() => {
    if (typeof window === "undefined" || questions.length === 0 || !batchInfo) return;
    try {
      const payload: SavedDailySession = {
        dateKey: getTodayKey(),
        batchInfo,
        questions,
        answers,
        currentIndex,
        totalTimerSeconds,
        savedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      localStorage.setItem(DAILY_SESSION_STORAGE_KEY, JSON.stringify(payload));
      setSavedDailySession(payload);
    } catch {
      // Ignora erro de quota
    }
  }, [questions, answers, currentIndex, totalTimerSeconds, batchInfo]);

  const currentExam = exams.find((e) => e.id === selectedExamId) || exams[0];

  useEffect(() => {
    if (currentExam?.board_name) {
      setBoardName(currentExam.board_name);
    }
  }, [selectedExamId]);

  // Timer da questão ativa e sessão (respeitando o botão Play/Pause)
  useEffect(() => {
    if (!questions.length || isTimerPaused) return;
    const currentAnswer = answers[currentIndex];
    if (currentAnswer?.result) return;

    const interval = setInterval(() => {
      setQuestionTimerSeconds((s) => s + 1);
      setTotalTimerSeconds((s) => s + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [currentIndex, answers, questions.length, isTimerPaused]);

  const handleResumeDailySession = () => {
    if (!savedDailySession) return;
    setBatchInfo(savedDailySession.batchInfo);
    setQuestions(savedDailySession.questions);
    setAnswers(savedDailySession.answers || {});

    // Posiciona na primeira questão ainda não respondida ou onde parou
    const firstUnanswered = savedDailySession.questions.findIndex(
      (_, idx) => !savedDailySession.answers?.[idx]?.result
    );
    const targetIdx =
      firstUnanswered !== -1 ? firstUnanswered : savedDailySession.currentIndex || 0;

    setCurrentIndex(targetIdx);
    setTotalTimerSeconds(savedDailySession.totalTimerSeconds || 0);
    setQuestionTimerSeconds(0);
    setIsTimerPaused(false);
    setShowCompletionModal(false);
  };

  const handleDiscardSavedSession = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(DAILY_SESSION_STORAGE_KEY);
    }
    setSavedDailySession(null);
  };

  const handleStartBatch = async () => {
    if (!currentExam) return;

    setIsGeneratingBatch(true);
    try {
      const res = await fetchApi<BatchResponse>("/questions/generate-batch", {
        method: "POST",
        body: JSON.stringify({
          exam_id: currentExam.id,
          discipline_id: selectedDisciplineId || null,
          board_name: boardName,
          difficulty_level: difficultyLevel,
          quantity: quantity,
          question_type: "multipla_escolha_5",
        }),
      });

      if (!res.questions || res.questions.length === 0) {
        throw new Error("Nenhuma questão retornada para os parâmetros selecionados.");
      }

      setQuestions(res.questions);
      setBatchInfo({
        examTitle: res.exam_title,
        disciplineTitle: res.discipline_name || "Todos os Conteúdos",
        boardName: res.board_name,
      });
      setCurrentIndex(0);
      setAnswers({});
      setQuestionTimerSeconds(0);
      setTotalTimerSeconds(0);
      setIsTimerPaused(false);
      setShowCompletionModal(false);
    } catch (err: any) {
      alert(err.message || "Falha ao iniciar simulado.");
    } finally {
      setIsGeneratingBatch(false);
    }
  };

  const handleSelectOption = (letter: string) => {
    const existing = answers[currentIndex];
    if (existing?.result) return;

    setAnswers((prev) => ({
      ...prev,
      [currentIndex]: { selectedOption: letter },
    }));
  };

  const handleSubmitAnswer = async () => {
    const currentQ = questions[currentIndex];
    const currentAns = answers[currentIndex];
    if (!currentQ || !currentAns?.selectedOption || currentAns.result) return;

    setEvaluating(true);
    try {
      const result = await fetchApi<AttemptResult>(`/questions/${currentQ.id}/attempt`, {
        method: "POST",
        body: JSON.stringify({
          selected_option: currentAns.selectedOption,
          time_spent_seconds: questionTimerSeconds,
        }),
      });

      setAnswers((prev) => ({
        ...prev,
        [currentIndex]: {
          selectedOption: currentAns.selectedOption,
          result: result,
        },
      }));
    } catch {
      const isCorrect = currentQ.correct_option
        ? currentAns.selectedOption.toUpperCase() === currentQ.correct_option.toUpperCase()
        : false;

      const fallbackResult: AttemptResult = {
        is_correct: isCorrect,
        selected_option: currentAns.selectedOption,
        correct_option: currentQ.correct_option || "A",
        justification: currentQ.justification || "Gabarito fundamentado nas normas e doutrina de referência.",
        distractor_explanations: currentQ.distractor_explanations || {},
        source_reference: currentQ.source_reference || "Conteúdo Programático do Edital",
        time_spent_seconds: questionTimerSeconds,
      };

      setAnswers((prev) => ({
        ...prev,
        [currentIndex]: {
          selectedOption: currentAns.selectedOption,
          result: fallbackResult,
        },
      }));
    } finally {
      setEvaluating(false);
    }
  };

  const handleGoToQuestion = (idx: number) => {
    if (idx < 0 || idx >= questions.length) return;
    setCurrentIndex(idx);
    setQuestionTimerSeconds(0);
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      handleGoToQuestion(currentIndex + 1);
    } else {
      setIsTimerPaused(true);
      setShowCompletionModal(true);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      handleGoToQuestion(currentIndex - 1);
    }
  };

  // Volta à tela inicial mantendo o progresso salvo no dia para poder retomar depois
  const handlePauseAndSaveForLater = () => {
    setIsTimerPaused(true);
    setQuestions([]);
    setShowCompletionModal(false);
    checkSavedSessionToday();
  };

  // Zera completamente e inicia um novo simulado do zero
  const handleResetAndClearSession = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(DAILY_SESSION_STORAGE_KEY);
    }
    setSavedDailySession(null);
    setQuestions([]);
    setBatchInfo(null);
    setAnswers({});
    setCurrentIndex(0);
    setQuestionTimerSeconds(0);
    setTotalTimerSeconds(0);
    setIsTimerPaused(false);
    setShowCompletionModal(false);
  };

  const answeredCount = Object.keys(answers).filter((k) => answers[Number(k)]?.result).length;
  const correctCount = Object.values(answers).filter((a) => a?.result?.is_correct).length;
  const accuracyPct = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  const currentQuestion = questions[currentIndex];
  const currentAnswer = answers[currentIndex];
  const attemptResult = currentAnswer?.result;

  const getDifficultyBadge = (lvl: number) => {
    const map: Record<number, { label: string; color: string }> = {
      1: { label: "Nível 1 • Fundamentos", color: "text-emerald-700 bg-emerald-50 border-emerald-300" },
      2: { label: "Nível 2 • Básico Aplicado", color: "text-blue-700 bg-blue-50 border-blue-300" },
      3: { label: "Nível 3 • Intermediário", color: "text-indigo-700 bg-indigo-50 border-indigo-300" },
      4: { label: "Nível 4 • Avançado", color: "text-amber-700 bg-amber-50 border-amber-300" },
      5: { label: "Nível 5 • Alta Complexidade", color: "text-red-700 bg-red-50 border-red-300" },
    };
    return map[lvl] || map[3];
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy text-gold border border-gold flex items-center justify-center font-bold shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-navy">
                Simulados & Caderno de Questões Comentadas
              </h1>
              <p className="text-sm text-secondary">
                Abastecimento automático de +50 novas questões inéditas todas as madrugadas via Cron IA, com Play/Pause e retomada diária.
              </p>
            </div>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTabMode("generator")}
            className={`btn btn-sm fw-bold rounded-3 px-3 py-2 ${
              activeTabMode === "generator" ? "btn-navy text-gold border border-gold" : "btn-outline-secondary"
            }`}
          >
            Gerador & Sessão Diária IA
          </button>
          <button
            type="button"
            onClick={() => setActiveTabMode("explorer")}
            className={`btn btn-sm fw-bold rounded-3 px-3 py-2 ${
              activeTabMode === "explorer" ? "btn-navy text-gold border border-gold" : "btn-outline-secondary"
            }`}
          >
            Explorar Banco (Multi-Filtro)
          </button>
        </div>

        {questions.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={handlePauseAndSaveForLater} className="gap-1.5">
              <Pause className="w-4 h-4" />
              Salvar e Continuar Depois
            </Button>
            <Button variant="outline" size="sm" onClick={handleResetAndClearSession} className="gap-1.5">
              <RotateCcw className="w-4 h-4" />
              Novo Simulado
            </Button>
          </div>
        )}
      </div>

      {/* TELA 1: CONFIGURAÇÃO OU RETOMADA DO SIMULADO DO DIA */}
      {questions.length === 0 ? (
        <div className="space-y-6">
          {/* BANNER DE RETOMADA DO SIMULADO DO DIA ("Continuar de onde parou hoje") */}
          {savedDailySession && (
            <div className="card bg-navy text-cream border-2 border-gold rounded-4 p-4 shadow-lg">
              <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div className="space-y-1">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge rounded-pill bg-gold text-navy fw-extrabold">
                      ⚡ SIMULADO DO DIA EM ANDAMENTO
                    </span>
                    <span className="small text-gold-light">
                      Salvo hoje às {savedDailySession.savedAt}
                    </span>
                  </div>
                  <h3 className="h5 fw-extrabold text-cream mb-0">
                    {savedDailySession.batchInfo.examTitle} •{" "}
                    {savedDailySession.batchInfo.disciplineTitle}
                  </h3>
                  <p className="small text-cream opacity-80 mb-0">
                    Progresso salvo:{" "}
                    <strong>
                      {
                        Object.keys(savedDailySession.answers || {}).filter(
                          (k) => savedDailySession.answers[Number(k)]?.result
                        ).length
                      }{" "}
                      de {savedDailySession.questions.length} questões respondidas
                    </strong>{" "}
                    • Tempo acumulado: {Math.floor((savedDailySession.totalTimerSeconds || 0) / 60)}m{" "}
                    {(savedDailySession.totalTimerSeconds || 0) % 60}s
                  </p>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResumeDailySession}
                    className="btn btn-gold d-inline-flex align-items-center gap-2 px-4 py-2.5 rounded-3 shadow-sm"
                  >
                    <Play className="w-4 h-4" />
                    <span>Continuar de Onde Parou</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscardSavedSession}
                    className="btn btn-outline-light border-gold text-cream d-inline-flex align-items-center gap-1.5 px-3 py-2.5 rounded-3 small"
                    title="Descartar sessão salva e começar outro simulado"
                  >
                    <Trash2 className="w-4 h-4 text-gold" />
                    <span>Descartar</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {loadingExams ? (
            <div className="py-20 text-center space-y-3">
              <RefreshCw className="w-8 h-8 animate-spin text-navy mx-auto" />
              <p className="text-sm text-secondary">Mapeando concursos e questões inéditas geradas...</p>
            </div>
          ) : exams.length === 0 ? (
            <Card className="p-8 text-center space-y-4">
              <BookOpen className="w-12 h-12 text-slate-400 mx-auto" />
              <h3 className="text-lg font-semibold text-navy">
                Nenhum concurso com conteúdo ingerido encontrado
              </h3>
              <p className="text-sm text-secondary max-w-md mx-auto">
                Suba o edital e os materiais de estudo na Biblioteca Digital para habilitar os simulados.
              </p>
              <Link href="/biblioteca">
                <Button className="gap-2">
                  <Plus className="w-4 h-4" /> Ir para a Biblioteca Digital
                </Button>
              </Link>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {/* 1. Seleção de Concurso */}
                <Card className="shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <GraduationCap className="w-5 h-5 text-navy" />
                      1. Selecione o Concurso Disponível
                    </CardTitle>
                    <CardDescription>
                      Concursos com editais cadastrados e geração diária automática de questões na madrugada.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-1 gap-2.5">
                      {exams.map((ex) => {
                        const isSelected = ex.id === selectedExamId;
                        return (
                          <div
                            key={ex.id}
                            onClick={() => {
                              setSelectedExamId(ex.id);
                              setSelectedDisciplineId(null);
                            }}
                            className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                              isSelected
                                ? "border-gold bg-navy text-cream shadow-md"
                                : "border-slate-200 hover:border-gold bg-white text-charcoal"
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className={`font-bold text-sm ${isSelected ? "text-cream" : "text-navy"}`}>
                                  {ex.title}
                                </span>
                                <Badge variant="gold" className="text-[10px] uppercase font-bold">
                                  {ex.board_name || "LEGALLE"}
                                </Badge>
                              </div>
                              <p className={`text-xs ${isSelected ? "text-cream opacity-75" : "text-secondary"}`}>
                                {ex.organization} • Ano {ex.year} {ex.state ? `• ${ex.state}` : ""}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 text-xs font-medium shrink-0">
                              <Badge variant="outline" className={`gap-1 font-mono text-[11px] ${isSelected ? "text-gold border-gold" : ""}`}>
                                <FileText className="w-3 h-3" />
                                {ex.total_documents} docs
                              </Badge>
                              <Badge variant="outline" className={`gap-1 font-mono text-[11px] ${isSelected ? "text-emerald border-emerald" : ""}`}>
                                <Database className="w-3 h-3" />
                                {ex.total_chunks} chunks RAG
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Conteúdos do Concurso */}
                {currentExam && (
                  <Card className="shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          <Layers className="w-5 h-5 text-forest" />
                          2. Conteúdo do Simulado
                        </CardTitle>
                        <Badge variant="secondary" className="text-xs">
                          {currentExam.disciplines.length} disciplinas mapeadas
                        </Badge>
                      </div>
                      <CardDescription>
                        Escolha se deseja realizar um Simulado Geral ou focar em uma disciplina específica.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div
                          onClick={() => setSelectedDisciplineId(null)}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${
                            selectedDisciplineId === null
                              ? "border-gold bg-navy text-cream shadow-sm"
                              : "border-slate-200 hover:border-gold bg-white"
                          }`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-gold text-navy flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            ★
                          </div>
                          <div className="flex-1">
                            <p className={`text-sm font-bold ${selectedDisciplineId === null ? "text-cream" : "text-navy"}`}>
                              Todos os Conteúdos (Simulado Geral)
                            </p>
                            <p className={`text-xs mt-0.5 ${selectedDisciplineId === null ? "text-cream opacity-75" : "text-secondary"}`}>
                              Intercala questões de todas as disciplinas do edital
                            </p>
                          </div>
                        </div>

                        {currentExam.disciplines.map((d) => {
                          const isSelected = selectedDisciplineId === d.id;
                          return (
                            <div
                              key={d.id}
                              onClick={() => setSelectedDisciplineId(d.id)}
                              className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${
                                isSelected
                                  ? "border-gold bg-navy text-cream shadow-sm"
                                  : "border-slate-200 hover:border-gold bg-white"
                              }`}
                            >
                              <div className="w-8 h-8 rounded-lg bg-forest text-gold flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                                <BookOpen className="w-4 h-4" />
                              </div>
                              <div className="flex-1">
                                <p className={`text-sm font-bold ${isSelected ? "text-cream" : "text-navy"}`}>
                                  {d.name}
                                </p>
                                <p className={`text-xs mt-0.5 ${isSelected ? "text-cream opacity-75" : "text-secondary"}`}>
                                  {d.topics_count} tópicos no edital • Peso {d.weight}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Coluna 3: Parâmetros do Simulado */}
              <div className="space-y-6">
                <Card className="shadow-md sticky top-6">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-gold-deep" />
                      3. Parâmetros do Simulado
                    </CardTitle>
                    <CardDescription>
                      Personalize a quantidade de questões e o rigor da banca.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-wider text-secondary">
                          Quantidade de Questões
                        </label>
                        <Badge variant="default" className="font-mono text-xs font-bold">
                          {quantity} questões
                        </Badge>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 pt-1">
                        {[10, 15, 20, 30, 50].map((qNum) => (
                          <button
                            key={qNum}
                            type="button"
                            onClick={() => setQuantity(qNum)}
                            className={`py-2 text-xs font-bold rounded-lg border transition-all ${
                              quantity === qNum
                                ? "border-gold bg-navy text-gold shadow-sm"
                                : "border-slate-200 text-charcoal hover:bg-cream"
                            }`}
                          >
                            {qNum}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-secondary">
                        Banca Examinadora
                      </label>
                      <select
                        value={boardName}
                        onChange={(e) => setBoardName(e.target.value)}
                        className="form-select text-sm font-medium"
                      >
                        <option value="LEGALLE">LEGALLE CONCURSOS (Assertivas I-III / Literalidade & Autores)</option>
                        <option value="VUNESP">VUNESP (Literalidade da Lei e Situações Práticas)</option>
                        <option value="CEBRASPE">CEBRASPE / CESPE (Conceitual & Pegadinhas)</option>
                        <option value="FGV">FGV (Casos Práticos Extensos e Complexos)</option>
                        <option value="FCC">FCC (Letra da Lei + Jurisprudência Vinculante)</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-secondary">
                        Nível de Dificuldade
                      </label>
                      <select
                        value={difficultyLevel}
                        onChange={(e) => setDifficultyLevel(Number(e.target.value))}
                        className="form-select text-sm font-medium"
                      >
                        <option value={1}>Nível 1 • Fundamentos (Conceito direto)</option>
                        <option value={2}>Nível 2 • Básico Aplicado (Casos simples)</option>
                        <option value={3}>Nível 3 • Intermediário (Padrão de Prova)</option>
                        <option value={4}>Nível 4 • Avançado (Prazos, inversões e exceções)</option>
                        <option value={5}>Nível 5 • Alta Complexidade (Interdisciplinar)</option>
                      </select>
                    </div>

                    {/* Botão "Iniciar Simulado" */}
                    <div className="pt-2">
                      <Button
                        variant="gold"
                        onClick={handleStartBatch}
                        disabled={isGeneratingBatch || !currentExam}
                        className="w-full py-3.5 text-sm font-extrabold gap-2 shadow"
                      >
                        {isGeneratingBatch ? (
                          <>
                            <RefreshCw className="w-5 h-5 animate-spin" />
                            Preparando Simulado ({quantity} Questões)...
                          </>
                        ) : (
                          <>
                            <Zap className="w-5 h-5" />
                            Iniciar Simulado
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="p-3 rounded-lg bg-cream border border-gold text-[11px] text-charcoal space-y-1">
                      <p className="font-bold text-navy">
                        ✓ Cron IA Diário Ativo (+50 questões/madrugada)
                      </p>
                      <p>✓ Cronômetro com botão Play/Pause e retomada diária</p>
                      <p>✓ Opção de finalizar o teste do dia a qualquer momento</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* TELA 2: RESOLUÇÃO DO SIMULADO COM CRONÔMETRO + PLAY/PAUSE + FINALIZAR TESTE DO DIA */
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-base text-navy">
                  {batchInfo?.examTitle}
                </span>
                <Badge variant="gold" className="text-xs uppercase font-bold">
                  {batchInfo?.boardName}
                </Badge>
              </div>
              <p className="text-xs text-secondary">
                Conteúdo: <span className="font-semibold text-navy">{batchInfo?.disciplineTitle}</span> • {questions.length} questões
              </p>
            </div>

            {/* Cronômetros + Play/Pause + Finalizar Teste do Dia */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border ${
                  isTimerPaused
                    ? "bg-amber-50 text-amber-800 border-amber-300"
                    : "bg-cream text-navy border-navy"
                }`}
              >
                <Timer className="w-4 h-4 text-forest" />
                <span>
                  Questão: {Math.floor(questionTimerSeconds / 60)}:
                  {(questionTimerSeconds % 60).toString().padStart(2, "0")}
                </span>
              </div>

              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border ${
                  isTimerPaused
                    ? "bg-amber-50 text-amber-800 border-amber-300"
                    : "bg-cream text-navy border-navy"
                }`}
              >
                <Clock className="w-4 h-4 text-navy" />
                <span>
                  Total: {Math.floor(totalTimerSeconds / 60)}:
                  {(totalTimerSeconds % 60).toString().padStart(2, "0")}
                </span>
              </div>

              {/* Botão Play / Pause */}
              <button
                type="button"
                onClick={() => setIsTimerPaused((prev) => !prev)}
                className={`btn btn-sm d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-3 fw-bold ${
                  isTimerPaused ? "btn-emerald" : "btn-navy"
                }`}
                title={isTimerPaused ? "Retomar contagem de tempo" : "Pausar contagem de tempo"}
              >
                {isTimerPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Continuar Tempo</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-gold" />
                    <span>Pausar Tempo</span>
                  </>
                )}
              </button>

              {/* Botão Finalizar Teste do Dia */}
              <button
                type="button"
                onClick={() => {
                  setIsTimerPaused(true);
                  setShowCompletionModal(true);
                }}
                className="btn btn-sm btn-gold d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-3 fw-extrabold shadow-sm"
                title="Finalizar o teste do dia agora mesmo sem precisar fazer todas as questões"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Finalizar Teste do Dia</span>
              </button>

              {answeredCount > 0 && (
                <div className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                  <Award className="w-4 h-4" />
                  <span>
                    {correctCount}/{answeredCount} ({accuracyPct}%)
                  </span>
                </div>
              )}
            </div>
          </div>

          {isTimerPaused && (
            <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2 py-2.5 px-4 rounded-3 small mb-0">
              <span>
                ⏸️ <strong>Cronômetro pausado.</strong> Seu progresso de hoje já está salvo automaticamente neste dispositivo.
              </span>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsTimerPaused(false)}
                  className="btn btn-sm btn-navy d-inline-flex align-items-center gap-1"
                >
                  <Play className="w-3.5 h-3.5 text-gold" /> Retomar Agora
                </button>
                <button
                  type="button"
                  onClick={handlePauseAndSaveForLater}
                  className="btn btn-sm btn-outline-secondary bg-white text-navy fw-bold"
                >
                  Sair e Continuar Mais Tarde
                </button>
              </div>
            </div>
          )}

          {/* Navegador de Questões */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-bold text-secondary uppercase tracking-wider px-2 shrink-0">
              Questões:
            </span>
            <div className="flex items-center gap-1.5">
              {questions.map((_, idx) => {
                const ans = answers[idx];
                const isCurrent = idx === currentIndex;
                const isAnswered = Boolean(ans?.result);
                const isCorrect = ans?.result?.is_correct;

                let btnClass = "border-slate-200 text-charcoal hover:bg-cream";
                if (isAnswered) {
                  btnClass = isCorrect
                    ? "bg-emerald text-white border-emerald shadow-sm"
                    : "bg-red-600 text-white border-red-600 shadow-sm";
                } else if (isCurrent) {
                  btnClass = "border-gold bg-navy text-gold font-extrabold";
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleGoToQuestion(idx)}
                    className={`w-9 h-9 rounded-lg border text-xs font-bold shrink-0 transition-all flex items-center justify-center ${btnClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="ml-auto flex items-center gap-1 shrink-0 pl-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleNext}
                disabled={currentIndex === questions.length - 1}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Card Principal da Questão */}
          {currentQuestion && (
            <Card className="shadow-md">
              <CardHeader className="space-y-3 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={getDifficultyBadge(currentQuestion.difficulty_level).color}>
                      {getDifficultyBadge(currentQuestion.difficulty_level).label}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] gap-1 font-semibold">
                      <Sparkles className="w-3 h-3 text-gold" />
                      {currentQuestion.official_exam_name || `Inédita (${batchInfo?.boardName})`}
                    </Badge>
                  </div>

                  <div className="text-xs text-secondary font-medium">
                    Questão {currentIndex + 1} de {questions.length} • Habilidade: {currentQuestion.cognitive_skill}
                  </div>
                </div>

                <div className="text-base font-medium text-charcoal leading-relaxed pt-2 whitespace-pre-line">
                  {currentQuestion.statement}
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-2">
                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt) => {
                    const isSelected = currentAnswer?.selectedOption === opt.letter;
                    const isCorrect = attemptResult?.correct_option === opt.letter;
                    const isWrongSelection = attemptResult && isSelected && !attemptResult.is_correct;

                    let borderClass = "border-slate-200 hover:border-navy";
                    let bgClass = "bg-white";

                    if (attemptResult) {
                      if (isCorrect) {
                        borderClass = "border-emerald-500";
                        bgClass = "bg-emerald-50/60";
                      } else if (isWrongSelection) {
                        borderClass = "border-red-500";
                        bgClass = "bg-red-50/60";
                      }
                    } else if (isSelected) {
                      borderClass = "border-gold ring-2 ring-navy";
                      bgClass = "bg-cream";
                    }

                    return (
                      <div
                        key={opt.letter}
                        onClick={() => handleSelectOption(opt.letter)}
                        className={`p-4 rounded-xl border ${borderClass} ${bgClass} cursor-pointer transition-all flex items-start gap-3 select-none`}
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                            isSelected ? "bg-navy text-gold" : "bg-slate-100 text-charcoal"
                          }`}
                        >
                          {opt.letter}
                        </div>

                        <div className="flex-1 text-sm text-charcoal leading-relaxed">
                          {opt.text}
                        </div>

                        {attemptResult && isCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        {attemptResult && isWrongSelection && (
                          <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Barra de Ações */}
                <div className="pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                  <span className="text-xs text-secondary">
                    {currentAnswer?.selectedOption
                      ? `Alternativa ${currentAnswer.selectedOption} selecionada`
                      : "Selecione uma alternativa"}
                  </span>

                  <div className="flex items-center gap-2">
                    {!attemptResult ? (
                      <Button
                        onClick={handleSubmitAnswer}
                        disabled={!currentAnswer?.selectedOption || evaluating}
                        className="gap-2 px-6"
                      >
                        {evaluating ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Corrigindo...
                          </>
                        ) : (
                          "Responder Questão"
                        )}
                      </Button>
                    ) : (
                      <>
                        {currentIndex + 1 < questions.length ? (
                          <Button onClick={handleNext} className="gap-2 px-6">
                            Próxima Questão
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="accent"
                            onClick={() => {
                              setIsTimerPaused(true);
                              setShowCompletionModal(true);
                            }}
                            className="gap-2 px-6"
                          >
                            <Award className="w-4 h-4" />
                            Ver Resultado do Simulado
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* GABARITO COMENTADO & DISTRATORES */}
                {attemptResult && (
                  <div className="mt-6 pt-6 border-t border-slate-200 space-y-4">
                    <div
                      className={`p-4 rounded-xl border flex items-center gap-3 ${
                        attemptResult.is_correct
                          ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                          : "bg-red-50 text-red-900 border-red-200"
                      }`}
                    >
                      {attemptResult.is_correct ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                      )}
                      <div>
                        <p className="font-bold text-sm">
                          {attemptResult.is_correct ? "Parabéns, você acertou!" : "Você errou esta questão."}
                        </p>
                        <p className="text-xs mt-0.5">
                          Gabarito Oficial: Alternativa{" "}
                          <span className="font-bold">{attemptResult.correct_option}</span> • Tempo despendido:{" "}
                          {attemptResult.time_spent_seconds}s
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-cream border border-gold space-y-2">
                      <span className="text-xs font-bold text-navy uppercase flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-forest" />
                        Fundamentação do Gabarito:
                      </span>
                      <p className="text-sm text-charcoal leading-relaxed">
                        {attemptResult.justification}
                      </p>
                      {attemptResult.source_reference && (
                        <p className="text-xs text-secondary font-medium pt-1">
                          Fonte Legal / Doutrinária:{" "}
                          <span className="font-semibold text-navy">{attemptResult.source_reference}</span>
                        </p>
                      )}
                    </div>

                    {attemptResult.distractor_explanations &&
                      Object.keys(attemptResult.distractor_explanations).length > 0 && (
                        <div className="space-y-2 pt-2">
                          <span className="text-xs font-bold text-secondary uppercase flex items-center gap-1.5">
                            <HelpCircle className="w-4 h-4 text-gold-deep" />
                            Análise Detalhada dos Distratores:
                          </span>
                          <div className="space-y-1.5">
                            {Object.entries(attemptResult.distractor_explanations).map(([letter, exp]) => (
                              <div
                                key={letter}
                                className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-charcoal"
                              >
                                <span className="font-bold text-navy mr-1.5">
                                  Alternativa {letter}:
                                </span>
                                {exp}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Modal de Resultado / Finalização do Teste do Dia */}
          {showCompletionModal && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <Card className="w-full max-w-lg shadow-2xl">
                <CardHeader className="text-center pb-2">
                  <div className="w-16 h-16 rounded-full bg-navy text-gold flex items-center justify-center mx-auto mb-2">
                    <Award className="w-8 h-8" />
                  </div>
                  <CardTitle className="text-xl font-bold">
                    {answeredCount < questions.length
                      ? "Resumo Parcial / Teste do Dia Finalizado"
                      : "Desempenho Completo do Simulado"}
                  </CardTitle>
                  <CardDescription>
                    {batchInfo?.examTitle} • {batchInfo?.disciplineTitle}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-cream border border-gold">
                      <p className="text-2xl font-bold text-navy">{accuracyPct}%</p>
                      <p className="text-[11px] text-secondary uppercase mt-0.5">Aproveitamento</p>
                    </div>
                    <div className="p-3 rounded-xl bg-cream border border-gold">
                      <p className="text-2xl font-bold text-emerald">
                        {correctCount}/{answeredCount || questions.length}
                      </p>
                      <p className="text-[11px] text-secondary uppercase mt-0.5">
                        Acertos ({answeredCount} de {questions.length} feitas)
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-cream border border-gold">
                      <p className="text-2xl font-bold text-charcoal">
                        {Math.floor(totalTimerSeconds / 60)}m {totalTimerSeconds % 60}s
                      </p>
                      <p className="text-[11px] text-secondary uppercase mt-0.5">Tempo Total</p>
                    </div>
                  </div>

                  {answeredCount < questions.length && (
                    <div className="p-3 rounded-lg bg-cream border border-navy text-xs text-navy">
                      Você respondeu <strong>{answeredCount}</strong> de <strong>{questions.length}</strong> questões.
                      Você pode <strong>continuar de onde parou ainda hoje</strong> ou encerrar em definitivo.
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setShowCompletionModal(false);
                        setIsTimerPaused(false);
                      }}
                    >
                      Continuar Respondendo
                    </Button>
                    <Button
                      variant="secondary"
                      className="flex-1"
                      onClick={handlePauseAndSaveForLater}
                    >
                      Retomar Mais Tarde Hoje
                    </Button>
                    <Button
                      variant="gold"
                      className="flex-1 gap-1.5"
                      onClick={handleResetAndClearSession}
                    >
                      <RotateCcw className="w-4 h-4" />
                      Zerar / Novo
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
