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
import "./moy-product-experience-v2.css";

export interface MoyProductExperienceV2Props {
  /** Identificador de âncora da terceira seção (padrão: "plano-diario") */
  id?: string;
}

const BAR_COLORS = ["#082446", "#EA731A", "#3B6D9E"] as const;

export function MoyProductExperienceV2({
  id = "plano-diario",
}: MoyProductExperienceV2Props) {
  const [selectedMinutes, setSelectedMinutes] = useState<DailyPlanDurationMinutes>(
    DAILY_PLAN_DEFAULT_DURATION
  );
  const [openWhyId, setOpenWhyId] = useState<string | null>(null);
  const [startDemoOpen, setStartDemoOpen] = useState<boolean>(false);
  const [inView, setInView] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isHighTextZoom, setIsHighTextZoom] = useState<boolean>(false);
  const [rootFontScale, setRootFontScale] = useState<number>(1);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(false);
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
    if (typeof window === "undefined") return;
    const syncEnv = () => {
      const fs = parseFloat(window.getComputedStyle(document.documentElement).fontSize || "16");
      const safeFs = Number.isFinite(fs) && fs > 0 ? fs : 16;
      setRootFontScale(safeFs / 16);
      setIsHighTextZoom(safeFs >= 21);
      setIsMobileViewport(window.innerWidth <= 767);
    };
    syncEnv();
    const ro = new ResizeObserver(syncEnv);
    ro.observe(document.documentElement);
    const mo = new MutationObserver(syncEnv);
    mo.observe(document.head, { childList: true, subtree: true, characterData: true });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] });
    window.addEventListener("resize", syncEnv);
    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", syncEnv);
    };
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (openWhyId) {
          const prevId = openWhyId;
          setOpenWhyId(null);
          requestAnimationFrame(() => whyBtnRefs.current[prevId]?.focus({ preventScroll: true }));
        } else if (startDemoOpen) {
          setStartDemoOpen(false);
          requestAnimationFrame(() => startCtaRef.current?.focus({ preventScroll: true }));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openWhyId, startDemoOpen]);

  const handleSelectMinutes = useCallback((mins: DailyPlanDurationMinutes) => {
    setSelectedMinutes(mins);
    const opt = getDailyPlanOption(mins);
    const nextItems = buildDailyPlanItems(mins);
    setOpenWhyId((prev) => (prev && nextItems.some((item) => item.id === prev) ? prev : null));
    setAnnouncement(`Plano ilustrativo ajustado para ${opt.totalLabel}, com ${nextItems.length} atividades.`);
  }, []);

  const handleResetDefault = useCallback(() => {
    handleSelectMinutes(DAILY_PLAN_DEFAULT_DURATION);
  }, [handleSelectMinutes]);

  const handleCloseWhy = useCallback((itemId: string) => {
    setOpenWhyId(null);
    requestAnimationFrame(() => whyBtnRefs.current[itemId]?.focus({ preventScroll: true }));
  }, []);

  const handleCloseStartDemo = useCallback(() => {
    setStartDemoOpen(false);
    requestAnimationFrame(() => startCtaRef.current?.focus({ preventScroll: true }));
  }, []);

  const baseRing = isMobileViewport ? 124 : 148;
  const ringSize =
    rootFontScale <= 1.05
      ? baseRing
      : Math.min(256, Math.round(baseRing * Math.min(2.0, rootFontScale * 0.94)));

  return (
    <section
      id={id}
      ref={sectionRef}
      aria-labelledby="moy-pe2-title"
      data-moy-pe2="true"
      data-selected-minutes={selectedMinutes}
      data-total-minutes={totalMinutes}
      data-text-zoom={isHighTextZoom ? "high" : "normal"}
      className="moy-pe2-section"
    >
      <div className="moy-pe2-arc moy-pe2-arc-left" aria-hidden="true" />
      <div className="moy-pe2-arc moy-pe2-arc-right" aria-hidden="true" />

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="moy-pe2-container">
        {/* 1. Cabeçalho editorial centralizado */}
        <header className="moy-pe2-header">
          <div className="moy-pe2-eyebrow-row">
            <span className="moy-pe2-heading moy-pe2-eyebrow">PLANO DIÁRIO MOY</span>
            <span className="moy-pe2-badge-demo">Exemplo ilustrativo</span>
          </div>

          <h2 id="moy-pe2-title" className="moy-pe2-heading moy-pe2-h2">
            Seu tempo. Seu plano.{" "}
            <span className="moy-pe2-accent">Seu ritmo.</span>
          </h2>

          <p className="olivio-no-justify moy-pe2-lead">
            A MOY organiza seus estudos de acordo com o tempo que você tem hoje, sem perder de
            vista o que realmente importa para sua aprovação.
          </p>
        </header>

        {/* 2. Seletor interativo de disponibilidade */}
        <div className="moy-pe2-selector-wrap">
          <div className="moy-pe2-selector-label-row">
            <span id="moy-pe2-time-label" className="moy-pe2-heading moy-pe2-selector-label">
              Quanto tempo você tem hoje?
            </span>
            {selectedMinutes !== DAILY_PLAN_DEFAULT_DURATION && (
              <button
                type="button"
                data-moy-pe2-reset="true"
                onClick={handleResetDefault}
                className="moy-pe2-heading moy-pe2-reset-btn"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
                <span>Voltar para 1h40</span>
              </button>
            )}
          </div>

          <div
            role="radiogroup"
            aria-labelledby="moy-pe2-time-label"
            className="moy-pe2-pill"
          >
            {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
              const active = opt.minutes === selectedMinutes;
              return (
                <button
                  key={opt.minutes}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-moy-pe2-time={opt.minutes}
                  onClick={() => handleSelectMinutes(opt.minutes)}
                  className="moy-pe2-heading moy-pe2-time-btn"
                >
                  {active && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Palco interativo do Plano Diário (Marfim/Branco sobre Azul-Marinho) */}
        <div className="moy-pe2-board" data-moy-pe2-board="true">
          <div className="moy-pe2-board-head">
            <div className="moy-pe2-board-meta">
              <span className="moy-pe2-heading moy-pe2-board-title">Plano de hoje</span>
              <span
                data-moy-pe2-total-badge="true"
                className="moy-pe2-heading moy-pe2-board-total"
              >
                <Clock className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                <span>{activeOption.totalLabel}</span>
              </span>
              <span className="text-sm font-semibold text-[#344C66]">
                {items.length} atividades organizadas
              </span>
            </div>

            {firstActivity && (
              <div className="moy-pe2-next-pill" data-moy-pe2-next="true">
                <Sparkles className="h-4 w-4 shrink-0 text-[#EA731A]" aria-hidden="true" />
                <span>
                  <strong className="moy-pe2-heading font-extrabold">
                    Próxima atividade recomendada:
                  </strong>{" "}
                  {firstActivity.subject} — {firstActivity.topic} ({firstActivity.minutes} min)
                </span>
              </div>
            )}
          </div>

          {/* Barra proporcional contínua da distribuição de tempo */}
          <div className="moy-pe2-bar-wrap" aria-hidden="true">
            <div className="moy-pe2-bar-track">
              {items.map((item, idx) => {
                const pct = totalMinutes > 0 ? (item.minutes / totalMinutes) * 100 : 0;
                return (
                  <div
                    key={item.id}
                    className="moy-pe2-bar-seg"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Grade de disciplinas com anéis ilustrativos independentes (35% / 70% / 25%) */}
          <ol
            className="moy-pe2-grid"
            data-cols={items.length === 2 ? "2" : "3"}
          >
            {items.map((item) => (
              <li
                key={item.id}
                data-moy-pe2-item={item.id}
                data-item-minutes={item.minutes}
                data-item-progress={item.progress}
                className="moy-pe2-item"
              >
                <span className="moy-pe2-heading moy-pe2-order-tag">
                  Etapa {item.order}
                  {item.isNextRecommended ? " • Prioridade agora" : ""}
                </span>

                <div className="moy-pe2-ring-wrap">
                  <div className="moy-pe2-ring-box">
                    <MoyProgressRing
                      progress={item.progress}
                      label={item.subject}
                      delayMs={item.delayMs}
                      trigger={inView}
                      reducedMotion={reducedMotion}
                      size={ringSize}
                    />
                    <span
                      aria-hidden="true"
                      className="moy-pe2-heading moy-pe2-ring-pct"
                    >
                      {item.progress}%
                    </span>
                  </div>
                  <span className="moy-pe2-ring-caption">Evolução na disciplina</span>
                </div>

                <h3 className="moy-pe2-heading moy-pe2-subject">{item.subject}</h3>
                <p className="olivio-no-justify moy-pe2-topic">{item.topic}</p>
                <p className="olivio-no-justify moy-pe2-activity">{item.activity}</p>

                <div className="moy-pe2-item-footer">
                  <span
                    data-moy-pe2-duration={item.id}
                    className="moy-pe2-heading moy-pe2-duration-pill"
                  >
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.minutes} min</span>
                  </span>

                  <button
                    ref={(el) => {
                      whyBtnRefs.current[item.id] = el;
                    }}
                    type="button"
                    data-moy-pe2-why-btn={item.id}
                    aria-expanded={openWhyId === item.id}
                    onClick={() => setOpenWhyId(item.id)}
                    className="moy-pe2-heading moy-pe2-why-btn"
                  >
                    <span>Por que este assunto?</span>
                    <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* 4. CTA principal sobre o fundo azul-marinho */}
        <div className="moy-pe2-cta-wrap">
          <button
            ref={startCtaRef}
            type="button"
            data-moy-pe2-cta="true"
            onClick={() => setStartDemoOpen(true)}
            className="moy-pe2-heading moy-pe2-cta-btn"
          >
            <span>Começar meus estudos</span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
          <p className="olivio-no-justify moy-pe2-cta-note">
            Exemplo ilustrativo — nenhuma informação é enviada ao servidor nesta demonstração.
          </p>
        </div>
      </div>

      {/* Diálogo acessível: "Por que este assunto?" (não altera altura da seção) */}
      {openWhyItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="moy-pe2-why-dialog-title"
          data-moy-pe2-why-dialog="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#082446]/65 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseWhy(openWhyItem.id);
          }}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 text-[#082446] shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="moy-pe2-heading text-xs font-extrabold uppercase tracking-[0.14em] text-[#B54F08]">
                  Recomendação ilustrativa MOY
                </span>
                <h3
                  id="moy-pe2-why-dialog-title"
                  className="moy-pe2-heading mt-1 text-xl font-extrabold text-[#082446]"
                >
                  {openWhyItem.subject} — {openWhyItem.topic}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar explicação"
                onClick={() => handleCloseWhy(openWhyItem.id)}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#082446]/15 text-[#082446] hover:bg-[#EDF3F9]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="olivio-no-justify mt-4 text-base leading-relaxed text-[#344C66]">
              {openWhyItem.whyStudy}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E2D6] pt-4 text-sm text-[#344C66]">
              <span>
                Tempo reservado hoje: <strong className="text-[#082446]">{openWhyItem.minutes} min</strong>
              </span>
              <span>
                Evolução ilustrativa: <strong className="text-[#082446]">{openWhyItem.progress}%</strong>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Diálogo acessível: demonstração local do CTA "Começar meus estudos" */}
      {startDemoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="moy-pe2-start-dialog-title"
          data-moy-pe2-start-dialog="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#082446]/65 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseStartDemo();
          }}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 text-[#082446] shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="moy-pe2-heading text-xs font-extrabold uppercase tracking-[0.14em] text-[#B54F08]">
                  Demonstração local • Exemplo ilustrativo
                </span>
                <h3
                  id="moy-pe2-start-dialog-title"
                  className="moy-pe2-heading mt-1 text-xl font-extrabold text-[#082446]"
                >
                  Seu plano de {activeOption.totalLabel} está pronto
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar demonstração"
                onClick={handleCloseStartDemo}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#082446]/15 text-[#082446] hover:bg-[#EDF3F9]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="olivio-no-justify mt-4 text-base leading-relaxed text-[#344C66]">
              Nesta demonstração interativa, a próxima atividade seria{" "}
              <strong className="text-[#082446]">
                {firstActivity?.subject} — {firstActivity?.topic} ({firstActivity?.minutes} min)
              </strong>
              . Nenhum dado é enviado ao servidor e nenhum cadastro real é criado neste ambiente de
              demonstração.
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={handleCloseStartDemo}
                className="moy-pe2-heading inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#082446] px-6 text-base font-bold text-white hover:bg-[#10325C]"
              >
                Continuar explorando
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
