"use client";

import { useStudyContext } from "@/contexts/study-context";


import { useEffect, useState } from "react";
import {
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  FileText,
  GraduationCap,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchApi } from "@/lib/api";
import { useEntitlements } from "@/contexts/entitlements-context";
import EstudoGuiadoWorkbench from "@/components/tutor/estudo-guiado-workbench";
import { subscriberStyles } from "@/components/subscriber";

interface Citation {
  document_title: string;
  page_number: number;
}

interface RetrievedChunk {
  chunk_id: string;
  text: string;
  page: number;
  title: string;
  chapter?: string;
}

interface ChatMessage {
  id: string;
  sender: "user" | "tutor";
  text: string;
  citations?: Citation[];
  retrievedChunks?: RetrievedChunk[];
  executionTimeMs?: number;
}

interface ExamSummaryItem {
  id: string;
  title: string;
  organization: string;
  year: number;
  state?: string;
  board_name: string;
  disciplines: Array<{ id: string; name: string; weight: number }>;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="fw-extrabold text-navy">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={idx} className="fst-italic opacity-90">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-navy text-[#EA731A] font-monospace small">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function FormattedTutorResponse({ content }: { content: string }) {
  const lines = (content || "").split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (line.startsWith("# ") || line.startsWith("## ") || line.startsWith("### ")) {
          const clean = line.replace(/^#{1,3}\s+/, "");
          return (
            <h4 key={i} className="fw-extrabold text-navy mt-2 mb-1 text-sm sm:text-base">
              {renderInlineMarkdown(clean)}
            </h4>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={i} className="d-flex align-items-start gap-2 ps-1">
              <span
                className="rounded-circle bg-emerald mt-2 shrink-0"
                style={{ width: "6px", height: "6px" }}
              />
              <div className="flex-grow-1">{renderInlineMarkdown(line.slice(2))}</div>
            </div>
          );
        }
        return <p key={i} className="mb-1">{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export default function TutorPage() {
  const { activeContext } = useStudyContext();
  const [exams, setExams] = useState<ExamSummaryItem[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string>("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qParam = new URLSearchParams(window.location.search).get("q");
      if (qParam && qParam.trim()) {
        setInputQuery(qParam.trim());
      }
    }
  }, []);

  const { hasFeature, openUpgradeModal } = useEntitlements();
  const canTutorVoice = hasFeature("tutor_voice");

  const handleToggleVoice = () => {
    if (!canTutorVoice) {
      openUpgradeModal({ feature: "tutor_voice" });
      return;
    }
    if (typeof window === "undefined") return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert("Seu navegador não suporta ditado por voz. Use Chrome ou Edge.");
      return;
    }
    if (isListening) {
      setIsListening(false);
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = "pt-BR";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setIsListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInputQuery((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const freeModeChips = [
    "Como montar uma rotina de revisão espaçada eficiente?",
    "Explique um conceito passo a passo com exemplo prático",
    "Crie um mnemônico fácil para memorizar os pontos-chave",
    "Quais técnicas ajudam a revisar erros sem perder tempo?",
  ];
  const examModeChips = [
    "Explique este tema com um exemplo prático de prova",
    "Quais são os erros mais comuns cobrados nesse assunto?",
    "Crie um mnemônico fácil para memorizar os pontos-chave",
    "Faça um resumo objetivo dos pontos centrais deste tópico",
  ];
  const [studyMode, setStudyMode] = useState<"iniciante" | "intermediario" | "avancado" | "revisao">("intermediario");
  const [loading, setLoading] = useState(false);
  const [activeChunk, setActiveChunk] = useState<RetrievedChunk | null>(null);

  const [localOverrideExamId, setLocalOverrideExamId] = useState<string>("");

  useEffect(() => {
    async function loadExams() {
      try {
        const data = await fetchApi<ExamSummaryItem[]>("/questions/exams-summary");
        setExams(Array.isArray(data) ? data : []);
      } catch {
        setExams([]);
      }
    }
    loadExams();
  }, []);

  useEffect(() => {
    if (localOverrideExamId) {
      setSelectedExamId(localOverrideExamId);
    } else if (activeContext?.has_active_context && activeContext.exam?.id) {
      setSelectedExamId(activeContext.exam.id);
    } else {
      setSelectedExamId("");
    }
  }, [activeContext?.has_active_context, activeContext?.exam?.id, activeContext?.position?.id, localOverrideExamId]);

  const contextMode: "active_exam" | "tutor_local" | "free_mode" = localOverrideExamId
    ? "tutor_local"
    : activeContext?.has_active_context && activeContext.exam?.id
      ? "active_exam"
      : "free_mode";

  const currentExam: ExamSummaryItem | null =
    contextMode === "free_mode"
      ? null
      : exams.find((e) => e.id === selectedExamId) ||
        (contextMode === "active_exam" && activeContext?.exam
          ? {
              id: activeContext.exam.id,
              title: activeContext.exam.title,
              organization: activeContext.exam.organization,
              year: activeContext.exam.year,
              state: activeContext.exam.state,
              board_name: activeContext.exam.board_name || "",
              disciplines: (activeContext.disciplines || []).map((d) => ({
                id: d.id,
                name: d.name,
                weight: d.weight,
                topics_count: d.topics_count,
                topics: d.topics,
              })),
            }
          : null);

  const currentBoard = currentExam?.board_name || "Banca não informada";
  const activePositionForTutor = contextMode === "active_exam" ? activeContext?.position || null : null;

  // Atualiza mensagem de boas-vindas sincronizada com o modo real de contexto
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length > 1) return prev;
      if (contextMode === "free_mode" || !currentExam) {
        return [
          {
            id: "initial",
            sender: "tutor",
            text: "Olá! Você está no **Modo livre** do Tutor Virtual da MOY (nenhum concurso ativo selecionado).\n\nVocê pode tirar dúvidas gerais de estudo aqui ou escolher um concurso no painel inicial para ancorar as respostas no seu edital e cargo.",
          },
        ];
      }
      const cargoLine = activePositionForTutor ? ` • **Cargo:** ${activePositionForTutor.title}` : "";
      const scopeNote =
        contextMode === "tutor_local"
          ? " *(seleção temporária apenas nesta conversa do Tutor)*"
          : "";
      return [
        {
          id: "initial",
          sender: "tutor",
          text: `Olá! Sou seu **Tutor Virtual** calibrado para **${currentExam.title}**${cargoLine} (**${currentBoard}**)${scopeNote}.\n\nTodas as minhas explicações usam os documentos e o programa cadastrados para este contexto. Qual tema vamos estudar agora?`,
        },
      ];
    });
  }, [contextMode, currentExam?.id, currentBoard, activePositionForTutor?.id]);

  const starterQuestions =
    contextMode === "free_mode" || !currentExam
      ? [
          "Como organizar uma rotina semanal de revisões espaçadas?",
          "Qual a diferença entre estudo ativo por questões e leitura passiva?",
          "Como estruturar um plano de estudos quando o edital ainda não foi publicado?",
          "Como montar flashcards eficientes para memorização de longo prazo?",
        ]
      : [
          `Quais são os tópicos prioritários do programa de ${currentExam.title}?`,
          `Faça uma síntese dos conceitos essenciais para ${activePositionForTutor?.title || currentExam.title}.`,
          `Como revisar de forma prática os temas mais cobrados neste concurso?`,
          `Quais conexões importantes existem entre as referências do programa atual?`,
        ];

  const handleSendMessage = async (textToSend?: string) => {
    const query = textToSend || inputQuery;
    if (!query.trim() || loading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: "user",
      text: query,
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInputQuery("");
    setLoading(true);

    try {
      const response = await fetchApi<{
        answer: string;
        citations: Citation[];
        retrieved_chunks: RetrievedChunk[];
        execution_time_ms: number;
      }>("/rag/query", {
        method: "POST",
        body: JSON.stringify({
          query: currentExam ? `[Certame: ${currentExam.title} | ${currentExam.board_name ? `Banca: ${currentExam.board_name}` : "Banca não informada"}] ${query}` : query,
          exam_id: currentExam?.id || undefined,
          discipline_id: selectedDisciplineId || undefined,
          study_mode: studyMode,
          top_k: 5,
        }),
      });

      const tutorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: "tutor",
        text: response.answer,
        citations: response.citations,
        retrievedChunks: response.retrieved_chunks,
        executionTimeMs: response.execution_time_ms,
      };

      setMessages((prev) => [...prev, tutorMessage]);
    } catch (err: any) {
      const fallbackMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: "tutor",
        text: `Não foi possível concluir a consulta no momento (${err?.message || "erro de conexão"}). Tente novamente em instantes.`,
      };
      setMessages((prev) => [...prev, fallbackMessage]);
    } finally {
      setLoading(false);
    }
  };

  const [tutorTab, setTutorTab] = useState<"chat" | "guiado">("chat");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get("aba") === "guiado") {
        setTutorTab("guiado");
      }
    }
  }, []);

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full space-y-5 pb-10`}>
      {/* Seletor Unificado: Tirar Dúvidas (Chat) vs Estudo Guiado por Tópico */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-inline-flex p-1 rounded-3 bg-white border border-[#082446]/12 shadow-sm">
          <button
            type="button"
            onClick={() => setTutorTab("chat")}
            className={`btn btn-sm fw-bold rounded-3 px-3 py-2 d-inline-flex align-items-center gap-2 ${
              tutorTab === "chat" ? "bg-[#082446] text-white" : "btn-link text-navy text-decoration-none"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Tirar Dúvidas (Chat)</span>
          </button>
          <button
            type="button"
            onClick={() => setTutorTab("guiado")}
            className={`btn btn-sm fw-bold rounded-3 px-3 py-2 d-inline-flex align-items-center gap-2 ${
              tutorTab === "guiado" ? "bg-[#082446] text-white" : "btn-link text-navy text-decoration-none"
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>Estudo Guiado por Tópico</span>
          </button>
        </div>
      </div>

      {tutorTab === "guiado" ? (
        <EstudoGuiadoWorkbench />
      ) : (
        <div className="d-flex flex-column flex-lg-row gap-4" style={{ minHeight: "calc(100vh - 10.5rem)" }}>
      {/* Área Principal de Chat */}
      <div className="flex-grow-1 d-flex flex-column bg-white border border-navy rounded-4 overflow-hidden shadow-sm">
        {/* Header Navy & Gold com Seletor de Certame, Banca Setada e Modo Pedagógico */}
        <div className="p-3 p-sm-4 bg-navy text-cream border-bottom border-[#082446]/12">
          <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
            <div className="d-flex align-items-start gap-3">
              <div
                className="rounded-3 bg-[#082446] border border-[#082446]/12 d-flex align-items-center justify-content-center text-[#EA731A] shrink-0 mt-1"
                style={{ width: "42px", height: "42px" }}
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <h1 className="h5 fw-extrabold text-cream mb-0">
                    Tutor Virtual
                  </h1>
                  <span
                    className="badge rounded-pill fw-extrabold"
                    style={{ backgroundColor: "#EA731A", color: "#FFFFFF" }}
                    data-tutor-context-mode={contextMode}
                    data-active-exam-id={currentExam?.id || ""}
                    data-active-position-id={activePositionForTutor?.id || ""}
                  >
                    {contextMode === "free_mode"
                      ? "Modo livre"
                      : contextMode === "tutor_local"
                        ? "Seleção apenas nesta conversa do Tutor"
                        : "Contexto ativo do concurso"}
                  </span>
                  {currentExam && (
                    <span className="badge rounded-pill bg-white text-navy fw-bold">
                      {currentBoard}
                    </span>
                  )}
                </div>
                <p className="small text-cream opacity-80 mb-0 mt-0.5">
                  Tire qualquer dúvida da matéria com explicações passo a passo baseadas nas suas apostilas e no estilo da banca
                </p>
              </div>
            </div>

            {/* Seletor de Modo de Estudo */}
            <div className="d-flex align-items-center gap-2 align-self-start align-self-md-center">
              <span className="small text-[#EA731A]-light fw-bold">Modo:</span>
              <select aria-label="Selecionar opção"
                value={studyMode}
                onChange={(e) => setStudyMode(e.target.value as any)}
                className="form-select form-select-sm bg-[#082446] text-white border-[#082446]/12 fw-semibold"
                style={{ width: "auto" }}
              >
                <option value="iniciante">Didático (Iniciante)</option>
                <option value="intermediario">Padrão de Prova ({currentBoard})</option>
                <option value="avancado">Aprofundado (Doutrina & Leis)</option>
                <option value="revisao">Revisão Rápida (Direto ao Ponto)</option>
              </select>
            </div>
          </div>

          {/* Barra de Seleção de Certame e Disciplina */}
          <div className="row g-2 mt-3 pt-3 border-top border-secondary border-opacity-25">
            <div className="col-12 col-md-7">
              {activeContext?.position && (
                <div className="mb-2 d-flex align-items-center gap-2">
                  <span className="badge bg-[#EA731A] text-navy fw-bold px-2.5 py-1 rounded-pill small">
                    🎯 Cargo Ativo: {activeContext.position.title}
                  </span>
                  {activeContext.position.salary_raw && (
                    <span className="badge bg-[#082446] text-[#EA731A] fw-semibold px-2 py-1 rounded-pill small">
                      {activeContext.position.salary_raw}
                    </span>
                  )}
                </div>
              )}
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-[#082446] text-[#EA731A] border-[#082446]/12 fw-bold">
                  <GraduationCap className="w-4 h-4 me-1.5" />
                  Concurso:
                </span>
                <select aria-label="Selecionar opção"
                  value={selectedExamId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLocalOverrideExamId(val && val !== activeContext?.exam?.id ? val : "");
                    setSelectedExamId(val);
                    setSelectedDisciplineId("");
                  }}
                  className="form-select bg-white text-navy fw-bold border-[#082446]/12"
                >
                  <option value="">Modo livre (sem concurso selecionado)</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title} • {ex.board_name && !/^banca\s+n[aã]o\s+informada$/i.test(ex.board_name) ? `Banca ${ex.board_name}` : "Banca não informada"} ({ex.year})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="col-12 col-md-5">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-[#082446] text-[#EA731A] border-[#082446]/12 fw-bold">
                  Matéria:
                </span>
                <select aria-label="Selecionar opção"
                  value={selectedDisciplineId}
                  onChange={(e) => setSelectedDisciplineId(e.target.value)}
                  className="form-select bg-white text-charcoal border-[#082446]/12"
                >
                  <option value="">Todas as disciplinas do concurso</option>
                  {currentExam?.disciplines?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} (Peso {d.weight})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Histórico de Mensagens */}
        <div className="flex-grow-1 overflow-y-auto p-4 space-y-4" style={{ maxHeight: "520px" }}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`d-flex gap-3 ${msg.sender === "user" ? "justify-content-end" : "justify-content-start"}`}
            >
              {msg.sender === "tutor" && (
                <div
                  className="rounded-3 bg-navy text-[#EA731A] d-flex align-items-center justify-content-center shrink-0 mt-1 shadow-sm"
                  style={{ width: "34px", height: "34px" }}
                >
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`rounded-4 p-3.5 p-sm-4 ${
                  msg.sender === "user"
                    ? "bg-navy text-cream border border-[#082446]/12"
                    : "bg-cream text-charcoal border border-navy"
                }`}
                style={{ maxWidth: "780px" }}
              >
                {msg.sender === "user" ? (
                  <p className="text-sm mb-0 whitespace-pre-line">{msg.text}</p>
                ) : (
                  <FormattedTutorResponse content={msg.text} />
                )}

                {/* Fontes e Citações Clicáveis */}
                {msg.retrievedChunks && msg.retrievedChunks.length > 0 && (
                  <div className="mt-3 pt-2.5 border-top border-secondary border-opacity-25">
                    <div className="d-flex align-items-center gap-1.5 mb-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald" />
                      <span className="fw-bold text-uppercase text-[#1CA45D]" style={{ fontSize: "10px" }}>
                        Fontes Documentais Verificadas (Clique para inspecionar a página):
                      </span>
                    </div>
                    <div className="d-flex flex-wrap gap-1.5">
                      {msg.retrievedChunks.map((chunk, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveChunk(chunk)}
                          className="btn btn-sm bg-white border border-[#082446]/12 text-navy d-inline-flex align-items-center gap-1 py-1 px-2.5 rounded-pill small fw-semibold shadow-sm"
                          style={{ fontSize: "11px" }}
                        >
                          <BookOpen className="w-3 h-3 text-[#1CA45D]" />
                          <span>
                            {chunk.title} (Pág. {chunk.page})
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {msg.sender === "user" && (
                <div
                  className="rounded-3 bg-[#082446] text-white d-flex align-items-center justify-content-center shrink-0 mt-1"
                  style={{ width: "34px", height: "34px" }}
                >
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="d-flex gap-3">
              <div
                className="rounded-3 bg-navy text-[#EA731A] d-flex align-items-center justify-content-center shrink-0"
                style={{ width: "34px", height: "34px" }}
              >
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-cream border border-[#082446]/12 rounded-4 p-3 text-xs text-navy fw-semibold d-flex align-items-center gap-2">
                <span className="spinner-border spinner-border-sm text-navy" />
                <span>
                  {contextMode === "free_mode" || !currentExam?.title
                    ? "Consultando o Tutor em modo livre..."
                    : `Consultando materiais de ${currentExam.title} (${currentBoard})...`}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sugestões Rápidas Calibradas para a Banca Setada */}
        {messages.length <= 2 && (
          <div className="px-4 pb-3 bg-cream bg-opacity-50 border-top pt-3">
            <p className="text-xs fw-bold text-navy mb-2">
              {contextMode === "free_mode" || !currentExam?.title ? (
                <>Sugestões gerais (Modo livre — sem concurso ativo):</>
              ) : (
                <>Sugestões calibradas para <span className="text-navy text-decoration-underline">{currentExam.title}</span> ({currentBoard}):</>
              )}
            </p>
            <div className="row g-2">
              {starterQuestions.map((q, i) => (
                <div className="col-12 col-md-6" key={i}>
                  <button
                    type="button"
                    onClick={() => handleSendMessage(q)}
                    className="w-100 text-start p-2.5 rounded-3 border border-navy bg-white hover:bg-cream text-xs text-charcoal fw-medium d-flex align-items-center justify-content-between gap-2 transition-all shadow-sm"
                  >
                    <span className="text-truncate">{q}</span>
                    <ChevronRight className="w-4 h-4 text-[#EA731A]-deep shrink-0" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Input de Envio */}
        <div className="p-3 p-sm-4 border-top bg-white">
          <div className="d-flex flex-wrap gap-1.5 mb-2">
            {(contextMode === 'free_mode' ? freeModeChips : examModeChips).map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => setInputQuery(chip)}
                className="btn btn-sm btn-outline-secondary rounded-pill py-0.5 px-2.5"
                style={{ fontSize: "11px" }}
              >
                ✨ {chip}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="d-flex gap-2"
          >
            <button
              type="button"
              onClick={handleToggleVoice}
              title={isListening ? "Ouvindo... clique para parar" : "Falar a pergunta (Voz pt-BR)"}
              className={`btn btn-sm rounded-3 px-2.5 d-inline-flex align-items-center justify-content-center ${
                isListening ? "btn-danger text-white" : "btn-outline-secondary text-navy"
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <Input
              type="text"
              placeholder={
                contextMode === "free_mode" || !currentExam?.title
                  ? "Modo livre: pergunte sobre qualquer tema de concursos..."
                  : `Pergunte ao Tutor sobre ${currentExam.title} (${currentBoard})...`
              }
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              disabled={loading}
              className="flex-grow-1"
            />
            <Button type="submit" disabled={loading || !inputQuery.trim()} className="gap-2 px-4">
              <Send className="w-4 h-4 text-[#EA731A]" />
              <span>Enviar</span>
            </Button>
          </form>
        </div>
      </div>

      {/* Painel Lateral de Evidências RAG / Citações */}
      {activeChunk && (
        <div className="bg-white border border-[#082446]/12 rounded-4 p-4 shadow-md d-flex flex-column space-y-3" style={{ width: "min(340px, 100%)" }}>
          <div className="d-flex align-items-center justify-content-between pb-2 border-bottom">
            <h3 className="fw-extrabold text-sm text-navy d-flex align-items-center gap-2 mb-0">
              <FileText className="w-4 h-4 text-[#1CA45D]" />
              Trecho Original da Apostila
            </h3>
            <button
              type="button"
              onClick={() => setActiveChunk(null)}
              className="btn btn-sm btn-link text-secondary p-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <p className="text-xs fw-bold text-navy mb-0.5">{activeChunk.title}</p>
            <div className="text-xs text-secondary">
              <span>Página: {activeChunk.page}</span>
              {activeChunk.chapter && <span> • {activeChunk.chapter}</span>}
            </div>
          </div>

          <div
            className="flex-grow-1 overflow-y-auto bg-cream p-3 rounded-3 border border-navy text-xs leading-relaxed text-charcoal font-monospace"
            style={{ maxHeight: "420px" }}
          >
            {activeChunk.text}
          </div>

          <div className="small text-[#1CA45D] fw-semibold d-flex align-items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald" />
            Fonte verificada no seu acervo
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
}
