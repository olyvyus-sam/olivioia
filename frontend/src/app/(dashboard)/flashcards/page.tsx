"use client";

import { useEffect, useState } from "react";
import {
  Layers,
  Sparkles,
  RotateCw,
  CheckCircle,
  Plus,
  Clock,
  BookOpen,
  RefreshCw,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

interface Flashcard {
  id: string;
  front: string;
  back: string;
  source_reference: string;
  state: "new" | "learning" | "review" | "relearning" | string;
  difficulty: number;
  stability: number;
  reps: number;
  lapses: number;
  next_review_at: string;
}

export default function FlashcardsPage() {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Modal de geração por tema específico
  const [isGenerating, setIsGenerating] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateTheme, setGenerateTheme] = useState("");
  const [generateCount, setGenerateCount] = useState(10);

  const loadDailyBatch = async (forceNewBatch: boolean = false) => {
    try {
      setLoading(true);
      const endpoint = forceNewBatch
        ? "/flashcards/daily-batch?force_new=true"
        : "/flashcards/daily-batch";
      const data = await fetchApi<Flashcard[]>(endpoint);
      setCards(data || []);
      setCurrentIndex(0);
      setIsFlipped(false);
      if (forceNewBatch) {
        setReviewedCount(0);
      }
    } catch (err) {
      console.error("Erro ao carregar lote diário de flashcards:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDailyBatch(false);
  }, []);

  const currentCard = cards[currentIndex];
  const isDeckFinished = !loading && cards.length > 0 && currentIndex >= cards.length;

  // Ao marcar o card como visto/avaliado, registra no FSRS; se foi o 10º (último do lote), já prepara/permite criar novo lote
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showGenerateModal || submittingReview || loading || cards.length === 0) return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (isFlipped && e.key === "1") {
        handleRating("again");
      } else if (isFlipped && e.key === "2") {
        handleRating("hard");
      } else if (isFlipped && e.key === "3") {
        handleRating("good");
      } else if (isFlipped && e.key === "4") {
        handleRating("easy");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // olivio-fsrs-shortcuts
  });

  const handleRating = async (rating: "again" | "hard" | "good" | "easy") => {
    if (!currentCard || submittingReview) return;
    setSubmittingReview(true);

    try {
      await fetchApi(`/flashcards/${currentCard.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          rating,
          review_duration_ms: 8000,
        }),
      });
    } catch {
      // Continua fluido mesmo se houver oscilação
    } finally {
      setSubmittingReview(false);
      setIsFlipped(false);
      setReviewedCount((prev) => prev + 1);
      setCurrentIndex((prev) => prev + 1);
    }
  };

  // Quando todos os 10 flashcards do lote são marcados como vistos, cria automaticamente um novo lote de 10
  useEffect(() => {
    if (isDeckFinished && cards.length > 0) {
      const timer = setTimeout(() => {
        loadDailyBatch(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isDeckFinished, cards.length]);

  const handleGenerateByTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!generateTheme.trim() || isGenerating) return;

    setIsGenerating(true);
    try {
      const created = await fetchApi<Flashcard[]>("/flashcards/generate-from-rag", {
        method: "POST",
        body: JSON.stringify({
          theme: generateTheme.trim(),
          count: generateCount,
        }),
      });
      if (created && created.length > 0) {
        setCards(created);
        setCurrentIndex(0);
        setIsFlipped(false);
      }
      setShowGenerateModal(false);
      setGenerateTheme("");
    } catch (err: any) {
      alert(err.message || "Erro ao gerar lote de flashcards.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Cabeçalho Navy & Gold */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 bg-navy text-cream p-4 p-sm-5 rounded-4 border border-gold shadow-sm">
        <div>
          <h1 className="h4 fw-extrabold text-cream d-flex align-items-center gap-2 mb-1">
            <Layers className="w-6 h-6 text-gold" />
            <span>Desafio Diário de Memorização: 10 Cartões Rápidos</span>
          </h1>
          <p className="small text-cream opacity-80 mb-0">
            Vire cada cartão para testar sua memória nos pontos mais cobrados da prova. Ao concluir os 10 cartões do dia, uma nova rodada inédita é liberada automaticamente para você!
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => loadDailyBatch(true)}
            className="btn btn-outline-light border-gold text-cream btn-sm d-inline-flex align-items-center gap-1.5 px-3 py-2 rounded-3 fw-bold"
          >
            <RefreshCw className={`w-4 h-4 text-gold ${loading ? "animate-spin" : ""}`} />
            <span>Sortear +10 Novos Cartões</span>
          </button>
          <button
            type="button"
            onClick={() => setShowGenerateModal(true)}
            className="btn btn-gold btn-sm d-inline-flex align-items-center gap-1.5 px-3 py-2 rounded-3 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Escolher Assunto</span>
          </button>
        </div>
      </div>

      {/* Métricas do Lote Diário (10 Cartões) */}
      <div className="row row-cols-1 row-cols-sm-3 g-3">
        <div className="col">
          <div className="card card-premium bg-white p-3.5 d-flex flex-row align-items-center justify-content-between">
            <div>
              <p className="text-xs font-semibold text-secondary uppercase mb-0.5">
                Progresso da Rodada
              </p>
              <p className="h4 fw-extrabold text-navy mb-0">
                {loading
                  ? "..."
                  : `${Math.min(currentIndex + 1, cards.length)} de ${cards.length} Cartões`}
              </p>
            </div>
            <div
              className="rounded-3 bg-navy text-gold d-flex align-items-center justify-content-center"
              style={{ width: "42px", height: "42px" }}
            >
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="col">
          <div className="card card-premium bg-white p-3.5 d-flex flex-row align-items-center justify-content-between">
            <div>
              <p className="text-xs font-semibold text-secondary uppercase mb-0.5">
                Cartões Dominados Hoje
              </p>
              <p className="h4 fw-extrabold text-emerald mb-0">{reviewedCount}</p>
            </div>
            <div
              className="rounded-3 bg-forest text-emerald d-flex align-items-center justify-content-center"
              style={{ width: "42px", height: "42px" }}
            >
              <CheckCircle className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="col">
          <div className="card card-premium bg-white p-3.5 d-flex flex-row align-items-center justify-content-between">
            <div>
              <p className="text-xs font-semibold text-secondary uppercase mb-0.5">
                Fixação na Memória
              </p>
              <p className="h4 fw-extrabold text-navy mb-0">
                {currentCard ? `${currentCard.stability.toFixed(0)} dias` : "4 dias"}
              </p>
            </div>
            <div
              className="rounded-3 bg-cream border border-gold text-navy d-flex align-items-center justify-content-center"
              style={{ width: "42px", height: "42px" }}
            >
              <Sparkles className="w-5 h-5 text-gold-deep" />
            </div>
          </div>
        </div>
      </div>

      {/* Área Principal do Card */}
      {loading ? (
        <div className="card card-premium bg-white p-5 text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin text-navy mx-auto" />
          <h3 className="h6 fw-extrabold text-navy mb-0">
            Preparando seu lote diário de 10 flashcards...
          </h3>
          <p className="small text-secondary mb-0">
            Extraindo conceitos diretamente das suas apostilas cadastradas.
          </p>
        </div>
      ) : !isDeckFinished && currentCard ? (
        <div className="max-w-3xl mx-auto space-y-4">
          {/* Barra de Progresso de 1 a 10 */}
          <div className="d-flex align-items-center justify-content-between small fw-bold text-navy px-1">
            <span>
              Cartão {currentIndex + 1} de {cards.length}
            </span>
            <span className="text-forest">
              Restam {Math.max(0, cards.length - currentIndex)} para renovar o lote
            </span>
          </div>
          <div className="progress bg-white border border-navy" style={{ height: "8px" }}>
            <div
              className="progress-bar bg-emerald"
              style={{
                width: `${Math.round(((currentIndex + 1) / Math.max(1, cards.length)) * 100)}%`,
              }}
            />
          </div>

          <div
            onClick={() => setIsFlipped(!isFlipped)}
            className="card card-premium bg-white border-2 border-gold rounded-4 p-4 p-sm-5 shadow-md cursor-pointer d-flex flex-column justify-content-between"
            style={{ minHeight: "310px", cursor: "pointer" }}
          >
            <div className="d-flex align-items-center justify-content-between border-bottom pb-3">
              <span className="badge rounded-pill bg-navy text-gold px-3 py-1.5">
                {isFlipped ? "VERSO • RESPOSTA FUNDAMENTADA" : "FRENTE • PERGUNTA ATIVA"}
              </span>
              <span className="small text-secondary d-flex align-items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-forest" />
                {currentCard.source_reference}
              </span>
            </div>

            <div className="py-4 text-center my-auto">
              {!isFlipped ? (
                <h2 className="h5 sm:h4 fw-extrabold text-navy lh-base mb-0">
                  {currentCard.front}
                </h2>
              ) : (
                <div className="text-start bg-cream p-4 rounded-3 border border-gold text-charcoal">
                  <p className="mb-0 fw-medium lh-relaxed whitespace-pre-line">
                    {currentCard.back}
                  </p>
                </div>
              )}
            </div>

            <div className="d-flex align-items-center justify-content-between pt-3 border-top small text-secondary">
              <div className="d-flex gap-3">
                <span>Nível: {currentCard.difficulty.toFixed(0)}/10</span>
                <span>Revisões feitas: {currentCard.reps}</span>
              </div>
              <span className="d-flex align-items-center gap-1 text-navy fw-bold">
                <RotateCw className="w-3.5 h-3.5" />
                Clique no cartão para virar
              </span>
            </div>
          </div>

          {/* Botões de Avaliação FSRS */}
          {isFlipped ? (
            <div className="row row-cols-2 row-cols-sm-4 g-2.5">
              <div className="col">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleRating("again")}
                  className="w-100 p-3 rounded-3 border border-danger bg-danger bg-opacity-10 text-danger fw-bold text-center transition"
                >
                  <div className="small">1. Esqueci</div>
                  <div style={{ fontSize: "11px" }} className="opacity-75">
                    Rever em 10 min
                  </div>
                </button>
              </div>
              <div className="col">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleRating("hard")}
                  className="w-100 p-3 rounded-3 border border-warning bg-warning bg-opacity-15 text-charcoal fw-bold text-center transition"
                >
                  <div className="small">2. Difícil</div>
                  <div style={{ fontSize: "11px" }} className="opacity-75">
                    Rever em 1 dia
                  </div>
                </button>
              </div>
              <div className="col">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleRating("good")}
                  className="w-100 p-3 rounded-3 border border-primary bg-navy text-cream fw-bold text-center transition"
                >
                  <div className="small text-gold">3. Bom (Visto)</div>
                  <div style={{ fontSize: "11px" }} className="opacity-75">
                    Rever em 4 dias
                  </div>
                </button>
              </div>
              <div className="col">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleRating("easy")}
                  className="w-100 p-3 rounded-3 border border-success bg-emerald text-white fw-bold text-center transition"
                >
                  <div className="small">4. Fácil (Visto)</div>
                  <div style={{ fontSize: "11px" }} className="opacity-90">
                    Rever em 10 dias
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="d-flex gap-2">
              <button
                type="button"
                onClick={() => setIsFlipped(true)}
                className="btn btn-navy flex-grow-1 py-3 rounded-3 fw-extrabold shadow-sm"
              >
                Mostrar Resposta
              </button>
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => handleRating("good")}
                className="btn btn-gold px-4 py-3 rounded-3 fw-extrabold shadow-sm"
                title="Marcar diretamente como visto e avançar para o próximo"
              >
                ✓ Marcar como Visto
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Tela de Transição Automática quando todos os 10 foram vistos */
        <div className="max-w-md mx-auto card card-premium bg-white p-5 text-center space-y-3 shadow">
          <div
            className="rounded-circle bg-emerald text-white d-flex align-items-center justify-content-center mx-auto"
            style={{ width: "56px", height: "56px" }}
          >
            <CheckCircle className="w-8 h-8" />
          </div>
          <h2 className="h5 fw-extrabold text-navy mb-1">
            Todos os 10 Flashcards foram marcados como vistos!
          </h2>
          <p className="small text-secondary mb-2">
            Gerando automaticamente um novo lote inédito de 10 flashcards a partir das suas apostilas...
          </p>
          <div>
            <button
              type="button"
              onClick={() => loadDailyBatch(true)}
              className="btn btn-gold px-4 py-2.5 rounded-3 fw-extrabold"
            >
              Carregar Novo Lote de 10 Agora
            </button>
          </div>
        </div>
      )}

      {/* Modal Gerar 10 Flashcards por Tema */}
      {showGenerateModal && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          style={{ backgroundColor: "rgba(20, 43, 69, 0.75)", zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-cream text-charcoal border border-gold rounded-4 shadow-lg">
              <div className="modal-header border-bottom border-navy px-4 pt-4 pb-3">
                <h5 className="modal-title fw-extrabold text-navy d-flex align-items-center gap-2 mb-0">
                  <Sparkles className="w-5 h-5 text-gold-deep" />
                  <span>Gerar Novo Lote de Flashcards por Tema</span>
                </h5>
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="btn btn-sm btn-link text-navy p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleGenerateByTheme}>
                <div className="modal-body p-4 space-y-3">
                  <div>
                    <label className="form-label small fw-bold text-navy mb-1">
                      Tema, Autor ou Lei
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Durkheim, Marx e Weber, LDB 9.394, ECA..."
                      value={generateTheme}
                      onChange={(e) => setGenerateTheme(e.target.value)}
                      className="form-control bg-white"
                    />
                  </div>

                  <div>
                    <label className="form-label small fw-bold text-navy mb-1">
                      Quantidade do Lote
                    </label>
                    <select
                      value={generateCount}
                      onChange={(e) => setGenerateCount(Number(e.target.value))}
                      className="form-select bg-white"
                    >
                      <option value={10}>10 Flashcards (Padrão Diário)</option>
                      <option value={15}>15 Flashcards</option>
                      <option value={20}>20 Flashcards</option>
                    </select>
                  </div>
                </div>

                <div className="modal-footer border-top border-navy px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setShowGenerateModal(false)}
                    className="btn btn-outline-secondary rounded-3"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="btn btn-gold rounded-3 px-4"
                  >
                    {isGenerating ? "Extraindo das Apostilas..." : "Criar Lote de 10 Cards"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
