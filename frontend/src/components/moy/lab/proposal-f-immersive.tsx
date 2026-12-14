"use client";

import React, { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { MoyLabHeader } from "./lab-header";
import { MOY_LAB_COPY } from "./lab-shared";
import "./lab-styles.css";

/**
 * PROPOSTA F — MOY SIGNATURE IMMERSIVE (Seção 14)
 *
 * Referências conceituais: Stripe e direção de arte digital internacional.
 * - Cabeçalho superior em Marfim MOY preservando 100% a legibilidade do logotipo moy.ia.
 * - Primeira dobra imersiva de ampla presença em Azul-marinho MOY (#082446 → #05162E)
 *   com luz ambiente quente derivada estritamente do Laranja MOY (#EA731A) — zero neon, zero roxo.
 * - Trajetória MOY panorâmica como protagonista visual (Ontem → Hoje → Amanhã → Conquista).
 * - 100% CSS + SVG leve (sem WebGL/3D pesado), fluida em celulares intermediários.
 */

interface ImmersiveStage {
  id: "ontem" | "hoje" | "amanha" | "conquista";
  label: string;
  headline: string;
  detail: string;
  x: number;
  y: number;
}

const IMMERSIVE_STAGES: readonly ImmersiveStage[] = [
  {
    id: "ontem",
    label: "Ontem",
    headline: "Pontos soltos e incerteza",
    detail: "Vários materiais espalhados sem saber o que priorizar primeiro.",
    x: 110,
    y: 196,
  },
  {
    id: "hoje",
    label: "Hoje",
    headline: "Direção clara no seu dia",
    detail: "Seu edital transformado em passos práticos para o tempo que você tem.",
    x: 380,
    y: 148,
  },
  {
    id: "amanha",
    label: "Amanhã",
    headline: "Ritmo constante de evolução",
    detail: "Revisões no momento certo e acompanhamento claro do seu avanço.",
    x: 680,
    y: 94,
  },
  {
    id: "conquista",
    label: "Conquista",
    headline: "Confiança para o dia da prova",
    detail: "A soma das suas decisões diárias levando você ao seu objetivo.",
    x: 960,
    y: 44,
  },
];

export function MoyProposalFImmersive() {
  const [stageIdx, setStageIdx] = useState<number>(2);
  const [notice, setNotice] = useState<string | null>(null);
  const active = IMMERSIVE_STAGES[stageIdx];

  return (
    <div
      data-moy-lab-proposal="f"
      className="moy-lab-root min-h-[min(100svh,980px)] w-full bg-[#082446] text-[#F4F1E8]"
    >
      {/* Barra superior em Marfim MOY garantindo leitura limpa do logotipo moy.ia */}
      <MoyLabHeader
        variant="immersive-top"
        onNotice={setNotice}
        onPrimaryAction={() =>
          setNotice("Começar grátis — em breve você poderá iniciar seus 7 dias gratuitos.")
        }
      />

      {/* Palco atmosférico imersivo em Azul-marinho MOY */}
      <main
        data-surface="dark"
        className="moy-lab-immersive-bg relative overflow-hidden"
      >
        <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
          {/* Bloco central de alta presença */}
          <div className="moy-lab-rise mx-auto max-w-[820px] text-center">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#F4F1E8]">
              <span className="h-2 w-2 rounded-full bg-[#EA731A]" aria-hidden="true" />
              <span>{MOY_LAB_COPY.signature}</span>
            </div>

            <h1
              id="lab-hero-heading"
              className="moy-lab-title-immersive moy-lab-balance mt-6 font-extrabold text-[#F4F1E8] moy-font-display"
            >
              {MOY_LAB_COPY.headline}
            </h1>

            <p className="moy-lab-pretty mx-auto mt-5 max-w-[56ch] text-base leading-[1.7] text-[#D3DFEE] sm:text-lg">
              {MOY_LAB_COPY.description}
            </p>

            {/* Ações centrais com contraste WCAG AAA no CTA laranja (#082446 sobre #EA731A) */}
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() =>
                  setNotice("Começar meus estudos — sua jornada personalizada será conectada na versão completa.")
                }
                className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#EA731A] px-8 text-[0.95rem] font-extrabold text-[#082446] shadow-[0_10px_30px_rgba(234,115,26,0.34)] transition-all duration-150 hover:translate-y-[-1px] hover:brightness-105"
              >
                <span>{MOY_LAB_COPY.primaryCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setNotice("Acompanhe sua evolução — selecione os marcos abaixo para explorar a Trajetória MOY.")
                }
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-[#F4F1E8]/35 bg-white/5 px-7 text-[0.95rem] font-semibold text-[#F4F1E8] transition-colors hover:bg-white/12"
              >
                {MOY_LAB_COPY.secondaryCta}
              </button>
            </div>

            <div className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-[#B8CAE0]">
              <Check className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
              <span>{MOY_LAB_COPY.verifiedTrialNote} · Preparação guiada para concursos públicos</span>
            </div>
          </div>

          {/* Protagonista Panorâmico — Trajetória MOY com iluminação controlada */}
          <section
            aria-label="Trajetória MOY panorâmica de Ontem até Conquista"
            className="mt-12 rounded-3xl border border-white/12 bg-white/[0.03] p-5 backdrop-blur-sm sm:mt-14 sm:p-8"
          >
            <svg
              viewBox="0 0 1080 240"
              className="h-auto w-full"
              role="img"
              aria-label="Curva panorâmica luminosa da Trajetória MOY conectando Ontem, Hoje, Amanhã e Conquista"
            >
              <defs>
                <linearGradient id="moy-immersive-line" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#F4F1E8" stopOpacity="0.45" />
                  <stop offset="48%" stopColor="#EA731A" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#FF9B4A" stopOpacity="1" />
                </linearGradient>
                <linearGradient id="moy-immersive-area" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#EA731A" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#082446" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Camadas topográficas sutis */}
              <path
                d="M 40 212 C 260 206, 480 176, 720 128 C 860 100, 960 76, 1040 58"
                fill="none"
                stroke="#F4F1E8"
                strokeOpacity="0.12"
                strokeWidth="1.5"
              />
              <path
                d="M 40 176 C 240 198, 460 144, 700 104 C 840 80, 950 58, 1040 34"
                fill="none"
                stroke="#F4F1E8"
                strokeOpacity="0.18"
                strokeWidth="1.5"
                strokeDasharray="4 6"
              />

              {/* Área luminosa suave sob a Trajetória */}
              <path
                d="M 110 196 C 230 186, 300 162, 380 148 C 510 124, 590 112, 680 94 C 800 72, 880 56, 960 44 L 960 220 L 110 220 Z"
                fill="url(#moy-immersive-area)"
              />

              {/* Curva protagonista Trajetória MOY */}
              <path
                d="M 110 196 C 230 186, 300 162, 380 148 C 510 124, 590 112, 680 94 C 800 72, 880 56, 960 44"
                fill="none"
                stroke="url(#moy-immersive-line)"
                strokeWidth="5"
                strokeLinecap="round"
                className="moy-lab-stroke-animate"
              />

              {/* Halo luminoso no marco ativo */}
              <circle cx={active.x} cy={active.y} r="32" fill="#EA731A" fillOpacity="0.16" />
              <circle cx={active.x} cy={active.y} r="18" fill="#EA731A" fillOpacity="0.26" />

              {IMMERSIVE_STAGES.map((st, idx) => {
                const isCurrent = idx === stageIdx;
                return (
                  <g key={st.id}>
                    <circle
                      cx={st.x}
                      cy={st.y}
                      r={isCurrent ? "9" : "6"}
                      fill={isCurrent ? "#EA731A" : "#F4F1E8"}
                      stroke="#082446"
                      strokeWidth="2.5"
                    />
                    <text
                      x={st.x}
                      y="232"
                      textAnchor="middle"
                      fill={isCurrent ? "#EA731A" : "#C7D5E6"}
                      fontSize="14"
                      fontWeight={isCurrent ? "700" : "500"}
                      fontFamily="Inter, system-ui, sans-serif"
                    >
                      {st.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Controles narrativos dos 4 marcos */}
            <div className="mt-6 grid grid-cols-1 items-center gap-5 border-t border-white/10 pt-5 md:grid-cols-12">
              <div
                className="flex flex-wrap gap-2 md:col-span-6"
                role="group"
                aria-label="Explorar marcos da Trajetória MOY"
              >
                {IMMERSIVE_STAGES.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={idx === stageIdx}
                    onClick={() => setStageIdx(idx)}
                    className={
                      idx === stageIdx
                        ? "min-h-[44px] rounded-full bg-[#EA731A] px-4 text-xs font-extrabold text-[#082446]"
                        : "min-h-[44px] rounded-full border border-white/25 bg-white/5 px-4 text-xs font-semibold text-[#F4F1E8] hover:bg-white/10"
                    }
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="md:col-span-6 md:text-right">
                <div className="text-sm font-bold text-white">{active.headline}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#D3DFEE] sm:text-sm">
                  {active.detail}
                </p>
              </div>
            </div>
          </section>

          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="mt-8 flex items-center justify-between gap-3 rounded-xl border border-[#EA731A]/60 bg-[#0B2C54] px-4 py-3 text-sm text-[#F4F1E8]"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="min-h-[44px] px-2 text-xs font-bold text-[#EA731A] underline"
              >
                Fechar
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
