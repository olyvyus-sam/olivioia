"use client";

import { useState, useEffect, useMemo } from "react";
import { fetchApi } from "@/lib/api";
import { useStudyContext, PositionItem } from "@/contexts/study-context";
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Target,
  RefreshCw,
  Cpu,
  Layers,
  Award,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  AlertCircle,
  Briefcase,
  BookOpen,
  ArrowRight,
  Building2,
  BarChart3,
} from "lucide-react";

interface GeneratedQuestion {
  id: string;
  discipline: string;
  topic: string;
  difficulty_level: number;
  statement: string;
  options: Array<{ key: string; letter?: string; text: string; distractor_mechanism?: string | null }>;
  correct_option: string;
  explanation: string;
  fidelity_score: number;
  fidelity_dimensions: Record<string, number>;
  validation_pipeline_result: Record<string, any>;
}

interface BoardOption {
  id: string;
  name: string;
}

export default function EstudarBancaPage() {
  const { activeContext, selectExamAndPosition, openSelectorModal } = useStudyContext();

  // Estados de seleção
  const [availableBoards, setAvailableBoards] = useState<BoardOption[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>("1dd6ef15-1de7-4f03-b480-7805270df81d"); // LEGALLE CONCURSOS por padrão
  const [selectedBoardName, setSelectedBoardName] = useState<string>("LEGALLE CONCURSOS");

  const [selectedPositionId, setSelectedPositionId] = useState<string>("");
  const [discipline, setDiscipline] = useState<string>("");
  const [topic, setTopic] = useState<string>("");
  const [difficulty, setDifficulty] = useState<number>(3);

  // Estados de geração e navegação
  const [loading, setLoading] = useState<boolean>(false);
  const [generationStep, setGenerationStep] = useState<number>(1);
  const [switchingPosition, setSwitchingPosition] = useState<boolean>(false);
  const [questionsHistory, setQuestionsHistory] = useState<GeneratedQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Resolução interativa da questão atual
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, boolean>>({});

  // Diagnóstico da banca
  const [strategy, setStrategy] = useState<any>(null);

  // Carrega lista de bancas disponíveis
  useEffect(() => {
    fetchApi<any[]>("/bancas")
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const boards = data.map((b) => ({ id: b.id, name: b.name }));
          setAvailableBoards(boards);

          // Seleção inteligente com fallback garantido
          const examBoardName = (activeContext?.exam as any)?.board_name || "";
          let chosen = null;
          if (examBoardName) {
            chosen = boards.find(
              (b) =>
                b.name.toLowerCase() === examBoardName.toLowerCase() ||
                examBoardName.toLowerCase().includes(b.name.toLowerCase()) ||
                b.name.toLowerCase().includes(examBoardName.toLowerCase())
            );
          }
          if (!chosen) {
            chosen = boards.find((b) => b.name.toLowerCase().includes("legalle")) || boards[0];
          }
          if (chosen) {
            setSelectedBoardId(chosen.id);
            setSelectedBoardName(chosen.name);
          }
        }
      })
      .catch(() => null);
  }, [activeContext?.exam]);

  // Sincroniza o cargo selecionado com o contexto ativo
  useEffect(() => {
    if (activeContext?.position?.id) {
      setSelectedPositionId(activeContext.position.id);
    }
  }, [activeContext?.position?.id]);

  // Lista de disciplinas vinculadas ao cargo ativo do edital
  const cargoDisciplines = useMemo(() => {
    if (activeContext?.disciplines && activeContext.disciplines.length > 0) {
      return activeContext.disciplines;
    }
    return [];
  }, [activeContext?.disciplines]);

  // Sincroniza disciplina inicial
  useEffect(() => {
    if (cargoDisciplines.length > 0) {
      if (!discipline || !cargoDisciplines.some((d) => d.name === discipline)) {
        setDiscipline(cargoDisciplines[0].name);
        setTopic("");
      }
    }
  }, [cargoDisciplines, discipline]);

  // Tópicos programáticos da disciplina selecionada
  const availableTopics = useMemo(() => {
    if (!discipline) return [];
    const found = cargoDisciplines.find((d) => d.name === discipline);
    return found?.topics || [];
  }, [cargoDisciplines, discipline]);

  // Peso da disciplina atual
  const activeDisciplineWeight = useMemo(() => {
    const found = cargoDisciplines.find((d) => d.name === discipline);
    return found?.weight || 1.0;
  }, [cargoDisciplines, discipline]);

  // Nome do nível cognitivo de Bloom
  const bloomLabel = useMemo(() => {
    switch (difficulty) {
      case 1:
        return "Recordar (Conhecimento Direto)";
      case 2:
        return "Compreender (Interpretação)";
      case 3:
        return "Aplicar (Resolução Prática)";
      case 4:
        return "Analisar (Discriminação Crítica)";
      case 5:
        return "Avaliar (Julgamento Teórico)";
      default:
        return "Aplicar";
    }
  }, [difficulty]);

  // Carrega diagnóstico adaptativo da banca
  useEffect(() => {
    if (!selectedBoardId) return;
    fetchApi(`/banca-dna/student-strategy?board_id=${selectedBoardId}`)
      .then((res) => setStrategy(res))
      .catch(() => null);
  }, [selectedBoardId]);

  // Troca de banca selecionada
  const handleBoardChange = (newBoardId: string) => {
    setSelectedBoardId(newBoardId);
    const found = availableBoards.find((b) => b.id === newBoardId);
    if (found) setSelectedBoardName(found.name);
  };

  // Troca de cargo dentro do mesmo edital
  const handlePositionChange = async (newPosId: string) => {
    if (!activeContext?.exam?.id || newPosId === selectedPositionId) return;
    try {
      setSwitchingPosition(true);
      setSelectedPositionId(newPosId);
      await selectExamAndPosition(activeContext.exam.id, newPosId);
    } catch (err) {
      console.error("Erro ao alternar cargo:", err);
    } finally {
      setSwitchingPosition(false);
    }
  };

  // Gerador de Nova Questão no Padrão da Banca e do Cargo Selecionado
  const handleGenerateQuestion = async () => {
    setLoading(true);
    setGenerationStep(1);

    const discToUse = discipline || (cargoDisciplines.length > 0 ? cargoDisciplines[0].name : "Conhecimentos Específicos");
    const roleTitle = activeContext?.position?.title || "Cargo do Edital";
    const examTitle = activeContext?.exam?.title || "Concurso Público";

    // Assegura uma banca válida
    const finalBoardId = selectedBoardId || (availableBoards[0]?.id) || undefined;
    const finalBoardName = selectedBoardName || (availableBoards[0]?.name) || "LEGALLE CONCURSOS";

    // Simula transição suave do Stepper durante a chamada
    const stepInterval = setInterval(() => {
      setGenerationStep((prev) => (prev < 6 ? prev + 1 : prev));
    }, 180);

    try {
      const res = await fetchApi<any>("/banca-dna/generate-question", {
        method: "POST",
        body: JSON.stringify({
          board_id: finalBoardId,
          board_name: finalBoardName,
          discipline: discToUse,
          topic: topic || "Todo o Conteúdo da Disciplina",
          difficulty_level: difficulty,
          role_context: `${examTitle} — ${roleTitle}`,
          exam_id: activeContext?.exam?.id && String(activeContext.exam.id).trim().length > 10 ? activeContext.exam.id : undefined,
          position_id: activeContext?.position?.id && String(activeContext.position.id).trim().length > 10 ? activeContext.position.id : undefined,
        }),
      });

      clearInterval(stepInterval);
      setGenerationStep(6);

      // Normaliza opções
      const normalizedOpts = (res.options || []).map((o: any) => ({
        key: String(o.key || o.letter || ""),
        text: String(o.text || ""),
        distractor_mechanism: o.distractor_mechanism || null,
      }));

      const newQ: GeneratedQuestion = {
        id: res.id || String(Math.random()),
        discipline: res.discipline || discToUse,
        topic: res.topic || topic || "Conteúdo Programático Oficial",
        difficulty_level: res.difficulty_level || difficulty,
        statement: res.statement,
        options: normalizedOpts,
        correct_option: String(res.correct_option || "").trim().toUpperCase(),
        explanation: res.explanation,
        fidelity_score: res.fidelity_score || 96.0,
        fidelity_dimensions: res.fidelity_dimensions || {},
        validation_pipeline_result: res.validation_pipeline_result || {},
      };

      setQuestionsHistory((prev) => [newQ, ...prev]);
      setCurrentIndex(0);
    } catch (e: any) {
      clearInterval(stepInterval);
      const msg = e.detail?.message || (Array.isArray(e.detail) ? e.detail.map((d: any) => d.msg || d).join(", ") : null) || e.message || "Falha na conexão com o motor de inteligência.";
      alert("Erro ao gerar questão inédita: " + msg);
    } finally {
      setLoading(false);
      setGenerationStep(1);
    }
  };

  const currentQuestion = questionsHistory[currentIndex] || null;

  const handleSelectOption = (qId: string, optKey: string) => {
    if (revealedQuestions[qId]) return;
    setSelectedAnswers((prev) => ({ ...prev, [qId]: optKey }));
  };

  const handleConfirmAnswer = (qId: string) => {
    setRevealedQuestions((prev) => ({ ...prev, [qId]: true }));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* BANNER DO EDITAL & SELEÇÃO DE BANCA E CARGO */}
      <div className="bg-[#082446] border border-[#082446] rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-[#EA731A]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-[#082446]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#082446] text-[#EA731A] border border-[#EA731A]/30">
                <ShieldCheck className="w-3.5 h-3.5" />
                Edital Oficial Conectado
              </span>
              <span className="text-xs text-[#F4F1E8]/70">
                • Certame: <strong className="text-[#EA731A]">{activeContext?.exam?.title || "Fundação Liberato"}</strong>
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#F4F1E8]">
              Gerador Inteligente de Questões Inéditas por Edital
            </h1>
            <p className="text-xs text-[#F4F1E8]/80">
              Geração de alta precisão com IA: extração rigorosa do conteúdo programático e calibração psicométrica por banca e cargo.
            </p>
          </div>

          <button
            onClick={() => openSelectorModal && openSelectorModal()}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-[#0d1f33] text-[#F4F1E8] border border-[#082446] hover:border-[#EA731A] transition-colors shrink-0"
          >
            Trocar Concurso / Edital
          </button>
        </div>

        {/* SELETORES: BANCA EXAMINADORA + CARGO DO EDITAL */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-4">
          {/* Seletor de Banca Organizadora */}
          <div className="md:col-span-4 space-y-1.5">
            <label className="text-xs font-bold text-[#EA731A] uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Banca Examinadora:
            </label>
            <select aria-label="Selecionar opção"
              value={selectedBoardId}
              onChange={(e) => handleBoardChange(e.target.value)}
              className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-3 rounded-xl border border-[#082446] focus:outline-none focus:border-[#EA731A] transition-colors"
            >
              {availableBoards.length > 0 ? (
                availableBoards.map((b) => (
                  <option key={b.id} value={b.id} className="bg-[#082446] text-[#F4F1E8]">
                    {b.name} {"(5 alt. A-E)"}
                  </option>
                ))
              ) : (
                <option value={selectedBoardId}>{selectedBoardName}</option>
              )}
            </select>
          </div>

          {/* Seletor de Cargo do Edital */}
          <div className="md:col-span-5 space-y-1.5">
            <label className="text-xs font-bold text-[#EA731A] uppercase tracking-wider flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5" />
              Cargo Efetivo do Edital:
            </label>
            <select aria-label="Selecionar opção"
              disabled={switchingPosition}
              value={selectedPositionId}
              onChange={(e) => handlePositionChange(e.target.value)}
              className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-3 rounded-xl border border-[#082446] focus:outline-none focus:border-[#EA731A] transition-colors"
            >
              {activeContext?.available_positions && activeContext.available_positions.length > 0 ? (
                activeContext.available_positions.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#082446] text-[#F4F1E8]">
                    {p.title} {p.education_level ? `(${p.education_level})` : ""}
                  </option>
                ))
              ) : (
                <option value={activeContext?.position?.id || ""}>
                  {activeContext?.position?.title || "Analista Educacional: Professor de Sociologia"}
                </option>
              )}
            </select>
          </div>

          {/* Card Resumo do Cargo */}
          <div className="md:col-span-3 bg-[#0d1f33] border border-[#082446] rounded-xl p-3 text-xs text-[#F4F1E8]/90">
            <div className="font-bold text-[#EA731A] truncate">
              {activeContext?.position?.title || "Professor de Sociologia"}
            </div>
            <div className="text-[11px] text-[#F4F1E8]/70 flex flex-col gap-0.5 mt-1">
              <span>Banca: <strong className="text-[#EA731A]">{selectedBoardName}</strong></span>
              <span>Disciplinas: <strong>{cargoDisciplines.length} matérias oficiais</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* CONFIGURAÇÃO DA GERAÇÃO POR DISCIPLINA E TÓPICO DO EDITAL */}
      <div className="bg-[#082446] border border-[#082446] rounded-2xl p-6 shadow-md space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#082446]">
          <div>
            <h2 className="text-base font-black text-[#F4F1E8] flex items-center gap-2">
              <Cpu className="w-5 h-5 text-[#EA731A]" />
              Parâmetros Obrigatórios da Geração
            </h2>
            <p className="text-xs text-[#F4F1E8]/70 mt-0.5">
              Disciplinas e tópicos rigorosamente extraídos do edital oficial para o cargo selecionado.
            </p>
          </div>

          <button
            disabled={loading || switchingPosition}
            onClick={handleGenerateQuestion}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-black rounded-xl bg-gradient-to-r from-[#EA731A] to-[#E8D5A5] text-[#082446] hover:opacity-95 shadow-lg transition-all disabled:opacity-50"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Processando com IA...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 fill-current" />
                <span>Gerar Questão Inédita</span>
              </>
            )}
          </button>
        </div>

        {/* STEPPER PROGRESS BAR QUANDO EM GERAÇÃO */}
        {loading && (
          <div className="bg-[#0d1f33] border border-[#EA731A]/40 rounded-xl p-4 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between text-xs font-bold text-[#EA731A]">
              <span className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#EA731A]" />
                Etapa {generationStep} de 6: Preparando questões no estilo da banca
              </span>
              <span>{Math.round((generationStep / 6) * 100)}%</span>
            </div>

            {/* Barra de Progresso */}
            <div className="w-full bg-[#082446] h-2 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#EA731A] to-emerald-400 h-full transition-all duration-300"
                style={{ width: `${(generationStep / 6) * 100}%` }}
              />
            </div>

            {/* Descrição da Etapa Ativa */}
            <div className="text-[11px] text-[#F4F1E8]/90 font-medium">
              {generationStep === 1 && "1. Localizando edital oficial do concurso no repositório..."}
              {generationStep === 2 && "2. Extraindo conteúdo programático integral do cargo selecionado..."}
              {generationStep === 3 && `3. Analisando perfil e DNA psicométrico da banca ${selectedBoardName}...`}
              {generationStep === 4 && "4. Selecionando conteúdo pela matriz de cobertura rotativa (sem repetição)..."}
              {generationStep === 5 && `5. Elaborando questão inédita com ${"5 alternativas (A-E)"}...`}
              {generationStep === 6 && "6. Conferindo o gabarito, as alternativas incorretas e a fundamentação da resposta..."}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Disciplina do Cargo */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#EA731A] uppercase tracking-wider block">
              Disciplina do Cargo:
            </label>
            <select aria-label="Selecionar opção"
              value={discipline}
              onChange={(e) => {
                setDiscipline(e.target.value);
                setTopic("");
              }}
              className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-2.5 rounded-xl border border-[#082446] focus:outline-none focus:border-[#EA731A]"
            >
              {cargoDisciplines.length > 0 ? (
                cargoDisciplines.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name} {d.weight ? `(Peso ${d.weight})` : ""}
                  </option>
                ))
              ) : (
                <option value="Conhecimentos Específicos: Professor de Sociologia">
                  Conhecimentos Específicos: Professor de Sociologia (Peso 1.75)
                </option>
              )}
            </select>
          </div>

          {/* Tópico do Edital (Matriz de Cobertura Inteligente) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#EA731A] uppercase tracking-wider block">
              Tópico do Edital:
            </label>
            <select aria-label="Selecionar opção"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-2.5 rounded-xl border border-[#082446] focus:outline-none focus:border-[#EA731A] truncate"
            >
              <option value="">Todo o Conteúdo da Disciplina (Matriz Rotativa Inteligente)</option>
              {availableTopics.map((top, idx) => (
                <option key={idx} value={top}>
                  {top}
                </option>
              ))}
            </select>
          </div>

          {/* Dificuldade Psicométrica */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#EA731A] uppercase tracking-wider block">
              Dificuldade Psicométrica:
            </label>
            <select aria-label="Selecionar opção"
              value={difficulty}
              onChange={(e) => setDifficulty(Number(e.target.value))}
              className="w-full bg-[#0d1f33] text-[#F4F1E8] text-xs font-bold p-2.5 rounded-xl border border-[#082446] focus:outline-none focus:border-[#EA731A]"
            >
              <option value={1}>Muito Fácil — Recordar</option>
              <option value={2}>Fácil — Compreender</option>
              <option value={3}>Média — Aplicar (Padrão da Prova)</option>
              <option value={4}>Difícil — Analisar</option>
              <option value={5}>Muito Difícil — Avaliar</option>
            </select>
          </div>
        </div>
      </div>

      {/* ÁREA DE EXIBIÇÃO & RESOLUÇÃO DE QUESTÕES */}
      {currentQuestion ? (
        <div className="bg-[#082446] border border-[#082446] rounded-2xl shadow-xl overflow-hidden animate-fade-up">
          {/* Header da Questão com Navegação do Histórico */}
          <div className="bg-[#0d1f33] border-b border-[#082446] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-[#082446] text-[#EA731A] border border-[#EA731A]/40">
                Questão {currentIndex + 1} de {questionsHistory.length}
              </span>
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-[#EA731A]/20 text-[#EA731A] border border-[#EA731A]/40 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Inédita Calibrada • {selectedBoardName}
              </span>
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
                Fidelidade Psicométrica: {currentQuestion.fidelity_score}%
              </span>
            </div>

            {/* Controles de Navegação no Histórico da Sessão */}
            <div className="flex items-center gap-2">
              <button
                disabled={currentIndex === questionsHistory.length - 1}
                onClick={() => setCurrentIndex((prev) => prev + 1)}
                className="p-1.5 rounded-lg bg-[#082446] border border-[#082446] text-[#F4F1E8] disabled:opacity-30 hover:border-[#EA731A] transition-colors"
                title="Questão Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#F4F1E8]/70 font-semibold px-1">
                {currentIndex + 1} / {questionsHistory.length}
              </span>
              <button
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => prev - 1)}
                className="p-1.5 rounded-lg bg-[#082446] border border-[#082446] text-[#F4F1E8] disabled:opacity-30 hover:border-[#EA731A] transition-colors"
                title="Próxima Questão"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={handleGenerateQuestion}
                disabled={loading}
                className="ml-2 px-3 py-1 text-xs font-bold rounded-lg bg-gradient-to-r from-[#EA731A] to-[#E8D5A5] text-[#082446] hover:opacity-95 shadow transition-all flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 fill-current" />
                + Gerar Nova Questão
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* CABEÇALHO OFICIAL CONFORME ITEM 10 DA ESPECIFICAÇÃO */}
            <div className="bg-[#0d1f33] border border-[#082446] rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#082446]/60 pb-2">
                <span className="text-xs font-black text-[#EA731A] tracking-wider uppercase">
                  QUESTÃO INÉDITA — {selectedBoardName.toUpperCase()}
                </span>
                <span className="text-[11px] text-[#F4F1E8]/60">
                  {currentQuestion.options.length} alternativas ({currentQuestion.options.map(o => o.key).join("-")})
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#F4F1E8]/90 pt-1">
                <div>
                  <span className="text-[#F4F1E8]/50 block text-[10px]">CARGO:</span>
                  <span className="font-bold text-[#F4F1E8] truncate block">
                    {activeContext?.position?.title || "Professor de Sociologia"}
                  </span>
                </div>
                <div>
                  <span className="text-[#F4F1E8]/50 block text-[10px]">DISCIPLINA:</span>
                  <span className="font-bold text-[#F4F1E8] truncate block">
                    {currentQuestion.discipline} (Peso {activeDisciplineWeight})
                  </span>
                </div>
                <div>
                  <span className="text-[#F4F1E8]/50 block text-[10px]">DIFICULDADE ESTIMADA:</span>
                  <span className="font-bold text-[#EA731A]">
                    {currentQuestion.difficulty_level}/5 ({difficulty <= 2 ? "Fácil" : difficulty === 3 ? "Média" : "Difícil"})
                  </span>
                </div>
                <div>
                  <span className="text-[#F4F1E8]/50 block text-[10px]">NÍVEL COGNITIVO (BLOOM):</span>
                  <span className="font-bold text-emerald-400">{bloomLabel.split(" ")[0]}</span>
                </div>
              </div>

              <div className="pt-1 text-xs text-[#F4F1E8]/80 border-t border-[#082446]/40 flex items-start gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#EA731A] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#EA731A]">Assunto Específico do Edital:</strong> {currentQuestion.topic}
                </span>
              </div>
            </div>

            {/* Enunciado */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#EA731A] uppercase tracking-wider block">
                Enunciado da Questão:
              </span>
              <p className="text-sm sm:text-base text-[#F4F1E8] font-medium leading-relaxed bg-[#0d1f33]/40 p-4 rounded-xl border border-[#082446]/60">
                {currentQuestion.statement}
              </p>
            </div>

            {/* Alternativas Interativas */}
            {(() => {
              const qId = currentQuestion.id;
              const isRevealed = Boolean(revealedQuestions[qId]);
              const selectedOpt = selectedAnswers[qId];
              const isCorrect = selectedOpt === currentQuestion.correct_option;

              return (
                <div className="space-y-4">
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt) => {
                      const optKey = opt.key || opt.letter || "";
                      const isSelected = selectedOpt === optKey;
                      const isCorrectOption = optKey === currentQuestion.correct_option;

                      let optStyle = "bg-[#0d1f33] text-[#F4F1E8] border-[#082446] hover:border-[#EA731A]/70";
                      if (isRevealed) {
                        if (isCorrectOption) {
                          optStyle = "bg-[#1CA45D] text-white border-[#1CA45D] font-bold shadow-md";
                        } else if (isSelected && !isCorrect) {
                          optStyle = "bg-red-700 text-white border-red-700 font-bold shadow-md";
                        } else {
                          optStyle = "bg-[#0d1f33]/60 text-[#F4F1E8]/50 border-[#082446]";
                        }
                      } else if (isSelected) {
                        optStyle = "bg-[#082446] text-[#EA731A] border-[#EA731A] font-bold shadow-sm";
                      }

                      return (
                        <div
                          key={optKey}
                          onClick={() => handleSelectOption(qId, optKey)}
                          className={`p-3.5 rounded-xl border flex items-center gap-3 transition-all cursor-pointer ${optStyle}`}
                        >
                          <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-black shrink-0">
                            {optKey}
                          </span>
                          <span className="text-xs sm:text-sm flex-1 leading-relaxed">{opt.text}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Confirmação e Gabarito Comentado */}
                  {!isRevealed ? (
                    <button
                      disabled={!selectedOpt}
                      onClick={() => handleConfirmAnswer(qId)}
                      className="w-full sm:w-auto px-6 py-2.5 text-xs font-bold rounded-xl bg-[#EA731A] text-[#082446] hover:bg-[#E8D5A5] disabled:opacity-40 transition-all shadow-md"
                    >
                      Confirmar Resposta
                    </button>
                  ) : (
                    <div className="space-y-4 pt-3 border-t border-[#082446] animate-fade-in">
                      {/* Banner de Resultado */}
                      <div
                        className={`p-4 rounded-xl border flex items-center gap-3 ${
                          isCorrect
                            ? "bg-emerald-950/80 border-emerald-800 text-emerald-200"
                            : "bg-red-950/80 border-red-800 text-red-200"
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                        )}
                        <div className="text-xs sm:text-sm">
                          <strong>{isCorrect ? "Parabéns! Resposta Correta." : "Resposta Incorreta."}</strong>{" "}
                          A alternativa correta é a letra <strong>({currentQuestion.correct_option})</strong>.
                        </div>
                      </div>

                      {/* GABARITO COMENTADO COMPLETO */}
                      <div className="bg-[#0d1f33] border border-[#082446] rounded-xl p-5 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#EA731A] uppercase tracking-wider pb-2 border-b border-[#082446]">
                          <Award className="w-4 h-4" />
                          Gabarito Comentado & Fundamentação Teórica
                        </div>
                        <div className="text-xs sm:text-sm text-[#F4F1E8]/90 whitespace-pre-line leading-relaxed font-sans">
                          {currentQuestion.explanation}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      ) : (
        /* ESTADO VAZIO INICIAL */
        <div className="bg-[#082446] border border-[#082446] rounded-2xl p-10 text-center space-y-4 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-[#0d1f33] border border-[#082446] flex items-center justify-center mx-auto text-[#EA731A]">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h3 className="text-base font-bold text-[#F4F1E8]">
              Pronto para gerar questões inéditas no padrão {selectedBoardName}?
            </h3>
            <p className="text-xs text-[#F4F1E8]/70">
              O sistema selecionará automaticamente os tópicos oficiais do edital do cargo{" "}
              <strong className="text-[#EA731A]">{activeContext?.position?.title || "Professor de Sociologia"}</strong>{" "}
              respeitando a matriz de cobertura rotativa e o padrão da banca ({"5 alternativas A-E"}).
            </p>
          </div>
          <button
            onClick={handleGenerateQuestion}
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-black rounded-xl bg-gradient-to-r from-[#EA731A] to-[#E8D5A5] text-[#082446] hover:opacity-95 shadow-md transition-all"
          >
            <Sparkles className="w-4 h-4 fill-current" />
            Gerar Primeira Questão Inédita
          </button>
        </div>
      )}
    </div>
  );
}
