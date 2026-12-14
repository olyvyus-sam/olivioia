"use client";

import React, { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { MoyLabHeader } from "./lab-header";
import { MOY_LAB_COPY } from "./lab-shared";
import "./lab-styles.css";

/**
 * PROPOSTA D — MOY SIGNATURE EDITORIAL (Seção 12)
 *
 * Referências conceituais: Apple, Pentagram e design editorial contemporâneo.
 * - Predominância de Marfim MOY (#F4F1E8) com espaço negativo intencional.
 * - Ausência de cartões pesados ou containers desnecessários.
 * - Tipografia monumental fluida com text-wrap: balance e kerning refinado.
 * - Trajetória MOY arquitetônica (Ontem → Hoje → Amanhã → Conquista) em SVG vetorial leve.
 * - Movimento mínimo e elegante; totalmente sofisticada mesmo sem animações.
 */

interface EditorialMilestone {
  id: "ontem" | "hoje" | "amanha" | "conquista";
  num: string;
  label: string;
  caption: string;
  cx: number;
  cy: number;
}

const MILESTONES: readonly EditorialMilestone[] = [
  {
    id: "ontem",
    num: "01",
    label: "Ontem",
    caption: "Edital extenso e dúvidas sobre por onde começar.",
    cx: 64,
    cy: 300,
  },
  {
    id: "hoje",
    num: "02",
    label: "Hoje",
    caption: "O que estudar hoje está claro e organizado para sua rotina.",
    cx: 192,
    cy: 224,
  },
  {
    id: "amanha",
    num: "03",
    label: "Amanhã",
    caption: "Constância diária com acompanhamento real da sua evolução.",
    cx: 326,
    cy: 138,
  },
  {
    id: "conquista",
    num: "04",
    label: "Conquista",
    caption: "Preparação madura e segura para o dia da prova.",
    cx: 448,
    cy: 62,
  },
];

export function MoyProposalDEditorial() {
  const [activeIdx, setActiveIdx] = useState<number>(1);
  const [notice, setNotice] = useState<string | null>(null);
  const active = MILESTONES[activeIdx];

  return (
    <div
      data-moy-lab-proposal="d"
      data-surface="light"
      className="moy-lab-root moy-lab-grid-editorial min-h-[min(100svh,960px)] w-full bg-[#F4F1E8] text-[#082446]"
    >
      <MoyLabHeader
        variant="editorial"
        onNotice={setNotice}
        onPrimaryAction={() =>
          setNotice("Veja como funciona: em breve você poderá iniciar seu plano personalizado por aqui.")
        }
      />

      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pt-20">
        {/* Composição editorial assimétrica 7/5 sem caixas pesadas */}
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Coluna tipográfica principal (7 colunas) */}
          <div className="moy-lab-rise space-y-7 lg:col-span-7">
            <div className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-[#A24605]">
              <span className="h-[2px] w-7 bg-[#EA731A]" aria-hidden="true" />
              <span>{MOY_LAB_COPY.signature}</span>
            </div>

            <h1
              id="lab-hero-heading"
              className="moy-lab-title-editorial moy-lab-balance font-extrabold text-[#082446] moy-font-display"
            >
              {MOY_LAB_COPY.headline}
            </h1>

            <p className="moy-lab-pretty max-w-[50ch] text-base leading-[1.72] text-[#354962] sm:text-[1.125rem]">
              {MOY_LAB_COPY.description}
            </p>

            {/* Ações com hierarquia editorial limpa */}
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() =>
                  setNotice("Começar meus estudos — você poderá criar seu plano assim que a versão completa for liberada.")
                }
                className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#EA731A] px-7 text-[0.95rem] font-extrabold text-[#082446] shadow-[0_6px_22px_rgba(234,115,26,0.28)] transition-all duration-150 hover:translate-y-[-1px] hover:brightness-105"
              >
                <span>{MOY_LAB_COPY.primaryCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setNotice("Conheça seu plano de estudos — explore a Trajetória MOY ao lado ou compare com a versão completa.")
                }
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-[#082446]/30 bg-transparent px-6 text-[0.95rem] font-semibold text-[#082446] transition-colors duration-150 hover:border-[#082446] hover:bg-[#082446]/5"
              >
                {MOY_LAB_COPY.secondaryCta}
              </button>
            </div>

            {/* Filete editorial discreto (sem sobrecarga de slogans — NC-06C3-03) */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#DDD6C5] pt-6 text-xs font-medium text-[#43556B]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#082446]">
                <Check className="h-3.5 w-3.5 text-[#A24605]" aria-hidden="true" />
                {MOY_LAB_COPY.verifiedTrialNote}
              </span>
              <span>Organização a partir do seu edital</span>
              <span>Ritmo adaptado à sua rotina</span>
            </div>
          </div>

          {/* Coluna da Obra Editorial — Trajetória MOY em espaço aberto (5 colunas) */}
          <aside
            aria-label="Trajetória MOY: evolução de Ontem até Conquista"
            className="flex flex-col gap-6 lg:col-span-5"
          >
            <div className="relative">
              <div className="mb-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.16em] text-[#43556B]">
                <span>Trajetória MOY</span>
                <span className="text-[#A24605]">Veja um exemplo</span>
              </div>

              <svg
                viewBox="0 0 512 360"
                className="h-auto w-full overflow-visible"
                role="img"
                aria-label="Curva arquitetônica da Trajetória MOY mostrando a evolução de Ontem, Hoje, Amanhã até Conquista"
              >
                {/* Arcos de bússola sutis evocando precisão editorial */}
                <circle
                  cx="448"
                  cy="62"
                  r="76"
                  fill="none"
                  stroke="#082446"
                  strokeOpacity="0.08"
                  strokeWidth="1"
                />
                <circle
                  cx="448"
                  cy="62"
                  r="134"
                  fill="none"
                  stroke="#082446"
                  strokeOpacity="0.05"
                  strokeWidth="1"
                  strokeDasharray="3 6"
                />

                {/* Guias verticais finas */}
                {MILESTONES.map((m) => (
                  <line
                    key={m.id}
                    x1={m.cx}
                    y1="38"
                    x2={m.cx}
                    y2="320"
                    stroke="#082446"
                    strokeOpacity={m.id === active.id ? "0.22" : "0.08"}
                    strokeDasharray="3 5"
                  />
                ))}

                {/* Linha de base editorial */}
                <line
                  x1="36"
                  y1="320"
                  x2="476"
                  y2="320"
                  stroke="#082446"
                  strokeOpacity="0.18"
                  strokeWidth="1"
                />

                {/* Curva secundária de contexto */}
                <path
                  d="M 48 308 C 144 300, 214 252, 326 178 C 384 140, 418 112, 456 84"
                  fill="none"
                  stroke="#082446"
                  strokeOpacity="0.18"
                  strokeWidth="1.75"
                />

                {/* Curva protagonista MOY Orange com desenho progressivo */}
                <path
                  d="M 64 300 C 138 292, 186 232, 258 182 C 324 136, 384 96, 448 62"
                  fill="none"
                  stroke="#EA731A"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  className="moy-lab-stroke-animate"
                />

                {/* Assinatura de confirmação sutil no ápice Conquista */}
                <path
                  d="M 439 62 L 445 68 L 458 54"
                  fill="none"
                  stroke="#082446"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Marcos interativos na curva */}
                {MILESTONES.map((m, idx) => {
                  const isCurrent = idx === activeIdx;
                  return (
                    <g key={m.id}>
                      {isCurrent && (
                        <circle
                          cx={m.cx}
                          cy={m.cy}
                          r="18"
                          fill="#EA731A"
                          fillOpacity="0.16"
                        />
                      )}
                      <circle
                        cx={m.cx}
                        cy={m.cy}
                        r={isCurrent ? "8.5" : "5"}
                        fill={isCurrent ? "#082446" : "#F4F1E8"}
                        stroke={isCurrent ? "#EA731A" : "#082446"}
                        strokeWidth={isCurrent ? "3" : "2"}
                      />
                      <text
                        x={m.cx}
                        y="344"
                        textAnchor="middle"
                        fill={isCurrent ? "#082446" : "#56687E"}
                        fontSize="12"
                        fontWeight={isCurrent ? "700" : "500"}
                        fontFamily="Inter, system-ui, sans-serif"
                      >
                        {m.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Seletor editorial horizontal dos 4 marcos */}
            <div className="border-t border-[#DDD6C5] pt-5">
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Selecionar etapa da Trajetória MOY"
              >
                {MILESTONES.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={idx === activeIdx}
                    onClick={() => setActiveIdx(idx)}
                    className={
                      idx === activeIdx
                        ? "min-h-[44px] rounded-full bg-[#082446] px-4 text-xs font-bold text-[#F4F1E8] transition-colors"
                        : "min-h-[44px] rounded-full border border-[#C9C0AD] bg-[#FAF8F2] px-4 text-xs font-semibold text-[#082446] transition-colors hover:border-[#082446]"
                    }
                  >
                    {m.num} · {m.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#2C4059]">
                <strong className="text-[#082446]">{active.label}:</strong> {active.caption}
              </p>
            </div>
          </aside>
        </div>

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-8 flex items-center justify-between gap-3 rounded-xl border-l-4 border-[#EA731A] bg-[#FAF8F2] px-4 py-3 text-sm text-[#082446] shadow-sm"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="min-h-[44px] px-2 text-xs font-bold underline"
            >
              Fechar
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
