"use client";
import { AlignmentBadge } from "@/components/ui/alignment-badge";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Download,
  FileCheck2,
  FileText,
  Filter,
  GraduationCap,
  Layers,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Table,
  Tag,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { fetchApi } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";
import { subscriberStyles } from "@/components/subscriber";

interface SummaryItem {
  id: string;
  title: string;
  summary_type: "completo" | "objetivo" | "topicos" | "quadro_comparativo" | "glossario" | "mapa_conceitual" | "revisao_ultima_hora";
  content_markdown: string;
  tags: string[];
  is_favorite: boolean;
  created_at: string;
  context_status?: "current" | "historical" | "personal_current" | "free_study";
}

export default function ResumosPage() {
  const [summaries, setSummaries] = useState<SummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  // Form states
  const [topicTitle, setTopicTitle] = useState("");
  const [summaryType, setSummaryType] = useState<string>("topicos");
  const { activeContext } = useStudyContext();
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const loadSummaries = async () => {
    try {
      setLoading(true);
      const data = await fetchApi<SummaryItem[]>("/summaries");
      setSummaries(data);
    } catch {
      setSummaries([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummaries();
  }, []);

  const submitGenerateSummary = async () => {
    if (!topicTitle.trim() || generating) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const payload: Record<string, any> = {
        topic_title: topicTitle.trim(),
        summary_type: summaryType,
      };
      if (activeContext?.has_active_context && activeContext.exam?.id && activeContext.position?.id) {
        payload.exam_id = activeContext.exam.id;
        payload.position_id = activeContext.position.id;
      }
      await fetchApi("/summaries/generate", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setShowGenerateModal(false);
      setTopicTitle("");
      setGenerateError(null);
      await loadSummaries();
    } catch (err: any) {
      const msg =
        err?.detail?.message ||
        err?.message ||
        "Não foi possível gerar o resumo agora. Tente novamente em instantes.";
      setGenerateError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateSummary = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitGenerateSummary();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Deseja realmente excluir este resumo?")) return;
    try {
      await fetchApi(`/summaries/${id}`, { method: "DELETE" });
      setSummaries(summaries.filter((s) => s.id !== id));
    } catch (err: any) {
      alert(err.message || "Erro ao excluir resumo.");
    }
  };

  const filteredSummaries = summaries.filter((s) => {
    if (activeFilter === "all") return true;
    return s.summary_type === activeFilter;
  });

  const getBadgeType = (type: string) => {
    const map: Record<string, { label: string; variant: "default" | "secondary" | "success" | "outline" }> = {
      quadro_comparativo: { label: "Quadro Comparativo", variant: "default" },
      topicos: { label: "Em Tópicos", variant: "secondary" },
      completo: { label: "Completo", variant: "outline" },
      mapa_conceitual: { label: "Mapa Conceitual", variant: "success" },
      revisao_ultima_hora: { label: "Véspera de Prova", variant: "default" },
    };
    return map[type] || { label: type, variant: "secondary" };
  };

  return (
    <div className={`${subscriberStyles.workspace} space-y-5 max-w-[1440px] mx-auto w-full pb-10`}>
      {/* Header */}
      <div className="rounded-2xl bg-white border border-[#082446]/10 px-5 py-5 sm:px-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-3">
            <FileText className="w-8 h-8 text-[#EA731A]" />
            Resumos Práticos
          </h1>
            <div className="mt-1"><AlignmentBadge variant="official" /></div>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Gere resumos em tópicos, tabelas comparativas e mapas conceituais baseados no seu acervo de estudos.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={loadSummaries} variant="outline" size="sm" className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </Button>
          <Button onClick={() => setShowGenerateModal(true)} className="gap-2">
            <Sparkles className="w-4 h-4 text-blue-200" />
            Gerar Resumo com IA
          </Button>
        </div>
      </div>

      {/* Filtros por Tipo de Resumo */}
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        {[
          { id: "all", label: "Todos os Resumos" },
          { id: "topicos", label: "Em Tópicos" },
          { id: "quadro_comparativo", label: "Quadros Comparativos" },
          { id: "mapa_conceitual", label: "Mapas Conceituais" },
          { id: "revisao_ultima_hora", label: "Revisão de Véspera" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setActiveFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              activeFilter === f.id
                ? "bg-blue-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Grid de Resumos */}
      {loading ? (
        <div className="py-12 text-center text-slate-500">Carregando seus resumos...</div>
      ) : filteredSummaries.length === 0 ? (
        <Card className="py-16 text-center space-y-4">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
            Nenhum resumo nesta categoria
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Gere quadros comparativos ou resumos em tópicos para fixar conceitos difíceis.
          </p>
          <Button onClick={() => setShowGenerateModal(true)} className="gap-2">
            <Sparkles className="w-4 h-4" />
            Gerar Primeiro Resumo
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSummaries.map((sum) => {
            const badgeInfo = getBadgeType(sum.summary_type);
            const contextLabel = sum.context_status === "historical"
              ? "Histórico · outro cargo/versão"
              : sum.context_status === "personal_current"
                ? "Material pessoal · contexto atual"
                : sum.context_status === "free_study"
                  ? "Estudo livre"
                  : "Conteúdo oficial atual";
            return (
              <Card key={sum.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant={badgeInfo.variant} className="text-[10px]">
                      {badgeInfo.label}
                    </Badge>
                    <span className={`text-[10px] font-semibold ${sum.context_status === "historical" ? "text-amber-800" : "text-slate-500"}`}>
                      {contextLabel}
                    </span>
                  </div>
                  <CardTitle className="text-base font-bold leading-tight line-clamp-2">
                    {sum.title}
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-4 pt-0">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 line-clamp-4 font-mono leading-relaxed">
                    {sum.content_markdown}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <Link href={`/resumos/${sum.id}`}>
                      <Button variant="outline" size="sm" className="text-xs">
                        Ler / Editar
                      </Button>
                    </Link>

                    <div className="flex items-center gap-2">
                      <a
                        href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/summaries/${sum.id}/export-pdf`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button variant="ghost" size="icon" aria-label="Baixar resumo em PDF">
                          <Printer className="w-4 h-4 text-slate-500" />
                        </Button>
                      </a>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(sum.id)}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                        aria-label="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal de Geração de Resumo */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg shadow-xl">
            <CardHeader>
              <CardTitle className="text-xl font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#EA731A]" />
                Gerar Novo Resumo com Inteligência Artificial
              </CardTitle>
              <CardDescription>
                A IA sintetizará os materiais do seu acervo no formato escolhido.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerateSummary} className="space-y-4">
                {generateError && (
                  <div
                    className="rounded-xl p-3 text-sm border"
                    style={{ backgroundColor: "#FEF2E6", borderColor: "#F5C69A", color: "#9A4306" }}
                    data-testid="summary-generate-error"
                  >
                    <p className="font-semibold mb-2">{generateError}</p>
                    <button
                      type="button"
                      onClick={() => void submitGenerateSummary()}
                      disabled={generating}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white"
                      style={{ backgroundColor: "#EA731A" }}
                    >
                      Tentar novamente
                    </button>
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Tema ou Assunto do Resumo</label>
                  <Input
                    required
                    placeholder="Ex: Ato Nulo vs Ato Anulável na Lei 9.784/99"
                    value={topicTitle}
                    onChange={(e) => setTopicTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Formato Pedagógico do Resumo</label>
                  <select
                    value={summaryType}
                    onChange={(e) => setSummaryType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="topicos">Resumo em Tópicos (Bullet Points com Palavras-Chave)</option>
                    <option value="quadro_comparativo">Quadro Comparativo (Tabela lado a lado)</option>
                    <option value="objetivo">Resumo Objetivo (Regra Geral e Aplicação)</option>
                    <option value="completo">Resumo Completo e Aprofundado (Doutrina + Vade Mecum)</option>
                    <option value="mapa_conceitual">Mapa Conceitual Estruturado</option>
                    <option value="revisao_ultima_hora">Revisão de Véspera (Mnemônicos e Prazos Fatais)</option>
                  </select>
                </div>

                <div className="flex justify-end gap-3 pt-3">
                  <Button type="button" variant="ghost" onClick={() => setShowGenerateModal(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={generating || !topicTitle.trim()}>
                    {generating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin mr-1.5" />
                        Sintetizando Fontes...
                      </>
                    ) : (
                      "Gerar Resumo"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
