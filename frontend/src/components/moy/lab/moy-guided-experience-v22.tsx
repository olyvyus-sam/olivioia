"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSearch,
  FileText,
  Landmark,
  Pause,
  Play,
  RotateCcw,
  Scale,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";
import {
  SMART_FLOW_AUTO_ADVANCE_MS,
  SMART_FLOW_DURATIONS,
  SMART_FLOW_ROLES,
  buildRoutineDistribution,
  type SmartFlowDurationMinutes,
  type SmartFlowRoleId,
} from "./smart-flow-data";
import { MoyProgressRing } from "./moy-progress-ring";
import "./moy-guided-experience-v22.css";

type DocScenarioState =
  | "complementary_detected"
  | "locating_complementary"
  | "awaiting_confirmation"
  | "unconfirmed_blocked"
  | "confirmed_plan_ready";

interface FiveStepMeta {
  index: number;
  num: string;
  title: string;
  desc: string;
}

const FIVE_STEPS: FiveStepMeta[] = [
  {
    index: 0,
    num: "01",
    title: "Envie seu edital",
    desc: "A MOY identifica as informações do seu concurso.",
  },
  {
    index: 1,
    num: "02",
    title: "Escolha seu cargo",
    desc: "A plataforma separa somente o conteúdo da sua vaga.",
  },
  {
    index: 2,
    num: "03",
    title: "Descubra o que estudar",
    desc: "As disciplinas e os assuntos são organizados com clareza.",
  },
  {
    index: 3,
    num: "04",
    title: "Organize sua rotina",
    desc: "Você informa quanto tempo tem disponível por dia.",
  },
  {
    index: 4,
    num: "05",
    title: "Receba seu plano",
    desc: "Veja exatamente o que estudar em cada dia.",
  },
];

const ROLE_ICONS: Record<SmartFlowRoleId, typeof Briefcase> = {
  "analista-adm": Briefcase,
  "tecnico-jud": Scale,
  "auditor-fiscal": Landmark,
};

const EVOLUTION_PCTS = [35, 70, 25] as const;
const EVOLUTION_DELAYS = [200, 400, 600] as const;
const EVOLUTION_GUIDANCE = [
  "Prioridade alta hoje.",
  "Em consolidação.",
  "Retomar em breve.",
] as const;

function InertPanel({
  active,
  children,
  className,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { active: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (el) el.inert = !active;
  }, [active]);

  return (
    <div
      ref={ref}
      data-active={active ? "true" : "false"}
      aria-hidden={!active}
      className={className}
      {...rest}
    >
      {children}
    </div>
  );
}

export function MoyGuidedExperienceV22({
  id = "como-funciona",
}: {
  id?: string;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const carouselModuleRef = useRef<HTMLDivElement | null>(null);
  const evolutionModuleRef = useRef<HTMLElement | null>(null);
  const evidenceTriggerRef = useRef<HTMLButtonElement | null>(null);
  const docTriggerRef = useRef<HTMLButtonElement | null>(null);

  const [activeStep, setActiveStep] = useState<number>(0);
  const [selectedRoleId, setSelectedRoleId] = useState<SmartFlowRoleId>("analista-adm");
  const [selectedDuration, setSelectedDuration] = useState<SmartFlowDurationMinutes>(60);
  const [evidenceModalIdx, setEvidenceModalIdx] = useState<number | null>(null);

  const [docFlowActive, setDocFlowActive] = useState<boolean>(false);
  const [docState, setDocState] = useState<DocScenarioState>("complementary_detected");
  const [blockNotice, setBlockNotice] = useState<string | null>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [carouselInView, setCarouselInView] = useState<boolean>(true);
  const [tabVisible, setTabVisible] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [completed, setCompleted] = useState<boolean>(false);

  const [ringsTriggeredOnce, setRingsTriggeredOnce] = useState<boolean>(false);
  const [ringAnimRuns, setRingAnimRuns] = useState<number>(0);

  const selectedRole = useMemo(
    () => SMART_FLOW_ROLES.find((r) => r.id === selectedRoleId) ?? SMART_FLOW_ROLES[0],
    [selectedRoleId]
  );
  const dailyPlan = useMemo(
    () => buildRoutineDistribution(selectedRoleId, selectedDuration),
    [selectedRoleId, selectedDuration]
  );

  const planUnlocked = !docFlowActive || docState === "confirmed_plan_ready";

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setIsPlaying(false);
    };
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // Observa o módulo do carrossel (pausa automática fora da viewport)
  useEffect(() => {
    const el = carouselModuleRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setRingsTriggeredOnce(true);
      setRingAnimRuns((n) => (n === 0 ? 1 : n));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
        setCarouselInView(visible);
        if (visible) {
          setRingsTriggeredOnce((prev) => {
            if (!prev) setRingAnimRuns(1);
            return true;
          });
        }
      },
      { threshold: [0, 0.15, 0.35] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Também garante disparo dos anéis caso o usuário role direto para o módulo Sua Evolução no mobile
  useEffect(() => {
    const el = evolutionModuleRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRingsTriggeredOnce((prev) => {
            if (!prev) setRingAnimRuns(1);
            return true;
          });
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (evidenceModalIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEvidenceModalIdx(null);
        evidenceTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [evidenceModalIdx]);

  // Ciclo automático: 4 transições (0->1->2->3->4), 4.500ms cada, encerra no 5º slide
  useEffect(() => {
    if (
      reducedMotion ||
      !isPlaying ||
      completed ||
      !carouselInView ||
      !tabVisible ||
      docFlowActive ||
      evidenceModalIdx !== null
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveStep((prev) => {
        if (prev >= 4) {
          setCompleted(true);
          setIsPlaying(false);
          return 4;
        }
        const next = prev + 1;
        if (next === 4) {
          setCompleted(true);
          setIsPlaying(false);
        }
        return next;
      });
    }, SMART_FLOW_AUTO_ADVANCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    activeStep,
    reducedMotion,
    isPlaying,
    completed,
    carouselInView,
    tabVisible,
    docFlowActive,
    evidenceModalIdx,
  ]);

  const goToStep = useCallback(
    (target: number) => {
      if (docFlowActive && !planUnlocked && target >= 2) {
        setBlockNotice(
          "Confirme primeiro o documento complementar para liberar as disciplinas e o plano diário."
        );
        return;
      }
      setBlockNotice(null);
      setEvidenceModalIdx(null);
      setActiveStep(target);
      if (target >= 4) {
        setCompleted(true);
        setIsPlaying(false);
      } else {
        setCompleted(false);
      }
    },
    [docFlowActive, planUnlocked]
  );

  const handleRestart = useCallback(() => {
    setDocFlowActive(false);
    setDocState("complementary_detected");
    setBlockNotice(null);
    setEvidenceModalIdx(null);
    setActiveStep(0);
    setCompleted(false);
    setIsPlaying(!reducedMotion);
  }, [reducedMotion]);

  const handleTogglePlay = useCallback(() => {
    if (completed || activeStep >= 4) {
      handleRestart();
      return;
    }
    setIsPlaying((p) => !p);
  }, [completed, activeStep, handleRestart]);

  const exitDocFlow = useCallback(() => {
    setDocFlowActive(false);
    setDocState("complementary_detected");
    setBlockNotice(null);
    const activeEl = document.activeElement;
    if (!activeEl || activeEl === document.body || activeEl.closest?.("[data-moy-ge22-doc-panel]")) {
      docTriggerRef.current?.focus();
    }
  }, []);

  const autoplayAttr = reducedMotion
    ? "reduced-motion"
    : completed
      ? "completed"
      : !carouselInView
        ? "paused-out-of-view"
        : isPlaying
          ? "playing"
          : "paused";

  const currentStep = FIVE_STEPS[activeStep];
  const railFillPct = (activeStep / 4) * 100;
  const activeEvidenceSubject =
    evidenceModalIdx !== null ? selectedRole.subjects[evidenceModalIdx] : null;

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby="moy-ge22-h2"
      data-moy-smart-flow="true"
      data-moy-guided-v22="true"
      data-total-slides="5"
      data-active-step={activeStep}
      data-autoplay-state={autoplayAttr}
      data-auto-advance-ms={SMART_FLOW_AUTO_ADVANCE_MS}
      data-doc-flow={docFlowActive ? "active" : "inactive"}
      data-doc-state={docState}
      data-doc-plan-unlocked={planUnlocked ? "true" : "false"}
      data-ring-anim-runs={ringAnimRuns}
      className="moy-ge22-section"
    >
      <div data-moy-ge22-container="true" className="moy-ge22-container">
        <div data-moy-ge22-grid="true" className="moy-ge22-grid">
          {/* ===============================================================
              MÓDULO 01 / COLUNA 1 (30fr) — EDITORIAL + TRAJETÓRIA (5 ETAPAS)
             =============================================================== */}
          <div
            data-moy-ge22-module="1"
            data-moy-ge22-left="true"
            className="moy-ge22-module moy-ge22-col-left"
          >
            <div>
              <div className="inline-flex items-center gap-3">
                <span aria-hidden="true" className="h-[2.5px] w-7 rounded-full bg-[#EA731A]" />
                <span className="moy-ge22-heading text-sm font-extrabold uppercase tracking-[0.16em] text-[#B54F08]">
                  Como funciona
                </span>
              </div>

              <h2 id="moy-ge22-h2" className="moy-ge22-h2 mt-3.5">
                <span className="moy-ge22-h2-line">Do edital ao seu</span>{" "}
                <span className="moy-ge22-h2-accent moy-ge22-h2-line">plano de estudos.</span>
              </h2>

              <p className="olivio-no-justify moy-ge22-lead">
                A MOY transforma as informações do seu concurso em uma rotina de estudos feita
                para você.
              </p>

              {/* Navegação direta mobile (< 1024px) — Opção A: 5 marcadores horizontais + título da etapa ativa */}
              <div data-moy-ge22-mobile-nav="true" className="moy-ge22-mobile-nav">
                <div
                  role="group"
                  aria-label="Navegação direta entre as cinco etapas"
                  className="moy-ge22-mobile-stepper"
                >
                  {FIVE_STEPS.map((st) => {
                    const isActive = st.index === activeStep;
                    const isDone = st.index < activeStep;
                    return (
                      <button
                        key={st.num}
                        type="button"
                        data-moy-ge22-mobile-step={st.index}
                        aria-label={`Etapa ${st.num}: ${st.title}`}
                        aria-current={isActive ? "step" : undefined}
                        onClick={() => {
                          setIsPlaying(false);
                          goToStep(st.index);
                        }}
                        className={`moy-ge22-mobile-step-btn border ${
                          isActive
                            ? "border-[#EA731A] bg-[#EA731A] text-white shadow-sm"
                            : isDone
                              ? "border-[#082446] bg-[#082446] text-white"
                              : "border-[#CBD9E8] bg-white text-[#082446]"
                        }`}
                      >
                        {st.num}
                      </button>
                    );
                  })}
                </div>
                <p
                  data-moy-ge22-mobile-step-label="true"
                  className="olivio-no-justify m-0 text-[0.9375rem] font-semibold leading-snug text-[#243B55]"
                >
                  <strong className="moy-ge22-heading font-extrabold text-[#082446]">
                    {currentStep.num} · {currentStep.title}:
                  </strong>{" "}
                  {currentStep.desc}
                </p>
              </div>
            </div>

            {/* Trajetória vertical de 5 etapas (Desktop & Tablet horizontal >= 1024px) — IDÊNTICA À v2.1 */}
            <ol
              data-moy-ge22-journey="true"
              aria-label="Jornada em cinco etapas do carrossel MOY"
              className="moy-ge22-journey"
            >
              <div aria-hidden="true" className="moy-ge22-journey-rail">
                <div
                  className="moy-ge22-journey-rail-fill"
                  style={{ height: `${railFillPct}%` }}
                />
              </div>

              {FIVE_STEPS.map((st) => {
                const isActive = st.index === activeStep;
                const isDone = st.index < activeStep;
                const markerState = isActive ? "active" : isDone ? "done" : "upcoming";
                return (
                  <li key={st.num}>
                    <button
                      type="button"
                      data-moy-sf-step={st.index}
                      aria-current={isActive ? "step" : undefined}
                      onClick={() => {
                        setIsPlaying(false);
                        goToStep(st.index);
                      }}
                      className="moy-ge22-step-btn"
                    >
                      <span
                        data-state={markerState}
                        className="moy-ge22-step-marker"
                        aria-hidden="true"
                      >
                        {isDone ? <Check className="h-4 w-4" /> : st.num}
                      </span>
                      <span
                        className={`moy-ge22-heading text-[1.15rem] leading-snug transition-colors xl:text-[1.25rem] ${
                          isActive
                            ? "font-extrabold text-[#082446]"
                            : isDone
                              ? "font-bold text-[#243B55]"
                              : "font-semibold text-[#4A607A]"
                        }`}
                      >
                        {st.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Descrição contextual inferior (Desktop >= 1024px) — IDÊNTICA À v2.1 */}
            <div data-moy-ge22-active-desc="true" className="moy-ge22-desc-stack">
              {FIVE_STEPS.map((st) => (
                <p
                  key={st.num}
                  data-active={st.index === activeStep ? "true" : "false"}
                  aria-hidden={st.index !== activeStep}
                  className="olivio-no-justify moy-ge22-desc-item text-base font-medium leading-relaxed text-[#243B55] xl:text-[1.0625rem]"
                >
                  <span className="moy-ge22-heading mr-1.5 font-extrabold text-[#B54F08]">
                    Etapa {st.num}:
                  </span>
                  {st.desc}
                </p>
              ))}
            </div>
          </div>

          {/* ===============================================================
              MÓDULO 02 / COLUNA 2 (40fr) — CARROSSEL CENTRAL (5 SLIDES)
             =============================================================== */}
          <div
            ref={carouselModuleRef}
            data-moy-ge22-module="2"
            data-moy-ge22-center="true"
            className="moy-ge22-module flex flex-col"
          >
            <div data-moy-ge22-stage="true" className="moy-ge22-stage">
              {/* A. Cabeçalho do carrossel — ZERO truncamento no nome do cargo em mobile! */}
              <div className="moy-ge22-stage-header">
                <div className="flex min-w-0 flex-wrap items-center gap-2 lg:inline-flex lg:flex-nowrap lg:gap-2.5">
                  <span
                    data-moy-ge22-step-badge="true"
                    className="moy-ge22-heading hidden shrink-0 whitespace-nowrap rounded-full bg-[#EDF3F9] px-3.5 py-1.5 text-sm font-extrabold text-[#082446] lg:inline-flex"
                  >
                    Etapa {currentStep.num} de 05
                  </span>
                  <span
                    data-moy-ge22-role-header="true"
                    className="moy-ge22-heading text-[0.9375rem] font-bold leading-snug text-[#344C66] lg:truncate lg:text-base"
                  >
                    {selectedRole.title}
                  </span>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-[#F4F1E8] px-3 py-1 text-xs font-semibold text-[#3B4F68] lg:px-3.5 lg:text-sm">
                  Exemplo ilustrativo
                </span>
              </div>

              {/* B. Slides em CSS Grid 1/1 -> altura intrínseca estável */}
              <div className="moy-ge22-slides-stack">
                {/* SLIDE 01 — EDITAL */}
                <InertPanel
                  active={!docFlowActive && activeStep === 0}
                  data-moy-ge22-slide="0"
                  className="moy-ge22-slide-panel"
                >
                  <div className="rounded-2xl bg-[#F6F9FD] p-3.5 sm:p-5 lg:rounded-3xl lg:p-6">
                    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#082446] text-white shadow-sm lg:h-14 lg:w-14">
                        <FileText className="h-6 w-6 text-[#EA731A] lg:h-7 lg:w-7" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="moy-ge22-heading text-xs font-extrabold uppercase tracking-[0.12em] text-[#B54F08] sm:text-sm">
                          Leitura estruturada do edital
                        </span>
                        <h3 className="moy-ge22-heading mt-0.5 text-[1.3125rem] font-extrabold leading-tight text-[#082446] sm:text-[1.5rem] lg:mt-1 xl:text-[1.75rem]">
                          Edital de Abertura — Concurso Público
                        </h3>
                      </div>
                    </div>

                    <p className="olivio-no-justify mt-3 text-[0.95rem] leading-relaxed text-[#243B55] sm:text-base lg:mt-4 xl:text-[1.0625rem]">
                      A MOY lê o edital oficial, identifica os cargos disponíveis e organiza
                      automaticamente cada disciplina prevista na sua prova.
                    </p>

                    <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:mt-4 sm:grid-cols-2 sm:gap-3 lg:mt-5">
                      <div className="rounded-xl bg-white px-3.5 py-3 shadow-sm lg:rounded-2xl lg:px-5 lg:py-4">
                        <span className="block text-[0.8125rem] font-bold text-[#4A607A] sm:text-sm">
                          Cargos encontrados
                        </span>
                        <span className="moy-ge22-heading mt-0.5 block text-base font-extrabold text-[#082446] lg:mt-1 xl:text-lg">
                          3 cargos identificados
                        </span>
                      </div>
                      <div className="rounded-xl bg-white px-3.5 py-3 shadow-sm lg:rounded-2xl lg:px-5 lg:py-4">
                        <span className="block text-[0.8125rem] font-bold text-[#4A607A] sm:text-sm">
                          Conteúdo programático
                        </span>
                        <span className="moy-ge22-heading mt-0.5 block text-base font-extrabold text-[#082446] lg:mt-1 xl:text-lg">
                          Disciplinas e assuntos mapeados
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 lg:mt-4">
                    <button
                      ref={docTriggerRef}
                      type="button"
                      data-moy-sf-doc-trigger="true"
                      onClick={() => {
                        setIsPlaying(false);
                        setDocFlowActive(true);
                        setDocState("complementary_detected");
                      }}
                      className="moy-ge22-heading inline-flex min-h-[44px] w-full cursor-pointer items-center justify-start gap-2 rounded-2xl border border-[#082446]/15 bg-[#FAF8F2] px-4 py-2.5 text-sm font-bold leading-snug text-[#082446] transition-colors hover:border-[#EA731A] hover:bg-[#FFF7EF] sm:w-auto sm:rounded-full lg:min-h-[46px] lg:gap-2.5 lg:px-5 lg:py-2 xl:text-base"
                    >
                      <FileSearch className="h-5 w-5 shrink-0 text-[#EA731A]" aria-hidden="true" />
                      <span>E se o edital não trouxer tudo que preciso estudar?</span>
                    </button>
                  </div>
                </InertPanel>

                {/* SLIDE 02 — CARGO (leitura integral de cargo, área e nível) */}
                <InertPanel
                  active={!docFlowActive && activeStep === 1}
                  data-moy-ge22-slide="1"
                  className="moy-ge22-slide-panel"
                >
                  <div>
                    <h3 className="moy-ge22-heading text-[1.3125rem] font-extrabold leading-tight text-[#082446] sm:text-[1.65rem] xl:text-[1.875rem]">
                      Selecione o cargo da sua prova
                    </h3>
                    <p className="olivio-no-justify mt-1.5 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base xl:text-[1.0625rem]">
                      Cada cargo atualiza as disciplinas, o plano diário e a coluna de evolução
                      ao lado.
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 lg:gap-3">
                      {SMART_FLOW_ROLES.map((role) => {
                        const active = role.id === selectedRole.id;
                        const Icon = ROLE_ICONS[role.id];
                        return (
                          <button
                            key={role.id}
                            type="button"
                            data-moy-sf-role={role.id}
                            aria-pressed={active}
                            onClick={() => {
                              setSelectedRoleId(role.id);
                              setEvidenceModalIdx(null);
                            }}
                            className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition-all lg:gap-4 lg:p-4 ${
                              active
                                ? "border-[#082446] bg-[#082446] text-white shadow-md"
                                : "border-[#DCE6F1] bg-[#F7FAFD] text-[#082446] hover:border-[#082446]/35 hover:bg-white"
                            }`}
                          >
                            <span
                              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl min-[360px]:h-11 min-[360px]:w-11 lg:h-12 lg:w-12 ${
                                active ? "bg-[#EA731A] text-white" : "bg-white text-[#082446]"
                              }`}
                            >
                              <Icon className="h-5 w-5 lg:h-6 lg:w-6" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span
                                className={`moy-ge22-heading block text-base font-extrabold leading-snug min-[360px]:text-[1.0625rem] lg:text-lg xl:text-[1.2rem] ${
                                  active ? "text-white" : "text-[#082446]"
                                }`}
                              >
                                {role.title}
                              </span>
                              <span
                                className={`mt-0.5 block text-sm leading-snug min-[360px]:text-[0.9375rem] lg:text-base ${
                                  active ? "text-[#DCE6F1]" : "text-[#4A607A]"
                                }`}
                              >
                                {role.area} · {role.level}
                              </span>
                            </span>
                            {active && (
                              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#EA731A] lg:h-8 lg:w-8">
                                <Check className="h-4 w-4 lg:h-5 lg:w-5" aria-hidden="true" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </InertPanel>

                {/* SLIDE 03 — CONTEÚDO (disciplinas e assuntos 100% legíveis sem reticências no mobile e tablet!) */}
                <InertPanel
                  active={!docFlowActive && activeStep === 2}
                  data-moy-ge22-slide="2"
                  className="moy-ge22-slide-panel"
                >
                  <div>
                    <h3 className="moy-ge22-heading text-[1.3125rem] font-extrabold leading-tight text-[#082446] sm:text-[1.65rem] xl:text-[1.875rem]">
                      Conteúdo previsto para {selectedRole.title}
                    </h3>
                    <p className="olivio-no-justify mt-1.5 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base xl:text-[1.0625rem]">
                      Disciplinas e assuntos organizados diretamente a partir do edital.
                    </p>

                    <ul className="mt-4 space-y-2.5 lg:space-y-3">
                      {selectedRole.subjects.map((subj, idx) => (
                        <li
                          key={subj.name}
                          className="flex flex-col items-start justify-between gap-2.5 rounded-2xl bg-[#F7FAFD] px-3.5 py-3 lg:flex-row lg:flex-wrap lg:items-center lg:gap-3 lg:px-4 lg:py-3.5"
                        >
                          <div className="flex w-full min-w-0 flex-1 items-start gap-3 lg:w-auto lg:items-center">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#082446] shadow-sm lg:h-10 lg:w-10">
                              <BookOpen className="h-4 w-4 text-[#EA731A] lg:h-5 lg:w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <h4 className="moy-ge22-heading text-[1.0625rem] font-extrabold leading-snug text-[#082446] lg:text-[1.125rem] xl:truncate xl:text-[1.2rem]">
                                {subj.name}
                              </h4>
                              <p className="olivio-no-justify mt-0.5 text-[0.9375rem] leading-snug text-[#4A607A] lg:mt-0 lg:text-base xl:truncate">
                                {subj.topics.join(" · ")}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            data-moy-sf-evidence-btn={idx}
                            onClick={(e) => {
                              setIsPlaying(false);
                              evidenceTriggerRef.current = e.currentTarget;
                              setEvidenceModalIdx(idx);
                            }}
                            className="moy-ge22-heading inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#082446]/15 bg-white px-4 text-sm font-bold text-[#082446] hover:border-[#EA731A] hover:text-[#B54F08] lg:min-h-[42px]"
                          >
                            <FileText className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                            <span>Ver no edital</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </InertPanel>

                {/* SLIDE 04 — ROTINA (leitura completa de disciplinas, atividades e minutos no mobile e tablet!) */}
                <InertPanel
                  active={!docFlowActive && activeStep === 3}
                  data-moy-ge22-slide="3"
                  className="moy-ge22-slide-panel"
                >
                  <div>
                    <h3 className="moy-ge22-heading text-[1.3125rem] font-extrabold leading-tight text-[#082446] sm:text-[1.65rem] xl:text-[1.875rem]">
                      Quanto tempo você tem hoje?
                    </h3>
                    <p className="olivio-no-justify mt-1.5 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base xl:text-[1.0625rem]">
                      Escolha sua disponibilidade e veja a distribuição se ajustar na hora.
                    </p>

                    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {SMART_FLOW_DURATIONS.map((opt) => {
                        const active = opt.minutes === selectedDuration;
                        return (
                          <button
                            key={opt.minutes}
                            type="button"
                            data-moy-sf-duration={opt.minutes}
                            aria-pressed={active}
                            onClick={() => setSelectedDuration(opt.minutes)}
                            className={`moy-ge22-heading flex min-h-[54px] cursor-pointer flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center transition-all lg:min-h-[56px] ${
                              active
                                ? "border-[#EA731A] bg-[#EA731A] font-extrabold text-[#082446] shadow-sm"
                                : "border-[#DCE6F1] bg-[#F7FAFD] font-bold text-[#082446] hover:border-[#082446]/35 hover:bg-white"
                            }`}
                          >
                            <Clock
                              className={`mb-1 h-4 w-4 ${active ? "text-[#082446]" : "text-[#EA731A]"}`}
                              aria-hidden="true"
                            />
                            <span className="text-[0.9375rem] lg:text-base">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 rounded-2xl bg-[#F7FAFD] p-3.5 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[0.9375rem] font-bold text-[#082446] lg:text-base">
                        <span>Distribuição sugerida</span>
                        <span className="moy-ge22-heading text-[#B54F08]">
                          {selectedDuration} min no total
                        </span>
                      </div>
                      <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-[#DCE6F1]">
                        {dailyPlan.map((act, idx) => {
                          const pct = (act.minutes / selectedDuration) * 100;
                          const bg =
                            idx === 0
                              ? "bg-[#082446]"
                              : idx === 1
                                ? "bg-[#EA731A]"
                                : "bg-[#4A78A8]";
                          return (
                            <div
                              key={act.subjectName}
                              style={{ width: `${pct}%` }}
                              className={`${bg} h-full transition-all duration-300`}
                            />
                          );
                        })}
                      </div>
                      <ul className="mt-3.5 space-y-2.5 lg:mt-4">
                        {dailyPlan.map((act, idx) => (
                          <li
                            key={act.subjectName}
                            data-moy-sf-routine-item={idx}
                            data-activity-minutes={act.minutes}
                            className="flex flex-col gap-1 border-t border-[#E4ECF5] pt-2.5 first:border-t-0 first:pt-0 lg:flex-row lg:items-center lg:justify-between lg:gap-2 lg:border-t-0 lg:pt-0"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 lg:contents">
                              <span className="min-w-0 text-[0.95rem] font-bold leading-snug text-[#082446] lg:text-base xl:truncate">
                                {act.subjectName}
                                <span className="ml-1.5 hidden font-normal text-[#4A607A] lg:inline">
                                  — {act.activityType}
                                </span>
                              </span>
                              <span className="moy-ge22-heading shrink-0 rounded-full bg-white px-3 py-0.5 text-sm font-extrabold text-[#082446] lg:order-2 lg:px-3.5 lg:text-base">
                                {act.minutes} min
                              </span>
                            </div>
                            <p className="olivio-no-justify m-0 text-[0.9375rem] leading-snug text-[#4A607A] lg:hidden">
                              {act.activityType}
                            </p>
                          </li>
                        ))}
                        {dailyPlan.length === 2 && (
                          <li className="flex flex-wrap items-center justify-between gap-2 text-[0.9375rem] text-[#4A607A] lg:flex-nowrap lg:text-base">
                            <span className="min-w-0 font-medium xl:truncate">
                              Ritmo enxuto — dois blocos focados sem sobrecarga
                            </span>
                            <span className="moy-ge22-heading shrink-0 rounded-full bg-[#EDF3F9] px-3.5 py-0.5 text-sm font-extrabold text-[#082446] lg:text-base">
                              Foco
                            </span>
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                </InertPanel>

                {/* SLIDE 05 — PLANO DIÁRIO (REESTRUTURAÇÃO MOBILE SEÇÃO 5: ZERO TRUNCAMENTO!) */}
                <InertPanel
                  active={!docFlowActive && activeStep === 4}
                  data-moy-ge22-slide="4"
                  className="moy-ge22-slide-panel"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2.5 lg:items-center">
                      <div className="min-w-0 flex-1">
                        <h3 className="moy-ge22-heading text-[1.3125rem] font-extrabold leading-tight text-[#082446] sm:text-[1.65rem] xl:text-[1.875rem]">
                          Seu plano pronto para hoje
                        </h3>
                        <p className="olivio-no-justify mt-1 text-[0.95rem] leading-snug text-[#344C66] sm:text-base xl:text-[1.0625rem]">
                          Ordem recomendada de estudo para {selectedRole.title}.
                        </p>
                      </div>
                      <span
                        data-plan-total-minutes={selectedDuration}
                        className="moy-ge22-heading inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#082446] px-3.5 py-1.5 text-sm font-extrabold text-white lg:px-4 lg:text-base"
                      >
                        <CalendarDays className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                        <span>{selectedDuration} min</span>
                      </span>
                    </div>

                    <ol className="mt-4 space-y-2.5 lg:space-y-3">
                      {dailyPlan.map((act, idx) => (
                        <li
                          key={act.subjectName}
                          data-moy-sf-plan-item={idx}
                          data-activity-minutes={act.minutes}
                          className="rounded-2xl bg-[#F7FAFD] px-3.5 py-3.5 lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-3 lg:px-5 lg:py-3.5"
                        >
                          {/* Layout Mobile (< 1024px): Cabeçalho (Nº + Disciplina + Minutos) + Descrição integral abaixo */}
                          <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
                            <div className="flex min-w-[175px] flex-1 items-center gap-2.5">
                              <span className="moy-ge22-heading inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-[#082446] shadow-sm">
                                0{idx + 1}
                              </span>
                              <h4
                                data-moy-ge22-plan-subject={idx}
                                className="moy-ge22-heading text-[1.0625rem] font-extrabold leading-snug text-[#082446]"
                              >
                                {act.subjectName}
                              </h4>
                            </div>
                            <span
                              data-moy-ge22-plan-minutes={idx}
                              className="moy-ge22-heading shrink-0 rounded-full bg-[#FFF3E8] px-3 py-0.5 text-sm font-extrabold text-[#B54F08]"
                            >
                              {act.minutes} min
                            </span>
                          </div>
                          <p
                            data-moy-ge22-plan-activity={idx}
                            className="olivio-no-justify mt-1.5 text-[0.9375rem] leading-relaxed text-[#4A607A] lg:hidden"
                          >
                            {act.activityType}
                          </p>

                          {/* Layout Desktop (>= 1024px): 100% IDÊNTICO À v2.1 APROVADA */}
                          <div className="hidden min-w-0 flex-1 items-center gap-3.5 lg:flex">
                            <span className="moy-ge22-heading inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-extrabold text-[#082446] shadow-sm">
                              0{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <h4 className="moy-ge22-heading truncate text-[1.125rem] font-extrabold text-[#082446] xl:text-[1.2rem]">
                                {act.subjectName}
                              </h4>
                              <p className="olivio-no-justify truncate text-base text-[#4A607A]">
                                {act.activityType}
                              </p>
                            </div>
                          </div>
                          <span className="moy-ge22-heading hidden shrink-0 rounded-full bg-[#FFF3E8] px-4 py-1 text-base font-extrabold text-[#B54F08] lg:inline-flex">
                            {act.minutes} min
                          </span>
                        </li>
                      ))}

                      {dailyPlan.length === 2 && (
                        <li className="rounded-2xl bg-[#F4F7FB] px-3.5 py-3.5 lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-3 lg:px-5 lg:py-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <span className="moy-ge22-heading inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EDF3F9] text-xs font-extrabold text-[#082446]">
                                +
                              </span>
                              <h4 className="moy-ge22-heading text-[1.0625rem] font-extrabold leading-snug text-[#082446]">
                                Sessão focada de 30 min
                              </h4>
                            </div>
                            <span className="moy-ge22-heading shrink-0 rounded-full bg-[#EDF3F9] px-3 py-0.5 text-sm font-extrabold text-[#082446]">
                              Foco
                            </span>
                          </div>
                          <p className="olivio-no-justify mt-1.5 text-[0.9375rem] leading-relaxed text-[#4A607A] lg:hidden">
                            Duas prioridades essenciais para manter constância diária.
                          </p>

                          <div className="hidden min-w-0 flex-1 items-center gap-3.5 lg:flex">
                            <span className="moy-ge22-heading inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EDF3F9] text-sm font-extrabold text-[#082446]">
                              +
                            </span>
                            <div className="min-w-0">
                              <h4 className="moy-ge22-heading truncate text-[1.125rem] font-extrabold text-[#082446] xl:text-[1.2rem]">
                                Sessão focada de 30 min
                              </h4>
                              <p className="olivio-no-justify truncate text-base text-[#4A607A]">
                                Duas prioridades essenciais para manter constância diária.
                              </p>
                            </div>
                          </div>
                          <span className="moy-ge22-heading hidden shrink-0 rounded-full bg-[#EDF3F9] px-4 py-1 text-base font-extrabold text-[#082446] lg:inline-flex">
                            Foco
                          </span>
                        </li>
                      )}
                    </ol>
                  </div>
                </InertPanel>

                {/* FLUXO DOCUMENTAL ALTERNATIVO (NO MESMO GRID 1/1 -> 0PX SALTO!) */}
                <InertPanel
                  active={docFlowActive}
                  data-moy-ge22-doc-panel="true"
                  className="moy-ge22-slide-panel"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <span className="moy-ge22-heading inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.12em] text-[#B54F08]">
                        <FileSearch className="h-4 w-4" aria-hidden="true" />
                        Verificação documental
                      </span>
                      <button
                        type="button"
                        data-moy-sf-back-to-flow="true"
                        onClick={exitDocFlow}
                        className="moy-ge22-heading inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#082446]/15 bg-[#F7F9FC] px-4 text-sm font-bold text-[#082446] hover:bg-[#EDF3F9] lg:min-h-[42px]"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Voltar ao exemplo principal</span>
                      </button>
                    </div>

                    {blockNotice && (
                      <div
                        role="alert"
                        data-moy-sf-block-notice="true"
                        className="mt-3 flex items-center gap-2 rounded-2xl border border-[#EA731A]/40 bg-[#FFF7EF] px-4 py-3 text-sm font-semibold text-[#9A4304]"
                      >
                        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{blockNotice}</span>
                      </div>
                    )}

                    {docState === "complementary_detected" && (
                      <div className="mt-4 rounded-2xl bg-[#F7FAFD] p-4 sm:p-5">
                        <h3 className="moy-ge22-heading text-lg font-extrabold text-[#082446] sm:text-xl">
                          O edital indica um documento complementar
                        </h3>
                        <p className="olivio-no-justify mt-2 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base">
                          Quando o edital remete o conteúdo programático para um anexo separado,
                          a MOY pausa a criação do plano para garantir fidelidade total.
                        </p>
                        <button
                          type="button"
                          data-doc-action="go-locate"
                          onClick={() => setDocState("locating_complementary")}
                          className="moy-ge22-btn-dark moy-ge22-heading mt-4 inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-5 text-[0.95rem] font-bold text-white sm:px-6 sm:text-base"
                        >
                          Localizar conteúdo complementar
                        </button>
                      </div>
                    )}

                    {docState === "locating_complementary" && (
                      <div className="mt-4 rounded-2xl bg-[#F7FAFD] p-4 sm:p-5">
                        <h3 className="moy-ge22-heading text-lg font-extrabold text-[#082446] sm:text-xl">
                          Apresentar o anexo complementar
                        </h3>
                        <p className="olivio-no-justify mt-2 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base">
                          Enquanto o documento complementar não for confirmado, o avanço para o
                          plano permanece bloqueado por segurança.
                        </p>
                        <button
                          type="button"
                          data-doc-action="already-have"
                          onClick={() => setDocState("awaiting_confirmation")}
                          className="moy-ge22-btn-dark moy-ge22-heading mt-4 inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-5 text-[0.95rem] font-bold text-white sm:px-6 sm:text-base"
                        >
                          Já tenho o documento complementar
                        </button>
                      </div>
                    )}

                    {docState === "awaiting_confirmation" && (
                      <div className="mt-4 rounded-2xl bg-[#F7FAFD] p-4 sm:p-5">
                        <h3 className="moy-ge22-heading text-lg font-extrabold text-[#082446] sm:text-xl">
                          Confirmar correspondência com o concurso
                        </h3>
                        <p className="olivio-no-justify mt-2 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base">
                          A MOY verifica se o anexo corresponde exatamente ao edital e ao cargo
                          escolhidos antes de liberar sua rotina.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2.5 sm:gap-3">
                          <button
                            type="button"
                            data-doc-action="confirm-coherent"
                            onClick={() => {
                              setDocState("confirmed_plan_ready");
                              setBlockNotice(null);
                            }}
                            className="moy-ge22-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#EA731A] px-5 text-[0.95rem] font-extrabold text-[#082446] sm:px-6 sm:text-base"
                          >
                            Confirmar documento correspondente
                          </button>
                          <button
                            type="button"
                            data-doc-action="simulate-unconfirmed"
                            onClick={() => setDocState("unconfirmed_blocked")}
                            className="moy-ge22-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border border-[#082446]/20 bg-white px-5 text-[0.95rem] font-bold text-[#082446] sm:text-base"
                          >
                            Simular divergência
                          </button>
                        </div>
                      </div>
                    )}

                    {docState === "unconfirmed_blocked" && (
                      <div className="mt-4 rounded-2xl border border-[#EA731A]/35 bg-[#FFF8F1] p-4 sm:p-5">
                        <h3 className="moy-ge22-heading text-lg font-extrabold text-[#9A4304] sm:text-xl">
                          Documento não confirmado — plano em espera
                        </h3>
                        <p className="olivio-no-justify mt-2 text-[0.95rem] leading-relaxed text-[#4A3525] sm:text-base">
                          A MOY manteve o plano bloqueado para não montar sua rotina com um
                          conteúdo divergente.
                        </p>
                        <button
                          type="button"
                          data-doc-action="retry-confirm"
                          onClick={() => setDocState("awaiting_confirmation")}
                          className="moy-ge22-btn-dark moy-ge22-heading mt-4 inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-5 text-[0.95rem] font-bold text-white sm:px-6 sm:text-base"
                        >
                          Revisar confirmação
                        </button>
                      </div>
                    )}

                    {docState === "confirmed_plan_ready" && (
                      <div className="mt-4 rounded-2xl border border-[#082446]/15 bg-[#F2F7FC] p-4 sm:p-5">
                        <div className="inline-flex items-center gap-2 text-base font-extrabold text-[#082446]">
                          <ShieldCheck className="h-5 w-5 text-[#EA731A]" aria-hidden="true" />
                          <span>Documento confirmado com segurança</span>
                        </div>
                        <p className="olivio-no-justify mt-2 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base">
                          Todo o conteúdo programático está completo e o plano de estudos pode
                          ser montado com total fidelidade ao concurso.
                        </p>
                      </div>
                    )}
                  </div>
                </InertPanel>
              </div>

              {/* C. Rodapé do carrossel — Mobile horizontal compacto (>=44x44px) + dots centralizados; Desktop idêntico à v2.1 */}
              <div data-moy-ge22-controls="true" className="moy-ge22-stage-footer">
                <div
                  data-moy-ge22-dots="true"
                  className="flex items-center justify-center gap-1.5"
                  aria-hidden="true"
                >
                  {FIVE_STEPS.map((st) => (
                    <span
                      key={st.num}
                      data-moy-ge22-dot={st.index}
                      className={`h-2.5 rounded-full transition-all ${
                        st.index === activeStep
                          ? "w-7 bg-[#EA731A]"
                          : st.index < activeStep
                            ? "w-2.5 bg-[#082446]"
                            : "w-2.5 bg-[#CBD9E8]"
                      }`}
                    />
                  ))}
                </div>

                <div className="moy-ge22-footer-actions-stack">
                  <div
                    data-active={completed || activeStep >= 4 ? "true" : "false"}
                    aria-hidden={!(completed || activeStep >= 4)}
                    className="moy-ge22-footer-actions-layer"
                  >
                    <button
                      type="button"
                      data-moy-sf-prev-end="true"
                      aria-label="Etapa anterior"
                      tabIndex={completed || activeStep >= 4 ? 0 : -1}
                      onClick={() => {
                        setIsPlaying(false);
                        goToStep(Math.max(0, activeStep - 1));
                      }}
                      className="moy-ge22-heading inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 rounded-full border border-[#082446]/15 bg-white px-3 text-sm font-bold text-[#082446] hover:bg-[#EDF3F9] sm:px-4 sm:text-base"
                    >
                      <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="hidden min-[360px]:inline">Anterior</span>
                    </button>

                    <button
                      type="button"
                      data-moy-sf-restart="true"
                      tabIndex={completed || activeStep >= 4 ? 0 : -1}
                      onClick={handleRestart}
                      className="moy-ge22-btn-dark moy-ge22-heading inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#082446] px-4 text-sm font-bold text-white hover:bg-[#0F3460] sm:px-5 sm:text-base"
                    >
                      <RotateCcw className="h-4 w-4 shrink-0 text-[#EA731A]" aria-hidden="true" />
                      <span>Recomeçar jornada</span>
                    </button>
                  </div>

                  <div
                    data-active={completed || activeStep >= 4 ? "false" : "true"}
                    aria-hidden={completed || activeStep >= 4}
                    className="moy-ge22-footer-actions-layer"
                  >
                    <button
                      type="button"
                      data-moy-sf-prev="true"
                      aria-label="Etapa anterior"
                      tabIndex={completed || activeStep >= 4 ? -1 : 0}
                      disabled={activeStep === 0}
                      onClick={() => {
                        setIsPlaying(false);
                        goToStep(Math.max(0, activeStep - 1));
                      }}
                      className="moy-ge22-heading inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 rounded-full border border-[#082446]/15 bg-white px-3 text-sm font-bold text-[#082446] hover:bg-[#EDF3F9] disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 sm:text-base"
                    >
                      <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="hidden min-[380px]:inline">Anterior</span>
                    </button>

                    <button
                      type="button"
                      data-moy-sf-toggle-play="true"
                      tabIndex={completed || activeStep >= 4 ? -1 : 0}
                      onClick={handleTogglePlay}
                      className="moy-ge22-btn-dark moy-ge22-heading inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 bg-[#082446] px-4 text-sm font-bold text-white hover:bg-[#0F3460] sm:gap-2 sm:px-5 sm:text-base"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4 shrink-0 text-[#EA731A]" aria-hidden="true" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 shrink-0 text-[#EA731A]" aria-hidden="true" />
                          <span>Continuar</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-moy-sf-next="true"
                      aria-label="Próxima etapa"
                      tabIndex={completed || activeStep >= 4 ? -1 : 0}
                      onClick={() => {
                        setIsPlaying(false);
                        goToStep(Math.min(4, activeStep + 1));
                      }}
                      className="moy-ge22-heading inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 rounded-full border border-[#082446]/15 bg-white px-3 text-sm font-bold text-[#082446] hover:bg-[#EDF3F9] sm:px-4 sm:text-base"
                    >
                      <span className="hidden min-[380px]:inline">Próxima</span>
                      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ===============================================================
              MÓDULO 03 / COLUNA 3 (30fr) — SUA EVOLUÇÃO PERMANENTE
             =============================================================== */}
          <aside
            ref={evolutionModuleRef}
            aria-labelledby="moy-ge22-evolution-h3"
            data-moy-ge22-module="3"
            data-moy-ge22-evolution="true"
            className="moy-ge22-module moy-ge22-col-evolution"
          >
            <div data-moy-ge22-evolution-card="true" className="moy-ge22-evolution">
              <div className="moy-ge22-evolution-body">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="moy-ge22-heading inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-[0.12em] text-[#B54F08]">
                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                    <span>Sua evolução</span>
                  </span>
                  <span className="rounded-full bg-[#F4F1E8] px-3 py-1 text-xs font-semibold text-[#3B4F68]">
                    Exemplo ilustrativo
                  </span>
                </div>

                <h3
                  id="moy-ge22-evolution-h3"
                  className="moy-ge22-heading mt-3 text-[1.5rem] font-extrabold leading-tight text-[#082446] sm:text-[1.75rem] xl:text-[2.05rem]"
                >
                  Acompanhe sua <span className="italic text-[#C24D07]">evolução.</span>
                </h3>

                <p className="olivio-no-justify mt-2 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base xl:text-[1.0625rem]">
                  Veja, de forma simples, em quais disciplinas você avançou e quais merecem
                  mais atenção.
                </p>

                {docFlowActive && !planUnlocked && (
                  <p
                    data-moy-ge22-evolution-doc-note="true"
                    className="olivio-no-justify mt-3 rounded-xl border border-[#EA731A]/35 bg-[#FFF8F1] px-3.5 py-2.5 text-sm font-semibold text-[#9A4304]"
                  >
                    Demonstração ilustrativa mantida em espera até confirmação do documento
                    complementar.
                  </p>
                )}

                <ul className="moy-ge22-evolution-list">
                  {selectedRole.subjects.slice(0, 3).map((subj, idx) => {
                    const pct = EVOLUTION_PCTS[idx] ?? 50;
                    const guidance = EVOLUTION_GUIDANCE[idx] ?? "Em acompanhamento.";
                    return (
                      <li
                        key={subj.name}
                        data-moy-ge22-evolution-item={idx}
                        data-expected-pct={pct}
                        className="flex items-center gap-3.5 border-t border-[#DCE6F1] pt-3.5 first:border-t-0 first:pt-0 lg:gap-4"
                      >
                        <div className="relative flex shrink-0 items-center justify-center">
                          <MoyProgressRing
                            progress={pct}
                            label={`Exemplo ilustrativo de evolução em ${subj.name}`}
                            delayMs={EVOLUTION_DELAYS[idx]}
                            trigger={ringsTriggeredOnce}
                            reducedMotion={reducedMotion}
                            size={92}
                          />
                          <span
                            aria-hidden="true"
                            className="moy-ge22-heading pointer-events-none absolute text-[1.4rem] font-extrabold text-[#082446] lg:text-[1.45rem]"
                          >
                            {pct}%
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="moy-ge22-heading text-[1.0625rem] font-extrabold leading-snug text-[#082446] lg:text-[1.125rem] xl:truncate xl:text-[1.2rem]">
                            {subj.name}
                          </h4>
                          <p className="olivio-no-justify mt-0.5 text-[0.9375rem] font-medium text-[#4A607A] lg:text-[0.95rem] xl:text-base">
                            {guidance}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div data-moy-ge22-evolution-footer="true" className="moy-ge22-evolution-footer">
                <p className="olivio-no-justify m-0 text-sm font-medium text-[#4A607A] xl:text-[0.95rem]">
                  Disciplinas exibidas para{" "}
                  <strong className="font-bold text-[#082446]">{selectedRole.title}</strong>.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Diálogo acessível "Ver no edital" */}
      {activeEvidenceSubject && evidenceModalIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="moy-ge22-evidence-title"
          data-moy-sf-evidence-panel={evidenceModalIdx}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#082446]/55 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setEvidenceModalIdx(null);
              evidenceTriggerRef.current?.focus();
            }
          }}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="moy-ge22-heading text-xs font-extrabold uppercase tracking-[0.14em] text-[#B54F08]">
                  Trecho encontrado no edital
                </span>
                <h3
                  id="moy-ge22-evidence-title"
                  className="moy-ge22-heading mt-1 text-lg font-extrabold text-[#082446] sm:text-xl"
                >
                  {activeEvidenceSubject.name} — {selectedRole.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar trecho do edital"
                onClick={() => {
                  setEvidenceModalIdx(null);
                  evidenceTriggerRef.current?.focus();
                }}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#DCE6F1] bg-[#F7FAFD] text-[#082446] hover:bg-[#EDF3F9]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl bg-[#F6F9FD] p-4">
              <p className="olivio-no-justify text-[0.95rem] font-bold text-[#082446] sm:text-base">
                {activeEvidenceSubject.evidence.documentName} ·{" "}
                {activeEvidenceSubject.evidence.section} ·{" "}
                {activeEvidenceSubject.evidence.page}
              </p>
              <p className="olivio-no-justify mt-2 text-[0.95rem] leading-relaxed text-[#344C66] sm:text-base">
                “{activeEvidenceSubject.evidence.excerpt}”
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setEvidenceModalIdx(null);
                  evidenceTriggerRef.current?.focus();
                }}
                className="moy-ge22-btn-dark moy-ge22-heading inline-flex min-h-[44px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-base font-bold text-white"
              >
                Fechar trecho
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
