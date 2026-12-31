"use client";

import styles from "./session-workspace.module.css";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Sparkles,
  Clock,
  Check,
  CheckCircle2,
  XCircle,
  Loader2,
  Trophy,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  ListChecks,
  CheckSquare,
  Scissors,
  Layers,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

interface SimuladoOption {
  letter: string;
  text: string;
}

interface AnswerFeedback {
  selected_option: string;
  is_correct: boolean;
  correct_option: string;
  justification: string;
  distractor_explanations: Record<string, string>;
}

interface SimuladoQuestion {
  id: string;
  statement: string;
  options: SimuladoOption[];
  question_type: string;
  is_ai_generated: boolean;
  discipline_name: string;
  answered?: AnswerFeedback;
}

interface SimuladoResultPayload {
  attempt_id: string;
  simulated_exam_id: string;
  question_format: string;
  total_score: number;
  headline: string;
  total_questions: number;
  correct_count: number;
  incorrect_count: number;
  blank_count: number;
  time_spent_seconds: number;
  review_items: {
    question_id: string;
    statement: string;
    discipline_name: string;
    selected_option: string;
    selected_text: string;
    correct_option: string;
    correct_text: string;
    is_correct: boolean;
    justification: string;
  }[];
}

interface SessionSimuladoModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: string;
  disciplineName: string;
  topicTitle: string;
  resumeSimuladoId?: string | null;
  onSimuladoUpdated?: () => void;
  onAskTutor?: (prompt: string) => void;
  onGenerateFlashcardsFromErrors?: (errorsSummary: string) => void;
}

const GEN_STEPS = [
  "Resolvendo disciplinas e tópicos...",
  "Analisando banca organizadora...",
  "Preparando contexto de estudo e legislação...",
  "Gerando questões com IA...",
  "Validando e salvando questões...",
  "Montando seu simulado...",
];

function fmtTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function normalizeSimuladoOptions(raw: unknown): SimuladoOption[] {
  const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item, idx) => {
        if (typeof item === "string") {
          return { letter: letters[idx] || String(idx + 1), text: item };
        }
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const rawLetter = obj.letter ?? obj.key ?? obj.label ?? obj.option ?? letters[idx] ?? String(idx + 1);
          const rawText = obj.text ?? obj.content ?? obj.value ?? obj.description ?? "";
          return {
            letter: String(rawLetter).trim().toUpperCase(),
            text: String(rawText),
          };
        }
        return null;
      })
      .filter((x): x is SimuladoOption => Boolean(x && x.letter));
  }
  if (typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(([k, v]) => ({
      letter: String(k).trim().toUpperCase(),
      text: typeof v === "string" ? v : v && typeof v === "object" && "text" in v ? String((v as any).text) : String(v ?? ""),
    }));
  }
  return [];
}

function normalizeSimuladoQuestions(rawList: unknown): SimuladoQuestion[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.map((q: any, idx: number) => ({
    id: String(q?.id ?? `q-${idx}`),
    statement: String(q?.statement ?? ""),
    options: normalizeSimuladoOptions(q?.options ?? q?.options_json),
    question_type: String(q?.question_type ?? "multipla_escolha"),
    is_ai_generated: Boolean(q?.is_ai_generated),
    discipline_name: String(q?.discipline_name ?? ""),
    answered: q?.answered,
  }));
}

export function SessionSimuladoModal({
  isOpen,
  onClose,
  sessionId,
  disciplineName,
  topicTitle,
  resumeSimuladoId,
  onSimuladoUpdated,
  onAskTutor,
  onGenerateFlashcardsFromErrors,
}: SessionSimuladoModalProps) {
  const [stage, setStage] = useState<"config" | "generating" | "solving" | "result">("config");
  const [quantity, setQuantity] = useState(10);
  const [difficulty, setDifficulty] = useState<"mista" | "facil" | "media" | "dificil">("mista");
  const [questionFormat, setQuestionFormat] = useState<"multipla_escolha_5" | "certo_errado">("multipla_escolha_5");
  const [genStepIndex, setGenStepIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Estado da prova ativa
  const [simuladoId, setSimuladoId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<SimuladoQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answersMap, setAnswersMap] = useState<Record<string, AnswerFeedback>>({});
  const [struckOptions, setStruckOptions] = useState<Record<string, string[]>>({});
  const [verifying, setVerifying] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [questionSeconds, setQuestionSeconds] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);

  // Resultado
  const [result, setResult] = useState<SimuladoResultPayload | null>(null);
  const [expandedReviewIds, setExpandedReviewIds] = useState<Record<string, boolean>>({});

  const cancelledRef = useRef(false);

  // Reset / Resume ao abrir
  useEffect(() => {
    if (!isOpen) return;
    cancelledRef.current = false;
    setErrorMsg(null);
    setResult(null);
    setExpandedReviewIds({});
    setStruckOptions({});

    if (resumeSimuladoId) {
      setStage("generating");
      setGenStepIndex(4);
      fetchApi<any>(`/study-sessions/${sessionId}/simulado/${resumeSimuladoId}`)
        .then((data) => {
          if (cancelledRef.current) return;
          setSimuladoId(data.id);
          setQuestionFormat(data.question_format || "multipla_escolha_5");
          const qs: SimuladoQuestion[] = normalizeSimuladoQuestions(data?.questions);
          setQuestions(qs);
          const restored: Record<string, AnswerFeedback> = {};
          let firstUnanswered = 0;
          qs.forEach((q, idx) => {
            if (q.answered) {
              restored[q.id] = q.answered;
            } else if (firstUnanswered === 0 && Object.keys(restored).length === idx) {
              firstUnanswered = idx;
            }
          });
          setAnswersMap(restored);
          const nextIdx = qs.findIndex((q) => !restored[q.id]);
          setCurrentIdx(nextIdx >= 0 ? nextIdx : 0);
          setSelectedOption(null);
          setQuestionSeconds(0);
          setStage("solving");
        })
        .catch((err) => {
          setErrorMsg(err?.message || "Não foi possível retomar o simulado.");
          setStage("config");
        });
    } else {
      setStage("config");
      setSimuladoId(null);
      setQuestions([]);
      setAnswersMap({});
      setCurrentIdx(0);
      setSelectedOption(null);
      setQuestionSeconds(0);
      setTotalSeconds(0);
    }
  }, [isOpen, resumeSimuladoId, sessionId]);

  // Cronômetro ativo por questão + total
  useEffect(() => {
    if (!isOpen || stage !== "solving") return;
    const interval = setInterval(() => {
      setQuestionSeconds((s) => s + 1);
      setTotalSeconds((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, stage]);

  // Animação dos passos de geração
  useEffect(() => {
    if (stage !== "generating") return;
    setGenStepIndex(0);
    const interval = setInterval(() => {
      setGenStepIndex((prev) => (prev < GEN_STEPS.length - 1 ? prev + 1 : prev));
    }, 1800);
    return () => clearInterval(interval);
  }, [stage]);

  if (!isOpen) return null;

  const estimatedMinutes = Math.ceil(quantity * 1.5);
  const currentQ = questions[currentIdx];
  const currentFeedback = currentQ ? answersMap[currentQ.id] : undefined;

  const handleStartGenerate = async () => {
    cancelledRef.current = false;
    setErrorMsg(null);
    setStage("generating");

    try {
      const data = await fetchApi<any>(`/study-sessions/${sessionId}/simulado`, {
        method: "POST",
        body: JSON.stringify({
          quantity,
          difficulty,
          question_format: questionFormat,
        }),
      });
      if (cancelledRef.current) return;
      setSimuladoId(data.id);
      setQuestions(normalizeSimuladoQuestions(data?.questions));
      setAnswersMap({});
      setCurrentIdx(0);
      setSelectedOption(null);
      setQuestionSeconds(0);
      setTotalSeconds(0);
      setStage("solving");
      if (onSimuladoUpdated) onSimuladoUpdated();
    } catch (err: any) {
      if (cancelledRef.current) return;
      setErrorMsg(err?.message || "Erro ao gerar simulado com IA.");
      setStage("config");
    }
  };

  const toggleStrike = (questionId: string, letter: string) => {
    setStruckOptions((prev) => {
      const curr = prev[questionId] || [];
      const exists = curr.includes(letter);
      return {
        ...prev,
        [questionId]: exists ? curr.filter((l) => l !== letter) : [...curr, letter],
      };
    });
  };

  const handleConfirmAnswer = async () => {
    if (!currentQ || !selectedOption || !simuladoId || verifying) return;
    setVerifying(true);
    try {
      const fb = await fetchApi<AnswerFeedback>(
        `/study-sessions/${sessionId}/simulado/${simuladoId}/answer`,
        {
          method: "POST",
          body: JSON.stringify({
            question_id: currentQ.id,
            selected_option: selectedOption,
            time_spent_seconds: questionSeconds,
          }),
        }
      );
      setAnswersMap((prev) => ({ ...prev, [currentQ.id]: fb }));
      if (onSimuladoUpdated) onSimuladoUpdated();
    } catch (err: any) {
      setErrorMsg(err?.message || "Erro ao verificar resposta.");
    } finally {
      setVerifying(false);
    }
  };

  const handleNextOrFinish = async () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
      setQuestionSeconds(0);
      return;
    }

    // Verifica se há alguma questão pulada (sem resposta) antes de finalizar
    const firstSkipped = questions.findIndex((q) => !answersMap[q.id]);
    if (firstSkipped >= 0 && firstSkipped !== currentIdx) {
      setCurrentIdx(firstSkipped);
      setSelectedOption(null);
      setQuestionSeconds(0);
      return;
    }

    if (!simuladoId || finishing) return;
    setFinishing(true);
    try {
      const flatAnswers: Record<string, string> = {};
      Object.entries(answersMap).forEach(([qid, fb]) => {
        flatAnswers[qid] = fb.selected_option;
      });
      const res = await fetchApi<SimuladoResultPayload>(
        `/study-sessions/${sessionId}/simulado/${simuladoId}/finish`,
        {
          method: "POST",
          body: JSON.stringify({
            answers: flatAnswers,
            time_spent_seconds: totalSeconds,
          }),
        }
      );
      setResult(res);
      setStage("result");
      if (onSimuladoUpdated) onSimuladoUpdated();
    } catch (err: any) {
      setErrorMsg(err?.message || "Erro ao finalizar simulado.");
    } finally {
      setFinishing(false);
    }
  };

  const handleSkipQuestion = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
      setQuestionSeconds(0);
    }
  };

  const handleBackToPending = () => {
    for (let i = currentIdx - 1; i >= 0; i--) {
      if (!answersMap[questions[i].id]) {
        setCurrentIdx(i);
        setSelectedOption(null);
        setQuestionSeconds(0);
        return;
      }
    }
  };

  const hasPreviousPending = questions
    .slice(0, currentIdx)
    .some((q) => !answersMap[q.id]);

  const allAnswered = questions.length > 0 && questions.every((q) => Boolean(answersMap[q.id]));

  return (
    <div
      className={`${styles.workspace} fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5`}
      style={{ backgroundColor: "rgba(15, 33, 54, 0.65)", backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full bg-white rounded-2xl shadow-2xl border border-[#E5E7EB] flex flex-col max-h-[90vh] overflow-hidden transition-all ${
          stage === "solving" || stage === "result" ? "max-w-3xl" : "max-w-xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= STAGE 1: CONFIGURAR SIMULADO ================= */}
        {stage === "config" && (
          <div className="p-6 space-y-5 overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#082446]">Configurar Simulado</h2>
                <p className="text-sm text-[#6B7280] mt-0.5">
                  Personalize o simulado de acordo com suas preferências.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#082446] hover:bg-[#F4F1E8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-[#F4F1E8] border border-[#E5E7EB] text-xs text-[#292D32] font-medium">
              <strong className="text-[#082446]">{disciplineName}</strong>, tópico:{" "}
              <span>{topicTitle}</span>
            </div>

            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Quantidade de Questões */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label className="font-semibold text-[#082446]">Quantidade de Questões</label>
                <span className="font-bold text-[#082446] tabular-nums">{quantity}</span>
              </div>
              <input
                type="range"
                min={5}
                max={20}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full accent-[#EA731A] cursor-pointer"
              />
              <p className="text-xs text-[#6B7280]">
                Tempo estimado: ~{estimatedMinutes} minutos
              </p>
            </div>

            {/* Dificuldade */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-[#082446] block">Dificuldade</label>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: "mista", label: "Mista" },
                    { id: "facil", label: "Fácil" },
                    { id: "media", label: "Média" },
                    { id: "dificil", label: "Difícil" },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                      difficulty === d.id
                        ? "bg-[#082446] text-[#F4F1E8] border-[#082446]"
                        : "bg-white text-[#292D32] border-[#E5E7EB] hover:border-[#EA731A]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#6B7280]">
                Mista é recomendada para uma avaliação equilibrada
              </p>
            </div>

            {/* Formato das Questões */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-[#082446] block">
                Formato das Questões
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setQuestionFormat("multipla_escolha_5")}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    questionFormat === "multipla_escolha_5"
                      ? "border-[#EA731A] bg-[#F4F1E8]/70 ring-1 ring-[#EA731A]"
                      : "border-[#E5E7EB] bg-white hover:border-[#EA731A]/60"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-[#082446]">
                    <ListChecks className="w-4 h-4 text-[#EA731A]" />
                    Múltipla Escolha
                  </div>
                  <p className="text-xs text-[#6B7280] mt-1">5 alternativas (A–E)</p>
                </button>

                <button
                  type="button"
                  onClick={() => setQuestionFormat("certo_errado")}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    questionFormat === "certo_errado"
                      ? "border-[#EA731A] bg-[#F4F1E8]/70 ring-1 ring-[#EA731A]"
                      : "border-[#E5E7EB] bg-white hover:border-[#EA731A]/60"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-[#082446]">
                    <CheckSquare className="w-4 h-4 text-[#EA731A]" />
                    Certo ou Errado
                  </div>
                  <p className="text-xs text-[#6B7280] mt-1">
                    Duas alternativas por questão; na nota, cada erro anula um acerto
                  </p>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#6B7280] hover:bg-[#F4F1E8]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleStartGenerate}
                className="px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm flex items-center gap-2 shadow-sm transition"
              >
                <Sparkles className="w-4 h-4" />
                Iniciar Simulado
              </button>
            </div>
          </div>
        )}

        {/* ================= STAGE 2: GERANDO SIMULADO (6 ETAPAS) ================= */}
        {stage === "generating" && (
          <div className="p-6 space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#082446]">Gerando Simulado</h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Estamos preparando suas questões. Isso pode levar alguns segundos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  cancelledRef.current = true;
                  onClose();
                }}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#082446]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 py-2">
              {GEN_STEPS.map((label, idx) => {
                const done = idx < genStepIndex;
                const active = idx === genStepIndex;
                return (
                  <div key={label} className="flex items-center gap-3 text-sm">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#1CA45D] shrink-0" />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 text-[#EA731A] animate-spin shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-[#E5E7EB] shrink-0" />
                    )}
                    <span
                      className={
                        done
                          ? "text-[#1CA45D] font-medium"
                          : active
                          ? "text-[#082446] font-semibold"
                          : "text-[#6B7280]/70"
                      }
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => {
                  cancelledRef.current = true;
                  setStage("config");
                }}
                className="px-4 py-2 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#6B7280] hover:text-[#082446]"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* ================= STAGE 3: RESOLVENDO QUESTÕES ================= */}
        {stage === "solving" && currentQ && (
          <>
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E5E7EB] bg-white space-y-2.5 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-base text-[#082446]">Questões</span>
                  <span className="text-xs font-semibold text-[#6B7280]">
                    Questão {currentIdx + 1} de {questions.length}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#082446] bg-[#F4F1E8] px-2 py-0.5 rounded-full tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-[#EA731A]" />
                    {fmtTimer(questionSeconds)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar simulado"
                  className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#082446] hover:bg-[#F4F1E8]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Progress dots */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {questions.map((q, idx) => {
                  const fb = answersMap[q.id];
                  const isCurr = idx === currentIdx;
                  let color = "bg-[#E5E7EB]";
                  if (fb) color = fb.is_correct ? "bg-[#1CA45D]" : "bg-red-500";
                  else if (isCurr) color = "bg-[#EA731A]";
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setCurrentIdx(idx);
                        setSelectedOption(null);
                        setQuestionSeconds(0);
                      }}
                      title={`Questão ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        isCurr ? "w-6" : "w-2"
                      } ${color}`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-[#6B7280]">
                  {currentQ.discipline_name}
                </span>
                {currentQ.is_ai_generated && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F4F1E8] border border-[#EA731A]/60 text-[#082446]">
                    <Sparkles className="w-3 h-3 text-[#EA731A]" />
                    Elaborada por IA
                  </span>
                )}
              </div>

              <p className="text-sm sm:text-base text-[#292D32] leading-relaxed whitespace-pre-wrap font-medium">
                {currentQ.statement}
              </p>

              {/* Alternativas */}
              <div className="space-y-2.5">
                {normalizeSimuladoOptions(currentQ.options).map((opt) => {
                  const letter = String(opt.letter || "").toUpperCase();
                  const isSelected = currentFeedback
                    ? currentFeedback.selected_option === letter
                    : selectedOption === letter;
                  const isCorrectOpt = currentFeedback?.correct_option === letter;
                  const isWrongSelected = currentFeedback && isSelected && !isCorrectOpt;
                  const isStruck = (struckOptions[currentQ.id] || []).includes(letter);
                  const expl = currentFeedback?.distractor_explanations?.[letter];

                  let boxStyle = "border-[#E5E7EB] bg-white hover:border-[#EA731A]";
                  if (currentFeedback) {
                    if (isCorrectOpt) {
                      boxStyle = "border-[#1CA45D] bg-emerald-50/70";
                    } else if (isWrongSelected) {
                      boxStyle = "border-red-400 bg-red-50/70";
                    } else {
                      boxStyle = "border-[#E5E7EB] bg-[#F8F9F7]";
                    }
                  } else if (isSelected) {
                    boxStyle = "border-[#082446] bg-[#F4F1E8]/80 ring-1 ring-[#082446]";
                  }

                  return (
                    <div key={letter} className={`rounded-xl border transition ${boxStyle}`}>
                      <div className="flex items-start gap-3 p-3.5">
                        <button
                          type="button"
                          disabled={Boolean(currentFeedback)}
                          onClick={() => setSelectedOption(letter)}
                          onContextMenu={(e) => {
                            if (!currentFeedback) {
                              e.preventDefault();
                              toggleStrike(currentQ.id, letter);
                            }
                          }}
                          className="flex-1 flex items-start gap-3 text-left disabled:cursor-default"
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                              currentFeedback && isCorrectOpt
                                ? "bg-[#1CA45D] text-white"
                                : currentFeedback && isWrongSelected
                                ? "bg-red-500 text-white"
                                : isSelected
                                ? "bg-[#082446] text-[#EA731A]"
                                : "bg-[#F4F1E8] text-[#082446]"
                            }`}
                          >
                            {letter}
                          </span>
                          <span
                            className={`text-sm leading-relaxed text-[#292D32] pt-0.5 ${
                              isStruck && !currentFeedback ? "line-through opacity-45" : ""
                            }`}
                          >
                            {opt.text}
                          </span>
                        </button>

                        {!currentFeedback && (
                          <button
                            type="button"
                            onClick={() => toggleStrike(currentQ.id, letter)}
                            title="Riscar alternativa"
                            className={`p-1.5 rounded-lg shrink-0 transition ${
                              isStruck
                                ? "text-[#082446] bg-[#F4F1E8]"
                                : "text-[#6B7280]/50 hover:text-[#082446] hover:bg-[#F4F1E8]"
                            }`}
                          >
                            <Scissors className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Feedback imediato inline por alternativa (5/5) */}
                      {currentFeedback && expl && (
                        <div
                          className={`mx-3.5 mb-3.5 px-3.5 py-2.5 rounded-lg text-xs leading-relaxed border ${
                            isCorrectOpt
                              ? "bg-emerald-100/60 border-emerald-200 text-emerald-950"
                              : "bg-white/90 border-[#E5E7EB] text-[#292D32]"
                          }`}
                        >
                          <p
                            className={`font-bold mb-1 ${
                              isCorrectOpt ? "text-[#082446]" : "text-red-700"
                            }`}
                          >
                            {isCorrectOpt ? "✓ Por que está correta" : "✕ Por que está errada"}
                          </p>
                          <p className="m-0">{expl}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Atalho exclusivo Moy IA: Perguntar ao Tutor direto da questão respondida */}
              {currentFeedback && onAskTutor && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onAskTutor(
                        `Explique melhor esta questão do simulado:\n"${currentQ.statement.slice(
                          0,
                          240
                        )}..."\nGabarito: ${currentFeedback.correct_option}.`
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#082446] bg-[#F4F1E8] hover:bg-[#F4F1E8]/60 border border-[#EA731A] px-3 py-1.5 rounded-lg transition"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#EA731A]" />
                    Perguntar ao Tutor sobre esta questão
                  </button>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E5E7EB] bg-[#F8F9F7] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!hasPreviousPending}
                  onClick={handleBackToPending}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-[#6B7280] hover:text-[#082446] hover:bg-white border border-transparent hover:border-[#E5E7EB] disabled:opacity-40"
                >
                  Voltar
                </button>
                {!currentFeedback && currentIdx < questions.length - 1 && (
                  <button
                    type="button"
                    onClick={handleSkipQuestion}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-[#6B7280] hover:text-[#082446] hover:bg-white border border-transparent hover:border-[#E5E7EB]"
                  >
                    Pular questão
                  </button>
                )}
              </div>

              {!currentFeedback ? (
                <button
                  type="button"
                  disabled={!selectedOption || verifying}
                  onClick={handleConfirmAnswer}
                  className="px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm flex items-center gap-2 disabled:opacity-50 transition"
                >
                  {verifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verificando...
                    </>
                  ) : (
                    "Confirmar Resposta"
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={finishing}
                  onClick={handleNextOrFinish}
                  className="px-5 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3361] text-[#F4F1E8] font-bold text-sm flex items-center gap-2 disabled:opacity-60 transition"
                >
                  {finishing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Finalizando simulado...
                    </>
                  ) : currentIdx === questions.length - 1 && allAnswered ? (
                    "Ver Resultado"
                  ) : (
                    "Próxima Questão"
                  )}
                </button>
              )}
            </div>
          </>
        )}

        {/* ================= STAGE 4: RESULTADO INLINE ================= */}
        {stage === "result" && result && (
          <div className="flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#082446]">Resultado do Simulado</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#082446]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Hero Banner */}
              <div
                className={`rounded-2xl p-6 text-center space-y-2 border ${
                  result.total_score >= 70
                    ? "bg-emerald-50 border-emerald-200"
                    : "bg-[#F4F1E8] border-[#EA731A]"
                }`}
              >
                <Trophy
                  className={`w-10 h-10 mx-auto ${
                    result.total_score >= 70 ? "text-[#1CA45D]" : "text-[#EA731A]"
                  }`}
                />
                <div className="text-4xl font-extrabold text-[#082446] tabular-nums">
                  {result.total_score}%
                </div>
                <p className="text-sm font-semibold text-[#082446]">{result.headline}</p>
                {result.question_format === "certo_errado" && (
                  <p className="text-xs text-[#6B7280]">
                    Fator Certo/Errado aplicado (cada erro anula um acerto)
                  </p>
                )}
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E5E7EB] p-4 text-center bg-white">
                  <div className="text-xl font-bold text-[#1CA45D] tabular-nums">
                    ✓ {result.correct_count}
                  </div>
                  <div className="text-xs text-[#6B7280] font-medium mt-0.5">Acertos</div>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] p-4 text-center bg-white">
                  <div className="text-xl font-bold text-red-600 tabular-nums">
                    ✕ {result.incorrect_count}
                  </div>
                  <div className="text-xs text-[#6B7280] font-medium mt-0.5">Erros</div>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] p-4 text-center bg-white">
                  <div className="text-xl font-bold text-[#082446] tabular-nums">
                    {fmtTimer(result.time_spent_seconds)}
                  </div>
                  <div className="text-xs text-[#6B7280] font-medium mt-0.5">Tempo</div>
                </div>
              </div>

              {/* CTA exclusivo Moy IA: Gerar Flashcards dos erros */}
              {result.incorrect_count > 0 && onGenerateFlashcardsFromErrors && (
                <button
                  type="button"
                  onClick={() => {
                    const wrongItems = result.review_items
                      .filter((r) => !r.is_correct)
                      .map((r) => `- ${r.statement.slice(0, 140)} (Correta: ${r.correct_option} — ${r.justification.slice(0, 160)})`)
                      .join("\n");
                    onGenerateFlashcardsFromErrors(wrongItems);
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#082446] hover:bg-[#123d2e] text-[#F4F1E8] font-semibold text-sm flex items-center justify-center gap-2 transition"
                >
                  <Layers className="w-4 h-4 text-[#EA731A]" />
                  Gerar Flashcards dos {result.incorrect_count} erros deste simulado
                </button>
              )}

              {/* Revisão das Questões (Accordions) */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#082446]">Revisão das Questões</h3>
                {result.review_items.map((item, idx) => {
                  const open = Boolean(expandedReviewIds[item.question_id]);
                  return (
                    <div
                      key={item.question_id}
                      className="rounded-xl border border-[#E5E7EB] bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReviewIds((prev) => ({
                            ...prev,
                            [item.question_id]: !prev[item.question_id],
                          }))
                        }
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F4F1E8]/50 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.is_correct ? (
                            <CheckCircle2 className="w-4 h-4 text-[#1CA45D] shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                          )}
                          <span className="text-sm font-semibold text-[#082446] truncate">
                            Questão {idx + 1} ({item.discipline_name})
                          </span>
                        </div>
                        {open ? (
                          <ChevronUp className="w-4 h-4 text-[#6B7280] shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#6B7280] shrink-0" />
                        )}
                      </button>

                      {open && (
                        <div className="px-4 pb-4 pt-2 border-t border-[#E5E7EB] space-y-2.5 text-xs leading-relaxed bg-[#F8F9F7]">
                          <p className="text-[#292D32] font-medium">{item.statement}</p>
                          <p>
                            <strong className={item.is_correct ? "text-[#1CA45D]" : "text-red-600"}>
                              Sua resposta:
                            </strong>{" "}
                            {item.selected_option}
                            {item.selected_text ? ` — ${item.selected_text}` : ""}
                          </p>
                          <p>
                            <strong className="text-[#082446]">Resposta correta:</strong>{" "}
                            {item.correct_option}
                            {item.correct_text ? ` — ${item.correct_text}` : ""}
                          </p>
                          <p className="text-[#292D32]">
                            <strong className="text-[#082446]">Explicação:</strong>{" "}
                            {item.justification}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E5E7EB] bg-[#F8F9F7] flex justify-start">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#082446] text-[#082446] hover:bg-[#082446] hover:text-[#F4F1E8] text-sm font-semibold flex items-center gap-2 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar à sessão
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
