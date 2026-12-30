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
import { useQuestionModal } from "@/contexts/question-modal-context";
import { useStudyContext } from "@/contexts/study-context";
import { normalizeQuestion } from "@/types/question-modal";
import { QuestionBankExplorer } from "@/components/questoes/question-bank-explorer";
import { subscriberStyles } from "@/components/subscriber";

interface DisciplineSummary {
  id: string;
  name: string;
  weight: number;
  topics_count: number;
  topics: string[];
  documents_count: number;
  chunks_count: number;
  question_count?: number;
  questions_count?: number;
  total_questions?: number;
}

interface ExamIngestedSummary {
  id: string;
  title: string;
  organization: string;
  year: number;
  state?: string;
  board_name?: string | null;
  total_documents: number;
  total_chunks: number;
  total_questions?: number;
  questions_count?: number;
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

const DAILY_SESSION_STORAGE_KEY = "olivio_daily_simulado_session_v2";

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
  const [boardName, setBoardName] = useState<string>("");
  const [examsLoadError, setExamsLoadError] = useState<string | null>(null);
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);
  const { openQuestionModal } = useQuestionModal();
  const { activeContext } = useStudyContext();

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
      setExamsLoadError(null);
      const data = await fetchApi<ExamIngestedSummary[]>("/questions/exams-summary");
      setExams(data);
      if (data.length > 0) {
        const preferred = activeContext?.exam?.id
          ? data.find((item) => item.id === activeContext.exam?.id) || data[0]
          : data[0];
        setSelectedExamId(preferred.id);
        setBoardName(preferred.board_name || "");
      }
    } catch (err) {
      console.error("Erro ao carregar resumo de concursos:", err);
      setExamsLoadError(
        err instanceof Error ? err.message : "Não foi possível carregar o acervo de questões."
      );
    } finally {
      setLoadingExams(false);
    }
  };

  // Verifica se há um simulado iniciado hoje salvo no navegador
  const checkSavedSessionToday = () => {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem("olivio_daily_simulado_session_v1");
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
    setBoardName(currentExam?.board_name || "");
  }, [selectedExamId, currentExam?.board_name]);

  const questoesTool = activeContext?.document_status?.tools?.find(
    (t) => t.key === "questoes_contextuais"
  );
  const questoesToolState =
    questoesTool?.availability_state ||
    (questoesTool ? (questoesTool.available ? "available" : "awaiting_evidence") : "available");
  const isQuestoesBlocked =
    questoesToolState === "awaiting_evidence" || questoesToolState === "not_applicable";
  const selectedDiscObj = currentExam?.disciplines?.find((d) => d.id === selectedDisciplineId);
  const currentExamQuestionCount = selectedDiscObj
    ? (selectedDiscObj.questions_count ?? selectedDiscObj.question_count ?? selectedDiscObj.total_questions ?? 0)
    : (currentExam?.total_questions ?? currentExam?.questions_count ?? 0);
  const hasEmptyQuestionBank = Boolean(currentExam) && currentExamQuestionCount === 0;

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
        throw new Error("Não encontramos questões com essa combinação. Tente outro filtro.");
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
      openQuestionModal({
        title: res.exam_title || "Questões Geradas por IA",
        subtitle: `${res.discipline_name || "Todos os Conteúdos"} • Banca ${res.board_name || boardName}`,
        mode: "practice",
        questions: res.questions.map((item: any) =>
          normalizeQuestion({
            ...item,
            discipline_name: res.discipline_name || item.discipline_name,
            board_name: res.board_name || boardName,
          })
        ),
        initialIndex: 0,
      });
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
      3: { label: "Nível 3 • Intermediário", color: "text-navy bg-slate-100 border-slate-200" },
      4: { label: "Nível 4 • Avançado", color: "text-amber-700 bg-amber-50 border-amber-300" },
      5: { label: "Nível 5 • Alta Complexidade", color: "text-red-700 bg-red-50 border-red-300" },
    };
    return map[lvl] || map[3];
  };

  return (
    <div className={`${subscriberStyles.workspace} space-y-5 max-w-[1440px] mx-auto w-full pb-10`}>
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy text-[#EA731A] border border-[#EA731A]/35 flex items-center justify-center font-bold shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-navy">
                Questões
              </h1>
              <p className="text-sm text-secondary">
                Pratique todos os dias com questões comentadas no estilo da banca, correção imediata e retomada de onde parou.
              </p>
            </div>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTabMode("generator")}
            className={`btn btn-sm fw-bold rounded-3 px-3 py-2 ${
              activeTabMode === "generator" ? "bg-[#082446] text-white border border-[#EA731A]/35" : "btn-outline-secondary"
            }`}
          >
            Praticar Agora
          </button>
          <button
            type="button"
            onClick={() => setActiveTabMode("explorer")}
            className={`btn btn-sm fw-bold rounded-3 px-3 py-2 ${
              activeTabMode === "explorer" ? "bg-[#082446] text-white border border-[#EA731A]/35" : "btn-outline-secondary"
            }`}
          >
            Explorar Banco de Questões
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
              Nova Bateria
            </Button>
          </div>
        )}
      </div>

      {/* TELA 1: CONFIGURAÇÃO OU RETOMADA DA SESSÃO DO DIA */}
      {questions.length === 0 ? (
        <div className="space-y-6">
          {/* BANNER DE RETOMADA DA SESSÃO DO DIA */}
          {savedDailySession && (
            <div className="card bg-navy text-cream border-2 border-[#EA731A]/35 rounded-4 p-4 shadow-lg">
              <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div className="space-y-1">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge rounded-pill bg-[#EA731A] text-navy fw-extrabold">
                      ⚡ SESSÃO DE QUESTÕES EM ANDAMENTO
                    </span>
                    <span className="small text-[#EA731A]-light">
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
                    className="btn btn-primary d-inline-flex align-items-center gap-2 px-4 py-2.5 rounded-3 shadow-sm"
                  >
                    <Play className="w-4 h-4" />
                    <span>Continuar de Onde Parou</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscardSavedSession}
                    className="btn btn-outline-light border-[#EA731A]/35 text-cream d-inline-flex align-items-center gap-1.5 px-3 py-2.5 rounded-3 small"
                    title="Descartar sessão salva e começar outro simulado"
                  >
                    <Trash2 className="w-4 h-4 text-[#EA731A]" />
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
                Nenhum concurso com conteúdo disponível encontrado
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
                      Concursos com editais cadastrados e novas questões inéditas todos os dias.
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
                                ? "border-[#EA731A]/35 bg-navy text-cream shadow-md"
                                : "border-slate-200 hover:border-[#EA731A]/35 bg-white text-charcoal"
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className={`font-bold text-sm ${isSelected ? "text-cream" : "text-navy"}`}>
                                  {ex.title}
                                </span>
                                <Badge variant="gold" className="text-[10px] uppercase font-bold">
                                  {ex.board_name || "Banca não confirmada"}
                                </Badge>
                              </div>
                              <p className={`text-xs ${isSelected ? "text-cream opacity-75" : "text-secondary"}`}>
                                {ex.organization} • Ano {ex.year} {ex.state ? `• ${ex.state}` : ""}
                              </p>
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
                          <Layers className="w-5 h-5 text-[#1CA45D]" />
                          2. Conteúdo para Praticar
                        </CardTitle>
                        <Badge variant="secondary" className="text-xs">
                          {currentExam.disciplines.length} disciplinas mapeadas
                        </Badge>
                      </div>
                      <CardDescription>
                        Escolha se deseja praticar todas as matérias ou focar em uma disciplina específica.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div
                          onClick={() => setSelectedDisciplineId(null)}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${
                            selectedDisciplineId === null
                              ? "border-[#EA731A]/35 bg-navy text-cream shadow-sm"
                              : "border-slate-200 hover:border-[#EA731A]/35 bg-white"
                          }`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#EA731A] text-navy flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            ★
                          </div>
                          <div className="flex-1">
                            <p className={`text-sm font-bold ${selectedDisciplineId === null ? "text-cream" : "text-navy"}`}>
                              Todas as Matérias (Prática Geral)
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
                                  ? "border-[#EA731A]/35 bg-navy text-cream shadow-sm"
                                  : "border-slate-200 hover:border-[#EA731A]/35 bg-white"
                              }`}
                            >
                              <div className="w-8 h-8 rounded-lg bg-[#EA731A]/12 text-[#EA731A] flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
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
                      <Sparkles className="w-5 h-5 text-[#EA731A]-deep" />
                      3. Personalizar estudo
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
                                ? "border-[#EA731A]/35 bg-navy text-[#EA731A] shadow-sm"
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
                      <select aria-label="Selecionar opção"
                        value={boardName}
                        onChange={(e) => setBoardName(e.target.value)}
                        className="form-select text-sm font-medium"
                      >
                        <option value="">Banca não confirmada no edital (treino geral)</option>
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
                      <select aria-label="Selecionar opção"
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

                    {examsLoadError && (
                      <div
                        data-testid="questoes-load-error"
                        className="p-3 rounded-lg border border-red-300 bg-red-50 text-xs text-red-800 space-y-2"
                      >
                        <p className="font-bold">Falha ao carregar o acervo: {examsLoadError}</p>
                        <button
                          type="button"
                          onClick={loadExamsSummary}
                          className="underline font-bold"
                        >
                          Tentar novamente
                        </button>
                      </div>
                    )}

                    {questoesTool && questoesToolState !== "available" && (
                      <div
                        data-testid="questoes-readiness-notice"
                        data-tool-state={questoesToolState}
                        className="p-3 rounded-lg border text-xs space-y-1"
                        style={{
                          backgroundColor: isQuestoesBlocked ? "rgba(234, 115, 26, 0.10)" : "rgba(8, 36, 70, 0.06)",
                          borderColor: isQuestoesBlocked ? "rgba(234, 115, 26, 0.35)" : "rgba(8, 36, 70, 0.18)",
                        }}
                      >
                        <p className="font-bold text-navy">
                          {questoesToolState === "not_applicable"
                            ? "Questões objetivas não aplicáveis a este certame"
                            : questoesToolState === "limited"
                              ? "Modo treino pedagógico aplicável"
                              : "Bloqueio documental — aguardando evidência"}
                        </p>
                        <p className="text-secondary">{questoesTool.reason}</p>
                      </div>
                    )}

                    {!isQuestoesBlocked && hasEmptyQuestionBank && (
                      <div
                        data-testid="questoes-empty-bank-notice"
                        className="p-3 rounded-lg border border-amber-300 bg-amber-50/80 text-xs text-slate-800 space-y-2"
                      >
                        <p className="font-bold text-navy">
                          Acervo vazio: 0 questões disponíveis para {selectedDiscObj?.name || currentExam?.title}
                        </p>
                        <p>
                          Ainda não há questões cadastradas no banco para iniciar esta bateria. Você pode estudar o tópico agora com as ferramentas disponíveis:
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Link href="/resumos" className="underline font-bold text-navy">
                            Abrir Resumos e Mapas
                          </Link>
                          <Link href="/flashcards" className="underline font-bold text-navy">
                            Abrir Flashcards
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* Botão "Iniciar Bateria" — desabilitado quando bloqueado ou acervo vazio */}
                    <div className="pt-2">
                      <Button
                        variant="gold"
                        onClick={handleStartBatch}
                        disabled={isGeneratingBatch || !currentExam || isQuestoesBlocked || hasEmptyQuestionBank}
                        className="w-full py-3.5 text-sm font-extrabold gap-2 shadow"
                      >
                        {isGeneratingBatch ? (
                          <>
                            <RefreshCw className="w-5 h-5 animate-spin" />
                            Preparando {quantity} Questões...
                          </>
                        ) : isQuestoesBlocked ? (
                          <>
                            <HelpCircle className="w-5 h-5" />
                            Indisponível até validação documental
                          </>
                        ) : hasEmptyQuestionBank ? (
                          <>
                            <HelpCircle className="w-5 h-5" />
                            Sem questões no acervo para iniciar
                          </>
                        ) : (
                          <>
                            <Zap className="w-5 h-5" />
                            Iniciar Bateria de Questões
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="p-3 rounded-lg bg-cream border border-[#EA731A]/35 text-[11px] text-charcoal space-y-1">
                      <p className="font-bold text-navy">
                        ✓ Atualização diária automática com novas questões inéditas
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
        /* LOTE ATIVO — RESOLUÇÃO EXCLUSIVA NO MODAL FLUTUANTE */
        <div className="card bg-navy text-cream border-2 border-[#EA731A]/35 rounded-4 p-4 p-md-5 shadow-lg text-center">
          <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-[#EA731A]/12 text-[#EA731A] border border-[#EA731A]/35 px-3 py-1.5 mx-auto mb-3">
            <Sparkles className="w-4 h-4" />
            <span>LOTE DE QUESTÕES PRONTO NO MODAL FLUTUANTE</span>
          </div>
          <h2 className="h4 fw-extrabold text-cream mb-2">
            {batchInfo?.examTitle || currentExam?.title || "Lote de Questões"} • {questions.length} questões
          </h2>
          <p className="small text-cream opacity-80 mb-4">
            {batchInfo?.disciplineTitle || "Todos os Conteúdos"} • {batchInfo?.boardName || boardName ? `Banca ${batchInfo?.boardName || boardName}` : "Banca não confirmada"}
          </p>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            <button
              type="button"
              onClick={() =>
                openQuestionModal({
                  title: batchInfo?.examTitle || currentExam?.title || "Questões Geradas por IA",
                  subtitle: `${batchInfo?.disciplineTitle || "Todos os Conteúdos"} • Banca ${batchInfo?.boardName || boardName}`,
                  mode: "practice",
                  questions: questions.map((item: any) =>
                    normalizeQuestion({
                      ...item,
                      discipline_name: batchInfo?.disciplineTitle || item.discipline_name,
                      board_name: batchInfo?.boardName || boardName,
                    })
                  ),
                  initialIndex: currentIndex,
                })
              }
              className="btn btn-primary btn-lg text-navy fw-extrabold px-4 shadow-sm"
            >
              Abrir / Continuar no Modal Flutuante
            </button>
            <button
              type="button"
              onClick={handleResetAndClearSession}
              className="btn btn-outline-light border-[#EA731A]/35 text-cream px-4 fw-semibold"
            >
              Configurar Novo Lote
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
