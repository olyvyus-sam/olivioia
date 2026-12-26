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

export interface MoyGuidedExperienceProps {
  id?: string;
}

const GUIDED_STEPS = [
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
  {
    index: 5,
    num: "06",
    title: "Acompanhe sua evolução",
    desc: "Descubra em quais assuntos avançou e quais merecem mais atenção.",
  },
] as const;

const ROLE_ICONS: Record<SmartFlowRoleId, React.ComponentType<{ className?: string }>> = {
  "analista-adm": Briefcase,
  "tecnico-jud": Scale,
  "auditor-fiscal": Calculator,
};

const EVOLUTION_ILLUSTRATIVE_PCTS = [35, 70, 25] as const;
const EVOLUTION_PRIORITY_LABELS = [
  "Prioridade alta hoje",
  "Em consolidação",
  "Retomar em breve",
] as const;

export function MoyGuidedExperience({ id = "como-funciona" }: MoyGuidedExperienceProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [completed, setCompleted] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const [selectedRoleId, setSelectedRoleId] = useState<SmartFlowRoleId>("analista-adm");
  const [selectedDuration, setSelectedDuration] = useState<SmartFlowDurationMinutes>(60);
  const [openEvidenceIdx, setOpenEvidenceIdx] = useState<number | null>(null);

  // Fluxo documental alternativo (5 estados reais com bloqueios invioláveis)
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
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const canAutoAdvance =
    isPlaying &&
    !completed &&
    inView &&
    tabVisible &&
    !reducedMotion &&
    !docFlowActive;

  useEffect(() => {
    if (!canAutoAdvance) return;
    const timer = window.setTimeout(() => {
      setActiveStep((prev) => {
        if (prev >= 5) {
          setCompleted(true);
          setIsPlaying(false);
          return 5;
        }
        const next = prev + 1;
        if (next === 5) {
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
      setOpenEvidenceIdx(null);
      if (idx === 5) {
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
    setOpenEvidenceIdx(null);
    setActiveStep(0);
    setCompleted(false);
    setIsPlaying(!reducedMotion);
  }, [reducedMotion]);

  const handleTogglePlay = useCallback(() => {
    if (completed || activeStep >= 5) {
      handleRestart();
      return;
    }
    setIsPlaying((p) => !p);
  }, [completed, activeStep, handleRestart]);

  const exitDocFlow = useCallback(() => {
    setDocFlowActive(false);
    setDocState("complementary_detected");
    setBlockNotice(null);
    requestAnimationFrame(() => docTriggerRef.current?.focus());
  }, []);

  const autoplayAttr = reducedMotion
    ? "reduced-motion"
    : completed
      ? "completed"
      : isPlaying
        ? "playing"
        : "paused";

  const currentStep = GUIDED_STEPS[activeStep];
  const railFillPct = (activeStep / 5) * 100;

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby="moy-ge-h2"
      data-moy-smart-flow="true"
      data-moy-guided-experience="true"
      data-active-step={activeStep}
      data-autoplay-state={autoplayAttr}
      data-auto-advance-ms={SMART_FLOW_AUTO_ADVANCE_MS}
      data-doc-flow-active={docFlowActive ? "true" : "false"}
      data-doc-state={docFlowActive ? docState : "main_example"}
      data-doc-plan-unlocked={planUnlocked ? "true" : "false"}
      data-selected-role={selectedRole.id}
      data-selected-duration={selectedDuration}
      className="moy-ge-section"
    >
      <div className="moy-ge-container">
        <div className="moy-ge-grid">
          {/* ===============================================================
              COLUNA ESQUERDA (40% DESKTOP) — JORNADA EDITORIAL
             =============================================================== */}
          <div data-moy-ge-left="true" className="min-w-0">
            <div className="inline-flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-block h-[3px] w-9 shrink-0 rounded-full bg-[#EA731A]"
              />
              <span className="moy-ge-heading text-xs font-extrabold uppercase tracking-[0.16em] text-[#B54F08]">
                COMO FUNCIONA
              </span>
            </div>

            <h2 id="moy-ge-h2" className="moy-ge-h2 mt-4">
              Do edital ao seu{" "}
              <span className="moy-ge-h2-accent block sm:inline lg:block">
                plano de estudos.
              </span>
            </h2>

            <p className="olivio-no-justify moy-ge-lead mt-4">
              A MOY transforma as informações do seu concurso em uma rotina de estudos
              feita para você.
            </p>

            {/* Indicador compacto exclusivo para mobile (antes da demonstração protagonista) */}
            <div
              data-moy-ge-mobile-pill="true"
              className="mt-5 inline-flex items-center gap-2.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#082446] shadow-sm lg:hidden"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EA731A] text-xs font-extrabold text-white">
                {currentStep.num}
              </span>
              <span className="moy-ge-heading">
                Etapa {activeStep + 1} de 6 · {currentStep.title}
              </span>
            </div>

            {/* Trajetória vertical guiada (Desktop) — SEM 6 cartões ou caixas com bordas */}
            <ol
              data-moy-ge-journey="true"
              aria-label="Jornada em seis etapas da MOY"
              className="moy-ge-journey mt-8 hidden lg:flex"
            >
              <div aria-hidden="true" className="moy-ge-journey-rail">
                <div
                  className="moy-ge-journey-rail-fill"
                  style={{ height: `${railFillPct}%` }}
                />
              </div>

              {GUIDED_STEPS.map((st) => {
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
                      className="moy-ge-step-btn"
                    >
                      <span
                        data-state={markerState}
                        className="moy-ge-step-marker"
                        aria-hidden="true"
                      >
                        {isDone ? <Check className="h-4 w-4" /> : st.num}
                      </span>
                      <span className="min-w-0 flex-1 pt-1">
                        <span
                          className={`moy-ge-step-title moy-ge-heading block text-[1.125rem] leading-snug transition-colors ${
                            isActive
                              ? "font-extrabold text-[#082446]"
                              : isDone
                                ? "font-bold text-[#243B55]"
                                : "font-semibold text-[#516780]"
                          }`}
                        >
                          {st.title}
                        </span>
                        {isActive && (
                          <span className="olivio-no-justify mt-1.5 block text-[0.98rem] leading-relaxed text-[#344C66]">
                            {st.desc}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* ===============================================================
              COLUNA DIREITA (60% DESKTOP) — SUPERFÍCIE BRANCA PROTAGONISTA
             =============================================================== */}
          <div data-moy-ge-right="true" className="min-w-0">
            <div data-moy-ge-stage="true" className="moy-ge-stage">
              <div className="moy-ge-stage-body">
                {/* Topo discreto dentro da superfície branca (sem faixa azul administrativa) */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-5">
                  <div className="inline-flex items-center gap-2.5">
                    <span className="moy-ge-heading rounded-full bg-[#EDF3F9] px-3 py-1 text-xs font-extrabold text-[#082446]">
                      Etapa {currentStep.num} de 06
                    </span>
                    <span className="moy-ge-heading text-sm font-bold text-[#4A607A]">
                      {selectedRole.title}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#F4F1E8] px-3 py-1 text-xs font-semibold text-[#3B4F68]">
                    Exemplo ilustrativo
                  </span>
                </div>

                {blockNotice && (
                  <div
                    role="alert"
                    data-moy-sf-block-notice="true"
                    className="mb-4 flex items-center gap-2.5 rounded-2xl border border-[#EA731A]/40 bg-[#FFF7EF] px-4 py-3 text-sm font-semibold text-[#9A4304]"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{blockNotice}</span>
                  </div>
                )}

                {/* ===========================================================
                    FLUXO DOCUMENTAL ALTERNATIVO (5 ESTADOS + BLOQUEIOS REAIS)
                   =========================================================== */}
                {docFlowActive ? (
                  <div key={docState} className="moy-ge-enter flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="moy-ge-heading inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#B54F08]">
                        <FileSearch className="h-4 w-4" aria-hidden="true" />
                        Verificação de documento complementar
                      </span>
                      <button
                        type="button"
                        data-moy-sf-back-to-flow="true"
                        onClick={exitDocFlow}
                        className="moy-ge-heading inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#082446]/15 bg-[#F7F9FC] px-4 text-xs font-bold text-[#082446] hover:bg-[#EDF3F9]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Voltar ao exemplo principal</span>
                      </button>
                    </div>

                    {docState === "complementary_detected" && (
                      <div className="mt-5 rounded-2xl bg-[#F7FAFD] p-6">
                        <h3 className="moy-ge-heading text-xl font-extrabold text-[#082446]">
                          O edital indica um documento complementar
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          Quando o edital principal remete o conteúdo programático para um
                          anexo separado, a MOY pausa a criação do plano para garantir que
                          nenhuma matéria fique de fora.
                        </p>
                        <div className="mt-5 flex flex-wrap gap-3">
                          <button
                            type="button"
                            data-doc-action="go-locate"
                            onClick={() => setDocState("locating_complementary")}
                            className="moy-ge-btn-dark moy-ge-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-sm font-bold text-white hover:bg-[#0F3460]"
                          >
                            Localizar conteúdo complementar
                          </button>
                        </div>
                      </div>
                    )}

                    {docState === "locating_complementary" && (
                      <div className="mt-5 rounded-2xl bg-[#F7FAFD] p-6">
                        <h3 className="moy-ge-heading text-xl font-extrabold text-[#082446]">
                          Como você prefere apresentar esse anexo?
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          Você pode anexar o documento complementar diretamente ou
                          acompanhar a busca orientada. Enquanto ele não for confirmado, o
                          plano permanece bloqueado por segurança.
                        </p>
                        <div className="mt-5 flex flex-wrap gap-3">
                          <button
                            type="button"
                            data-doc-action="already-have"
                            onClick={() => setDocState("awaiting_confirmation")}
                            className="moy-ge-btn-dark moy-ge-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-sm font-bold text-white"
                          >
                            Já tenho o documento complementar
                          </button>
                        </div>
                      </div>
                    )}

                    {docState === "awaiting_confirmation" && (
                      <div className="mt-5 rounded-2xl bg-[#F7FAFD] p-6">
                        <h3 className="moy-ge-heading text-xl font-extrabold text-[#082446]">
                          Confirmar correspondência com o seu concurso
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          Antes de montar sua rotina, a MOY verifica se o documento enviado
                          corresponde realmente ao edital e ao cargo escolhidos.
                        </p>
                        <div className="mt-5 flex flex-wrap gap-3">
                          <button
                            type="button"
                            data-doc-action="confirm-coherent"
                            onClick={() => {
                              setDocState("confirmed_plan_ready");
                              setBlockNotice(null);
                            }}
                            className="moy-ge-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#EA731A] px-6 text-sm font-extrabold text-[#082446]"
                          >
                            Confirmar documento correspondente
                          </button>
                          <button
                            type="button"
                            data-doc-action="simulate-unconfirmed"
                            onClick={() => setDocState("unconfirmed_blocked")}
                            className="moy-ge-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border border-[#082446]/20 bg-white px-5 text-sm font-bold text-[#082446]"
                          >
                            Simular documento divergente
                          </button>
                        </div>
                      </div>
                    )}

                    {docState === "unconfirmed_blocked" && (
                      <div className="mt-5 rounded-2xl border border-[#EA731A]/35 bg-[#FFF8F1] p-6">
                        <h3 className="moy-ge-heading text-xl font-extrabold text-[#9A4304]">
                          Documento não confirmado — plano mantido em espera
                        </h3>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#4A3525]">
                          A MOY identificou divergência e manteve o plano bloqueado para não
                          organizar seus estudos com base em um conteúdo incorreto.
                        </p>
                        <div className="mt-5 flex flex-wrap gap-3">
                          <button
                            type="button"
                            data-doc-action="retry-confirm"
                            onClick={() => setDocState("awaiting_confirmation")}
                            className="moy-ge-btn-dark moy-ge-heading inline-flex min-h-[46px] cursor-pointer items-center rounded-full border-0 bg-[#082446] px-6 text-sm font-bold text-white"
                          >
                            Revisar confirmação
                          </button>
                        </div>
                      </div>
                    )}

                    {docState === "confirmed_plan_ready" && (
                      <div className="mt-5 rounded-2xl border border-[#082446]/15 bg-[#F2F7FC] p-6">
                        <div className="inline-flex items-center gap-2 text-sm font-extrabold text-[#082446]">
                          <ShieldCheck className="h-5 w-5 text-[#EA731A]" aria-hidden="true" />
                          <span>Documento confirmado com segurança</span>
                        </div>
                        <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                          Agora todo o conteúdo programático está completo e seu plano de
                          estudos pode ser montado com total fidelidade ao concurso.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  /* =========================================================
                     SEIS DEMONSTRAÇÕES VISUAIS DE PRODUTO (MOMENTOS 01 A 06)
                     ========================================================= */
                  <div key={activeStep} className="moy-ge-enter flex flex-1 flex-col justify-between">
                    {/* MOMENTO 01 — EDITAL */}
                    {activeStep === 0 && (
                      <div>
                        <div className="rounded-3xl bg-[#F6F9FD] p-5 sm:p-7">
                          <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-5">
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#082446] text-white shadow-sm">
                              <FileText className="h-8 w-8 text-[#EA731A]" aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="moy-ge-heading text-xs font-extrabold uppercase tracking-[0.14em] text-[#B54F08]">
                                Leitura estruturada do edital
                              </span>
                              <h3 className="moy-ge-heading mt-1 text-2xl font-extrabold text-[#082446]">
                                Edital de Abertura — Concurso Público
                              </h3>
                              <p className="olivio-no-justify mt-2 text-base leading-relaxed text-[#344C66]">
                                A MOY percorre o edital oficial, separa os cargos disponíveis e
                                organiza automaticamente cada disciplina prevista na prova.
                              </p>
                            </div>
                          </div>

                          {/* Destaques visuais progressivos extraídos do documento */}
                          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
                              <span className="block text-xs font-bold uppercase tracking-[0.12em] text-[#516780]">
                                Cargos encontrados
                              </span>
                              <span className="moy-ge-heading mt-1 block text-lg font-extrabold text-[#082446]">
                                3 cargos identificados
                              </span>
                            </div>
                            <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
                              <span className="block text-xs font-bold uppercase tracking-[0.12em] text-[#516780]">
                                Conteúdo programático
                              </span>
                              <span className="moy-ge-heading mt-1 block text-lg font-extrabold text-[#082446]">
                                Disciplinas e assuntos mapeados
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-5">
                          <button
                            ref={docTriggerRef}
                            type="button"
                            data-moy-sf-doc-trigger="true"
                            onClick={() => {
                              setIsPlaying(false);
                              setDocFlowActive(true);
                              setDocState("complementary_detected");
                            }}
                            className="moy-ge-heading inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#082446]/15 bg-[#FAF8F2] px-5 py-2 text-sm font-bold text-[#082446] transition-colors hover:border-[#EA731A] hover:bg-[#FFF7EF]"
                          >
                            <FileSearch className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                            <span>E se o edital não trouxer tudo que preciso estudar?</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* MOMENTO 02 — CARGO */}
                    {activeStep === 1 && (
                      <div>
                        <h3 className="moy-ge-heading text-2xl font-extrabold text-[#082446]">
                          Selecione o cargo da sua prova
                        </h3>
                        <p className="olivio-no-justify mt-1.5 text-base text-[#344C66]">
                          Cada cargo atualiza imediatamente as disciplinas, os assuntos e o
                          plano de estudos desta demonstração.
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
                                  setOpenEvidenceIdx(null);
                                }}
                                className={`flex w-full cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-all ${
                                  active
                                    ? "border-[#082446] bg-[#082446] text-white shadow-md"
                                    : "border-[#DCE6F1] bg-[#F7FAFD] text-[#082446] hover:border-[#082446]/35 hover:bg-white"
                                }`}
                              >
                                <span
                                  className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                                    active
                                      ? "bg-[#EA731A] text-white"
                                      : "bg-white text-[#082446]"
                                  }`}
                                >
                                  <Icon className="h-5 w-5" aria-hidden="true" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span
                                    className={`moy-ge-heading block text-lg font-extrabold ${
                                      active ? "text-white" : "text-[#082446]"
                                    }`}
                                  >
                                    {role.title}
                                  </span>
                                  <span
                                    className={`mt-0.5 block text-sm ${
                                      active ? "text-[#DCE6F1]" : "text-[#4A607A]"
                                    }`}
                                  >
                                    {role.area} · {role.level}
                                  </span>
                                </span>
                                {active && (
                                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#EA731A]">
                                    <Check className="h-4 w-4" aria-hidden="true" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* MOMENTO 03 — CONTEÚDO */}
                    {activeStep === 2 && (
                      <div>
                        <h3 className="moy-ge-heading text-2xl font-extrabold text-[#082446]">
                          Conteúdo previsto para {selectedRole.title}
                        </h3>
                        <p className="olivio-no-justify mt-1.5 text-base text-[#344C66]">
                          Disciplinas e assuntos organizados diretamente a partir do edital do
                          cargo escolhido.
                        </p>

                        <ul className="mt-5 space-y-3">
                          {selectedRole.subjects.map((subj, idx) => {
                            const isEvOpen = openEvidenceIdx === idx;
                            return (
                              <li
                                key={subj.name}
                                className="rounded-2xl bg-[#F7FAFD] p-4 sm:px-5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="flex min-w-0 items-center gap-3">
                                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#082446] shadow-sm">
                                      <BookOpen className="h-5 w-5 text-[#EA731A]" aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0">
                                      <h4 className="moy-ge-heading text-base font-extrabold text-[#082446]">
                                        {subj.name}
                                      </h4>
                                      <p className="olivio-no-justify text-sm text-[#4A607A]">
                                        {subj.topics.join(" · ")}
                                      </p>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    data-moy-sf-evidence-btn={idx}
                                    aria-expanded={isEvOpen}
                                    onClick={() => setOpenEvidenceIdx(isEvOpen ? null : idx)}
                                    className="moy-ge-heading inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#082446]/15 bg-white px-4 text-xs font-bold text-[#082446] hover:border-[#EA731A] hover:text-[#B54F08]"
                                  >
                                    <FileText className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
                                    <span>Ver no edital</span>
                                  </button>
                                </div>

                                {isEvOpen && (
                                  <div
                                    data-moy-sf-evidence-panel={idx}
                                    className="mt-3 rounded-xl border border-[#DCE6F1] bg-white p-4 text-sm text-[#243B55]"
                                  >
                                    <p className="olivio-no-justify moy-ge-heading text-xs font-extrabold uppercase tracking-[0.1em] text-[#B54F08]">
                                      {subj.evidence.documentName} · {subj.evidence.section} ·{" "}
                                      {subj.evidence.page}
                                    </p>
                                    <p className="olivio-no-justify mt-1.5 leading-relaxed text-[#082446]">
                                      “{subj.evidence.excerpt}”
                                    </p>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    {/* MOMENTO 04 — ROTINA */}
                    {activeStep === 3 && (
                      <div>
                        <h3 className="moy-ge-heading text-2xl font-extrabold text-[#082446]">
                          Quanto tempo você tem hoje?
                        </h3>
                        <p className="olivio-no-justify mt-1.5 text-base text-[#344C66]">
                          Escolha sua disponibilidade e veja a distribuição se ajustar
                          instantaneamente para {selectedRole.title}.
                        </p>

                        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {SMART_FLOW_DURATIONS.map((opt) => {
                            const active = opt.minutes === selectedDuration;
                            return (
                              <button
                                key={opt.minutes}
                                type="button"
                                data-moy-sf-duration={opt.minutes}
                                aria-pressed={active}
                                onClick={() => setSelectedDuration(opt.minutes)}
                                className={`moy-ge-heading flex min-h-[56px] cursor-pointer flex-col items-center justify-center rounded-2xl border px-3 py-3 text-center transition-all ${
                                  active
                                    ? "border-[#EA731A] bg-[#EA731A] font-extrabold text-[#082446] shadow-sm"
                                    : "border-[#DCE6F1] bg-[#F7FAFD] font-bold text-[#082446] hover:border-[#082446]/35 hover:bg-white"
                                }`}
                              >
                                <Clock
                                  className={`mb-1 h-4 w-4 ${active ? "text-[#082446]" : "text-[#EA731A]"}`}
                                  aria-hidden="true"
                                />
                                <span className="text-sm">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Distribuição visual proporcional da rotina */}
                        <div className="mt-6 rounded-2xl bg-[#F7FAFD] p-5">
                          <div className="flex items-center justify-between text-sm font-bold text-[#082446]">
                            <span>Distribuição sugerida para hoje</span>
                            <span className="moy-ge-heading text-[#B54F08]">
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
                          <ul className="mt-4 space-y-2">
                            {dailyPlan.map((act, idx) => (
                              <li
                                key={act.subjectName}
                                data-moy-sf-routine-item={idx}
                                data-activity-minutes={act.minutes}
                                className="flex items-center justify-between gap-3 text-sm"
                              >
                                <span className="font-bold text-[#082446]">
                                  {act.subjectName}
                                  <span className="ml-2 font-normal text-[#4A607A]">
                                    — {act.activityType}
                                  </span>
                                </span>
                                <span className="moy-ge-heading shrink-0 rounded-full bg-white px-3 py-0.5 text-xs font-extrabold text-[#082446]">
                                  {act.minutes} min
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* MOMENTO 05 — PLANO DIÁRIO */}
                    {activeStep === 4 && (
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="moy-ge-heading text-2xl font-extrabold text-[#082446]">
                              Seu plano pronto para hoje
                            </h3>
                            <p className="olivio-no-justify mt-1 text-base text-[#344C66]">
                              Ordem recomendada de estudo para {selectedRole.title}.
                            </p>
                          </div>
                          <span
                            data-plan-total-minutes={selectedDuration}
                            className="moy-ge-heading inline-flex items-center gap-1.5 rounded-full bg-[#082446] px-4 py-1.5 text-xs font-extrabold text-white"
                          >
                            <CalendarDays className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
                            <span>{selectedDuration} min</span>
                          </span>
                        </div>

                        <ol className="mt-5 space-y-3">
                          {dailyPlan.map((act, idx) => (
                            <li
                              key={act.subjectName}
                              data-moy-sf-plan-item={idx}
                              data-activity-minutes={act.minutes}
                              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F7FAFD] px-5 py-4"
                            >
                              <div className="flex min-w-0 items-center gap-3.5">
                                <span className="moy-ge-heading inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-[#082446] shadow-sm">
                                  0{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <h4 className="moy-ge-heading text-base font-extrabold text-[#082446]">
                                    {act.subjectName}
                                  </h4>
                                  <p className="olivio-no-justify text-sm text-[#4A607A]">
                                    {act.activityType}
                                  </p>
                                </div>
                              </div>
                              <span className="moy-ge-heading shrink-0 rounded-full bg-[#FFF3E8] px-3.5 py-1 text-sm font-extrabold text-[#B54F08]">
                                {act.minutes} min
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* MOMENTO 06 — EVOLUÇÃO (NOMES REAIS + ANÉIS GRANDES 104PX + SEM ALEGAÇÃO ENGANOSA) */}
                    {activeStep === 5 && (
                      <div>
                        <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF3E8] px-3.5 py-1 text-xs font-extrabold text-[#B54F08]">
                          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Acompanhamento ilustrativo</span>
                        </div>
                        <h3 className="moy-ge-heading mt-3 text-2xl font-extrabold text-[#082446]">
                          Veja como você poderá acompanhar sua evolução.
                        </h3>
                        <p className="olivio-no-justify mt-1.5 text-base text-[#344C66]">
                          À medida que você conclui suas sessões em {selectedRole.title}, a
                          MOY mostra onde avançou e quais assuntos merecem reforço.
                        </p>

                        <div
                          data-moy-ge-evolution-grid="true"
                          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3"
                        >
                          {selectedRole.subjects.slice(0, 3).map((subj, idx) => {
                            const pct = EVOLUTION_ILLUSTRATIVE_PCTS[idx] ?? 50;
                            const prio = EVOLUTION_PRIORITY_LABELS[idx] ?? "Em acompanhamento";
                            return (
                              <div
                                key={subj.name}
                                data-moy-ge-evolution-item={idx}
                                className="flex flex-col items-center rounded-2xl bg-[#F7FAFD] px-4 py-5 text-center"
                              >
                                <div className="relative flex items-center justify-center">
                                  <MoyProgressRing
                                    progress={pct}
                                    label={`Exemplo ilustrativo de avanço em ${subj.name}`}
                                    delayMs={idx * 180}
                                    trigger={true}
                                    reducedMotion={reducedMotion}
                                    size={104}
                                  />
                                  <span
                                    aria-hidden="true"
                                    className="moy-ge-heading pointer-events-none absolute text-xl font-extrabold text-[#082446]"
                                  >
                                    {pct}%
                                  </span>
                                </div>
                                <h4 className="moy-ge-heading mt-3.5 text-center text-base font-extrabold text-[#082446]">
                                  {subj.name}
                                </h4>
                                <span className="mt-1 text-center text-xs font-semibold text-[#516780]">
                                  {prio}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* =============================================================
                  CONTROLES INTEGRADOS NA BASE DA SUPERFÍCIE PRINCIPAL
                 ============================================================= */}
              <div data-moy-ge-controls="true" className="moy-ge-stage-footer">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {GUIDED_STEPS.map((st) => (
                    <span
                      key={st.num}
                      className={`h-2 rounded-full transition-all ${
                        st.index === activeStep
                          ? "w-7 bg-[#EA731A]"
                          : st.index < activeStep
                            ? "w-2 bg-[#082446]"
                            : "w-2 bg-[#CBD9E8]"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-moy-sf-prev="true"
                    disabled={activeStep === 0}
                    onClick={() => {
                      setIsPlaying(false);
                      goToStep(Math.max(0, activeStep - 1));
                    }}
                    className="moy-ge-heading inline-flex min-h-[42px] cursor-pointer items-center gap-1 rounded-full border border-[#082446]/15 bg-white px-3.5 text-sm font-bold text-[#082446] hover:bg-[#EDF3F9] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Anterior</span>
                  </button>

                  {completed || activeStep >= 5 ? (
                    <button
                      type="button"
                      data-moy-sf-restart="true"
                      onClick={handleRestart}
                      className="moy-ge-btn-dark moy-ge-heading inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border-0 bg-[#082446] px-5 text-sm font-bold text-white hover:bg-[#0F3460]"
                    >
                      <RotateCcw className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                      <span>Recomeçar jornada</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-moy-sf-toggle-play="true"
                      onClick={handleTogglePlay}
                      className="moy-ge-btn-dark moy-ge-heading inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border-0 bg-[#082446] px-5 text-sm font-bold text-white hover:bg-[#0F3460]"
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
                  )}

                  <button
                    type="button"
                    data-moy-sf-next="true"
                    disabled={activeStep === 5}
                    onClick={() => {
                      setIsPlaying(false);
                      goToStep(Math.min(5, activeStep + 1));
                    }}
                    className="moy-ge-heading inline-flex min-h-[42px] cursor-pointer items-center gap-1 rounded-full border border-[#082446]/15 bg-white px-3.5 text-sm font-bold text-[#082446] hover:bg-[#EDF3F9] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span>Próxima</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {!completed && activeStep < 5 && (
                    <button
                      type="button"
                      data-moy-sf-restart="true"
                      onClick={handleRestart}
                      aria-label="Recomeçar demonstração"
                      className="moy-ge-heading inline-flex min-h-[42px] cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2.5 text-sm font-bold text-[#4A607A] hover:text-[#082446]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Recomeçar</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Acesso direto às 6 etapas no mobile (abaixo da demonstração e controles) */}
            <div
              data-moy-ge-mobile-steps="true"
              className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:hidden"
            >
              {GUIDED_STEPS.map((st) => {
                const isActive = st.index === activeStep;
                return (
                  <button
                    key={st.num}
                    type="button"
                    data-moy-ge-mobile-step={st.index}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => {
                      setIsPlaying(false);
                      goToStep(st.index);
                    }}
                    className={`moy-ge-heading flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      isActive
                        ? "border-[#082446] bg-[#082446] text-white"
                        : "border-[#D5E1EE] bg-white text-[#082446]"
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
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
        </div>
      </div>
    </section>
  );
}
