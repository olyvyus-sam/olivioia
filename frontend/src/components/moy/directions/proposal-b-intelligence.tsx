"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MoyExperimentalHeader } from "./direction-header";
import { MOY_DIRECTION_COPY } from "./shared";

/**
 * PROPOSTA B — MOY INTELLIGENCE (Seção 11)
 * Conceito: Tecnologia inteligente e transformação.
 * Direção visual: Predominância Azul-marinho #082446, tipografia Marfim #F4F1E8,
 * Laranja #EA731A como pulso energético, grade arquitetônica precisa (ZERO neon, roxo,
 * robôs, cérebros ou partículas).
 * Elemento protagonista: Representação interativa em 6 etapas reais do motor MOY
 * com execução curta única, controles de Pausa/Replay, seleção manual e aviso honesto
 * de que complementos podem ser solicitados quando o edital for incompleto.
 */

const INTELLIGENCE_STEPS = [
  {
    id: 1,
    title: "Edital recebido",
    detail: "Edital Demonstrativo 01/2026 (PDF sintético) registrado com integridade.",
    badge: "Passo 1/6",
  },
  {
    id: 2,
    title: "Informações identificadas",
    detail: "Banca, cronograma previsto e 4 cargos oficiais localizados no documento.",
    badge: "Passo 2/6",
  },
  {
    id: 3,
    title: "Cargo selecionado",
    detail: "Analista Administrativo definido como contexto ativo de preparação.",
    badge: "Passo 3/6",
  },
  {
    id: 4,
    title: "Conteúdo confirmado",
    detail: "Tópicos verificados no anexo oficial (se faltar anexo, a MOY solicita antes de gerar).",
    badge: "Passo 4/6",
  },
  {
    id: 5,
    title: "Plano de estudos organizado",
    detail: "Disciplinas distribuídas em blocos equilibrados conforme sua rotina semanal.",
    badge: "Passo 5/6",
  },
  {
    id: 6,
    title: "Próxima atividade recomendada",
    detail: "Direito Administrativo — Atos Administrativos (35 min · resumo + 10 questões).",
    badge: "Pronto",
  },
] as const;

export function MoyProposalBIntelligence() {
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsPlaying(false);
      setStepIdx(INTELLIGENCE_STEPS.length - 1);
      return;
    }
    if (!isPlaying) return;
    if (stepIdx >= INTELLIGENCE_STEPS.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => Math.min(prev + 1, INTELLIGENCE_STEPS.length - 1));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIdx]);

  const current = INTELLIGENCE_STEPS[stepIdx];
  const progressPct = Math.round(((stepIdx + 1) / INTELLIGENCE_STEPS.length) * 100);

  return (
    <div
      data-proposal="b"
      data-surface="dark"
      className="moy-ds min-h-screen bg-[var(--moy-navy)] text-[var(--moy-ivory)]"
    >
      <MoyExperimentalHeader theme="intelligence" onDemoAction={setFeedback} />

      <main className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Bloco Principal de Proposta de Valor (6 colunas) */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-[var(--moy-ivory)]">
              <span className="h-2 w-2 rounded-full bg-[var(--moy-orange)]" aria-hidden="true" />
              <span>{MOY_DIRECTION_COPY.commercialPositioning}</span>
            </div>

            <h1
              id="hero-heading"
              className="text-3xl font-extrabold leading-[1.1] tracking-[-0.03em] text-white moy-font-display sm:text-5xl"
            >
              {MOY_DIRECTION_COPY.headline}
            </h1>

            <p className="max-w-[52ch] text-base leading-[1.7] text-[#D8E2EE] sm:text-lg">
              {MOY_DIRECTION_COPY.subheadline}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MoyButton
                variant="accent"
                size="lg"
                data-surface="orange"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() =>
                  setFeedback("Proposta B — Ação principal: Começar meus estudos (simulação local).")
                }
              >
                {MOY_DIRECTION_COPY.primaryCta}
              </MoyButton>
              <button
                type="button"
                onClick={() =>
                  setFeedback("Proposta B — Ação secundária: Conhecer a plataforma (simulação local).")
                }
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--moy-ivory)]/40 bg-transparent px-6 text-base font-semibold text-[var(--moy-ivory)] transition-colors hover:bg-white/10"
              >
                {MOY_DIRECTION_COPY.secondaryCta}
              </button>
            </div>

            <p className="pt-2 text-xs font-medium tracking-wide text-[#9FB4CE]">
              {MOY_DIRECTION_COPY.institutionalSignature}
            </p>
          </div>

          {/* Elemento Protagonista Interativo (6 colunas): Fluxo Real em 6 Etapas */}
          <section
            aria-label="Simulação interativa do funcionamento da MOY em 6 etapas"
            className="rounded-[var(--radius-lg)] border border-white/15 bg-[#0B2C54] p-5 sm:p-6 lg:col-span-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <FileSearch className="h-4 w-4 text-[var(--moy-orange)]" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--moy-ivory)]">
                  Fluxo inteligente MOY · Dados sintéticos
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? "Pausar demonstração" : "Continuar demonstração"}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-xs)] border border-white/20 px-3 text-xs font-semibold text-[var(--moy-ivory)] hover:bg-white/10"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? "Pausar" : "Continuar"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStepIdx(0);
                    setIsPlaying(true);
                  }}
                  aria-label="Reproduzir demonstração desde o início"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-xs)] border border-white/20 px-3 text-xs font-semibold text-[var(--moy-ivory)] hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>
              </div>
            </div>

            {/* Barra de progresso energética */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs text-[#C7D5E6]">
                <span className="font-semibold text-white">{current.title}</span>
                <span className="font-mono tabular-nums text-[var(--moy-orange)]">
                  {progressPct}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Progresso da demonstração"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className="h-full rounded-full bg-[var(--moy-orange)] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Lista interativa das 6 etapas */}
            <ol className="mt-4 space-y-2">
              {INTELLIGENCE_STEPS.map((st, idx) => {
                const isDone = idx < stepIdx;
                const isCurrent = idx === stepIdx;
                return (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setStepIdx(idx);
                      }}
                      aria-current={isCurrent ? "step" : undefined}
                      className={
                        isCurrent
                          ? "flex min-h-[48px] w-full items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--moy-orange)] bg-white/10 px-3.5 py-2.5 text-left"
                          : "flex min-h-[44px] w-full items-start gap-3 rounded-[var(--radius-sm)] border border-transparent px-3.5 py-2 text-left hover:bg-white/5"
                      }
                    >
                      <span
                        className={
                          isCurrent
                            ? "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--moy-orange)] text-[11px] font-extrabold text-[var(--moy-navy)]"
                            : isDone
                            ? "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1F7A4C] text-white"
                            : "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/25 text-[11px] text-[#9FB4CE]"
                        }
                        aria-hidden="true"
                      >
                        {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : st.id}
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-bold text-white">{st.title}</span>
                        {isCurrent && (
                          <span className="mt-0.5 block text-xs leading-relaxed text-[#D8E2EE]">
                            {st.detail}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-4 flex items-start gap-2 border-t border-white/10 pt-3 text-[11px] text-[#B8C9DE]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--moy-orange)]" aria-hidden="true" />
              <span>
                Transparência documental: quando o edital não traz o programa completo, a MOY sinaliza a pendência e solicita o anexo oficial antes de gerar materiais.
              </span>
            </div>
          </section>
        </div>

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className="mt-8 flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--moy-orange)] bg-[#0B2C54] px-4 py-3 text-sm text-[var(--moy-ivory)]"
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="min-h-[44px] px-2 text-xs font-bold text-[var(--moy-orange)] underline"
            >
              Fechar
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
