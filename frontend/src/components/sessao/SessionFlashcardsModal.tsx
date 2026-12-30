"use client";

import styles from "./session-workspace.module.css";

import { useEffect, useRef, useState } from "react";
import { X, Sparkles, CheckCircle2, Loader2, RotateCcw, Layers } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { cleanFlashcardText } from "@/lib/utils";

interface SessionCard {
  id: string;
  front: string;
  back: string;
  source_reference: string;
  interval_previews?: Record<string, string>;
}

interface SessionFlashcardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: string;
  disciplineName: string;
  topicTitle: string;
  initialFocusContext?: string | null;
}

const GEN_STEPS = [
  "Preparando contexto da disciplina...",
  "Gerando flashcards com IA...",
  "Criando conjunto de flashcards...",
  "Salvando cards...",
  "Configurando revisão espaçada...",
];

const SM2_RATINGS = [
  { key: "esqueci", label: "Esqueci", tone: "bg-red-50 border-red-300 text-red-700 hover:bg-red-100" },
  { key: "errei", label: "Errei", tone: "bg-orange-50 border-orange-300 text-orange-700 hover:bg-orange-100" },
  { key: "dificil", label: "Difícil", tone: "bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200" },
  { key: "regular", label: "Regular", tone: "bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200" },
  { key: "facil", label: "Fácil", tone: "bg-[#F4F1E8] border-[#EA731A] text-[#082446] hover:bg-[#F4F1E8]/60" },
  { key: "perfeito", label: "Perfeito", tone: "bg-[#EA731A] border-[#EA731A] text-white hover:bg-[#d86512]" },
] as const;

export function SessionFlashcardsModal({
  isOpen,
  onClose,
  sessionId,
  disciplineName,
  topicTitle,
  initialFocusContext,
}: SessionFlashcardsModalProps) {
  const [stage, setStage] = useState<"config" | "generating" | "studying" | "done">("config");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<"mista" | "facil" | "media" | "dificil">("mista");
  const [genStepIndex, setGenStepIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [deckTitle, setDeckTitle] = useState("");
  const [cards, setCards] = useState<SessionCard[]>([]);
  const [queue, setQueue] = useState<SessionCard[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [goodCount, setGoodCount] = useState(0);
  const [missedCount, setMissedCount] = useState(0);

  const cancelledRef = useRef(false);
  const cardShownAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!isOpen) return;
    cancelledRef.current = false;
    setErrorMsg(null);
    setStage("config");
    setCards([]);
    setQueue([]);
    setCurrentIdx(0);
    setFlipped(false);
    setGoodCount(0);
    setMissedCount(0);
  }, [isOpen, initialFocusContext]);

  useEffect(() => {
    if (stage !== "generating") return;
    setGenStepIndex(0);
    const interval = setInterval(() => {
      setGenStepIndex((prev) => (prev < GEN_STEPS.length - 1 ? prev + 1 : prev));
    }, 1500);
    return () => clearInterval(interval);
  }, [stage]);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    cancelledRef.current = false;
    setErrorMsg(null);
    setStage("generating");

    try {
      const data = await fetchApi<{ deck_title: string; cards: SessionCard[] }>(
        `/study-sessions/${sessionId}/flashcards`,
        {
          method: "POST",
          body: JSON.stringify({
            count,
            difficulty,
            focus_context: initialFocusContext || undefined,
          }),
        }
      );
      if (cancelledRef.current) return;
      const list = data.cards || [];
      setDeckTitle(data.deck_title || `${disciplineName} — ${topicTitle}`);
      setCards(list);
      setQueue(list);
      setCurrentIdx(0);
      setFlipped(false);
      setGoodCount(0);
      setMissedCount(0);
      cardShownAtRef.current = Date.now();
      setStage("studying");
    } catch (err: any) {
      if (cancelledRef.current) return;
      setErrorMsg(err?.message || "Erro ao gerar flashcards com IA.");
      setStage("config");
    }
  };

  const currentCard = queue[currentIdx];

  const handleRate = async (ratingKey: string) => {
    if (!currentCard || submittingRating) return;
    setSubmittingRating(true);
    const durationMs = Math.max(500, Date.now() - cardShownAtRef.current);

    try {
      await fetchApi(`/study-sessions/${sessionId}/flashcards/${currentCard.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          rating: ratingKey,
          review_duration_ms: durationMs,
        }),
      });
    } catch {
      // Continua a experiência mesmo se falhar telemetria
    } finally {
      setSubmittingRating(false);
    }

    const isMissed = ratingKey === "esqueci" || ratingKey === "errei";
    if (isMissed) {
      setMissedCount((c) => c + 1);
    } else {
      setGoodCount((c) => c + 1);
    }

    // Re-enfileira cards esquecidos/errados 1 vez ao final da rodada (diferencial Moy IA)
    let nextQueue = queue;
    const alreadyRepeated = queue.filter((c) => c.id === currentCard.id).length > 1;
    if (isMissed && !alreadyRepeated) {
      nextQueue = [...queue, currentCard];
      setQueue(nextQueue);
    }

    if (currentIdx + 1 < nextQueue.length) {
      setCurrentIdx((i) => i + 1);
      setFlipped(false);
      cardShownAtRef.current = Date.now();
    } else {
      setStage("done");
    }
  };

  const handleRestart = () => {
    setQueue(cards);
    setCurrentIdx(0);
    setFlipped(false);
    setGoodCount(0);
    setMissedCount(0);
    cardShownAtRef.current = Date.now();
    setStage("studying");
  };

  const progressPct = queue.length > 0 ? Math.round(((currentIdx + 1) / queue.length) * 100) : 0;

  return (
    <div
      className={`${styles.workspace} fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5`}
      style={{ backgroundColor: "rgba(15, 33, 54, 0.65)", backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-[#E5E7EB] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ================= STAGE 1: CONFIGURAR FLASHCARDS ================= */}
        {stage === "config" && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#082446]">Gerar Flashcards</h2>
                <p className="text-sm text-[#6B7280] mt-0.5">
                  Crie flashcards com IA e estude com revisão inteligente.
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

            <div className="px-3.5 py-2.5 rounded-xl bg-[#F4F1E8] border border-[#E5E7EB] text-xs font-semibold text-[#082446]">
              {topicTitle}
              {initialFocusContext && (
                <span className="block text-[11px] font-medium text-[#082446] mt-1">
                  ✓ Foco automático nos erros do seu simulado
                </span>
              )}
            </div>

            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label className="font-semibold text-[#082446]">Quantidade de Cards</label>
                <span className="font-bold text-[#082446] tabular-nums">{count}</span>
              </div>
              <input
                type="range"
                min={3}
                max={20}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full accent-[#EA731A] cursor-pointer"
              />
              <p className="text-xs text-[#6B7280]">
                Recomendado: 5–10 cards por sessão de estudo
              </p>
            </div>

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
                Mista é recomendada para uma revisão equilibrada
              </p>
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
                onClick={handleGenerate}
                className="px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm flex items-center gap-2 shadow-sm transition"
              >
                <Sparkles className="w-4 h-4" />
                Gerar Flashcards
              </button>
            </div>
          </div>
        )}

        {/* ================= STAGE 2: GERANDO FLASHCARDS (5 ETAPAS) ================= */}
        {stage === "generating" && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#082446]">Gerando Flashcards</h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Estamos criando seus flashcards. Isso pode levar alguns segundos.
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
          </div>
        )}

        {/* ================= STAGE 3: ESTUDO COM FLIP & SM-2 (6 NÍVEIS) ================= */}
        {stage === "studying" && currentCard && (
          <div className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#EA731A]" />
                <span className="font-bold text-base text-[#082446]">Flashcards</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#082446]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#6B7280]">
                <span className="font-semibold text-[#082446] tabular-nums">
                  Card {currentIdx + 1} de {queue.length}
                </span>
                <span className="truncate max-w-[70%]">{deckTitle}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F4F1E8] overflow-hidden">
                <div
                  className="h-2 rounded-full bg-[#EA731A] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Card clicável Frente / Verso */}
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`w-full min-h-[210px] rounded-2xl border-2 p-6 text-center flex flex-col items-center justify-center gap-3 transition-all shadow-sm ${
                flipped
                  ? "bg-[#F4F1E8] border-[#EA731A]"
                  : "bg-white border-[#E5E7EB] hover:border-[#082446]"
              }`}
            >
              <span
                className={`text-[11px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full ${
                  flipped
                    ? "bg-[#082446] text-[#F4F1E8]"
                    : "bg-[#082446] text-[#EA731A]"
                }`}
              >
                {flipped ? "RESPOSTA" : "PERGUNTA"}
              </span>
              <p className="text-base sm:text-lg font-semibold text-[#082446] leading-relaxed max-w-md">
                {cleanFlashcardText(flipped ? currentCard.back : currentCard.front)}
              </p>
            </button>

            {!flipped ? (
              <p className="text-center text-xs text-[#6B7280] font-medium">
                Clique no card para ver a resposta
              </p>
            ) : (
              <div className="space-y-2.5">
                <p className="text-center text-xs font-bold text-[#082446]">
                  Quão bem você lembrou?
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {SM2_RATINGS.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      disabled={submittingRating}
                      onClick={() => handleRate(r.key)}
                      className={`py-2 px-1.5 rounded-xl border text-center transition disabled:opacity-50 ${r.tone}`}
                    >
                      <div className="text-xs font-bold leading-tight">{r.label}</div>
                      {currentCard.interval_previews?.[r.key] && (
                        <div className="text-[10px] opacity-80 mt-0.5 tabular-nums">
                          {currentCard.interval_previews[r.key]}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= STAGE 4: REVISÃO COMPLETA ================= */}
        {stage === "done" && (
          <div className="p-8 text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#1CA45D] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-[#082446]">Revisão completa!</h2>
              <p className="text-sm text-[#6B7280] max-w-sm mx-auto">
                Você revisou todos os {cards.length} flashcards desta sessão. Eles já estão agendados na
                sua lista de Flashcards para revisar.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
              <div className="rounded-xl border border-[#E5E7EB] p-3 bg-[#F4F1E8]/60">
                <div className="text-lg font-bold text-[#1CA45D] tabular-nums">{goodCount}</div>
                <div className="text-[11px] text-[#6B7280]">Lembrados</div>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] p-3 bg-[#F4F1E8]/60">
                <div className="text-lg font-bold text-orange-600 tabular-nums">{missedCount}</div>
                <div className="text-[11px] text-[#6B7280]">Para reforçar</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleRestart}
                className="px-4 py-2.5 rounded-xl border border-[#082446] text-[#082446] hover:bg-[#082446] hover:text-[#F4F1E8] text-sm font-semibold flex items-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" />
                Revisar novamente
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm transition"
              >
                Voltar à sessão
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
