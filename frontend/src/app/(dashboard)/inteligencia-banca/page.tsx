"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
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
import { useEntitlements } from "@/contexts/entitlements-context";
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

/** Formata títulos extensos de edital em título principal limpo + detalhe opcional */
function splitTopicTitle(raw: string): { shortTitle: string; fullDetail: string | null } {
  const cleaned = (raw || "").replace(/^[a-z0-9]{1,2}\.\s*/i, "").trim();
  if (cleaned.length <= 88) {
    return { shortTitle: cleaned || raw, fullDetail: null };
  }
  const colonIdx = cleaned.indexOf(":");
  if (colonIdx > 12 && colonIdx <= 72) {
    return {
      shortTitle: cleaned.slice(0, colonIdx).trim(),
      fullDetail: cleaned.slice(colonIdx + 1).trim(),
    };
  }
  const dotIdx = cleaned.indexOf(".");
  if (dotIdx > 18 && dotIdx <= 88) {
    return {
      shortTitle: cleaned.slice(0, dotIdx).trim(),
      fullDetail: cleaned.slice(dotIdx + 1).trim() || null,
    };
  }
  return {
    shortTitle: cleaned.slice(0, 84).trim() + "…",
    fullDetail: cleaned,
  };
}

const surfaceCardStyle: React.CSSProperties = {
  backgroundColor: "var(--surface)",
  color: "var(--charcoal)",
  border: "1px solid var(--border-subtle)",
};

const subtleBlockStyle: React.CSSProperties = {
  backgroundColor: "var(--surface-subtle)",
  color: "var(--charcoal)",
  border: "1px solid var(--border-subtle)",
};

function DistributionList({
  entries,
  accentColor,
  emptyMsg,
}: {
  entries: [string, number][];
  accentColor: string;
  emptyMsg: string;
}) {
  if (!entries.length) {
    return (
      <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
        {emptyMsg}
      </p>
    );
  }
  return (
    <div className="d-flex flex-column gap-3">
      {entries.slice(0, 6).map(([label, pct]) => (
        <div key={label}>
          <div className="d-flex justify-content-between align-items-baseline gap-2 mb-1.5">
            <span style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--charcoal)" }}>
              {label}
            </span>
            <span className="fw-extrabold flex-shrink-0" style={{ fontSize: "0.9375rem", color: "var(--charcoal)" }}>
              {pct}%
            </span>
          </div>
          <div
            className="rounded-pill overflow-hidden"
            style={{ height: "10px", backgroundColor: "var(--surface-subtle)", border: "1px solid var(--border-subtle)" }}
          >
            <div
              className="h-100 rounded-pill"
              style={{
                width: `${Math.min(100, Math.max(3, pct))}%`,
                backgroundColor: accentColor,
                transition: "width 0.35s ease",
              }}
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

  // Conforto de leitura: expandir tópicos sob demanda
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [expandedTopicDetails, setExpandedTopicDetails] = useState<Record<string, boolean>>({});

  // Geração de questões calibradas
  const [showGeneratePanel, setShowGeneratePanel] = useState(false);
  const [genDiscipline, setGenDiscipline] = useState("");
  const [genTopic, setGenTopic] = useState("");
  const [generateQuantity, setGenerateQuantity] = useState<number>(3);
  const [generateDifficulty, setGenerateDifficulty] = useState<number>(3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateSuccessMsg, setGenerateSuccessMsg] = useState<string | null>(null);
  const [generateErrorMsg, setGenerateErrorMsg] = useState<string | null>(null);

  // Resolução persistente na aba Treinar
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, { isCorrect: boolean; saved: boolean }>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const questionStartTimeRef = useRef<Record<string, number>>({});

  // 1. Carrega bancas reais ordenadas por amostra
  useEffect(() => {
    async function loadBoards() {
      try {
        setLoadingBoards(true);
        const data = await fetchApi<BoardSummary[]>("/bancas");
        const list = Array.isArray(data) ? data : [];
        setBoards(list);

        if (list.length > 0 && !selectedBoardId) {
          const activeBoardName = activeContext?.exam?.board_name?.toLowerCase() || "";
          const matched = activeBoardName
            ? list.find(
                (b) =>
                  b.name.toLowerCase().includes(activeBoardName) ||
                  activeBoardName.includes(b.name.toLowerCase())
              )
            : undefined;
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

  // 2. Perfil + Estratégia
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

  // 3. Questões reais da banca
  const PAGE_SIZE = 10;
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

  // Resolução persistente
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
      try {
        const examQuery = activeContext?.exam?.id ? `?exam_id=${encodeURIComponent(activeContext.exam.id)}` : "";
        const updatedStrat = await fetchApi<StudentStrategy>(`/bancas/${selectedBoardId}/estrategia${examQuery}`);
        setStrategy(updatedStrat);
      } catch {
        // Silencioso
      }
    } catch {
      setRevealedQuestions((prev) => ({
        ...prev,
        [q.id]: { isCorrect: selectedOpt === q.correct_option, saved: false },
      }));
    } finally {
      setSubmittingId(null);
    }
  };

  const jumpToTrainTopic = (topicName: string) => {
    setActiveTopicFilter(topicName);
    setActiveTab("treinar");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const openGeneratorForTopic = (disc?: string, topic?: string) => {
    setGenDiscipline(disc || selectedDiscipline || disciplineOptions[0] || "");
    setGenTopic(topic ? splitTopicTitle(topic).shortTitle : "");
    setShowGeneratePanel(true);
    setActiveTab("treinar");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const { entitlements, hasFeature, openUpgradeModal } = useEntitlements();

  const handleGenerateQuestions = async () => {
    if (
      entitlements &&
      !hasFeature("banca_dna_full") &&
      (entitlements.quotas?.banca_dna_generations_per_month ?? 0) === 0
    ) {
      openUpgradeModal({ feature: "banca_dna_full" });
      return;
    }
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
          `${generated.length} novas questões inéditas geradas no padrão ${currentBoard?.name || "da banca"} e adicionadas ao topo do caderno.`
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

  const sessionStats = useMemo(() => {
    const entries = Object.values(revealedQuestions);
    const total = entries.length;
    const correct = entries.filter((e) => e.isCorrect).length;
    return { total, correct, pct: total > 0 ? Math.round((correct / total) * 100) : 0 };
  }, [revealedQuestions]);

  const directives = useMemo(
    () => profile?.quick_directives || profile?.distractor_analysis?.diretrizes_rapidas || [],
    [profile]
  );

  const topicEntries = useMemo(
    () => Object.entries(profile?.topic_frequencies || {}),
    [profile?.topic_frequencies]
  );

  const visibleTopics = showAllTopics ? topicEntries : topicEntries.slice(0, 6);

  return (
    <div className="mx-auto pb-5" style={{ maxWidth: "1180px" }}>
      {/* ═══ CABEÇALHO LIMPO & SELETORES ERGÔNOMICOS ═══ */}
      <section
        className="rounded-4 p-4 p-md-5 mb-4 shadow-sm"
        style={{
          backgroundColor: "var(--navy)",
          color: "#F4F1E8",
          border: "1px solid rgba(214, 180, 106, 0.35)",
        }}
      >
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-start gap-4 mb-4">
          <div style={{ maxWidth: "68ch" }}>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <span
                className="badge rounded-pill px-3 py-2 fw-bold d-inline-flex align-items-center gap-1.5"
                style={{ backgroundColor: "rgba(23, 77, 58, 0.9)", color: "#DFC079", fontSize: "0.78rem" }}
              >
                <Cpu className="w-3.5 h-3.5" />
                Inteligência Empírica • BancaDNA
              </span>
              {activeContext?.exam?.title && (
                <span
                  className="badge rounded-pill px-3 py-2 fw-medium d-inline-flex align-items-center gap-1.5"
                  style={{ backgroundColor: "rgba(255,255,255,0.1)", color: "#F4F1E8", fontSize: "0.78rem" }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-gold" />
                  {activeContext.exam.title}
                </span>
              )}
            </div>

            <h1 className="h2 fw-extrabold mb-2 d-flex align-items-center gap-2.5" style={{ color: "#F4F1E8" }}>
              <Compass className="w-7 h-7 text-gold flex-shrink-0" />
              <span>Inteligência da Banca</span>
            </h1>
            <p className="mb-0" style={{ fontSize: "1rem", lineHeight: 1.6, color: "rgba(244, 241, 232, 0.85)" }}>
              Entenda exatamente como a banca cobra, priorize os assuntos de maior retorno e resolva questões com registro automático no seu Desempenho e Caderno de Erros.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => openGeneratorForTopic(selectedDiscipline, activeTopicFilter)}
              className="btn btn-gold px-3 py-2 d-inline-flex align-items-center gap-2"
              style={{ minHeight: "44px" }}
            >
              <Sparkles className="w-4 h-4" />
              Gerar Questões IA
            </button>
            <Link
              href="/simulados"
              className="btn btn-forest px-3 py-2 border border-gold d-inline-flex align-items-center gap-2"
              style={{ minHeight: "44px" }}
            >
              <Target className="w-4 h-4 text-gold" />
              Criar Simulado
            </Link>
            <button
              type="button"
              onClick={() => openSelectorModal && openSelectorModal()}
              className="btn btn-outline-light px-3 py-2"
              style={{ minHeight: "44px", borderColor: "rgba(244,241,232,0.3)", color: "#F4F1E8" }}
            >
              Trocar Cargo
            </button>
          </div>
        </div>

        {/* Barra de Filtros Globais com Conforto Visual */}
        <div
          className="row g-3 pt-4 align-items-end"
          style={{ borderTop: "1px solid rgba(244, 241, 232, 0.14)" }}
        >
          <div className="col-12 col-md-5">
            <label
              htmlFor="select-banca"
              className="form-label fw-bold mb-1.5"
              style={{ fontSize: "0.875rem", color: "#DFC079" }}
            >
              Banca Examinadora
            </label>
            <select
              id="select-banca"
              className="form-select fw-semibold"
              style={{ minHeight: "44px", fontSize: "0.9375rem" }}
              value={selectedBoardId}
              disabled={loadingBoards}
              onChange={(e) => {
                setSelectedBoardId(e.target.value);
                setSelectedDiscipline("");
                setActiveTopicFilter("");
                setShowAllTopics(false);
              }}
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — {b.sample_questions_count.toLocaleString("pt-BR")}{" "}
                  {b.sample_questions_count === 1 ? "questão" : "questões"}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-md-5">
            <label
              htmlFor="select-disciplina"
              className="form-label fw-bold mb-1.5"
              style={{ fontSize: "0.875rem", color: "#DFC079" }}
            >
              Disciplina
            </label>
            <select
              id="select-disciplina"
              className="form-select"
              style={{ minHeight: "44px", fontSize: "0.9375rem" }}
              value={selectedDiscipline}
              onChange={(e) => {
                setSelectedDiscipline(e.target.value);
                setActiveTopicFilter("");
                setShowAllTopics(false);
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
              className="btn btn-outline-light d-inline-flex align-items-center justify-content-center gap-2 fw-semibold"
              style={{ minHeight: "44px", borderColor: "rgba(214, 180, 106, 0.55)", color: "#F4F1E8" }}
            >
              <RefreshCw className={`w-4 h-4 ${loadingDetails ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>
        </div>
      </section>

      {/* ALERTAS */}
      {error && (
        <div className="alert alert-danger d-flex align-items-center gap-2 rounded-3 mb-4" style={{ fontSize: "0.9375rem" }}>
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {generateSuccessMsg && (
        <div className="alert alert-success d-flex align-items-center justify-content-between gap-2 rounded-3 mb-4" style={{ fontSize: "0.9375rem" }}>
          <div className="d-flex align-items-center gap-2 fw-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{generateSuccessMsg}</span>
          </div>
          <button type="button" className="btn btn-sm btn-link text-success p-1" onClick={() => setGenerateSuccessMsg(null)} aria-label="Fechar aviso">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {generateErrorMsg && (
        <div className="alert alert-danger d-flex align-items-center justify-content-between gap-2 rounded-3 mb-4" style={{ fontSize: "0.9375rem" }}>
          <div className="d-flex align-items-center gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{generateErrorMsg}</span>
          </div>
          <button type="button" className="btn btn-sm btn-link text-danger p-1" onClick={() => setGenerateErrorMsg(null)} aria-label="Fechar erro">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PAINEL GERADOR DE QUESTÕES (SOB DEMANDA) */}
      {showGeneratePanel && (
        <section className="rounded-4 shadow-sm mb-4 overflow-hidden" style={{ ...surfaceCardStyle, border: "1.5px solid var(--gold)" }}>
          <div
            className="d-flex justify-content-between align-items-center px-4 py-3"
            style={{ backgroundColor: "var(--navy)", color: "#F4F1E8" }}
          >
            <div className="d-flex align-items-center gap-2 fw-bold" style={{ fontSize: "1rem" }}>
              <Sparkles className="w-5 h-5 text-gold" />
              Gerar Questões Inéditas • {currentBoard?.name || "Banca"}
            </div>
            <button
              type="button"
              onClick={() => setShowGeneratePanel(false)}
              className="btn btn-sm btn-link text-cream p-1"
              aria-label="Fechar gerador"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-4">
            <div className="row g-3">
              <div className="col-12 col-md-4">
                <label className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Disciplina
                </label>
                {disciplineOptions.length > 0 ? (
                  <select
                    className="form-select"
                    style={{ minHeight: "44px" }}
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
                    className="form-control"
                    style={{ minHeight: "44px" }}
                    placeholder="Ex.: Direito Administrativo"
                    value={genDiscipline}
                    onChange={(e) => setGenDiscipline(e.target.value)}
                  />
                )}
              </div>

              <div className="col-12 col-md-4">
                <label className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Assunto (opcional)
                </label>
                <input
                  type="text"
                  className="form-control"
                  style={{ minHeight: "44px" }}
                  placeholder="Ex.: Crase, Licitações, Lei Maria da Penha..."
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                />
              </div>

              <div className="col-6 col-md-2">
                <label className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Quantidade
                </label>
                <select
                  className="form-select"
                  style={{ minHeight: "44px" }}
                  value={generateQuantity}
                  onChange={(e) => setGenerateQuantity(Number(e.target.value))}
                >
                  <option value={1}>1 questão</option>
                  <option value={3}>3 questões</option>
                  <option value={5}>5 questões</option>
                </select>
              </div>

              <div className="col-6 col-md-2">
                <label className="form-label fw-semibold mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Dificuldade
                </label>
                <select
                  className="form-select"
                  style={{ minHeight: "44px" }}
                  value={generateDifficulty}
                  onChange={(e) => setGenerateDifficulty(Number(e.target.value))}
                >
                  <option value={2}>Nível 2</option>
                  <option value={3}>Nível 3</option>
                  <option value={4}>Nível 4</option>
                  <option value={5}>Nível 5</option>
                </select>
              </div>
            </div>

            <div
              className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mt-4 pt-3"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <span style={{ fontSize: "0.875rem", color: "var(--muted-text)" }}>
                As questões ficam salvas no seu banco e contabilizam normalmente em Desempenho e Caderno de Erros.
              </span>
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateQuestions}
                className="btn btn-gold px-4 py-2 fw-bold d-inline-flex align-items-center justify-content-center gap-2 flex-shrink-0"
                style={{ minHeight: "44px" }}
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Gerando...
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
        </section>
      )}

      {/* LOADING INICIAL */}
      {(loadingBoards || (loadingDetails && !profile)) && (
        <div className="rounded-4 p-5 text-center mb-4 shadow-sm" style={surfaceCardStyle}>
          <RefreshCw className="w-8 h-8 text-gold animate-spin mx-auto mb-3" />
          <p className="fw-semibold mb-0" style={{ fontSize: "1rem" }}>
            Calculando estatísticas reais da banca examinadora...
          </p>
        </div>
      )}

      {profile && (
        <>
          {/* ═══ 4 KPIs ESPAÇOSOS E ESCANEÁVEIS ═══ */}
          <section className="row g-3 mb-4">
            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <Target className="w-4 h-4 text-gold flex-shrink-0" />
                  <span>Questões Analisadas</span>
                </div>
                <div className="fw-extrabold mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
                  {profile.sample_questions_count.toLocaleString("pt-BR")}
                </div>
                <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                  {profile.cognitive_distribution?.origem
                    ? `${profile.cognitive_distribution.origem.oficiais} oficiais • ${profile.cognitive_distribution.origem.calibradas_ia} calibradas`
                    : `${profile.sample_exams_count} provas catalogadas`}
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <ShieldCheck className="w-4 h-4 text-emerald flex-shrink-0" />
                  <span>Confiabilidade</span>
                </div>
                <div className="fw-extrabold text-capitalize mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
                  {profile.robustness_level}
                </div>
                <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                  Período: {profile.sample_years_range || "Recente"}
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <BarChart3 className="w-4 h-4 text-gold flex-shrink-0" />
                  <span>Dificuldade Média</span>
                </div>
                <div className="fw-extrabold mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
                  {profile.cognitive_distribution?.dificuldade_media
                    ? `${profile.cognitive_distribution.dificuldade_media} / 5`
                    : "—"}
                </div>
                <div className="text-truncate" style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                  {Object.keys(profile.cognitive_distribution?.modalidades || {})[0] || "Sem amostra"}
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <Scale className="w-4 h-4 text-emerald flex-shrink-0" />
                  <span>Carga de Legislação</span>
                </div>
                <div className="fw-extrabold mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
                  {profile.cognitive_distribution?.exigencia_normativa_pct !== undefined
                    ? `${profile.cognitive_distribution.exigencia_normativa_pct}%`
                    : "—"}
                </div>
                <Link
                  href="/vade-mecum"
                  className="fw-semibold text-emerald d-inline-flex align-items-center gap-1"
                  style={{ fontSize: "0.825rem" }}
                >
                  Estudar no Vade Mecum <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </section>

          {/* ═══ NAVEGAÇÃO POR ABAS (SEGMENTED PILLS DE ALTO CONTRASTE) ═══ */}
          <nav
            aria-label="Seções de Inteligência da Banca"
            className="rounded-4 p-2 mb-4 shadow-sm d-flex flex-wrap gap-2"
            style={surfaceCardStyle}
          >
            {[
              { id: "perfil" as const, label: `Raio-X da Banca (${topicEntries.length})`, icon: BarChart3 },
              { id: "prioridades" as const, label: "O Que Estudar Primeiro", icon: Award },
              { id: "treinar" as const, label: `Treinar Questões (${questions.length}${hasMoreQuestions ? "+" : ""})`, icon: Target },
              { id: "estrategia" as const, label: "Minha Estratégia", icon: Sparkles },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`btn d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3 fw-bold ${
                    isActive ? "btn-navy" : ""
                  }`}
                  style={
                    isActive
                      ? { minHeight: "44px", fontSize: "0.9375rem", color: "#DFC079" }
                      : {
                          minHeight: "44px",
                          fontSize: "0.9375rem",
                          backgroundColor: "transparent",
                          color: "var(--charcoal)",
                          border: "1px solid transparent",
                        }
                  }
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* =================================================================
              ABA 1: RAIO-X DA BANCA (LEITURA CALMA & ACIONÁVEL)
             ================================================================= */}
          {activeTab === "perfil" && (
            <div className="d-flex flex-column gap-4">
              {/* Síntese + Diretrizes Táticas */}
              <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
                <div className="row g-4 align-items-start">
                  <div className="col-12 col-lg-7">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                      <h2 className="h4 fw-extrabold mb-0">{profile.board_name}</h2>
                      <span
                        className="badge rounded-pill px-3 py-1.5"
                        style={{ backgroundColor: "var(--navy)", color: "#DFC079", fontSize: "0.8rem" }}
                      >
                        {profile.discipline_name}
                      </span>
                    </div>
                    <p className="mb-0" style={{ fontSize: "1rem", lineHeight: 1.7, color: "var(--muted-text)", maxWidth: "66ch" }}>
                      {profile.style_summary}
                    </p>
                  </div>

                  <div className="col-12 col-lg-5">
                    <div className="rounded-4 p-4" style={subtleBlockStyle}>
                      <div className="fw-bold d-flex align-items-center gap-2 mb-3" style={{ fontSize: "0.9rem", color: "var(--gold-deep)" }}>
                        <Zap className="w-4 h-4" />
                        Diretrizes Práticas de Estudo
                      </div>
                      {directives.length > 0 ? (
                        <ul className="list-unstyled mb-0 d-flex flex-column gap-3" style={{ fontSize: "0.9375rem", lineHeight: 1.55 }}>
                          {directives.map((dir, i) => (
                            <li key={i} className="d-flex gap-2.5">
                              <span
                                className="rounded-circle fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0 mt-0.5"
                                style={{
                                  width: "24px",
                                  height: "24px",
                                  fontSize: "0.78rem",
                                  backgroundColor: "var(--navy)",
                                  color: "#DFC079",
                                }}
                              >
                                {i + 1}
                              </span>
                              <span>{dir}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                          Gere questões calibradas para ativar diretrizes específicas desta banca.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Grade Principal: Assuntos Recorrentes (Esquerda) + Perfil Psicométrico (Direita) */}
              <div className="row g-4">
                <div className="col-12 col-lg-7">
                  <div className="rounded-4 p-4 p-md-5 shadow-sm h-100" style={surfaceCardStyle}>
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4 pb-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <div>
                        <h3 className="h5 fw-extrabold mb-1 d-flex align-items-center gap-2">
                          <BookOpen className="w-5 h-5 text-gold" />
                          Assuntos Mais Cobrados
                        </h3>
                        <p className="mb-0" style={{ fontSize: "0.875rem", color: "var(--muted-text)" }}>
                          Clique em qualquer tema para treinar as questões reais correspondentes.
                        </p>
                      </div>
                      <span
                        className="badge rounded-pill px-3 py-2 fw-bold"
                        style={{ backgroundColor: "var(--surface-subtle)", color: "var(--charcoal)", border: "1px solid var(--border-subtle)" }}
                      >
                        {topicEntries.length} temas
                      </span>
                    </div>

                    {topicEntries.length === 0 ? (
                      <div className="text-center py-5">
                        <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-50" />
                        <p className="mb-3" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                          Ainda não há questões cadastradas para este filtro.
                        </p>
                        <button
                          type="button"
                          onClick={() => openGeneratorForTopic(selectedDiscipline, "")}
                          className="btn btn-gold px-4 py-2 fw-bold"
                        >
                          Gerar Questões Calibradas
                        </button>
                      </div>
                    ) : (
                      <div className="d-flex flex-column gap-3">
                        {visibleTopics.map(([tName, tData]) => {
                          const { shortTitle, fullDetail } = splitTopicTitle(tName);
                          const isExpanded = Boolean(expandedTopicDetails[tName]);

                          return (
                            <div key={tName} className="rounded-4 p-3 p-md-4" style={subtleBlockStyle}>
                              <div className="d-flex justify-content-between align-items-start gap-3 mb-2">
                                <div className="flex-grow-1">
                                  <div className="fw-bold" style={{ fontSize: "1rem", lineHeight: 1.45 }}>
                                    {shortTitle}
                                  </div>
                                  {fullDetail && (
                                    <div className="mt-1">
                                      {isExpanded && (
                                        <p className="mb-1" style={{ fontSize: "0.875rem", lineHeight: 1.55, color: "var(--muted-text)" }}>
                                          {fullDetail}
                                        </p>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedTopicDetails((prev) => ({ ...prev, [tName]: !prev[tName] }))
                                        }
                                        className="btn btn-link p-0 fw-semibold d-inline-flex align-items-center gap-1"
                                        style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}
                                      >
                                        {isExpanded ? (
                                          <>Ocultar ementa completa <ChevronUp className="w-3.5 h-3.5" /></>
                                        ) : (
                                          <>Ver ementa completa <ChevronDown className="w-3.5 h-3.5" /></>
                                        )}
                                      </button>
                                    </div>
                                  )}
                                  <div className="mt-1" style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                                    {tData.discipline ? `${tData.discipline} • ` : ""}
                                    <strong>{tData.count}</strong> {tData.count === 1 ? "questão" : "questões"}
                                  </div>
                                </div>

                                <div className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                                  <span
                                    className="badge rounded-pill px-3 py-1.5 fw-extrabold"
                                    style={{ backgroundColor: "var(--navy)", color: "#DFC079", fontSize: "0.875rem" }}
                                  >
                                    {tData.percentage}%
                                  </span>
                                  {tData.trend === "alta" && (
                                    <span className="text-danger fw-bold d-inline-flex align-items-center gap-1" style={{ fontSize: "0.78rem" }}>
                                      <TrendingUp className="w-3.5 h-3.5" /> Em Alta
                                    </span>
                                  )}
                                  {tData.trend === "queda" && (
                                    <span style={{ fontSize: "0.78rem", color: "var(--muted-text)" }} className="d-inline-flex align-items-center gap-1">
                                      <TrendingDown className="w-3.5 h-3.5" /> Em Queda
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div
                                className="rounded-pill overflow-hidden my-3"
                                style={{ height: "8px", backgroundColor: "var(--surface)", border: "1px solid var(--border-subtle)" }}
                              >
                                <div
                                  className="h-100 rounded-pill"
                                  style={{
                                    width: `${Math.min(100, Math.max(4, tData.percentage * 2.5))}%`,
                                    backgroundColor: "var(--emerald)",
                                  }}
                                />
                              </div>

                              <div className="d-flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => jumpToTrainTopic(tName)}
                                  className="btn btn-sm btn-navy px-3 py-1.5 fw-semibold d-inline-flex align-items-center gap-1.5"
                                  style={{ fontSize: "0.85rem" }}
                                >
                                  <Target className="w-3.5 h-3.5 text-gold" />
                                  Treinar este tema
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openGeneratorForTopic(tData.discipline || selectedDiscipline, tName)}
                                  className="btn btn-sm px-3 py-1.5 fw-semibold d-inline-flex align-items-center gap-1.5"
                                  style={{
                                    fontSize: "0.85rem",
                                    backgroundColor: "var(--surface)",
                                    color: "var(--charcoal)",
                                    border: "1px solid var(--border-subtle)",
                                  }}
                                >
                                  <Sparkles className="w-3.5 h-3.5 text-gold" />
                                  Gerar inéditas
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {topicEntries.length > 6 && (
                          <button
                            type="button"
                            onClick={() => setShowAllTopics((prev) => !prev)}
                            className="btn py-2.5 fw-bold d-inline-flex align-items-center justify-content-center gap-2 rounded-3"
                            style={{
                              backgroundColor: "var(--surface-subtle)",
                              color: "var(--charcoal)",
                              border: "1px solid var(--border-subtle)",
                              fontSize: "0.9375rem",
                            }}
                          >
                            {showAllTopics ? (
                              <>Mostrar menos assuntos <ChevronUp className="w-4 h-4" /></>
                            ) : (
                              <>Ver todos os {topicEntries.length} assuntos <ChevronDown className="w-4 h-4" /></>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Coluna Direita: Perfil Psicométrico Limpo */}
                <div className="col-12 col-lg-5 d-flex flex-column gap-4">
                  <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
                    <h3 className="h5 fw-extrabold mb-4 pb-3 d-flex align-items-center gap-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <BarChart3 className="w-5 h-5 text-gold" />
                      Como a Banca Cobra
                    </h3>

                    <div className="d-flex flex-column gap-4">
                      <div>
                        <div className="fw-bold text-uppercase mb-3" style={{ fontSize: "0.78rem", letterSpacing: "0.06em", color: "var(--muted-text)" }}>
                          Estilo das Questões
                        </div>
                        <DistributionList
                          entries={Object.entries(profile.cognitive_distribution?.estilos || {})}
                          accentColor="#142B45"
                          emptyMsg="Sem dados suficientes de estilo."
                        />
                      </div>

                      <div className="pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                        <div className="fw-bold text-uppercase mb-3" style={{ fontSize: "0.78rem", letterSpacing: "0.06em", color: "var(--muted-text)" }}>
                          Nível de Dificuldade
                        </div>
                        <DistributionList
                          entries={Object.entries(profile.cognitive_distribution?.dificuldade || {})}
                          accentColor="#D6B46A"
                          emptyMsg="Sem dados suficientes de dificuldade."
                        />
                      </div>

                      <div className="pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                        <div className="fw-bold text-uppercase mb-3" style={{ fontSize: "0.78rem", letterSpacing: "0.06em", color: "var(--muted-text)" }}>
                          Raciocínio Exigido
                        </div>
                        <DistributionList
                          entries={Object.entries(profile.cognitive_distribution?.raciocinios || {})}
                          accentColor="#1CA45D"
                          emptyMsg="Sem dados suficientes de raciocínio."
                        />
                      </div>
                    </div>
                  </div>

                  {/* Padrão de Distratores */}
                  <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
                    <h3 className="h5 fw-extrabold mb-3 d-flex align-items-center gap-2">
                      <Lightbulb className="w-5 h-5 text-gold" />
                      Pegadinhas &amp; Distratores
                    </h3>
                    <p className="mb-3" style={{ fontSize: "0.95rem", lineHeight: 1.65, color: "var(--muted-text)" }}>
                      {profile.distractor_analysis?.caracteristicas_observadas ||
                        "Ainda não há metadados suficientes de distratores para esta banca."}
                    </p>
                    {Object.keys(profile.distractor_analysis?.mecanismos_frequentes || {}).length > 0 && (
                      <div className="d-flex flex-wrap gap-2">
                        {Object.entries(profile.distractor_analysis?.mecanismos_frequentes || {}).map(([mech, pct]) => (
                          <span
                            key={mech}
                            className="badge rounded-pill px-3 py-2 fw-semibold"
                            style={{ ...subtleBlockStyle, fontSize: "0.825rem" }}
                          >
                            {mech}: {pct}%
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              ABA 2: O QUE ESTUDAR PRIMEIRO (CARDS ESPAÇOSOS EM 2 COLUNAS)
             ================================================================= */}
          {activeTab === "prioridades" && (
            <div className="d-flex flex-column gap-4">
              <div className="rounded-4 p-4 shadow-sm d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3" style={surfaceCardStyle}>
                <div style={{ maxWidth: "64ch" }}>
                  <h2 className="h5 fw-extrabold mb-1 d-flex align-items-center gap-2">
                    <Award className="w-5 h-5 text-gold" />
                    Matriz de Prioridades — {profile.board_name}
                  </h2>
                  <p className="mb-0" style={{ fontSize: "0.95rem", lineHeight: 1.6, color: "var(--muted-text)" }}>
                    Ordem recomendada de estudo cruzando a recorrência histórica da banca com a sua taxa pessoal de acertos.
                  </p>
                </div>
                <div className="rounded-3 px-4 py-3 flex-shrink-0" style={subtleBlockStyle}>
                  <div style={{ fontSize: "0.8rem", color: "var(--muted-text)", fontWeight: 600 }}>Seu Desempenho na Banca</div>
                  <div className="fw-extrabold" style={{ fontSize: "1.2rem" }}>
                    {strategy?.student_weaknesses?.board_attempts_total
                      ? `${strategy.student_weaknesses.board_accuracy_pct}% (${strategy.student_weaknesses.board_attempts_correct}/${strategy.student_weaknesses.board_attempts_total})`
                      : "Nenhuma questão respondida"}
                  </div>
                </div>
              </div>

              {strategy ? (
                <>
                  {/* Urgência Imediata */}
                  <div className="rounded-4 p-4 p-md-5 shadow-sm" style={{ ...surfaceCardStyle, borderLeft: "5px solid #dc3545" }}>
                    <div className="d-flex justify-content-between align-items-center mb-4">
                      <h3 className="h5 fw-extrabold mb-0 d-flex align-items-center gap-2 text-danger">
                        <Flame className="w-5 h-5" />
                        Prioridade Muito Alta (Comece Aqui)
                      </h3>
                      <span className="badge rounded-pill bg-danger px-3 py-2">
                        {(strategy.priority_matrix?.muito_alta || []).length} temas
                      </span>
                    </div>

                    {(strategy.priority_matrix?.muito_alta || []).length === 0 ? (
                      <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                        Nenhum assunto classificado como urgência imediata no momento.
                      </p>
                    ) : (
                      <div className="row g-3">
                        {(strategy.priority_matrix?.muito_alta || []).map((item, idx) => {
                          const { shortTitle } = splitTopicTitle(item.assunto);
                          return (
                            <div key={idx} className="col-12 col-md-6">
                              <div className="rounded-4 p-4 h-100 d-flex flex-column justify-content-between" style={subtleBlockStyle}>
                                <div>
                                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                                    <h4 className="fw-bold mb-0" style={{ fontSize: "1rem", lineHeight: 1.45 }}>
                                      {shortTitle}
                                    </h4>
                                    <span
                                      className="badge rounded-pill px-2.5 py-1.5 fw-bold flex-shrink-0"
                                      style={{ backgroundColor: "var(--navy)", color: "#DFC079", fontSize: "0.82rem" }}
                                    >
                                      {item.frequencia_banca_pct}%
                                    </span>
                                  </div>
                                  <p className="mb-3" style={{ fontSize: "0.9rem", lineHeight: 1.55, color: "var(--muted-text)" }}>
                                    {item.motivo}
                                  </p>
                                </div>
                                <div className="d-flex justify-content-between align-items-center pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                                  <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                                    Seu acerto:{" "}
                                    <strong style={{ color: "var(--charcoal)" }}>
                                      {item.taxa_acerto_pct !== null ? `${item.taxa_acerto_pct}%` : "Ainda não treinado"}
                                    </strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => jumpToTrainTopic(item.assunto)}
                                    className="btn btn-sm btn-navy px-3 py-1.5 fw-bold d-inline-flex align-items-center gap-1"
                                  >
                                    Treinar agora <ArrowRight className="w-3.5 h-3.5 text-gold" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Alta & Moderada */}
                  <div className="row g-4">
                    <div className="col-12 col-md-6">
                      <div className="rounded-4 p-4 shadow-sm h-100" style={{ ...surfaceCardStyle, borderLeft: "5px solid var(--gold)" }}>
                        <div className="d-flex justify-content-between align-items-center mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <h4 className="h6 fw-extrabold mb-0">Prioridade Alta</h4>
                          <span className="badge rounded-pill px-3 py-1.5" style={{ backgroundColor: "var(--gold)", color: "#142B45" }}>
                            {(strategy.priority_matrix?.alta || []).length}
                          </span>
                        </div>
                        {(strategy.priority_matrix?.alta || []).length === 0 ? (
                          <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>Nenhum tema nesta faixa.</p>
                        ) : (
                          <div className="d-flex flex-column gap-3">
                            {(strategy.priority_matrix?.alta || []).map((item, idx) => (
                              <div key={idx} className="rounded-3 p-3 d-flex justify-content-between align-items-center gap-3" style={subtleBlockStyle}>
                                <div>
                                  <div className="fw-bold" style={{ fontSize: "0.9375rem", lineHeight: 1.4 }}>
                                    {splitTopicTitle(item.assunto).shortTitle}
                                  </div>
                                  <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                                    Incidência: {item.frequencia_banca_pct}%
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => jumpToTrainTopic(item.assunto)}
                                  className="btn btn-sm btn-navy px-3 py-1.5 flex-shrink-0"
                                >
                                  Treinar
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="col-12 col-md-6">
                      <div className="rounded-4 p-4 shadow-sm h-100" style={{ ...surfaceCardStyle, borderLeft: "5px solid var(--emerald)" }}>
                        <div className="d-flex justify-content-between align-items-center mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <h4 className="h6 fw-extrabold mb-0">Prioridade Moderada</h4>
                          <span className="badge rounded-pill bg-emerald text-white px-3 py-1.5">
                            {(strategy.priority_matrix?.moderada || []).length}
                          </span>
                        </div>
                        {(strategy.priority_matrix?.moderada || []).length === 0 ? (
                          <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>Nenhum tema nesta faixa.</p>
                        ) : (
                          <div className="d-flex flex-column gap-3">
                            {(strategy.priority_matrix?.moderada || []).map((item, idx) => (
                              <div key={idx} className="rounded-3 p-3 d-flex justify-content-between align-items-center gap-3" style={subtleBlockStyle}>
                                <div>
                                  <div className="fw-bold" style={{ fontSize: "0.9375rem", lineHeight: 1.4 }}>
                                    {splitTopicTitle(item.assunto).shortTitle}
                                  </div>
                                  <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                                    Incidência: {item.frequencia_banca_pct}%
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => jumpToTrainTopic(item.assunto)}
                                  className="btn btn-sm btn-outline-secondary px-3 py-1.5 flex-shrink-0"
                                >
                                  Treinar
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
                <div className="rounded-4 p-5 text-center shadow-sm" style={surfaceCardStyle}>
                  <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                    Não foi possível carregar a estratégia personalizada agora. Clique em Atualizar no topo.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              ABA 3: TREINAR QUESTÕES (MODO LEITURA CONFORTÁVEL — MAX 880px)
             ================================================================= */}
          {activeTab === "treinar" && (
            <div className="mx-auto d-flex flex-column gap-4" style={{ maxWidth: "880px" }}>
              {/* Barra de Filtros Limpa */}
              <div className="rounded-4 p-4 shadow-sm" style={surfaceCardStyle}>
                <div className="row g-3 align-items-end">
                  <div className="col-12 col-md-5">
                    <label htmlFor="search-banca-q" className="form-label fw-semibold mb-1" style={{ fontSize: "0.875rem" }}>
                      Buscar no enunciado
                    </label>
                    <div className="input-group">
                      <input
                        id="search-banca-q"
                        type="text"
                        className="form-control"
                        style={{ minHeight: "42px", fontSize: "0.9375rem" }}
                        placeholder="Palavra-chave, lei ou tema..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") setAppliedSearch(searchTerm.trim());
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-navy px-3"
                        onClick={() => setAppliedSearch(searchTerm.trim())}
                        aria-label="Buscar questões"
                      >
                        <Search className="w-4 h-4 text-gold" />
                      </button>
                    </div>
                  </div>

                  <div className="col-6 col-md-2">
                    <label htmlFor="filter-origin" className="form-label fw-semibold mb-1" style={{ fontSize: "0.875rem" }}>
                      Origem
                    </label>
                    <select
                      id="filter-origin"
                      className="form-select"
                      style={{ minHeight: "42px" }}
                      value={originFilter}
                      onChange={(e) => setOriginFilter(e.target.value)}
                    >
                      <option value="all">Todas</option>
                      <option value="official">Oficiais</option>
                      <option value="ai">Inéditas</option>
                    </select>
                  </div>

                  <div className="col-6 col-md-2">
                    <label htmlFor="filter-diff" className="form-label fw-semibold mb-1" style={{ fontSize: "0.875rem" }}>
                      Nível
                    </label>
                    <select
                      id="filter-diff"
                      className="form-select"
                      style={{ minHeight: "42px" }}
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value)}
                    >
                      <option value="">Todos</option>
                      <option value="1">Nível 1</option>
                      <option value="2">Nível 2</option>
                      <option value="3">Nível 3</option>
                      <option value="4">Nível 4</option>
                      <option value="5">Nível 5</option>
                    </select>
                  </div>

                  <div className="col-12 col-md-3 d-flex justify-content-md-end align-items-center gap-2">
                    {sessionStats.total > 0 && (
                      <span
                        className="badge rounded-pill px-3 py-2 fw-bold"
                        style={{ backgroundColor: "var(--navy)", color: "#F4F1E8", fontSize: "0.85rem" }}
                      >
                        {sessionStats.correct}/{sessionStats.total} ({sessionStats.pct}%)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openGeneratorForTopic(selectedDiscipline, activeTopicFilter)}
                      className="btn btn-gold px-3 py-2 fw-bold d-inline-flex align-items-center gap-1.5"
                      style={{ minHeight: "42px" }}
                    >
                      <Sparkles className="w-4 h-4" />
                      Gerar
                    </button>
                  </div>
                </div>

                {(activeTopicFilter || appliedSearch || originFilter !== "all" || difficultyFilter) && (
                  <div className="d-flex flex-wrap align-items-center gap-2 mt-3 pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                    <span className="d-inline-flex align-items-center gap-1" style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                      <Filter className="w-3.5 h-3.5" /> Filtros:
                    </span>
                    {activeTopicFilter && (
                      <span
                        className="badge rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1.5"
                        style={{ backgroundColor: "var(--forest)", color: "#DFC079", fontSize: "0.825rem" }}
                      >
                        {splitTopicTitle(activeTopicFilter).shortTitle}
                        <button
                          type="button"
                          className="btn btn-link p-0 text-gold"
                          onClick={() => setActiveTopicFilter("")}
                          aria-label="Remover assunto"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    )}
                    {appliedSearch && (
                      <span
                        className="badge rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1.5"
                        style={{ backgroundColor: "var(--navy)", color: "#F4F1E8", fontSize: "0.825rem" }}
                      >
                        &ldquo;{appliedSearch}&rdquo;
                        <button
                          type="button"
                          className="btn btn-link p-0 text-cream"
                          onClick={() => {
                            setSearchTerm("");
                            setAppliedSearch("");
                          }}
                          aria-label="Remover busca"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 ms-auto fw-semibold"
                      style={{ color: "var(--muted-text)", fontSize: "0.85rem" }}
                      onClick={() => {
                        setActiveTopicFilter("");
                        setSearchTerm("");
                        setAppliedSearch("");
                        setOriginFilter("all");
                        setDifficultyFilter("");
                      }}
                    >
                      Limpar tudo
                    </button>
                  </div>
                )}
              </div>

              {/* Lista de Questões com Leitura Confortável (16px, line-height 1.7) */}
              {loadingQuestions ? (
                <div className="rounded-4 p-5 text-center shadow-sm" style={surfaceCardStyle}>
                  <RefreshCw className="w-7 h-7 text-gold animate-spin mx-auto mb-2" />
                  <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                    Carregando questões da {profile.board_name}...
                  </p>
                </div>
              ) : questions.length === 0 ? (
                <div className="rounded-4 p-5 text-center shadow-sm" style={surfaceCardStyle}>
                  <Target className="w-10 h-10 mx-auto mb-3 opacity-50" />
                  <p className="fw-bold mb-1" style={{ fontSize: "1.05rem" }}>
                    Nenhuma questão encontrada para esses filtros
                  </p>
                  <p className="mb-4" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                    Limpe os filtros ativos ou gere novas questões calibradas no padrão da {profile.board_name}.
                  </p>
                  <div className="d-flex justify-content-center gap-2">
                    {activeTopicFilter && (
                      <button
                        type="button"
                        onClick={() => setActiveTopicFilter("")}
                        className="btn btn-outline-secondary px-3 py-2"
                      >
                        Limpar filtro de tema
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openGeneratorForTopic(selectedDiscipline, activeTopicFilter)}
                      className="btn btn-gold px-4 py-2 fw-bold"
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
                      <article key={q.id || idx} className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
                        {/* Cabeçalho limpo da questão */}
                        <div
                          className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 mb-4"
                          style={{ borderBottom: "1px solid var(--border-subtle)" }}
                        >
                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <span
                              className="badge rounded-pill px-3 py-1.5 fw-bold"
                              style={{ backgroundColor: "var(--navy)", color: "#DFC079", fontSize: "0.825rem" }}
                            >
                              Questão {idx + 1}
                            </span>
                            <span
                              className="badge rounded-pill px-3 py-1.5 fw-semibold"
                              style={
                                q.is_ai_generated
                                  ? { backgroundColor: "rgba(214, 180, 106, 0.2)", color: "var(--charcoal)", border: "1px solid var(--gold)", fontSize: "0.8rem" }
                                  : { backgroundColor: "rgba(28, 164, 93, 0.14)", color: "var(--emerald)", border: "1px solid rgba(28,164,93,0.3)", fontSize: "0.8rem" }
                              }
                            >
                              {q.is_ai_generated ? "Inédita • BancaDNA" : "Oficial da Banca"}
                            </span>
                            {q.discipline_name && (
                              <span
                                className="badge rounded-pill px-3 py-1.5 fw-medium"
                                style={{ ...subtleBlockStyle, fontSize: "0.8rem" }}
                              >
                                {q.discipline_name}
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                            Nível {q.difficulty_level || 3}/5
                          </span>
                        </div>

                        {/* Enunciado com ergonomia de leitura */}
                        <p
                          className="mb-4"
                          style={{
                            fontSize: "1.05rem",
                            lineHeight: 1.72,
                            color: "var(--charcoal)",
                            whiteSpace: "pre-line",
                          }}
                        >
                          {q.statement}
                        </p>

                        {/* Alternativas espaçosas e fáceis de clicar */}
                        <div className="d-flex flex-column gap-2.5 mb-4">
                          {q.options.map((opt) => {
                            const optKey = opt.key || opt.letter || "";
                            const isSelected = selectedOpt === optKey;
                            const isCorrectOpt = optKey === q.correct_option;

                            let optionStyle: React.CSSProperties = {
                              backgroundColor: "var(--surface-subtle)",
                              color: "var(--charcoal)",
                              border: "1.5px solid var(--border-subtle)",
                            };

                            if (reveal) {
                              if (isCorrectOpt) {
                                optionStyle = {
                                  backgroundColor: "rgba(28, 164, 93, 0.14)",
                                  color: "var(--charcoal)",
                                  border: "2px solid var(--emerald)",
                                  fontWeight: 700,
                                };
                              } else if (isSelected && !reveal.isCorrect) {
                                optionStyle = {
                                  backgroundColor: "rgba(220, 53, 69, 0.12)",
                                  color: "var(--charcoal)",
                                  border: "2px solid #dc3545",
                                  fontWeight: 700,
                                };
                              } else {
                                optionStyle = {
                                  backgroundColor: "var(--surface-subtle)",
                                  color: "var(--muted-text)",
                                  border: "1px solid var(--border-subtle)",
                                  opacity: 0.72,
                                };
                              }
                            } else if (isSelected) {
                              optionStyle = {
                                backgroundColor: "var(--navy)",
                                color: "#F4F1E8",
                                border: "2px solid var(--gold)",
                                fontWeight: 600,
                              };
                            }

                            return (
                              <button
                                key={optKey}
                                type="button"
                                disabled={Boolean(reveal)}
                                onClick={() => handleSelectOption(q.id, optKey)}
                                className="text-start p-3 rounded-3 d-flex align-items-start gap-3"
                                style={{ ...optionStyle, transition: "all 0.15s ease", cursor: reveal ? "default" : "pointer" }}
                              >
                                <span
                                  className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                                  style={{
                                    width: "30px",
                                    height: "30px",
                                    fontSize: "0.875rem",
                                    border: "1.5px solid currentColor",
                                  }}
                                >
                                  {optKey}
                                </span>
                                <span style={{ fontSize: "0.975rem", lineHeight: 1.55, paddingTop: "2px" }}>
                                  {opt.text}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Confirmação ou Gabarito Comentado */}
                        {!reveal ? (
                          <button
                            type="button"
                            disabled={!selectedOpt || submittingId === q.id}
                            onClick={() => handleConfirmAnswer(q)}
                            className="btn btn-navy px-4 py-2 fw-bold"
                            style={{ minHeight: "44px", fontSize: "0.95rem", color: "#DFC079" }}
                          >
                            {submittingId === q.id ? "Registrando resposta..." : "Confirmar Resposta"}
                          </button>
                        ) : (
                          <div className="rounded-4 p-4" style={subtleBlockStyle}>
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                              {reveal.isCorrect ? (
                                <span className="fw-extrabold text-emerald d-inline-flex align-items-center gap-2" style={{ fontSize: "1rem" }}>
                                  <CheckCircle2 className="w-5 h-5" />
                                  Resposta Correta! {reveal.saved ? "Salva no seu Desempenho." : ""}
                                </span>
                              ) : (
                                <span className="fw-extrabold text-danger d-inline-flex align-items-center gap-2" style={{ fontSize: "1rem" }}>
                                  <XCircle className="w-5 h-5" />
                                  Gabarito: {q.correct_option} {reveal.saved ? "• Adicionada ao Caderno de Erros" : ""}
                                </span>
                              )}

                              {!reveal.isCorrect && (
                                <Link
                                  href="/caderno-erros"
                                  className="btn btn-sm btn-outline-danger fw-semibold d-inline-flex align-items-center gap-1.5"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Revisar no Caderno de Erros
                                </Link>
                              )}
                            </div>

                            {q.justification && (
                              <div style={{ fontSize: "0.95rem", lineHeight: 1.68, color: "var(--charcoal)" }}>
                                <strong className="d-block mb-1">Gabarito Comentado</strong>
                                {q.justification}
                              </div>
                            )}

                            {q.distractor_explanations?.analise_distratores && (
                              <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--border-subtle)", fontSize: "0.9rem", color: "var(--muted-text)" }}>
                                <strong style={{ color: "var(--charcoal)" }}>Análise dos Distratores: </strong>
                                {q.distractor_explanations.analise_distratores}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}

                  {hasMoreQuestions && (
                    <div className="text-center pt-2">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={() => loadBoardQuestions(questionsOffset, true)}
                        className="btn btn-navy px-5 py-2.5 fw-bold"
                        style={{ minHeight: "46px", color: "#DFC079" }}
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
              ABA 4: MINHA ESTRATÉGIA ADAPTATIVA
             ================================================================= */}
          {activeTab === "estrategia" && (
            <div className="row g-4">
              <div className="col-12 col-lg-7">
                <div className="rounded-4 p-4 p-md-5 shadow-sm h-100" style={surfaceCardStyle}>
                  <h2 className="h5 fw-extrabold mb-4 pb-3 d-flex align-items-center gap-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <Sparkles className="w-5 h-5 text-gold" />
                    Plano Tático Individual
                  </h2>

                  {(strategy?.recommended_actions || []).length > 0 ? (
                    <div className="d-flex flex-column gap-3 mb-4">
                      {(strategy?.recommended_actions || []).map((act, idx) => (
                        <div key={idx} className="rounded-4 p-3 p-md-4 d-flex align-items-start gap-3" style={subtleBlockStyle}>
                          <span
                            className="rounded-circle fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0"
                            style={{ width: "28px", height: "28px", backgroundColor: "var(--navy)", color: "#DFC079", fontSize: "0.85rem" }}
                          >
                            {idx + 1}
                          </span>
                          <p className="mb-0" style={{ fontSize: "0.975rem", lineHeight: 1.6 }}>
                            {act}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mb-4" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                      Resolva algumas questões na aba Treinar para gerar seu plano tático personalizado nesta banca.
                    </p>
                  )}

                  <div className="d-flex flex-wrap gap-2 pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                    <Link href="/simulados" className="btn btn-navy px-3 py-2 fw-bold" style={{ color: "#DFC079" }}>
                      Simulado Adaptativo
                    </Link>
                    <Link href="/caderno-erros" className="btn btn-outline-danger px-3 py-2 fw-semibold">
                      Caderno de Erros
                    </Link>
                    <Link href="/flashcards" className="btn btn-outline-primary px-3 py-2 fw-semibold">
                      Flashcards FSRS
                    </Link>
                    <Link href="/vade-mecum" className="btn btn-outline-success px-3 py-2 fw-semibold">
                      Vade Mecum
                    </Link>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-5">
                <div className="rounded-4 p-4 p-md-5 shadow-sm h-100" style={surfaceCardStyle}>
                  <h2 className="h5 fw-extrabold mb-4 pb-3 d-flex align-items-center gap-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <AlertCircle className="w-5 h-5 text-danger" />
                    Lacunas Detectadas
                  </h2>

                  {(strategy?.student_weaknesses?.items || []).length > 0 ? (
                    <div className="d-flex flex-column gap-3">
                      {(strategy?.student_weaknesses?.items || []).map((w, idx) => (
                        <div
                          key={idx}
                          className="rounded-4 p-3 d-flex justify-content-between align-items-center gap-3"
                          style={{ ...subtleBlockStyle, borderLeft: "4px solid #dc3545" }}
                        >
                          <div>
                            <div className="fw-bold" style={{ fontSize: "0.95rem", lineHeight: 1.4 }}>
                              {splitTopicTitle(w.assunto).shortTitle}
                            </div>
                            <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                              Acerto: <strong className="text-danger">{w.taxa_acerto_pct}%</strong> ({w.questoes_respondidas} resp.)
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => jumpToTrainTopic(w.assunto)}
                            className="btn btn-sm btn-danger px-3 py-1.5 flex-shrink-0"
                          >
                            Treinar
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-4 p-4 text-center" style={subtleBlockStyle}>
                      <CheckCircle2 className="w-8 h-8 text-emerald mx-auto mb-2" />
                      <p className="mb-3" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                        Nenhuma lacuna crítica (&lt;70%) detectada ainda nesta banca.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("treinar")}
                        className="btn btn-navy px-4 py-2 fw-bold"
                        style={{ color: "#DFC079" }}
                      >
                        Treinar Questões Agora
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
