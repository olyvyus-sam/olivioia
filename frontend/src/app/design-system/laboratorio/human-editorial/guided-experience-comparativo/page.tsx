"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-guided-experience.css";
import "@/components/moy/lab/moy-experience-v2.css";
import { MoyGuidedExperience } from "@/components/moy/lab/moy-guided-experience";
import { MoySmartFlowV2 } from "@/components/moy/lab/moy-smart-flow-v2";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export default function MoyGuidedExperienceComparativoPage() {
  const [viewMode, setViewMode] = useState<"both" | "after" | "before">("both");

  return (
    <div
      data-moy-ge-comparator="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#F4F1E8] text-[#082446]`}
    >
      <div className="sticky top-0 z-50 border-b border-[#082446]/15 bg-white/95 px-5 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div>
            <p className="olivio-no-justify text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#B54F08]">
              MOY · COMPARADOR ANTES × DEPOIS · ETAPA 06-C.3.4.2-R2
            </p>
            <h1 className="text-base font-extrabold text-[#082446]">
              Segunda Dobra — MOY Guided Experience × Versão Anterior Reprovada
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["both", "Antes × Depois"],
                ["after", "Somente Nova (Guided Experience)"],
                ["before", "Somente Anterior"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setViewMode(k)}
                className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-bold ${
                  viewMode === k
                    ? "bg-[#082446] text-white"
                    : "border border-[#082446]/20 bg-white text-[#082446]"
                }`}
              >
                {label}
              </button>
            ))}
            <Link
              href="/design-system/laboratorio/human-editorial/guided-experience#como-funciona"
              className="inline-flex min-h-[38px] items-center rounded-full bg-[#EA731A] px-4 text-xs font-extrabold text-[#082446] no-underline"
            >
              Abrir Página Integrada Limpa
            </Link>
          </div>
        </div>
      </div>

      {(viewMode === "both" || viewMode === "after") && (
        <div data-cmp-block="after">
          <div className="bg-[#082446] px-6 py-2.5 text-xs font-bold text-white">
            DEPOIS — Nova Segunda Dobra MOY Guided Experience (#EDF3F9 · 40/60 · 06-C.3.4.2-R2)
          </div>
          <MoyGuidedExperience id="como-funciona-novo" />
        </div>
      )}

      {(viewMode === "both" || viewMode === "before") && (
        <div data-cmp-block="before" className="border-t-4 border-[#EA731A]">
          <div className="bg-[#516780] px-6 py-2.5 text-xs font-bold text-white">
            ANTES — Segunda Dobra Anterior (Referência Negativa — preservada apenas para comparação)
          </div>
          <MoySmartFlowV2 id="como-funciona-anterior" />
        </div>
      )}
    </div>
  );
}
