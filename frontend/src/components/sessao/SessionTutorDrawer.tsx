"use client";

import styles from "./session-workspace.module.css";

import { useEffect, useRef, useState } from "react";
import { Sparkles, X, Send, Loader2, Quote } from "lucide-react";
import { fetchApi } from "@/lib/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface SessionTutorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  topicTitle: string;
  disciplineName: string;
  examId?: string | null;
  disciplineId?: string | null;
  initialPrompt?: string;
  quotedSnippet?: string | null;
  onClearQuote?: () => void;
  suggestedPrompts?: string[];
}

export function SessionTutorDrawer({
  isOpen,
  onClose,
  topicTitle,
  disciplineName,
  examId,
  disciplineId,
  initialPrompt,
  quotedSnippet,
  onClearQuote,
  suggestedPrompts = [],
}: SessionTutorDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialPrompt) {
        setInput(initialPrompt);
      } else if (!input.trim()) {
        setInput(`Tenho uma dúvida sobre ${topicTitle}: `);
      }
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 120);
    }
  }, [isOpen, initialPrompt, topicTitle]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  if (!isOpen) return null;

  const sendMessage = async (customText?: string) => {
    const rawText = (customText ?? input).trim();
    if (!rawText || loading) return;

    const fullQuery = quotedSnippet
      ? `Sobre este trecho do guia de estudo ("${quotedSnippet}"):\n\n${rawText}`
      : rawText;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: fullQuery,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    if (onClearQuote) onClearQuote();
    setLoading(true);

    try {
      const res = await fetchApi<{ answer: string }>("/rag/query", {
        method: "POST",
        body: JSON.stringify({
          query: `[Sessão de Estudo — ${disciplineName} / ${topicTitle}]\n${fullQuery}`,
          exam_id: examId || undefined,
          discipline_id: disciplineId || undefined,
          study_mode: "tutor",
          top_k: 5,
        }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.answer || "Não consegui formular a resposta agora. Tente reformular sua pergunta.",
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: `Não foi possível consultar o Tutor Virtual no momento (${err?.message || "erro de conexão"}).`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`${styles.workspace} fixed inset-0 z-50 flex justify-end`}
      style={{ backgroundColor: "rgba(15, 33, 54, 0.55)", backdropFilter: "blur(3px)" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Tutor Virtual"
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-[#E5E7EB]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-[#082446] text-[#F4F1E8]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EA731A]/20 border border-[#EA731A]/50 flex items-center justify-center text-[#EA731A]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight text-[#F4F1E8] m-0">Tutor Virtual</h2>
              <p className="text-xs text-[#F4F1E8] m-0">
                Tire dúvidas sem sair da sessão de estudo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Tutor Virtual"
            className="p-1.5 rounded-lg text-[#F4F1E8]/80 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mensagens */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F4F1E8]/40">
          {messages.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#082446]/10 text-[#082446] flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6 text-[#EA731A]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-[#082446]">Pergunte ao Tutor</h3>
                <p className="text-xs text-[#6B7280] max-w-xs mx-auto leading-relaxed">
                  Selecione um trecho do guia de estudo e clique em{" "}
                  <strong className="text-[#082446]">Perguntar ao Tutor</strong>, ou escreva sua dúvida abaixo.
                </p>
              </div>

              {suggestedPrompts.length > 0 && (
                <div className="pt-2 space-y-2 text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Sugestões rápidas
                  </p>
                  {suggestedPrompts.map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="w-full text-left text-xs px-3 py-2.5 rounded-xl bg-white border border-[#E5E7EB] hover:border-[#EA731A] hover:bg-[#F4F1E8]/60 text-[#292D32] transition"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[#082446] text-[#F4F1E8] rounded-br-sm"
                      : "bg-white border border-[#E5E7EB] text-[#292D32] rounded-bl-sm shadow-sm"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl px-4 py-3 text-xs text-[#6B7280] flex items-center gap-2 shadow-sm">
                <Loader2 className="w-4 h-4 animate-spin text-[#EA731A]" />
                Analisando o tópico e formulando explicação...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="p-4 border-t border-[#E5E7EB] bg-white space-y-2.5">
          {quotedSnippet && (
            <div className="flex items-start justify-between gap-2 px-3 py-2 rounded-lg bg-[#F4F1E8] border-l-2 border-[#EA731A] text-xs text-[#292D32]">
              <div className="flex items-start gap-1.5 min-w-0">
                <Quote className="w-3.5 h-3.5 text-[#EA731A] shrink-0 mt-0.5" />
                <span className="line-clamp-2 italic">&ldquo;{quotedSnippet}&rdquo;</span>
              </div>
              {onClearQuote && (
                <button
                  type="button"
                  onClick={onClearQuote}
                  className="text-[#6B7280] hover:text-[#082446] shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Tenho uma dúvida sobre ${topicTitle}...`}
              className="flex-1 resize-none rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-[#292D32] focus:outline-none focus:border-[#082446]"
            />
            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={loading || !input.trim()}
              className="h-10 w-10 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold flex items-center justify-center shrink-0 transition disabled:opacity-50"
              aria-label="Enviar dúvida"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
