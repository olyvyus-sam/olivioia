"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  Layers,
  Maximize2,
  Minimize2,
  Plus,
  Sparkles,
  Trophy,
  Type,
  X,
  XCircle,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import {
  ExamSubmitSummary,
  NormalizedQuestion,
  QuestionAttemptFeedback,
  QuestionModalConfig,
  QuestionModalMode,
} from "@/types/question-modal";

interface QuestionRunnerModalProps {
  config: QuestionModalConfig;
  onClose: () => void;
  onAppendQuestion: (q: NormalizedQuestion, jumpToNew?: boolean) => void;
}

function dedupeModalQuestions(list: NormalizedQuestion[]): NormalizedQuestion[] {
  const seenIds = new Set<string>();
  const seenStmts = new Set<string>();
  const out: NormalizedQuestion[] = [];
  for (const q of list) {
    if (!q || !q.statement) continue;
    const norm = q.statement
      .replace(/^\s*\[T[óo]pico:[^\]]*\]\s*/i, "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .slice(0, 220);
    if (seenIds.has(q.id) || (norm && seenStmts.has(norm))) continue;
    seenIds.add(q.id);
    if (norm) seenStmts.add(norm);
    out.push(q);
  }
  return out;
}

export function QuestionRunnerModal({
  config,
  onClose,
  onAppendQuestion,
}: QuestionRunnerModalProps) {
  const [mode, setMode] = useState<QuestionModalMode>(config.mode);
  const [questions, setQuestions] = useState<NormalizedQuestion[]>(() => dedupeModalQuestions(config.questions));
  const [currentIndex, setCurrentIndex] = useState<number>(config.initialIndex ?? 0);
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>(
    () => ({ ...(config.initialAnswers ?? {}) })
  );
  const [feedbackMap, setFeedbackMap] = useState<Record<string, QuestionAttemptFeedback>>({});
  const [strikedMap, setStrikedMap] = useState<Record<string, Record<string, boolean>>>({});
  const [flaggedMap, setFlaggedMap] = useState<Record<string, boolean>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [examSummary, setExamSummary] = useState<ExamSubmitSummary | null>(null);
  const [reviewFilter, setReviewFilter] = useState<"all" | "wrong" | "correct">("all");
  const [expanded, setExpanded] = useState(false);
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
  const [elapsedSeconds, setElapsedSeconds] = useState(
    () => Number(config.initialElapsedSeconds ?? 0)
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [generatingMore, setGeneratingMore] = useState(false);
  const questionStartRef = useRef<number>(Date.now());

  // Sincroniza quando config muda (ex.: loading -> questões prontas ou +1 questão adicionada)
  useEffect(() => {
    setMode(config.mode);
    setQuestions(dedupeModalQuestions(config.questions));
    if (typeof config.initialIndex === "number" && config.initialIndex < config.questions.length) {
      setCurrentIndex(config.initialIndex);
    }
    // Pre-popula feedback no modo review
    if (config.mode === "review") {
      const initialFb: Record<string, QuestionAttemptFeedback> = {};
      const initialSel: Record<string, string> = {};
      config.questions.forEach((q) => {
        if (q.user_selected_option) initialSel[q.id] = q.user_selected_option;
        if (q.correct_option) {
          initialFb[q.id] = {
            is_correct: Boolean(
              q.user_is_correct ??
                (q.user_selected_option &&
                  q.user_selected_option.toUpperCase() === q.correct_option.toUpperCase())
            ),
            correct_option: q.correct_option,
            justification: q.justification || "",
            distractor_explanations: q.distractor_explanations,
            source_reference: q.source_reference,
          };
        }
      });
      setSelectedMap(initialSel);
      setFeedbackMap(initialFb);
    }
  }, [config]);

  // Trava scroll do body + restaura fonte salva
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    try {
      const savedScale = localStorage.getItem("olivio-qmodal-font");
      if (savedScale === "sm" || savedScale === "md" || savedScale === "lg") {
        setFontScale(savedScale);
      }
    } catch {}
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Autosave do rascunho (MOY-FIX-01): respostas e tempo para retomada posterior.
  const progressRef = useRef({ selectedMap, elapsedSeconds });
  progressRef.current = { selectedMap, elapsedSeconds };
  useEffect(() => {
    if (mode !== "exam" || examSummary || !config.onExamProgress) return;
    const onAnswerTimer = setTimeout(() => {
      config.onExamProgress?.(progressRef.current.selectedMap, progressRef.current.elapsedSeconds);
    }, 1200);
    return () => clearTimeout(onAnswerTimer);
  }, [selectedMap, mode, examSummary, config]);
  useEffect(() => {
    if (mode !== "exam" || examSummary || !config.onExamProgress) return;
    const interval = setInterval(() => {
      config.onExamProgress?.(progressRef.current.selectedMap, progressRef.current.elapsedSeconds);
    }, 15000);
    return () => clearInterval(interval);
  }, [mode, examSummary, config]);

  // Cronômetro ao vivo no modo exam
  useEffect(() => {
    if (mode !== "exam" || examSummary || config.isLoading) return;
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [mode, examSummary, config.isLoading]);

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [currentIndex]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const visibleQuestions = useMemo(() => {
    if (mode !== "review" || reviewFilter === "all") return questions;
    return questions.filter((q) => {
      const fb = feedbackMap[q.id];
      if (!fb) return true;
      return reviewFilter === "wrong" ? !fb.is_correct : fb.is_correct;
    });
  }, [questions, mode, reviewFilter, feedbackMap]);

  const safeIndex = Math.min(currentIndex, Math.max(0, visibleQuestions.length - 1));
  const currentQ = visibleQuestions[safeIndex] || null;
  const currentSelected = currentQ ? selectedMap[currentQ.id] : undefined;
  const currentFeedback = currentQ ? feedbackMap[currentQ.id] : undefined;

  const handleRequestClose = () => {
    if (mode === "exam" && !examSummary && Object.keys(selectedMap).length > 0) {
      const ok = window.confirm(
        "Você tem um simulado em andamento. Deseja realmente fechar o modal agora?"
      );
      if (!ok) return;
    }
    onClose();
  };

  const handleSelectOption = (letter: string) => {
    if (!currentQ) return;
    if (mode === "review") return;
    if (mode === "practice" && currentFeedback) return;
    setSelectedMap((prev) => ({ ...prev, [currentQ.id]: letter }));
  };

  const handleToggleStrike = (letter: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!currentQ) return;
    setStrikedMap((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...(prev[currentQ.id] || {}),
        [letter]: !prev[currentQ.id]?.[letter],
      },
    }));
  };

  const handleConfirmPracticeAnswer = async () => {
    if (!currentQ || !currentSelected || submittingId) return;
    setSubmittingId(currentQ.id);
    const spent = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000));
    try {
      const res = await fetchApi<any>(`/questions/${currentQ.id}/attempt`, {
        method: "POST",
        body: JSON.stringify({
          selected_option: currentSelected,
          time_spent_seconds: spent,
        }),
      });
      const fb: QuestionAttemptFeedback = {
        is_correct: Boolean(res.is_correct),
        correct_option: String(res.correct_option || currentQ.correct_option || "").toUpperCase(),
        justification: res.justification || currentQ.justification || "",
        distractor_explanations:
          res.distractor_explanations || currentQ.distractor_explanations,
        source_reference: res.source_reference || currentQ.source_reference,
      };
      setFeedbackMap((prev) => ({ ...prev, [currentQ.id]: fb }));
      config.onAnswerSubmitted?.(currentQ.id, currentSelected, fb);
      if (config.isReviewContext) {
        fetchApi(`/error-notebook/${currentQ.id}/mark-reviewed`, { method: "POST" }).catch(() => {});
      }
    } catch {
      // Fallback caso seja uma questão local sem persistência no endpoint /attempt
      if (currentQ.correct_option) {
        const fb: QuestionAttemptFeedback = {
          is_correct: currentSelected.toUpperCase() === currentQ.correct_option.toUpperCase(),
          correct_option: currentQ.correct_option.toUpperCase(),
          justification: currentQ.justification || "",
          distractor_explanations: currentQ.distractor_explanations,
          source_reference: currentQ.source_reference,
        };
        setFeedbackMap((prev) => ({ ...prev, [currentQ.id]: fb }));
        config.onAnswerSubmitted?.(currentQ.id, currentSelected, fb);
      if (config.isReviewContext) {
        fetchApi(`/error-notebook/${currentQ.id}/mark-reviewed`, { method: "POST" }).catch(() => {});
      }
      } else {
        showToast("Não foi possível registrar a resposta agora.");
      }
    } finally {
      setSubmittingId(null);
    }
  };

  const handleFinishExam = async () => {
    if (!config.onSubmitExam || submittingExam) return;
    const answeredCount = Object.keys(selectedMap).length;
    if (answeredCount < questions.length) {
      const ok = window.confirm(
        `Você respondeu ${answeredCount} de ${questions.length} questões. Deseja finalizar e corrigir o simulado agora?`
      );
      if (!ok) return;
    }
    setSubmittingExam(true);
    try {
      const summary = await config.onSubmitExam(selectedMap, elapsedSeconds);
      if (summary) {
        setExamSummary(summary);
        if (summary.reviewed_questions && summary.reviewed_questions.length > 0) {
          setQuestions(summary.reviewed_questions);
          const fbMap: Record<string, QuestionAttemptFeedback> = {};
          summary.reviewed_questions.forEach((rq) => {
            if (rq.correct_option) {
              fbMap[rq.id] = {
                is_correct: Boolean(
                  rq.user_is_correct ??
                    (selectedMap[rq.id] &&
                      selectedMap[rq.id].toUpperCase() === rq.correct_option.toUpperCase())
                ),
                correct_option: rq.correct_option.toUpperCase(),
                justification: rq.justification || "",
                distractor_explanations: rq.distractor_explanations,
                source_reference: rq.source_reference,
              };
            }
          });
          setFeedbackMap(fbMap);
        }
      }
    } catch {
      showToast("Erro ao finalizar simulado. Tente novamente.");
    } finally {
      setSubmittingExam(false);
    }
  };

  const handleSaveToFlashcard = async () => {
    if (!currentQ) return;
    try {
      const gabarito = currentFeedback?.correct_option || currentQ.correct_option || "";
      const just = currentFeedback?.justification || currentQ.justification || "";
      await fetchApi("/flashcards/", {
        method: "POST",
        body: JSON.stringify({
          front: `[${currentQ.discipline_name || "Questão"}] ${currentQ.statement.slice(0, 800)}`,
          back: `Gabarito: ${gabarito}\n\n${just}`,
          source_reference: currentQ.source_reference || `Questão • ${currentQ.id.slice(0, 8)}`,
        }),
      });
      showToast("Questão salva nos seus Flashcards!");
    } catch {
      showToast("Não foi possível salvar nos Flashcards agora.");
    }
  };

  const handleGenerateAnother = async () => {
    if (!config.onGenerateAnother || generatingMore) return;
    setGeneratingMore(true);
    try {
      const nextQ = await config.onGenerateAnother();
      if (nextQ) {
        onAppendQuestion(nextQ, true);
        showToast("Nova questão gerada!");
      }
    } catch {
      showToast("Não foi possível gerar outra questão agora.");
    } finally {
      setGeneratingMore(false);
    }
  };

  // Atalhos de teclado
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "Escape") {
        e.preventDefault();
        handleRequestClose();
        return;
      }
      if (config.isLoading || examSummary || !currentQ) return;
      const key = e.key.toUpperCase();
      if (["A", "B", "C", "D", "E"].includes(key)) {
        const exists = currentQ.options.some((o) => o.letter.toUpperCase() === key);
        if (exists) handleSelectOption(key);
      } else if (["1", "2", "3", "4", "5"].includes(key)) {
        const idx = Number(key) - 1;
        if (currentQ.options[idx]) handleSelectOption(currentQ.options[idx].letter);
      } else if (e.key === "ArrowRight" && safeIndex < visibleQuestions.length - 1) {
        setCurrentIndex(safeIndex + 1);
      } else if (e.key === "ArrowLeft" && safeIndex > 0) {
        setCurrentIndex(safeIndex - 1);
      } else if (e.key === "Enter") {
        if (mode === "practice" && !currentFeedback && currentSelected) {
          e.preventDefault();
          handleConfirmPracticeAnswer();
        } else if (mode === "practice" && currentFeedback && safeIndex < visibleQuestions.length - 1) {
          e.preventDefault();
          setCurrentIndex(safeIndex + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const cycleFont = () => {
    const next = fontScale === "sm" ? "md" : fontScale === "md" ? "lg" : "sm";
    setFontScale(next);
    try {
      localStorage.setItem("olivio-qmodal-font", next);
    } catch {}
  };

  const fontSizePx = fontScale === "sm" ? "14px" : fontScale === "lg" ? "17.5px" : "15.5px";
  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const answeredCount = Object.keys(selectedMap).length;
  const correctCount = Object.values(feedbackMap).filter((f) => f.is_correct).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={config.title || "Resolução de Questões"}
      className="olivio-qmodal-backdrop"
      onClick={handleRequestClose}
    >
      <div
        className={`olivio-qmodal-shell ${expanded ? "is-expanded" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ═══ HEADER FIXO ═══ */}
        <div className="olivio-qmodal-header bg-navy text-cream border-bottom border-gold px-3 px-md-4 py-2.5 d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <span className="badge rounded-pill bg-forest text-gold border border-gold flex-shrink-0">
              {mode === "exam" ? "SIMULADO" : mode === "review" ? "REVISÃO" : "PRÁTICA"}
            </span>
            <div className="min-w-0">
              <div className="fw-extrabold small text-cream text-truncate">
                {config.title || "Caderno de Questões MOY"}
              </div>
              {config.subtitle && (
                <div className="text-gold-light text-truncate" style={{ fontSize: "11px" }}>
                  {config.subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="d-flex align-items-center gap-1.5 flex-shrink-0">
            {mode === "exam" && !examSummary && (
              <span className="badge bg-navy-deep border border-gold text-gold d-inline-flex align-items-center gap-1 px-2.5 py-1.5 font-monospace">
                <Clock className="w-3.5 h-3.5" />
                {formatTime(elapsedSeconds)}
              </span>
            )}

            <button
              type="button"
              onClick={cycleFont}
              title="Alterar tamanho da fonte (A- / A+)"
              className="btn btn-sm btn-outline-light border-secondary text-cream px-2 py-1 d-inline-flex align-items-center gap-1"
            >
              <Type className="w-3.5 h-3.5" />
              <span className="d-none d-sm-inline" style={{ fontSize: "11px" }}>
                {fontScale === "sm" ? "A-" : fontScale === "lg" ? "A+" : "A"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              title={expanded ? "Tamanho padrão" : "Expandir modal"}
              className="btn btn-sm btn-outline-light border-secondary text-cream p-1.5 d-none d-md-inline-flex"
            >
              {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="Fechar modal de questões"
              className="btn btn-sm btn-outline-light border-gold text-gold p-1.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ═══ MAPA DE QUESTÕES + FILTRO REVIEW ═══ */}
        {!config.isLoading && !examSummary && questions.length > 0 && (
          <div className="px-3 px-md-4 py-2 bg-navy-deep border-bottom border-forest d-flex align-items-center justify-content-between gap-2 flex-wrap">
            <div className="d-flex align-items-center gap-1.5 overflow-auto pb-1 pb-sm-0" style={{ maxWidth: "100%" }}>
              {visibleQuestions.map((q, idx) => {
                const fb = feedbackMap[q.id];
                const isSel = Boolean(selectedMap[q.id]);
                const isCurrent = idx === safeIndex;
                const isFlagged = Boolean(flaggedMap[q.id]);
                let cls = "bg-navy text-cream border-secondary";
                if (fb) {
                  cls = fb.is_correct
                    ? "bg-success text-white border-success"
                    : "bg-danger text-white border-danger";
                } else if (isSel) {
                  cls = "bg-gold text-navy border-gold fw-extrabold";
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`btn btn-sm rounded-2 px-2 py-0.5 position-relative flex-shrink-0 ${cls} ${
                      isCurrent ? "ring-2 ring-warning shadow-sm" : "opacity-85"
                    }`}
                    style={{
                      fontSize: "11px",
                      minWidth: "30px",
                      outline: isCurrent ? "2px solid #D6B46A" : "none",
                      outlineOffset: "1px",
                    }}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span
                        className="position-absolute top-0 start-100 translate-middle rounded-circle bg-warning"
                        style={{ width: "6px", height: "6px" }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {mode === "review" ? (
              <div className="d-flex gap-1">
                {[
                  { k: "all", l: "Todas" },
                  { k: "wrong", l: "Erradas" },
                  { k: "correct", l: "Certas" },
                ].map((f) => (
                  <button
                    key={f.k}
                    type="button"
                    onClick={() => {
                      setReviewFilter(f.k as any);
                      setCurrentIndex(0);
                    }}
                    className={`btn btn-sm rounded-pill px-2.5 py-0.5 ${
                      reviewFilter === f.k
                        ? "btn-gold text-navy fw-bold"
                        : "btn-outline-light border-secondary text-cream"
                    }`}
                    style={{ fontSize: "11px" }}
                  >
                    {f.l}
                  </button>
                ))}
              </div>
            ) : (
              <div className="small text-gold-light fw-bold flex-shrink-0" style={{ fontSize: "11px" }}>
                {mode === "exam"
                  ? `${answeredCount}/${questions.length} respondidas`
                  : `${Object.keys(feedbackMap).length}/${questions.length} corrigidas · ${correctCount} acerto(s)`}
              </div>
            )}
          </div>
        )}

        {/* ═══ CORPO ROLÁVEL ═══ */}
        <div className="olivio-qmodal-body bg-cream px-3 px-md-4 py-3 py-md-4">
          {toastMsg && (
            <div className="alert alert-success border border-success rounded-3 py-2 px-3 small fw-bold d-flex align-items-center gap-2 mb-3 shadow-sm">
              <Sparkles className="w-4 h-4 flex-shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {config.isLoading ? (
            <div className="py-5 text-center d-flex flex-column align-items-center gap-3">
              <div className="spinner-border text-gold" role="status" style={{ width: "2.5rem", height: "2.5rem" }} />
              <div>
                <div className="fw-extrabold text-navy mb-1">
                  {config.loadingMessage || "Elaborando questão calibrada no estilo da banca..."}
                </div>
                <div className="small text-secondary">
                  Aguarde alguns segundos — sua questão abrirá automaticamente aqui.
                </div>
              </div>
            </div>
          ) : examSummary ? (
            /* ═══ RESULTADO DO SIMULADO ═══ */
            <div className="card bg-white border border-gold rounded-4 p-4 text-center shadow-sm mx-auto" style={{ maxWidth: "620px" }}>
              <div
                className="rounded-4 bg-navy border border-gold text-gold d-flex align-items-center justify-content-center mx-auto mb-3 shadow"
                style={{ width: "60px", height: "60px" }}
              >
                <Trophy className="w-7 h-7" />
              </div>
              <h2 className="h4 fw-extrabold text-navy mb-1">Simulado Concluído!</h2>
              <p className="small text-secondary mb-4">
                Confira seu desempenho geral e revise cada questão comentada.
              </p>

              <div className="row g-3 mb-4">
                <div className="col-4">
                  <div className="p-3 rounded-3 bg-cream border border-gold">
                    <div className="small text-secondary fw-bold">NOTA</div>
                    <div className="h4 fw-extrabold text-navy mb-0">
                      {Math.round(examSummary.score_percentage)}%
                    </div>
                  </div>
                </div>
                <div className="col-4">
                  <div className="p-3 rounded-3 bg-cream border border-gold">
                    <div className="small text-secondary fw-bold">ACERTOS</div>
                    <div className="h4 fw-extrabold text-emerald mb-0">
                      {examSummary.correct_count}/{examSummary.total_questions}
                    </div>
                  </div>
                </div>
                <div className="col-4">
                  <div className="p-3 rounded-3 bg-cream border border-gold">
                    <div className="small text-secondary fw-bold">TEMPO</div>
                    <div className="h4 fw-extrabold text-navy mb-0 font-monospace">
                      {formatTime(examSummary.time_spent_seconds ?? elapsedSeconds)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="d-flex flex-wrap justify-content-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setExamSummary(null);
                    setMode("review");
                    setCurrentIndex(0);
                  }}
                  className="btn btn-gold text-navy fw-extrabold px-4"
                >
                  Revisar Questões Comentadas
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn btn-outline-secondary px-4 fw-semibold"
                >
                  Fechar
                </button>
              </div>
            </div>
          ) : !currentQ ? (
            <div className="py-5 text-center text-secondary small">
              Nenhuma questão disponível neste filtro.
            </div>
          ) : (
            /* ═══ EXIBIÇÃO DA QUESTÃO ═══ */
            <div className="d-flex flex-column gap-3">
              {/* Metadados da questão */}
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="d-flex flex-wrap align-items-center gap-1.5">
                  <span className="badge bg-navy text-gold">
                    Questão {safeIndex + 1} de {visibleQuestions.length}
                  </span>
                  {currentQ.discipline_name && (
                    <span className="badge bg-white text-navy border border-gold">
                      {currentQ.discipline_name}
                    </span>
                  )}
                  {currentQ.board_name && (
                    <span className="badge bg-forest text-gold border border-gold">
                      {currentQ.board_name}
                    </span>
                  )}
                  {currentQ.is_ai_generated && (
                    <span className="badge bg-navy-deep text-emerald border border-success">
                      Elaborada por IA
                    </span>
                  )}
                </div>

                {mode === "exam" && (
                  <button
                    type="button"
                    onClick={() =>
                      setFlaggedMap((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                    }
                    className={`btn btn-sm rounded-pill d-inline-flex align-items-center gap-1 ${
                      flaggedMap[currentQ.id] ? "btn-warning text-navy fw-bold" : "btn-outline-secondary"
                    }`}
                    style={{ fontSize: "11px" }}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{flaggedMap[currentQ.id] ? "Marcada p/ revisão" : "Marcar p/ revisão"}</span>
                  </button>
                )}
              </div>

              {/* Enunciado */}
              <div
                className="card bg-white border border-gold rounded-4 p-3 p-md-4 shadow-sm text-charcoal"
                style={{ fontSize: fontSizePx, lineHeight: 1.68 }}
              >
                <p className="mb-0 fw-medium olivio-reading-text" style={{ whiteSpace: "pre-line" }}>
                  {currentQ.statement}
                </p>
              </div>

              {/* Alternativas */}
              <div className="d-flex flex-column gap-2">
                {currentQ.options.map((opt) => {
                  const isSelected = currentSelected?.toUpperCase() === opt.letter.toUpperCase();
                  const isStriked = Boolean(strikedMap[currentQ.id]?.[opt.letter]);
                  const isCorrect =
                    currentFeedback &&
                    currentFeedback.correct_option.toUpperCase() === opt.letter.toUpperCase();
                  const isWrongSelected =
                    currentFeedback && isSelected && !currentFeedback.is_correct;

                  let cardClass = "bg-white border-secondary border-opacity-25 text-charcoal";
                  if (isCorrect) {
                    cardClass = "bg-success bg-opacity-10 border-2 border-success text-navy fw-semibold";
                  } else if (isWrongSelected) {
                    cardClass = "bg-danger bg-opacity-10 border-2 border-danger text-navy";
                  } else if (isSelected) {
                    cardClass = "bg-navy text-cream border-2 border-gold shadow-sm";
                  }

                  return (
                    <div
                      key={opt.letter}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectOption(opt.letter)}
                      onContextMenu={(e) => handleToggleStrike(opt.letter, e)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectOption(opt.letter);
                        }
                      }}
                      className={`olivio-qmodal-option rounded-3 border p-3 d-flex align-items-start justify-content-between gap-2 ${cardClass}`}
                      style={{
                        fontSize: fontSizePx,
                        cursor: mode === "review" || currentFeedback ? "default" : "pointer",
                        opacity: isStriked && !isSelected && !isCorrect ? 0.55 : 1,
                      }}
                    >
                      <div className="d-flex align-items-start gap-2.5 flex-grow-1">
                        <span
                          className={`badge rounded-pill flex-shrink-0 mt-0.5 ${
                            isCorrect
                              ? "bg-success text-white"
                              : isWrongSelected
                              ? "bg-danger text-white"
                              : isSelected
                              ? "bg-gold text-navy"
                              : "bg-navy text-gold"
                          }`}
                          style={{ minWidth: "28px", fontSize: "12px" }}
                        >
                          {opt.letter}
                        </span>
                        <span
                          className="olivio-reading-text flex-grow-1"
                          style={{
                            lineHeight: 1.6,
                            textDecoration: isStriked && !isCorrect ? "line-through" : "none",
                          }}
                        >
                          {opt.text}
                        </span>
                      </div>

                      <div className="d-flex align-items-center gap-1 flex-shrink-0">
                        {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald" />}
                        {isWrongSelected && <XCircle className="w-5 h-5 text-danger" />}
                        {!currentFeedback && mode !== "review" && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleStrike(opt.letter, e)}
                            title={isStriked ? "Restaurar alternativa" : "Riscar alternativa eliminada"}
                            className={`btn btn-sm p-1 border-0 ${
                              isSelected ? "text-gold" : "text-secondary opacity-75"
                            }`}
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gabarito e Comentário (Practice após responder ou Review) */}
              {currentFeedback && (
                <div
                  className={`card rounded-4 p-3 p-md-4 border-2 shadow-sm ${
                    currentFeedback.is_correct
                      ? "bg-success bg-opacity-10 border-success"
                      : "bg-danger bg-opacity-10 border-danger"
                  }`}
                >
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <div className="fw-extrabold text-navy d-flex align-items-center gap-2">
                      {currentFeedback.is_correct ? (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-emerald" />
                          <span>Resposta Correta! Gabarito: {currentFeedback.correct_option}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-5 h-5 text-danger" />
                          <span>Gabarito Oficial: {currentFeedback.correct_option}</span>
                        </>
                      )}
                    </div>

                    <div className="d-flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={handleSaveToFlashcard}
                        className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
                        style={{ fontSize: "11px" }}
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Criar Flashcard</span>
                      </button>
                      <Link
                        href={`/tutor?q=${encodeURIComponent(
                          `Explique esta questão e por que o gabarito é ${currentFeedback.correct_option}: "${currentQ.statement.slice(0, 350)}"`
                        )}`}
                        onClick={onClose}
                        className="btn btn-sm btn-navy text-gold fw-bold d-inline-flex align-items-center gap-1"
                        style={{ fontSize: "11px" }}
                      >
                        <Bot className="w-3.5 h-3.5" />
                        <span>Tutor Virtual</span>
                      </Link>
                    </div>
                  </div>

                  {currentFeedback.justification && (
                    <p className="small text-charcoal mb-2 olivio-reading-text" style={{ lineHeight: 1.68 }}>
                      <strong>Justificativa:</strong> {currentFeedback.justification}
                    </p>
                  )}

                  {currentFeedback.source_reference && (
                    <div className="small text-secondary">
                      <strong>Fonte:</strong> {currentFeedback.source_reference}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ═══ RODAPÉ FIXO DE AÇÕES (ZERO CORTE NO MOBILE) ═══ */}
        {!config.isLoading && !examSummary && currentQ && (
          <div className="olivio-qmodal-footer bg-white border-top border-gold px-3 px-md-4 py-2.5">
            <div className="olivio-qmodal-footer-grid">
              <div className="olivio-qmodal-footer-nav">
                <button
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={() => setCurrentIndex(safeIndex - 1)}
                  className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 fw-semibold"
                >
                  <ChevronLeft className="w-4 h-4 flex-shrink-0" />
                  <span>Anterior</span>
                </button>

                {config.onGenerateAnother && mode === "practice" && (
                  <button
                    type="button"
                    disabled={generatingMore}
                    onClick={handleGenerateAnother}
                    className="btn btn-sm btn-outline-secondary border-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{generatingMore ? "Gerando..." : "+1 Questão"}</span>
                  </button>
                )}

                {safeIndex < visibleQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex(safeIndex + 1)}
                    className="btn btn-sm btn-navy text-gold fw-bold d-inline-flex align-items-center gap-1 px-3"
                  >
                    <span>Próxima</span>
                    <ChevronRight className="w-4 h-4 flex-shrink-0" />
                  </button>
                ) : (
                  mode !== "exam" && (
                    <button
                      type="button"
                      onClick={onClose}
                      className="btn btn-sm btn-navy text-gold fw-bold px-3"
                    >
                      Concluir
                    </button>
                  )
                )}
              </div>

              {(mode === "exam" || (mode === "practice" && !currentFeedback)) && (
                <div className="olivio-qmodal-footer-primary">
                  {mode === "practice" && !currentFeedback && (
                    <button
                      type="button"
                      disabled={!currentSelected || Boolean(submittingId)}
                      onClick={handleConfirmPracticeAnswer}
                      className="btn btn-gold text-navy fw-extrabold px-4 shadow-sm"
                    >
                      {submittingId ? "Corrigindo..." : "Confirmar Resposta"}
                    </button>
                  )}

                  {mode === "exam" && (
                    <button
                      type="button"
                      disabled={submittingExam}
                      onClick={handleFinishExam}
                      className="btn btn-emerald fw-extrabold px-4 shadow-sm"
                    >
                      {submittingExam ? "Finalizando..." : "Finalizar Simulado"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
