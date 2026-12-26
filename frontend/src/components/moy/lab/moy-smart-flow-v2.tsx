"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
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

export interface MoySmartFlowV2Props {
  id?: string;
  autoAdvanceMs?: number;
}

const STEP_ICONS = [FileText, Briefcase, BookOpen, Clock, CalendarCheck2, TrendingUp] as const;

export function MoySmartFlowV2({
  id = "como-funciona",
  autoAdvanceMs = SMART_FLOW_AUTO_ADVANCE_MS,
}: MoySmartFlowV2Props) {
  const [activeStep, setActiveStep] = useState<number>(0);
  const [selectedRoleId, setSelectedRoleId] = useState<SmartFlowRoleId>("analista-adm");
  const [selectedDuration, setSelectedDuration] = useState<SmartFlowDurationMinutes>(60);
  const [evidenceSubjectId, setEvidenceSubjectId] = useState<string | null>(null);

  // Cenário documental alternativo (5 estados com bloqueio estrito)
  const [docOpen, setDocOpen] = useState<boolean>(false);
  const [docState, setDocState] = useState<DocumentaryScenarioState>("complement_needed");
  const [docCoherentConfirmed, setDocCoherentConfirmed] = useState<boolean>(false);
  const [docLockNotice, setDocLockNotice] = useState<string | null>(null);

  const [inView, setInView] = useState<boolean>(false);
  const [tabVisible, setTabVisible] = useState<boolean>(true);
  const [paused, setPaused] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [announcement, setAnnouncement] = useState<string>("");

  const sectionRef = useRef<HTMLElement>(null);
  const docTriggerRef = useRef<HTMLButtonElement>(null);

  const currentRole = getSmartFlowRole(selectedRoleId);
  const currentStep = SMART_FLOW_STEPS[activeStep] ?? SMART_FLOW_STEPS[0];
  const activities = buildRoutineDistribution(selectedRoleId, selectedDuration);
  const totalDistributedMinutes = sumActivityMinutes(activities);
  const docPlanUnlocked = canUnlockPlanInDocumentaryDemo(docState, docCoherentConfirmed);
  const docNavBlocked = isDocumentaryBlockingNavigation(docOpen, docState, docCoherentConfirmed);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.16 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const isPlaying = inView && tabVisible && !paused && !reducedMotion && !docOpen && !completed;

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

  const notifyBlocked = useCallback(() => {
    const msg =
      'Este cenário documental ainda está pendente de conferência. O plano permanece bloqueado até confirmar o documento no exemplo ou escolher "Voltar ao exemplo principal".';
    setDocLockNotice(msg);
    setAnnouncement(msg);
  }, []);

  const handleSelectStep = useCallback(
    (idx: number) => {
      if (docNavBlocked) {
        notifyBlocked();
        return;
      }
      setDocOpen(false);
      setDocLockNotice(null);
      setActiveStep(idx);
      setPaused(true);
      setCompleted(idx === SMART_FLOW_STEPS.length - 1);
      setAnnouncement(`Etapa ${idx + 1} de 6 selecionada: ${SMART_FLOW_STEPS[idx].title}.`);
    },
    [docNavBlocked, notifyBlocked]
  );

  const handlePrev = useCallback(() => {
    if (docNavBlocked) {
      notifyBlocked();
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    setPaused(true);
    setCompleted(false);
    setActiveStep((prev) => Math.max(0, prev - 1));
  }, [docNavBlocked, notifyBlocked]);

  const handleNext = useCallback(() => {
    if (docNavBlocked) {
      notifyBlocked();
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    setPaused(true);
    setActiveStep((prev) => {
      const next = Math.min(SMART_FLOW_STEPS.length - 1, prev + 1);
      setCompleted(next === SMART_FLOW_STEPS.length - 1);
      return next;
    });
  }, [docNavBlocked, notifyBlocked]);

  const handleTogglePlay = useCallback(() => {
    if (docNavBlocked) {
      notifyBlocked();
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    if (completed) {
      setActiveStep(0);
      setCompleted(false);
      setPaused(false);
      return;
    }
    setPaused((prev) => !prev);
  }, [completed, docNavBlocked, notifyBlocked]);

  const handleRestart = useCallback(() => {
    if (docNavBlocked) {
      notifyBlocked();
      return;
    }
    setDocOpen(false);
    setDocLockNotice(null);
    setActiveStep(0);
    setCompleted(false);
    setPaused(false);
    setAnnouncement("Demonstração reiniciada na Etapa 1.");
  }, [docNavBlocked, notifyBlocked]);

  const handleRoleChange = useCallback((roleId: SmartFlowRoleId) => {
    const role = getSmartFlowRole(roleId);
    setSelectedRoleId(roleId);
    setEvidenceSubjectId(null);
    setPaused(true);
    setAnnouncement(`Cargo selecionado no exemplo: ${role.title}.`);
  }, []);

  const handleDurationChange = useCallback((mins: SmartFlowDurationMinutes) => {
    setSelectedDuration(mins);
    setPaused(true);
    setAnnouncement(`Disponibilidade ajustada para ${formatMinutesHuman(mins)}.`);
  }, []);

  const openDocumentary = useCallback(() => {
    setDocOpen(true);
    setDocState("complement_needed");
    setDocCoherentConfirmed(false);
    setDocLockNotice(null);
    setPaused(true);
    setAnnouncement("Exemplo de documento complementar aberto.");
  }, []);

  const closeDocumentary = useCallback((returnFocus: boolean) => {
    setDocOpen(false);
    setDocState("complement_needed");
    setDocCoherentConfirmed(false);
    setDocLockNotice(null);
    if (returnFocus) {
      requestAnimationFrame(() => docTriggerRef.current?.focus());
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
  const ActiveIcon = STEP_ICONS[activeStep] ?? FileText;

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby="moy-smart-flow-h2"
      data-moy-smart-flow="true"
      data-moy-smart-flow-version="experience-v2"
      data-active-step={activeStep}
      data-autoplay-state={autoplayStateLabel}
      data-auto-advance-ms={autoAdvanceMs}
      data-in-view={inView ? "true" : "false"}
      data-selected-role={selectedRoleId}
      data-selected-duration={selectedDuration}
      data-doc-scenario-open={docOpen ? "true" : "false"}
      data-doc-state={docOpen ? docState : "closed"}
      data-doc-plan-unlocked={docPlanUnlocked ? "true" : "false"}
      className="border-t border-[#E4DEC9] bg-white py-14 sm:py-20 lg:py-24"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="moy-exp2-container">
        {/* CABEÇALHO EDITORIAL + CONTROLES INLINE */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-block h-[2.5px] w-7 rounded-full bg-[#EA731A]"
              />
              <span className="moy-exp2-heading text-xs font-extrabold uppercase tracking-[0.18em] text-[#9A4304]">
                COMO FUNCIONA
              </span>
            </div>

            <h2
              id="moy-smart-flow-h2"
              className="moy-exp2-heading moy-exp2-h2 mt-3 font-extrabold text-[#082446]"
            >
              Do edital ao seu{" "}
              <span className="italic text-[#B54F08]">plano de estudos.</span>
            </h2>

            <p className="moy-exp2-lead mt-3 max-w-[54ch] text-[#2A3F59]">
              Acompanhe em seis momentos como a MOY transforma os documentos do seu concurso
              em uma rotina organizada para o seu ritmo.
            </p>
          </div>

          {/* Barra de controle limpa e unificada */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-moy-sf-prev="true"
              onClick={handlePrev}
              disabled={activeStep === 0 && !docOpen}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#D9D2BE] bg-[#FAF8F2] px-4 text-xs font-bold text-[#082446] transition-colors hover:bg-[#F4F1E8] disabled:opacity-45"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Anterior</span>
            </button>

            <button
              type="button"
              data-moy-sf-toggle-play="true"
              onClick={handleTogglePlay}
              className="moy-exp2-btn-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#082446] px-5 text-xs font-bold text-white transition-colors hover:bg-[#0F3460]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
                  <span>Continuar</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-moy-sf-next="true"
              onClick={handleNext}
              disabled={activeStep === SMART_FLOW_STEPS.length - 1 && !docOpen}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#D9D2BE] bg-[#FAF8F2] px-4 text-xs font-bold text-[#082446] transition-colors hover:bg-[#F4F1E8] disabled:opacity-45"
            >
              <span>Próxima</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-moy-sf-restart="true"
              onClick={handleRestart}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-xs font-bold text-[#082446] underline decoration-[#EA731A] underline-offset-4 hover:bg-[#F4F1E8]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Recomeçar</span>
            </button>
          </div>
        </div>

        {/* BARRA DE PROGRESSO CONTÍNUA + TRAJETÓRIA HORIZONTAL DAS 6 ETAPAS */}
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#3B4F68]">
            <span>Etapa {activeStep + 1} de 6</span>
            <span>{progressPct}% do percurso</span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEAD9]">
            <div
              className="moy-sf-progress-fill h-full rounded-full bg-[#EA731A] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="moy-exp2-sf-track mt-4" role="tablist" aria-label="Etapas do Fluxo Inteligente MOY">
            {SMART_FLOW_STEPS.map((step, idx) => {
              const isActive = idx === activeStep && !docOpen;
              const isDone = idx < activeStep;
              const Icon = STEP_ICONS[idx] ?? FileText;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-moy-sf-step={idx}
                  onClick={() => handleSelectStep(idx)}
                  className={`flex min-h-[64px] flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-all ${
                    isActive
                      ? "border-[#082446] bg-[#082446] text-white shadow-md"
                      : isDone
                        ? "border-[#EA731A]/40 bg-[#FFF9F2] text-[#082446] hover:border-[#082446]"
                        : "border-[#E4DEC9] bg-[#FAF8F2] text-[#082446] hover:border-[#082446]/50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`moy-exp2-heading inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold ${
                        isActive
                          ? "bg-[#EA731A] text-[#082446]"
                          : isDone
                            ? "bg-[#082446] text-white"
                            : "bg-white text-[#082446]"
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step.number}
                    </span>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#EA731A]" : "text-[#3B4F68]"
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="mt-2 text-xs font-bold leading-snug sm:text-[13px]">
                    {step.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ALERTA DE BLOQUEIO DOCUMENTAL (quando aplicável) */}
        {docLockNotice && (
          <div
            role="alert"
            data-moy-sf-doc-lock-notice="true"
            className="mt-5 flex items-start gap-3 rounded-2xl border border-[#EA731A] bg-[#FFF5EB] p-4 text-sm font-semibold text-[#082446]"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9A4304]" aria-hidden="true" />
            <p>{docLockNotice}</p>
          </div>
        )}

        {/* PALCO AMPLO DE DEMONSTRAÇÃO DO PRODUTO (100% DA LARGURA DA GRADE EDITORIAL) */}
        <div
          key={docOpen ? `doc-${docState}` : `step-${activeStep}`}
          data-moy-sf-stage="true"
          className="moy-exp2-panel-enter mt-6 overflow-hidden rounded-3xl border border-[#E4DEC9] bg-[#FAF8F2]"
        >
          {/* Faixa superior contextual do palco */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DEC9] bg-[#082446] px-6 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EA731A] text-[#082446]">
                <ActiveIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#EA731A]">
                  {docOpen
                    ? "CENÁRIO DOCUMENTAL COMPLEMENTAR · EXEMPLO ILUSTRATIVO"
                    : `MOMENTO ${currentStep.number} · ${currentStep.title.toUpperCase()}`}
                </p>
                <p className="text-sm font-semibold text-[#F4F1E8]">
                  {docOpen
                    ? "Como a MOY protege seu plano quando falta o conteúdo detalhado no edital"
                    : `${currentStep.description} · ${currentRole.title}`}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-[#F4F1E8]">
              Exemplo ilustrativo
            </span>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            {/* CENÁRIO DOCUMENTAL ALTERNATIVO (5 ESTADOS + BLOQUEIO REAL) */}
            {docOpen ? (
              <div data-moy-sf-doc-panel="true" className="space-y-5">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-7">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#082446] px-3 py-1 text-xs font-bold text-white">
                      <FileSearch className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
                      <span>
                        {docState === "complement_needed" && "1. Documento complementar necessário"}
                        {docState === "locate_document" && "2. Como localizar o documento correto"}
                        {docState === "pending_conference" && "3. Arquivo enviado — aguardando conferência"}
                        {docState === "confirmed_example" && "4. Documento conferido no exemplo"}
                        {docState === "unconfirmed_blocked" && "5. Documento não confirmado — plano bloqueado"}
                      </span>
                    </span>

                    <h3 className="moy-exp2-heading text-xl font-extrabold text-[#082446]">
                      {docState === "complement_needed" &&
                        "O edital principal não trouxe o conteúdo detalhado das provas."}
                      {docState === "locate_document" &&
                        "Veja onde encontrar o anexo oficial do seu concurso."}
                      {docState === "pending_conference" &&
                        "Recebemos o arquivo de exemplo, mas ele ainda não foi conferido."}
                      {docState === "confirmed_example" &&
                        "Conferência concluída no exemplo ilustrativo."}
                      {docState === "unconfirmed_blocked" &&
                        "O arquivo enviado não corresponde ao cargo escolhido."}
                    </h3>

                    <p className="text-sm leading-relaxed text-[#2A3F59]">
                      {docState === "complement_needed" &&
                        "Em alguns concursos, o conteúdo programático vem em um anexo separado. A MOY não inventa matérias: ela avisa o que falta e mantém o plano protegido até a conferência."}
                      {docState === "locate_document" &&
                        "Procure na página oficial da banca por: " +
                          DOCUMENTARY_COMPLEMENT_TYPES.join(", ") +
                          "."}
                      {docState === "pending_conference" &&
                        "Selecionar ou enviar um arquivo não libera o plano automaticamente. É preciso confirmar que o documento realmente traz o conteúdo do seu cargo."}
                      {docState === "confirmed_example" &&
                        "Com o conteúdo conferido, a MOY já pode organizar as disciplinas e montar seu plano ilustrativo."}
                      {docState === "unconfirmed_blocked" &&
                        "Para proteger sua preparação, o plano continua bloqueado até que o documento correto seja conferido."}
                    </p>

                    <div className="flex flex-wrap gap-2.5 pt-1">
                      {docState === "complement_needed" && (
                        <button
                          type="button"
                          data-doc-action="go-locate"
                          onClick={() => setDocState("locate_document")}
                          className="moy-exp2-btn-dark inline-flex min-h-[44px] items-center rounded-full bg-[#082446] px-5 text-xs font-bold text-white"
                        >
                          Ver como localizar o anexo
                        </button>
                      )}
                      {docState === "locate_document" && (
                        <>
                          <button
                            type="button"
                            data-doc-action="how-to-find"
                            onClick={() => setDocState("locate_document")}
                            className="inline-flex min-h-[44px] items-center rounded-full border border-[#D9D2BE] bg-white px-4 text-xs font-bold text-[#082446]"
                          >
                            Ver documentos aceitos
                          </button>
                          <button
                            type="button"
                            data-doc-action="already-have"
                            onClick={() => {
                              setDocState("pending_conference");
                              setDocCoherentConfirmed(false);
                            }}
                            className="moy-exp2-btn-dark inline-flex min-h-[44px] items-center rounded-full bg-[#082446] px-5 text-xs font-bold text-white"
                          >
                            Simular envio do anexo
                          </button>
                        </>
                      )}
                      {docState === "pending_conference" && (
                        <>
                          <button
                            type="button"
                            data-doc-action="confirm-coherent"
                            onClick={() => {
                              setDocState("confirmed_example");
                              setDocCoherentConfirmed(true);
                              setDocLockNotice(null);
                            }}
                            className="moy-exp2-btn-dark inline-flex min-h-[44px] items-center rounded-full bg-[#082446] px-5 text-xs font-bold text-white"
                          >
                            Confirmar documento conferido
                          </button>
                          <button
                            type="button"
                            data-doc-action="simulate-unconfirmed"
                            onClick={() => {
                              setDocState("unconfirmed_blocked");
                              setDocCoherentConfirmed(false);
                            }}
                            className="inline-flex min-h-[44px] items-center rounded-full border border-[#EA731A] bg-white px-4 text-xs font-bold text-[#082446]"
                          >
                            Simular documento incompatível
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        data-moy-sf-back-to-flow="true"
                        onClick={() => closeDocumentary(true)}
                        className="inline-flex min-h-[44px] items-center rounded-full border border-[#082446]/25 bg-white px-5 text-xs font-bold text-[#082446] hover:bg-[#F4F1E8]"
                      >
                        Voltar ao exemplo principal
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E4DEC9] bg-white p-5 lg:col-span-5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#3B4F68]">
                      Situação do plano neste exemplo
                    </p>
                    <p className="moy-exp2-heading mt-2 text-lg font-extrabold text-[#082446]">
                      {docPlanUnlocked
                        ? "Plano ilustrativo liberado após conferência"
                        : "Plano protegido — aguardando conferência"}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#3B4F68]">
                      A MOY só libera o plano de estudos depois de confirmar que o documento
                      contém os conteúdos oficiais do cargo escolhido.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* ETAPA 01: ENVIE SEU EDITAL */}
                {activeStep === 0 && (
                  <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                    <div className="rounded-2xl border-2 border-dashed border-[#D3CBB4] bg-white p-6 text-center lg:col-span-7">
                      <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#082446] text-white">
                        <FileText className="h-6 w-6 text-[#EA731A]" aria-hidden="true" />
                      </span>
                      <h3 className="moy-exp2-heading mt-3 text-center text-lg font-extrabold text-[#082446]">
                        Edital de exemplo — Concurso Administrativo
                      </h3>
                      <p className="mt-1 text-center text-sm text-[#3B4F68]">
                        Arquivo ilustrativo pronto para mostrar como a MOY lê seu edital e identifica cargos e matérias.
                      </p>
                      <button
                        ref={docTriggerRef}
                        type="button"
                        data-moy-sf-doc-trigger="true"
                        onClick={openDocumentary}
                        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D9D2BE] bg-[#FAF8F2] px-4 text-xs font-bold text-[#082446] hover:border-[#082446]"
                      >
                        <FileSearch className="h-4 w-4 text-[#9A4304]" aria-hidden="true" />
                        <span>E se o edital não trouxer tudo que preciso estudar?</span>
                      </button>
                    </div>

                    <div className="space-y-3 lg:col-span-5">
                      <div className="rounded-2xl border border-[#E4DEC9] bg-white p-4">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A4304]">
                          Documento inicial
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#082446]">Edital de abertura oficial</p>
                      </div>
                      <div className="rounded-2xl border border-[#E4DEC9] bg-white p-4">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A4304]">
                          Cargos no exemplo
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#082446]">
                          3 opções disponíveis para explorar
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E4DEC9] bg-white p-4">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A4304]">
                          Próximo passo
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#082446]">
                          Escolher o cargo desejado
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* ETAPA 02: ESCOLHA SEU CARGO */}
                {activeStep === 1 && (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold text-[#2A3F59]">
                      Selecione um cargo de exemplo para ver as disciplinas exclusivas dele:
                    </p>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      {SMART_FLOW_ROLES.map((role) => {
                        const sel = role.id === selectedRoleId;
                        return (
                          <button
                            key={role.id}
                            type="button"
                            data-moy-sf-role={role.id}
                            aria-pressed={sel}
                            onClick={() => handleRoleChange(role.id)}
                            className={`flex min-h-[124px] flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                              sel
                                ? "border-[#082446] bg-[#082446] text-white shadow-md"
                                : "border-[#E4DEC9] bg-white text-[#082446] hover:border-[#082446]"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="moy-exp2-heading text-base font-extrabold">
                                {role.title}
                              </span>
                              {sel && <CheckCircle2 className="h-5 w-5 text-[#EA731A]" aria-hidden="true" />}
                            </div>
                            <p className={`mt-2 text-xs leading-relaxed ${sel ? "text-[#F4F1E8]" : "text-[#3B4F68]"}`}>
                              {role.area} · {role.level} — {role.exampleNotice}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ETAPA 03: DESCUBRA O QUE ESTUDAR */}
                {activeStep === 2 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-bold text-[#082446]">
                        Disciplinas identificadas no exemplo para{" "}
                        <span className="text-[#9A4304]">{currentRole.title}</span>:
                      </p>
                      <button
                        ref={docTriggerRef}
                        type="button"
                        data-moy-sf-doc-trigger="true"
                        onClick={openDocumentary}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D9D2BE] bg-white px-4 text-xs font-bold text-[#082446] hover:border-[#082446]"
                      >
                        <FileSearch className="h-3.5 w-3.5 text-[#9A4304]" aria-hidden="true" />
                        <span>E se faltar um anexo?</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      {currentRole.subjects.map((subj) => {
                        const openEv = evidenceSubjectId === subj.id;
                        return (
                          <div
                            key={subj.id}
                            data-moy-sf-subject={subj.id}
                            className="flex flex-col justify-between rounded-2xl border border-[#E4DEC9] bg-white p-5"
                          >
                            <div>
                              <h3 className="moy-exp2-heading text-base font-extrabold text-[#082446]">
                                {subj.name}
                              </h3>
                              <ul className="mt-2.5 space-y-1 text-xs text-[#2A3F59]">
                                {subj.topics.map((tp) => (
                                  <li key={tp}>• {tp}</li>
                                ))}
                              </ul>
                            </div>

                            <div className="mt-4 border-t border-[#EFEAD9] pt-3">
                              <button
                                type="button"
                                data-moy-sf-evidence-btn={subj.id}
                                aria-expanded={openEv}
                                onClick={() => setEvidenceSubjectId(openEv ? null : subj.id)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[#082446] underline decoration-[#EA731A] underline-offset-4"
                              >
                                <BookOpen className="h-3.5 w-3.5 text-[#9A4304]" aria-hidden="true" />
                                <span>{openEv ? "Ocultar trecho do edital" : "Ver no edital"}</span>
                              </button>
                              {openEv && (
                                <p
                                  data-moy-sf-evidence-panel={subj.id}
                                  className="mt-2 rounded-xl bg-[#FAF8F2] p-3 text-xs leading-relaxed text-[#2A3F59]"
                                >
                                  <strong>{subj.evidence.documentName}</strong> ({subj.evidence.section}, {subj.evidence.page}): {subj.evidence.excerpt}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ETAPA 04: ORGANIZE SUA ROTINA */}
                {activeStep === 3 && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-bold text-[#082446]">
                        Quanto tempo você tem por dia? ({currentRole.title})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {SMART_FLOW_DURATIONS.map((opt) => {
                          const active = opt.minutes === selectedDuration;
                          return (
                            <button
                              key={opt.minutes}
                              type="button"
                              data-moy-sf-duration={opt.minutes}
                              aria-pressed={active}
                              onClick={() => handleDurationChange(opt.minutes)}
                              className={`min-h-[44px] rounded-full border px-4 text-xs font-bold transition-colors ${
                                active
                                  ? "border-[#082446] bg-[#082446] text-white"
                                  : "border-[#D9D2BE] bg-white text-[#082446] hover:border-[#082446]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      data-moy-sf-routine-list="true"
                      className="grid grid-cols-1 gap-3.5 md:grid-cols-3"
                    >
                      {activities.map((act) => (
                        <div
                          key={act.subjectId}
                          data-moy-sf-routine-item={act.subjectId}
                          data-activity-minutes={act.minutes}
                          className="rounded-2xl border border-[#E4DEC9] bg-white p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="moy-exp2-heading text-sm font-extrabold text-[#082446]">
                              {act.subjectName}
                            </span>
                            <span className="rounded-full bg-[#F4F1E8] px-2.5 py-0.5 text-xs font-bold text-[#082446]">
                              {act.minutes} min
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-[#3B4F68]">{act.activityType}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ETAPA 05: RECEBA SEU PLANO */}
                {activeStep === 4 && (
                  <div
                    data-moy-sf-plan-list="true"
                    data-plan-total-minutes={totalDistributedMinutes}
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="moy-exp2-heading text-lg font-extrabold text-[#082446]">
                        Plano ilustrativo pronto — {currentRole.title}
                      </h3>
                      <span className="rounded-full bg-[#082446] px-4 py-1 text-xs font-bold text-white">
                        {formatMinutesHuman(totalDistributedMinutes)} no total
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      {activities.map((act, idx) => (
                        <div
                          key={act.subjectId}
                          data-moy-sf-plan-item={act.subjectId}
                          data-activity-minutes={act.minutes}
                          className="rounded-2xl border border-[#E4DEC9] bg-white p-5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#9A4304]">
                              ATIVIDADE 0{idx + 1}
                            </span>
                            <span className="rounded-full bg-[#FFF5EB] px-2.5 py-0.5 text-xs font-bold text-[#082446]">
                              {act.minutes} min
                            </span>
                          </div>
                          <h4 className="moy-exp2-heading mt-2 text-base font-extrabold text-[#082446]">
                            {act.subjectName}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-[#3B4F68]">
                            {act.activityType}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ETAPA 06: ACOMPANHE SUA EVOLUÇÃO */}
                {activeStep === 5 && (
                  <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                    <div className="space-y-3 lg:col-span-7">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#082446] px-3 py-1 text-xs font-bold text-white">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#EA731A]" aria-hidden="true" />
                        <span>Evolução real baseada no seu ritmo</span>
                      </span>
                      <h3 className="moy-exp2-heading text-xl font-extrabold text-[#082446]">
                        Cada sessão concluída atualiza o seu progresso de verdade.
                      </h3>
                      <p className="text-sm leading-relaxed text-[#2A3F59]">
                        A MOY acompanha o que você já estudou em {currentRole.title} e sugere os
                        próximos passos com clareza, sem sobrecarregar sua rotina.
                      </p>
                    </div>

                    <div className="flex flex-wrap justify-around gap-4 rounded-2xl border border-[#E4DEC9] bg-white p-5 lg:col-span-5">
                      {[
                        { label: "Disciplina 1", pct: 35, delay: 200 },
                        { label: "Disciplina 2", pct: 70, delay: 450 },
                        { label: "Disciplina 3", pct: 25, delay: 700 },
                      ].map((ring) => (
                        <div key={ring.label} className="flex flex-col items-center gap-1.5">
                          <div className="relative inline-flex items-center justify-center">
                            <MoyProgressRing
                              progress={ring.pct}
                              label={ring.label}
                              delayMs={ring.delay}
                              trigger={true}
                              reducedMotion={reducedMotion}
                              size={54}
                            />
                            <span className="moy-exp2-heading pointer-events-none absolute text-xs font-extrabold text-[#082446]">
                              {ring.pct}%
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-[#3B4F68]">
                            {ring.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
