"use client";
import { subscriberStyles } from "@/components/subscriber";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Play,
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
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const { openQuestionModal } = useQuestionModal();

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

  const handleOpenErrorsModal = (startIndex = 0) => {
    if (!data || data.items.length === 0) return;
    openQuestionModal({
      title: "Caderno de Erros — Treino Focado",
      subtitle: `${data.items.length} questão(ões) na fila de revisão`,
      mode: "practice",
      isReviewContext: true,
      questions: data.items.map((it) => normalizeQuestion(it)),
      initialIndex: startIndex,
      onClose: () => loadNotebook(includeMastered),
    });
  };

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

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full pb-10 d-flex flex-column gap-4`}>
      {/* Header */}
      <div className="rounded-2xl bg-white text-[#082446] border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)]">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 px-3 py-1 mb-2">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>CADERNO DE ERROS AUTOMÁTICO</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-[#082446] tracking-tight mb-1">
              Caderno de Erros
            </h1>
            <p className="small text-[#082446]/68 mb-0">
              Clique em iniciar ou selecione qualquer item abaixo para resolver as questões em tela focada no modal flutuante.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!data || data.items.length === 0}
              onClick={() => handleOpenErrorsModal(0)}
              className="btn btn-emerald fw-extrabold d-inline-flex align-items-center gap-2 shadow-sm"
            >
              <Play className="w-4 h-4" />
              <span>Iniciar Revisão ({data?.items.length ?? 0})</span>
            </button>
            <button
              type="button"
              disabled={creatingCards || !data || data.active_errors_count === 0}
              onClick={handleCreateFlashcards}
              className="btn btn-primary text-white fw-extrabold d-inline-flex align-items-center gap-2 shadow-sm"
            >
              <Layers className="w-4 h-4" />
              <span>{creatingCards ? "Gerando..." : "Criar Flashcards"}</span>
            </button>
            <button
              type="button"
              onClick={() => loadNotebook(includeMastered)}
              className="btn btn-outline-light border-[#082446]/12 text-cream d-inline-flex align-items-center gap-1"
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
          <div className="card bg-white border border-[#082446]/12 rounded-4 p-3 shadow-sm h-100">
            <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold mb-1">
              <span>ERROS ATIVOS PARA REFAZER</span>
              <AlertTriangle className="w-4 h-4 text-danger" />
            </div>
            <div className="h3 fw-extrabold text-navy mb-0">{data?.active_errors_count ?? 0}</div>
            <small className="text-secondary">Questões cuja última tentativa foi incorreta</small>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-[#082446]/12 rounded-4 p-3 shadow-sm h-100">
            <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold mb-1">
              <span>ERROS SUPERADOS</span>
              <Trophy className="w-4 h-4 text-emerald" />
            </div>
            <div className="h3 fw-extrabold text-[#1CA45D] mb-0">{data?.mastered_errors_count ?? 0}</div>
            <small className="text-secondary">Questões que você errou antes e já acertou</small>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card bg-white border border-[#082446]/12 rounded-4 p-3 shadow-sm h-100">
            <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold mb-1">
              <span>DISCIPLINA MAIS CRÍTICA</span>
              <CheckCircle2 className="w-4 h-4 text-[#EA731A]" />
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

      {/* Lista Compacta (sem enunciado completo nem alternativas na página — tudo abre no Modal Flutuante) */}
      {loading ? (
        <div className="card bg-white border border-[#082446]/12 rounded-4 p-5 text-center text-secondary">
          Carregando seu Caderno de Erros...
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="card bg-white border border-[#082446]/12 rounded-4 p-5 text-center shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-emerald mx-auto mb-3" />
          <h3 className="h5 fw-extrabold text-navy mb-2">Seu Caderno de Erros está limpo!</h3>
          <p className="small text-secondary mb-3">
            Responda questões ou faça simulados — qualquer questão errada aparecerá automaticamente aqui para revisão dirigida.
          </p>
          <div>
            <Link href="/questoes" className="btn btn-primary text-white fw-bold">
              Ir para Simulados & Questões →
            </Link>
          </div>
        </div>
      ) : (
        <div className="card bg-white border border-[#082446]/12 rounded-4 overflow-hidden shadow-sm">
          <div className="list-group list-group-flush">
            {data.items.map((item, qIdx) => (
              <button
                key={item.question_id}
                type="button"
                onClick={() => handleOpenErrorsModal(qIdx)}
                className="list-group-item list-group-item-action px-4 py-3 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 text-start"
              >
                <div className="min-w-0 flex-grow-1">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <span className="badge bg-navy text-[#EA731A]">#{qIdx + 1}</span>
                    <span className="badge bg-cream text-navy border border-[#082446]/12">
                      {item.discipline_name}
                    </span>
                    {item.is_mastered ? (
                      <span className="badge bg-success">Superada</span>
                    ) : (
                      <span className="badge bg-danger bg-opacity-75">
                        Errou {item.wrong_count}x
                      </span>
                    )}
                    {item.source_reference && (
                      <small className="text-secondary text-truncate" style={{ maxWidth: "280px" }}>
                        • {item.source_reference}
                      </small>
                    )}
                  </div>
                  <div className="small fw-semibold text-charcoal text-truncate">
                    {item.statement}
                  </div>
                </div>

                <span className="btn btn-sm btn-primary text-white fw-bold d-inline-flex align-items-center gap-1 flex-shrink-0">
                  <span>Resolver</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
