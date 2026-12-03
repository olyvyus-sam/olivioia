"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  Cpu,
  FileCheck,
  Filter,
  Flame,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";

interface BoardSummary {
  id: string;
  name: string;
  description: string | null;
  sample_exams_count: number;
  sample_questions_count: number;
  sample_years_range: string;
  robustness_level: string;
  predominant_style: string;
  available_disciplines: string[];
}

interface SubtopicItem {
  subassunto: string;
  count: number;
  pct: number;
}

interface TopicFrequency {
  count: number;
  percentage: number;
  trend: "alta" | "estável" | "queda";
  discipline?: string;
  subtopics: SubtopicItem[];
}

interface BoardProfile {
  board_id: string;
  board_name: string;
  discipline_name: string;
  available_disciplines?: string[];
  sample_exams_count: number;
  sample_questions_count: number;
  sample_years_range: string;
  robustness_level: "alta" | "moderada" | "limitada";
  style_summary: string;
  topic_frequencies: Record<string, TopicFrequency>;
  cognitive_distribution: {
    estilos?: Record<string, number>;
    raciocinios?: Record<string, number>;
    cognitivo_bloom?: Record<string, number>;
    dificuldade?: Record<string, number>;
    dificuldade_media?: number;
    modalidades?: Record<string, number>;
    disciplinas?: Record<string, { count: number; percentage: number }>;
    origem?: { oficiais: number; calibradas_ia: number };
    exigencia_normativa_pct?: number;
    presenca_calculo_pct?: number;
  };
  distractor_analysis?: {
    caracteristicas_observadas?: string;
    mecanismos_frequentes?: Record<string, number>;
    diretrizes_rapidas?: string[];
  };
  quick_directives?: string[];
  banca_dna?: {
    evidence_gate_status?: string;
    sample_questions_count?: number;
    sample_exams_count?: number;
    distractor_mechanisms_frequency?: Record<string, number>;
  } | null;
  temporal_trends?: {
    split_year?: number;
    top_growing_topics?: string[];
  };
  calculated_at: string;
}

interface PriorityItem {
  assunto: string;
  disciplina?: string;
  frequencia_banca_pct: number;
  questoes_na_banca?: number;
  taxa_acerto_pct: number | null;
  questoes_respondidas?: number;
  motivo: string;
}

interface StudentStrategy {
  priority_matrix?: {
    muito_alta?: PriorityItem[];
    alta?: PriorityItem[];
    moderada?: PriorityItem[];
    menor?: PriorityItem[];
  };
  student_weaknesses?: {
    top_weaknesses?: string[];
    items?: Array<{
      assunto: string;
      disciplina?: string;
      taxa_acerto_pct: number;
      questoes_respondidas: number;
      frequencia_banca_pct: number;
    }>;
    board_attempts_total?: number;
    board_attempts_correct?: number;
    board_accuracy_pct?: number | null;
  };
  recommended_actions?: string[];
}

interface BoardQuestion {
  id: string;
  statement: string;
  options: { key: string; letter?: string; text: string; distractor_mechanism?: string | null }[];
  correct_option: string;
  justification: string;
  distractor_explanations?: Record<string, any>;
  official_exam_name?: string;
  source_reference?: string;
  cognitive_skill?: string;
  difficulty_level?: number;
  question_type?: string;
  discipline_name?: string;
  topic_title?: string;
  is_ai_generated?: boolean;
  taxonomic_metadata?: Record<string, any>;
}

function normalizeOptions(opts: any[]): { key: string; text: string; distractor_mechanism?: string | null }[] {
  if (!opts || !Array.isArray(opts)) return [];
  return opts.map((o) => ({
    key: String(o.key || o.letter || ""),
    text: String(o.text || ""),
    distractor_mechanism: o.distractor_mechanism || null,
  }));
}

function normalizeQuestion(q: any): BoardQuestion {
  return {
    id: String(q.id || ""),
    statement: q.statement || "",
    options: normalizeOptions(q.options || []),
    correct_option: q.correct_option || "A",
    justification: q.justification || "",
    distractor_explanations: q.distractor_explanations || {},
    official_exam_name: q.official_exam_name || "",
    source_reference: q.source_reference || "",
    cognitive_skill: q.cognitive_skill || "",
    difficulty_level: q.difficulty_level || 3,
    question_type: q.question_type || "",
    discipline_name: q.discipline_name || q.taxonomic_metadata?.disciplina || "Geral",
    topic_title: q.topic_title || q.taxonomic_metadata?.assunto || "",
    is_ai_generated: Boolean(q.is_ai_generated),
    taxonomic_metadata: q.taxonomic_metadata || {},
  };
}

function renderDistributionBars(
  entries: [string, number][],
  barColorClass: string,
  emptyMsg: string
) {
  if (!entries.length) {
    return <p className="small text-secondary mb-0">{emptyMsg}</p>;
  }
  return (
    <div className="d-flex flex-column gap-3">
      {entries.slice(0, 6).map(([label, pct]) => (
        <div key={label}>
          <div className="d-flex justify-content-between align-items-center small fw-semibold mb-1">
            <span className="text-truncate pe-2" title={label}>{label}</span>
            <span className="fw-extrabold text-navy">{pct}%</span>
          </div>
          <div className="progress" style={{ height: "8px" }}>
            <div
              className={`progress-bar ${barColorClass}`}
              role="progressbar"
              style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function InteligenciaBancaPage() {
  const { activeContext, openSelectorModal } = useStudyContext();

  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>("");
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>("");
  const [activeTopicFilter, setActiveTopicFilter] = useState<string>("");
  const [originFilter, setOriginFilter] = useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");

  const [profile, setProfile] = useState<BoardProfile | null>(null);
  const [strategy, setStrategy] = useState<StudentStrategy | null>(null);
  const [questions, setQuestions] = useState<BoardQuestion[]>([]);
  const [questionsOffset, setQuestionsOffset] = useState<number>(0);
  const [hasMoreQuestions, setHasMoreQuestions] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const [loadingBoards, setLoadingBoards] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"perfil" | "prioridades" | "treinar" | "estrategia">("perfil");

  // Geração de questões calibradas
  const [showGeneratePanel, setShowGeneratePanel] = useState(false);
  const [genDiscipline, setGenDiscipline] = useState("");
  const [genTopic, setGenTopic] = useState("");
  const [generateQuantity, setGenerateQuantity] = useState<number>(3);
  const [generateDifficulty, setGenerateDifficulty] = useState<number>(3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateSuccessMsg, setGenerateSuccessMsg] = useState<string | null>(null);
  const [generateErrorMsg, setGenerateErrorMsg] = useState<string | null>(null);

  // Estado interativo de resolução persistente na aba Treinar
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, { isCorrect: boolean; saved: boolean }>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const questionStartTimeRef = useRef<Record<string, number>>({});

  // 1. Carrega lista real de bancas ordenadas por volume de questões
  useEffect(() => {
    async function loadBoards() {
      try {
        setLoadingBoards(true);
        const data = await fetchApi<BoardSummary[]>("/bancas");
        const list = Array.isArray(data) ? data : [];
        setBoards(list);

        if (list.length > 0 && !selectedBoardId) {
          const activeBoardName = activeContext?.exam?.board_name?.toLowerCase() || "";
          let matched: BoardSummary | undefined;
          if (activeBoardName) {
            matched = list.find(
              (b) =>
                b.name.toLowerCase().includes(activeBoardName) ||
                activeBoardName.includes(b.name.toLowerCase())
            );
          }
          setSelectedBoardId((matched || list[0]).id);
        }
      } catch (err: any) {
        setError(err.message || "Erro ao carregar a lista de bancas examinadoras.");
      } finally {
        setLoadingBoards(false);
      }
    }
    loadBoards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeContext?.exam?.board_name]);

  const currentBoard = useMemo(
    () => boards.find((b) => b.id === selectedBoardId) || null,
    [boards, selectedBoardId]
  );

  // Lista combinada de disciplinas reais (da banca + do cargo ativo)
  const disciplineOptions = useMemo(() => {
    const set = new Set<string>();
    (profile?.available_disciplines || currentBoard?.available_disciplines || []).forEach((d) => {
      if (d && d.trim()) set.add(d.trim());
    });
    (activeContext?.disciplines || []).forEach((d) => {
      if (d?.name && d.name.trim()) set.add(d.name.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [profile?.available_disciplines, currentBoard?.available_disciplines, activeContext?.disciplines]);

  // 2. Carrega perfil empírico + estratégia adaptativa
  const loadBoardProfileAndStrategy = useCallback(
    async (forceRefresh = false) => {
      if (!selectedBoardId) return;
      try {
        setLoadingDetails(true);
        setError(null);

        const params = new URLSearchParams();
        if (selectedDiscipline) params.set("discipline_name", selectedDiscipline);
        if (forceRefresh) params.set("refresh", "true");
        const qs = params.toString() ? `?${params.toString()}` : "";

        const profData = await fetchApi<BoardProfile>(`/bancas/${selectedBoardId}/perfil${qs}`);
        setProfile(profData);

        try {
          const examQuery = activeContext?.exam?.id ? `?exam_id=${encodeURIComponent(activeContext.exam.id)}` : "";
          const stratData = await fetchApi<StudentStrategy>(`/bancas/${selectedBoardId}/estrategia${examQuery}`);
          setStrategy(stratData);
        } catch {
          setStrategy(null);
        }
      } catch (err: any) {
        setError(err.message || "Não foi possível carregar o perfil empírico desta banca.");
      } finally {
        setLoadingDetails(false);
      }
    },
    [selectedBoardId, selectedDiscipline, activeContext?.exam?.id]
  );

  useEffect(() => {
    loadBoardProfileAndStrategy(false);
  }, [loadBoardProfileAndStrategy]);

  // 3. Carrega questões reais da banca com filtros combinados
  const PAGE_SIZE = 15;
  const loadBoardQuestions = useCallback(
    async (offset = 0, append = false) => {
      if (!selectedBoardId) return;
      try {
        if (append) setLoadingMore(true);
        else setLoadingQuestions(true);

        const params = new URLSearchParams();
        params.set("limit", String(PAGE_SIZE));
        params.set("offset", String(offset));
        if (selectedDiscipline) params.set("discipline", selectedDiscipline);
        if (activeTopicFilter) params.set("topic", activeTopicFilter);
        if (originFilter !== "all") params.set("origin", originFilter);
        if (difficultyFilter) params.set("difficulty", difficultyFilter);
        if (appliedSearch) params.set("q", appliedSearch);

        const qData = await fetchApi<any[]>(`/bancas/${selectedBoardId}/questoes-oficiais?${params.toString()}`);
        const normalized = Array.isArray(qData) ? qData.map(normalizeQuestion) : [];

        if (append) {
          setQuestions((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...normalized.filter((x) => !seen.has(x.id))];
          });
        } else {
          setQuestions(normalized);
        }
        setQuestionsOffset(offset + normalized.length);
        setHasMoreQuestions(normalized.length === PAGE_SIZE);
      } catch {
        if (!append) setQuestions([]);
        setHasMoreQuestions(false);
      } finally {
        setLoadingQuestions(false);
        setLoadingMore(false);
      }
    },
    [selectedBoardId, selectedDiscipline, activeTopicFilter, originFilter, difficultyFilter, appliedSearch]
  );

  useEffect(() => {
    loadBoardQuestions(0, false);
  }, [loadBoardQuestions]);

  // Resolução real com persistência no banco (POST /questions/{id}/attempt)
  const handleSelectOption = (qId: string, optKey: string) => {
    if (revealedQuestions[qId]) return;
    if (!questionStartTimeRef.current[qId]) {
      questionStartTimeRef.current[qId] = Date.now();
    }
    setSelectedAnswers((prev) => ({ ...prev, [qId]: optKey }));
  };

  const handleConfirmAnswer = async (q: BoardQuestion) => {
    const selectedOpt = selectedAnswers[q.id];
    if (!selectedOpt || submittingId === q.id) return;

    const elapsedSec = questionStartTimeRef.current[q.id]
      ? Math.max(3, Math.min(600, Math.round((Date.now() - questionStartTimeRef.current[q.id]) / 1000)))
      : 30;

    setSubmittingId(q.id);
    try {
      const res = await fetchApi<{ is_correct: boolean }>(`/questions/${q.id}/attempt`, {
        method: "POST",
        body: JSON.stringify({
          selected_option: selectedOpt,
          time_spent_seconds: elapsedSec,
        }),
      });
      setRevealedQuestions((prev) => ({
        ...prev,
        [q.id]: { isCorrect: Boolean(res?.is_correct), saved: true },
      }));
      // Atualiza estratégia adaptativa em segundo plano para refletir a nova tentativa
      try {
        const examQuery = activeContext?.exam?.id ? `?exam_id=${encodeURIComponent(activeContext.exam.id)}` : "";
        const updatedStrat = await fetchApi<StudentStrategy>(`/bancas/${selectedBoardId}/estrategia${examQuery}`);
        setStrategy(updatedStrat);
      } catch {
        // Silencioso se o recálculo de estratégia falhar
      }
    } catch {
      // Fallback visual caso a questão não aceite tentativa repetida
      setRevealedQuestions((prev) => ({
        ...prev,
        [q.id]: { isCorrect: selectedOpt === q.correct_option, saved: false },
      }));
    } finally {
      setSubmittingId(null);
    }
  };

  // Abre aba Treinar filtrando um assunto clicado no Raio-X ou na Matriz
  const jumpToTrainTopic = (topicName: string) => {
    setActiveTopicFilter(topicName);
    setActiveTab("treinar");
  };

  // Abre painel gerador pré-preenchido com disciplina/assunto
  const openGeneratorForTopic = (disc?: string, topic?: string) => {
    setGenDiscipline(disc || selectedDiscipline || disciplineOptions[0] || "");
    setGenTopic(topic || "");
    setShowGeneratePanel(true);
    setActiveTab("treinar");
  };

  // Gera novas questões calibradas no DNA da banca
  const handleGenerateQuestions = async () => {
    if (!selectedBoardId) return;
    setIsGenerating(true);
    setGenerateErrorMsg(null);
    setGenerateSuccessMsg(null);

    const effectiveDisc = genDiscipline || selectedDiscipline || disciplineOptions[0] || "Conhecimentos Específicos";

    try {
      const generated = await fetchApi<any[]>(`/bancas/${selectedBoardId}/generate-questions`, {
        method: "POST",
        body: JSON.stringify({
          discipline_name: effectiveDisc,
          topic_title: genTopic || undefined,
          difficulty_level: generateDifficulty,
          quantity: generateQuantity,
        }),
      });

      if (Array.isArray(generated) && generated.length > 0) {
        const normalized = generated.map(normalizeQuestion);
        setQuestions((prev) => [...normalized, ...prev]);
        setGenerateSuccessMsg(
          `${generated.length} novas questões inéditas geradas no padrão ${currentBoard?.name || "da banca"} para "${effectiveDisc}" e adicionadas ao topo do caderno.`
        );
        setShowGeneratePanel(false);
        setActiveTab("treinar");
      } else {
        setGenerateErrorMsg("Nenhuma questão foi retornada pelo motor BancaDNA.");
      }
    } catch (err: any) {
      setGenerateErrorMsg(err.message || "Falha ao gerar questões calibradas. Tente novamente em instantes.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Placar da sessão atual na aba Treinar
  const sessionStats = useMemo(() => {
    const entries = Object.values(revealedQuestions);
    const total = entries.length;
    const correct = entries.filter((e) => e.isCorrect).length;
    return { total, correct, pct: total > 0 ? Math.round((correct / total) * 100) : 0 };
  }, [revealedQuestions]);

  const directives = useMemo(() => {
    return (
      profile?.quick_directives ||
      profile?.distractor_analysis?.diretrizes_rapidas ||
      []
    );
  }, [profile]);

  const topicEntries = useMemo(
    () => Object.entries(profile?.topic_frequencies || {}),
    [profile?.topic_frequencies]
  );

  return (
    <div className="container-fluid px-0 pb-5" style={{ maxWidth: "1320px" }}>
      {/* HERO HEADER & SELETORES PRINCIPAIS */}
      <div className="bg-navy text-cream border border-gold rounded-4 p-4 p-md-5 shadow-sm mb-4">
        <div className="d-flex flex-column lg:flex-row justify-content-between align-items-start gap-4">
          <div className="flex-grow-1">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="badge bg-forest text-gold border border-gold px-2.5 py-1.5 d-inline-flex align-items-center gap-1">
                <Cpu className="w-3.5 h-3.5" />
                Inteligência Empírica &amp; BancaDNA
              </span>
              {activeContext?.exam?.title && (
                <span className="badge bg-white bg-opacity-10 text-cream border border-white border-opacity-25 px-2.5 py-1.5 d-inline-flex align-items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-gold" />
                  {activeContext.exam.title}
                  {activeContext.position?.title ? ` • ${activeContext.position.title}` : ""}
                </span>
              )}
            </div>

            <h1 className="h3 fw-extrabold text-cream mb-2 d-flex align-items-center gap-2">
              <Compass className="w-7 h-7 text-gold flex-shrink-0" />
              <span>Inteligência da Banca Examinadora</span>
            </h1>
            <p className="small text-cream opacity-75 mb-0" style={{ maxWidth: "740px" }}>
              Descubra como a banca realmente cobra na sua prova a partir do acervo real de questões, identifique os temas de maior incidência e treine com correção integrada ao seu Caderno de Erros e Desempenho.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => openSelectorModal && openSelectorModal()}
              className="btn btn-sm btn-outline-light border-gold text-cream fw-semibold"
            >
              Trocar Cargo / Edital
            </button>
            <button
              type="button"
              onClick={() => openGeneratorForTopic(selectedDiscipline, activeTopicFilter)}
              className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              Gerar Questões no DNA
            </button>
            <Link
              href="/simulados"
              className="btn btn-sm bg-forest text-cream border border-gold fw-semibold d-inline-flex align-items-center gap-1.5"
            >
              <Target className="w-4 h-4 text-gold" />
              Criar Simulado
            </Link>
          </div>
        </div>

        {/* BARRA DE SELEÇÃO DE BANCA + DISCIPLINA */}
        <div className="row g-3 mt-3 pt-3 border-top border-white border-opacity-10 align-items-end">
          <div className="col-12 col-md-5">
            <label className="form-label small fw-bold text-gold mb-1">
              Banca Examinadora
            </label>
            <select
              className="form-select form-select-sm bg-white text-navy fw-bold border-gold"
              value={selectedBoardId}
              disabled={loadingBoards}
              onChange={(e) => {
                setSelectedBoardId(e.target.value);
                setSelectedDiscipline("");
                setActiveTopicFilter("");
              }}
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — {b.sample_questions_count} {b.sample_questions_count === 1 ? "questão" : "questões"} ({b.robustness_level})
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-md-5">
            <label className="form-label small fw-bold text-gold mb-1">
              Filtrar por Disciplina
            </label>
            <select
              className="form-select form-select-sm bg-white text-navy fw-semibold border-gold"
              value={selectedDiscipline}
              onChange={(e) => {
                setSelectedDiscipline(e.target.value);
                setActiveTopicFilter("");
              }}
            >
              <option value="">Todas as Disciplinas da Banca</option>
              {disciplineOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-md-2 d-grid">
            <button
              type="button"
              disabled={loadingDetails || !selectedBoardId}
              onClick={() => loadBoardProfileAndStrategy(true)}
              className="btn btn-sm btn-outline-light border-gold text-cream fw-semibold d-inline-flex align-items-center justify-content-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDetails ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>
        </div>
      </div>

      {/* ERRO GLOBAL */}
      {error && (
        <div className="alert alert-danger d-flex align-items-center gap-2 rounded-3 mb-4">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span className="small">{error}</span>
        </div>
      )}

      {/* FEEDBACK DE GERAÇÃO */}
      {generateSuccessMsg && (
        <div className="alert alert-success d-flex align-items-center justify-content-between gap-2 rounded-3 mb-4">
          <div className="d-flex align-items-center gap-2 small fw-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{generateSuccessMsg}</span>
          </div>
          <button type="button" className="btn btn-sm btn-link text-success p-0" onClick={() => setGenerateSuccessMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {generateErrorMsg && (
        <div className="alert alert-danger d-flex align-items-center justify-content-between gap-2 rounded-3 mb-4">
          <div className="d-flex align-items-center gap-2 small">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{generateErrorMsg}</span>
          </div>
          <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => setGenerateErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PAINEL DE GERAÇÃO CALIBRADA NO DNA DA BANCA */}
      {showGeneratePanel && (
        <div className="card border border-gold rounded-4 shadow-sm mb-4">
          <div className="card-header bg-navy text-cream d-flex justify-content-between align-items-center py-3 px-4 rounded-top-4">
            <div className="d-flex align-items-center gap-2">
              <Sparkles className="w-5 h-5 text-gold" />
              <span className="fw-bold">
                Gerar Questões Inéditas no Padrão {currentBoard?.name || "da Banca"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowGeneratePanel(false)}
              className="btn btn-sm btn-link text-cream p-0"
              aria-label="Fechar gerador"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="card-body p-4">
            <div className="row g-3">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-bold text-navy">Disciplina</label>
                {disciplineOptions.length > 0 ? (
                  <select
                    className="form-select form-select-sm"
                    value={genDiscipline}
                    onChange={(e) => setGenDiscipline(e.target.value)}
                  >
                    {disciplineOptions.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Ex.: Direito Administrativo"
                    value={genDiscipline}
                    onChange={(e) => setGenDiscipline(e.target.value)}
                  />
                )}
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label small fw-bold text-navy">Assunto Específico (opcional)</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Ex.: Atos Administrativos, Crase, Licitações..."
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small fw-bold text-navy">Quantidade</label>
                <select
                  className="form-select form-select-sm"
                  value={generateQuantity}
                  onChange={(e) => setGenerateQuantity(Number(e.target.value))}
                >
                  <option value={1}>1 questão</option>
                  <option value={3}>3 questões</option>
                  <option value={5}>5 questões</option>
                </select>
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small fw-bold text-navy">Dificuldade</label>
                <select
                  className="form-select form-select-sm"
                  value={generateDifficulty}
                  onChange={(e) => setGenerateDifficulty(Number(e.target.value))}
                >
                  <option value={2}>Nível 2 (Fácil)</option>
                  <option value={3}>Nível 3 (Médio)</option>
                  <option value={4}>Nível 4 (Difícil)</option>
                  <option value={5}>Nível 5 (Pesada)</option>
                </select>
              </div>
            </div>
            <div className="d-flex flex-column sm:flex-row justify-content-between align-items-center gap-3 mt-4 pt-3 border-top">
              <span className="small text-secondary d-flex align-items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald flex-shrink-0" />
                As questões geradas são salvas no seu banco e podem ser respondidas imediatamente com registro no Desempenho.
              </span>
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateQuestions}
                className="btn btn-gold text-navy fw-bold d-inline-flex align-items-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Gerando com BancaDNA...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Gerar Agora
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOADING INICIAL */}
      {(loadingBoards || (loadingDetails && !profile)) && (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center mb-4">
          <RefreshCw className="w-8 h-8 text-gold animate-spin mx-auto mb-3" />
          <p className="fw-semibold text-navy mb-0">Calculando estatísticas reais da banca examinadora...</p>
        </div>
      )}

      {/* RESUMO DA AMOSTRA + ABAS */}
      {profile && (
        <>
          {/* KPIs REAIS DA AMOSTRA */}
          <div className="row g-3 mb-4">
            <div className="col-6 col-lg-3">
              <div className="card border-0 shadow-sm rounded-4 h-100 p-3">
                <div className="small text-secondary fw-semibold mb-1 d-flex align-items-center gap-1.5">
                  <Target className="w-4 h-4 text-gold" />
                  Amostra Real Analisada
                </div>
                <div className="h4 fw-extrabold text-navy mb-1">
                  {profile.sample_questions_count.toLocaleString("pt-BR")} <span className="fs-6 fw-normal text-secondary">questões</span>
                </div>
                <div className="small text-secondary">
                  {profile.cognitive_distribution?.origem
                    ? `${profile.cognitive_distribution.origem.oficiais} oficiais • ${profile.cognitive_distribution.origem.calibradas_ia} calibradas IA`
                    : `${profile.sample_exams_count} provas catalogadas`}
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="card border-0 shadow-sm rounded-4 h-100 p-3">
                <div className="small text-secondary fw-semibold mb-1 d-flex align-items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald" />
                  Robustez Estatística
                </div>
                <div className="h4 fw-extrabold text-navy mb-1 text-capitalize">
                  {profile.robustness_level}
                </div>
                <div className="small text-secondary">
                  Período: {profile.sample_years_range || "Recente"}
                  {profile.banca_dna?.evidence_gate_status ? ` • DNA: ${profile.banca_dna.evidence_gate_status}` : ""}
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="card border-0 shadow-sm rounded-4 h-100 p-3">
                <div className="small text-secondary fw-semibold mb-1 d-flex align-items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-gold" />
                  Dificuldade Média
                </div>
                <div className="h4 fw-extrabold text-navy mb-1">
                  {profile.cognitive_distribution?.dificuldade_media
                    ? `${profile.cognitive_distribution.dificuldade_media} / 5`
                    : "—"}
                </div>
                <div className="small text-secondary">
                  Estilo: {Object.keys(profile.cognitive_distribution?.estilos || {})[0] || "Sem amostra"}
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="card border-0 shadow-sm rounded-4 h-100 p-3">
                <div className="small text-secondary fw-semibold mb-1 d-flex align-items-center gap-1.5">
                  <Scale className="w-4 h-4 text-emerald" />
                  Exigência Normativa
                </div>
                <div className="h4 fw-extrabold text-navy mb-1">
                  {profile.cognitive_distribution?.exigencia_normativa_pct !== undefined
                    ? `${profile.cognitive_distribution.exigencia_normativa_pct}%`
                    : "—"}
                </div>
                <Link href="/vade-mecum" className="small fw-semibold text-decoration-none text-emerald d-inline-flex align-items-center gap-1">
                  Abrir Vade Mecum <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* SÍNTESE EMPÍRICA + DIRETRIZES DINÂMICAS */}
          <div className="card border-0 shadow-sm rounded-4 mb-4 overflow-hidden">
            <div className="card-body p-4">
              <div className="row g-4 align-items-center">
                <div className="col-12 col-lg-7">
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                    <h2 className="h5 fw-extrabold text-navy mb-0">{profile.board_name}</h2>
                    <span className="badge bg-navy text-gold">
                      {profile.discipline_name}
                    </span>
                    <span
                      className={`badge ${
                        profile.robustness_level === "alta"
                          ? "bg-success"
                          : profile.robustness_level === "moderada"
                          ? "bg-warning text-dark"
                          : "bg-secondary"
                      }`}
                    >
                      Amostra {profile.robustness_level}
                    </span>
                  </div>
                  <p className="small text-secondary mb-0 lh-base">{profile.style_summary}</p>
                </div>

                <div className="col-12 col-lg-5">
                  <div className="bg-navy text-cream rounded-3 p-3 border border-gold">
                    <div className="small fw-bold text-gold text-uppercase d-flex align-items-center gap-1.5 mb-2">
                      <Zap className="w-4 h-4" />
                      Diretrizes Táticas Desta Banca
                    </div>
                    {directives.length > 0 ? (
                      <ul className="list-unstyled small mb-0 d-flex flex-column gap-2">
                        {directives.map((dir, i) => (
                          <li key={i} className="d-flex gap-2">
                            <span className="text-gold fw-bold">{i + 1}.</span>
                            <span className="opacity-90">{dir}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="small opacity-75 mb-0">
                        Gere ou ingira questões desta banca para ativar recomendações táticas personalizadas.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* BARRA DE ABAS */}
            <div className="card-footer bg-light border-top px-3 px-md-4 py-2 d-flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("perfil")}
                className={`btn btn-sm fw-bold d-inline-flex align-items-center gap-1.5 ${
                  activeTab === "perfil" ? "btn-navy text-gold border-gold" : "btn-outline-secondary border-0"
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Raio-X &amp; Incidência ({topicEntries.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("prioridades")}
                className={`btn btn-sm fw-bold d-inline-flex align-items-center gap-1.5 ${
                  activeTab === "prioridades" ? "btn-navy text-gold border-gold" : "btn-outline-secondary border-0"
                }`}
              >
                <Award className="w-4 h-4" />
                O Que Estudar Primeiro
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("treinar")}
                className={`btn btn-sm fw-bold d-inline-flex align-items-center gap-1.5 ${
                  activeTab === "treinar" ? "btn-navy text-gold border-gold" : "btn-outline-secondary border-0"
                }`}
              >
                <Target className="w-4 h-4" />
                Treinar Questões ({questions.length}{hasMoreQuestions ? "+" : ""})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("estrategia")}
                className={`btn btn-sm fw-bold d-inline-flex align-items-center gap-1.5 ${
                  activeTab === "estrategia" ? "btn-navy text-gold border-gold" : "btn-outline-secondary border-0"
                }`}
              >
                <Sparkles className="w-4 h-4" />
                Minha Estratégia
              </button>
            </div>
          </div>

          {/* =================================================================
              ABA 1: RAIO-X PSICOMÉTRICO & INCIDÊNCIA REAL
             ================================================================= */}
          {activeTab === "perfil" && (
            <div className="row g-4">
              {/* Coluna Esquerda: Distribuições Reais */}
              <div className="col-12 col-lg-5 d-flex flex-column gap-4">
                <div className="card border-0 shadow-sm rounded-4 p-4">
                  <h3 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-gold" />
                    Estilos de Cobrança Observados
                  </h3>
                  {renderDistributionBars(
                    Object.entries(profile.cognitive_distribution?.estilos || {}),
                    "bg-navy",
                    "Sem dados suficientes para calcular estilos nesta amostra."
                  )}
                </div>

                <div className="card border-0 shadow-sm rounded-4 p-4">
                  <h3 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
                    <Cpu className="w-4 h-4 text-gold" />
                    Tipo de Raciocínio &amp; Dificuldade
                  </h3>
                  <div className="mb-4">
                    <div className="small fw-bold text-secondary text-uppercase mb-2">Raciocínio</div>
                    {renderDistributionBars(
                      Object.entries(profile.cognitive_distribution?.raciocinios || {}),
                      "bg-success",
                      "Sem dados de raciocínio."
                    )}
                  </div>
                  <div className="mb-4">
                    <div className="small fw-bold text-secondary text-uppercase mb-2">Distribuição de Dificuldade</div>
                    {renderDistributionBars(
                      Object.entries(profile.cognitive_distribution?.dificuldade || {}),
                      "bg-warning",
                      "Sem dados de dificuldade."
                    )}
                  </div>
                  <div>
                    <div className="small fw-bold text-secondary text-uppercase mb-2">Modalidades de Questão</div>
                    {renderDistributionBars(
                      Object.entries(profile.cognitive_distribution?.modalidades || {}),
                      "bg-info",
                      "Sem dados de modalidade."
                    )}
                  </div>
                </div>

                {/* Padrão de Distratores */}
                <div className="card border-0 shadow-sm rounded-4 p-4">
                  <h3 className="h6 fw-extrabold text-navy mb-2 d-flex align-items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-gold" />
                    Padrão de Distratores (Pegadinhas da Banca)
                  </h3>
                  <p className="small text-secondary mb-3">
                    {profile.distractor_analysis?.caracteristicas_observadas ||
                      "Ainda não há metadados suficientes de distratores para esta banca."}
                  </p>
                  {Object.keys(profile.distractor_analysis?.mecanismos_frequentes || {}).length > 0 && (
                    <div className="d-flex flex-wrap gap-2">
                      {Object.entries(profile.distractor_analysis?.mecanismos_frequentes || {}).map(([mech, pct]) => (
                        <span key={mech} className="badge bg-light text-navy border">
                          {mech}: {pct}%
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Coluna Direita: Assuntos Mais Recorrentes com Ação Direta */}
              <div className="col-12 col-lg-7">
                <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
                    <h3 className="h6 fw-extrabold text-navy mb-0 d-flex align-items-center gap-2">
                      <BookOpen className="w-4 h-4 text-gold" />
                      Assuntos Mais Cobrados pela {profile.board_name}
                    </h3>
                    <span className="badge bg-forest text-gold">
                      Top {topicEntries.length} por incidência real
                    </span>
                  </div>

                  {topicEntries.length === 0 ? (
                    <div className="text-center py-5">
                      <BookOpen className="w-10 h-10 text-secondary opacity-50 mx-auto mb-2" />
                      <p className="small text-secondary mb-3">
                        Nenhuma questão encontrada para este filtro de banca/disciplina.
                      </p>
                      <button
                        type="button"
                        onClick={() => openGeneratorForTopic(selectedDiscipline, "")}
                        className="btn btn-sm btn-gold text-navy fw-bold"
                      >
                        Gerar Questões Calibradas
                      </button>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {topicEntries.map(([tName, tData]) => (
                        <div key={tName} className="p-3 rounded-3 border bg-light bg-opacity-50">
                          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                            <div>
                              <div className="fw-bold text-navy small">{tName}</div>
                              <div className="text-secondary" style={{ fontSize: "11px" }}>
                                {tData.discipline ? `${tData.discipline} • ` : ""}
                                {tData.count} {tData.count === 1 ? "questão" : "questões"} na amostra
                              </div>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              {tData.trend === "alta" && (
                                <span className="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 d-inline-flex align-items-center gap-1">
                                  <TrendingUp className="w-3 h-3" /> Em Alta
                                </span>
                              )}
                              {tData.trend === "queda" && (
                                <span className="badge bg-secondary bg-opacity-10 text-secondary border d-inline-flex align-items-center gap-1">
                                  <TrendingDown className="w-3 h-3" /> Em Queda
                                </span>
                              )}
                              <span className="badge bg-navy text-gold fw-extrabold">
                                {tData.percentage}%
                              </span>
                            </div>
                          </div>

                          <div className="progress mb-2" style={{ height: "6px" }}>
                            <div
                              className="progress-bar bg-forest"
                              style={{ width: `${Math.min(100, Math.max(3, tData.percentage))}%` }}
                            />
                          </div>

                          {tData.subtopics && tData.subtopics.length > 0 && (
                            <div className="d-flex flex-wrap gap-1 mb-2">
                              {tData.subtopics.map((st, idx) => (
                                <span key={idx} className="badge bg-white text-secondary border fw-normal" style={{ fontSize: "11px" }}>
                                  {st.subassunto} ({st.pct}%)
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="d-flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => jumpToTrainTopic(tName)}
                              className="btn btn-sm btn-outline-primary py-0 px-2 fw-semibold d-inline-flex align-items-center gap-1"
                              style={{ fontSize: "12px" }}
                            >
                              <Target className="w-3 h-3" />
                              Treinar questões ({tData.count})
                            </button>
                            <button
                              type="button"
                              onClick={() => openGeneratorForTopic(tData.discipline || selectedDiscipline, tName)}
                              className="btn btn-sm btn-outline-secondary py-0 px-2 fw-semibold d-inline-flex align-items-center gap-1"
                              style={{ fontSize: "12px" }}
                            >
                              <Sparkles className="w-3 h-3" />
                              Gerar inéditas
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              ABA 2: O QUE ESTUDAR PRIMEIRO (MATRIZ DE PRIORIDADES REAL)
             ================================================================= */}
          {activeTab === "prioridades" && (
            <div className="d-flex flex-column gap-4">
              <div className="card border-0 shadow-sm rounded-4 p-4 bg-navy text-cream">
                <div className="d-flex flex-column sm:flex-row justify-content-between align-items-start sm:align-items-center gap-3">
                  <div>
                    <h3 className="h6 fw-extrabold text-gold mb-1 d-flex align-items-center gap-2">
                      <Award className="w-5 h-5" />
                      Matriz de Prioridades — {profile.board_name}
                    </h3>
                    <p className="small text-cream opacity-75 mb-0">
                      Cruzamento real entre a incidência histórica da banca e o seu percentual individual de acertos em cada tema.
                    </p>
                  </div>
                  <div className="text-sm-end">
                    <div className="small text-gold fw-bold">Seu Histórico Nesta Banca</div>
                    <div className="h5 fw-extrabold mb-0">
                      {strategy?.student_weaknesses?.board_attempts_total
                        ? `${strategy.student_weaknesses.board_accuracy_pct}% (${strategy.student_weaknesses.board_attempts_correct}/${strategy.student_weaknesses.board_attempts_total})`
                        : "0 questões respondidas"}
                    </div>
                  </div>
                </div>
              </div>

              {strategy ? (
                <>
                  {/* Urgência Imediata */}
                  <div className="card border border-danger border-opacity-50 shadow-sm rounded-4 overflow-hidden">
                    <div className="card-header bg-danger bg-opacity-10 d-flex justify-content-between align-items-center py-3 px-4">
                      <span className="fw-extrabold text-danger d-flex align-items-center gap-2 small">
                        <Flame className="w-4 h-4" />
                        Prioridade Muito Alta (Urgência Imediata)
                      </span>
                      <span className="badge bg-danger">
                        {(strategy.priority_matrix?.muito_alta || []).length} assuntos
                      </span>
                    </div>
                    <div className="card-body p-4">
                      {(strategy.priority_matrix?.muito_alta || []).length === 0 ? (
                        <p className="small text-secondary mb-0">Nenhum assunto classificado como urgência imediata no momento.</p>
                      ) : (
                        <div className="row g-3">
                          {(strategy.priority_matrix?.muito_alta || []).map((item, idx) => (
                            <div key={idx} className="col-12 col-md-6 col-lg-4">
                              <div className="p-3 rounded-3 border h-100 d-flex flex-column justify-content-between bg-light bg-opacity-50">
                                <div>
                                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                    <h4 className="small fw-extrabold text-navy mb-0">{item.assunto}</h4>
                                    <span className="badge bg-navy text-gold flex-shrink-0">{item.frequencia_banca_pct}%</span>
                                  </div>
                                  <p className="text-secondary mb-3" style={{ fontSize: "12px" }}>{item.motivo}</p>
                                </div>
                                <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                                  <span className="text-secondary" style={{ fontSize: "11px" }}>
                                    Acerto: <strong>{item.taxa_acerto_pct !== null ? `${item.taxa_acerto_pct}%` : "Não treinado"}</strong>
                                  </span>
                                  <div className="d-flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => jumpToTrainTopic(item.assunto)}
                                      className="btn btn-link btn-sm p-0 text-decoration-none fw-bold text-navy d-inline-flex align-items-center gap-1"
                                      style={{ fontSize: "12px" }}
                                    >
                                      Treinar <ArrowRight className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Alta & Moderada */}
                  <div className="row g-4">
                    <div className="col-12 col-md-6">
                      <div className="card border-0 shadow-sm rounded-4 h-100 p-4">
                        <div className="d-flex justify-content-between align-items-center pb-2 mb-3 border-bottom">
                          <h4 className="small fw-extrabold text-warning-emphasis text-uppercase mb-0">Prioridade Alta</h4>
                          <span className="badge bg-warning text-dark">{(strategy.priority_matrix?.alta || []).length}</span>
                        </div>
                        {(strategy.priority_matrix?.alta || []).length === 0 ? (
                          <p className="small text-secondary mb-0">Nenhum assunto nesta faixa.</p>
                        ) : (
                          <div className="d-flex flex-column gap-2">
                            {(strategy.priority_matrix?.alta || []).map((item, idx) => (
                              <div key={idx} className="p-3 rounded-3 border bg-light bg-opacity-50 d-flex justify-content-between align-items-start gap-2">
                                <div>
                                  <div className="small fw-bold text-navy">{item.assunto}</div>
                                  <div className="text-secondary" style={{ fontSize: "11px" }}>{item.motivo}</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => jumpToTrainTopic(item.assunto)}
                                  className="btn btn-sm btn-outline-primary py-0 px-2 flex-shrink-0"
                                  style={{ fontSize: "11px" }}
                                >
                                  Treinar ({item.frequencia_banca_pct}%)
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="col-12 col-md-6">
                      <div className="card border-0 shadow-sm rounded-4 h-100 p-4">
                        <div className="d-flex justify-content-between align-items-center pb-2 mb-3 border-bottom">
                          <h4 className="small fw-extrabold text-info-emphasis text-uppercase mb-0">Prioridade Moderada</h4>
                          <span className="badge bg-info text-dark">{(strategy.priority_matrix?.moderada || []).length}</span>
                        </div>
                        {(strategy.priority_matrix?.moderada || []).length === 0 ? (
                          <p className="small text-secondary mb-0">Nenhum assunto nesta faixa.</p>
                        ) : (
                          <div className="d-flex flex-column gap-2">
                            {(strategy.priority_matrix?.moderada || []).map((item, idx) => (
                              <div key={idx} className="p-3 rounded-3 border bg-light bg-opacity-50 d-flex justify-content-between align-items-start gap-2">
                                <div>
                                  <div className="small fw-bold text-navy">{item.assunto}</div>
                                  <div className="text-secondary" style={{ fontSize: "11px" }}>{item.motivo}</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => jumpToTrainTopic(item.assunto)}
                                  className="btn btn-sm btn-outline-secondary py-0 px-2 flex-shrink-0"
                                  style={{ fontSize: "11px" }}
                                >
                                  Treinar ({item.frequencia_banca_pct}%)
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
                  <p className="small text-secondary mb-0">
                    Não foi possível carregar a estratégia personalizada agora. Tente atualizar a página.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              ABA 3: TREINAR NO ESTILO DA BANCA (PERSISTENTE NO BANCO)
             ================================================================= */}
          {activeTab === "treinar" && (
            <div className="d-flex flex-column gap-4">
              {/* Filtros & Placar da Sessão */}
              <div className="card border-0 shadow-sm rounded-4 p-4">
                <div className="row g-3 align-items-end">
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-bold text-navy mb-1">Buscar no enunciado</label>
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Palavra-chave, artigo, tema..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") setAppliedSearch(searchTerm.trim());
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-navy text-gold"
                        onClick={() => setAppliedSearch(searchTerm.trim())}
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="col-6 col-md-2">
                    <label className="form-label small fw-bold text-navy mb-1">Origem</label>
                    <select
                      className="form-select form-select-sm"
                      value={originFilter}
                      onChange={(e) => setOriginFilter(e.target.value)}
                    >
                      <option value="all">Todas</option>
                      <option value="official">Oficiais</option>
                      <option value="ai">Inéditas IA</option>
                    </select>
                  </div>

                  <div className="col-6 col-md-2">
                    <label className="form-label small fw-bold text-navy mb-1">Dificuldade</label>
                    <select
                      className="form-select form-select-sm"
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value)}
                    >
                      <option value="">Todas</option>
                      <option value="1">Nível 1</option>
                      <option value="2">Nível 2</option>
                      <option value="3">Nível 3</option>
                      <option value="4">Nível 4</option>
                      <option value="5">Nível 5</option>
                    </select>
                  </div>

                  <div className="col-12 col-md-4 d-flex justify-content-md-end align-items-center gap-3">
                    {sessionStats.total > 0 && (
                      <div className="badge bg-navy text-cream px-3 py-2">
                        Sessão: <span className="text-gold">{sessionStats.correct}/{sessionStats.total}</span> ({sessionStats.pct}%)
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => openGeneratorForTopic(selectedDiscipline, activeTopicFilter)}
                      className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Gerar Mais
                    </button>
                  </div>
                </div>

                {/* Chips de filtros ativos */}
                {(activeTopicFilter || appliedSearch || originFilter !== "all" || difficultyFilter) && (
                  <div className="d-flex flex-wrap align-items-center gap-2 mt-3 pt-3 border-top">
                    <span className="small text-secondary d-inline-flex align-items-center gap-1">
                      <Filter className="w-3.5 h-3.5" /> Filtros ativos:
                    </span>
                    {activeTopicFilter && (
                      <span className="badge bg-forest text-gold d-inline-flex align-items-center gap-1">
                        Assunto: {activeTopicFilter}
                        <button
                          type="button"
                          className="btn btn-link text-gold p-0 ms-1"
                          onClick={() => setActiveTopicFilter("")}
                          aria-label="Remover filtro de assunto"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {appliedSearch && (
                      <span className="badge bg-navy text-cream d-inline-flex align-items-center gap-1">
                        Busca: &ldquo;{appliedSearch}&rdquo;
                        <button
                          type="button"
                          className="btn btn-link text-cream p-0 ms-1"
                          onClick={() => {
                            setSearchTerm("");
                            setAppliedSearch("");
                          }}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn btn-link btn-sm text-secondary p-0 ms-auto"
                      onClick={() => {
                        setActiveTopicFilter("");
                        setSearchTerm("");
                        setAppliedSearch("");
                        setOriginFilter("all");
                        setDifficultyFilter("");
                      }}
                    >
                      Limpar filtros
                    </button>
                  </div>
                )}
              </div>

              {/* Lista de Questões */}
              {loadingQuestions ? (
                <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
                  <RefreshCw className="w-7 h-7 text-gold animate-spin mx-auto mb-2" />
                  <p className="small text-secondary mb-0">Carregando questões da {profile.board_name}...</p>
                </div>
              ) : questions.length === 0 ? (
                <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
                  <Target className="w-10 h-10 text-secondary opacity-50 mx-auto mb-2" />
                  <p className="fw-bold text-navy mb-1">Nenhuma questão encontrada para esses filtros</p>
                  <p className="small text-secondary mb-3">
                    Limpe os filtros acima ou gere novas questões inéditas calibradas no padrão da {profile.board_name}.
                  </p>
                  <div className="d-flex justify-content-center gap-2">
                    {activeTopicFilter && (
                      <button
                        type="button"
                        onClick={() => setActiveTopicFilter("")}
                        className="btn btn-sm btn-outline-secondary"
                      >
                        Remover filtro de assunto
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openGeneratorForTopic(selectedDiscipline, activeTopicFilter)}
                      className="btn btn-sm btn-gold text-navy fw-bold"
                    >
                      Gerar Questões com BancaDNA
                    </button>
                  </div>
                </div>
              ) : (
                <div className="d-flex flex-column gap-4">
                  {questions.map((q, idx) => {
                    const reveal = revealedQuestions[q.id];
                    const selectedOpt = selectedAnswers[q.id];

                    return (
                      <div key={q.id || idx} className="card border-0 shadow-sm rounded-4 p-4">
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 mb-3 border-bottom">
                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <span className="badge bg-navy text-gold">#{idx + 1}</span>
                            {q.is_ai_generated ? (
                              <span className="badge bg-warning bg-opacity-25 text-dark border border-warning">
                                Inédita Calibrada • BancaDNA
                              </span>
                            ) : (
                              <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">
                                Oficial da Banca
                              </span>
                            )}
                            {q.discipline_name && (
                              <span className="badge bg-light text-navy border">{q.discipline_name}</span>
                            )}
                            {q.topic_title && (
                              <span className="badge bg-light text-secondary border">{q.topic_title}</span>
                            )}
                            <span className="badge bg-light text-secondary border">
                              Nível {q.difficulty_level || 3}/5
                            </span>
                          </div>
                          <span className="text-secondary" style={{ fontSize: "11px" }}>
                            {q.official_exam_name || q.source_reference}
                          </span>
                        </div>

                        <p className="text-navy fw-medium lh-base mb-3" style={{ whiteSpace: "pre-line" }}>
                          {q.statement}
                        </p>

                        <div className="d-flex flex-column gap-2 mb-3">
                          {q.options.map((opt) => {
                            const optKey = opt.key || opt.letter || "";
                            const isSelected = selectedOpt === optKey;
                            const isCorrectOpt = optKey === q.correct_option;

                            let cls = "border bg-white text-charcoal";
                            if (reveal) {
                              if (isCorrectOpt) {
                                cls = "border-success bg-success bg-opacity-10 text-success fw-bold";
                              } else if (isSelected && !reveal.isCorrect) {
                                cls = "border-danger bg-danger bg-opacity-10 text-danger fw-bold";
                              } else {
                                cls = "border bg-light text-secondary opacity-75";
                              }
                            } else if (isSelected) {
                              cls = "border-gold bg-navy text-cream fw-semibold";
                            }

                            return (
                              <button
                                key={optKey}
                                type="button"
                                disabled={Boolean(reveal)}
                                onClick={() => handleSelectOption(q.id, optKey)}
                                className={`text-start p-3 rounded-3 d-flex align-items-start gap-3 transition-all ${cls}`}
                              >
                                <span
                                  className="rounded-circle border d-inline-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                                  style={{ width: "26px", height: "26px", fontSize: "12px" }}
                                >
                                  {optKey}
                                </span>
                                <span className="small lh-sm pt-0.5">{opt.text}</span>
                              </button>
                            );
                          })}
                        </div>

                        {!reveal ? (
                          <button
                            type="button"
                            disabled={!selectedOpt || submittingId === q.id}
                            onClick={() => handleConfirmAnswer(q)}
                            className="btn btn-sm btn-navy text-gold fw-bold align-self-start px-4"
                          >
                            {submittingId === q.id ? "Registrando..." : "Confirmar Resposta"}
                          </button>
                        ) : (
                          <div className="p-3 rounded-3 border bg-light mt-2">
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                              {reveal.isCorrect ? (
                                <span className="small fw-extrabold text-success d-inline-flex align-items-center gap-1.5">
                                  <CheckCircle2 className="w-4 h-4" />
                                  Resposta Correta! {reveal.saved ? "• Registrada no seu Desempenho" : ""}
                                </span>
                              ) : (
                                <span className="small fw-extrabold text-danger d-inline-flex align-items-center gap-1.5">
                                  <XCircle className="w-4 h-4" />
                                  Incorreta (Gabarito: {q.correct_option}) {reveal.saved ? "• Adicionada ao Caderno de Erros" : ""}
                                </span>
                              )}

                              {!reveal.isCorrect && (
                                <Link
                                  href="/caderno-erros"
                                  className="btn btn-sm btn-outline-danger py-0 px-2 fw-semibold d-inline-flex align-items-center gap-1"
                                  style={{ fontSize: "12px" }}
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Abrir Caderno de Erros
                                </Link>
                              )}
                            </div>

                            {q.justification && (
                              <div className="small text-charcoal lh-base mb-2">
                                <strong className="text-navy d-block mb-1">Gabarito Comentado:</strong>
                                {q.justification}
                              </div>
                            )}

                            {q.distractor_explanations?.analise_distratores && (
                              <div className="small text-secondary border-top pt-2 mt-2">
                                <strong className="text-navy">Análise dos Distratores: </strong>
                                {q.distractor_explanations.analise_distratores}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {hasMoreQuestions && (
                    <div className="text-center">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={() => loadBoardQuestions(questionsOffset, true)}
                        className="btn btn-outline-primary fw-bold px-4"
                      >
                        {loadingMore ? "Carregando mais..." : "Carregar mais questões"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              ABA 4: ESTRATÉGIA ADAPTATIVA & LACUNAS
             ================================================================= */}
          {activeTab === "estrategia" && (
            <div className="row g-4">
              <div className="col-12 col-lg-7">
                <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                  <h3 className="h6 fw-extrabold text-navy mb-3 pb-2 border-bottom d-flex align-items-center gap-2">
                    <Sparkles className="w-4 h-4 text-gold" />
                    Plano Tático Individual Recomendado
                  </h3>
                  {(strategy?.recommended_actions || []).length > 0 ? (
                    <div className="d-flex flex-column gap-3 mb-4">
                      {(strategy?.recommended_actions || []).map((act, idx) => (
                        <div key={idx} className="p-3 rounded-3 border bg-light bg-opacity-50 d-flex align-items-start gap-3">
                          <span
                            className="rounded-circle bg-navy text-gold fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0"
                            style={{ width: "26px", height: "26px", fontSize: "12px" }}
                          >
                            {idx + 1}
                          </span>
                          <p className="small text-navy mb-0 lh-base">{act}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="small text-secondary mb-4">
                      Resolva algumas questões na aba Treinar para gerar seu plano tático personalizado nesta banca.
                    </p>
                  )}

                  <div className="d-flex flex-wrap gap-2 pt-3 border-top">
                    <Link href="/simulados" className="btn btn-sm btn-navy text-gold fw-bold">
                      Simulado Adaptativo
                    </Link>
                    <Link href="/caderno-erros" className="btn btn-sm btn-outline-danger fw-semibold">
                      Caderno de Erros
                    </Link>
                    <Link href="/flashcards" className="btn btn-sm btn-outline-primary fw-semibold">
                      Revisar Flashcards FSRS
                    </Link>
                    <Link href="/vade-mecum" className="btn btn-sm btn-outline-success fw-semibold">
                      Vade Mecum
                    </Link>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-5">
                <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                  <h3 className="h6 fw-extrabold text-navy mb-3 pb-2 border-bottom d-flex align-items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-danger" />
                    Lacunas Detectadas Nesta Banca
                  </h3>
                  {(strategy?.student_weaknesses?.items || []).length > 0 ? (
                    <div className="d-flex flex-column gap-2">
                      {(strategy?.student_weaknesses?.items || []).map((w, idx) => (
                        <div key={idx} className="p-3 rounded-3 border border-danger border-opacity-25 bg-danger bg-opacity-10 d-flex justify-content-between align-items-center gap-2">
                          <div>
                            <div className="small fw-bold text-danger">{w.assunto}</div>
                            <div className="text-secondary" style={{ fontSize: "11px" }}>
                              Acerto: {w.taxa_acerto_pct}% ({w.questoes_respondidas} respondidas) • Banca: {w.frequencia_banca_pct}%
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => jumpToTrainTopic(w.assunto)}
                            className="btn btn-sm btn-danger py-0 px-2 flex-shrink-0"
                            style={{ fontSize: "12px" }}
                          >
                            Treinar
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded-3 bg-light border text-center">
                      <CheckCircle2 className="w-7 h-7 text-emerald mx-auto mb-2" />
                      <p className="small text-secondary mb-2">
                        Nenhuma lacuna crítica (&lt;70%) detectada ainda nesta banca.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("treinar")}
                        className="btn btn-sm btn-outline-primary fw-semibold"
                      >
                        Resolver questões para calibrar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
