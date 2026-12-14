"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Columns2, ExternalLink, Eye, EyeOff, Monitor, Smartphone, Tablet } from "lucide-react";
import { MoySignatureConsolidated } from "@/components/moy/directions/signature-consolidated";
import { MoyProposalDEditorial } from "./proposal-d-editorial";
import { MoyProposalEMotion } from "./proposal-e-motion";
import { MoyProposalFImmersive } from "./proposal-f-immersive";
import { MoyLabEvaluationSheet } from "./lab-evaluation-sheet";
import { LabProposalId, MOY_LAB_PROPOSALS } from "./lab-shared";

/**
 * Comparador Visual Interativo — Laboratório MOY 06-C.3.1 (Seção 23)
 *
 * - Compara C (MOY Signature consolidada), D (Editorial), E (Motion) e F (Immersive).
 * - Modos: visualização individual em largura integral ou lado a lado (C×D, C×E, C×F, D×E, D×F, E×F).
 * - Informa a largura útil efetivamente medida no painel lado a lado (evitando distorção oculta).
 * - Seletor de largura representativa: Desktop, Tablet (768px) e Mobile (390px).
 * - Modo limpo para avaliação sem barra administrativa.
 */

type CompareMode = "single" | "cd" | "ce" | "cf" | "de" | "df" | "ef";
type DevicePreset = "desktop" | "tablet" | "mobile";

const PAIR_OPTIONS: ReadonlyArray<{ id: Exclude<CompareMode, "single">; label: string }> = [
  { id: "cd", label: "C × D" },
  { id: "ce", label: "C × E" },
  { id: "cf", label: "C × F" },
  { id: "de", label: "D × E" },
  { id: "df", label: "D × F" },
  { id: "ef", label: "E × F" },
];

function renderProposal(id: LabProposalId) {
  if (id === "c") return <MoySignatureConsolidated compact />;
  if (id === "d") return <MoyProposalDEditorial />;
  if (id === "e") return <MoyProposalEMotion />;
  return <MoyProposalFImmersive />;
}

export function MoyLabComparator() {
  const [mode, setMode] = useState<CompareMode>("single");
  const [activeId, setActiveId] = useState<LabProposalId>("d");
  const [device, setDevice] = useState<DevicePreset>("desktop");
  const [cleanMode, setCleanMode] = useState<boolean>(false);
  const [showEval, setShowEval] = useState<boolean>(false);
  const [panelWidthPx, setPanelWidthPx] = useState<number | null>(null);
  const leftPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateWidth = () => {
      if (leftPanelRef.current) {
        setPanelWidthPx(Math.round(leftPanelRef.current.getBoundingClientRect().width));
      }
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [mode, device, cleanMode]);

  const pairIds: [LabProposalId, LabProposalId] | null =
    mode === "single" ? null : [mode[0] as LabProposalId, mode[1] as LabProposalId];

  const deviceMaxWidth =
    device === "mobile" ? "390px" : device === "tablet" ? "768px" : "100%";

  return (
    <div data-moy-lab-comparator="true" className="min-h-screen w-full bg-[#ECE7DC] text-[#082446]">
      {cleanMode ? (
        <div className="fixed bottom-4 right-4 z-50">
          <button
            type="button"
            onClick={() => setCleanMode(false)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#082446] px-4 text-xs font-bold text-[#F4F1E8] shadow-lg"
          >
            <Eye className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
            <span>Voltar ao comparador</span>
          </button>
        </div>
      ) : (
        <div
          role="region"
          aria-label="Controles do Laboratório de Inovação Visual MOY"
          data-surface="dark"
          className="border-b border-white/10 bg-[#082446] px-4 py-3 text-[#F4F1E8]"
        >
          <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3">
            {/* Alternância rápida C / D / E / F */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1.5 text-xs font-extrabold uppercase tracking-wider text-[#EA731A]">
                Laboratório MOY
              </span>
              {(["c", "d", "e", "f"] as LabProposalId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={mode === "single" && activeId === id}
                  onClick={() => {
                    setMode("single");
                    setActiveId(id);
                  }}
                  className={
                    mode === "single" && activeId === id
                      ? "min-h-[44px] rounded-lg bg-[#EA731A] px-3.5 text-xs font-extrabold text-[#082446]"
                      : "min-h-[44px] rounded-lg bg-white/10 px-3.5 text-xs font-semibold text-[#F4F1E8] hover:bg-white/20"
                  }
                >
                  {MOY_LAB_PROPOSALS[id].shortName}
                </button>
              ))}
            </div>

            {/* Comparações lado a lado */}
            <div className="hidden flex-wrap items-center gap-1.5 xl:flex">
              <Columns2 className="h-4 w-4 text-[#9FB4CE]" aria-hidden="true" />
              {PAIR_OPTIONS.map((pair) => (
                <button
                  key={pair.id}
                  type="button"
                  aria-pressed={mode === pair.id}
                  onClick={() => setMode(pair.id)}
                  className={
                    mode === pair.id
                      ? "min-h-[44px] rounded-lg bg-[#F4F1E8] px-3 text-xs font-extrabold text-[#082446]"
                      : "min-h-[44px] rounded-lg border border-white/20 px-3 text-xs font-semibold text-[#F4F1E8] hover:bg-white/10"
                  }
                >
                  {pair.label}
                </button>
              ))}
            </div>

            {/* Viewport + Modo Limpo + Ficha de Avaliação */}
            <div className="flex flex-wrap items-center gap-1.5">
              {mode === "single" && (
                <div className="inline-flex items-center rounded-lg border border-white/20 p-0.5">
                  <button
                    type="button"
                    aria-label="Visualização Desktop"
                    aria-pressed={device === "desktop"}
                    onClick={() => setDevice("desktop")}
                    className={
                      device === "desktop"
                        ? "flex h-10 w-10 items-center justify-center rounded-md bg-[#F4F1E8] text-[#082446]"
                        : "flex h-10 w-10 items-center justify-center rounded-md text-[#F4F1E8]"
                    }
                  >
                    <Monitor className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Visualização Tablet"
                    aria-pressed={device === "tablet"}
                    onClick={() => setDevice("tablet")}
                    className={
                      device === "tablet"
                        ? "flex h-10 w-10 items-center justify-center rounded-md bg-[#F4F1E8] text-[#082446]"
                        : "flex h-10 w-10 items-center justify-center rounded-md text-[#F4F1E8]"
                    }
                  >
                    <Tablet className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Visualização Mobile"
                    aria-pressed={device === "mobile"}
                    onClick={() => setDevice("mobile")}
                    className={
                      device === "mobile"
                        ? "flex h-10 w-10 items-center justify-center rounded-md bg-[#F4F1E8] text-[#082446]"
                        : "flex h-10 w-10 items-center justify-center rounded-md text-[#F4F1E8]"
                    }
                  >
                    <Smartphone className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setCleanMode(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/25 px-3 text-xs font-semibold text-[#F4F1E8] hover:bg-white/10"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Modo limpo</span>
              </button>

              <button
                type="button"
                aria-expanded={showEval}
                onClick={() => setShowEval((v) => !v)}
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[#F4F1E8] px-3.5 text-xs font-extrabold text-[#082446]"
              >
                {showEval ? "Ocultar avaliação" : "Avaliar propostas"}
              </button>
            </div>
          </div>

          {/* Sub-barra de transparência de largura útil e acesso isolado */}
          <div className="mx-auto mt-2.5 flex max-w-[1520px] flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-[#C7D5E6]">
            <span>
              {pairIds
                ? `Comparação lado a lado (${MOY_LAB_PROPOSALS[pairIds[0]].shortName} × ${MOY_LAB_PROPOSALS[pairIds[1]].shortName}) · Largura útil por painel: ${panelWidthPx ?? "—"} px`
                : `${MOY_LAB_PROPOSALS[activeId].name} — ${MOY_LAB_PROPOSALS[activeId].subtitle}`}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={MOY_LAB_PROPOSALS[activeId].route}
                className="inline-flex items-center gap-1 font-semibold text-[#EA731A] underline"
              >
                <span>Abrir {MOY_LAB_PROPOSALS[activeId].shortName} em página limpa</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
              <Link href="/design-system/direcoes" className="underline hover:text-white">
                Comparador 06-C.2
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Área de visualização das propostas */}
      {pairIds ? (
        <div className="mx-auto grid max-w-[1680px] grid-cols-1 gap-4 p-4 xl:grid-cols-2">
          {pairIds.map((pid, i) => (
            <section
              key={pid}
              ref={i === 0 ? leftPanelRef : undefined}
              aria-label={MOY_LAB_PROPOSALS[pid].name}
              className="overflow-hidden rounded-2xl border border-[#CFC7B5] bg-white shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-[#DDD6C5] bg-[#FAF8F2] px-4 py-2 text-xs font-bold text-[#082446]">
                <span>{MOY_LAB_PROPOSALS[pid].name}</span>
                <Link href={MOY_LAB_PROPOSALS[pid].route} className="underline">
                  Abrir isolada
                </Link>
              </div>
              <div className="max-h-[820px] overflow-y-auto">{renderProposal(pid)}</div>
            </section>
          ))}
        </div>
      ) : (
        <div
          ref={leftPanelRef}
          className="mx-auto transition-all duration-200"
          style={{ maxWidth: deviceMaxWidth }}
        >
          {renderProposal(activeId)}
        </div>
      )}

      {/* Ficha de avaliação do proprietário */}
      {showEval && !cleanMode && (
        <div className="px-4 py-8">
          <MoyLabEvaluationSheet />
        </div>
      )}
    </div>
  );
}
