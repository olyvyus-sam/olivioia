"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Compass,
  Cpu,
  FileCheck,
  Flame,
  HelpCircle,
  Layers,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";

interface BoardSummary {
  id: string;
  name: string;
  description: string;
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
  subtopics: SubtopicItem[];
}

interface BoardProfile {
  board_id: string;
  board_name: string;
  discipline_name: string;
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
    exigencia_normativa_pct?: number;
    presenca_calculo_pct?: number;
  };
  distractor_analysis?: {
    caracteristicas_observadas?: string;
  };
  temporal_trends?: {
    split_year?: number;
    top_growing_topics?: string[];
  };
  calculated_at: string;
}

interface StudentStrategy {
  priority_matrix?: {
    muito_alta?: Array<{ assunto: string; frequencia_banca_pct: number; taxa_acerto_pct: number | null; motivo: string }>;
    alta?: Array<{ assunto: string; frequencia_banca_pct: number; taxa_acerto_pct: number | null; motivo: string }>;
    moderada?: Array<{ assunto: string; frequencia_banca_pct: number; taxa_acerto_pct: number | null; motivo: string }>;
  };
  student_weaknesses?: {
    top_weaknesses?: string[];
  };
  recommended_actions?: string[];
}

interface OfficialQuestion {
  id: string;
  statement: string;
  options: { key: string; letter?: string; text: string; distractor_mechanism?: string | null }[];
  correct_option: string;
  justification: string;
  distractor_explanations?: Record<string, any>;
  official_exam_name?: string;
  source_reference?: string;
  cognitive_skill?: string;
  is_ai_generated?: boolean;
  taxonomic_metadata?: Record<string, any>;
}

// Normaliza alternativas para garantir que sempre possuam 'key' e 'text'
function normalizeOptions(opts: any[]): { key: string; text: string; distractor_mechanism?: string | null }[] {
  if (!opts || !Array.isArray(opts)) return [];
  return opts.map((o) => ({
    key: String(o.key || o.letter || ""),
    text: String(o.text || ""),
    distractor_mechanism: o.distractor_mechanism || null,
  }));
}

function normalizeQuestion(q: any): OfficialQuestion {
  return {
    id: q.id || String(Math.random()),
    statement: q.statement || "",
    options: normalizeOptions(q.options || []),
    correct_option: q.correct_option || "A",
    justification: q.justification || "",
    distractor_explanations: q.distractor_explanations || {},
    official_exam_name: q.official_exam_name || "",
    source_reference: q.source_reference || "",
    cognitive_skill: q.cognitive_skill || "",
    is_ai_generated: Boolean(q.is_ai_generated),
    taxonomic_metadata: q.taxonomic_metadata || {},
  };
}

export default function InteligenciaBancaPage() {
  const { activeContext, openSelectorModal } = useStudyContext();

  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>("");
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>("");
  const [selectedTopic, setSelectedTopic] = useState<string>("");
  const [profile, setProfile] = useState<BoardProfile | null>(null);
  const [strategy, setStrategy] = useState<StudentStrategy | null>(null);
  const [officialQuestions, setOfficialQuestions] = useState<OfficialQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"perfil" | "prioridades" | "treinar" | "estrategia">("perfil");

  // Estado da geração de questões calibradas
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateQuantity, setGenerateQuantity] = useState<number>(3);
  const [generateDifficulty, setGenerateDifficulty] = useState<number>(3);
  const [generateSuccessMsg, setGenerateSuccessMsg] = useState<string | null>(null);
  const [generateErrorMsg, setGenerateErrorMsg] = useState<string | null>(null);
  const [showGeneratePanel, setShowGeneratePanel] = useState<boolean>(false);

  // Estado interativo de resolução de questões na aba "Treinar"
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, boolean>>({});

  // 1. Carrega lista de bancas
  useEffect(() => {
    async function loadBoards() {
      try {
        setLoading(true);
        const data = await fetchApi<BoardSummary[]>("/bancas");
        setBoards(data || []);

        if (data && data.length > 0) {
          const activeBoardName = activeContext?.exam?.board_name?.toLowerCase() || "";
          let matchedBoard = null;

          if (activeBoardName) {
            matchedBoard = data.find(
              (b) =>
                b.name.toLowerCase().includes(activeBoardName) ||
                activeBoardName.includes(b.name.toLowerCase())
            );
          }

          if (matchedBoard) {
            setSelectedBoardId(matchedBoard.id);
          } else {
            const defaultBoard = data.find((b) => b.name.includes("LEGALLE")) || data[0];
            setSelectedBoardId(defaultBoard.id);
          }
        }
      } catch (err: any) {
        setError(err.message || "Erro ao carregar dados das bancas");
      } finally {
        setLoading(false);
      }
    }
    loadBoards();
  }, [activeContext?.exam?.board_name]);

  // Lista de disciplinas estritamente vinculadas ao cargo ativo do edital
  const cargoDisciplines = useMemo(() => {
    if (activeContext?.disciplines && activeContext.disciplines.length > 0) {
      return activeContext.disciplines;
    }
    return [];
  }, [activeContext?.disciplines]);

  // Sincroniza a disciplina selecionada com a primeira disciplina do cargo ativo
  useEffect(() => {
    if (cargoDisciplines.length > 0 && !selectedDiscipline) {
      setSelectedDiscipline(cargoDisciplines[0].name);
    }
  }, [cargoDisciplines, selectedDiscipline]);

  // Tópicos disponíveis para a disciplina selecionada do cargo ativo
  const availableTopicsForDiscipline = useMemo(() => {
    if (!selectedDiscipline) return [];
    const found = cargoDisciplines.find(
      (d) => d.name.toLowerCase() === selectedDiscipline.toLowerCase()
    );
    return found?.topics || [];
  }, [cargoDisciplines, selectedDiscipline]);

  // 2. Carrega perfil e estratégia da banca selecionada
  useEffect(() => {
    if (!selectedBoardId) return;

    async function loadBoardDetails() {
      try {
        setLoading(true);
        setError(null);

        // Carrega Perfil
        const discParam = selectedDiscipline ? `?discipline_name=${encodeURIComponent(selectedDiscipline)}` : "";
        const profData = await fetchApi<BoardProfile>(`/bancas/${selectedBoardId}/perfil${discParam}`);
        setProfile(profData);

        // Carrega Estratégia do Estudante
        try {
          const stratData = await fetchApi<StudentStrategy>(`/bancas/${selectedBoardId}/estrategia`);
          setStrategy(stratData);
        } catch {
          setStrategy(null);
        }

        // Carrega Questões Oficiais da Banca
        try {
          const qParam = selectedDiscipline ? `&discipline=${encodeURIComponent(selectedDiscipline)}` : "";
          const qData = await fetchApi<any[]>(`/bancas/${selectedBoardId}/questoes-oficiais?limit=15${qParam}`);
          if (Array.isArray(qData)) {
            setOfficialQuestions(qData.map(normalizeQuestion));
          } else {
            setOfficialQuestions([]);
          }
        } catch {
          setOfficialQuestions([]);
        }
      } catch (err: any) {
        setError(err.message || "Falha ao carregar inteligência da banca.");
      } finally {
        setLoading(false);
      }
    }

    loadBoardDetails();
  }, [selectedBoardId, selectedDiscipline]);

  const currentBoard = boards.find((b) => b.id === selectedBoardId);

  // Manipulador de resolução de questão
  const handleSelectOption = (qId: string, optKey: string) => {
    if (revealedQuestions[qId]) return;
    setSelectedAnswers((prev) => ({ ...prev, [qId]: optKey }));
  };

  const handleConfirmAnswer = (qId: string) => {
    setRevealedQuestions((prev) => ({ ...prev, [qId]: true }));
  };

  // Gerador de Novas Questões no Padrão da Banca e Cargo Ativo
  const handleGenerateQuestions = async () => {
    if (!selectedBoardId) return;

    setIsGenerating(true);
    setGenerateErrorMsg(null);
    setGenerateSuccessMsg(null);

    const discToUse = selectedDiscipline || (cargoDisciplines.length > 0 ? cargoDisciplines[0].name : "");

    try {
      const generated = await fetchApi<any[]>(`/bancas/${selectedBoardId}/generate-questions`, {
        method: "POST",
        body: JSON.stringify({
          discipline_name: discToUse,
          topic_title: selectedTopic || undefined,
          difficulty_level: generateDifficulty,
          quantity: generateQuantity,
        }),
      });

      if (Array.isArray(generated) && generated.length > 0) {
        const normalizedList = generated.map(normalizeQuestion);
        setOfficialQuestions((prev) => [...normalizedList, ...prev]);
        setGenerateSuccessMsg(
          `${generated.length} novas questões calibradas geradas com sucesso para a disciplina "${discToUse}" no padrão psicométrico da ${currentBoard?.name || "banca"}!`
        );
        setActiveTab("treinar");
        setShowGeneratePanel(false);
      } else {
        setGenerateErrorMsg("Nenhuma questão foi retornada pelo motor de inteligência.");
      }
    } catch (err: any) {
      setGenerateErrorMsg(err.message || "Não foi possível gerar novas questões no momento. Tente novamente em instantes.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {/* BANNER DE VINCULAÇÃO AO CARGO E EDITAL ATIVO (OBRIGATÓRIO CONTRA ALUCINAÇÃO) */}
      <div className="bg-[#142B45] border border-[#174D3A] rounded-2xl p-5 shadow-lg relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-[#D6B46A]/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]/30">
                <ShieldCheck className="w-3.5 h-3.5" />
                Contexto Oficial Ativo
              </span>
              <span className="text-xs text-[#F4F1E8]/70">
                • Conteúdo Programático Vinculado
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#F4F1E8] flex items-center gap-2">
              <span>{activeContext?.exam?.title || "Concurso Público"}</span>
              <span className="text-[#D6B46A]">•</span>
              <span className="text-[#D6B46A]">{activeContext?.position?.title || "Cargo Ativo"}</span>
            </h2>
            <p className="text-xs text-[#F4F1E8]/80 max-w-3xl">
              Todas as estatísticas, temas prioritários e novas questões são calibrados <strong>exclusivamente</strong> para as disciplinas do seu cargo e no estilo de prova da banca examinadora.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => openSelectorModal && openSelectorModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0d1f33] text-[#F4F1E8] border border-[#174D3A] hover:border-[#D6B46A] transition-colors"
            >
              Trocar Cargo / Edital
            </button>
            <button
              onClick={() => {
                setActiveTab("treinar");
                setShowGeneratePanel(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-gradient-to-r from-[#D6B46A] to-[#E8D5A5] text-[#142B45] hover:opacity-95 shadow-md transition-all transform hover:-translate-y-0.5"
            >
              <Sparkles className="w-4 h-4 fill-current" />
              Gerar Novas Questões
            </button>
          </div>
        </div>
      </div>

      {/* CABEÇALHO DA PÁGINA & SELETOR DE BANCAS */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-[#174D3A]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]/40">
              <Cpu className="w-3.5 h-3.5" />
              BancaDNA Engine 3.0
            </span>
            <span className="text-xs text-[#F4F1E8]/60">Base Empírica de Cadernos Reais</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#F4F1E8] flex items-center gap-2">
            <Compass className="w-7 h-7 text-[#D6B46A]" />
            Inteligência da Banca & Geração Direcionada
          </h1>
          <p className="text-sm text-[#F4F1E8]/80">
            Raio-X psicométrico da organizadora, temas quentes e geração de questões inéditas com gabarito fundamentado.
          </p>
        </div>

        {/* Seleção de Banca Organizadora */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-[#142B45] border border-[#174D3A] rounded-xl px-3 py-1.5 flex items-center gap-2 shadow-sm">
            <label className="text-xs font-semibold text-[#F4F1E8]/70">Banca:</label>
            <select
              className="bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold py-1 px-2.5 rounded-lg border border-[#174D3A] focus:outline-none focus:border-[#D6B46A]"
              value={selectedBoardId}
              onChange={(e) => {
                setSelectedBoardId(e.target.value);
              }}
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id} className="bg-[#142B45] text-[#F4F1E8]">
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ESTADO DE CARREGAMENTO */}
      {loading && !profile && (
        <div className="p-12 text-center bg-[#142B45] border border-[#174D3A] rounded-2xl">
          <RefreshCw className="w-8 h-8 text-[#D6B46A] animate-spin mx-auto mb-3" />
          <p className="text-sm text-[#F4F1E8]">Carregando DNA psicométrico da banca examinadora...</p>
        </div>
      )}

      {/* CARTÃO DE IDENTIFICAÇÃO DA BANCA E AMOSTRA REAL */}
      {currentBoard && profile && (
        <div className="bg-[#142B45] border border-[#174D3A] rounded-2xl shadow-md overflow-hidden">
          <div className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl sm:text-2xl font-black text-[#F4F1E8]">{currentBoard.name}</h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                      profile.robustness_level === "alta"
                        ? "bg-[#1CA45D]/20 text-[#1CA45D] border border-[#1CA45D]/40"
                        : profile.robustness_level === "moderada"
                        ? "bg-[#D6B46A]/20 text-[#D6B46A] border border-[#D6B46A]/40"
                        : "bg-gray-500/20 text-gray-300 border border-gray-500/40"
                    }`}
                  >
                    Robustez: {profile.robustness_level}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#0d1f33] text-[#D6B46A] border border-[#D6B46A]/30">
                    Estilo: {currentBoard.predominant_style || "Aplicação & Dedução"}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#F4F1E8]/90 leading-relaxed">
                  {profile.style_summary || "Análise psicométrica consolidada com base em provas reais da banca examinadora."}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[#F4F1E8]/80 pt-1">
                  <div className="flex items-center gap-1.5">
                    <FileCheck className="w-4 h-4 text-[#D6B46A]" />
                    <span><strong>{profile.sample_exams_count || 0}</strong> {profile.sample_exams_count === 1 ? "prova catalogada" : "provas catalogadas"}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-[#D6B46A]" />
                    <span><strong>{profile.sample_questions_count || 0}</strong> questões analisadas</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#D6B46A]" />
                    <span>Período: <strong>{profile.sample_years_range || "Recente"}</strong></span>
                  </div>
                </div>
              </div>

              {/* Destaque das Diretrizes Estratégicas */}
              <div className="lg:col-span-5 bg-[#0d1f33] border border-[#174D3A] rounded-xl p-4">
                <div className="text-xs font-bold text-[#D6B46A] uppercase tracking-wider flex items-center gap-1.5 mb-2.5">
                  <Zap className="w-4 h-4" />
                  Diretrizes Rápidas para o Cargo
                </div>
                <ul className="space-y-2 text-xs text-[#F4F1E8]/90">
                  <li className="flex items-start gap-2">
                    <span className="text-[#D6B46A] font-bold">1.</span>
                    <span><strong>Perfil da Cobrança:</strong> Casos concretos e dedução lógica contextualizada.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#D6B46A] font-bold">2.</span>
                    <span><strong>Foco Programático:</strong> Priorize os tópicos classificados como Urgência Imediata.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#D6B46A] font-bold">3.</span>
                    <span><strong>Treino Psicométrico:</strong> Pratique com itens inéditos calibrados sem risco de alucinação.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* ABAS DE NAVEGAÇÃO */}
          <div className="bg-[#0d1f33] border-t border-[#174D3A] px-6 py-2.5 flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab("perfil")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === "perfil"
                  ? "bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]"
                  : "text-[#F4F1E8]/70 hover:text-[#F4F1E8] hover:bg-[#142B45]"
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Perfil & Estilos Psicométricos
            </button>

            <button
              onClick={() => setActiveTab("prioridades")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === "prioridades"
                  ? "bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]"
                  : "text-[#F4F1E8]/70 hover:text-[#F4F1E8] hover:bg-[#142B45]"
              }`}
            >
              <Award className="w-4 h-4" />
              O Que Estudar Primeiro
            </button>

            <button
              onClick={() => setActiveTab("treinar")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === "treinar"
                  ? "bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]"
                  : "text-[#F4F1E8]/70 hover:text-[#F4F1E8] hover:bg-[#142B45]"
              }`}
            >
              <Target className="w-4 h-4" />
              Treinar no Estilo da Banca ({officialQuestions.length})
            </button>

            <button
              onClick={() => setActiveTab("estrategia")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                activeTab === "estrategia"
                  ? "bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]"
                  : "text-[#F4F1E8]/70 hover:text-[#F4F1E8] hover:bg-[#142B45]"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Estratégia Adaptativa
            </button>
          </div>
        </div>
      )}

      {/* FEEDBACK DE GERAÇÃO */}
      {generateSuccessMsg && (
        <div className="bg-[#174D3A]/90 border border-[#D6B46A] text-[#F4F1E8] p-4 rounded-xl flex items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <CheckCircle2 className="w-5 h-5 text-[#D6B46A] shrink-0" />
            <span>{generateSuccessMsg}</span>
          </div>
          <button
            onClick={() => setGenerateSuccessMsg(null)}
            className="text-xs text-[#D6B46A] hover:underline font-bold shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {generateErrorMsg && (
        <div className="bg-red-950/80 border border-red-500 text-red-100 p-4 rounded-xl flex items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <span>{generateErrorMsg}</span>
          </div>
          <button
            onClick={() => setGenerateErrorMsg(null)}
            className="text-xs text-red-300 hover:underline font-bold shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* PAINEL DINÂMICO DE GERAÇÃO DE NOVAS QUESTÕES (SEM ALUCINAÇÃO) */}
      {showGeneratePanel && (
        <div className="bg-gradient-to-br from-[#142B45] to-[#0d1f33] border-2 border-[#D6B46A] rounded-2xl p-6 shadow-2xl space-y-5 animate-fade-up">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#174D3A]">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#D6B46A]" />
                <h3 className="text-lg font-black text-[#F4F1E8]">
                  Gerar Novas Questões Calibradas no DNA da {currentBoard?.name || "Banca"}
                </h3>
              </div>
              <p className="text-xs text-[#F4F1E8]/80 mt-1">
                Geração estrita às disciplinas do cargo <strong>{activeContext?.position?.title || "do seu edital"}</strong>, com taxonomia e distratores reais da organizadora.
              </p>
            </div>
            <button
              onClick={() => setShowGeneratePanel(false)}
              className="text-xs text-[#F4F1E8]/60 hover:text-[#F4F1E8] font-bold"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Disciplina do Cargo */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#D6B46A] uppercase tracking-wider block">
                Disciplina do Cargo Ativo:
              </label>
              {cargoDisciplines.length > 0 ? (
                <select
                  value={selectedDiscipline}
                  onChange={(e) => {
                    setSelectedDiscipline(e.target.value);
                    setSelectedTopic("");
                  }}
                  className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-2.5 rounded-xl border border-[#174D3A] focus:outline-none focus:border-[#D6B46A]"
                >
                  {cargoDisciplines.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} {d.weight ? `(Peso ${d.weight})` : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={selectedDiscipline}
                  onChange={(e) => setSelectedDiscipline(e.target.value)}
                  className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-2.5 rounded-xl border border-[#174D3A] focus:outline-none focus:border-[#D6B46A]"
                >
                  {(currentBoard?.available_disciplines || []).map((disc) => (
                    <option key={disc} value={disc}>
                      {disc}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Tópico Oficial do Edital */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#D6B46A] uppercase tracking-wider block">
                Tópico Programático:
              </label>
              {availableTopicsForDiscipline.length > 0 ? (
                <select
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                  className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-medium p-2.5 rounded-xl border border-[#174D3A] focus:outline-none focus:border-[#D6B46A]"
                >
                  <option value="">Todo o Conteúdo da Disciplina</option>
                  {availableTopicsForDiscipline.map((top, idx) => (
                    <option key={idx} value={top}>
                      {top}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="Ex: Conteúdo específico do edital..."
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                  className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs p-2.5 rounded-xl border border-[#174D3A] focus:outline-none focus:border-[#D6B46A]"
                />
              )}
            </div>

            {/* Quantidade e Nível */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#D6B46A] uppercase tracking-wider block">
                  Qtd de Itens:
                </label>
                <select
                  value={generateQuantity}
                  onChange={(e) => setGenerateQuantity(Number(e.target.value))}
                  className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-2.5 rounded-xl border border-[#174D3A] focus:outline-none focus:border-[#D6B46A]"
                >
                  <option value={1}>1 Questão</option>
                  <option value={3}>3 Questões</option>
                  <option value={5}>5 Questões</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#D6B46A] uppercase tracking-wider block">
                  Dificuldade:
                </label>
                <select
                  value={generateDifficulty}
                  onChange={(e) => setGenerateDifficulty(Number(e.target.value))}
                  className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-2.5 rounded-xl border border-[#174D3A] focus:outline-none focus:border-[#D6B46A]"
                >
                  <option value={2}>Nível 2 (Fácil)</option>
                  <option value={3}>Nível 3 (Médio)</option>
                  <option value={4}>Nível 4 (Difícil)</option>
                  <option value={5}>Nível 5 (Banca Pesada)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <div className="text-xs text-[#F4F1E8]/70 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1CA45D]" />
              <span>Garantia de Não Alucinação: validação cruzada com o edital e matriz de distratores psicométricos.</span>
            </div>

            <button
              disabled={isGenerating}
              onClick={handleGenerateQuestions}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-black rounded-xl bg-gradient-to-r from-[#D6B46A] to-[#E8D5A5] text-[#142B45] hover:opacity-95 shadow-lg transition-all disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Calibrando com BancaDNA...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 fill-current" />
                  <span>Gerar Itens no Padrão da Banca</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ABA 1: PERFIL & ESTILO PSICOMÉTRICO */}
      {activeTab === "perfil" && profile && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Distribuição Cognitiva e Estilos */}
          <div className="bg-[#142B45] border border-[#174D3A] rounded-2xl shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#174D3A]">
              <h3 className="text-sm font-bold text-[#F4F1E8] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#D6B46A]" />
                Como a {currentBoard?.name || "Banca"} Costuma Cobrar
              </h3>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]/30">
                Padrão Psicométrico Real
              </span>
            </div>

            {profile.cognitive_distribution && (
              <div className="space-y-3.5">
                <div>
                  <div className="flex justify-between text-xs text-[#F4F1E8] mb-1 font-semibold">
                    <span>Casos Práticos / Aplicação Contextualizada</span>
                    <span className="text-[#D6B46A] font-bold">
                      {profile.cognitive_distribution?.raciocinios?.["Aplicação Prática"] || 50}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#0d1f33] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D6B46A] rounded-full"
                      style={{ width: `${profile.cognitive_distribution?.raciocinios?.["Aplicação Prática"] || 50}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#F4F1E8] mb-1 font-semibold">
                    <span>Questões Conceituais / Teóricas</span>
                    <span className="text-[#D6B46A] font-bold">
                      {profile.cognitive_distribution?.estilos?.["Conceitual"] || 40}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#0d1f33] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1CA45D] rounded-full"
                      style={{ width: `${profile.cognitive_distribution?.estilos?.["Conceitual"] || 40}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#F4F1E8] mb-1 font-semibold">
                    <span>Dedução Lógica & Interpretação</span>
                    <span className="text-[#D6B46A] font-bold">
                      {profile.cognitive_distribution?.raciocinios?.["Dedução Lógica"] || 35}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#0d1f33] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-cyan-500 rounded-full"
                      style={{ width: `${profile.cognitive_distribution?.raciocinios?.["Dedução Lógica"] || 35}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#F4F1E8] mb-1 font-semibold">
                    <span>Exigência de Legislação e Doutrina</span>
                    <span className="text-[#D6B46A] font-bold">
                      {profile.cognitive_distribution?.exigencia_normativa_pct || 45}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#0d1f33] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${profile.cognitive_distribution?.exigencia_normativa_pct || 45}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="bg-[#0d1f33] border border-[#174D3A] rounded-xl p-3 text-xs text-[#F4F1E8]/90 space-y-1">
              <div className="font-bold text-[#D6B46A] flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                Padrão de Distratores Observado
              </div>
              <p>
                {profile.distractor_analysis?.caracteristicas_observadas ||
                  "Distratores exploram situações verossímeis com inversão de conceitos pontuais e termos absolutos."}
              </p>
            </div>
          </div>

          {/* Frequência dos Assuntos Mais Cobrados */}
          <div className="bg-[#142B45] border border-[#174D3A] rounded-2xl shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#174D3A]">
              <h3 className="text-sm font-bold text-[#F4F1E8] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#D6B46A]" />
                Assuntos Mais Recorrentes na Banca
              </h3>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]/30">
                Frequência Real
              </span>
            </div>

            <div className="space-y-3">
              {Object.entries(profile.topic_frequencies || {}).map(([tName, tData]) => (
                <div key={tName} className="p-3 bg-[#0d1f33] border border-[#174D3A] rounded-xl space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs text-[#F4F1E8]">{tName}</span>
                    <div className="flex items-center gap-2">
                      {tData.trend === "alta" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-950 text-red-400 border border-red-800 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" /> Em Alta
                        </span>
                      )}
                      {tData.trend === "estável" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-950 text-blue-400 border border-blue-800">
                          Estável
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md text-xs font-extrabold bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]/40">
                        {tData.percentage}%
                      </span>
                    </div>
                  </div>

                  {/* Subassuntos */}
                  {tData.subtopics && tData.subtopics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {tData.subtopics.map((st, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md text-[10px] bg-[#142B45] border border-[#174D3A] text-[#F4F1E8]/80"
                        >
                          {st.subassunto} ({st.pct}%)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: O QUE ESTUDAR PRIMEIRO (MATRIZ DE PRIORIDADES) */}
      {activeTab === "prioridades" && (
        <div className="space-y-6">
          <div className="bg-[#142B45] border border-[#D6B46A] text-[#F4F1E8] p-4 rounded-2xl flex items-center gap-3">
            <Sparkles className="w-6 h-6 text-[#D6B46A] shrink-0" />
            <div>
              <strong className="text-sm font-bold text-[#D6B46A] block">Matriz de Prioridade Dinâmica</strong>
              <p className="text-xs text-[#F4F1E8]/80 mb-0">
                Calculada cruzando o peso do edital do cargo <strong>{activeContext?.position?.title || "ativo"}</strong>, a recorrência histórica da {currentBoard?.name || "banca"} e seu percentual pessoal de acertos.
              </p>
            </div>
          </div>

          {strategy ? (
            <div className="space-y-6">
              {/* Urgência Imediata */}
              <div className="bg-[#142B45] border border-red-500/50 rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-red-950/40 border-b border-red-500/40 p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="w-5 h-5 text-red-400" />
                    <h3 className="text-sm font-bold text-red-200">Prioridade Muito Alta (Urgência Imediata)</h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-900/60 text-red-200 border border-red-500/30">
                    {(strategy.priority_matrix?.muito_alta || []).length} assuntos
                  </span>
                </div>
                <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(strategy.priority_matrix?.muito_alta || []).map((item, idx) => (
                    <div key={idx} className="p-3.5 bg-[#0d1f33] border border-[#174D3A] rounded-xl flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start gap-2 mb-1.5">
                          <h4 className="font-bold text-xs text-[#F4F1E8]">{item.assunto}</h4>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]/30 shrink-0">
                            {item.frequencia_banca_pct}% na banca
                          </span>
                        </div>
                        <p className="text-xs text-[#F4F1E8]/70 mb-3">{item.motivo}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#174D3A]">
                        <span className="text-[11px] text-[#F4F1E8]/60">
                          Acerto pessoal: {item.taxa_acerto_pct !== null ? `${item.taxa_acerto_pct}%` : "Sem respostas"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTopic(item.assunto);
                            setActiveTab("treinar");
                            setShowGeneratePanel(true);
                          }}
                          className="text-[11px] font-bold text-[#D6B46A] hover:underline flex items-center gap-1"
                        >
                          Treinar agora <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prioridade Alta & Moderada */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#142B45] border border-amber-500/40 rounded-2xl overflow-hidden p-4 space-y-3">
                  <div className="flex justify-between items-center pb-2 border-b border-[#174D3A]">
                    <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">Prioridade Alta</h4>
                    <span className="text-xs text-[#F4F1E8]/70">{(strategy.priority_matrix?.alta || []).length} assuntos</span>
                  </div>
                  <div className="space-y-2">
                    {(strategy.priority_matrix?.alta || []).map((item, idx) => (
                      <div key={idx} className="p-2.5 bg-[#0d1f33] border border-[#174D3A] rounded-lg">
                        <div className="flex justify-between items-center">
                          <strong className="text-xs text-[#F4F1E8]">{item.assunto}</strong>
                          <span className="text-xs font-bold text-[#D6B46A]">{item.frequencia_banca_pct}%</span>
                        </div>
                        <p className="text-[11px] text-[#F4F1E8]/70 mt-1">{item.motivo}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#142B45] border border-cyan-500/40 rounded-2xl overflow-hidden p-4 space-y-3">
                  <div className="flex justify-between items-center pb-2 border-b border-[#174D3A]">
                    <h4 className="text-xs font-bold text-cyan-300 uppercase tracking-wider">Prioridade Moderada</h4>
                    <span className="text-xs text-[#F4F1E8]/70">{(strategy.priority_matrix?.moderada || []).length} assuntos</span>
                  </div>
                  <div className="space-y-2">
                    {(strategy.priority_matrix?.moderada || []).map((item, idx) => (
                      <div key={idx} className="p-2.5 bg-[#0d1f33] border border-[#174D3A] rounded-lg">
                        <div className="flex justify-between items-center">
                          <strong className="text-xs text-[#F4F1E8]">{item.assunto}</strong>
                          <span className="text-xs font-bold text-[#D6B46A]">{item.frequencia_banca_pct}%</span>
                        </div>
                        <p className="text-[11px] text-[#F4F1E8]/70 mt-1">{item.motivo}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center bg-[#142B45] border border-[#174D3A] rounded-2xl">
              <p className="text-sm text-[#F4F1E8]/80">Estratégia personalizada sendo gerada com base nos pesos do edital.</p>
            </div>
          )}
        </div>
      )}

      {/* ABA 3: TREINAR NO ESTILO DA BANCA & RESOLUÇÃO DE QUESTÕES */}
      {activeTab === "treinar" && (
        <div className="space-y-6">
          {/* Seletor de Modalidades de Treino */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#142B45] border border-[#174D3A] rounded-2xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5 text-xs font-bold text-[#D6B46A]">
                  <FileCheck className="w-4 h-4" />
                  Questões Oficiais da Banca
                </div>
                <p className="text-xs text-[#F4F1E8]/80 mb-3">
                  Itens reais aplicados nos cadernos oficiais da {currentBoard?.name || "banca"}.
                </p>
              </div>
              <span className="inline-flex self-start px-2 py-0.5 rounded text-[10px] font-bold bg-[#1CA45D]/20 text-[#1CA45D] border border-[#1CA45D]/40">
                Acervo Real
              </span>
            </div>

            <div className="p-4 bg-[#142B45] border-2 border-[#D6B46A] rounded-2xl flex flex-col justify-between shadow-lg">
              <div>
                <div className="flex items-center gap-2 mb-1.5 text-xs font-bold text-[#D6B46A]">
                  <Sparkles className="w-4 h-4" />
                  Questões Inéditas Calibradas
                </div>
                <p className="text-xs text-[#F4F1E8]/80 mb-3">
                  Itens gerados exclusivamente para o cargo de <strong>{activeContext?.position?.title || "do seu edital"}</strong> com padrão psicométrico da organizadora.
                </p>
              </div>
              <button
                onClick={() => setShowGeneratePanel(true)}
                className="self-start px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[#D6B46A] to-[#E8D5A5] text-[#142B45] hover:opacity-95 shadow transition-all"
              >
                + Gerar Novas Questões
              </button>
            </div>

            <div className="p-4 bg-[#142B45] border border-[#174D3A] rounded-2xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1.5 text-xs font-bold text-[#F4F1E8]">
                  <Target className="w-4 h-4 text-[#D6B46A]" />
                  Simulado Direcionado
                </div>
                <p className="text-xs text-[#F4F1E8]/80 mb-3">
                  Simulado completo com cronômetro calibrado e pesos do edital.
                </p>
              </div>
              <Link
                href="/simulados"
                className="self-start px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0d1f33] text-[#D6B46A] border border-[#D6B46A] hover:bg-[#174D3A] transition-colors"
              >
                Iniciar Simulado
              </Link>
            </div>
          </div>

          {/* LISTA DE QUESTÕES DISPONÍVEIS PARA RESOLUÇÃO */}
          <div className="bg-[#142B45] border border-[#174D3A] rounded-2xl shadow-md overflow-hidden">
            <div className="bg-[#0d1f33] border-b border-[#174D3A] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-[#D6B46A]" />
                <h3 className="text-sm font-bold text-[#F4F1E8]">
                  Caderno de Questões ({officialQuestions.length} disponíveis)
                </h3>
              </div>
              <button
                onClick={() => setShowGeneratePanel(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A] hover:bg-[#142B45] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Gerar Mais Itens
              </button>
            </div>

            <div className="p-5 space-y-6">
              {officialQuestions.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <Target className="w-10 h-10 text-[#D6B46A]/60 mx-auto" />
                  <p className="text-sm text-[#F4F1E8]/80">
                    Nenhuma questão carregada ainda para este filtro.
                  </p>
                  <button
                    onClick={() => setShowGeneratePanel(true)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#D6B46A] text-[#142B45]"
                  >
                    Gerar Primeiras Questões com BancaDNA
                  </button>
                </div>
              ) : (
                officialQuestions.map((q, idx) => {
                  const isRevealed = Boolean(revealedQuestions[q.id]);
                  const selectedOpt = selectedAnswers[q.id];
                  const isCorrect = selectedOpt === q.correct_option;

                  return (
                    <div key={q.id || idx} className="p-5 bg-[#0d1f33] border border-[#174D3A] rounded-2xl space-y-4">
                      {/* Metadados da Questão */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#174D3A]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A]/40">
                            Item #{idx + 1}
                          </span>

                          {q.is_ai_generated ? (
                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-[#D6B46A]/20 text-[#D6B46A] border border-[#D6B46A]/40 flex items-center gap-1">
                              <Sparkles className="w-3 h-3" /> Inédita Calibrada • BancaDNA
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
                              Oficial da Banca
                            </span>
                          )}

                          <span className="px-2 py-0.5 rounded text-xs bg-[#142B45] border border-[#174D3A] text-[#F4F1E8]/80">
                            {q.taxonomic_metadata?.disciplina || "Geral"}
                          </span>

                          {q.taxonomic_metadata?.assunto && (
                            <span className="px-2 py-0.5 rounded text-xs bg-[#142B45] border border-[#174D3A] text-[#F4F1E8]/70">
                              {q.taxonomic_metadata.assunto}
                            </span>
                          )}
                        </div>

                        <span className="text-[11px] text-[#F4F1E8]/60">
                          {q.source_reference || q.official_exam_name}
                        </span>
                      </div>

                      {/* Enunciado */}
                      <p className="text-sm text-[#F4F1E8] font-medium leading-relaxed">
                        {q.statement}
                      </p>

                      {/* Alternativas */}
                      <div className="space-y-2">
                        {(q.options || []).map((opt) => {
                          const optKey = opt.key || opt.letter || "";
                          const isSelected = selectedOpt === optKey;
                          const isCorrectOption = optKey === q.correct_option;

                          let optStyle = "bg-[#142B45] text-[#F4F1E8] border-[#174D3A] hover:border-[#D6B46A]/70";
                          if (isRevealed) {
                            if (isCorrectOption) {
                              optStyle = "bg-[#1CA45D] text-white border-[#1CA45D] font-bold";
                            } else if (isSelected && !isCorrect) {
                              optStyle = "bg-red-700 text-white border-red-700 font-bold";
                            } else {
                              optStyle = "bg-[#142B45]/60 text-[#F4F1E8]/50 border-[#174D3A]";
                            }
                          } else if (isSelected) {
                            optStyle = "bg-[#174D3A] text-[#D6B46A] border-[#D6B46A] font-bold";
                          }

                          return (
                            <div
                              key={optKey}
                              onClick={() => handleSelectOption(q.id, optKey)}
                              className={`p-3 rounded-xl border flex items-center gap-3 transition-all cursor-pointer ${optStyle}`}
                            >
                              <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-black shrink-0">
                                {optKey}
                              </span>
                              <span className="text-xs sm:text-sm flex-1 leading-snug">{opt.text}</span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Botão de Confirmação & Feedback com Distratores */}
                      {!isRevealed ? (
                        <button
                          type="button"
                          disabled={!selectedOpt}
                          onClick={() => handleConfirmAnswer(q.id)}
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A] hover:bg-[#142B45] disabled:opacity-40 transition-colors"
                        >
                          Confirmar Resposta
                        </button>
                      ) : (
                        <div className="p-4 bg-[#142B45] border border-[#174D3A] rounded-xl space-y-3 mt-3">
                          <div className="flex items-center gap-2">
                            {isCorrect ? (
                              <span className="text-sm font-bold text-[#1CA45D] flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4" /> Parabéns! Resposta Correta.
                              </span>
                            ) : (
                              <span className="text-sm font-bold text-red-400 flex items-center gap-1.5">
                                <XCircle className="w-4 h-4" /> Resposta Incorreta (Gabarito: {q.correct_option})
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-[#F4F1E8]/90 leading-relaxed space-y-1">
                            <strong className="text-[#D6B46A] block">Fundamentação e Justificativa Oficial:</strong>
                            <p>{q.justification}</p>
                          </div>

                          {q.distractor_explanations?.analise_distratores && (
                            <div className="text-xs text-[#D6B46A] border-t border-[#174D3A] pt-2 space-y-1">
                              <strong>Análise dos Distratores Psicométricos da Banca:</strong>
                              <p className="text-[#F4F1E8]/80 text-[11px]">
                                {q.distractor_explanations.analise_distratores}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ABA 4: MINHA ESTRATÉGIA ADAPTATIVA */}
      {activeTab === "estrategia" && strategy && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#142B45] border border-[#174D3A] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#F4F1E8] flex items-center gap-2 pb-3 border-b border-[#174D3A]">
              <Sparkles className="w-4 h-4 text-[#D6B46A]" />
              Plano Tático Individual Recomendado
            </h3>
            <div className="space-y-3">
              {(strategy.recommended_actions || []).map((act, idx) => (
                <div key={idx} className="p-3 bg-[#0d1f33] border border-[#174D3A] rounded-xl flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#174D3A] text-[#D6B46A] border border-[#D6B46A] flex items-center justify-center text-xs font-bold shrink-0">
                    {idx + 1}
                  </span>
                  <p className="text-xs text-[#F4F1E8]/90 leading-relaxed mb-0">{act}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#142B45] border border-[#174D3A] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#F4F1E8] flex items-center gap-2 pb-3 border-b border-[#174D3A]">
              <AlertCircle className="w-4 h-4 text-amber-400" />
              Lacunas de Aprendizagem Detectadas
            </h3>
            {strategy.student_weaknesses?.top_weaknesses && strategy.student_weaknesses.top_weaknesses.length > 0 ? (
              <div className="space-y-2">
                {strategy.student_weaknesses.top_weaknesses.map((w, idx) => (
                  <div key={idx} className="p-2.5 bg-red-950/40 border border-red-500/40 text-red-200 rounded-lg text-xs font-semibold">
                    {w}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#F4F1E8]/70">
                Nenhuma lacuna crítica detectada até o momento. Resolva mais questões para calibrar o diagnóstico adaptativo.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
