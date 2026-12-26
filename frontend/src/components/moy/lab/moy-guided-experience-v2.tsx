"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Calculator,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSearch,
  FileText,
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

type GuidedDocState =
  | "complementary_detected"
  | "locating_complementary"
  | "awaiting_confirmation"
  | "unconfirmed_blocked"
  | "confirmed_plan_ready";

export interface MoyGuidedExperienceV2Props {
  id?: string;
}

const FIVE_STEPS = [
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
    desc: "Veja o conteúdo específico da prova que você pretende fazer.",
  },
  {
    index: 2,
    num: "03",
    title: "Descubra o que estudar",
    desc: "Conheça as disciplinas e os assuntos previstos no seu edital.",
  },
  {
    index: 3,
    num: "04",
    title: "Organize sua rotina",
    desc: "Informe quanto tempo você tem disponível para estudar.",
  },
  {
    index: 4,
    num: "05",
    title: "Receba seu plano",
    desc: "Saiba exatamente o que estudar a cada dia.",
  },
] as const;

const ROLE_ICONS: Record<SmartFlowRoleId, React.ComponentType<{ className?: string }>> = {
  "analista-adm": Briefcase,
  "tecnico-jud": Scale,
  "auditor-fiscal": Calculator,
};

const EVOLUTION_PCTS = [35, 70, 25] as const;
const EVOLUTION_GUIDANCE = [
  "Prioridade alta hoje.",
  "Em consolidação.",
  "Retomar em breve.",
] as const;
const EVOLUTION_DELAYS = [200, 400, 600] as const;

/**
 * Helper para aplicar o atributo HTML nativo `inert` em painéis inativos do carrossel
 * (garantindo ausência de foco por teclado e ausência de leitura concorrente por leitores de tela).
 */
function InertPanel({
  active,
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (active) {
      el.removeAttribute("inert");
    } else {
      el.setAttribute("inert", "");
    }
  }, [active]);

  return (
    <div
      ref={ref}
      aria-hidden={!active}
      data-active={active ? "true" : "false"}
      className={className}
      {...rest}
    >
      {children}
    </div>
  );
}

export function MoyGuidedExperienceV2({ id = "como-funciona" }: MoyGuidedExperienceV2Props) {
  const [activeStep, setActiveStep] = useState(0); // 0..4 (5 slides!)
  const [isPlaying, setIsPlaying] = useState(true);
  const [completed, setCompleted] = useState(false);
  const [inView, setInView] = useState(false);
  const [ringsTriggeredOnce, setRingsTriggeredOnce] = useState(false);
  const [ringAnimRuns, setRingAnimRuns] = useState(0);
  const [tabVisible, setTabVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const [selectedRoleId, setSelectedRoleId] = useState<SmartFlowRoleId>("analista-adm");
  const [selectedDuration, setSelectedDuration] = useState<SmartFlowDurationMinutes>(60);

  // Diálogo acessível "Ver no edital" (não desmonta nem altera a altura do carrossel!)
  const [evidenceModalIdx, setEvidenceModalIdx] = useState<number | null>(null);
  const evidenceTriggerRef = useRef<HTMLButtonElement | null>(null);
  const evidenceCloseBtnRef = useRef<HTMLButtonElement>(null);

  // Fluxo documental alternativo (5 estados reais + bloqueios invioláveis)
  const [docFlowActive, setDocFlowActive] = useState(false);
  const [docState, setDocState] = useState<GuidedDocState>("complementary_detected");
  const [blockNotice, setBlockNotice] = useState<string | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const docTriggerRef = useRef<HTMLButtonElement>(null);

  const selectedRole = useMemo(
    () => SMART_FLOW_ROLES.find((r) => r.id === selectedRoleId) ?? SMART_FLOW_ROLES[0],
    [selectedRoleId]
  );

  const dailyPlan = useMemo(
    () => buildRoutineDistribution(selectedRole.id, selectedDuration),
    [selectedRole.id, selectedDuration]
  );

  const planUnlocked = !docFlowActive || docState === "confirmed_plan_ready";

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Dispara a animação dos 3 indicadores de evolução UMA ÚNICA VEZ ao entrar na viewport (nunca reinicia na troca de slide!)
  useEffect(() => {
    if (inView && !ringsTriggeredOnce) {
      setRingsTriggeredOnce(true);
      setRingAnimRuns(1);
    }
  }, [inView, ringsTriggeredOnce]);

  // Controle de Escape + foco no diálogo acessível "Ver no edital"
  const closeEvidenceModal = useCallback(() => {
    setEvidenceModalIdx(null);
    requestAnimationFrame(() => evidenceTriggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (evidenceModalIdx === null) return;
    requestAnimationFrame(() => evidenceCloseBtnRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeEvidenceModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [evidenceModalIdx, closeEvidenceModal]);

  const canAutoAdvance =
    isPlaying &&
    !completed &&
    inView &&
    tabVisible &&
    !reducedMotion &&
    !docFlowActive &&
    evidenceModalIdx === null;

  useEffect(() => {
    if (!canAutoAdvance) return;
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
  }, [canAutoAdvance, activeStep]);

  const goToStep = useCallback(
    (idx: number) => {
      if (docFlowActive && !planUnlocked && idx >= 4) {
        setBlockNotice(
          "Confirme primeiro o documento complementar antes de avançar para o plano de estudos."
        );
        return;
      }
      setBlockNotice(null);
      setActiveStep(idx);
      setEvidenceModalIdx(null);
      if (idx === 4) {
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
    if (!activeEl || activeEl === document.body || activeEl.closest?.("[data-moy-ge2-doc-panel]")) {
      docTriggerRef.current?.focus();
    }
  }, []);

  const autoplayAttr = reducedMotion
    ? "reduced-motion"
    : completed
      ? "completed"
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
      aria-labelledby="moy-ge2-h2"
      data-moy-smart-flow="true"
      data-moy-guided-v2="true"
      data-total-slides="5"
      data-active-step={activeStep}
      data-autoplay-state={autoplayAttr}
      data-auto-advance-ms={SMART_FLOW_AUTO_ADVANCE_MS}
      data-doc-flow-active={docFlowActive ? "true" : "false"}
      data-doc-state={docFlowActive ? docState : "main_example"}
      data-doc-plan-unlocked={planUnlocked ? "true" : "false"}
      data-selected-role={selectedRole.id}
      data-selected-duration={selectedDuration}
      data-ring-anim-runs={ringAnimRuns}
      className="moy-ge2-section"
    >
      <div data-moy-ge2-container="true" className="moy-ge2-container">
        <div className="moy-ge2-grid">
          {/* ===============================================================
              COLUNA 1 (28%) — JORNADA EDITORIAL (5 ETAPAS COM ALTURA ESTÁVEL)
             =============================================================== */}
          <div data-moy-ge2-left="true" className="flex min-w-0 flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-block h-[3px] w-9 shrink-0 rounded-full bg-[#EA731A]"
                />
                <span className="moy-ge2-heading text-sm font-extrabold uppercase tracking-[0.15em] text-[#B54F08]">
                  COMO FUNCIONA
                </span>
              </div>

              <h2 id="moy-ge2-h2" className="moy-ge2-h2 mt-3.5">
                Do edital ao seu{" "}
                <span className="moy-ge2-h2-accent block">plano de estudos.</span>
              </h2>

              <p className="olivio-no-justify moy-ge2-lead mt-4">
                A MOY transforma as informações do seu concurso em uma rotina de estudos
                feita para você.
              </p>

              {/* Pill compacta exclusiva para mobile (<768px) */}
              <div
                data-moy-ge2-mobile-pill="true"
                className="mt-5 inline-flex max-w-full items-center gap-2.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#082446] shadow-sm sm:text-base md:hidden"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EA731A] text-xs font-extrabold text-white">
                  {currentStep.num}
                </span>
                <span className="moy-ge2-heading truncate">
                  Etapa {currentStep.num} de 05 · {currentStep.title}
                </span>
              </div>

              {/* Trajetória vertical de 5 etapas (Desktop & Tablet) — marcadores imóveis! */}
              <ol
                data-moy-ge2-journey="true"
                aria-label="Jornada em cinco etapas do carrossel MOY"
                className="moy-ge2-journey mt-7"
              >
                <div aria-hidden="true" className="moy-ge2-journey-rail">
                  <div
                    className="moy-ge2-journey-rail-fill"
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
                        className="moy-ge2-step-btn"
                      >
                        <span
                          data-state={markerState}
                          className="moy-ge2-step-marker"
                          aria-hidden="true"
                        >
                          {isDone ? <Check className="h-4 w-4" /> : st.num}
                        </span>
                        <span
                          className={`moy-ge2-heading text-[1.125rem] leading-snug transition-colors ${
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

              {/* Área estável exclusiva da descrição contextual da etapa ativa (0px salto vertical!) */}
              <div
                data-moy-ge2-active-desc="true"
                className="moy-ge2-desc-stack mt-5 hidden rounded-2xl bg-white/75 px-5 py-4 md:grid"
              >
                {FIVE_STEPS.map((st) => (
                  <p
                    key={st.num}
                    data-active={st.index === activeStep ? "true" : "false"}
                    aria-hidden={st.index !== activeStep}
                    className="olivio-no-justify moy-ge2-desc-item text-base font-medium leading-relaxed text-[#243B55]"
                  >
                    <span className="moy-ge2-heading mr-1.5 font-extrabold text-[#B54F08]">
                      Etapa {st.num}:
                    </span>
                    {st.desc}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* ===============================================================
              COLUNA 2 (44%) — CARROSSEL CENTRAL RIGOROSAMENTE ESTÁVEL (5 SLIDES)
             =============================================================== */}
          <div data-moy-ge2-center="true" className="flex min-w-0 flex-col">
            <div data-moy-ge2-stage="true" className="moy-ge2-stage">
              {/* A. Cabeçalho estável */}
              <div className="moy-ge2-stage-header">
                <div className="inline-flex items-center gap-2.5">
                  <span
                    data-moy-ge2-step-badge="true"
                    className="moy-ge2-heading rounded-full bg-[#EDF3F9] px-3.5 py-1.5 text-sm font-extrabold text-[#082446]"
                  >
                    Etapa {currentStep.num} de 05
                  </span>
                  <span className="moy-ge2-heading text-base font-bold text-[#344C66]">
                    {selectedRole.title}
                  </span>
                </div>
                <span className="rounded-full bg-[#F4F1E8] px-3.5 py-1 text-sm font-semibold text-[#3B4F68]">
                  Exemplo ilustrativo
                </span>
              </div>

              {/* B. Área central em CSS Grid 1/1 (todos os 5 slides montados -> altura 100% constante!) */}
              <div className="moy-ge2-slides-stack">
                {/* SLIDE 01 — EDITAL */}
                <InertPanel
                  active={!docFlowActive && activeStep === 0}
                  data-moy-ge2-slide="0"
                  className="moy-ge2-slide-panel flex flex-col justify-between"
                >
                  <div className="rounded-3xl bg-[#F6F9FD] p-5 sm:p-6">
                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#082446] text-white shadow-sm">
                        <FileText className="h-8 w-8 text-[#EA731A]" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="moy-ge2-heading text-sm font-extrabold uppercase tracking-[0.12em] text-[#B54F08]">
                          Leitura estruturada do edital
                        </span>
                        <h3 className="moy-ge2-heading mt-1 text-2xl font-extrabold text-[#082446] sm:text-[1.75rem]">
                          Edital de Abertura — Concurso Público
                        </h3>
                      </div>
                    </div>

                    <p className="olivio-no-justify mt-4 text-base leading-relaxed text-[#243B55] sm:text-[1.0625rem]">
                      A MOY lê o edital oficial, identifica os cargos disponíveis e organiza
                      automaticamente cada disciplina prevista na sua prova.
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
                        <span className="block text-sm font-bold text-[#4A607A]">
                          Cargos encontrados
                        </span>
                        <span className="moy-ge2-heading mt-1 block text-lg font-extrabold text-[#082446]">
                          3 cargos identificados
                        </span>
                      </div>
                      <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
                        <span className="block text-sm font-bold text-[#4A607A]">
                          Conteúdo programático
                        </span>
                        <span className="moy-ge2-heading mt-1 block text-lg font-extrabold text-[#082446]">
                          Disciplinas e assuntos mapeados
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      ref={docTriggerRef}
                      type="button"
                      data-moy-sf-doc-trigger="true"
                      onClick={() => {
                        setIsPlaying(false);
                        setDocFlowActive(true);
                        setDocState("complementary_detected");
                      }}
                      className="moy-ge2-heading inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-full border border-[#082446]/15 bg-[#FAF8F2] px-5 py-2.5 text-base font-bold text-[#082446] transition-colors hover:border-[#EA731A] hover:bg-[#FFF7EF]"
                    >
                      <FileSearch className="h-5 w-5 shrink-0 text-[#EA731A]" aria-hidden="true" />
                      <span>E se o edital não trouxer tudo que preciso estudar?</span>
                    </button>
                  </div>
                </InertPanel>

                {/* SLIDE 02 — CARGO */}
                <InertPanel
                  active={!docFlowActive && activeStep === 1}
                  data-moy-ge2-slide="1"
                  className="moy-ge2-slide-panel flex flex-col justify-between"
                >
                  <div>
                    <h3 className="moy-ge2-heading text-2xl font-extrabold text-[#082446] sm:text-[1.75rem]">
                      Selecione o cargo da sua prova
                    </h3>
                    <p className="olivio-no-justify mt-1.5 text-base leading-relaxed text-[#344C66] sm:text-[1.0625rem]">
                      Cada cargo atualiza as disciplinas, o plano diário e a coluna de evolução
                      ao lado.
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-3.5">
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
                            className={`flex w-full cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-all ${
                              active
                                ? "border-[#082446] bg-[#082446] text-white shadow-md"
                                : "border-[#DCE6F1] bg-[#F7FAFD] text-[#082446] hover:border-[#082446]/35 hover:bg-white"
                            }`}
                          >
                            <span
                              className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                                active ? "bg-[#EA731A] text-white" : "bg-white text-[#082446]"
                              }`}
                            >
                              <Icon className="h-6 w-6" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span
                                className={`moy-ge2-heading block text-lg font-extrabold sm:text-[1.2rem] ${
                                  active ? "text-white" : "text-[#082446]"
                                }`}
                              >
                                {role.title}
                              </span>
                              <span
                                className={`mt-0.5 block text-base ${
                                  active ? "text-[#DCE6F1]" : "text-[#4A607A]"
                                }`}
                              >
                                {role.area} · {role.level}
                              </span>
                            </span>
                            {active && (
                              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#EA731A]">
                                <Check className="h-5 w-5" aria-hidden="true" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </InertPanel>

                {/* SLIDE 03 — CONTEÚDO (COMPACTO, LEGÍVEL, "VER NO EDITAL" EM DIÁLOGO ACESSÍVEL) */}
                <InertPanel
                  active={!docFlowActive && activeStep === 2}
                  data-moy-ge2-slide="2"
                  className="moy-ge2-slide-panel flex flex-col justify-between"
                >
                  <div>
                    <h3 className="moy-ge2-heading min-h-[2.3em] text-2xl font-extrabold text-[#082446] sm:text-[1.75rem]">
                      Conteúdo previsto para {selectedRole.title}
                    </h3>
                    <p className="olivio-no-justify mt-1.5 text-base leading-relaxed text-[#344C66] sm:text-[1.0625rem]">
                      Disciplinas e assuntos organizados diretamente a partir do edital.
                    </p>

                    <ul className="mt-4 space-y-3">
                      {selectedRole.subjects.map((subj, idx) => (
                        <li
                          key={subj.name}
                          className="flex min-h-[112px] flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F7FAFD] px-4 py-3"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#082446] shadow-sm">
                              <BookOpen className="h-5 w-5 text-[#EA731A]" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <h4 className="moy-ge2-heading text-[1.0625rem] font-extrabold text-[#082446] sm:text-lg">
                                {subj.name}
                              </h4>
                              <p className="olivio-no-justify text-[0.95rem] leading-snug text-[#4A607A]">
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
                            className="moy-ge2-heading inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#082446]/15 bg-white px-4 text-sm font-bold text-[#082446] hover:border-[#EA731A] hover:text-[#B54F08]"
                          >
                            <FileText className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                            <span>Ver no edital</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </InertPanel>

                {/* SLIDE 04 — ROTINA */}
                <InertPanel
                  active={!docFlowActive && activeStep === 3}
                  data-moy-ge2-slide="3"
                  className="moy-ge2-slide-panel flex flex-col justify-between"
                >
                  <div>
                    <h3 className="moy-ge2-heading text-2xl font-extrabold text-[#082446] sm:text-[1.75rem]">
                      Quanto tempo você tem hoje?
                    </h3>
                    <p className="olivio-no-justify mt-1.5 text-base leading-relaxed text-[#344C66] sm:text-[1.0625rem]">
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
                            className={`moy-ge2-heading flex min-h-[58px] cursor-pointer flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition-all ${
                              active
                                ? "border-[#EA731A] bg-[#EA731A] font-extrabold text-[#082446] shadow-sm"
                                : "border-[#DCE6F1] bg-[#F7FAFD] font-bold text-[#082446] hover:border-[#082446]/35 hover:bg-white"
                            }`}
                          >
                            <Clock
                              className={`mb-1 h-4 w-4 ${active ? "text-[#082446]" : "text-[#EA731A]"}`}
                              aria-hidden="true"
                            />
                            <span className="text-base">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-5 rounded-2xl bg-[#F7FAFD] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-base font-bold text-[#082446]">
                        <span>Distribuição sugerida</span>
                        <span className="moy-ge2-heading text-[#B54F08]">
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
                      <ul className="mt-4 min-h-[210px] space-y-2.5">
                        {dailyPlan.map((act, idx) => (
                          <li
                            key={act.subjectName}
                            data-moy-sf-routine-item={idx}
                            data-activity-minutes={act.minutes}
                            className="flex flex-wrap items-center justify-between gap-2 text-base"
                          >
                            <span className="font-bold text-[#082446]">
                              {act.subjectName}
                              <span className="ml-1.5 font-normal text-[#4A607A]">
                                — {act.activityType}
                              </span>
                            </span>
                            <span className="moy-ge2-heading shrink-0 rounded-full bg-white px-3.5 py-0.5 text-sm font-extrabold text-[#082446]">
                              {act.minutes} min
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </InertPanel>

                {/* SLIDE 05 — PLANO DIÁRIO (ÚLTIMO SLIDE DO CARROSSEL CENTRAL) */}
                <InertPanel
                  active={!docFlowActive && activeStep === 4}
                  data-moy-ge2-slide="4"
                  className="moy-ge2-slide-panel flex flex-col justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="moy-ge2-heading text-2xl font-extrabold text-[#082446] sm:text-[1.75rem]">
                          Seu plano pronto para hoje
                        </h3>
                        <p className="olivio-no-justify mt-1 text-base text-[#344C66] sm:text-[1.0625rem]">
                          Ordem recomendada de estudo para {selectedRole.title}.
                        </p>
                      </div>
                      <span
                        data-plan-total-minutes={selectedDuration}
                        className="moy-ge2-heading inline-flex items-center gap-1.5 rounded-full bg-[#082446] px-4 py-1.5 text-sm font-extrabold text-white"
                      >
                        <CalendarDays className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                        <span>{selectedDuration} min</span>
                      </span>
                    </div>

                    <ol className="mt-5 min-h-[340px] space-y-3">
                      {dailyPlan.map((act, idx) => (
                        <li
                          key={act.subjectName}
                          data-moy-sf-plan-item={idx}
                          data-activity-minutes={act.minutes}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F7FAFD] px-5 py-4"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3.5">
                            <span className="moy-ge2-heading inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-extrabold text-[#082446] shadow-sm">
                              0{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <h4 className="moy-ge2-heading text-[1.0625rem] font-extrabold text-[#082446] sm:text-lg">
                                {act.subjectName}
                              </h4>
                              <p className="olivio-no-justify text-base text-[#4A607A]">
                                {act.activityType}
                              </p>
                            </div>
                          </div>
                          <span className="moy-ge2-heading shrink-0 rounded-full bg-[#FFF3E8] px-4 py-1 text-base font-extrabold text-[#B54F08]">
                            {act.minutes} min
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </InertPanel>

                {/* FLUXO DOCUMENTAL ALTERNATIVO (NO MESMO GRID 1/1 -> 0PX SALTO!) */}
                <InertPanel
                  active={docFlowActive}
                  data-moy-ge2-doc-panel="true"
                  className="moy-ge2-slide-panel flex flex-col justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="moy-ge2-heading inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.12em] text-[#B54F08]">
                        <FileSearch className="h-4 w-4" aria-hidden="true" />
                        Verificação documental
                      </span>
                      <button
                        type="button"
                        data-moy-sf-back-to-flow="true"
                        onClick={exitDocFlow}
                        className="moy-ge2-heading inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-[#082446]/15 bg-[#F7F9FC] px-4 text-sm font-bold text-[#082446] hover:bg-[#EDF3F9]"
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
                      <div className="mt-4 rounded-2xl bg-[#F7FAFD] p-5">
                        <h3 className="moy-ge2-heading text-xl font-extrabold text-[#082446]">
                          O edital indica um documento complementar
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          Quando o edital remete o conteúdo programático para um anexo separado,
                          a MOY pausa a criação do plano para garantir fidelidade total.
                        </p>
                        <button
                          type="button"
                          data-doc-action="go-locate"
                          onClick={() => setDocState("locating_complementary")}
                          className="moy-ge2-btn-dark moy-ge2-heading mt-5 inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-base font-bold text-white"
                        >
                          Localizar conteúdo complementar
                        </button>
                      </div>
                    )}

                    {docState === "locating_complementary" && (
                      <div className="mt-4 rounded-2xl bg-[#F7FAFD] p-5">
                        <h3 className="moy-ge2-heading text-xl font-extrabold text-[#082446]">
                          Apresentar o anexo complementar
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          Enquanto o documento complementar não for confirmado, o avanço para o
                          plano permanece bloqueado por segurança.
                        </p>
                        <button
                          type="button"
                          data-doc-action="already-have"
                          onClick={() => setDocState("awaiting_confirmation")}
                          className="moy-ge2-btn-dark moy-ge2-heading mt-5 inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-base font-bold text-white"
                        >
                          Já tenho o documento complementar
                        </button>
                      </div>
                    )}

                    {docState === "awaiting_confirmation" && (
                      <div className="mt-4 rounded-2xl bg-[#F7FAFD] p-5">
                        <h3 className="moy-ge2-heading text-xl font-extrabold text-[#082446]">
                          Confirmar correspondência com o concurso
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          A MOY verifica se o anexo corresponde exatamente ao edital e ao cargo
                          escolhidos antes de liberar sua rotina.
                        </p>
                        <div className="mt-5 flex flex-wrap gap-3">
                          <button
                            type="button"
                            data-doc-action="confirm-coherent"
                            onClick={() => {
                              setDocState("confirmed_plan_ready");
                              setBlockNotice(null);
                            }}
                            className="moy-ge2-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#EA731A] px-6 text-base font-extrabold text-[#082446]"
                          >
                            Confirmar documento correspondente
                          </button>
                          <button
                            type="button"
                            data-doc-action="simulate-unconfirmed"
                            onClick={() => setDocState("unconfirmed_blocked")}
                            className="moy-ge2-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border border-[#082446]/20 bg-white px-5 text-base font-bold text-[#082446]"
                          >
                            Simular divergência
                          </button>
                        </div>
                      </div>
                    )}

                    {docState === "unconfirmed_blocked" && (
                      <div className="mt-4 rounded-2xl border border-[#EA731A]/35 bg-[#FFF8F1] p-5">
                        <h3 className="moy-ge2-heading text-xl font-extrabold text-[#9A4304]">
                          Documento não confirmado — plano em espera
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#4A3525]">
                          A MOY manteve o plano bloqueado para não montar sua rotina com um
                          conteúdo divergente.
                        </p>
                        <button
                          type="button"
                          data-doc-action="retry-confirm"
                          onClick={() => setDocState("awaiting_confirmation")}
                          className="moy-ge2-btn-dark moy-ge2-heading mt-5 inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-base font-bold text-white"
                        >
                          Revisar confirmação
                        </button>
                      </div>
                    )}

                    {docState === "confirmed_plan_ready" && (
                      <div className="mt-4 rounded-2xl border border-[#082446]/15 bg-[#F2F7FC] p-5">
                        <div className="inline-flex items-center gap-2 text-base font-extrabold text-[#082446]">
                          <ShieldCheck className="h-5 w-5 text-[#EA731A]" aria-hidden="true" />
                          <span>Documento confirmado com segurança</span>
                        </div>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          Todo o conteúdo programático está completo e o plano de estudos pode
                          ser montado com total fidelidade ao concurso.
                        </p>
                      </div>
                    )}
                  </div>
                </InertPanel>
              </div>

              {/* C. Rodapé estável com controles integrados (5 marcadores!) */}
              <div data-moy-ge2-controls="true" className="moy-ge2-stage-footer">
                <div
                  data-moy-ge2-dots="true"
                  className="flex items-center gap-1.5"
                  aria-hidden="true"
                >
                  {FIVE_STEPS.map((st) => (
                    <span
                      key={st.num}
                      data-moy-ge2-dot={st.index}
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

                <div className="moy-ge2-footer-actions-stack">
                  <div
                    data-active={completed || activeStep >= 4 ? "true" : "false"}
                    aria-hidden={!(completed || activeStep >= 4)}
                    className="moy-ge2-footer-actions-layer"
                  >
                    <button
                      type="button"
                      data-moy-sf-prev-end="true"
                      tabIndex={completed || activeStep >= 4 ? 0 : -1}
                      onClick={() => {
                        setIsPlaying(false);
                        goToStep(Math.max(0, activeStep - 1));
                      }}
                      className="moy-ge2-heading inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-[#082446]/15 bg-white px-4 text-base font-bold text-[#082446] hover:bg-[#EDF3F9]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Anterior</span>
                    </button>

                    <button
                      type="button"
                      data-moy-sf-restart="true"
                      tabIndex={completed || activeStep >= 4 ? 0 : -1}
                      onClick={handleRestart}
                      className="moy-ge2-btn-dark moy-ge2-heading inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border-0 bg-[#082446] px-5 text-base font-bold text-white hover:bg-[#0F3460]"
                    >
                      <RotateCcw className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                      <span>Recomeçar jornada</span>
                    </button>
                  </div>

                  <div
                    data-active={completed || activeStep >= 4 ? "false" : "true"}
                    aria-hidden={completed || activeStep >= 4}
                    className="moy-ge2-footer-actions-layer"
                  >
                    <button
                      type="button"
                      data-moy-sf-prev="true"
                      tabIndex={completed || activeStep >= 4 ? -1 : 0}
                      disabled={activeStep === 0}
                      onClick={() => {
                        setIsPlaying(false);
                        goToStep(Math.max(0, activeStep - 1));
                      }}
                      className="moy-ge2-heading inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-[#082446]/15 bg-white px-4 text-base font-bold text-[#082446] hover:bg-[#EDF3F9] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Anterior</span>
                    </button>

                    <button
                      type="button"
                      data-moy-sf-toggle-play="true"
                      tabIndex={completed || activeStep >= 4 ? -1 : 0}
                      onClick={handleTogglePlay}
                      className="moy-ge2-btn-dark moy-ge2-heading inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border-0 bg-[#082446] px-5 text-base font-bold text-white hover:bg-[#0F3460]"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                          <span>Continuar</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-moy-sf-next="true"
                      tabIndex={completed || activeStep >= 4 ? -1 : 0}
                      onClick={() => {
                        setIsPlaying(false);
                        goToStep(Math.min(4, activeStep + 1));
                      }}
                      className="moy-ge2-heading inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-[#082446]/15 bg-white px-4 text-base font-bold text-[#082446] hover:bg-[#EDF3F9]"
                    >
                      <span>Próxima</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Acesso rápido às 5 etapas exclusivo para mobile (<768px) */}
            <div
              data-moy-ge2-mobile-steps="true"
              className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:hidden"
            >
              {FIVE_STEPS.map((st) => {
                const isActive = st.index === activeStep;
                return (
                  <button
                    key={st.num}
                    type="button"
                    data-moy-ge2-mobile-step={st.index}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => {
                      setIsPlaying(false);
                      goToStep(st.index);
                    }}
                    className={`moy-ge2-heading flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold ${
                      isActive
                        ? "border-[#082446] bg-[#082446] text-white"
                        : "border-[#D5E1EE] bg-white text-[#082446]"
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                        isActive ? "bg-[#EA731A] text-white" : "bg-[#EDF3F9] text-[#082446]"
                      }`}
                    >
                      {st.num}
                    </span>
                    <span className="leading-tight">{st.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ===============================================================
              COLUNA 3 (28%) — SUA EVOLUÇÃO PERMANENTE (INDEPENDENTE DO CARROSSEL)
             =============================================================== */}
          <aside
            aria-labelledby="moy-ge2-evolution-h3"
            data-moy-ge2-evolution="true"
            className="moy-ge2-col-evolution min-w-0"
          >
            <div className="moy-ge2-evolution">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="moy-ge2-heading inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-[0.12em] text-[#B54F08]">
                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                    <span>Sua evolução</span>
                  </span>
                  <span className="rounded-full bg-[#F4F1E8] px-3 py-1 text-xs font-bold text-[#3B4F68]">
                    Exemplo ilustrativo
                  </span>
                </div>

                <h3
                  id="moy-ge2-evolution-h3"
                  className="moy-ge2-heading mt-3 text-[1.65rem] font-extrabold leading-tight text-[#082446] xl:text-[1.95rem]"
                >
                  Acompanhe sua{" "}
                  <span className="italic text-[#C24D07]">evolução.</span>
                </h3>

                <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                  Veja, de forma simples, em quais disciplinas você avançou e quais merecem
                  mais atenção.
                </p>

                {docFlowActive && !planUnlocked && (
                  <p
                    data-moy-ge2-evolution-doc-note="true"
                    className="olivio-no-justify mt-3 rounded-xl border border-[#EA731A]/35 bg-[#FFF8F1] px-3.5 py-2.5 text-sm font-semibold text-[#9A4304]"
                  >
                    Demonstração ilustrativa mantida em espera até confirmação do documento
                    complementar.
                  </p>
                )}

                {/* Três indicadores circulares em sequência vertical limpa (nomes reais do cargo!) */}
                <ul className="moy-ge2-evolution-list">
                  {selectedRole.subjects.slice(0, 3).map((subj, idx) => {
                    const pct = EVOLUTION_PCTS[idx] ?? 50;
                    const guidance = EVOLUTION_GUIDANCE[idx] ?? "Em acompanhamento.";
                    return (
                      <li
                        key={subj.name}
                        data-moy-ge2-evolution-item={idx}
                        className="moy-ge2-evolution-item flex items-center gap-4 border-t border-[#DCE6F1] pt-4 first:border-t-0 first:pt-0"
                      >
                        <div className="relative flex shrink-0 items-center justify-center">
                          <MoyProgressRing
                            progress={pct}
                            label={`Exemplo ilustrativo de evolução em ${subj.name}`}
                            delayMs={EVOLUTION_DELAYS[idx]}
                            trigger={ringsTriggeredOnce}
                            reducedMotion={reducedMotion}
                            size={88}
                          />
                          <span
                            aria-hidden="true"
                            className="moy-ge2-heading pointer-events-none absolute text-[1.35rem] font-extrabold text-[#082446]"
                          >
                            {pct}%
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="moy-ge2-heading text-[1.0625rem] font-extrabold leading-snug text-[#082446] xl:text-lg">
                            {subj.name}
                          </h4>
                          <p className="olivio-no-justify mt-0.5 text-[0.95rem] font-medium text-[#4A607A]">
                            {guidance}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <p className="olivio-no-justify mt-6 border-t border-[#DCE6F1] pt-3.5 text-sm font-medium text-[#4A607A]">
                Disciplinas exibidas para <strong className="text-[#082446]">{selectedRole.title}</strong>.
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* DIÁLOGO ACESSÍVEL "VER NO EDITAL" (Seção 14 — não altera a altura do carrossel!) */}
      {activeEvidenceSubject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="moy-ge2-evidence-title"
          data-moy-sf-evidence-panel={evidenceModalIdx}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#082446]/55 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="olivio-no-justify moy-ge2-heading text-xs font-extrabold uppercase tracking-[0.14em] text-[#B54F08]">
                  {activeEvidenceSubject.evidence.documentName} ·{" "}
                  {activeEvidenceSubject.evidence.section} ·{" "}
                  {activeEvidenceSubject.evidence.page}
                </p>
                <h4
                  id="moy-ge2-evidence-title"
                  className="moy-ge2-heading mt-1 text-xl font-extrabold text-[#082446]"
                >
                  {activeEvidenceSubject.name} — {selectedRole.title}
                </h4>
              </div>
              <button
                ref={evidenceCloseBtnRef}
                type="button"
                data-moy-sf-evidence-close="true"
                aria-label="Fechar referência do edital"
                onClick={closeEvidenceModal}
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#082446]/15 bg-[#F4F1E8] text-[#082446] hover:bg-[#EAE5D5]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="olivio-no-justify mt-4 rounded-2xl bg-[#F6F9FD] p-4 text-base leading-relaxed text-[#082446]">
              “{activeEvidenceSubject.evidence.excerpt}”
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={closeEvidenceModal}
                className="moy-ge2-btn-dark moy-ge2-heading inline-flex min-h-[44px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-base font-bold text-white"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
