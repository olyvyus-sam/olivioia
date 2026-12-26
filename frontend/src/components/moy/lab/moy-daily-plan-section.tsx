"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  HelpCircle,
  Play,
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
import "./moy-daily-plan.css";

export interface MoyDailyPlanSectionProps {
  /** Identificador de âncora da terceira seção (padrão: "plano-diario") */
  id?: string;
}

const BAR_COLORS = ["#082446", "#EA731A", "#2A4D77"] as const;

export function MoyDailyPlanSection({
  id = "plano-diario",
}: MoyDailyPlanSectionProps) {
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

  // Respeito dinâmico a prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Dispara os indicadores circulares uma única vez ao entrar na área visível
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
      { threshold: 0.15 }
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

  const handleToggleWhy = useCallback(
    (itemId: string, subject: string) => {
      setOpenWhyId((prev) => {
        const next = prev === itemId ? null : itemId;
        setAnnouncement(
          next
            ? `Explicação ilustrativa aberta para ${subject}.`
            : `Explicação ilustrativa fechada para ${subject}.`
        );
        return next;
      });
    },
    []
  );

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
      data-selected-minutes={selectedMinutes}
      data-total-minutes={totalMinutes}
      data-activity-count={items.length}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="moy-dp-section border-t border-[#E4DEC9]"
    >
      {/* Região live acessível para leitores de tela */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="mx-auto max-w-[1280px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* COLUNA EDITORIAL + SELETOR DE TEMPO (Ordem mobile: 1 Título -> 2 Benefício -> 3 Seletor) */}
          <div className="min-w-0 lg:col-span-5 lg:sticky lg:top-8">
            <div className="mb-4 inline-flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-block h-[2px] w-6 rounded-full bg-[#EA731A]"
              />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#082446]">
                SEU PLANO DIÁRIO
              </span>
            </div>

            <h2
              id="moy-daily-plan-h2"
              className="moy-dp-heading text-[2rem] font-extrabold leading-[1.1] tracking-[-0.025em] text-[#082446] sm:text-[2.45rem] lg:text-[2.75rem]"
            >
              Saiba exatamente o que estudar hoje.
            </h2>

            <p className="mt-5 text-base leading-[1.65] text-[#2A3F59] sm:text-lg">
              A MOY organiza seu tempo, suas prioridades e os conteúdos do seu edital em um
              plano diário que cabe na sua rotina.
            </p>

            <p className="mt-5 border-l-2 border-[#EA731A] pl-4 text-base font-semibold leading-[1.55] text-[#082446]">
              Menos tempo decidindo por onde começar. Mais tempo estudando.
            </p>

            {/* Interação: Quanto tempo você tem hoje? */}
            <div className="mt-8 rounded-2xl border border-[#E4DEC9] bg-white/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  id="moy-dp-time-label"
                  className="moy-dp-heading flex items-center gap-2 text-sm font-bold text-[#082446]"
                >
                  <Clock className="h-4 w-4 shrink-0 text-[#082446]" aria-hidden="true" />
                  <span>Quanto tempo você tem hoje?</span>
                </p>

                {selectedMinutes !== DAILY_PLAN_DEFAULT_DURATION && (
                  <button
                    type="button"
                    data-dp-reset-btn="true"
                    onClick={handleResetDefault}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#082446] underline decoration-[#EA731A] underline-offset-4 transition-colors hover:bg-[#F4F1E8]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Voltar para 1h40</span>
                  </button>
                )}
              </div>

              <div
                role="radiogroup"
                aria-labelledby="moy-dp-time-label"
                className="mt-3 flex flex-wrap gap-2"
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
                      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? "moy-dp-time-active border-[#082446] bg-[#082446] text-white"
                          : "border-[#D9D2BE] bg-white text-[#082446] hover:border-[#082446] hover:bg-[#F4F1E8]"
                      }`}
                    >
                      {active && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[#EA731A]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#3B4F68]">
                Exemplo ilustrativo: escolher outro tempo reorganiza a duração do dia sem
                alterar o seu progresso nas disciplinas.
              </p>
            </div>
          </div>

          {/* COLUNA DIREITA — FOLHA EDITORIAL DO PLANO DIÁRIO (Ordem mobile: 4 Resumo -> 5 Atividades -> 6 Ação Principal) */}
          <div
            className={`min-w-0 lg:col-span-7 ${inView ? "moy-dp-animate-in" : ""}`}
          >
            <div className="moy-dp-sheet rounded-3xl p-5 sm:p-8">
              {/* 4. Resumo diário */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAD9] pb-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="moy-dp-heading text-xl font-bold text-[#082446] sm:text-2xl">
                      Plano de hoje
                    </h3>
                    <span
                      data-dp-illustrative-badge="true"
                      className="inline-flex items-center rounded-full border border-[#DDD5BE] bg-[#F4F1E8] px-3 py-0.5 text-xs font-semibold text-[#082446]"
                    >
                      Exemplo ilustrativo
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3B4F68]">
                    {activeOption.summaryText}
                  </p>
                </div>

                <div className="shrink-0 rounded-2xl border border-[#E4DEC9] bg-[#FAF8F2] px-4 py-2.5 text-left sm:text-right">
                  <p
                    data-dp-total-label="true"
                    className="moy-dp-heading text-lg font-extrabold text-[#082446]"
                  >
                    {activeOption.totalLabel}
                  </p>
                  <p className="text-xs font-medium text-[#3B4F68]">
                    {items.length} atividades · {totalMinutes} min no total
                  </p>
                </div>
              </div>

              {/* Barra proporcional de distribuição do tempo */}
              <div className="mt-4" aria-hidden="true">
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#EFEAD9]">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="moy-dp-bar-segment h-full"
                      style={{
                        width: `${(item.minutes / totalMinutes) * 100}%`,
                        backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Faixa discreta: Próxima atividade recomendada */}
              <div
                data-dp-next-recommended="true"
                className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EA731A]/35 bg-[#FFF9F2] px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Sparkles
                    className="h-4 w-4 shrink-0 text-[#9A4304]"
                    aria-hidden="true"
                  />
                  <p className="min-w-0 text-sm text-[#082446]">
                    <span className="font-bold">Próxima atividade recomendada:</span>{" "}
                    <span>
                      {firstActivity.subject} — {firstActivity.topic} ({firstActivity.minutes} min)
                    </span>
                  </p>
                </div>
              </div>

              {/* 5. Lista ordenada de atividades */}
              <ol className="mt-5 space-y-3.5" aria-label="Atividades do plano diário">
                {items.map((item) => {
                  const whyOpen = openWhyId === item.id;
                  const whyPanelId = `moy-dp-why-panel-${item.id}`;
                  return (
                    <li
                      key={item.id}
                      data-dp-item={item.id}
                      data-dp-item-minutes={item.minutes}
                      data-dp-item-progress={item.progress}
                      className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
                        item.isNextRecommended
                          ? "border-[#EA731A]/45 bg-[#FFFDF9]"
                          : "border-[#EAE5D6] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3.5">
                          <span
                            aria-hidden="true"
                            className={`moy-dp-heading mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                              item.isNextRecommended
                                ? "bg-[#082446] text-white"
                                : "bg-[#F4F1E8] text-[#082446]"
                            }`}
                          >
                            {item.order}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="moy-dp-heading text-base font-bold text-[#082446] sm:text-lg">
                                {item.subject}
                              </h4>
                              {item.isNextRecommended && (
                                <span className="inline-flex items-center rounded-full bg-[#082446] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                  Comece aqui
                                </span>
                              )}
                            </div>

                            <p className="mt-0.5 text-sm font-semibold text-[#1D3557]">
                              {item.topic}
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-[#3B4F68]">
                              {item.activity}
                            </p>
                          </div>
                        </div>

                        {/* Tempo individual claramente distinto do progresso ilustrativo */}
                        <div className="flex shrink-0 flex-wrap items-center gap-4">
                          <div className="text-left sm:text-right">
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#4B5E75]">
                              Duração
                            </span>
                            <span
                              data-dp-duration-text={item.id}
                              className="moy-dp-heading text-sm font-bold text-[#082446]"
                            >
                              {item.minutes} min
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <MoyProgressRing
                              progress={item.progress}
                              label={`Progresso ilustrativo em ${item.subject}`}
                              delayMs={item.delayMs}
                              trigger={inView}
                              reducedMotion={reducedMotion}
                              size={38}
                            />
                            <div>
                              <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#4B5E75]">
                                Progresso
                              </span>
                              <span
                                data-dp-progress-text={item.id}
                                className="moy-dp-heading text-sm font-bold text-[#082446]"
                              >
                                {item.progress}%
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Ação discreta: Por que estudar isso? */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1ECDD] pt-3">
                        <button
                          ref={(node) => {
                            whyBtnRefs.current[item.id] = node;
                          }}
                          type="button"
                          data-dp-why-btn={item.id}
                          aria-expanded={whyOpen}
                          aria-controls={whyPanelId}
                          onClick={() => handleToggleWhy(item.id, item.subject)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-[#082446] transition-colors hover:bg-[#F4F1E8]"
                        >
                          <HelpCircle
                            className="h-4 w-4 shrink-0 text-[#9A4304]"
                            aria-hidden="true"
                          />
                          <span>Por que estudar isso?</span>
                        </button>
                      </div>

                      {whyOpen && (
                        <div
                          id={whyPanelId}
                          role="region"
                          aria-label={`Explicação para ${item.subject}`}
                          data-dp-why-panel={item.id}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              handleCloseWhy(item.id, item.subject);
                            }
                          }}
                          className="moy-dp-panel-reveal mt-2 rounded-xl border border-[#E4DEC9] bg-[#FAF8F2] p-4"
                        >
                          <p className="text-sm leading-relaxed text-[#1E334D]">
                            {item.whyStudy}
                          </p>
                          <div className="mt-3">
                            <button
                              type="button"
                              data-dp-why-close={item.id}
                              onClick={() => handleCloseWhy(item.id, item.subject)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D4CCB6] bg-white px-3 py-1.5 text-xs font-semibold text-[#082446] transition-colors hover:bg-[#F4F1E8]"
                            >
                              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Fechar explicação</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>

              {/* 6. Ação principal visualmente destacada */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFEAD9] pt-6">
                <p className="min-w-0 flex-1 text-sm leading-relaxed text-[#3B4F68]">
                  Comece pela atividade 01 e avance no seu ritmo, sem perder tempo montando
                  planilhas.
                </p>

                <button
                  ref={startCtaRef}
                  type="button"
                  data-dp-start-cta="true"
                  aria-expanded={startDemoOpen}
                  aria-controls="moy-dp-start-demo-panel"
                  onClick={handleOpenStartDemo}
                  className="moy-dp-cta-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#082446] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0F3460]"
                >
                  <Play className="h-4 w-4 shrink-0 text-[#EA731A]" aria-hidden="true" />
                  <span>Começar meus estudos</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Experiência ilustrativa local da ação principal (zero envio ao servidor / zero cadastro) */}
              {startDemoOpen && (
                <div
                  id="moy-dp-start-demo-panel"
                  role="region"
                  aria-labelledby="moy-dp-start-title"
                  data-dp-start-panel="true"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      handleCloseStartDemo();
                    }
                  }}
                  className="moy-dp-panel-reveal mt-5 rounded-2xl border border-[#082446]/20 bg-[#F4F1E8] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-full bg-[#082446] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Exemplo ilustrativo local
                      </span>
                      <h4
                        id="moy-dp-start-title"
                        className="moy-dp-heading mt-2 text-base font-bold text-[#082446]"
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
                        dado foi enviado e nenhuma conta foi criada.
                      </p>
                    </div>

                    <button
                      type="button"
                      data-dp-start-close="true"
                      onClick={handleCloseStartDemo}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CFC7B0] bg-white px-3.5 py-2 text-xs font-semibold text-[#082446] transition-colors hover:bg-[#FAF8F2]"
                    >
                      <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Fechar demonstração</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
