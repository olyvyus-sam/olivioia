"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { MoyProgressRing } from "./moy-progress-ring";
import {
  buildDailyPlanItems,
  DAILY_PLAN_DEFAULT_DURATION,
  DAILY_PLAN_TIME_OPTIONS,
  getDailyPlanOption,
  sumDailyPlanMinutes,
  type DailyPlanDurationMinutes,
} from "./daily-plan-data";
import "./moy-product-experience.css";

export interface MoyProductExperienceSectionProps {
  /** Identificador de âncora da terceira seção (padrão: "plano-diario") */
  id?: string;
}

export function MoyProductExperienceSection({
  id = "plano-diario",
}: MoyProductExperienceSectionProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<DailyPlanDurationMinutes>(
    DAILY_PLAN_DEFAULT_DURATION
  );
  const [openWhyId, setOpenWhyId] = useState<string | null>(null);
  const [startDemoOpen, setStartDemoOpen] = useState<boolean>(false);
  const [inView, setInView] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [announcement, setAnnouncement] = useState<string>("");

  const sectionRef = useRef<HTMLElement>(null);
  const startCtaRef = useRef<HTMLButtonElement>(null);
  const whyBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const activeOption = getDailyPlanOption(selectedMinutes);
  const items = buildDailyPlanItems(selectedMinutes);
  const totalMinutes = sumDailyPlanMinutes(items);
  const firstActivity = items[0];
  const openWhyItem = items.find((it) => it.id === openWhyId) ?? null;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.14 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleSelectMinutes = useCallback((mins: DailyPlanDurationMinutes) => {
    setSelectedMinutes(mins);
    const opt = getDailyPlanOption(mins);
    const nextItems = buildDailyPlanItems(mins);
    setOpenWhyId((prev) =>
      prev && nextItems.some((item) => item.id === prev) ? prev : null
    );
    setAnnouncement(
      `Plano ilustrativo ajustado para ${opt.totalLabel}, com ${nextItems.length} atividades.`
    );
  }, []);

  const handleResetDefault = useCallback(() => {
    handleSelectMinutes(DAILY_PLAN_DEFAULT_DURATION);
  }, [handleSelectMinutes]);

  const handleToggleWhy = useCallback((itemId: string, subject: string) => {
    setOpenWhyId((prev) => {
      const next = prev === itemId ? null : itemId;
      setAnnouncement(
        next
          ? `Explicação ilustrativa aberta para ${subject}.`
          : `Explicação ilustrativa fechada para ${subject}.`
      );
      return next;
    });
  }, []);

  const handleCloseWhy = useCallback((itemId: string, subject: string) => {
    setOpenWhyId(null);
    setAnnouncement(`Explicação ilustrativa fechada para ${subject}.`);
    requestAnimationFrame(() => {
      whyBtnRefs.current[itemId]?.focus();
    });
  }, []);

  const handleOpenStartDemo = useCallback(() => {
    setStartDemoOpen(true);
    setAnnouncement(
      `Demonstração ilustrativa aberta: pronta para começar por ${firstActivity.subject}, ${firstActivity.topic}.`
    );
  }, [firstActivity]);

  const handleCloseStartDemo = useCallback(() => {
    setStartDemoOpen(false);
    setAnnouncement("Demonstração ilustrativa fechada.");
    requestAnimationFrame(() => {
      startCtaRef.current?.focus();
    });
  }, []);

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby="moy-daily-plan-h2"
      data-moy-daily-plan="true"
      data-moy-daily-plan-version="proposal-d-product-experience"
      data-selected-minutes={selectedMinutes}
      data-total-minutes={totalMinutes}
      data-activity-count={items.length}
      data-in-view={inView ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="moy-pe-section"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* FAIXA SUPERIOR FULL-BLEED EM AZUL-MARINHO INSTITUCIONAL */}
      <div className="moy-pe-band">
        {/* Arcos concêntricos sutis à esquerda e à direita (referência Proposta D) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 260 320"
          fill="none"
          className="pointer-events-none absolute -left-8 top-0 h-full w-48 opacity-15 sm:w-64"
        >
          <circle cx="0" cy="160" r="85" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="0" cy="160" r="128" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="0" cy="160" r="172" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="0" cy="160" r="218" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 260 320"
          fill="none"
          className="pointer-events-none absolute -right-8 top-0 h-full w-48 opacity-15 sm:w-64"
        >
          <circle cx="260" cy="160" r="85" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="260" cy="160" r="128" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="260" cy="160" r="172" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="260" cy="160" r="218" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>

        <div className="moy-pe-container relative z-10 text-center">
          <p className="moy-pe-heading text-xs font-extrabold uppercase tracking-[0.22em] text-[#EA731A] sm:text-sm">
            PLANO DIÁRIO MOY
          </p>

          <h2
            id="moy-daily-plan-h2"
            className="moy-pe-heading moy-pe-h2 mx-auto mt-3 max-w-4xl font-extrabold text-white"
          >
            Seu tempo. Seu plano.{" "}
            <span className="italic text-[#EA731A]">Seu ritmo.</span>
          </h2>

          <p className="moy-pe-lead mx-auto mt-4 max-w-3xl">
            A MOY organiza seus estudos de acordo com o tempo que você tem hoje, sem perder
            de vista o que realmente importa para sua aprovação.
          </p>

          <p
            id="moy-dp-time-label"
            className="mt-4 text-sm font-semibold tracking-wide text-[#F4F1E8]/90"
          >
            Quanto tempo você tem hoje?
          </p>
        </div>
      </div>

      {/* SELETOR FLUTUANTE EM PÍLULA SOBRE A TRANSIÇÃO AZUL -> MARFIM */}
      <div className="moy-pe-container" data-dp-container="true">
        <div className="moy-pe-pill-wrap">
          <div
            role="radiogroup"
            aria-labelledby="moy-dp-time-label"
            data-dp-time-group="true"
            className="moy-pe-pill"
          >
            {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
              const active = opt.minutes === selectedMinutes;
              return (
                <button
                  key={opt.minutes}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-dp-time-btn={opt.minutes}
                  onClick={() => handleSelectMinutes(opt.minutes)}
                  className="moy-pe-time-btn inline-flex items-center justify-center gap-1.5 px-3 py-2"
                >
                  {active && (
                    <Check className="h-4 w-4 shrink-0 text-[#082446]" aria-hidden="true" />
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {selectedMinutes !== DAILY_PLAN_DEFAULT_DURATION && (
            <button
              type="button"
              data-dp-reset-btn="true"
              onClick={handleResetDefault}
              className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-[#082446] underline decoration-[#EA731A] underline-offset-4 transition-colors hover:bg-white/70"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Voltar para 1h40</span>
            </button>
          )}
        </div>

        {/* PALCO ABERTO EM MARFIM — INDICADORES CIRCULARES PROTAGONISTAS */}
        <div className="moy-pe-stage">
          {/* Resumo discreto + Próxima atividade recomendada */}
          <div
            data-dp-next-recommended="true"
            className="mx-auto mb-9 flex max-w-4xl flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-center text-sm text-[#2A3F59]"
          >
            <span
              data-dp-total-label="true"
              className="moy-pe-heading font-extrabold text-[#082446]"
            >
              {activeOption.totalLabel}
            </span>
            <span aria-hidden="true" className="text-[#C7BDA4]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[#082446]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#9A4304]" aria-hidden="true" />
              <span>
                <strong>Próxima atividade recomendada:</strong> {firstActivity.subject} —{" "}
                {firstActivity.topic} ({firstActivity.minutes} min)
              </span>
            </span>
          </div>

          {/* Fluxo horizontal dos anéis protagonistas (3 colunas ou 2 centralizadas em 30 min) */}
          <ol
            aria-label="Atividades do plano diário"
            className={items.length === 2 ? "moy-pe-flow-2" : "moy-pe-flow-3"}
          >
            {items.map((item, idx) => {
              const whyOpen = openWhyId === item.id;
              return (
                <React.Fragment key={item.id}>
                  <li
                    data-dp-item={item.id}
                    data-dp-item-minutes={item.minutes}
                    data-dp-item-progress={item.progress}
                    className="flex flex-col items-center text-center"
                  >
                    {/* Indicador circular protagonista (reutilizando MoyProgressRing) */}
                    <div className="moy-pe-ring-shell" data-dp-ring-wrap={item.id}>
                      <MoyProgressRing
                        progress={item.progress}
                        label={`Progresso ilustrativo em ${item.subject}`}
                        delayMs={item.delayMs}
                        trigger={inView}
                        reducedMotion={reducedMotion}
                        size={148}
                      />
                      <span
                        data-dp-progress-text={item.id}
                        aria-hidden="true"
                        className="moy-pe-heading moy-pe-ring-pct"
                      >
                        {item.progress}%
                      </span>
                    </div>

                    {/* Tipografia editorial aberta (sem caixas aninhadas) */}
                    <h3 className="moy-pe-heading mt-5 text-xl font-extrabold text-[#082446] sm:text-[1.4rem]">
                      {item.subject}
                    </h3>

                    <p className="mt-1 text-base font-semibold text-[#1D3557]">
                      {item.topic}
                    </p>

                    <p className="mt-1 max-w-[30ch] text-sm leading-relaxed text-[#3B4F68]">
                      {item.activity}
                    </p>

                    <div className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-bold text-[#082446]">
                      <Clock className="h-4 w-4 shrink-0 text-[#082446]" aria-hidden="true" />
                      <span data-dp-duration-text={item.id}>{item.minutes} min</span>
                    </div>

                    <button
                      ref={(node) => {
                        whyBtnRefs.current[item.id] = node;
                      }}
                      type="button"
                      data-dp-why-btn={item.id}
                      aria-expanded={whyOpen}
                      aria-controls="moy-pe-why-drawer"
                      onClick={() => handleToggleWhy(item.id, item.subject)}
                      className="mt-2 inline-flex min-h-[44px] items-center gap-1 rounded-full px-3.5 py-2 text-sm font-semibold text-[#082446] underline decoration-[#082446]/60 underline-offset-4 transition-colors hover:bg-white/75"
                    >
                      <span>Por que estudar isso?</span>
                      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </li>

                  {/* Conector pontilhado laranja entre as disciplinas (somente desktop) */}
                  {idx < items.length - 1 && (
                    <li aria-hidden="true" className="moy-pe-connector">
                      <svg viewBox="0 0 92 24" fill="none" className="h-6 w-20">
                        <line
                          x1="2"
                          y1="12"
                          x2="76"
                          y2="12"
                          stroke="#EA731A"
                          strokeWidth="2.5"
                          strokeDasharray="2 7"
                          strokeLinecap="round"
                        />
                        <path
                          d="M74 6.5 L86 12 L74 17.5 Z"
                          fill="#EA731A"
                        />
                      </svg>
                    </li>
                  )}
                </React.Fragment>
              );
            })}
          </ol>

          {/* Painel discreto sob demanda: "Por que estudar isso?" (sem caixa fixa permanente) */}
          {openWhyItem && (
            <div
              id="moy-pe-why-drawer"
              role="region"
              aria-label={`Explicação para ${openWhyItem.subject}`}
              data-dp-why-panel={openWhyItem.id}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  handleCloseWhy(openWhyItem.id, openWhyItem.subject);
                }
              }}
              className="moy-pe-reveal mx-auto mt-7 max-w-2xl rounded-2xl border border-[#DFD8C4] bg-white px-5 py-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="moy-pe-heading text-sm font-bold text-[#082446]">
                    {openWhyItem.subject} — {openWhyItem.topic}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#2A3F59]">
                    {openWhyItem.whyStudy}
                  </p>
                </div>
                <button
                  type="button"
                  data-dp-why-close={openWhyItem.id}
                  onClick={() => handleCloseWhy(openWhyItem.id, openWhyItem.subject)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4CCB6] bg-[#FAF8F2] px-3 py-1.5 text-xs font-bold text-[#082446] transition-colors hover:bg-[#F4F1E8]"
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Fechar explicação</span>
                </button>
              </div>
            </div>
          )}

          {/* CTA PRINCIPAL CENTRALIZADO */}
          <div className="mt-10 flex flex-col items-center">
            <button
              ref={startCtaRef}
              type="button"
              data-dp-start-cta="true"
              aria-expanded={startDemoOpen}
              aria-controls="moy-pe-start-panel"
              onClick={handleOpenStartDemo}
              className="moy-pe-cta moy-pe-heading inline-flex min-h-[54px] items-center justify-center gap-3 rounded-full bg-[#082446] px-9 py-3.5 text-base font-extrabold text-white shadow-md transition-colors hover:bg-[#0F3460]"
            >
              <span>Começar meus estudos</span>
              <ArrowRight className="h-5 w-5 shrink-0 text-[#EA731A]" aria-hidden="true" />
            </button>

            {startDemoOpen && (
              <div
                id="moy-pe-start-panel"
                role="region"
                aria-labelledby="moy-pe-start-title"
                data-dp-start-panel="true"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    handleCloseStartDemo();
                  }
                }}
                className="moy-pe-reveal mt-5 w-full max-w-2xl rounded-2xl border border-[#082446]/20 bg-white p-5 text-left shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-full bg-[#082446] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Exemplo ilustrativo local
                    </span>
                    <h4
                      id="moy-pe-start-title"
                      className="moy-pe-heading mt-2 text-base font-bold text-[#082446]"
                    >
                      Primeira atividade pronta para iniciar: {firstActivity.subject}
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-[#2A3F59]">
                      Assunto: <strong>{firstActivity.topic}</strong> ·{" "}
                      {firstActivity.activity} ({firstActivity.minutes} min dentro do plano de{" "}
                      {activeOption.totalLabel}).
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#3B4F68]">
                      Esta é uma demonstração ilustrativa da experiência de estudo. Nenhum
                      dado foi enviado e nenhum plano real foi salvo.
                    </p>
                  </div>

                  <button
                    type="button"
                    data-dp-start-close="true"
                    onClick={handleCloseStartDemo}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CFC7B0] bg-[#FAF8F2] px-3 py-2 text-xs font-bold text-[#082446] transition-colors hover:bg-[#F4F1E8]"
                  >
                    <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Fechar demonstração</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Identificação discreta no canto inferior direito (conforme referência) */}
          <div className="mt-6 flex justify-end">
            <span
              data-dp-illustrative-badge="true"
              className="text-xs italic text-[#3B4F68]"
            >
              Exemplo ilustrativo
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
