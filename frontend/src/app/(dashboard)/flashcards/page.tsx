"use client";
import { subscriberStyles } from "@/components/subscriber";
import { AlignmentBadge } from "@/components/ui/alignment-badge";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useQuestionModal } from "@/contexts/question-modal-context";
import { useStudyContext } from "@/contexts/study-context";
import { normalizeQuestion } from "@/types/question-modal";
import {
  FlashcardRunnerModal,
  ModalFlashcardItem,
} from "@/components/modals/flashcard-runner-modal";

interface Flashcard extends ModalFlashcardItem {
  next_review_at: string;
}

export default function FlashcardsPage() {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [contextNotice, setContextNotice] = useState<string | null>(null);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Modal flutuante de revisão de Flashcards
  const [runnerOpen, setRunnerOpen] = useState(false);
  const [runnerStartIdx, setRunnerStartIdx] = useState(0);

  // Modal de geração por tema
  const [isGenerating, setIsGenerating] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateTheme, setGenerateTheme] = useState("");
  const [generateCount, setGenerateCount] = useState(10);
  const [scopeMode, setScopeMode] = useState<"official" | "free">("free");
  const { activeContext } = useStudyContext();
  const selectedExamId = activeContext?.has_active_context ? activeContext.exam?.id : undefined;

  const { openQuestionModal, updateQuestionModal } = useQuestionModal();

  const loadDailyBatch = useCallback(async (forceNewBatch = false, autoOpen = false) => {
    if (forceNewBatch && selectedExamId) {
      alert("Para gerar cartões oficiais, escolha um tópico validado dentro de uma sessão do cronograma.");
      return;
    }
    setLoading(true);
    setContextNotice(null);
    try {
      const endpoint = forceNewBatch
        ? "/flashcards/daily-batch?force_new=true"
        : selectedExamId
          ? `/flashcards/daily-batch?exam_id=${encodeURIComponent(selectedExamId)}`
          : "/flashcards/daily-batch";
      const data = await fetchApi<Flashcard[]>(endpoint);
      setScopeMode(selectedExamId ? "official" : "free");
      const list = Array.isArray(data) ? data : [];
      setCards(list);
      if (autoOpen && list.length > 0) {
        setRunnerStartIdx(0);
        setRunnerOpen(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || "");
      if (/cargo|programa|SYLLABUS_PENDING|POSITION_SELECTION/i.test(msg)) {
        setContextNotice("Selecione um cargo e valide o programa oficial do edital para liberar os flashcards deste concurso.");
      } else {
        console.error("Erro ao carregar flashcards:", err);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedExamId]);

  useEffect(() => {
    loadDailyBatch(false, false);
  }, [loadDailyBatch]);

  const handleRateCard = async (
    card: ModalFlashcardItem,
    rating: "again" | "hard" | "good" | "easy"
  ) => {
    setSubmittingReview(true);
    try {
      await fetchApi(`/flashcards/${card.id}/review`, {
        method: "POST",
        body: JSON.stringify({ rating, review_duration_ms: 4000 }),
      });
      setReviewedCount((prev) => prev + 1);
    } catch (err) {
      console.error("Erro ao registrar revisão:", err);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handlePracticeCardQuestion = async (card: ModalFlashcardItem) => {
    setRunnerOpen(false);
    const generateOne = async () => {
      const q = await fetchApi<any>(`/flashcards/${card.id}/to-question`, {
        method: "POST",
      });
      return normalizeQuestion(q);
    };
    openQuestionModal({
      title: "Prática Rápida — Flashcard",
      subtitle: card.source_reference || "Consolidação de Memória",
      mode: "practice",
      questions: [],
      isLoading: true,
      loadingMessage: "Gerando questão de prova baseada neste Flashcard...",
      onGenerateAnother: generateOne,
    });
    try {
      const nq = await generateOne();
      updateQuestionModal({ questions: [nq], initialIndex: 0, isLoading: false });
    } catch {
      updateQuestionModal({ isLoading: false });
    }
  };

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
      const list = Array.isArray(created) ? created : [];
      if (list.length > 0) {
        setScopeMode("free");
        setCards(list);
        setShowGenerateModal(false);
        setGenerateTheme("");
        setRunnerStartIdx(0);
        setRunnerOpen(true);
      }
    } catch (err: any) {
      alert(err?.message || "Erro ao gerar flashcards por tema.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full pb-10 d-flex flex-column gap-4`}>
      {/* Header */}
      <div className="rounded-2xl bg-white text-[#082446] border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)]">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.08em] bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 px-3 py-1 mb-2">
              <Layers className="w-3.5 h-3.5" />
              <span>MEMORIZAÇÃO ATIVA • REVISÃO INTELIGENTE</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-[#082446] tracking-tight mb-1">
              Flashcards
            </h1>
            <div className="mt-1"><AlignmentBadge variant={scopeMode} /></div>
            <p className="small text-[#082446]/68 mb-0">
              Fluxo guiado: Iniciar Revisão → Virar cartão (Espaço) → Registrar revisão (1–4) → Voltar à coleção.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              disabled={cards.length === 0}
              onClick={() => {
                setRunnerStartIdx(0);
                setRunnerOpen(true);
              }}
              className={`btn fw-extrabold d-inline-flex align-items-center gap-2 shadow-sm ${
                cards.length > 0 ? "btn-primary text-white" : "btn-outline-primary opacity-60"
              }`}
            >
              <Play className="w-4 h-4" />
              <span>Iniciar Revisão ({cards.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setShowGenerateModal(true)}
              className={`btn fw-extrabold d-inline-flex align-items-center gap-2 shadow-sm ${
                cards.length === 0 ? "btn-primary text-white" : "btn-outline-primary"
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Gerar por Tema</span>
            </button>
            <button
              type="button"
              disabled={Boolean(selectedExamId)}
              title={selectedExamId ? "A geração oficial exige um tópico validado da sessão." : undefined}
              onClick={() => loadDailyBatch(true, true)}
              className="btn btn-outline-primary d-inline-flex align-items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Novo Lote</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="row g-3">
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-[#082446]/12 rounded-4 p-3 shadow-sm h-100">
            <div className="small text-secondary fw-bold">CARTÕES NA RODADA</div>
            <div className="h3 fw-extrabold text-navy mb-0">{cards.length}</div>
            <small className="text-secondary">Prontos para revisão no modal</small>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-[#082446]/12 rounded-4 p-3 shadow-sm h-100">
            <div className="small text-secondary fw-bold">REVISADOS NESTA SESSÃO</div>
            <div className="h3 fw-extrabold text-navy mb-0">{reviewedCount}</div>
            <small className="text-secondary">Agendados automaticamente no melhor momento</small>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-[#082446]/12 rounded-4 p-3 shadow-sm h-100">
            <div className="small text-secondary fw-bold">PRÁTICA INTEGRADA</div>
            <div className="h6 fw-extrabold text-navy mb-0 mt-1">Flashcard → Questão IA</div>
            <small className="text-secondary">Teste qualquer cartão em questão objetiva</small>
          </div>
        </div>
      </div>

      {/* Fila Compacta (zero cartões abertos inline na página) */}
      {contextNotice && (
        <div className="alert alert-warning py-2 px-3 small mb-3">{contextNotice}</div>
      )}
      {loading ? (
        <div className="card bg-white border border-[#082446]/12 rounded-4 p-5 text-center text-secondary">
          Preparando seu lote de Flashcards...
        </div>
      ) : cards.length === 0 ? (
        <div className="card bg-white border border-[#082446]/12 rounded-4 p-5 text-center shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-emerald mx-auto mb-3" />
          <h2 className="h5 fw-extrabold text-navy mb-2">Nenhum cartão pendente nesta rodada</h2>
          <p className="small text-secondary mb-3">
            Gere novos cartões por tema ou transforme artigos do Vade Mecum e erros em Flashcards.
          </p>
          <div>
            <button
              type="button"
              onClick={() => setShowGenerateModal(true)}
              className="btn btn-primary text-white fw-extrabold"
            >
              Gerar Novos Cartões com IA
            </button>
          </div>
        </div>
      ) : (
        <div className="card bg-white border border-[#082446]/12 rounded-4 overflow-hidden shadow-sm">
          <div className="card-header bg-navy text-[#EA731A] py-2.5 px-4 d-flex align-items-center justify-content-between">
            <span className="small fw-extrabold d-flex align-items-center gap-2">
              <Sparkles className="w-4 h-4" />
              Cartões da Rodada ({cards.length})
            </span>
            <small className="text-[#082446]/68">Clique em qualquer cartão para revisar no modal</small>
          </div>
          <div className="list-group list-group-flush">
            {cards.map((card, idx) => (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setRunnerStartIdx(idx);
                  setRunnerOpen(true);
                }}
                className="list-group-item list-group-item-action px-4 py-3 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 text-start"
              >
                <div className="min-w-0 flex-grow-1">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <span className="badge bg-navy text-[#EA731A]">#{idx + 1}</span>
                    {card.source_reference && (
                      <span className="small text-secondary d-inline-flex align-items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 text-[#1CA45D]" />
                        {card.source_reference}
                      </span>
                    )}
                  </div>
                  <div className="small fw-semibold text-charcoal text-truncate">
                    {card.front}
                  </div>
                </div>
                <span className="btn btn-sm btn-primary text-white fw-bold d-inline-flex align-items-center gap-1 flex-shrink-0">
                  <span>Revisar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Modal Flutuante de Revisão FSRS */}
      <FlashcardRunnerModal
        open={runnerOpen}
        cards={cards}
        initialIndex={runnerStartIdx}
        submittingReview={submittingReview}
        onRate={handleRateCard}
        onPracticeQuestion={handlePracticeCardQuestion}
        onClose={() => {
          setRunnerOpen(false);
          loadDailyBatch(false, false);
        }}
      />

      {/* Modal de Geração por Tema */}
      {showGenerateModal && (
        <div
          className="olivio-qmodal-backdrop"
          onClick={() => setShowGenerateModal(false)}
        >
          <div
            className="card bg-white border-2 border-[#082446]/12 rounded-4 shadow-lg w-100 overflow-hidden"
            style={{ maxWidth: "480px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header bg-navy text-cream d-flex align-items-center justify-content-between py-3 px-4">
              <span className="fw-extrabold small d-flex align-items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EA731A]" />
                Gerar Flashcards com IA
              </span>
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                className="btn btn-sm btn-link text-cream p-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleGenerateByTheme} className="p-4 d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-bold text-navy mb-1">
                  Tema de estudo livre *
                </label>
                <input
                  required
                  type="text"
                  value={generateTheme}
                  onChange={(e) => setGenerateTheme(e.target.value)}
                  placeholder="Ex.: Atos Administrativos, Direitos Fundamentais, Crase..."
                  className="form-control form-control-sm"
                />
              </div>
              <div>
                <label className="form-label small fw-bold text-navy mb-1">
                  Quantidade de Cartões
                </label>
                <select
                  value={generateCount}
                  onChange={(e) => setGenerateCount(Number(e.target.value))}
                  className="form-select form-select-sm"
                >
                  <option value={5}>5 cartões</option>
                  <option value={10}>10 cartões</option>
                  <option value={15}>15 cartões</option>
                  <option value={20}>20 cartões</option>
                </select>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="btn btn-sm btn-outline-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="btn btn-sm btn-primary text-white fw-extrabold px-4"
                >
                  {isGenerating ? "Gerando cartões..." : "Gerar e Abrir no Modal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
