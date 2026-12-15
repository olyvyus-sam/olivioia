"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  FileSearch,
  FileText,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { MoyProgressRing } from "./moy-progress-ring";
import {
  buildRoutineDistribution,
  canUnlockPlanInDocumentaryDemo,
  DOCUMENTARY_COMPLEMENT_TYPES,
  formatMinutesHuman,
  getSmartFlowRole,
  isDocumentaryBlockingNavigation,
  SMART_FLOW_AUTO_ADVANCE_MS,
  SMART_FLOW_DURATIONS,
  SMART_FLOW_ROLES,
  SMART_FLOW_STEPS,
  sumActivityMinutes,
  type DocumentaryScenarioState,
  type SmartFlowDurationMinutes,
  type SmartFlowRoleId,
} from "./smart-flow-data";
import "./moy-smart-flow.css";

export interface MoySmartFlowSectionProps {
  /** Identificador de âncora da segunda seção (padrão: "como-funciona") */
  id?: string;
  /** Intervalo de avanço automático em ms (padrão centralizado: SMART_FLOW_AUTO_ADVANCE_MS = 4500 ms) */
  autoAdvanceMs?: number;
}

export function MoySmartFlowSection({
  id = "como-funciona",
  autoAdvanceMs = SMART_FLOW_AUTO_ADVANCE_MS,
}: MoySmartFlowSectionProps) {
  const [activeStep, setActiveStep] = useState<number>(0);
  const [selectedRoleId, setSelectedRoleId] = useState<SmartFlowRoleId>("analista-adm");
  const [selectedDuration, setSelectedDuration] = useState<SmartFlowDurationMinutes>(60);
  const [expandedSubjectId, setExpandedSubjectId] = useState<string>("adm-portugues");
  const [evidenceSubjectId, setEvidenceSubjectId] = useState<string | null>(null);

  // Cenário documental alternativo (5 estados, contextual à Etapa 03 — não é 7ª etapa)
  const [docOpen, setDocOpen] = useState<boolean>(false);
  const [docState, setDocState] = useState<DocumentaryScenarioState>("complement_needed");
  const [docCoherentConfirmed, setDocCoherentConfirmed] = useState<boolean>(false);
  const [docGuidanceVisible, setDocGuidanceVisible] = useState<boolean>(false);
  const [docLockNotice, setDocLockNotice] = useState<string | null>(null);
  const [returnedFromDocNotice, setReturnedFromDocNotice] = useState<boolean>(false);

  // Controle de reprodução e visibilidade
  const [inView, setInView] = useState<boolean>(false);
  const [tabVisible, setTabVisible] = useState<boolean>(true);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>("");

  const sectionRef = useRef<HTMLElement>(null);
  const docTriggerRef = useRef<HTMLButtonElement>(null);

  const currentRole = getSmartFlowRole(selectedRoleId);
  const currentStep = SMART_FLOW_STEPS[activeStep] ?? SMART_FLOW_STEPS[0];
  const activities = buildRoutineDistribution(selectedRoleId, selectedDuration);
  const totalDistributedMinutes = sumActivityMinutes(activities);
  const docPlanUnlocked = canUnlockPlanInDocumentaryDemo(docState, docCoherentConfirmed);
  const docNavBlocked = isDocumentaryBlockingNavigation(docOpen, docState, docCoherentConfirmed);

  // Respeito dinâmico a prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setPaused(true);
    };
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // Pausa quando a aba vai para segundo plano
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => setTabVisible(document.visibilityState === "visible");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // IntersectionObserver: só avança automaticamente quando a seção está significativamente visível
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.2));
      },
      { threshold: [0, 0.2, 0.4] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const isPlaying =
    inView && tabVisible && !paused && !reducedMotion && !docOpen && !completed;

  // Avanço automático controlado (SMART_FLOW_AUTO_ADVANCE_MS = 4500 ms), sem loop ao final da Etapa 06
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(() => {
      setActiveStep((prev) => {
        if (prev >= SMART_FLOW_STEPS.length - 1) {
          setCompleted(true);
          setPaused(true);
          return prev;
        }
        const next = prev + 1;
        if (next === SMART_FLOW_STEPS.length - 1) {
          setCompleted(true);
          setPaused(true);
        }
        return next;
      });
    }, autoAdvanceMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeStep, autoAdvanceMs]);

  const notifyDocBlocked = useCallback(() => {
    const msg =
      'Este cenário documental ainda está pendente de conferência. O plano permanece bloqueado até confirmar o documento no exemplo ou escolher "Voltar ao exemplo principal".';
    setDocLockNotice(msg);
    setStatusAnnouncement(msg);
  }, []);

  const handleSelectStep = useCallback(
    (idx: number) => {
      if (docNavBlocked) {
        notifyDocBlocked();
        return;
      }
      setDocOpen(false);
      setDocLockNotice(null);
      setReturnedFromDocNotice(false);
      setActiveStep(idx);
      setPaused(true);
      setCompleted(idx === SMART_FLOW_STEPS.length - 1);
      setStatusAnnouncement(`Etapa ${idx + 1} de 6 selecionada: ${SMART_FLOW_STEPS[idx].title}.`);
    },
    [docNavBlocked, notifyDocBlocked]
  );

  const handlePrev = useCallback(() => {
    if (docNavBlocked) {
      notifyDocBlocked();
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    setReturnedFromDocNotice(false);
    setPaused(true);
    setCompleted(false);
    setActiveStep((prev) => {
      const next = Math.max(0, prev - 1);
      setStatusAnnouncement(`Etapa ${next + 1} de 6: ${SMART_FLOW_STEPS[next].title}.`);
      return next;
    });
  }, [docNavBlocked, notifyDocBlocked]);

  const handleNext = useCallback(() => {
    if (docNavBlocked) {
      notifyDocBlocked();
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    setReturnedFromDocNotice(false);
    setPaused(true);
    setActiveStep((prev) => {
      const next = Math.min(SMART_FLOW_STEPS.length - 1, prev + 1);
      if (next === SMART_FLOW_STEPS.length - 1) setCompleted(true);
      setStatusAnnouncement(`Etapa ${next + 1} de 6: ${SMART_FLOW_STEPS[next].title}.`);
      return next;
    });
  }, [docNavBlocked, notifyDocBlocked]);

  const handleTogglePlay = useCallback(() => {
    if (docNavBlocked) {
      notifyDocBlocked();
      return;
    }
    if (reducedMotion) {
      setStatusAnnouncement("A reprodução automática permanece pausada conforme sua preferência de movimento reduzido.");
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    setReturnedFromDocNotice(false);
    if (completed) {
      setActiveStep(0);
      setCompleted(false);
      setPaused(false);
      setStatusAnnouncement("Demonstração reiniciada a partir da etapa 1.");
      return;
    }
    setPaused((prev) => {
      const nextPaused = !prev;
      setStatusAnnouncement(nextPaused ? "Demonstração pausada." : "Demonstração retomada.");
      return nextPaused;
    });
  }, [completed, docNavBlocked, notifyDocBlocked, reducedMotion]);

  const handleRestart = useCallback(() => {
    if (docNavBlocked) {
      notifyDocBlocked();
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    setReturnedFromDocNotice(false);
    setActiveStep(0);
    setCompleted(false);
    setPaused(reducedMotion);
    setStatusAnnouncement("Demonstração reiniciada na etapa 1: Envie seu edital.");
  }, [docNavBlocked, notifyDocBlocked, reducedMotion]);

  const handleRoleChange = useCallback((roleId: SmartFlowRoleId) => {
    const role = getSmartFlowRole(roleId);
    setSelectedRoleId(roleId);
    // Isolamento estrito por cargo: limpa expansões e referências do cargo anterior
    setExpandedSubjectId(role.subjects[0]?.id ?? "");
    setEvidenceSubjectId(null);
    setPaused(true);
    setStatusAnnouncement(`Cargo selecionado no exemplo: ${role.title}. Disciplinas atualizadas.`);
  }, []);

  const handleDurationChange = useCallback((minutes: SmartFlowDurationMinutes) => {
    setSelectedDuration(minutes);
    setPaused(true);
    setStatusAnnouncement(
      `Disponibilidade ajustada para ${formatMinutesHuman(minutes)}. Distribuição atualizada.`
    );
  }, []);

  const openDocumentaryScenario = useCallback(() => {
    setPaused(true);
    setDocOpen(true);
    setDocState("complement_needed");
    setDocCoherentConfirmed(false);
    setDocGuidanceVisible(false);
    setDocLockNotice(null);
    setReturnedFromDocNotice(false);
    setStatusAnnouncement("Cenário documental alternativo aberto. O plano permanece bloqueado até conferência.");
  }, []);

  const closeDocumentaryScenario = useCallback(() => {
    setDocOpen(false);
    setDocLockNotice(null);
    setReturnedFromDocNotice(true);
    setStatusAnnouncement(
      "Você voltou ao exemplo principal com documentação completa."
    );
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        docTriggerRef.current?.focus();
      });
    }
  }, []);

  const autoplayStateLabel = reducedMotion
    ? "reduced-motion"
    : completed
      ? "completed"
      : isPlaying
        ? "playing"
        : "paused";

  const progressPct = Math.round(((activeStep + 1) / SMART_FLOW_STEPS.length) * 100);

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby="moy-smart-flow-h2"
      data-moy-smart-flow="true"
      data-active-step={activeStep}
      data-autoplay-state={autoplayStateLabel}
      data-auto-advance-ms={autoAdvanceMs}
      data-in-view={inView ? "true" : "false"}
      data-selected-role={selectedRoleId}
      data-selected-duration={selectedDuration}
      data-doc-scenario-open={docOpen ? "true" : "false"}
      data-doc-state={docOpen ? docState : "closed"}
      data-doc-plan-unlocked={docPlanUnlocked ? "true" : "false"}
      className="moy-sf-section border-t border-[#E4DEC9]"
    >
      {/* Curva editorial sutil de continuidade com a identidade Human Editorial */}
      <svg
        viewBox="0 0 1440 44"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none block h-8 w-full sm:h-11"
      >
        <path
          d="M 0 38 C 360 6, 980 4, 1440 30"
          fill="none"
          stroke="#EA731A"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
      </svg>

      <div className="mx-auto max-w-[1672px] px-4 pb-16 pt-6 sm:px-6 sm:pb-24 sm:pt-10 lg:px-[4.4%]">
        {/* Cabeçalho editorial da segunda seção */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.13em] text-[#A24605] sm:text-[13.5px]">
            <span
              className="inline-block h-[3px] w-8 rounded-full bg-[#EA731A]"
              aria-hidden="true"
            />
            <span>COMO FUNCIONA</span>
          </div>

          <h2
            id="moy-smart-flow-h2"
            className="moy-sf-h2 mt-4 font-extrabold text-[#082446] moy-font-display"
          >
            Do edital ao seu plano de estudos.
          </h2>

          <p className="moy-sf-lead mt-4 max-w-[54ch] text-[#1A3352]">
            A MOY organiza as informações do seu concurso e mostra, passo a passo, como começar sua
            preparação.
          </p>
        </div>

        {/* Região acessível discreta (anuncia apenas interações manuais) */}
        <div className="sr-only" role="status" aria-live="polite">
          {statusAnnouncement}
        </div>

        {/* Composição principal: Mobile dedicado (< 64em) e Assimétrico 41/59 (>= 64em) */}
        <div className="moy-sf-desktop-grid mt-10 sm:mt-12">
          {/* =================================================================
              NAVEGAÇÃO MOBILE DEDICADA (< 64em)
             ================================================================= */}
          <div className="moy-sf-mobile-nav" data-moy-sf-mobile-nav="true">
            <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.09em] text-[#A24605]">
              <span>
                Etapa {activeStep + 1} de {SMART_FLOW_STEPS.length}
              </span>
              <span className="text-[#2A3F59]">{currentStep.shortTitle}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3DDD0]">
              <div
                className="moy-sf-progress-fill h-full rounded-full bg-[#EA731A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div
              className="grid grid-cols-6 gap-1.5"
              role="tablist"
              aria-label="Etapas do Fluxo Inteligente MOY"
            >
              {SMART_FLOW_STEPS.map((step) => {
                const active = !docOpen && activeStep === step.index;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Etapa ${step.number}: ${step.title}`}
                    data-moy-sf-mobile-step={step.index}
                    onClick={() => handleSelectStep(step.index)}
                    className={`flex min-h-[44px] items-center justify-center rounded-xl border text-xs font-extrabold transition-colors ${
                      active
                        ? "border-[#082446] bg-[#082446] text-[#F4F1E8]"
                        : "border-[#D6CFC0] bg-[#FAF9F6] text-[#082446] hover:border-[#082446]"
                    }`}
                  >
                    {step.number}
                  </button>
                );
              })}
            </div>

            {!docOpen && (
              <div className="rounded-2xl border border-[#DFD9CA] bg-[#FAF9F6] px-4 py-3">
                <h3 className="text-base font-extrabold text-[#082446] moy-font-display">
                  {currentStep.number}. {currentStep.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#1A3352]">
                  {currentStep.description}
                </p>
              </div>
            )}
          </div>

          {/* =================================================================
              COLUNA ESQUERDA DESKTOP (~41%): NARRATIVA E TRAJETÓRIA EDITORIAL
             ================================================================= */}
          <div className="moy-sf-desktop-rail" data-moy-sf-rail="true">
            <div className="mb-4 flex items-center justify-between text-xs font-bold uppercase tracking-[0.1em] text-[#43556B]">
              <span>
                Etapa {activeStep + 1} de {SMART_FLOW_STEPS.length}
              </span>
              <span>{progressPct}% do percurso</span>
            </div>
            <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-[#E3DDD0]">
              <div
                className="moy-sf-progress-fill h-full rounded-full bg-[#EA731A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <ol className="relative space-y-2 border-l-2 border-[#DFD9CA] pl-5">
              {SMART_FLOW_STEPS.map((step) => {
                const isActive = !docOpen && activeStep === step.index;
                const isPast = !docOpen && step.index < activeStep;
                return (
                  <li key={step.id} className="relative">
                    {/* Marcador na espinha editorial */}
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 transition-colors ${
                        isActive
                          ? "border-[#EA731A] bg-[#EA731A]"
                          : isPast
                            ? "border-[#082446] bg-[#082446]"
                            : "border-[#C8C1B2] bg-[#F4F1E8]"
                      }`}
                    />
                    <button
                      type="button"
                      data-moy-sf-step={step.index}
                      aria-current={isActive ? "step" : undefined}
                      aria-expanded={isActive}
                      onClick={() => handleSelectStep(step.index)}
                      className={`w-full rounded-2xl border px-4 py-3.5 text-left transition-all ${
                        isActive
                          ? "border-[#082446]/20 bg-[#FAF9F6] shadow-sm"
                          : "border-transparent bg-transparent hover:bg-[#FAF9F6]/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                            isActive
                              ? "bg-[#EA731A] text-[#082446]"
                              : isPast
                                ? "bg-[#082446] text-[#F4F1E8]"
                                : "bg-[#E7E1D3] text-[#2A3F59]"
                          }`}
                        >
                          {step.number}
                        </span>
                        <span
                          className={`text-base font-extrabold moy-font-display ${
                            isActive ? "text-[#082446]" : "text-[#2A3F59]"
                          }`}
                        >
                          {step.title}
                        </span>
                      </div>

                      {isActive && (
                        <p className="mt-2.5 pl-10 text-[15px] leading-relaxed text-[#1A3352]">
                          {step.description}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Controles de reprodução acessíveis (>= 44x44px) */}
            <div
              data-moy-sf-controls="true"
              className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#DFD9CA] pt-5"
            >
              <button
                type="button"
                data-moy-sf-prev="true"
                onClick={handlePrev}
                disabled={!docOpen && activeStep === 0}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C8C1B2] bg-[#FAF9F6] px-3.5 text-sm font-semibold text-[#082446] transition-colors hover:border-[#082446] disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Anterior</span>
              </button>

              <button
                type="button"
                data-moy-sf-toggle-play="true"
                onClick={handleTogglePlay}
                aria-pressed={!isPlaying}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#082446] px-4 text-sm font-bold text-[#F4F1E8] transition-colors hover:bg-[#0F3566]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Continuar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-moy-sf-next="true"
                onClick={handleNext}
                disabled={!docOpen && activeStep === SMART_FLOW_STEPS.length - 1}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C8C1B2] bg-[#FAF9F6] px-3.5 text-sm font-semibold text-[#082446] transition-colors hover:border-[#082446] disabled:opacity-45"
              >
                <span>Próxima</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-moy-sf-restart="true"
                onClick={handleRestart}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#2A3F59] transition-colors hover:bg-[#082446]/6 hover:text-[#082446]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Recomeçar</span>
              </button>
            </div>
          </div>

          {/* =================================================================
              COLUNA DIREITA (~59%): PALCO INTERATIVO DA PLATAFORMA MOY
             ================================================================= */}
          <div className="min-w-0">
            <div
              data-moy-sf-stage="true"
              className="moy-sf-stage p-5 sm:p-7 lg:p-8"
            >
              {/* Cabeçalho contextual discreto do palco */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E2D6] pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFECE3] text-[#082446]">
                    {docOpen ? (
                      <FileSearch className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#A24605]">
                      {docOpen
                        ? "Confiabilidade documental"
                        : `Momento ${currentStep.number} · ${currentStep.title}`}
                    </p>
                    <p className="text-xs text-[#43556B]">
                      Veja um exemplo ilustrativo · {currentRole.title}
                    </p>
                  </div>
                </div>

                {docOpen && (
                  <button
                    type="button"
                    data-moy-sf-back-to-flow="true"
                    onClick={closeDocumentaryScenario}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C8C1B2] bg-[#F4F1E8] px-3.5 text-xs font-bold text-[#082446] hover:border-[#082446]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Voltar ao exemplo principal</span>
                  </button>
                )}
              </div>

              {docOpen && docLockNotice && (
                <div
                  data-moy-sf-doc-lock-notice="true"
                  role="alert"
                  className="mt-4 rounded-xl border border-[#E5B8A0] bg-[#FFF6F2] px-4 py-3 text-xs font-semibold leading-relaxed text-[#8F3B03]"
                >
                  {docLockNotice}
                </div>
              )}

              {!docOpen && returnedFromDocNotice && (
                <div
                  data-moy-sf-returned-main-notice="true"
                  className="mt-4 rounded-xl border border-[#B7DFC8] bg-[#F1FAF5] px-4 py-2.5 text-xs font-semibold text-[#115E38]"
                >
                  Você voltou ao exemplo principal, com documentação completa do concurso ilustrativo.
                </div>
              )}

              {/* ---------------------------------------------------------------
                  CENÁRIO DOCUMENTAL ALTERNATIVO (5 ESTADOS)
                 --------------------------------------------------------------- */}
              {docOpen ? (
                <div
                  key={docState}
                  data-moy-sf-doc-panel="true"
                  className="moy-sf-panel-enter mt-5 space-y-5"
                >
                  {/* Barra de estados do cenário documental */}
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-[#EFECE3] px-3 py-1 text-[#082446]">
                      Cargo escolhido: {currentRole.title}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 ${
                        docPlanUnlocked
                          ? "bg-[#E6F4EC] text-[#115E38]"
                          : "bg-[#FCECE0] text-[#8F3B03]"
                      }`}
                    >
                      {docPlanUnlocked
                        ? "Conteúdo conferido no exemplo"
                        : "Plano bloqueado até conferência"}
                    </span>
                  </div>

                  {/* ESTADO 1 — DOCUMENTO COMPLEMENTAR NECESSÁRIO */}
                  {docState === "complement_needed" && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#F0C8A8] bg-[#FFF8F2] p-5">
                        <div className="flex items-start gap-3">
                          <AlertCircle
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#A24605]"
                            aria-hidden="true"
                          />
                          <div>
                            <h3 className="text-lg font-extrabold text-[#082446] moy-font-display">
                              Encontramos seu cargo, mas o conteúdo da prova está em outro documento.
                            </h3>
                            <p className="mt-2 text-sm leading-relaxed text-[#1A3352]">
                              A MOY ajuda você a identificar o que está faltando antes de organizar
                              seus estudos.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E4DEC9] bg-[#F4F1E8]/70 p-4 text-sm text-[#1A3352]">
                        <p className="font-bold text-[#082446]">
                          Por que não montamos um plano genérico?
                        </p>
                        <p className="mt-1 leading-relaxed">
                          Em muitos concursos, o conteúdo programático de cada cargo aparece em
                          anexos, retificações ou documentos separados. Conferir antes evita estudar
                          assuntos errados.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          data-doc-action="go-locate"
                          onClick={() => setDocState("locate_document")}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#EA731A] px-5 text-sm font-extrabold text-[#082446] hover:brightness-105"
                        >
                          Ver próximo passo
                        </button>
                        <button
                          type="button"
                          onClick={closeDocumentaryScenario}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-[#C8C1B2] bg-[#FAF9F6] px-5 text-sm font-semibold text-[#082446] hover:border-[#082446]"
                        >
                          Voltar ao exemplo principal
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ESTADO 2 — LOCALIZAÇÃO DO DOCUMENTO */}
                  {docState === "locate_document" && (
                    <div className="space-y-4">
                      <h3 className="text-lg font-extrabold text-[#082446] moy-font-display">
                        Onde esse conteúdo costuma aparecer?
                      </h3>
                      <p className="text-sm leading-relaxed text-[#1A3352]">
                        Antes de gerar seu plano, a MOY orienta quais documentos complementares podem
                        trazer as disciplinas do cargo escolhido:
                      </p>

                      <ul className="grid gap-2.5 sm:grid-cols-2">
                        {DOCUMENTARY_COMPLEMENT_TYPES.map((item) => (
                          <li
                            key={item}
                            className="flex items-center gap-2.5 rounded-xl border border-[#E4DEC9] bg-[#F4F1E8]/70 px-3.5 py-2.5 text-sm font-semibold text-[#082446]"
                          >
                            <FileText className="h-4 w-4 shrink-0 text-[#A24605]" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>

                      {docGuidanceVisible && (
                        <div className="rounded-2xl border border-[#D8D1C2] bg-[#F4F1E8] p-4 text-sm leading-relaxed text-[#1A3352]">
                          <strong className="text-[#082446]">Como encontrar:</strong> consulte a
                          página oficial da banca do seu concurso e procure por{" "}
                          <em>Anexo de Conteúdo Programático</em> ou <em>Retificações</em> publicadas
                          após a abertura do edital.
                        </div>
                      )}

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          data-doc-action="how-to-find"
                          onClick={() => setDocGuidanceVisible((v) => !v)}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-[#082446] bg-[#FAF9F6] px-5 text-sm font-bold text-[#082446] hover:bg-[#082446]/6"
                        >
                          Ver como encontrar o documento
                        </button>
                        <button
                          type="button"
                          data-doc-action="already-have"
                          onClick={() => {
                            setDocCoherentConfirmed(false);
                            setDocState("pending_conference");
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#EA731A] px-5 text-sm font-extrabold text-[#082446] hover:brightness-105"
                        >
                          Já tenho o documento
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ESTADO 3 — DOCUMENTO DISPONÍVEL PARA CONFERÊNCIA (NUNCA AUTO-VÁLIDO) */}
                  {docState === "pending_conference" && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#DFD9CA] bg-[#F4F1E8]/80 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <FileText className="h-5 w-5 shrink-0 text-[#082446]" aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="break-all text-sm font-bold text-[#082446]">
                                Anexo_Conteudo_Exemplo.pdf
                              </p>
                              <p className="text-xs text-[#43556B]">
                                Documento de exemplo selecionado · Aguardando conferência
                              </p>
                            </div>
                          </div>
                          <span className="rounded-full bg-[#FCECE0] px-3 py-1 text-xs font-bold text-[#8F3B03]">
                            Não confirmado automaticamente
                          </span>
                        </div>
                      </div>

                      <h3 className="text-lg font-extrabold text-[#082446] moy-font-display">
                        Agora precisamos conferir se este documento corresponde ao concurso e ao
                        cargo escolhido.
                      </h3>
                      <p className="text-sm leading-relaxed text-[#1A3352]">
                        Selecionar um arquivo não libera automaticamente o plano de estudos. Veja o
                        que acontece nos dois resultados possíveis de conferência neste exemplo:
                      </p>

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          data-doc-action="confirm-coherent"
                          onClick={() => {
                            setDocCoherentConfirmed(true);
                            setDocState("confirmed_example");
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#082446] px-5 text-sm font-bold text-[#F4F1E8] hover:bg-[#0F3566]"
                        >
                          Ver exemplo com documento conferido
                        </button>
                        <button
                          type="button"
                          data-doc-action="simulate-unconfirmed"
                          onClick={() => {
                            setDocCoherentConfirmed(false);
                            setDocState("unconfirmed_blocked");
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-[#C8C1B2] bg-[#FAF9F6] px-5 text-sm font-semibold text-[#082446] hover:border-[#082446]"
                        >
                          Ver exemplo com pendência
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ESTADO 4 — EXEMPLO DE CONFERÊNCIA CONCLUÍDA */}
                  {docState === "confirmed_example" && docPlanUnlocked && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#B7DFC8] bg-[#F1FAF5] p-5">
                        <div className="flex items-start gap-3">
                          <CheckCircle2
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#115E38]"
                            aria-hidden="true"
                          />
                          <div>
                            <h3 className="text-lg font-extrabold text-[#082446] moy-font-display">
                              Conteúdo do cargo conferido no exemplo.
                            </h3>
                            <p className="mt-1.5 text-sm leading-relaxed text-[#1A3352]">
                              Como o anexo de exemplo corresponde ao concurso e ao cargo{" "}
                              <strong>{currentRole.title}</strong>, a MOY já pode liberar a
                              organização das disciplinas e do plano diário.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setDocOpen(false);
                            setActiveStep(4);
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#EA731A] px-5 text-sm font-extrabold text-[#082446] hover:brightness-105"
                        >
                          Ver plano do exemplo
                        </button>
                        <button
                          type="button"
                          onClick={closeDocumentaryScenario}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-[#C8C1B2] bg-[#FAF9F6] px-5 text-sm font-semibold text-[#082446] hover:border-[#082446]"
                        >
                          Voltar ao exemplo principal
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ESTADO 5 — DOCUMENTO NÃO CONFIRMADO */}
                  {docState === "unconfirmed_blocked" && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#E5B8A0] bg-[#FFF6F2] p-5">
                        <div className="flex items-start gap-3">
                          <ShieldCheck
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#9A3412]"
                            aria-hidden="true"
                          />
                          <div>
                            <h3 className="text-lg font-extrabold text-[#082446] moy-font-display">
                              Ainda precisamos confirmar algumas informações antes de preparar seus
                              estudos.
                            </h3>
                            <p className="mt-2 text-sm leading-relaxed text-[#1A3352]">
                              No exemplo apresentado, o arquivo não trouxe o quadro completo de
                              disciplinas do cargo <strong>{currentRole.title}</strong>. Por
                              segurança, o plano permanece pausado até a confirmação do anexo certo.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setDocCoherentConfirmed(false);
                            setDocState("locate_document");
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#082446] px-5 text-sm font-bold text-[#F4F1E8] hover:bg-[#0F3566]"
                        >
                          Ver como encontrar o anexo correto
                        </button>
                        <button
                          type="button"
                          data-doc-action="return-main"
                          onClick={closeDocumentaryScenario}
                          className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-[#C8C1B2] bg-[#FAF9F6] px-5 text-sm font-semibold text-[#082446] hover:border-[#082446]"
                        >
                          Voltar ao exemplo principal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* -------------------------------------------------------------
                    OS SEIS MOMENTOS PRINCIPAIS DO FLUXO INTELIGENTE MOY
                   ------------------------------------------------------------- */
                <div
                  key={currentStep.id}
                  data-moy-sf-active-panel={currentStep.id}
                  className="moy-sf-panel-enter mt-5"
                >
                  {/* ETAPA 01 — ENVIE SEU EDITAL */}
                  {activeStep === 0 && (
                    <div className="space-y-5">
                      <div className="rounded-2xl border-2 border-dashed border-[#D3CBB9] bg-[#F4F1E8]/70 p-6 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#082446] text-[#F4F1E8]">
                          <FileText className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <p className="mt-3 text-base font-extrabold text-[#082446] moy-font-display">
                          {currentRole.exampleNotice}
                        </p>
                        <p className="mt-1 text-sm text-[#2A3F59]">
                          Arquivo ilustrativo pronto para você entender como a MOY lê o seu concurso.
                        </p>
                        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#FAF9F6] px-4 py-1.5 text-xs font-bold text-[#082446] shadow-sm">
                          <FileCheck2 className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                          <span>Cargos e disciplinas identificados no exemplo</span>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-[#E7E2D6] bg-[#F4F1E8]/55 p-3.5">
                          <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#A24605]">
                            Documento
                          </p>
                          <p className="mt-1 text-sm font-bold text-[#082446]">Edital de abertura</p>
                        </div>
                        <div className="rounded-xl border border-[#E7E2D6] bg-[#F4F1E8]/55 p-3.5">
                          <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#A24605]">
                            Cargos no exemplo
                          </p>
                          <p className="mt-1 text-sm font-bold text-[#082446]">
                            {SMART_FLOW_ROLES.length} opções disponíveis
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#E7E2D6] bg-[#F4F1E8]/55 p-3.5">
                          <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#A24605]">
                            Próximo passo
                          </p>
                          <p className="mt-1 text-sm font-bold text-[#082446]">
                            Escolher seu cargo
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ETAPA 02 — ESCOLHA SEU CARGO */}
                  {activeStep === 1 && (
                    <div className="space-y-4">
                      <p className="text-sm leading-relaxed text-[#1A3352]">
                        Selecione um cargo no exemplo abaixo. Cada cargo possui disciplinas e
                        assuntos próprios:
                      </p>
                      <div className="space-y-2.5" role="group" aria-label="Escolha seu cargo no exemplo">
                        {SMART_FLOW_ROLES.map((role) => {
                          const selected = role.id === selectedRoleId;
                          return (
                            <button
                              key={role.id}
                              type="button"
                              data-moy-sf-role={role.id}
                              aria-pressed={selected}
                              onClick={() => handleRoleChange(role.id)}
                              className={`flex min-h-[56px] w-full flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-left transition-all ${
                                selected
                                  ? "border-[#082446] bg-[#082446] text-[#F4F1E8] shadow-sm"
                                  : "border-[#DFD9CA] bg-[#F4F1E8]/60 text-[#082446] hover:border-[#082446]"
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-base font-extrabold moy-font-display">
                                  {role.title}
                                </p>
                                <p
                                  className={`text-xs ${
                                    selected ? "text-[#E6E0D3]" : "text-[#43556B]"
                                  }`}
                                >
                                  {role.area} · {role.level} · Exemplo ilustrativo
                                </p>
                              </div>
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                  selected
                                    ? "bg-[#EA731A] text-[#082446]"
                                    : "bg-[#EFECE3] text-[#2A3F59]"
                                }`}
                              >
                                {selected ? "Selecionado" : "Escolher"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* ETAPA 03 — DESCUBRA O QUE ESTUDAR */}
                  {activeStep === 2 && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#1A3352]">
                          Disciplinas previstas para{" "}
                          <strong className="text-[#082446]">{currentRole.title}</strong>:
                        </p>
                        <span className="rounded-full bg-[#EFECE3] px-3 py-1 text-xs font-semibold text-[#2A3F59]">
                          Conteúdo exclusivo deste cargo
                        </span>
                      </div>

                      <div className="space-y-2.5" data-moy-sf-subjects-list="true">
                        {currentRole.subjects.map((subj) => {
                          const isExpanded = expandedSubjectId === subj.id;
                          const isEvidenceOpen = evidenceSubjectId === subj.id;
                          return (
                            <div
                              key={subj.id}
                              data-moy-sf-subject={subj.id}
                              className="rounded-2xl border border-[#DFD9CA] bg-[#F4F1E8]/55 p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() => {
                                    setPaused(true);
                                    setExpandedSubjectId(isExpanded ? "" : subj.id);
                                  }}
                                  className="inline-flex min-h-[44px] items-center gap-2 text-left text-base font-extrabold text-[#082446] moy-font-display"
                                >
                                  <ChevronDown
                                    className={`h-4 w-4 transition-transform ${
                                      isExpanded ? "rotate-180 text-[#EA731A]" : "text-[#43556B]"
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span>{subj.name}</span>
                                </button>

                                <button
                                  type="button"
                                  data-moy-sf-evidence-btn={subj.id}
                                  aria-expanded={isEvidenceOpen}
                                  onClick={() => {
                                    setPaused(true);
                                    setEvidenceSubjectId(isEvidenceOpen ? null : subj.id);
                                  }}
                                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C8C1B2] bg-[#FAF9F6] px-3 text-xs font-bold text-[#082446] hover:border-[#082446]"
                                >
                                  <FileSearch className="h-3.5 w-3.5 text-[#A24605]" aria-hidden="true" />
                                  <span>Ver no edital</span>
                                </button>
                              </div>

                              {isExpanded && (
                                <div className="mt-2.5 space-y-2 border-t border-[#E4DEC9] pt-2.5">
                                  <p className="text-xs font-semibold text-[#A24605]">
                                    Por que estudar isso?{" "}
                                    <span className="font-normal text-[#1A3352]">
                                      {subj.whyStudy}
                                    </span>
                                  </p>
                                  <ul className="space-y-1 text-sm text-[#1A3352]">
                                    {subj.topics.map((topic) => (
                                      <li key={topic} className="flex items-center gap-2">
                                        <span
                                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#EA731A]"
                                          aria-hidden="true"
                                        />
                                        <span>{topic}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {isEvidenceOpen && (
                                <div
                                  data-moy-sf-evidence-panel={subj.id}
                                  className="mt-3 rounded-xl border border-[#D8D1C2] bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-[#1A3352]"
                                >
                                  <p className="font-bold text-[#082446]">
                                    Meu edital em detalhes · {subj.evidence.documentName}
                                  </p>
                                  <p className="mt-1 text-[#43556B]">
                                    {subj.evidence.page} · {subj.evidence.section}
                                  </p>
                                  <p className="mt-1.5 italic text-[#082446]">
                                    &ldquo;{subj.evidence.excerpt}&rdquo;
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* ETAPA 04 — ORGANIZE SUA ROTINA */}
                  {activeStep === 3 && (
                    <div className="space-y-5">
                      <div>
                        <p className="text-sm font-semibold text-[#1A3352]">
                          Quanto tempo você tem disponível hoje?
                        </p>
                        <div
                          className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                          role="group"
                          aria-label="Escolha o tempo disponível para estudar"
                        >
                          {SMART_FLOW_DURATIONS.map((opt) => {
                            const selected = opt.minutes === selectedDuration;
                            return (
                              <button
                                key={opt.minutes}
                                type="button"
                                data-moy-sf-duration={opt.minutes}
                                aria-pressed={selected}
                                onClick={() => handleDurationChange(opt.minutes)}
                                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border px-3 text-sm font-extrabold transition-colors ${
                                  selected
                                    ? "border-[#082446] bg-[#082446] text-[#F4F1E8]"
                                    : "border-[#D6CFC0] bg-[#F4F1E8]/70 text-[#082446] hover:border-[#082446]"
                                }`}
                              >
                                <Clock className="h-4 w-4" aria-hidden="true" />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {selectedDuration === 30 && (
                        <div className="rounded-2xl border border-[#F0C8A8] bg-[#FFF8F2] px-4 py-3 text-sm text-[#1A3352]">
                          <strong className="text-[#A24605]">Hoje tenho menos tempo:</strong>{" "}
                          quando o seu dia está corrido, a MOY prioriza os assuntos mais importantes
                          de <strong>{currentRole.title}</strong> sem sobrecarregar sua rotina.
                        </div>
                      )}

                      <div
                        data-moy-sf-routine-summary="true"
                        data-total-minutes={totalDistributedMinutes}
                        className="space-y-2.5 rounded-2xl border border-[#DFD9CA] bg-[#F4F1E8]/60 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.07em] text-[#43556B]">
                          <span>Distribuição para {currentRole.title}</span>
                          <span className="text-[#082446]">
                            Total: {formatMinutesHuman(totalDistributedMinutes)} ({totalDistributedMinutes} min)
                          </span>
                        </div>
                        <ul className="divide-y divide-[#E4DEC9]">
                          {activities.map((act) => (
                            <li
                              key={act.id}
                              data-activity-minutes={act.minutes}
                              className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                            >
                              <div>
                                <p className="text-sm font-bold text-[#082446]">
                                  {act.subjectName}
                                </p>
                                <p className="text-xs text-[#43556B]">{act.activityType}</p>
                              </div>
                              <span className="rounded-full bg-[#FAF9F6] px-3 py-1 text-xs font-extrabold text-[#082446] shadow-sm">
                                {act.minutes} min
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* ETAPA 05 — RECEBA SEU PLANO (REUTILIZA MoyProgressRing) */}
                  {activeStep === 4 && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD9CA] bg-[#F4F1E8]/60 p-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EFECE3] text-[#082446]">
                            <Calendar className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div>
                            <h3 className="text-lg font-extrabold text-[#082446] moy-font-display">
                              Seu plano para hoje
                            </h3>
                            <p className="text-xs text-[#43556B]">
                              {formatMinutesHuman(totalDistributedMinutes)} · {currentRole.title} ·
                              Exemplo ilustrativo
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full bg-[#EA731A]/15 px-3 py-1 text-xs font-bold text-[#A24605]">
                          Próxima atividade pronta
                        </span>
                      </div>

                      <ul
                        data-moy-sf-plan-list="true"
                        data-plan-total-minutes={totalDistributedMinutes}
                        className="divide-y divide-[#E7E3DA] rounded-2xl border border-[#DFD9CA] bg-[#FAF9F6] px-4"
                      >
                        {activities.map((act, idx) => (
                          <li
                            key={act.id}
                            className="flex items-center justify-between gap-3 py-3.5"
                          >
                            <div className="flex items-center gap-3.5">
                              <MoyProgressRing
                                progress={act.illustrativeProgress}
                                label={act.subjectName}
                                delayMs={act.delayMs}
                                trigger={activeStep === 4}
                                reducedMotion={reducedMotion}
                              />
                              <div>
                                <p className="text-sm font-extrabold text-[#082446]">
                                  {act.subjectName}{" "}
                                  <span className="font-medium text-[#43556B]">
                                    · {act.minutes} min
                                  </span>
                                </p>
                                <p className="text-xs text-[#2A3F59]">{act.activityType}</p>
                              </div>
                            </div>
                            {idx === 0 && (
                              <span className="hidden rounded-full bg-[#082446] px-2.5 py-1 text-[11px] font-bold text-[#F4F1E8] sm:inline-block">
                                Começar aqui
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* ETAPA 06 — ACOMPANHE SUA EVOLUÇÃO (MIND OVER YESTERDAY) */}
                  {activeStep === 5 && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#DFD9CA] bg-[#F4F1E8]/65 p-5">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.09em] text-[#A24605]">
                          <TrendingUp className="h-4 w-4" aria-hidden="true" />
                          <span>Minha evolução · Você superando o seu ontem</span>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          <div className="rounded-xl bg-[#FAF9F6] p-3.5 shadow-sm">
                            <p className="text-xs text-[#43556B]">Semana anterior</p>
                            <p className="mt-1 text-lg font-extrabold text-[#2A3F59] moy-font-display">
                              {formatMinutesHuman(currentRole.evolutionSummary.previousWeekMinutes)}
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#EA731A]/40 bg-[#FAF9F6] p-3.5 shadow-sm">
                            <p className="text-xs font-semibold text-[#A24605]">Esta semana</p>
                            <p className="mt-1 text-lg font-extrabold text-[#082446] moy-font-display">
                              {formatMinutesHuman(currentRole.evolutionSummary.currentWeekMinutes)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#FAF9F6] p-3.5 shadow-sm">
                            <p className="text-xs text-[#43556B]">Atividades concluídas</p>
                            <p className="mt-1 text-lg font-extrabold text-[#082446] moy-font-display">
                              {currentRole.evolutionSummary.completedActivities} etapas
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-[#DFD9CA] bg-[#FAF9F6] p-4">
                          <p className="text-xs font-bold uppercase tracking-[0.07em] text-[#A24605]">
                            Minha próxima conquista
                          </p>
                          <p className="mt-1.5 text-sm font-bold text-[#082446]">
                            {currentRole.evolutionSummary.nextGoal}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-[#DFD9CA] bg-[#FAF9F6] p-4">
                          <p className="text-xs font-bold uppercase tracking-[0.07em] text-[#082446]">
                            O que merece mais atenção
                          </p>
                          <p className="mt-1.5 text-sm text-[#1A3352]">
                            {currentRole.evolutionSummary.focusRecommendation}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Pergunta contextual estratégica de confiabilidade documental */}
              {!docOpen && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E2D6] pt-4">
                  <button
                    ref={docTriggerRef}
                    type="button"
                    data-moy-sf-doc-trigger="true"
                    onClick={openDocumentaryScenario}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E5C9B0] bg-[#FFF8F2] px-4 py-2 text-left text-sm font-bold text-[#082446] transition-colors hover:border-[#EA731A]"
                  >
                    <FileSearch className="h-4 w-4 shrink-0 text-[#A24605]" aria-hidden="true" />
                    <span>E se o edital não trouxer tudo que preciso estudar?</span>
                  </button>
                </div>
              )}
            </div>

            {/* Controles móveis logo abaixo da demonstração (< 64em) */}
            <div className="moy-sf-mobile-nav mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={!docOpen && activeStep === 0}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-[#C8C1B2] bg-[#FAF9F6] px-3 text-sm font-semibold text-[#082446] disabled:opacity-45"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#082446] px-3 text-sm font-bold text-[#F4F1E8]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>Continuar</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={!docOpen && activeStep === SMART_FLOW_STEPS.length - 1}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-xl border border-[#C8C1B2] bg-[#FAF9F6] px-3 text-sm font-semibold text-[#082446] disabled:opacity-45"
                >
                  <span>Próxima</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
