"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MoyHumanEditorialHero } from "@/components/moy/lab/human-editorial-hero";
import { MoySmartFlowSection } from "@/components/moy/lab/moy-smart-flow-section";
import { MoyProductExperienceSection } from "@/components/moy/lab/moy-product-experience-section";
import { MoyExperienceHeroV2 } from "@/components/moy/lab/moy-experience-hero-v2";
import { MoySmartFlowV2 } from "@/components/moy/lab/moy-smart-flow-v2";
import "@/components/moy/lab/moy-experience-v2.css";

type Scope = "full" | "sec1" | "sec2" | "sec3";
type Mode = "after" | "before" | "both";
type Frame = "desktop" | "mobile";

export default function MoyExperienceComparativoPage() {
  const [scope, setScope] = useState<Scope>("both" as unknown as Scope);
  const [activeScope, setActiveScope] = useState<Scope>("full");
  const [mode, setMode] = useState<Mode>("both");
  const [frame, setFrame] = useState<Frame>("desktop");

  void scope;
  void setScope;

  const frameWrap =
    frame === "mobile"
      ? "mx-auto my-6 w-[390px] overflow-hidden rounded-3xl border-4 border-[#082446] shadow-2xl"
      : "w-full";

  return (
    <div className="min-h-screen bg-[#F4F1E8] text-[#082446]">
      <header className="sticky top-0 z-50 border-b border-[#E4DEC9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9A4304]">
              MOY · Comparador ANTES × DEPOIS · Etapa 06-C.3.4.2-R
            </p>
            <h1 className="text-base font-extrabold text-[#082446] sm:text-lg">
              Redesign Estrutural Unificado — Experience v2 × Versão Anterior
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["both", "Antes × Depois"],
                ["after", "Somente Novo (v2)"],
                ["before", "Somente Anterior"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                data-cmp-mode={m}
                onClick={() => setMode(m)}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-bold ${
                  mode === m
                    ? "border-[#082446] bg-[#082446] text-white"
                    : "border-[#D9D2BE] bg-white text-[#082446]"
                }`}
              >
                {label}
              </button>
            ))}

            {(
              [
                ["full", "Página Completa"],
                ["sec1", "Seção 1"],
                ["sec2", "Seção 2"],
                ["sec3", "Seção 3"],
              ] as const
            ).map(([s, label]) => (
              <button
                key={s}
                type="button"
                data-cmp-scope={s}
                onClick={() => setActiveScope(s)}
                className={`min-h-[44px] rounded-full border px-3 text-xs font-bold ${
                  activeScope === s
                    ? "border-[#EA731A] bg-[#EA731A] text-[#082446]"
                    : "border-[#D9D2BE] bg-[#FAF8F2] text-[#082446]"
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              data-cmp-frame="true"
              onClick={() => setFrame((f) => (f === "desktop" ? "mobile" : "desktop"))}
              className="min-h-[44px] rounded-full border border-[#082446]/30 bg-white px-3.5 text-xs font-bold text-[#082446]"
            >
              {frame === "desktop" ? "Mobile (390px)" : "Desktop"}
            </button>

            <Link
              href="/design-system/laboratorio/human-editorial/experience-v2"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#082446] px-4 text-xs font-extrabold text-white"
            >
              Abrir Experience v2 Limpa
            </Link>
          </div>
        </div>
      </header>

      <main className={frame === "mobile" ? "px-4 pb-12" : ""}>
        <div className={frameWrap}>
          {(mode === "both" || mode === "after") && (
            <div data-cmp-block="after" className="moy-exp2-root">
              <div className="bg-[#082446] px-5 py-2.5 text-xs font-extrabold text-white">
                DEPOIS — MOY Product Experience: Human Intelligence (Experience v2 · 06-C.3.4.2-R)
              </div>
              {(activeScope === "full" || activeScope === "sec1") && <MoyExperienceHeroV2 id="inicio-v2" />}
              {(activeScope === "full" || activeScope === "sec2") && <MoySmartFlowV2 id="como-funciona-v2" />}
              {(activeScope === "full" || activeScope === "sec3") && <MoyProductExperienceSection id="plano-diario-v2" />}
            </div>
          )}

          {(mode === "both" || mode === "before") && (
            <div data-cmp-block="before" className="border-t-4 border-[#EA731A]">
              <div className="bg-[#EFEAD9] px-5 py-2.5 text-xs font-extrabold text-[#082446]">
                ANTES — Versão Anterior Preservada (/product-experience · 06-C.3.4.2)
              </div>
              {(activeScope === "full" || activeScope === "sec1") && <MoyHumanEditorialHero smartFlowAnchorId="como-funciona-old" />}
              {(activeScope === "full" || activeScope === "sec2") && <MoySmartFlowSection id="como-funciona-old" />}
              {(activeScope === "full" || activeScope === "sec3") && <MoyProductExperienceSection id="plano-diario-old" />}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
