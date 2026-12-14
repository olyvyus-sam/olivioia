"use client";

import React, { useEffect, useState } from "react";
import { Download, RotateCcw, FileText, FileJson } from "lucide-react";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MoyCard, MoyBadge } from "@/components/moy/data-display/moy-data-display";
import { DirectionId, MOY_DIRECTION_META } from "./shared";

/**
 * MOY — Ficha de Avaliação Visual pelo Proprietário (Seção 18)
 * Persistência exclusivamente local (localStorage), sem backend e sem envio externo.
 * Exportação em JSON e Markdown. Nenhuma pontuação automática homologa a direção.
 */

export const EVALUATION_CRITERIA = [
  { id: "primeira_impressao", label: "1. Primeira impressão" },
  { id: "sofisticacao", label: "2. Sofisticação" },
  { id: "originalidade", label: "3. Originalidade" },
  { id: "identificacao_marca", label: "4. Identificação com a marca" },
  { id: "clareza_mensagem", label: "5. Clareza da mensagem" },
  { id: "harmonia_cores", label: "6. Harmonia das cores" },
  { id: "tipografia", label: "7. Tipografia" },
  { id: "confianca", label: "8. Confiança transmitida" },
  { id: "experiencia_mobile", label: "9. Experiência mobile" },
  { id: "vontade_conhecer", label: "10. Vontade de conhecer a plataforma" },
] as const;

export interface EvaluationState {
  scores: Record<DirectionId, Record<string, number>>;
  notes: Record<DirectionId, string>;
  preferences: {
    header: string;
    composition: string;
    typography: string;
    protagonist: string;
  };
}

const STORAGE_KEY = "moy_06c2_owner_evaluation_v1";

function createEmptyEvaluation(): EvaluationState {
  const emptyScores = () =>
    Object.fromEntries(EVALUATION_CRITERIA.map((c) => [c.id, 0]));
  return {
    scores: { a: emptyScores(), b: emptyScores(), c: emptyScores() },
    notes: { a: "", b: "", c: "" },
    preferences: {
      header: "indefinido",
      composition: "indefinido",
      typography: "indefinido",
      protagonist: "indefinido",
    },
  };
}

export function buildEvaluationMarkdown(state: EvaluationState): string {
  const lines: string[] = [
    "# MOY — Avaliação Experimental das Direções Visuais (Etapa 06-C.2)",
    "",
    "> Registro experimental local do proprietário. Nenhuma pontuação automática implica homologação.",
    "",
    "## Notas por Critério (0 a 10)",
    "",
    "| Critério | Proposta A (Editorial) | Proposta B (Intelligence) | Proposta C (Signature) |",
    "| --- | --- | --- | --- |",
  ];
  for (const c of EVALUATION_CRITERIA) {
    lines.push(
      `| ${c.label} | ${state.scores.a[c.id] ?? 0} | ${state.scores.b[c.id] ?? 0} | ${state.scores.c[c.id] ?? 0} |`
    );
  }
  const sum = (d: DirectionId) =>
    EVALUATION_CRITERIA.reduce((acc, c) => acc + (state.scores[d][c.id] ?? 0), 0);
  lines.push(
    `| **Soma experimental (/100)** | **${sum("a")}** | **${sum("b")}** | **${sum("c")}** |`,
    "",
    "## Preferências Específicas",
    "",
    `- **Cabeçalho preferido:** ${state.preferences.header}`,
    `- **Composição preferida:** ${state.preferences.composition}`,
    `- **Tipografia preferida:** ${state.preferences.typography}`,
    `- **Elemento protagonista preferido:** ${state.preferences.protagonist}`,
    "",
    "## Observações",
    "",
    `- **Proposta A:** ${state.notes.a || "(sem observações)"}`,
    `- **Proposta B:** ${state.notes.b || "(sem observações)"}`,
    `- **Proposta C:** ${state.notes.c || "(sem observações)"}`,
    ""
  );
  return lines.join("\n");
}

export function MoyEvaluationSheet() {
  const [state, setState] = useState<EvaluationState>(createEmptyEvaluation);
  const [exportPreview, setExportPreview] = useState<{ format: string; content: string } | null>(
    null
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as EvaluationState;
        if (parsed?.scores?.a && parsed?.preferences) setState(parsed);
      }
    } catch {
      // ignora storage indisponível
    }
  }, []);

  const persist = (next: EvaluationState) => {
    setState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignora quota
    }
  };

  const setScore = (dir: DirectionId, critId: string, val: number) => {
    const clamped = Math.max(0, Math.min(10, Number.isNaN(val) ? 0 : val));
    persist({
      ...state,
      scores: {
        ...state.scores,
        [dir]: { ...state.scores[dir], [critId]: clamped },
      },
    });
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    setExportPreview({ format: filename, content });
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // preview continua disponível
    }
    setStatusMsg(`Exportação local gerada: ${filename}`);
  };

  const total = (dir: DirectionId) =>
    EVALUATION_CRITERIA.reduce((acc, c) => acc + (state.scores[dir][c.id] ?? 0), 0);

  return (
    <section
      id="ficha-avaliacao"
      aria-labelledby="eval-heading"
      className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8"
    >
      <MoyCard elevated className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="eval-heading" className="text-xl font-bold text-[var(--moy-navy)] moy-font-display">
                Ficha de Avaliação Visual do Proprietário
              </h2>
              <MoyBadge tone="warning">Experimental · Somente local</MoyBadge>
            </div>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Atribua notas de 0 a 10 e registre preferências específicas. Os dados ficam salvos apenas neste navegador; nenhuma pontuação automática homologa uma direção.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <MoyButton
              variant="secondary"
              size="sm"
              leftIcon={<FileJson className="h-4 w-4" />}
              onClick={() =>
                triggerDownload(
                  "moy_06c2_avaliacao.json",
                  JSON.stringify(state, null, 2),
                  "application/json"
                )
              }
            >
              Exportar JSON
            </MoyButton>
            <MoyButton
              variant="secondary"
              size="sm"
              leftIcon={<FileText className="h-4 w-4" />}
              onClick={() =>
                triggerDownload(
                  "moy_06c2_avaliacao.md",
                  buildEvaluationMarkdown(state),
                  "text/markdown"
                )
              }
            >
              Exportar Markdown
            </MoyButton>
            <MoyButton
              variant="tertiary"
              size="sm"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={() => {
                const fresh = createEmptyEvaluation();
                persist(fresh);
                setExportPreview(null);
                setStatusMsg("Avaliações locais limpas.");
              }}
            >
              Limpar avaliações
            </MoyButton>
          </div>
        </div>

        {/* Matriz de notas 0 a 10 */}
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--moy-ivory-100)]">
                <th className="px-3 py-3 font-bold text-[var(--moy-navy)]">Critério (0 a 10)</th>
                {(["a", "b", "c"] as DirectionId[]).map((dir) => (
                  <th key={dir} className="px-3 py-3 font-bold text-[var(--moy-navy)]">
                    {MOY_DIRECTION_META[dir].code} · {MOY_DIRECTION_META[dir].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {EVALUATION_CRITERIA.map((crit) => (
                <tr key={crit.id}>
                  <td className="px-3 py-2.5 font-medium text-[var(--moy-navy)]">{crit.label}</td>
                  {(["a", "b", "c"] as DirectionId[]).map((dir) => (
                    <td key={dir} className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        max={10}
                        aria-label={`${crit.label} — ${MOY_DIRECTION_META[dir].code}`}
                        value={state.scores[dir][crit.id] ?? 0}
                        onChange={(e) => setScore(dir, crit.id, parseInt(e.target.value, 10))}
                        className="min-h-[44px] w-20 rounded-[var(--radius-xs)] border border-[var(--color-border-strong)] bg-white px-3 text-center text-sm font-bold tabular-nums text-[var(--moy-navy)]"
                      />
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="bg-[var(--moy-ivory-100)] font-bold">
                <td className="px-3 py-3 text-[var(--moy-navy)]">Soma experimental (não homologa)</td>
                <td className="px-3 py-3 tabular-nums text-[var(--moy-navy)]">{total("a")} / 100</td>
                <td className="px-3 py-3 tabular-nums text-[var(--moy-navy)]">{total("b")} / 100</td>
                <td className="px-3 py-3 tabular-nums text-[var(--moy-navy)]">{total("c")} / 100</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Preferências combináveis */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: "header", label: "Cabeçalho preferido" },
            { key: "composition", label: "Composição preferida" },
            { key: "typography", label: "Tipografia preferida" },
            { key: "protagonist", label: "Elemento protagonista preferido" },
          ].map((pref) => (
            <label key={pref.key} className="flex flex-col gap-1.5 text-sm font-semibold text-[var(--moy-navy)]">
              <span>{pref.label}</span>
              <select
                value={state.preferences[pref.key as keyof EvaluationState["preferences"]]}
                onChange={(e) =>
                  persist({
                    ...state,
                    preferences: { ...state.preferences, [pref.key]: e.target.value },
                  })
                }
                className="min-h-[44px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-white px-3 text-sm text-[var(--moy-navy)]"
              >
                <option value="indefinido">Indefinido</option>
                <option value="Proposta A (Editorial)">Proposta A — Editorial</option>
                <option value="Proposta B (Intelligence)">Proposta B — Intelligence</option>
                <option value="Proposta C (Signature)">Proposta C — Signature</option>
              </select>
            </label>
          ))}
        </div>

        {/* Observações por proposta */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {(["a", "b", "c"] as DirectionId[]).map((dir) => (
            <label key={dir} className="flex flex-col gap-1.5 text-sm font-semibold text-[var(--moy-navy)]">
              <span>Observações — {MOY_DIRECTION_META[dir].code}</span>
              <textarea
                rows={3}
                value={state.notes[dir]}
                onChange={(e) =>
                  persist({
                    ...state,
                    notes: { ...state.notes, [dir]: e.target.value },
                  })
                }
                placeholder={`Registre impressões sobre ${MOY_DIRECTION_META[dir].name}...`}
                className="rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-white p-3 text-sm font-normal text-[var(--moy-navy)]"
              />
            </label>
          ))}
        </div>

        {statusMsg && (
          <div role="status" className="text-xs font-semibold text-[var(--color-success)]">
            {statusMsg}
          </div>
        )}

        {exportPreview && (
          <div className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--moy-ivory-100)] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--moy-navy)]">
              <span className="inline-flex items-center gap-1.5">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Prévia exportada ({exportPreview.format})
              </span>
              <button
                type="button"
                onClick={() => setExportPreview(null)}
                className="min-h-[36px] px-2 underline"
              >
                Ocultar prévia
              </button>
            </div>
            <pre
              data-export-preview="true"
              className="max-h-48 overflow-auto rounded bg-white p-3 font-mono text-xs text-[var(--moy-navy)]"
            >
              {exportPreview.content}
            </pre>
          </div>
        )}
      </MoyCard>
    </section>
  );
}
