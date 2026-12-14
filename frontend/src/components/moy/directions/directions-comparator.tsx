"use client";

import Link from "next/link";
import React, { useState } from "react";
import { Columns2, Eye, EyeOff, ClipboardCheck, ExternalLink } from "lucide-react";
import { MoyProposalAEditorial } from "./proposal-a-editorial";
import { MoyProposalBIntelligence } from "./proposal-b-intelligence";
import { MoyProposalCSignature } from "./proposal-c-signature";
import { MoyEvaluationSheet } from "./evaluation-sheet";
import { DirectionId, MOY_DIRECTION_META } from "./shared";
import { cn } from "@/lib/utils";

/**
 * MOY — Ambiente Privado de Comparação das Direções Visuais (Seção 17)
 * Rota: /design-system/direcoes
 * - Alternância A, B e C em tela ampla
 * - Comparação lado a lado (A × B, A × C, B × C) no desktop
 * - Barra discreta ocultável (nunca inserida dentro da primeira dobra)
 * - Alternância de larguras representativas de viewport
 * - Links diretos /a, /b, /c + Ficha de avaliação
 */

type CompareMode = "single" | "ab" | "ac" | "bc";
type ViewportPreset = "full" | "1366" | "768" | "390";

export function MoyDirectionsComparator() {
  const [mode, setMode] = useState<CompareMode>("single");
  const [activeDir, setActiveDir] = useState<DirectionId>("a");
  const [viewportPreset, setViewportPreset] = useState<ViewportPreset>("full");
  const [barHidden, setBarHidden] = useState(false);
  const [showEvaluation, setShowEvaluation] = useState(false);

  const pairMap: Record<Exclude<CompareMode, "single">, [DirectionId, DirectionId]> = {
    ab: ["a", "b"],
    ac: ["a", "c"],
    bc: ["b", "c"],
  };

  const maxWidthStyle: Record<ViewportPreset, string> = {
    full: "100%",
    "1366": "1366px",
    "768": "768px",
    "390": "390px",
  };

  return (
    <div className="moy-ds min-h-screen bg-[var(--moy-ivory-200)]">
      <div className="border-b border-white/10 bg-[var(--moy-navy)] px-4 py-2.5 text-[var(--moy-ivory)]" data-surface="dark">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold sm:text-sm">
            Etapa 06-C.3: <strong className="text-[var(--moy-orange)]">MOY Signature Consolidada</strong> com nova assinatura moy.ia, Fluxo Inteligente e Plano Diário.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/design-system/direcoes/signature"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-xs)] bg-[var(--moy-orange)] px-3.5 text-xs font-extrabold text-[var(--moy-navy)] hover:opacity-95"
            >
              Abrir MOY Signature Consolidada
            </Link>
            <Link
              href="/design-system/direcoes/signature?compare=c"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-xs)] border border-white/30 px-3.5 text-xs font-semibold text-[var(--moy-ivory)] hover:bg-white/10"
            >
              Comparar C Original × Consolidada
            </Link>
          </div>
        </div>
      </div>
      {/* Barra discreta ocultável fora da primeira dobra */}
      {barHidden ? (
        <div className="fixed bottom-4 right-4 z-[var(--z-toast)]">
          <button
            type="button"
            onClick={() => setBarHidden(false)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--moy-navy)] px-4 text-xs font-bold text-[var(--moy-ivory)] shadow-[var(--shadow-lg)]"
          >
            <Eye className="h-4 w-4 text-[var(--moy-orange)]" aria-hidden="true" />
            <span>Mostrar barra de avaliação</span>
          </button>
        </div>
      ) : (
        <div
          role="region"
          aria-label="Controles de comparação das direções visuais"
          className="border-b border-[var(--color-border)] bg-[#061C38] px-4 py-2.5 text-[var(--moy-ivory)]"
          data-surface="dark"
        >
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-2 text-xs font-bold uppercase tracking-wider text-[var(--moy-orange)]">
                MOY 06-C.2
              </span>
              {(["a", "b", "c"] as DirectionId[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  aria-pressed={mode === "single" && activeDir === dir}
                  onClick={() => {
                    setMode("single");
                    setActiveDir(dir);
                  }}
                  className={cn(
                    "min-h-[44px] rounded-[var(--radius-xs)] px-3 text-xs font-bold transition-colors",
                    mode === "single" && activeDir === dir
                      ? "bg-[var(--moy-orange)] text-[var(--moy-navy)]"
                      : "bg-white/10 text-[var(--moy-ivory)] hover:bg-white/20"
                  )}
                >
                  {MOY_DIRECTION_META[dir].code}: {MOY_DIRECTION_META[dir].name.replace("MOY ", "")}
                </button>
              ))}
            </div>

            <div className="hidden items-center gap-1.5 lg:flex">
              <Columns2 className="h-4 w-4 text-[#9FB4CE]" aria-hidden="true" />
              {(["ab", "ac", "bc"] as const).map((pair) => (
                <button
                  key={pair}
                  type="button"
                  aria-pressed={mode === pair}
                  onClick={() => setMode(pair)}
                  className={cn(
                    "min-h-[44px] rounded-[var(--radius-xs)] px-3 text-xs font-bold uppercase",
                    mode === pair
                      ? "bg-[var(--moy-ivory)] text-[var(--moy-navy)]"
                      : "border border-white/20 text-[var(--moy-ivory)] hover:bg-white/10"
                  )}
                >
                  {pair[0]} × {pair[1]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {mode === "single" && (
                <select
                  aria-label="Largura representativa de visualização"
                  value={viewportPreset}
                  onChange={(e) => setViewportPreset(e.target.value as ViewportPreset)}
                  className="min-h-[44px] rounded-[var(--radius-xs)] border border-white/25 bg-[#082446] px-2.5 text-xs font-semibold text-[var(--moy-ivory)]"
                >
                  <option value="full">Tela ampla (100%)</option>
                  <option value="1366">Notebook (1366px)</option>
                  <option value="768">Tablet (768px)</option>
                  <option value="390">Mobile (390px)</option>
                </select>
              )}

              <a
                href={MOY_DIRECTION_META[activeDir].route}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-[var(--radius-xs)] border border-white/25 px-3 text-xs font-semibold text-[var(--moy-ivory)] no-underline hover:bg-white/10"
              >
                <span>Abrir limpa</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>

              <button
                type="button"
                aria-expanded={showEvaluation}
                onClick={() => setShowEvaluation((v) => !v)}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-xs)] px-3 text-xs font-bold",
                  showEvaluation
                    ? "bg-[var(--moy-orange)] text-[var(--moy-navy)]"
                    : "border border-white/25 text-[var(--moy-ivory)] hover:bg-white/10"
                )}
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                <span>Avaliar</span>
              </button>

              <button
                type="button"
                onClick={() => setBarHidden(true)}
                aria-label="Ocultar barra de avaliação"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-[var(--radius-xs)] border border-white/25 px-2.5 text-xs font-semibold text-[var(--moy-ivory)] hover:bg-white/10"
              >
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Ocultar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Área de exibição limpa (Individual ou Lado a Lado) */}
      {mode === "single" ? (
        <div
          className="mx-auto transition-all duration-200"
          style={{ maxWidth: maxWidthStyle[viewportPreset] }}
        >
          {activeDir === "a" && <MoyProposalAEditorial />}
          {activeDir === "b" && <MoyProposalBIntelligence />}
          {activeDir === "c" && <MoyProposalCSignature />}
        </div>
      ) : (
        <div className="mx-auto max-w-[1600px] p-4">
          <p className="mb-3 text-xs font-medium text-[var(--color-text-secondary)]">
            Comparação lado a lado ({pairMap[mode][0].toUpperCase()} × {pairMap[mode][1].toUpperCase()}). Nota: esta visão comparativa não substitui a validação real nas resoluções completas individuais.
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-side-by-side={mode}>
            {pairMap[mode].map((dir) => (
              <div
                key={dir}
                className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-white shadow-[var(--shadow-md)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--moy-ivory-100)] px-3 py-2 text-xs font-bold text-[var(--moy-navy)]">
                  <span>
                    {MOY_DIRECTION_META[dir].code} — {MOY_DIRECTION_META[dir].name}
                  </span>
                  <a href={MOY_DIRECTION_META[dir].route} className="underline">
                    Tela cheia
                  </a>
                </div>
                <div className="max-h-[780px] overflow-y-auto">
                  {dir === "a" && <MoyProposalAEditorial />}
                  {dir === "b" && <MoyProposalBIntelligence />}
                  {dir === "c" && <MoyProposalCSignature />}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ficha de avaliação visual do proprietário */}
      {showEvaluation && <MoyEvaluationSheet />}
    </div>
  );
}
