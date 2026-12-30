"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  PenTool,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { AiDisclaimerBanner } from "@/components/legal/ai-disclaimer-banner";
import { subscriberStyles } from "@/components/subscriber";

interface EssayTopicSuggestion {
  title: string;
  command: string;
  aspects: string[];
}

interface EssayRecord {
  id: string;
  board_name: string;
  topic_title: string;
  essay_text: string;
  word_count: number;
  estimated_lines: number;
  total_score: number;
  criteria_scores: {
    dominio_tema: number;
    estrutura_dissertativa: number;
    coesao_coerencia: number;
    norma_culta: number;
  };
  strengths: string[];
  improvements: string[];
  rewritten_excerpt?: string | null;
  general_feedback: string;
  created_at: string;
}

const BOARDS = ["Cebraspe", "FGV", "FCC", "VUNESP", "AOCP", "IBFC", "Geral"];

const CRITERIA_LABELS: Record<string, string> = {
  dominio_tema: "Domínio do Tema & Fundamentação",
  estrutura_dissertativa: "Estrutura & Progressão",
  coesao_coerencia: "Coesão & Coerência",
  norma_culta: "Norma Culta & Gramática",
};

export default function RedacaoPage() {
  const [boardName, setBoardName] = useState("Cebraspe");
  const [area, setArea] = useState("Administração Pública e Atualidades");
  const [topicTitle, setTopicTitle] = useState("");
  const [essayText, setEssayText] = useState("");
  const [suggestions, setSuggestions] = useState<EssayTopicSuggestion[]>([]);
  const [history, setHistory] = useState<EssayRecord[]>([]);
  const [selectedEssay, setSelectedEssay] = useState<EssayRecord | null>(null);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wordCount = essayText.trim() ? essayText.trim().split(/\s+/).length : 0;
  const estimatedLines = wordCount > 0 ? Math.ceil(wordCount / 11) : 0;

  useEffect(() => {
    fetchApi<EssayRecord[]>("/essays").then(setHistory).catch(() => {});
  }, []);

  async function handleSuggestTopics() {
    setErrorMsg(null);
    setLoadingTopics(true);
    try {
      const data = await fetchApi<EssayTopicSuggestion[]>("/essays/suggest-topics", {
        method: "POST",
        body: JSON.stringify({ board_name: boardName, area }),
      });
      setSuggestions(data);
    } catch (err: any) {
      setErrorMsg(err?.message || "Não foi possível gerar temas agora.");
    } finally {
      setLoadingTopics(false);
    }
  }

  async function handleEvaluate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (topicTitle.trim().length < 5) {
      setErrorMsg("Informe um tema com pelo menos 5 caracteres.");
      return;
    }
    if (essayText.trim().length < 80) {
      setErrorMsg("Escreva pelo menos 80 caracteres para receber uma correção completa.");
      return;
    }
    setEvaluating(true);
    try {
      const result = await fetchApi<EssayRecord>("/essays/evaluate", {
        method: "POST",
        body: JSON.stringify({
          board_name: boardName,
          topic_title: topicTitle,
          essay_text: essayText,
        }),
      });
      setSelectedEssay(result);
      setHistory((prev) => [result, ...prev]);
    } catch (err: any) {
      setErrorMsg(err?.message || "Erro ao corrigir redação.");
    } finally {
      setEvaluating(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetchApi(`/essays/${id}`, { method: "DELETE" });
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (selectedEssay?.id === id) setSelectedEssay(null);
    } catch (err: any) {
      setErrorMsg(err?.message || "Erro ao excluir redação.");
    }
  }

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full px-0 pb-10 space-y-5`}>
      <div className="rounded-2xl bg-white border border-[#082446]/10 px-5 py-5 sm:px-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)] d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.08em] bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25 px-3 py-2 mb-2">
            <PenTool className="w-3.5 h-3.5 me-1 d-inline" /> PROVAS DISCURSIVAS &amp; REDAÇÃO IA
          </span>
          <h1 className="h3 fw-extrabold text-navy mb-1">Redação e Discursivas</h1>
          <p className="text-secondary small mb-0">
            Pratique discursivas no padrão da sua banca e receba correção detalhada em 4 critérios oficiais (0 a 100 pts).
          </p>
        </div>
      </div>

      <AiDisclaimerBanner />

      {errorMsg && (
        <div className="alert alert-danger d-flex align-items-center gap-2 rounded-3 mb-4">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="row g-4">
        <div className="col-12 col-xl-8">
          <div className="card bg-white border border-navy rounded-4 shadow-sm p-4 mb-4">
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-bold text-navy">Banca Examinadora</label>
                <select aria-label="Selecionar opção" value={boardName} onChange={(e) => setBoardName(e.target.value)} className="form-select rounded-3">
                  {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div className="col-12 col-md-5">
                <label className="form-label small fw-bold text-navy">Área / Disciplina para Sugestão</label>
                <input type="text" value={area} onChange={(e) => setArea(e.target.value)} className="form-control rounded-3" />
              </div>
              <div className="col-12 col-md-3 d-flex align-items-end">
                <button type="button" onClick={handleSuggestTopics} disabled={loadingTopics} className="btn btn-outline-dark w-100 rounded-3 fw-bold d-flex align-items-center justify-content-center gap-2">
                  {loadingTopics ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#EA731A]-deep" />}
                  <span>Sugerir Temas</span>
                </button>
              </div>
            </div>

            {suggestions.length > 0 && (
              <div className="bg-cream border border-[#EA731A]/35 rounded-3 p-3 mb-3">
                <div className="small fw-bold text-navy mb-2">Propostas sugeridas para {boardName} (clique para usar):</div>
                <div className="d-flex flex-column gap-2">
                  {suggestions.map((s, idx) => (
                    <button key={idx} type="button" onClick={() => setTopicTitle(s.title)} className="text-start btn btn-light border rounded-3 p-2.5">
                      <div className="fw-bold text-navy small">{s.title}</div>
                      <div className="text-secondary" style={{ fontSize: "12px" }}>{s.command}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleEvaluate}>
              <div className="mb-3">
                <label className="form-label small fw-bold text-navy">Tema da Redação / Estudo de Caso</label>
                <input type="text" value={topicTitle} onChange={(e) => setTopicTitle(e.target.value)} className="form-control rounded-3" placeholder="Digite o tema proposto ou escolha uma sugestão acima..." required />
              </div>
              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label small fw-bold text-navy mb-0">Seu Texto Dissertativo</label>
                  <div className="small text-secondary">
                    <strong>{wordCount}</strong> palavras ·{" "}
                    <span className={estimatedLines > 30 ? "text-danger fw-bold" : "text-[#1CA45D] fw-semibold"}>~{estimatedLines}/30 linhas</span>
                  </div>
                </div>
                <textarea rows={12} value={essayText} onChange={(e) => setEssayText(e.target.value)} className="form-control rounded-3" placeholder="Desenvolva introdução, argumentação fundamentada e conclusão..." required />
              </div>
              <button type="submit" disabled={evaluating} className="btn btn-navy px-4 py-2.5 rounded-3 fw-bold d-inline-flex align-items-center gap-2 shadow-sm">
                {evaluating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4 text-[#EA731A]" />}
                <span>{evaluating ? "Corrigindo no padrão da banca..." : "Corrigir Redação com IA"}</span>
              </button>
            </form>
          </div>

          {selectedEssay && (
            <div className="card bg-white border-2 border-[#EA731A]/35 rounded-4 shadow-sm p-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 border-bottom pb-3 mb-4">
                <div>
                  <span className="badge bg-[#082446] text-white mb-1">{selectedEssay.board_name}</span>
                  <h2 className="h5 fw-extrabold text-navy mb-0">{selectedEssay.topic_title}</h2>
                </div>
                <div className="text-center bg-navy text-[#EA731A] rounded-4 px-4 py-2 border border-[#EA731A]/35">
                  <div style={{ fontSize: "11px" }} className="text-cream text-uppercase">Nota Global</div>
                  <div className="h3 fw-extrabold mb-0">{selectedEssay.total_score}<span className="fs-6 text-cream">/100</span></div>
                </div>
              </div>

              <div className="row g-3 mb-4">
                {Object.entries(selectedEssay.criteria_scores || {}).map(([key, score]) => (
                  <div className="col-12 col-md-6" key={key}>
                    <div className="p-3 bg-cream rounded-3 border">
                      <div className="d-flex justify-content-between small fw-bold text-navy mb-1">
                        <span>{CRITERIA_LABELS[key] || key}</span>
                        <span>{score}/25</span>
                      </div>
                      <div className="progress" style={{ height: "8px" }}>
                        <div className="progress-bar bg-[#082446]" style={{ width: `${Math.min(100, (Number(score) / 25) * 100)}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="row g-3 mb-4">
                <div className="col-12 col-md-6">
                  <div className="p-3 rounded-3 border border-success bg-success bg-opacity-10 h-100">
                    <div className="fw-bold text-[#1CA45D] small mb-2 d-flex align-items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Pontos Fortes
                    </div>
                    <ul className="small mb-0 ps-3">
                      {(selectedEssay.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                </div>
                <div className="col-12 col-md-6">
                  <div className="p-3 rounded-3 border border-warning bg-warning bg-opacity-10 h-100">
                    <div className="fw-bold text-navy small mb-2 d-flex align-items-center gap-1">
                      <AlertCircle className="w-4 h-4 text-[#EA731A]-deep" /> Pontos de Melhoria
                    </div>
                    <ul className="small mb-0 ps-3">
                      {(selectedEssay.improvements || []).map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                </div>
              </div>

              {selectedEssay.rewritten_excerpt && (
                <div className="p-3 bg-cream border-start border-4 border-[#EA731A]/35 rounded-3 mb-3">
                  <div className="small fw-bold text-navy mb-1">Sugestão de Reescrita Aprimorada</div>
                  <p className="small mb-0 text-charcoal fst-italic">{selectedEssay.rewritten_excerpt}</p>
                </div>
              )}

              <div>
                <div className="small fw-bold text-navy mb-1">Parecer Técnico Consolidado</div>
                <p className="small text-secondary mb-0" style={{ whiteSpace: "pre-line" }}>{selectedEssay.general_feedback}</p>
              </div>
            </div>
          )}
        </div>

        <div className="col-12 col-xl-4">
          <div className="card bg-white border border-navy rounded-4 shadow-sm p-4">
            <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#EA731A]-deep" /> Histórico de Redações ({history.length})
            </h2>
            {history.length === 0 ? (
              <p className="small text-secondary mb-0">Nenhuma redação corrigida ainda. Escreva sua primeira discursiva ao lado!</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {history.map((item) => (
                  <div key={item.id} className={`p-3 rounded-3 border ${selectedEssay?.id === item.id ? "border-[#EA731A]/35 bg-cream" : "border-light bg-light"}`} onClick={() => setSelectedEssay(item)} style={{ cursor: "pointer" }}>
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div className="fw-bold text-navy small">{item.topic_title}</div>
                      <span className="badge bg-navy text-[#EA731A]">{item.total_score}/100</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mt-2">
                      <span className="text-secondary" style={{ fontSize: "11px" }}>{item.board_name} · ~{item.estimated_lines} linhas</span>
                      <button type="button" onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }} className="btn btn-sm btn-link text-danger p-0" title="Excluir redação">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
