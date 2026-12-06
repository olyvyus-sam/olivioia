"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useQuestionModal } from "@/contexts/question-modal-context";
import { normalizeQuestion } from "@/types/question-modal";

interface ErrorItem {
  question_id: string;
  discipline_id?: string | null;
  discipline_name: string;
  statement: string;
  options_json: Array<{ letter?: string; key?: string; text?: string; label?: string } | string>;
  correct_option: string;
  justification: string;
  source_reference: string;
  difficulty_level: number;
  wrong_count: number;
  correct_count: number;
  is_mastered: boolean;
  last_attempt_at?: string | null;
}

interface ErrorNotebookResponse {
  active_errors_count: number;
  mastered_errors_count: number;
  total_unique_errors: number;
  critical_disciplines: Array<{ discipline_name: string; error_count: number }>;
  items: ErrorItem[];
}

export default function CadernoErrosPage() {
  const [data, setData] = useState<ErrorNotebookResponse | null>(null);
  const [includeMastered, setIncludeMastered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creatingCards, setCreatingCards] = useState(false);
  const { openQuestionModal } = useQuestionModal();
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Modo treino interativo
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [attemptResults, setAttemptResults] = useState<
    Record<string, { is_correct: boolean; correct_option: string; justification: string }>
  >({});

  const loadNotebook = async (showMastered = includeMastered) => {
    setLoading(true);
    try {
      const res = await fetchApi<ErrorNotebookResponse>(
        `/error-notebook?include_mastered=${showMastered}`
      );
      setData(res);
    } catch (err) {
      console.error("Erro ao carregar caderno de erros:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotebook(includeMastered);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeMastered]);

  const handleCreateFlashcards = async () => {
    setCreatingCards(true);
    try {
      const res = await fetchApi<{ created_count: number; message: string }>(
        "/error-notebook/create-flashcards",
        {
          method: "POST",
          body: JSON.stringify({ limit: 30 }),
        }
      );
      setBannerMsg(res.message);
    } catch {
      setBannerMsg("Não foi possível gerar flashcards dos erros agora.");
    } finally {
      setCreatingCards(false);
    }
  };

  const handleRetryAnswer = async (item: ErrorItem) => {
    const selected = selectedAnswers[item.question_id];
    if (!selected) return;
    try {
      const res = await fetchApi<{ is_correct: boolean; correct_option: string; justification: string }>(
        `/questions/${item.question_id}/attempt`,
        {
          method: "POST",
          body: JSON.stringify({ selected_option: selected, time_spent_seconds: 30 }),
        }
      );
      setAttemptResults((prev) => ({
        ...prev,
        [item.question_id]: {
          is_correct: res.is_correct,
          correct_option: res.correct_option || item.correct_option,
          justification: res.justification || item.justification,
        },
      }));
      if (res.is_correct) {
        setTimeout(() => loadNotebook(includeMastered), 1200);
      }
    } catch {
      // fallback local evaluation
      const ok = selected.toUpperCase() === item.correct_option.toUpperCase();
      setAttemptResults((prev) => ({
        ...prev,
        [item.question_id]: {
          is_correct: ok,
          correct_option: item.correct_option,
          justification: item.justification,
        },
      }));
    }
  };

  const normalizeOption = (
    opt: { letter?: string; key?: string; text?: string; label?: string } | string,
    idx: number
  ) => {
    const fallbackLetter = String.fromCharCode(65 + idx);
    if (typeof opt === "string") {
      return { letter: fallbackLetter, text: opt };
    }
    return {
      letter: opt.letter || opt.key || fallbackLetter,
      text: opt.text || opt.label || JSON.stringify(opt),
    };
  };

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-forest text-gold border border-gold px-3 py-1 mb-2">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>CADERNO DE ERROS AUTOMÁTICO</span>
            </div>
            <h1 className="h4 fw-extrabold text-cream mb-1">
              Transforme cada erro em <span className="text-gold">ponto garantido na prova</span>
            </h1>
            <p className="small text-cream opacity-75 mb-0">
              Toda questão que você erra entra automaticamente aqui. Refaça até dominar ou converta todas em Flashcards com 1 clique.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!data || data.items.length === 0}
              onClick={() => {
                if (!data || data.items.length === 0) return;
                openQuestionModal({
                  title: "Caderno de Erros — Treino Focado",
                  subtitle: `${data.items.length} questão(ões) para dominar`,
                  mode: "practice",
                  questions: data.items.map((it) => normalizeQuestion(it)),
                  initialIndex: 0,
                  onClose: () => loadNotebook(includeMastered),
                });
              }}
              className="btn btn-emerald fw-extrabold d-inline-flex align-items-center gap-2 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>Refazer no Modal ({data?.items.length ?? 0})</span>
            </button>
            <button
              type="button"
              disabled={creatingCards || !data || data.active_errors_count === 0}
              onClick={handleCreateFlashcards}
              className="btn btn-gold text-navy fw-extrabold d-inline-flex align-items-center gap-2 shadow-sm"
            >
              <Layers className="w-4 h-4" />
              <span>{creatingCards ? "Criando..." : "Criar Flashcards dos Erros"}</span>
            </button>
            <button
              type="button"
              onClick={() => loadNotebook(includeMastered)}
              className="btn btn-outline-light border-gold text-cream d-inline-flex align-items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Atualizar</span>
            </button>
          </div>
        </div>
      </div>

      {bannerMsg && (
        <div className="alert alert-success border border-success rounded-3 py-2 px-3 small fw-semibold d-flex align-items-center justify-content-between mb-0">
          <span className="d-flex align-items-center gap-2">
            <Sparkles className="w-4 h-4" />
            {bannerMsg}
          </span>
          <Link href="/flashcards" className="btn btn-sm btn-success fw-bold">
            Revisar Flashcards →
          </Link>
        </div>
      )}

      {/* KPIs */}
      <div className="row g-3">
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-gold rounded-4 p-3 shadow-sm h-100">
            <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold mb-1">
              <span>ERROS ATIVOS PARA REFAZER</span>
              <AlertTriangle className="w-4 h-4 text-danger" />
            </div>
            <div className="h3 fw-extrabold text-navy mb-0">{data?.active_errors_count ?? 0}</div>
            <small className="text-secondary">Questões cuja última tentativa foi incorreta</small>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-gold rounded-4 p-3 shadow-sm h-100">
            <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold mb-1">
              <span>ERROS SUPERADOS</span>
              <Trophy className="w-4 h-4 text-emerald" />
            </div>
            <div className="h3 fw-extrabold text-forest mb-0">{data?.mastered_errors_count ?? 0}</div>
            <small className="text-secondary">Questões que você errou antes e já acertou</small>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-gold rounded-4 p-3 shadow-sm h-100">
            <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold mb-1">
              <span>DISCIPLINA MAIS CRÍTICA</span>
              <CheckCircle2 className="w-4 h-4 text-gold" />
            </div>
            <div className="h6 fw-extrabold text-navy mb-0 mt-1">
              {data?.critical_disciplines?.[0]?.discipline_name || "Nenhuma pendência"}
            </div>
            <small className="text-secondary">
              {data?.critical_disciplines?.[0]
                ? `${data.critical_disciplines[0].error_count} erro(s) ativo(s)`
                : "Continue praticando questões"}
            </small>
          </div>
        </div>
      </div>

      {/* Filtro */}
      <div className="d-flex align-items-center justify-content-between">
        <h2 className="h6 fw-extrabold text-navy mb-0">
          Fila de Revisão de Erros ({data?.items.length ?? 0})
        </h2>
        <div className="form-check form-switch">
          <input
            className="form-check-input"
            type="checkbox"
            id="toggleMastered"
            checked={includeMastered}
            onChange={(e) => setIncludeMastered(e.target.checked)}
          />
          <label className="form-check-label small text-secondary fw-semibold" htmlFor="toggleMastered">
            Mostrar erros já superados
          </label>
        </div>
      </div>

      {/* Lista interativa */}
      {loading ? (
        <div className="card bg-white border border-gold rounded-4 p-5 text-center text-secondary">
          Carregando seu Caderno de Erros...
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="card bg-white border border-gold rounded-4 p-5 text-center shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-emerald mx-auto mb-3" />
          <h3 className="h5 fw-extrabold text-navy mb-2">Seu Caderno de Erros está limpo!</h3>
          <p className="small text-secondary mb-3">
            Responda questões ou faça simulados — qualquer questão errada aparecerá automaticamente aqui para revisão dirigida.
          </p>
          <div>
            <Link href="/questoes" className="btn btn-gold text-navy fw-bold">
              Ir para Simulados & Questões →
            </Link>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {data.items.map((item, qIdx) => {
            const result = attemptResults[item.question_id];
            return (
              <div key={item.question_id} className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-navy text-gold">#{qIdx + 1}</span>
                    <span className="badge bg-cream text-navy border border-gold">
                      {item.discipline_name}
                    </span>
                    {item.is_mastered ? (
                      <span className="badge bg-success">Superada</span>
                    ) : (
                      <span className="badge bg-danger bg-opacity-75">
                        Errou {item.wrong_count}x
                      </span>
                    )}
                  </div>
                  <small className="text-secondary">{item.source_reference}</small>
                </div>

                <p className="fw-semibold text-charcoal mb-3" style={{ lineHeight: 1.6 }}>
                  {item.statement}
                </p>

                <div className="d-flex flex-column gap-2 mb-3">
                  {item.options_json.map((rawOpt, optIdx) => {
                    const opt = normalizeOption(rawOpt, optIdx);
                    const isSelected = selectedAnswers[item.question_id] === opt.letter;
                    const isCorrectOpt = result && opt.letter.toUpperCase() === result.correct_option.toUpperCase();
                    return (
                      <button
                        key={opt.letter}
                        type="button"
                        onClick={() =>
                          setSelectedAnswers((prev) => ({
                            ...prev,
                            [item.question_id]: opt.letter,
                          }))
                        }
                        className={`text-start p-2.5 px-3 rounded-3 border small d-flex align-items-start gap-2 ${
                          isCorrectOpt
                            ? "bg-success bg-opacity-10 border-success fw-bold text-navy"
                            : isSelected
                            ? "bg-navy text-cream border-gold fw-semibold"
                            : "bg-cream text-charcoal border-light"
                        }`}
                      >
                        <span className="fw-extrabold">{opt.letter})</span>
                        <span>{opt.text}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="d-flex align-items-center justify-content-between">
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!selectedAnswers[item.question_id]}
                      onClick={() => handleRetryAnswer(item)}
                      className="btn btn-sm btn-navy text-gold fw-bold px-3"
                    >
                      Confirmar Nova Tentativa
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openQuestionModal({
                          title: "Caderno de Erros — Revisão Focada",
                          subtitle: item.discipline_name,
                          mode: "practice",
                          questions: (data?.items || [item]).map((it) => normalizeQuestion(it)),
                          initialIndex: qIdx,
                          onClose: () => loadNotebook(includeMastered),
                        })
                      }
                      className="btn btn-sm btn-outline-secondary border-gold text-navy fw-bold"
                    >
                      Abrir no Modal
                    </button>
                  </div>
                </div>

                {result && (
                  <div
                    className={`mt-3 p-3 rounded-3 border small ${
                      result.is_correct
                        ? "bg-success bg-opacity-10 border-success text-navy"
                        : "bg-danger bg-opacity-10 border-danger text-navy"
                    }`}
                  >
                    <div className="fw-extrabold mb-1">
                      {result.is_correct
                        ? "✅ Excelente! Você dominou esta questão!"
                        : `❌ Ainda não — Gabarito correto: ${result.correct_option}`}
                    </div>
                    <p className="mb-0">{result.justification}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
