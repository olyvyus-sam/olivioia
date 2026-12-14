"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, FileText } from "lucide-react";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MoyExperimentalHeader } from "./direction-header";
import { MOY_DIRECTION_COPY } from "./shared";

/**
 * PROPOSTA A — MOY EDITORIAL (Seção 10)
 * Conceito: Sofisticação, autoridade e clareza.
 * Direção visual: Predominância Marfim #F4F1E8, tipografia Azul-marinho #082446,
 * Laranja #EA731A cirúrgico, espaços negativos generosos, composição editorial assimétrica
 * sem poluição visual ou excesso de cartões dentro de cartões.
 * Elemento protagonista: Passagem editorial orgânica de um trecho bruto de edital
 * para um caderno de plano estruturado por disciplina (dados sintéticos).
 */

const EDITORIAL_PLAN_ITEMS = [
  {
    index: "01",
    discipline: "Direito Administrativo",
    topic: "Atos administrativos: requisitos, atributos e invalidação",
    duration: "40 min",
    sourceExcerpt: "Anexo II · Item 3.2 — Regime jurídico administrativo e atos da Administração.",
  },
  {
    index: "02",
    discipline: "Língua Portuguesa",
    topic: "Coesão textual, concordância verbal e reescrita oficial",
    duration: "30 min",
    sourceExcerpt: "Anexo II · Item 1.4 — Domínio da estrutura morfossintática do período.",
  },
  {
    index: "03",
    discipline: "Raciocínio Lógico",
    topic: "Equivalências lógicas e negação de proposições compostas",
    duration: "25 min",
    sourceExcerpt: "Anexo II · Item 2.1 — Estruturas lógicas e lógica de argumentação.",
  },
] as const;

export function MoyProposalAEditorial() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const active = EDITORIAL_PLAN_ITEMS[selectedIdx];

  return (
    <div
      data-proposal="a"
      className="moy-ds min-h-screen bg-[var(--moy-ivory)] text-[var(--moy-navy)]"
    >
      <MoyExperimentalHeader theme="editorial" onDemoAction={setFeedback} />

      <main className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Coluna Editorial Principal (7 colunas) */}
          <div className="space-y-7 lg:col-span-7 lg:pr-6">
            <div className="inline-flex items-center gap-3">
              <span className="h-[2px] w-10 bg-[var(--moy-orange)]" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--moy-orange-700)]">
                {MOY_DIRECTION_COPY.commercialPositioning}
              </span>
            </div>

            <h1
              id="hero-heading"
              className="max-w-[16ch] text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-[var(--moy-navy)] moy-font-display sm:text-5xl lg:text-[3.5rem]"
            >
              {MOY_DIRECTION_COPY.headline}
            </h1>

            <p className="max-w-[50ch] text-base leading-[1.7] text-[var(--color-text-secondary)] sm:text-lg">
              {MOY_DIRECTION_COPY.subheadline}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <MoyButton
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() =>
                  setFeedback("Proposta A — Ação principal: Começar meus estudos (simulação local).")
                }
              >
                {MOY_DIRECTION_COPY.primaryCta}
              </MoyButton>
              <MoyButton
                variant="secondary"
                size="lg"
                onClick={() =>
                  setFeedback("Proposta A — Ação secundária: Conhecer a plataforma (simulação local).")
                }
              >
                {MOY_DIRECTION_COPY.secondaryCta}
              </MoyButton>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--color-border)] pt-6 text-xs font-semibold tracking-wide text-[var(--color-text-muted)]">
              <span className="text-[var(--moy-navy)]">
                {MOY_DIRECTION_COPY.institutionalSignature}
              </span>
              <span>Baseado no seu edital oficial</span>
              <span>Rotina clara sem sobrecarga</span>
            </div>
          </div>

          {/* Elemento Protagonista Editorial (5 colunas): Do Edital Bruto ao Plano Organizado */}
          <aside
            aria-label="Demonstração editorial: passagem do edital ao plano organizado"
            className="lg:col-span-5"
          >
            {/* Camada 1: Recorte editorial do edital (sem cartão pesado) */}
            <div className="border-l-2 border-[var(--color-border-strong)] pl-4">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                <FileText className="h-3.5 w-3.5 text-[var(--moy-orange-700)]" aria-hidden="true" />
                <span>Trecho de edital demonstrativo (sintético)</span>
              </div>
              <p className="mt-1.5 font-mono text-xs leading-relaxed text-[var(--color-text-secondary)]">
                {active.sourceExcerpt}
              </p>
            </div>

            {/* Conector tipográfico vertical */}
            <div className="my-4 ml-4 flex items-center gap-3">
              <span className="h-7 w-[2px] bg-[var(--moy-orange)]" aria-hidden="true" />
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--moy-orange-700)]">
                Organizado no seu plano de hoje
              </span>
            </div>

            {/* Camada 2: Caderno editorial limpo com linhas finas */}
            <div className="border-t-2 border-[var(--moy-navy)] bg-white/80 px-5 py-6">
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                    Plano Diário · Cargo Demonstrativo
                  </div>
                  <div className="mt-0.5 text-base font-bold text-[var(--moy-navy)] moy-font-display">
                    Analista Administrativo
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-success)]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Conferido
                </span>
              </div>

              <ol className="divide-y divide-[var(--color-border)]">
                {EDITORIAL_PLAN_ITEMS.map((item, idx) => {
                  const isSelected = idx === selectedIdx;
                  return (
                    <li key={item.index}>
                      <button
                        type="button"
                        onClick={() => setSelectedIdx(idx)}
                        aria-current={isSelected ? "true" : undefined}
                        className="group flex min-h-[60px] w-full items-start gap-3 py-3.5 text-left transition-colors"
                      >
                        <span
                          className={
                            isSelected
                              ? "font-mono text-sm font-extrabold text-[var(--moy-orange-700)]"
                              : "font-mono text-sm font-semibold text-[var(--color-text-muted)]"
                          }
                        >
                          {item.index}
                        </span>
                        <span className="flex-1">
                          <span className="block text-sm font-bold text-[var(--moy-navy)]">
                            {item.discipline}
                          </span>
                          <span className="mt-0.5 block text-xs text-[var(--color-text-secondary)]">
                            {item.topic}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--color-text-muted)]">
                          {item.duration}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-[11px] text-[var(--color-text-muted)]">
                <span>Clique em uma disciplina para ver a origem no edital</span>
                <span className="font-semibold text-[var(--moy-navy)]">1h35 hoje</span>
              </div>
            </div>
          </aside>
        </div>

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className="mt-8 flex items-center justify-between gap-3 border-l-4 border-[var(--moy-orange)] bg-white px-4 py-3 text-sm text-[var(--moy-navy)]"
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
