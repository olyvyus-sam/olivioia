"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MoyDailyPlanSection } from "@/components/moy/lab/moy-daily-plan-section";
import { MoyDailyPlanRefinedSection } from "@/components/moy/lab/moy-daily-plan-refined-section";
import { MoyProductExperienceSection } from "@/components/moy/lab/moy-product-experience-section";

type Mode = "abd" | "bd-side" | "only-d" | "only-b" | "only-a";
type Frame = "desktop" | "mobile";

export default function MoyComparativoABDPage() {
  const [mode, setMode] = useState<Mode>("abd");
  const [frame, setFrame] = useState<Frame>("desktop");

  const wrapClass =
    frame === "mobile"
      ? "mx-auto my-6 w-[390px] overflow-hidden rounded-3xl border-4 border-[#082446] shadow-xl"
      : "w-full";

  return (
    <div className="min-h-screen bg-[#F4F1E8] text-[#082446]">
      <header className="sticky top-0 z-30 border-b border-[#E4DEC9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9A4304]">
              MOY · Comparador Visual A × B × D · Etapa 06-C.3.4.2
            </p>
            <h1 className="text-base font-extrabold text-[#082446] sm:text-lg">
              Plano Diário MOY — Controle (A) · Refinado (B) · Product Experience (D)
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["abd", "Todos (A × B × D)"],
                ["bd-side", "Lado a Lado (B × D)"],
                ["only-d", "Somente D"],
                ["only-b", "Somente B"],
                ["only-a", "Somente A"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-abd-mode={id}
                onClick={() => setMode(id)}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-bold transition-colors ${
                  mode === id
                    ? "border-[#082446] bg-[#082446] text-white"
                    : "border-[#D9D2BE] bg-white text-[#082446] hover:bg-[#F4F1E8]"
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              data-abd-frame-toggle="true"
              onClick={() => setFrame((f) => (f === "desktop" ? "mobile" : "desktop"))}
              className="min-h-[44px] rounded-full border border-[#EA731A] bg-[#FFF9F2] px-3.5 text-xs font-bold text-[#082446] hover:bg-[#FDEBD8]"
            >
              {frame === "desktop" ? "Simular Mobile (390px)" : "Voltar para Desktop"}
            </button>

            <Link
              href="/design-system/laboratorio/human-editorial/product-experience"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#EA731A] px-4 text-xs font-extrabold text-[#082446] hover:opacity-95"
            >
              Abrir Proposta D Limpa
            </Link>
          </div>
        </div>
      </header>

      <main className={frame === "mobile" ? "px-4 pb-12" : ""}>
        {mode === "bd-side" && frame === "desktop" ? (
          <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-2">
            <div data-comparator-block="D" className="overflow-hidden rounded-2xl border-2 border-[#EA731A]">
              <div className="bg-[#082446] px-4 py-2 text-xs font-bold text-white">
                PROPOSTA D — MOY Product Experience (06-C.3.4.2)
              </div>
              <MoyProductExperienceSection id="plano-diario-d" />
            </div>
            <div data-comparator-block="B" className="overflow-hidden rounded-2xl border border-[#D9D2BE]">
              <div className="bg-white px-4 py-2 text-xs font-bold text-[#082446]">
                VERSÃO B — Refinamento Editorial (06-C.3.4.1)
              </div>
              <MoyDailyPlanRefinedSection id="plano-diario-b" />
            </div>
          </div>
        ) : (
          <div className={wrapClass}>
            {(mode === "abd" || mode === "only-d") && (
              <div data-comparator-block="D">
                <div className="bg-[#082446] px-5 py-2.5 text-xs font-bold text-white">
                  PROPOSTA D — MOY Product Experience (Experimental · 06-C.3.4.2)
                </div>
                <MoyProductExperienceSection id="plano-diario-d" />
              </div>
            )}
            {(mode === "abd" || mode === "only-b") && (
              <div data-comparator-block="B" className="border-t-4 border-[#082446]/15">
                <div className="bg-white px-5 py-2.5 text-xs font-bold text-[#082446]">
                  VERSÃO B — Refinamento Editorial e Espacial (06-C.3.4.1)
                </div>
                <MoyDailyPlanRefinedSection id="plano-diario-b" />
              </div>
            )}
            {(mode === "abd" || mode === "only-a") && (
              <div data-comparator-block="A" className="border-t-4 border-[#082446]/15">
                <div className="bg-[#FAF8F2] px-5 py-2.5 text-xs font-bold text-[#082446]">
                  VERSÃO A — Controle Anterior (06-C.3.4)
                </div>
                <MoyDailyPlanSection id="plano-diario-a" />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
