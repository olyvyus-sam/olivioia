"use client";

import { useStudyContext } from "@/contexts/study-context";


import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Sparkles,
  Send,
  Terminal,
  ShieldCheck,
  BookOpen,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Plus,
  RotateCw,
  Target,
  X,
  XCircle,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { formatDateBR } from "@/lib/utils";

interface ToolCall {
  tool: string;
  args?: Record<string, any>;
  result?: Record<string, any>;
}

interface GeneratedQuestionItem {
  id: string;
  statement: string;
  options: Array<{ letter?: string; key?: string; text: string }>;
  correct_option: string;
  justification: string;
  source_reference: string;
  difficulty_level: number;
}

interface GeneratedFlashcardItem {
  id: string;
  front: string;
  back: string;
  source_reference: string;
}

interface ScheduledBlockItem {
  id: string;
  title: string;
  item_type: string;
  target_date: string;
  allocated_minutes: number;
}

interface CreatedArtifacts {
  questions?: GeneratedQuestionItem[];
  flashcards?: GeneratedFlashcardItem[];
  summary?: { id: string; title: string; sources?: Array<{ title: string; page: number }> } | null;
  scheduled_items?: ScheduledBlockItem[];
}

interface Message {
  id: string;
  sender: "user" | "agent";
  agentId?: string;
  agentName?: string;
  text: string;
  toolCalls?: ToolCall[];
  artifacts?: CreatedArtifacts;
  timestamp: string;
}

interface WorkspaceDiscipline {
  id: string;
  name: string;
  weight: number;
  topics: Array<{ id: string; title: string; order_index: number }>;
}

interface WorkspaceExamItem {
  id: string;
  title: string;
  organization: string;
  year: number;
  board_name: string;
  disciplines: WorkspaceDiscipline[];
}

interface WorkspaceContextResponse {
  exam: {
    id: string;
    title: string;
    organization: string;
    year: number;
    board_name: string;
  } | null;
  disciplines: WorkspaceDiscipline[];
  exams?: WorkspaceExamItem[];
}

interface AgentExecuteApiResponse {
  agent_id: string;
  agent_name: string;
  agent_role: string;
  query: string;
  response: string;
  tool_calls: ToolCall[];
  tools_count: number;
  created_artifacts?: CreatedArtifacts;
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-extrabold text-[#082446] dark:text-[#EA731A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={idx} className="italic opacity-90">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#082446]/10 dark:bg-white/10 font-mono text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function FormattedAgentMessage({ content }: { content: string }) {
  const lines = (content || "").split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (line === "---") {
          return <hr key={i} className="my-3 border-[#082446]/15 dark:border-white/15" />;
        }
        if (line.startsWith("> ")) {
          return (
            <div
              key={i}
              className="p-3 my-2 rounded-xl bg-[#EA731A]/15 border border-[#EA731A]/40 text-[#082446] dark:text-[#F4F1E8] text-xs sm:text-sm font-medium"
            >
              {renderInline(line.slice(2))}
            </div>
          );
        }
        if (line.startsWith("# ")) {
          return (
            <h2
              key={i}
              className="text-lg sm:text-xl font-extrabold text-[#082446] dark:text-[#F4F1E8] pb-1.5 border-b border-[#EA731A]/40 mt-2 mb-2"
            >
              {renderInline(line.slice(2))}
            </h2>
          );
        }
        if (line.startsWith("## ") || line.startsWith("### ")) {
          const clean = line.replace(/^#{2,3}\s+/, "");
          return (
            <h3
              key={i}
              className="text-sm sm:text-base font-extrabold text-[#082446] dark:text-[#EA731A] mt-3 mb-1"
            >
              {renderInline(clean)}
            </h3>
          );
        }
        if (line.startsWith("#### ")) {
          return (
            <h4
              key={i}
              className="text-xs sm:text-sm font-extrabold text-[#082446] dark:text-[#E8D5A5] mt-2.5 mb-1"
            >
              {renderInline(line.slice(5))}
            </h4>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EA731A] mt-2 shrink-0" />
              <div className="flex-1">{renderInline(line.slice(2))}</div>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function InteractiveQuestionCard({ q, index }: { q: GeneratedQuestionItem; index: number }) {
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleAnswer = async (letter: string) => {
    if (submitted) return;
    setSelectedLetter(letter);
    setSubmitted(true);
    try {
      await fetchApi(`/questions/${q.id}/attempt`, {
        method: "POST",
        body: JSON.stringify({
          selected_option: letter,
          time_spent_seconds: 30,
        }),
      });
    } catch {
      // Ignora falha silenciosamente caso já respondida
    }
  };

  const isCorrect = selectedLetter === q.correct_option;

  return (
    <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#082446]/20 p-4 sm:p-5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded bg-[#082446] text-[#EA731A]">
          Questão {index + 1}
        </span>
        <span className="text-[11px] font-semibold text-slate-500">
          Fonte: {q.source_reference}
        </span>
      </div>

      <p className="text-xs sm:text-sm font-semibold text-[#292D32] dark:text-slate-100 whitespace-pre-line leading-relaxed">
        {q.statement}
      </p>

      <div className="space-y-2 pt-1">
        {q.options.map((opt, idx) => {
          const letter = opt.letter || opt.key || String.fromCharCode(65 + idx);
          const isChosen = selectedLetter === letter;
          const isRightOption = letter === q.correct_option;

          let btnStyle =
            "border-slate-200 dark:border-slate-700 hover:border-[#082446] bg-slate-50/70 dark:bg-slate-800/50 text-[#292D32] dark:text-slate-200";
          if (submitted) {
            if (isRightOption) {
              btnStyle =
                "border-[#EA731A] bg-[#EA731A]/15 text-[#082446] dark:text-[#EA731A] font-bold";
            } else if (isChosen && !isRightOption) {
              btnStyle = "border-red-400 bg-red-50 dark:bg-red-950/40 text-red-700";
            }
          }

          return (
            <button
              key={letter}
              type="button"
              disabled={submitted}
              onClick={() => handleAnswer(letter)}
              className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all flex items-start gap-2.5 ${btnStyle}`}
            >
              <span className="w-6 h-6 rounded-lg bg-[#082446] text-[#F4F1E8] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                {letter}
              </span>
              <span className="flex-1 leading-relaxed">{opt.text}</span>
            </button>
          );
        })}
      </div>

      {submitted && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm space-y-1.5 ${
            isCorrect
              ? "bg-[#EA731A]/10 border-[#EA731A]/40 text-[#082446] dark:text-[#F4F1E8]"
              : "bg-amber-50 dark:bg-amber-950/30 border-amber-300 text-[#292D32] dark:text-slate-200"
          }`}
        >
          <div className="font-extrabold flex items-center gap-1.5">
            {isCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#EA731A]" />
                <span>Resposta Correta! Gabarito: {q.correct_option}</span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-red-600" />
                <span>
                  Você marcou {selectedLetter}. O gabarito correto é {q.correct_option}.
                </span>
              </>
            )}
          </div>
          <p className="leading-relaxed opacity-90">{q.justification}</p>
        </div>
      )}
    </div>
  );
}

function InteractiveFlashcardItem({ fc }: { fc: GeneratedFlashcardItem }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div
      onClick={() => setFlipped(!flipped)}
      className="cursor-pointer rounded-xl bg-white dark:bg-slate-900 border border-[#EA731A]/50 hover:border-[#082446] p-4 shadow-sm transition-all space-y-2"
    >
      <div className="flex items-center justify-between text-[11px] font-bold text-[#082446] dark:text-[#EA731A]">
        <span>{flipped ? "VERSO (RESPOSTA DA APOSTILA)" : "FRENTE (PERGUNTA ATIVA)"}</span>
        <span className="inline-flex items-center gap-1 text-slate-500">
          <RotateCw className="w-3 h-3" /> Virar cartão
        </span>
      </div>
      <p className="text-xs sm:text-sm font-semibold text-[#292D32] dark:text-slate-100 leading-relaxed">
        {flipped ? fc.back : fc.front}
      </p>
      <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
        Fonte: {fc.source_reference}
      </div>
    </div>
  );
}

export default function AgentesPage() {
  const [workspace, setWorkspace] = useState<WorkspaceContextResponse | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [selectedDiscId, setSelectedDiscId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");

  // Modal de Adicionar Concurso diretamente pelo cabeçalho de /agentes
  const [showAddExamModal, setShowAddExamModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newOrg, setNewOrg] = useState("");
  const [newYear, setNewYear] = useState(2026);
  const [newState, setNewState] = useState("RS");
  const [newBoard, setNewBoard] = useState("");
  const [creatingExam, setCreatingExam] = useState(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [selectedAgent, setSelectedAgent] = useState<string>("auto");
  const [isLoading, setIsLoading] = useState(false);
  const [expandedToolMsgId, setExpandedToolMsgId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadWorkspace = async (preferExamId?: string) => {
    try {
      const data = await fetchApi<WorkspaceContextResponse>("/agents/workspace-context");
      setWorkspace(data);
      const examsList = data.exams && data.exams.length > 0 ? data.exams : [];
      const chosenExam =
        examsList.find((e) => e.id === preferExamId) || examsList[0] || null;

      if (chosenExam) {
        setSelectedExamId(chosenExam.id);
        const discs =
          chosenExam.disciplines && chosenExam.disciplines.length > 0
            ? chosenExam.disciplines
            : data.disciplines || [];
        if (discs.length > 0) {
          setSelectedDiscId(discs[0].id);
          if (discs[0].topics && discs[0].topics.length > 0) {
            setSelectedTopicId(discs[0].topics[0].id);
          }
        }
      } else if (data.disciplines && data.disciplines.length > 0) {
        setSelectedDiscId(data.disciplines[0].id);
        if (data.disciplines[0].topics && data.disciplines[0].topics.length > 0) {
          setSelectedTopicId(data.disciplines[0].topics[0].id);
        }
      }
    } catch {
      // Ignora erro inicial
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

  const examsList = workspace?.exams && workspace.exams.length > 0 ? workspace.exams : [];
  const activeExamObj = examsList.find((e) => e.id === selectedExamId) || examsList[0];

  // Se o concurso selecionado tiver disciplinas próprias, usa elas; caso contrário, mantém já setados os conteúdos padrão (concurso ativo ou modo livre)
  const availableDisciplines =
    activeExamObj?.disciplines && activeExamObj.disciplines.length > 0
      ? activeExamObj.disciplines
      : workspace?.disciplines || [];

  const currentDiscipline =
    availableDisciplines.find((d) => d.id === selectedDiscId) || availableDisciplines[0];
  const currentTopic =
    currentDiscipline?.topics.find((t) => t.id === selectedTopicId) ||
    currentDiscipline?.topics[0];

  const handleCreateNewExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newOrg.trim()) return;
    setCreatingExam(true);
    try {
      const created = await fetchApi<{ id: string }>("/exams", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle.trim(),
          organization: newOrg.trim(),
          year: newYear,
          state: newState.trim().toUpperCase(),
          board_name: newBoard.trim().toUpperCase(),
        }),
      });
      setShowAddExamModal(false);
      setNewTitle("");
      setNewOrg("");
      await loadWorkspace(created.id);
    } catch (err: any) {
      alert(err.message || "Erro ao adicionar concurso.");
    } finally {
      setCreatingExam(false);
    }
  };

  const executeWorkbenchAction = async (
    actionMode: "explain_and_summarize" | "generate_questions" | "generate_flashcards" | "schedule_blocks",
    customQuery?: string
  ) => {
    if (isLoading) return;

    const topicText = currentTopic?.title || customQuery || "Tópico selecionado";
    const actionLabels: Record<string, string> = {
      explain_and_summarize: `📖 Gerar Resumo Estrito da Apostila sobre: "${topicText}"`,
      generate_questions: `📝 Gerar 10 Questões Inéditas sobre: "${topicText}"`,
      generate_flashcards: `🃏 Criar 10 Flashcards sobre: "${topicText}"`,
      schedule_blocks: `🗓️ Agendar Ciclo de Estudo no Cronograma para: "${topicText}"`,
    };

    const displayQuery = customQuery || actionLabels[actionMode];
    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      sender: "user",
      text: displayQuery,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (customQuery) setInputQuery("");
    setIsLoading(true);
    setErrorBanner(null);

    try {
      const payload: Record<string, any> = {
        query: customQuery || topicText,
        action_mode: customQuery ? undefined : actionMode,
        discipline_id: currentDiscipline?.id || undefined,
        topic_id: customQuery ? undefined : currentTopic?.id || undefined,
      };
      if (selectedAgent !== "auto") {
        payload.preferred_agent = selectedAgent;
      }

      const data = await fetchApi<AgentExecuteApiResponse>("/agents/execute", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const replyMsg: Message = {
        id: `msg-${Date.now() + 1}`,
        sender: "agent",
        agentId: data.agent_id,
        agentName: data.agent_name,
        text: data.response,
        toolCalls: data.tool_calls || [],
        artifacts: data.created_artifacts,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, replyMsg]);
    } catch (err: any) {
      setErrorBanner(err.message || "Falha ao executar a operação dos agentes.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col space-y-6 max-w-7xl mx-auto pb-8">
      {/* Cabeçalho Institucional Navy & Gold (Sem texto fixo de Fundação Liberato e sem o cartaz PostgreSQL + Qdrant + MCP Ativos) */}
      <div className="bg-[#082446] text-[#F4F1E8] p-5 sm:p-6 rounded-2xl border border-[#EA731A]/40 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-[#082446] border border-[#EA731A]/50 text-[#EA731A] shrink-0 mt-0.5">
              <Bot className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Tutor Virtual — Estudo Guiado
              </h1>

              {/* Seletor "Escolher o concurso" + logo abaixo "> adicionar concurso" */}
              <div className="flex flex-col space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-[#EA731A]">
                    Escolher o concurso:
                  </label>
                  <select aria-label="Selecionar opção"
                    value={selectedExamId}
                    onChange={(e) => {
                      const newExId = e.target.value;
                      setSelectedExamId(newExId);
                      const found = examsList.find((x) => x.id === newExId);
                      const discs =
                        found?.disciplines && found.disciplines.length > 0
                          ? found.disciplines
                          : workspace?.disciplines || [];
                      if (discs.length > 0) {
                        setSelectedDiscId(discs[0].id);
                        if (discs[0].topics.length > 0) {
                          setSelectedTopicId(discs[0].topics[0].id);
                        }
                      }
                    }}
                    className="rounded-lg bg-[#082446] text-[#F4F1E8] border border-[#EA731A]/50 px-3 py-1 text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#EA731A]"
                  >
                    {examsList.length > 0 ? (
                      examsList.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          • {ex.board_name ? `Banca ${ex.board_name}` : "Banca não informada"} — {ex.title}
                        </option>
                      ))
                    ) : (
                      <option value="">Nenhum concurso selecionado</option>
                    )}
                  </select>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowAddExamModal(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#E8D5A5] hover:text-[#EA731A] underline underline-offset-4 transition-colors"
                  >
                    <span>&gt; adicionar concurso</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BANCADA OPERACIONAL PRÁTICA: DISCIPLINAS E CONTEÚDOS JÁ SETADOS */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border-2 border-[#082446]/15 dark:border-slate-800 p-5 sm:p-6 shadow-md space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#9A4206]">
              Estudo Guiado pelo Edital
            </span>
            <h2 className="text-base sm:text-lg font-extrabold text-[#082446] dark:text-slate-100">
              1. Escolha a Matéria e o Assunto que Deseja Estudar Agora
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Tudo fica salvo automaticamente no seu caderno de estudos
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Select Disciplina */}
          <div className="md:col-span-5 space-y-1.5">
            <label className="text-xs font-bold text-[#082446] dark:text-slate-300">
              Disciplina do Edital
            </label>
            <select aria-label="Selecionar opção"
              value={currentDiscipline?.id || ""}
              onChange={(e) => {
                const newId = e.target.value;
                setSelectedDiscId(newId);
                const d = availableDisciplines.find((x) => x.id === newId);
                if (d && d.topics.length > 0) {
                  setSelectedTopicId(d.topics[0].id);
                }
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F4F1E8]/50 dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#082446] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#082446]"
            >
              {availableDisciplines.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (Peso {d.weight})
                </option>
              ))}
            </select>
          </div>

          {/* Select Tópico */}
          <div className="md:col-span-7 space-y-1.5">
            <label className="text-xs font-bold text-[#082446] dark:text-slate-300">
              Tópico Programático Oficial
            </label>
            <select aria-label="Selecionar opção"
              value={currentTopic?.id || ""}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F4F1E8]/50 dark:bg-slate-800 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#292D32] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#082446]"
            >
              {currentDiscipline?.topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 4 Botões de Execução Prática Imediata (10 Questões e 10 Flashcards) */}
        <div className="pt-2">
          <p className="text-xs font-bold text-[#082446] dark:text-slate-300 mb-2.5">
            2. Clique na ação que deseja executar sobre este tópico:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => executeWorkbenchAction("explain_and_summarize")}
              className="p-3.5 rounded-xl bg-[#082446] hover:bg-[#082446] disabled:opacity-50 text-[#F4F1E8] text-left transition-all shadow-sm flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#EA731A] text-[#082446]">
                  Tutor & Redator
                </span>
                <BookOpen className="w-4 h-4 text-[#EA731A]" />
              </div>
              <p className="font-extrabold text-xs sm:text-sm">
                Estudar Teoria & Salvar Resumo
              </p>
              <p className="text-[11px] text-[#F4F1E8]/75 mt-1">
                Extrai das suas apostilas e grava em /resumos
              </p>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => executeWorkbenchAction("generate_questions")}
              className="p-3.5 rounded-xl bg-[#082446] hover:bg-[#082446] disabled:opacity-50 text-[#F4F1E8] text-left transition-all shadow-sm flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#EA731A] text-white">
                  {activeExamObj?.board_name ? `Examinador ${activeExamObj.board_name}` : "Treino de Questões"}
                </span>
                <Target className="w-4 h-4 text-[#EA731A]" />
              </div>
              <p className="font-extrabold text-xs sm:text-sm">
                Treinar 10 Questões Inéditas Aqui
              </p>
              <p className="text-[11px] text-[#F4F1E8]/75 mt-1">
                Responda na hora com gabarito comentado
              </p>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => executeWorkbenchAction("generate_flashcards")}
              className="p-3.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-[#F4F1E8] border-2 border-[#082446]/20 disabled:opacity-50 text-[#082446] dark:text-slate-100 text-left transition-all shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#082446]/10 text-[#082446] dark:text-[#EA731A]">
                  Memorização Rápida
                </span>
                <Layers className="w-4 h-4 text-[#082446]" />
              </div>
              <p className="font-extrabold text-xs sm:text-sm">
                Criar 10 Cartões de Memorização
              </p>
              <p className="text-[11px] opacity-75 mt-1">
                Perguntas e respostas rápidas para fixar a matéria
              </p>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => executeWorkbenchAction("schedule_blocks")}
              className="p-3.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-[#F4F1E8] border-2 border-[#EA731A]/60 disabled:opacity-50 text-[#082446] dark:text-slate-100 text-left transition-all shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#FEF5EC] text-[#9A4206] border border-[#EA731A]/25">
                  Organização de Rotina
                </span>
                <Calendar className="w-4 h-4 text-[#9A4206]" />
              </div>
              <p className="font-extrabold text-xs sm:text-sm">
                Organizar no Meu Cronograma
              </p>
              <p className="text-[11px] opacity-75 mt-1">
                Agenda estudo, exercícios e revisão na sua semana
              </p>
            </button>
          </div>
        </div>
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* RESULTADOS PRÁTICOS E INTERATIVOS */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden">
        <div className="p-4 sm:p-6 space-y-6 min-h-[320px]">
          {messages.length === 0 && !isLoading && (
            <div className="text-center py-12 space-y-3 max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-[#082446]/10 text-[#082446] flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6 text-[#9A4206]" />
              </div>
              <h3 className="text-base font-extrabold text-[#082446] dark:text-slate-100">
                Selecione um tópico acima e clique em uma das 4 ferramentas práticas
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Ou digite abaixo qualquer comando personalizado para consultar suas apostilas, criar 10 questões interativas{activeExamObj?.board_name ? ` da ${activeExamObj.board_name}` : " no estilo do seu concurso"}, gerar 10 flashcards ou agendar revisões.
              </p>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`w-full ${
                  m.sender === "user"
                    ? "max-w-2xl bg-[#082446] text-[#F4F1E8] border border-[#EA731A]/30 rounded-2xl p-4"
                    : "bg-[#F4F1E8]/60 dark:bg-slate-800/80 text-[#292D32] dark:text-slate-100 border border-[#082446]/15 dark:border-slate-700 rounded-2xl p-4 sm:p-6"
                }`}
              >
                {m.sender === "agent" && (
                  <div className="flex items-center justify-between gap-4 mb-3 pb-2 border-b border-[#082446]/10 dark:border-slate-700">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#EA731A]" />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#082446] dark:text-[#EA731A]">
                        {m.agentName}
                      </span>
                    </div>
                    <span className="text-[11px] opacity-60">{m.timestamp}</span>
                  </div>
                )}

                {m.sender === "user" ? (
                  <div className="text-xs sm:text-sm font-semibold">{m.text}</div>
                ) : (
                  <FormattedAgentMessage content={m.text} />
                )}

                {m.artifacts?.questions && m.artifacts.questions.length > 0 && (
                  <div className="mt-5 space-y-4">
                    {m.artifacts.questions.map((q, idx) => (
                      <InteractiveQuestionCard key={q.id} q={q} index={idx} />
                    ))}
                    <div className="flex justify-end">
                      <Link
                        href="/questoes"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#082446] hover:text-[#082446] underline"
                      >
                        Abrir Banco Completo de Questões <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}

                {m.artifacts?.flashcards && m.artifacts.flashcards.length > 0 && (
                  <div className="mt-5 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {m.artifacts.flashcards.map((fc) => (
                        <InteractiveFlashcardItem key={fc.id} fc={fc} />
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <Link
                        href="/flashcards"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#082446] hover:text-[#082446] underline"
                      >
                        Abrir Flashcards <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}

                {m.artifacts?.summary && (
                  <div className="mt-4 pt-3 border-t border-[#082446]/10 flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold text-[#082446]">
                      ✅ Salvo no seu acervo: {m.artifacts.summary.title}
                    </span>
                    <Link
                      href={`/resumos/${m.artifacts.summary.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#082446] text-[#EA731A] text-xs font-bold hover:bg-[#082446]"
                    >
                      Abrir / Imprimir PDF do Resumo <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}

                {m.artifacts?.scheduled_items && m.artifacts.scheduled_items.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {m.artifacts.scheduled_items.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#EA731A]/40 text-xs space-y-1"
                        >
                          <span className="font-extrabold uppercase text-[10px] text-[#082446] dark:text-[#EA731A]">
                            {item.item_type === "theory"
                              ? "1. Teoria"
                              : item.item_type === "questions"
                              ? "2. Questões"
                              : "3. Flashcards"}
                          </span>
                          <p className="font-bold text-[#082446] dark:text-slate-100">
                            {item.title}
                          </p>
                          <p className="text-slate-500">
                            Data: {formatDateBR(item.target_date)} • {item.allocated_minutes} min
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end pt-1">
                      <Link
                        href="/cronograma"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#082446] text-[#EA731A] text-xs font-bold hover:bg-[#082446]"
                      >
                        Abrir Meu Cronograma <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}

                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-[#082446]/10 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedToolMsgId(expandedToolMsgId === m.id ? null : m.id)
                      }
                      className="flex items-center gap-2 text-xs font-bold text-[#082446] dark:text-[#EA731A] hover:underline"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>
                        Ver auditoria técnica ({m.toolCalls.length} operações executadas)
                      </span>
                      {expandedToolMsgId === m.id ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {expandedToolMsgId === m.id && (
                      <div className="mt-2.5 space-y-2 bg-[#082446] text-[#F4F1E8] p-3.5 rounded-xl font-mono text-xs overflow-x-auto">
                        {m.toolCalls.map((tc, idx) => (
                          <div
                            key={idx}
                            className="border-b border-white/10 last:border-0 pb-2 last:pb-0"
                          >
                            <div className="text-[#EA731A] font-bold">tool: {tc.tool}</div>
                            {tc.args && (
                              <div className="text-slate-300">args: {JSON.stringify(tc.args)}</div>
                            )}
                            {tc.result && (
                              <div className="text-[#EA731A]">
                                result: {JSON.stringify(tc.result)}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-3 text-sm font-semibold text-[#082446] bg-[#F4F1E8] px-4 py-3.5 rounded-xl border border-[#EA731A]">
              <Layers className="w-4 h-4 animate-spin text-[#EA731A]" />
              <span>
                Processando apostilas e gravando os artefatos...
              </span>
            </div>
          )}
        </div>

        {/* Input Livre Adicional */}
        <div className="p-3 sm:p-4 bg-[#F4F1E8]/60 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" &&
                inputQuery.trim() &&
                executeWorkbenchAction("explain_and_summarize", inputQuery.trim())
              }
              placeholder="Ou digite um tema específico (ex: Durkheim fato social, Lei 9.394 LDB, ECA conselho tutelar)..."
              className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-3 text-xs sm:text-sm text-[#292D32] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#082446]"
            />
            <button
              type="button"
              onClick={() =>
                inputQuery.trim() &&
                executeWorkbenchAction("explain_and_summarize", inputQuery.trim())
              }
              disabled={isLoading || !inputQuery.trim()}
              className="bg-[#082446] hover:bg-[#082446] disabled:opacity-50 text-[#F4F1E8] px-5 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors shrink-0"
            >
              <Send className="w-4 h-4 text-[#EA731A]" />
              <span>Executar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal de "> adicionar concurso" */}
      {showAddExamModal && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          style={{ backgroundColor: "rgba(20, 43, 69, 0.75)", zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-cream text-charcoal border border-[#082446]/12 rounded-4 shadow-lg">
              <div className="modal-header border-bottom border-navy px-4 pt-4 pb-3">
                <div>
                  <h5 className="modal-title fw-extrabold text-navy mb-0">
                    Adicionar Novo Concurso
                  </h5>
                  <small className="text-secondary">
                    Cadastre um novo certame para selecioná-lo na Bancada de Agentes
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddExamModal(false)}
                  className="btn btn-sm btn-link text-navy p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateNewExam}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-bold text-navy mb-1">
                      Nome do Concurso / Cargo
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Secretaria Estadual de Educação RS — Professor"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="form-control bg-white"
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-bold text-navy mb-1">
                      Órgão / Instituição
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Governo do Estado do RS"
                      value={newOrg}
                      onChange={(e) => setNewOrg(e.target.value)}
                      className="form-control bg-white"
                    />
                  </div>

                  <div className="row g-3">
                    <div className="col-4">
                      <label className="form-label small fw-bold text-navy mb-1">
                        Ano
                      </label>
                      <input
                        type="number"
                        required
                        value={newYear}
                        onChange={(e) => setNewYear(Number(e.target.value))}
                        className="form-control bg-white"
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-bold text-navy mb-1">
                        UF
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={2}
                        value={newState}
                        onChange={(e) => setNewState(e.target.value.toUpperCase())}
                        className="form-control bg-white text-uppercase"
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-bold text-navy mb-1">
                        Banca
                      </label>
                      <input
                        type="text"
                        required
                        value={newBoard}
                        onChange={(e) => setNewBoard(e.target.value.toUpperCase())}
                        className="form-control bg-white text-uppercase"
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-top border-navy px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setShowAddExamModal(false)}
                    className="btn btn-outline-secondary rounded-3"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creatingExam}
                    className="btn btn-primary rounded-3 px-4"
                  >
                    {creatingExam ? "Salvando..." : "Adicionar Concurso"}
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
