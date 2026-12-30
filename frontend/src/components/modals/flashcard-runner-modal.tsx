"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  RotateCw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";

export interface ModalFlashcardItem {
  id: string;
  front: string;
  back: string;
  source_reference?: string;
  state?: string;
  stability?: number;
  difficulty?: number;
  reps?: number;
  lapses?: number;
}

interface FlashcardRunnerModalProps {
  open: boolean;
  cards: ModalFlashcardItem[];
  initialIndex?: number;
  submittingReview?: boolean;
  onRate: (card: ModalFlashcardItem, rating: "again" | "hard" | "good" | "easy") => Promise<void>;
  onPracticeQuestion?: (card: ModalFlashcardItem) => void;
  onClose: () => void;
}

function cleanText(text: string): string {
  return (text || "")
    .replace(/\s*\(P[áa]g\.?\s*\d+\)/gi, "")
    .replace(/\s*[-•—]\s*P[áa]g\.?\s*\d+/gi, "")
    .trim();
}

export function FlashcardRunnerModal({
  open,
  cards,
  initialIndex = 0,
  submittingReview = false,
  onRate,
  onPracticeQuestion,
  onClose,
}: FlashcardRunnerModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentIndex(Math.min(initialIndex, Math.max(0, cards.length - 1)));
      setIsFlipped(false);
      setFinished(false);
    }
  }, [open, initialIndex, cards.length]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const currentCard = cards[currentIndex] || null;

  const handleSelectRating = async (rating: "again" | "hard" | "good" | "easy") => {
    if (!currentCard || submittingReview) return;
    await onRate(currentCard, rating);
    setReviewedInSession((c) => c + 1);
    setIsFlipped(false);
    if (currentIndex + 1 < cards.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      setFinished(true);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (finished || !currentCard || submittingReview) return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (isFlipped && e.key === "1") {
        handleSelectRating("again");
      } else if (isFlipped && e.key === "2") {
        handleSelectRating("hard");
      } else if (isFlipped && e.key === "3") {
        handleSelectRating("good");
      } else if (isFlipped && e.key === "4") {
        handleSelectRating("easy");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!open) return null;

  const progressPct =
    cards.length > 0
      ? Math.round(((finished ? cards.length : currentIndex + 1) / cards.length) * 100)
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Revisão de Flashcards"
      className="olivio-qmodal-backdrop"
      onClick={onClose}
    >
      <div
        className="olivio-qmodal-shell"
        style={{ maxWidth: "760px" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header fixo */}
        <div className="olivio-qmodal-header bg-navy text-cream border-bottom border-[#082446]/12 px-3 px-md-4 py-2.5 d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <span className="badge rounded-pill bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 flex-shrink-0">
              REVISÃO
            </span>
            <div className="min-w-0">
              <div className="fw-extrabold small text-cream text-truncate">
                Revisão Espaçada de Flashcards
              </div>
              <div className="text-[#EA731A]-light" style={{ fontSize: "11px" }}>
                {finished
                  ? "Rodada concluída!"
                  : `Cartão ${currentIndex + 1} de ${cards.length} · ${reviewedInSession} revisado(s)`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Voltar à coleção de flashcards"
            className="btn btn-sm btn-outline-light border-[#082446]/12 text-cream d-inline-flex align-items-center gap-1 px-2.5 py-1 fw-semibold"
          >
            <X className="w-3.5 h-3.5" />
            <span>Voltar à coleção</span>
          </button>
        </div>

        {/* Barra de progresso */}
        <div className="bg-navy-deep px-3 px-md-4 py-2 border-bottom border-forest">
          <div className="progress bg-navy" style={{ height: "6px" }}>
            <div className="progress-bar bg-emerald" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {/* Corpo rolável */}
        <div className="olivio-qmodal-body bg-cream px-3 px-md-4 py-4 d-flex flex-column justify-content-center">
          {finished || !currentCard ? (
            <div className="card bg-white border border-[#082446]/12 rounded-4 p-4 p-md-5 text-center shadow-sm mx-auto" style={{ maxWidth: "520px" }}>
              <div
                className="rounded-4 bg-navy border border-[#082446]/12 text-[#EA731A] d-flex align-items-center justify-content-center mx-auto mb-3 shadow"
                style={{ width: "60px", height: "60px" }}
              >
                <Trophy className="w-7 h-7" />
              </div>
              <h2 className="h4 fw-extrabold text-navy mb-2">Rodada de Revisão Concluída!</h2>
              <p className="small text-secondary mb-4">
                Você revisou <strong>{reviewedInSession}</strong> cartão(ões). O sistema de revisão inteligente já agendou a próxima revisão no momento ideal para você não esquecer.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn btn-primary text-white fw-extrabold px-4"
              >
                Concluir e Voltar
              </button>
            </div>
          ) : (
            <div
              onClick={() => setIsFlipped((prev) => !prev)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") setIsFlipped((prev) => !prev);
              }}
              className="card bg-white border-2 border-[#082446]/12 rounded-4 p-4 p-md-5 shadow-sm d-flex flex-column justify-content-between"
              style={{ minHeight: "320px", cursor: "pointer" }}
            >
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom">
                <span className="badge rounded-pill bg-navy text-[#EA731A] px-3 py-1.5">
                  {isFlipped ? "RESPOSTA" : "PERGUNTA"}
                </span>
                {currentCard.source_reference && (
                  <span className="small text-secondary d-flex align-items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#1CA45D]" />
                    {cleanText(currentCard.source_reference)}
                  </span>
                )}
              </div>

              <div className="py-4 my-auto">
                {!isFlipped ? (
                  <h2 className="h5 fw-extrabold text-navy text-center mb-0" style={{ lineHeight: 1.55 }}>
                    {cleanText(currentCard.front)}
                  </h2>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    <div className="p-3 p-md-4 rounded-3 bg-cream border border-[#082446]/12 text-charcoal">
                      <p className="mb-0 fw-medium olivio-reading-text" style={{ whiteSpace: "pre-line", lineHeight: 1.68 }}>
                        {cleanText(currentCard.back)}
                      </p>
                    </div>
                    {onPracticeQuestion && (
                      <div className="d-flex justify-content-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPracticeQuestion(currentCard);
                          }}
                          className="btn btn-sm btn-emerald fw-bold d-inline-flex align-items-center gap-1.5 shadow-sm"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Gerar Questão deste Card</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3 border-top d-flex align-items-center justify-content-between small text-secondary">
                <span className="d-inline-flex align-items-center gap-1">
                  <RotateCw className="w-3.5 h-3.5 text-[#EA731A]" />
                  {isFlipped ? "Clique no cartão para ver a pergunta" : "Clique ou aperte Espaço para revelar a resposta"}
                </span>
                <span className="d-none d-sm-inline" style={{ fontSize: "11px" }}>
                  Atalhos: Espaço · 1–4 · Esc
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé fixo com botões de avaliação FSRS */}
        {!finished && currentCard && (
          <div className="olivio-qmodal-footer bg-white border-top border-[#082446]/12 px-3 px-md-4 py-3">
            {!isFlipped ? (
              <button
                type="button"
                onClick={() => setIsFlipped(true)}
                className="btn btn-primary text-white fw-extrabold w-100 py-2.5 shadow-sm"
              >
                Virar cartão · Revelar Resposta (Espaço)
              </button>
            ) : (
              <div className="row g-2">
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => handleSelectRating("again")}
                    className="btn btn-outline-danger w-100 fw-bold py-2 small"
                  >
                    1 · Errei
                  </button>
                </div>
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => handleSelectRating("hard")}
                    className="btn btn-outline-warning text-navy w-100 fw-bold py-2 small"
                  >
                    2 · Difícil
                  </button>
                </div>
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => handleSelectRating("good")}
                    className="btn btn-primary text-white w-100 fw-bold py-2 small d-inline-flex align-items-center justify-content-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>3 · Bom</span>
                  </button>
                </div>
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => handleSelectRating("easy")}
                    className="btn bg-[#082446] text-white w-100 fw-bold py-2 small"
                  >
                    4 · Fácil
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
