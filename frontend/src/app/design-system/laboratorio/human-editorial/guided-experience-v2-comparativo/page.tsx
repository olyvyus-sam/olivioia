"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-guided-experience-v2.css";
import "@/components/moy/lab/moy-guided-experience.css";
import { MoyGuidedExperienceV2 } from "@/components/moy/lab/moy-guided-experience-v2";
import { MoyGuidedExperience } from "@/components/moy/lab/moy-guided-experience";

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

export default function MoyGuidedExperienceV2ComparativoPage() {
  const [viewMode, setViewMode] = useState<"both" | "after" | "before">("both");

  return (
    <div
      data-moy-ge2-comparator="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#F4F1E8] text-[#082446]`}
    >
      <div className="sticky top-0 z-50 border-b border-[#082446]/15 bg-white/95 px-5 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-3">
          <div>
            <p className="olivio-no-justify text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#B54F08]">
              MOY · COMPARADOR ANTERIOR × NOVA · ETAPA 06-C.3.4.2-R2.1
            </p>
            <h1 className="text-base font-extrabold text-[#082446]">
              Segunda Dobra — Guided Experience 2.0 (Tripartida Estável) × Guided Experience 1.0
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["both", "Anterior × Nova"],
                ["after", "Somente Nova (2.0 Tripartida)"],
                ["before", "Somente Anterior (1.0)"],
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
              href="/design-system/laboratorio/human-editorial/guided-experience-v2#como-funciona"
              className="inline-flex min-h-[38px] items-center rounded-full bg-[#EA731A] px-4 text-xs font-extrabold text-[#082446] no-underline"
            >
              Abrir Página Integrada 2.0
            </Link>
          </div>
        </div>
      </div>

      {(viewMode === "both" || viewMode === "after") && (
        <div data-cmp-block="after">
          <div className="bg-[#082446] px-6 py-2.5 text-xs font-bold text-white">
            NOVA — MOY Guided Experience 2.0 (3 Colunas 28/44/28 · Altura Estável ≤ 1px · Evolução Permanente · 06-C.3.4.2-R2.1)
          </div>
          <MoyGuidedExperienceV2 id="como-funciona-v2" />
        </div>
      )}

      {(viewMode === "both" || viewMode === "before") && (
        <div data-cmp-block="before" className="border-t-4 border-[#EA731A]">
          <div className="bg-[#516780] px-6 py-2.5 text-xs font-bold text-white">
            ANTERIOR — Guided Experience 1.0 (2 Colunas · 6 Slides · Variação de altura de ~162px)
          </div>
          <MoyGuidedExperience id="como-funciona-v1" />
        </div>
      )}
    </div>
  );
}
