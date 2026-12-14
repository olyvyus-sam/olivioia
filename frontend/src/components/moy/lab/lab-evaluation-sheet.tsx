"use client";

import React, { useEffect, useState } from "react";
import { Download, RotateCcw, Save } from "lucide-react";
import { LabProposalId, MOY_LAB_PROPOSALS } from "./lab-shared";

/**
 * Ficha de Avaliação do Proprietário — Laboratório MOY 06-C.3.1 (Seção 24)
 * - 12 critérios obrigatórios (notas 1 a 5 por proposta C, D, E, F).
 * - Preferências separadas por elemento (cabeçalho, tipografia, fundo, gráfico, botões, movimento, mobile, descartes).
 * - Salva localmente em localStorage e exporta em JSON ou Markdown.
 * - Nenhuma pré-seleção de vencedor; nenhum envio a serviços externos.
 */

export const LAB_EVAL_STORAGE_KEY = "moy-lab-06c31-evaluation-v1";

export const LAB_EVAL_QUESTIONS = [
  { id: "q01", text: "1. Qual proposta considero mais bonita?" },
  { id: "q02", text: "2. Qual transmite maior confiança?" },
  { id: "q03", text: "3. Qual parece mais profissional?" },
  { id: "q04", text: "4. Qual parece uma plataforma de maior valor?" },
  { id: "q05", text: "5. Qual apresenta maior personalidade?" },
  { id: "q06", text: "6. Qual explica melhor o produto?" },
  { id: "q07", text: "7. Qual me dá mais vontade de experimentar?" },
  { id: "q08", text: "8. Qual possui a melhor apresentação mobile?" },
  { id: "q09", text: "9. Qual possui a melhor apresentação do logotipo?" },
  { id: "q10", text: "10. Qual possui a melhor tipografia?" },
  { id: "q11", text: "11. Qual possui as melhores animações?" },
  { id: "q12", text: "12. Qual eu gostaria de utilizar diariamente?" },
] as const;

export const LAB_PREFERENCE_FIELDS = [
  { id: "cabecalho", label: "Cabeçalho preferido" },
  { id: "tipografia", label: "Tipografia preferida" },
  { id: "fundo", label: "Fundo preferido" },
  { id: "grafico", label: "Elemento gráfico preferido" },
  { id: "botoes", label: "Botões preferidos" },
  { id: "movimento", label: "Movimento preferido" },
  { id: "mobile", label: "Composição mobile preferida" },
] as const;

export interface LabEvaluationData {
  scores: Record<LabProposalId, Record<string, number>>;
  preferences: Record<string, string>;
  discardedElements: string;
  notes: string;
  updatedAt: string | null;
}

export function createEmptyEvaluation(): LabEvaluationData {
  return {
    scores: { c: {}, d: {}, e: {}, f: {} },
    preferences: {
      cabecalho: "",
      tipografia: "",
      fundo: "",
      grafico: "",
      botoes: "",
      movimento: "",
      mobile: "",
    },
    discardedElements: "",
    notes: "",
    updatedAt: null,
  };
}

export function buildLabEvaluationMarkdown(data: LabEvaluationData): string {
  const lines: string[] = [
    "# Avaliação do Proprietário — Laboratório MOY 06-C.3.1",
    "",
    `Atualizado em: ${data.updatedAt ?? "não salvo"}`,
    "",
    "## Notas por Critério (1 a 5)",
    "",
    "| Critério | C (Controle) | D (Editorial) | E (Motion) | F (Immersive) |",
    "| :--- | :---: | :---: | :---: | :---: |",
  ];
  for (const q of LAB_EVAL_QUESTIONS) {
    const sc = (p: LabProposalId) => data.scores[p]?.[q.id] ?? "—";
    lines.push(`| ${q.text} | ${sc("c")} | ${sc("d")} | ${sc("e")} | ${sc("f")} |`);
  }
  lines.push("", "## Preferências por Elemento", "");
  for (const f of LAB_PREFERENCE_FIELDS) {
    lines.push(`- **${f.label}:** ${data.preferences[f.id] || "não informado"}`);
  }
  lines.push(
    `- **Elementos que devem ser descartados:** ${data.discardedElements || "nenhum informado"}`,
    "",
    "## Observações Livres",
    "",
    data.notes || "_Sem observações registradas._",
    ""
  );
  return lines.join("\n");
}

function triggerLocalDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function MoyLabEvaluationSheet() {
  const [data, setData] = useState<LabEvaluationData>(createEmptyEvaluation);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAB_EVAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LabEvaluationData;
        if (parsed && parsed.scores) setData(parsed);
      }
    } catch {
      // ignora estado inválido local
    }
  }, []);

  const setScore = (proposal: LabProposalId, qId: string, value: number) => {
    setData((prev) => ({
      ...prev,
      scores: {
        ...prev.scores,
        [proposal]: { ...prev.scores[proposal], [qId]: value },
      },
    }));
  };

  const handleSave = () => {
    const stamped: LabEvaluationData = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    setData(stamped);
    try {
      window.localStorage.setItem(LAB_EVAL_STORAGE_KEY, JSON.stringify(stamped));
      setStatusMsg("Avaliação salva localmente neste navegador.");
    } catch {
      setStatusMsg("Não foi possível salvar no armazenamento local deste navegador.");
    }
  };

  const handleReset = () => {
    const empty = createEmptyEvaluation();
    setData(empty);
    try {
      window.localStorage.removeItem(LAB_EVAL_STORAGE_KEY);
    } catch {}
    setStatusMsg("Ficha limpa.");
  };

  const proposals: LabProposalId[] = ["c", "d", "e", "f"];

  return (
    <section
      id="lab-evaluation-sheet"
      aria-labelledby="lab-eval-heading"
      className="mx-auto max-w-[1380px] rounded-2xl border border-[#D8D1C0] bg-[#FAF8F2] p-5 text-[#082446] shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD6C5] pb-4">
        <div>
          <h2 id="lab-eval-heading" className="text-xl font-extrabold moy-font-display">
            Ficha de Avaliação do Proprietário
          </h2>
          <p className="mt-1 text-sm text-[#43556B]">
            Atribua notas de 1 a 5 e registre suas preferências. Os dados ficam salvos apenas neste
            navegador.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EA731A] px-4 text-xs font-extrabold text-[#082446]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Salvar localmente</span>
          </button>
          <button
            type="button"
            onClick={() =>
              triggerLocalDownload(
                "moy-06c31-avaliacao.json",
                JSON.stringify(data, null, 2),
                "application/json"
              )
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#082446]/30 bg-white px-3.5 text-xs font-bold text-[#082446]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar JSON</span>
          </button>
          <button
            type="button"
            onClick={() =>
              triggerLocalDownload(
                "moy-06c31-avaliacao.md",
                buildLabEvaluationMarkdown(data),
                "text/markdown"
              )
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#082446]/30 bg-white px-3.5 text-xs font-bold text-[#082446]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar Markdown</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#43556B] hover:text-[#082446]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpar</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border-l-4 border-[#EA731A] bg-white px-4 py-2.5 text-xs font-semibold text-[#082446]"
        >
          {statusMsg}
        </div>
      )}

      {/* Tabela dos 12 critérios obrigatórios */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#DDD6C5] text-xs uppercase tracking-wider text-[#43556B]">
              <th className="py-2.5 pr-4">Critério (1 a 5)</th>
              {proposals.map((p) => (
                <th key={p} className="px-2 py-2.5 text-center">
                  {MOY_LAB_PROPOSALS[p].shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {LAB_EVAL_QUESTIONS.map((q) => (
              <tr key={q.id} className="border-b border-[#ECE6D8]">
                <td className="py-2.5 pr-4 font-medium text-[#082446]">{q.text}</td>
                {proposals.map((p) => {
                  const val = data.scores[p]?.[q.id] ?? 0;
                  return (
                    <td key={p} className="px-2 py-2 text-center">
                      <select
                        aria-label={`${q.text} — ${MOY_LAB_PROPOSALS[p].shortName}`}
                        value={val === 0 ? "" : String(val)}
                        onChange={(e) => setScore(p, q.id, Number(e.target.value))}
                        className="min-h-[44px] w-16 rounded-lg border border-[#C9C0AD] bg-white px-2 text-center text-sm font-bold text-[#082446]"
                      >
                        <option value="">—</option>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Preferências separadas por elemento */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LAB_PREFERENCE_FIELDS.map((field) => (
          <label key={field.id} className="flex flex-col gap-1.5 text-xs font-bold text-[#082446]">
            <span>{field.label}</span>
            <select
              value={data.preferences[field.id] ?? ""}
              onChange={(e) =>
                setData((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, [field.id]: e.target.value },
                }))
              }
              className="min-h-[44px] rounded-xl border border-[#C9C0AD] bg-white px-3 text-sm font-medium text-[#082446]"
            >
              <option value="">Selecionar proposta...</option>
              {proposals.map((p) => (
                <option key={p} value={MOY_LAB_PROPOSALS[p].shortName}>
                  {MOY_LAB_PROPOSALS[p].shortName}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-xs font-bold text-[#082446]">
          <span>Elementos que devem ser descartados</span>
          <textarea
            rows={3}
            value={data.discardedElements}
            onChange={(e) => setData((prev) => ({ ...prev, discardedElements: e.target.value }))}
            placeholder="Ex.: detalhes de fundo, espaçamento ou algum elemento visual que prefira remover..."
            className="rounded-xl border border-[#C9C0AD] bg-white p-3 text-sm font-normal text-[#082446]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-bold text-[#082446]">
          <span>Observações livres</span>
          <textarea
            rows={3}
            value={data.notes}
            onChange={(e) => setData((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="Anote impressões gerais ou combinações desejadas para a próxima etapa..."
            className="rounded-xl border border-[#C9C0AD] bg-white p-3 text-sm font-normal text-[#082446]"
          />
        </label>
      </div>
    </section>
  );
}
