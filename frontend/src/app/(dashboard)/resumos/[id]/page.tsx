"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Edit3,
  FileText,
  Printer,
  Save,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { fetchApi } from "@/lib/api";
import { useEntitlements } from "@/contexts/entitlements-context";
import { AudioSummaryPlayer, InteractiveMindMap, SummaryViewModeTabs } from "@/components/resumos/summary-studio-tools";

interface SummaryDetail {
  id: string;
  title: string;
  summary_type: string;
  content_markdown: string;
  sources_cited_json?: { sources: Array<{ title: string; page: number }> };
  tags: string[];
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
  context_status?: "current" | "historical" | "personal_current" | "free_study";
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  // Converte **negrito** e *itálico*
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-extrabold text-[#082446] dark:text-[#EA731A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={i} className="italic text-slate-600 dark:text-slate-300">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}

function FormattedMarkdown({ markdown }: { markdown: string }) {
  // Garante que mesmo markdown colado na mesma linha seja separado
  const normalized = (markdown || "")
    .replace(/\s+(#{1,3}\s)/g, "\n\n$1")
    .replace(/\s+(-\s+\*\*)/g, "\n$1");

  const lines = normalized.split("\n");
  const elements: React.ReactNode[] = [];
  let tableRows: string[][] = [];

  const flushTable = (keyPrefix: number) => {
    if (tableRows.length === 0) return;
    const header = tableRows[0];
    const body = tableRows.slice(1).filter((r) => !r.every((c) => /^[:\-\s]+$/.test(c)));
    elements.push(
      <div key={`tbl-${keyPrefix}`} className="overflow-x-auto my-4 rounded-xl border border-[#082446]/15">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-[#082446] text-[#F4F1E8]">
              {header.map((cell, idx) => (
                <th key={idx} className="p-3 font-bold border-b border-[#EA731A]/30">
                  {renderInlineMarkdown(cell.trim())}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {body.map((row, rIdx) => (
              <tr key={rIdx} className="even:bg-[#F4F1E8]/50 dark:even:bg-slate-900/40">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="p-3 align-top">
                    {renderInlineMarkdown(cell.trim())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableRows = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushTable(idx);
      return;
    }

    if (line.startsWith("|") && line.endsWith("|")) {
      const cells = line
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      tableRows.push(cells);
      return;
    } else {
      flushTable(idx);
    }

    if (line === "---") {
      elements.push(<hr key={idx} className="my-6 border-slate-200 dark:border-slate-800" />);
    } else if (line.startsWith("# ")) {
      elements.push(
        <h1
          key={idx}
          className="text-xl sm:text-2xl font-extrabold text-[#082446] dark:text-[#F4F1E8] pb-2 border-b border-[#EA731A]/40 mt-2 mb-4"
        >
          {renderInlineMarkdown(line.slice(2))}
        </h1>
      );
    } else if (line.startsWith("## ")) {
      elements.push(
        <h2
          key={idx}
          className="text-base sm:text-lg font-extrabold text-[#082446] dark:text-[#EA731A] mt-6 mb-2.5 flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-[#EA731A] shrink-0" />
          <span>{renderInlineMarkdown(line.slice(3))}</span>
        </h2>
      );
    } else if (line.startsWith("### ")) {
      elements.push(
        <h3 key={idx} className="text-sm sm:text-base font-bold text-[#082446] dark:text-slate-200 mt-4 mb-1.5">
          {renderInlineMarkdown(line.slice(4))}
        </h3>
      );
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      elements.push(
        <div key={idx} className="flex items-start gap-2.5 pl-2 my-1.5 leading-relaxed">
          <span className="w-1.5 h-1.5 rounded-full bg-[#EA731A] mt-2 shrink-0" />
          <div className="flex-1 text-slate-800 dark:text-slate-200">
            {renderInlineMarkdown(line.slice(2))}
          </div>
        </div>
      );
    } else {
      elements.push(
        <p key={idx} className="my-2 leading-relaxed text-slate-800 dark:text-slate-200">
          {renderInlineMarkdown(line)}
        </p>
      );
    }
  });

  flushTable(lines.length + 1);

  return <div className="space-y-1">{elements}</div>;
}

export default function ResumoDetailPage() {
  const params = useParams();
  const summaryId = params?.id as string;
  const { hasFeature, loading: entitlementsLoading, openUpgradeModal } = useEntitlements();
  const canMindMap = hasFeature("mind_maps");

  const [summary, setSummary] = useState<SummaryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [viewMode, setViewMode] = useState<"markdown" | "mindmap">("markdown");
  const [editedTitle, setEditedTitle] = useState("");
  const [editedContent, setEditedContent] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadDetail() {
      try {
        const data = await fetchApi<SummaryDetail>(`/summaries/${summaryId}`);
        setSummary(data);
        setEditedTitle(data.title);
        setEditedContent(data.content_markdown);
      } catch {
        setSummary({
          id: summaryId,
          title: "Resumo Carregado",
          summary_type: "topicos",
          content_markdown: "# Resumo não encontrado.",
          tags: [],
          is_favorite: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      } finally {
        setLoading(false);
      }
    }
    if (summaryId) loadDetail();
  }, [summaryId]);

  const handleSave = async () => {
    if (!summary) return;
    setSaving(true);
    try {
      const updated = await fetchApi<SummaryDetail>(`/summaries/${summary.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: editedTitle,
          content_markdown: editedContent,
        }),
      });
      setSummary(updated);
      setIsEditing(false);
    } catch {
      setSummary({
        ...summary,
        title: editedTitle,
        content_markdown: editedContent,
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleViewModeChange = (mode: "markdown" | "mindmap") => {
    if (mode === "mindmap" && !canMindMap) {
      if (!entitlementsLoading) openUpgradeModal({ feature: "mind_maps" });
      return;
    }
    setViewMode(mode);
  };

  const handleToggleFavorite = async () => {
    if (!summary) return;
    try {
      const updated = await fetchApi<SummaryDetail>(`/summaries/${summary.id}`, {
        method: "PUT",
        body: JSON.stringify({ is_favorite: !summary.is_favorite }),
      });
      setSummary(updated);
    } catch {
      setSummary({ ...summary, is_favorite: !summary.is_favorite });
    }
  };

  if (loading || !summary) {
    return <div className="py-20 text-center text-slate-500">Carregando resumo...</div>;
  }

  const exportUrl = `/api/v1/summaries/${summary.id}/export-pdf`;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <Link
        href="/resumos"
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#082446] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para Todos os Resumos
      </Link>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="default" className="text-[10px] uppercase">
              {summary.summary_type.replace("_", " ")}
            </Badge>
            <span className="text-xs text-slate-500">
              Criado em: {new Date(summary.created_at).toLocaleDateString("pt-BR")}
            </span>
          </div>

          {isEditing ? (
            <Input
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              className="text-xl font-bold mt-2"
            />
          ) : (
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#082446] dark:text-slate-100">
              {summary.title}
            </h1>
          )}
          <Badge variant={summary.context_status === "historical" ? "secondary" : "outline"} className="mt-2">
            {summary.context_status === "historical"
              ? "Histórico · outro cargo ou versão documental"
              : summary.context_status === "personal_current"
                ? "Material pessoal · contexto atual"
                : summary.context_status === "free_study"
                  ? "Estudo livre"
                  : "Conteúdo oficial atual"}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleToggleFavorite}
            aria-label="Favoritar"
            className={summary.is_favorite ? "text-amber-500" : "text-slate-400"}
          >
            <Star className="w-5 h-5 fill-current" />
          </Button>

          {isEditing ? (
            <Button onClick={handleSave} disabled={saving} className="gap-2 text-xs">
              <Save className="w-4 h-4" />
              {saving ? "Salvando..." : "Salvar Alterações"}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setIsEditing(true)} className="gap-2 text-xs">
              <Edit3 className="w-4 h-4" />
              Editar Conteúdo
            </Button>
          )}

          <a href={exportUrl} target="_blank" rel="noreferrer">
            <Button variant="default" className="gap-2 text-xs">
              <Printer className="w-4 h-4" />
              Imprimir / Salvar PDF
            </Button>
          </a>
        </div>
      </div>

      {isEditing ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span>Editor de Texto</span>
              <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)} className="text-xs">
                Cancelar Edição
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <textarea
              rows={22}
              value={editedContent}
              onChange={(e) => setEditedContent(e.target.value)}
              className="w-full font-mono text-xs p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-[#EA731A] leading-relaxed"
            />
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-md border border-[#082446]/10">
          <CardContent className="p-6 sm:p-8 space-y-6 text-sm leading-relaxed">
            <div className="space-y-4">
              <AudioSummaryPlayer title={summary.title} markdown={summary.content_markdown} />
              <div className="d-flex justify-content-end">
                <SummaryViewModeTabs mode={viewMode} onChange={handleViewModeChange} />
              </div>
              {viewMode === "mindmap" ? (
                canMindMap || entitlementsLoading ? (
                  <InteractiveMindMap title={summary.title} markdown={summary.content_markdown} />
                ) : (
                  <div className="rounded-4 border border-[#082446]/15 bg-[#F4F1E8] p-5 text-center space-y-3">
                    <p className="text-sm font-semibold text-[#082446]">
                      Os Mapas Mentais Interativos estão disponíveis a partir do Plano Semestral.
                    </p>
                    <Button
                      onClick={() => openUpgradeModal({ feature: "mind_maps" })}
                      className="gap-2 text-xs"
                    >
                      Desbloquear Mapas Mentais
                    </Button>
                  </div>
                )
              ) : (
                <FormattedMarkdown markdown={summary.content_markdown} />
              )}
            </div>

            {summary.sources_cited_json?.sources && summary.sources_cited_json.sources.length > 0 && (
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-bold text-[#082446] dark:text-slate-300 uppercase flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#EA731A]" />
                  Fontes Documentais Conectadas:
                </p>
                <div className="flex flex-wrap gap-2">
                  {summary.sources_cited_json.sources.map((s, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs gap-1">
                      <FileText className="w-3 h-3 text-[#EA731A]" />
                      {s.title} (Pág. {s.page})
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
