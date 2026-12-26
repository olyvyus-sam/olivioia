"use client";

import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MoyExperimentalHeader } from "./direction-header";
import { MOY_DIRECTION_COPY } from "./shared";

/**
 * PROPOSTA C — MOY SIGNATURE (Seção 12)
 * Conceito: "Uma mente que supera o ontem."
 * Direção visual: Integração equilibrada entre Marfim #F4F1E8 e Azul-marinho #082446
 * em composição assimétrica autoral, com Laranja #EA731A como assinatura de movimento.
 * Elemento protagonista: Grafismo vetorial SVG 100% original e independente
 * (não tenta reconstruir o monograma oficial) traduzindo visualmente a passagem
 * do Ontem (dispersão) para o Hoje (clareza) e o Amanhã (evolução contínua).
 * Funciona perfeitamente tanto estático quanto com alternância interativa de marcos.
 */

const SIGNATURE_STAGES = [
  {
    id: "ontem",
    label: "Ontem",
    heading: "Edital extenso e excesso de decisões",
    description: "Horas perdidas decidindo por onde começar e quais tópicos realmente importam.",
    highlightX: 84,
    highlightY: 224,
  },
  {
    id: "hoje",
    label: "Hoje",
    heading: "Direção diária baseada no seu edital",
    description: "Cada sessão mostra exatamente a disciplina, o foco e o tempo estimado.",
    highlightX: 258,
    highlightY: 148,
  },
  {
    id: "amanha",
    label: "Amanhã",
    heading: "Evolução mensurável rumo à conquista",
    description: "Revisões no momento certo, constância real e confiança construída dia após dia.",
    highlightX: 432,
    highlightY: 64,
  },
] as const;

export function MoyProposalCSignature() {
  const [stageIdx, setStageIdx] = useState(2);
  const [feedback, setFeedback] = useState<string | null>(null);
  const activeStage = SIGNATURE_STAGES[stageIdx];

  return (
    <div
      data-proposal="c"
      className="moy-ds min-h-screen bg-[var(--moy-ivory)] text-[var(--moy-navy)]"
    >
      <MoyExperimentalHeader theme="signature" onDemoAction={setFeedback} />

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        {/* Composição Assimétrica Autoral: Superfície Marfim + Bloco Arquitetônico Marinho */}
        <div className="grid grid-cols-1 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--moy-ivory)] lg:grid-cols-12">
          {/* Metade Editorial Marfim (7 colunas) */}
          <div className="flex flex-col justify-between gap-8 p-6 sm:p-10 lg:col-span-7 lg:p-12">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-[0.14em]">
                <span className="text-[var(--moy-navy)]">Mind Over Yesterday</span>
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--moy-orange)]" aria-hidden="true" />
                <span className="text-[var(--moy-orange-700)]">
                  {MOY_DIRECTION_COPY.institutionalSignature}
                </span>
              </div>

              <h1
                id="hero-heading"
                className="text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-[var(--moy-navy)] moy-font-display sm:text-5xl"
              >
                {MOY_DIRECTION_COPY.headline}
              </h1>

              <p className="max-w-[48ch] text-base leading-[1.7] text-[var(--color-text-secondary)] sm:text-lg">
                {MOY_DIRECTION_COPY.subheadline}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <MoyButton
                  variant="accent"
                  size="lg"
                  data-surface="orange"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  onClick={() =>
                    setFeedback("Proposta C — Ação principal: Começar meus estudos (simulação local).")
                  }
                >
                  {MOY_DIRECTION_COPY.primaryCta}
                </MoyButton>
                <MoyButton
                  variant="secondary"
                  size="lg"
                  onClick={() =>
                    setFeedback("Proposta C — Ação secundária: Conhecer a plataforma (simulação local).")
                  }
                >
                  {MOY_DIRECTION_COPY.secondaryCta}
                </MoyButton>
              </div>
            </div>

            <div className="border-t border-[var(--color-border)] pt-5 text-xs font-semibold text-[var(--color-text-muted)]">
              <span className="text-[var(--moy-navy)]">{MOY_DIRECTION_COPY.commercialPositioning}</span>
              {" · "}
              <span>{MOY_DIRECTION_COPY.emotionalSignature}</span>
            </div>
          </div>

          {/* Metade Assinatura Visual Proprietária em Azul-marinho (5 colunas) */}
          <aside
            data-surface="dark"
            aria-label="Assinatura visual proprietária MOY: trajetória progressiva de Ontem para Amanhã"
            className="flex flex-col justify-between gap-6 bg-[var(--moy-navy)] p-6 text-[var(--moy-ivory)] sm:p-8 lg:col-span-5"
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-[#C7D5E6]">
              <span>Sistema Gráfico MOY</span>
              <span className="text-[var(--moy-orange)]">Transformação contínua</span>
            </div>

            {/* Grafismo Vetorial Original Independente (NÃO reconstrói o monograma) */}
            <div className="relative w-full">
              <svg
                viewBox="0 0 512 288"
                className="h-auto w-full"
                role="img"
                aria-label="Curvas geométricas progressivas que se organizam de Ontem até Amanhã"
              >
                {/* Grade arquitetônica discreta */}
                <line x1="40" y1="244" x2="472" y2="244" stroke="#F4F1E8" strokeOpacity="0.16" strokeWidth="1" />
                <line x1="84" y1="36" x2="84" y2="244" stroke="#F4F1E8" strokeOpacity="0.12" strokeDasharray="4 6" />
                <line x1="258" y1="36" x2="258" y2="244" stroke="#F4F1E8" strokeOpacity="0.12" strokeDasharray="4 6" />
                <line x1="432" y1="36" x2="432" y2="244" stroke="#F4F1E8" strokeOpacity="0.12" strokeDasharray="4 6" />

                {/* Trajetórias dispersas iniciais (Ontem) convergindo para clareza */}
                <path
                  d="M 42 252 C 120 250, 170 212, 258 176 C 330 146, 382 118, 466 96"
                  fill="none"
                  stroke="#F4F1E8"
                  strokeOpacity="0.28"
                  strokeWidth="2"
                />
                <path
                  d="M 42 192 C 118 228, 178 184, 258 148 C 336 112, 386 90, 466 64"
                  fill="none"
                  stroke="#F4F1E8"
                  strokeOpacity="0.48"
                  strokeWidth="2.5"
                />

                {/* Trajetória protagonista em Laranja MOY (Assinatura de movimento) */}
                <path
                  d="M 42 238 C 122 234, 176 186, 258 148 C 336 112, 378 82, 432 64"
                  fill="none"
                  stroke="#EA731A"
                  strokeWidth="5"
                  strokeLinecap="round"
                />

                {/* Três pontos de aprendizagem (Ontem / Hoje / Amanhã) */}
                {SIGNATURE_STAGES.map((st, idx) => {
                  const isCurrent = idx === stageIdx;
                  return (
                    <g key={st.id}>
                      {isCurrent && (
                        <circle
                          cx={st.highlightX}
                          cy={st.highlightY}
                          r="16"
                          fill="#EA731A"
                          fillOpacity="0.24"
                        />
                      )}
                      <circle
                        cx={st.highlightX}
                        cy={st.highlightY}
                        r={isCurrent ? "8" : "5.5"}
                        fill={isCurrent ? "#EA731A" : "#F4F1E8"}
                        stroke="#082446"
                        strokeWidth="2"
                      />
                      <text
                        x={st.highlightX}
                        y="268"
                        textAnchor="middle"
                        fill={isCurrent ? "#EA731A" : "#C7D5E6"}
                        fontSize="13"
                        fontWeight={isCurrent ? "700" : "500"}
                        fontFamily="Inter, system-ui, sans-serif"
                      >
                        {st.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Seletor interativo de marcos (Ontem / Hoje / Amanhã) */}
            <div className="space-y-3 border-t border-white/15 pt-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Alternar marcos da trajetória">
                {SIGNATURE_STAGES.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={idx === stageIdx}
                    onClick={() => setStageIdx(idx)}
                    className={
                      idx === stageIdx
                        ? "min-h-[44px] rounded-full bg-[var(--moy-orange)] px-4 text-xs font-extrabold text-[var(--moy-navy)]"
                        : "min-h-[44px] rounded-full border border-white/25 px-4 text-xs font-semibold text-[var(--moy-ivory)] hover:bg-white/10"
                    }
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div>
                <div className="text-sm font-bold text-white">{activeStage.heading}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#D8E2EE]">
                  {activeStage.description}
                </p>
              </div>
            </div>
          </aside>
        </div>

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center justify-between gap-3 border-l-4 border-[var(--moy-orange)] bg-white px-4 py-3 text-sm text-[var(--moy-navy)]"
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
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
