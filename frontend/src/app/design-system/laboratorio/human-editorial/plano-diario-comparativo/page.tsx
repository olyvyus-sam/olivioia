"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MoyDailyPlanSection } from "@/components/moy/lab/moy-daily-plan-section";
import { MoyDailyPlanRefinedSection } from "@/components/moy/lab/moy-daily-plan-refined-section";

type ViewMode = "ab-stacked" | "only-b" | "only-a";

export default function MoyPlanoDiarioComparativoPage() {
  const [mode, setMode] = useState<ViewMode>("ab-stacked");

  return (
    <div className="min-h-screen bg-[#F4F1E8] text-[#082446]">
      <header className="sticky top-0 z-30 border-b border-[#E4DEC9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9A4304]">
              MOY · Comparador Visual A × B · Etapa 06-C.3.4.1
            </p>
            <h1 className="text-base font-extrabold text-[#082446] sm:text-lg">
              Plano Diário MOY — Versão A (Controle) vs Versão B (Refinamento Espacial)
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["ab-stacked", "Comparar A × B"],
                ["only-b", "Somente Versão B (Refinada)"],
                ["only-a", "Somente Versão A (Controle)"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`min-h-[44px] rounded-full border px-4 text-xs font-bold transition-colors ${
                  mode === id
                    ? "border-[#082446] bg-[#082446] text-white"
                    : "border-[#D9D2BE] bg-white text-[#082446] hover:bg-[#F4F1E8]"
                }`}
              >
                {label}
              </button>
            ))}

            <Link
              href="/design-system/laboratorio/human-editorial/plano-diario"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#D9D2BE] bg-[#FAF8F2] px-3.5 text-xs font-semibold text-[#082446] hover:bg-[#EFEAD9]"
            >
              Abrir Rota A
            </Link>
            <Link
              href="/design-system/laboratorio/human-editorial/plano-diario-v2"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#EA731A] bg-[#FFF9F2] px-3.5 text-xs font-semibold text-[#082446] hover:bg-[#FDEBD8]"
            >
              Abrir Rota B
            </Link>
          </div>
        </div>
      </header>

      <main>
        {(mode === "ab-stacked" || mode === "only-b") && (
          <div data-comparator-block="B">
            <div className="mx-auto max-w-[1440px] px-5 pt-6 sm:px-8">
              <span className="inline-flex items-center rounded-full bg-[#082446] px-3.5 py-1 text-xs font-bold text-white">
                VERSÃO B — Refinamento Editorial e Espacial (06-C.3.4.1)
              </span>
            </div>
            <MoyDailyPlanRefinedSection id="plano-diario-b" />
          </div>
        )}

        {(mode === "ab-stacked" || mode === "only-a") && (
          <div data-comparator-block="A" className="border-t-4 border-[#082446]/15">
            <div className="mx-auto max-w-[1440px] px-5 pt-6 sm:px-8">
              <span className="inline-flex items-center rounded-full border border-[#082446] bg-white px-3.5 py-1 text-xs font-bold text-[#082446]">
                VERSÃO A — Controle Anterior (06-C.3.4)
              </span>
            </div>
            <MoyDailyPlanSection id="plano-diario-a" />
          </div>
        )}
      </main>
    </div>
  );
}
