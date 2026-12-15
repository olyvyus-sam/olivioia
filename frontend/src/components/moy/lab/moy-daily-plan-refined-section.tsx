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
import "./moy-daily-plan-refined.css";

export interface MoyDailyPlanRefinedSectionProps {
  /** Identificador de âncora da terceira seção (padrão: "plano-diario") */
  id?: string;
}

const BAR_COLORS = ["#082446", "#EA731A", "#2A4D77"] as const;

export function MoyDailyPlanRefinedSection({
  id = "plano-diario",
}: MoyDailyPlanRefinedSectionProps) {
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
      { threshold: 0.12 }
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
      data-moy-daily-plan-version="v2-refined"
      data-selected-minutes={selectedMinutes}
      data-total-minutes={totalMinutes}
      data-activity-count={items.length}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      className="moy-dp2-section border-t border-[#E4DEC9]"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="moy-dp2-container py-14 sm:py-16 lg:py-20" data-dp-container="true">
        <div className="moy-dp2-grid">
          {/* ÁREA 1 (INTRO + SELETOR) — Desktop: Topo Esquerdo | Mobile: 1 -> 2 -> 3 */}
          <div className="moy-dp2-area-intro" data-dp-col-intro="true">
            <div className="mb-3.5 inline-flex items-center gap-2.5">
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
              className="moy-dp2-heading moy-dp2-h2 font-extrabold text-[#082446]"
            >
              Saiba exatamente o que estudar hoje.
            </h2>

            <p className="moy-dp2-lead mt-4 text-[#2A3F59]">
              A MOY organiza seu tempo, suas prioridades e os conteúdos do seu edital em um
              plano diário que cabe na sua rotina.
            </p>

            <p className="moy-dp2-aux mt-4 border-l-2 border-[#EA731A] pl-3.5 font-semibold text-[#082446]">
              Menos tempo decidindo por onde começar. Mais tempo estudando.
            </p>

            {/* Seletor de disponibilidade harmonizado em linha única no desktop */}
            <div className="mt-6 rounded-2xl border border-[#E4DEC9] bg-white/85 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  id="moy-dp-time-label"
                  className="moy-dp2-heading flex items-center gap-2 text-sm font-bold text-[#082446]"
                >
                  <Clock className="h-4 w-4 shrink-0 text-[#082446]" aria-hidden="true" />
                  <span>Quanto tempo você tem hoje?</span>
                </p>

                {selectedMinutes !== DAILY_PLAN_DEFAULT_DURATION && (
                  <button
                    type="button"
                    data-dp-reset-btn="true"
                    onClick={handleResetDefault}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#082446] underline decoration-[#EA731A] underline-offset-4 transition-colors hover:bg-[#F4F1E8]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Voltar para 1h40</span>
                  </button>
                )}
              </div>

              <div
                role="radiogroup"
                aria-labelledby="moy-dp-time-label"
                data-dp-time-group="true"
                className="moy-dp2-time-grid mt-3"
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
                      className={`moy-dp2-btn-text inline-flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl border px-2 py-2 font-semibold transition-colors ${
                        active
                          ? "moy-dp2-time-active border-[#082446] bg-[#082446] text-white"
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

              <p className="mt-2.5 text-xs leading-relaxed text-[#3B4F68]">
                Exemplo ilustrativo: escolher outro tempo reorganiza a duração do dia sem
                alterar o seu progresso nas disciplinas.
              </p>
            </div>
          </div>

          {/* ÁREA 2 (FOLHA DO PLANO DIÁRIO) — Desktop: Coluna Direita 59% | Mobile: 4 -> 5 */}
          <div
            data-dp-col-sheet="true"
            className={`moy-dp2-area-sheet ${inView ? "moy-dp2-animate-in" : ""}`}
          >
            <div className="moy-dp2-sheet rounded-3xl p-5 sm:p-6 lg:p-7">
              {/* Cabeçalho compacto em 2 linhas limpas */}
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="moy-dp2-heading moy-dp2-panel-title font-bold text-[#082446]">
                  Plano de hoje
                </h3>
                <p
                  data-dp-total-label="true"
                  className="moy-dp2-heading text-xl font-extrabold text-[#082446]"
                >
                  {activeOption.totalLabel}
                </p>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="moy-dp2-aux text-[#3B4F68]">
                  {items.length} atividades · {totalMinutes} min no total —{" "}
                  <span>{activeOption.summaryText}</span>
                </p>
                <span
                  data-dp-illustrative-badge="true"
                  className="inline-flex shrink-0 items-center rounded-full border border-[#DDD5BE] bg-[#F4F1E8] px-3 py-0.5 text-xs font-semibold text-[#082446]"
                >
                  Exemplo ilustrativo
                </span>
              </div>

              {/* Barra proporcional de distribuição do tempo com espaçamento contido */}
              <div className="my-4" aria-hidden="true">
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#EFEAD9]">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="moy-dp2-bar-segment h-full"
                      style={{
                        width: `${(item.minutes / totalMinutes) * 100}%`,
                        backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Lista harmonizada de cartões de disciplinas */}
              <ol className="space-y-3" aria-label="Atividades do plano diário">
                {items.map((item) => {
                  const whyOpen = openWhyId === item.id;
                  const whyPanelId = `moy-dp-why-panel-${item.id}`;
                  return (
                    <li
                      key={item.id}
                      data-dp-item={item.id}
                      data-dp-item-minutes={item.minutes}
                      data-dp-item-progress={item.progress}
                      className={`moy-dp2-card rounded-2xl border px-4 py-3.5 transition-colors sm:px-5 sm:py-4 ${
                        item.isNextRecommended
                          ? "border-[#EA731A]/45 bg-[#FFFDF9]"
                          : "border-[#EAE5D6] bg-white"
                      }`}
                    >
                      <div className="moy-dp2-card-row flex flex-col gap-3 sm:grid">
                        {/* Eixo 1: Número */}
                        <span
                          aria-hidden="true"
                          className={`moy-dp2-heading inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                            item.isNextRecommended
                              ? "bg-[#082446] text-white"
                              : "bg-[#F4F1E8] text-[#082446]"
                          }`}
                        >
                          {item.order}
                        </span>

                        {/* Eixo 2: Disciplina, Assunto, Atividade + Ação integrada */}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="moy-dp2-heading moy-dp2-subject font-bold text-[#082446]">
                              {item.subject}
                            </h4>
                            {item.isNextRecommended && (
                              <span className="inline-flex items-center rounded-full bg-[#082446] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                Comece aqui
                              </span>
                            )}
                          </div>
                          <p className="moy-dp2-topic mt-0.5 font-semibold text-[#1D3557]">
                            {item.topic}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <p className="moy-dp2-aux text-[#3B4F68]">{item.activity}</p>
                            <button
                              ref={(node) => {
                                whyBtnRefs.current[item.id] = node;
                              }}
                              type="button"
                              data-dp-why-btn={item.id}
                              aria-expanded={whyOpen}
                              aria-controls={whyPanelId}
                              onClick={() => handleToggleWhy(item.id, item.subject)}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#082446] underline decoration-[#EA731A]/70 underline-offset-4 transition-colors hover:bg-[#F4F1E8]"
                            >
                              <HelpCircle
                                className="h-3.5 w-3.5 shrink-0 text-[#9A4304]"
                                aria-hidden="true"
                              />
                              <span>Por que estudar isso?</span>
                            </button>
                          </div>
                        </div>

                        {/* Eixo 3: Duração + Indicador Circular 48px com % centralizado */}
                        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[#F1ECDD] pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
                          <div className="min-w-[68px] text-left sm:text-right">
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#4B5E75]">
                              Duração
                            </span>
                            <span
                              data-dp-duration-text={item.id}
                              className="moy-dp2-heading text-sm font-bold text-[#082446]"
                            >
                              {item.minutes} min
                            </span>
                          </div>

                          <div
                            className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center"
                            data-dp-ring-wrap={item.id}
                          >
                            <MoyProgressRing
                              progress={item.progress}
                              label={`Progresso ilustrativo em ${item.subject}`}
                              delayMs={item.delayMs}
                              trigger={inView}
                              reducedMotion={reducedMotion}
                              size={48}
                            />
                            <span
                              data-dp-progress-text={item.id}
                              aria-hidden="true"
                              className="moy-dp2-heading pointer-events-none absolute text-[11px] font-extrabold text-[#082446]"
                            >
                              {item.progress}%
                            </span>
                          </div>
                        </div>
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
                          className="moy-dp2-panel-reveal mt-1 rounded-xl border border-[#E4DEC9] bg-[#FAF8F2] p-3.5"
                        >
                          <p className="moy-dp2-aux text-[#1E334D]">{item.whyStudy}</p>
                          <div className="mt-2.5">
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
            </div>
          </div>

          {/* ÁREA 3 (PRÓXIMA ATIVIDADE + AÇÃO PRINCIPAL) — Desktop: Inferior Esquerdo | Mobile: 6 -> 7 */}
          <div className="moy-dp2-area-action space-y-4" data-dp-col-action="true">
            <div
              data-dp-next-recommended="true"
              className="rounded-2xl border border-[#EA731A]/40 bg-[#FFF9F2] px-4 py-3.5"
            >
              <div className="flex items-start gap-2.5">
                <Sparkles
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#9A4304]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#9A4304]">
                    Próxima atividade recomendada
                  </p>
                  <p className="moy-dp2-aux mt-0.5 font-semibold text-[#082446]">
                    {firstActivity.subject} — {firstActivity.topic} ({firstActivity.minutes} min)
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                ref={startCtaRef}
                type="button"
                data-dp-start-cta="true"
                aria-expanded={startDemoOpen}
                aria-controls="moy-dp-start-demo-panel"
                onClick={handleOpenStartDemo}
                className="moy-dp2-cta-primary moy-dp2-btn-text inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#082446] px-6 py-3 font-bold text-white shadow-sm transition-colors hover:bg-[#0F3460]"
              >
                <Play className="h-4 w-4 shrink-0 text-[#EA731A]" aria-hidden="true" />
                <span>Começar meus estudos</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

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
                  className="moy-dp2-panel-reveal rounded-2xl border border-[#082446]/20 bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-full bg-[#082446] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Exemplo ilustrativo local
                      </span>
                      <h4
                        id="moy-dp-start-title"
                        className="moy-dp2-heading mt-2 text-base font-bold text-[#082446]"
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
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CFC7B0] bg-[#FAF8F2] px-3 py-2 text-xs font-semibold text-[#082446] transition-colors hover:bg-[#F4F1E8]"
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
