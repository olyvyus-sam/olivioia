"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import {
  buildDailyPlanItems,
  DAILY_PLAN_TIME_OPTIONS,
  getDailyPlanOption,
  SESSION_CHECKLIST_STEPS,
  SUBSCRIBER_EXAMS,
  sumDailyPlanMinutes,
  type DailyPlanDurationMinutes,
  type SubscriberHubState,
} from "./moy-subscriber-data";
import "./moy-subscriber-hub-v2.css";
import "./moy-subscriber-hub-v4.css";

function formatMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatPlannedDuration(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes} min planejados`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (m === 0) return h === 1 ? "1 hora planejada" : `${h} horas planejadas`;
  return `${h}h${String(m).padStart(2, "0")} planejadas`;
}

function formatStudiedDuration(studiedMs: number): string {
  const totalSec = Math.max(0, Math.floor(studiedMs / 1000));
  if (totalSec === 0) return "";
  if (totalSec < 60) return `${totalSec} s estudados`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins} min ${secs} s estudados` : `${mins} min estudados`;
}

function getConcreteSessionPreview(itemId: string): string {
  switch (itemId) {
    case "portugues":
      return "Leia o trecho orientado e resolva as questões comentadas.";
    case "direito-adm":
      return "Revise os conceitos essenciais e aplique na prática orientada.";
    case "raciocinio-logico":
      return "Resolva a sequência de questões e faça a revisão objetiva.";
    default:
      return "Siga o roteiro guiado da sessão e conclua a revisão rápida.";
  }
}

function getShortRecommendationReason(itemId: string): string {
  switch (itemId) {
    case "portugues":
      return "Comece por este tema do edital para praticar leitura e interpretação.";
    case "direito-adm":
      return "Revise os pontos centrais deste tema e pratique com questões comentadas.";
    case "raciocinio-logico":
      return "Pratique este tema com exercícios objetivos para consolidar o raciocínio.";
    default:
      return "Comece por esta atividade prevista no planejamento de hoje.";
  }
}

function StageArcs({ stroke }: { stroke: string }) {
  return (
    <svg
      className="moy-sub2-stage-arcs"
      viewBox="0 0 600 520"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <circle cx="560" cy="40" r="120" fill="none" stroke={stroke} strokeWidth="1.5" />
      <circle cx="560" cy="40" r="165" fill="none" stroke={stroke} strokeWidth="1.5" />
      <circle cx="30" cy="490" r="105" fill="none" stroke={stroke} strokeWidth="1.5" />
      <circle cx="30" cy="490" r="145" fill="none" stroke={stroke} strokeWidth="1.5" />
    </svg>
  );
}

export function MoySubscriberHubV4() {
  const [hubState, setHubState] = useState<SubscriberHubState>("today-plan");
  const [labMenuOpen, setLabMenuOpen] = useState<boolean>(false);

  // Estado A — Primeiro acesso (preservado)
  const [selectedExamId, setSelectedExamId] = useState<string>(SUBSCRIBER_EXAMS[0].id);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(SUBSCRIBER_EXAMS[0].roles[0].id);
  const [selectedMinutes, setSelectedMinutes] = useState<DailyPlanDurationMinutes>(100);

  // Estado B — "Mesa de estudo"
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
  const [showWhy, setShowWhy] = useState<boolean>(false);
  const [activeActivityIndex, setActiveActivityIndex] = useState<number>(0);
  const [completedActivityIds, setCompletedActivityIds] = useState<string[]>([]);

  // Estado C — Sessão em andamento (preservado)
  const [sessionStatus, setSessionStatus] = useState<"idle" | "running" | "paused" | "completed">("idle");
  const [remainingMs, setRemainingMs] = useState<number>(35 * 60 * 1000);
  const [studiedMsTotal, setStudiedMsTotal] = useState<number>(0);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [hasInterruptedSession, setHasInterruptedSession] = useState<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const endTimeRef = useRef<number | null>(null);
  const sessionRunStartRef = useRef<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const shouldFocusHeadingRef = useRef<boolean>(false);
  const labToggleRef = useRef<HTMLButtonElement | null>(null);

  const [rootFontScale, setRootFontScale] = useState<number>(1);
  const [isHighTextZoom, setIsHighTextZoom] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const etapa = params.get("etapa");
    if (etapa === "onboarding" || etapa === "today-plan" || etapa === "active-session") {
      setHubState(etapa);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncZoom = () => {
      const fs = parseFloat(window.getComputedStyle(document.documentElement).fontSize || "16");
      const safeFs = Number.isFinite(fs) && fs > 0 ? fs : 16;
      setRootFontScale(safeFs / 16);
      setIsHighTextZoom(safeFs >= 21);
    };
    syncZoom();
    const obs = new MutationObserver(syncZoom);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    window.addEventListener("resize", syncZoom);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", syncZoom);
    };
  }, []);

  useEffect(() => {
    if (!shouldFocusHeadingRef.current) return;
    shouldFocusHeadingRef.current = false;
    const raf = window.requestAnimationFrame(() => {
      headingRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [hubState]);

  const closeLabMenuAndRestoreFocus = useCallback(() => {
    setLabMenuOpen(false);
    window.requestAnimationFrame(() => {
      labToggleRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!labMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLabMenuAndRestoreFocus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [labMenuOpen, closeLabMenuAndRestoreFocus]);

  const navigateToState = useCallback((next: SubscriberHubState) => {
    setLabMenuOpen(false);
    shouldFocusHeadingRef.current = true;
    setHubState(next);
  }, []);

  const selectedExam = useMemo(
    () => SUBSCRIBER_EXAMS.find((e) => e.id === selectedExamId) ?? SUBSCRIBER_EXAMS[0],
    [selectedExamId]
  );

  const selectedRole = useMemo(
    () => selectedExam.roles.find((r) => r.id === selectedRoleId) ?? selectedExam.roles[0],
    [selectedExam, selectedRoleId]
  );

  const planItems = useMemo(() => buildDailyPlanItems(selectedMinutes), [selectedMinutes]);
  const totalPlannedMinutes = useMemo(() => sumDailyPlanMinutes(planItems), [planItems]);
  const plannedLabel = useMemo(() => formatPlannedDuration(totalPlannedMinutes), [totalPlannedMinutes]);
  const timeOption = useMemo(() => getDailyPlanOption(selectedMinutes), [selectedMinutes]);
  const safeActiveIndex = Math.min(activeActivityIndex, Math.max(0, planItems.length - 1));
  const currentActivity = planItems[safeActiveIndex] ?? planItems[0];

  const upcomingItems = useMemo(
    () =>
      planItems
        .map((item, idx) => ({ item, idx }))
        .filter(({ idx }) => idx !== safeActiveIndex),
    [planItems, safeActiveIndex]
  );
  const upcomingTotalMinutes = useMemo(
    () => upcomingItems.reduce((acc, u) => acc + u.item.minutes, 0),
    [upcomingItems]
  );

  const handleSelectExam = useCallback((examId: string) => {
    const found = SUBSCRIBER_EXAMS.find((e) => e.id === examId) ?? SUBSCRIBER_EXAMS[0];
    setSelectedExamId(found.id);
    setSelectedRoleId(found.roles[0].id);
  }, []);

  const commitElapsedRun = useCallback(() => {
    if (sessionRunStartRef.current !== null) {
      const delta = Math.max(0, Date.now() - sessionRunStartRef.current);
      sessionRunStartRef.current = null;
      setStudiedMsTotal((prev) => prev + delta);
    }
  }, []);

  const handleSelectMinutes = useCallback(
    (mins: DailyPlanDurationMinutes) => {
      setSelectedMinutes(mins);
      const items = buildDailyPlanItems(mins);
      const nextIdx = Math.min(activeActivityIndex, items.length - 1);
      setActiveActivityIndex(nextIdx);
      const nextTotal = sumDailyPlanMinutes(items);
      if (hasInterruptedSession) {
        const maxBlockMs = items[nextIdx].minutes * 60 * 1000;
        setRemainingMs((prev) => Math.min(prev, maxBlockMs));
        setLiveAnnouncement(
          `Tempo ajustado para ${formatPlannedDuration(nextTotal)}. Ponto salvo preservado.`
        );
      } else {
        endTimeRef.current = null;
        sessionRunStartRef.current = null;
        setSessionStatus("idle");
        setCompletedStepIds([]);
        setRemainingMs(items[nextIdx].minutes * 60 * 1000);
        setLiveAnnouncement(`Tempo ajustado para ${formatPlannedDuration(nextTotal)}.`);
      }
      setShowTimePicker(false);
    },
    [activeActivityIndex, hasInterruptedSession]
  );

  const syncTimer = useCallback(() => {
    if (endTimeRef.current === null) return;
    const left = endTimeRef.current - Date.now();
    if (left <= 0) {
      endTimeRef.current = null;
      commitElapsedRun();
      setRemainingMs(0);
      setSessionStatus("completed");
      setHasInterruptedSession(false);
      setCompletedActivityIds((prev) =>
        prev.includes(currentActivity.id) ? prev : [...prev, currentActivity.id]
      );
      setLiveAnnouncement("Atividade concluída.");
    } else {
      setRemainingMs(left);
    }
  }, [commitElapsedRun, currentActivity.id]);

  useEffect(() => {
    if (sessionStatus !== "running") return;
    const timer = window.setInterval(syncTimer, 200);
    const onVis = () => {
      if (!document.hidden) syncTimer();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [sessionStatus, syncTimer]);

  const handleStartActivity = useCallback(
    (index = safeActiveIndex) => {
      const target = planItems[index] ?? planItems[0];
      const isResumingSame =
        hasInterruptedSession && index === safeActiveIndex && remainingMs > 0;
      setActiveActivityIndex(index);
      const startMs = isResumingSame ? remainingMs : target.minutes * 60 * 1000;
      if (!isResumingSame) {
        setCompletedStepIds([]);
      }
      setRemainingMs(startMs);
      endTimeRef.current = Date.now() + startMs;
      sessionRunStartRef.current = Date.now();
      setSessionStatus("running");
      setHasInterruptedSession(false);
      shouldFocusHeadingRef.current = true;
      setHubState("active-session");
      setLiveAnnouncement(
        isResumingSame
          ? `Sessão retomada em ${target.subject} — ${target.topic}.`
          : `Sessão iniciada em ${target.subject} — ${target.topic}.`
      );
    },
    [hasInterruptedSession, planItems, remainingMs, safeActiveIndex]
  );

  const handleSelectUpcoming = useCallback(
    (index: number) => {
      if (index === safeActiveIndex) return;
      setActiveActivityIndex(index);
      setShowWhy(false);
      if (!hasInterruptedSession) {
        const target = planItems[index] ?? planItems[0];
        setRemainingMs(target.minutes * 60 * 1000);
        setCompletedStepIds([]);
        setSessionStatus("idle");
      }
    },
    [hasInterruptedSession, planItems, safeActiveIndex]
  );

  const handlePauseSession = useCallback(() => {
    if (endTimeRef.current !== null) {
      const left = Math.max(0, endTimeRef.current - Date.now());
      endTimeRef.current = null;
      setRemainingMs(left);
    }
    commitElapsedRun();
    setSessionStatus("paused");
    setLiveAnnouncement("Sessão pausada.");
  }, [commitElapsedRun]);

  const handleResumeInSession = useCallback(() => {
    const baseMs =
      sessionStatus === "completed" || remainingMs <= 0
        ? currentActivity.minutes * 60 * 1000
        : remainingMs;
    setRemainingMs(baseMs);
    endTimeRef.current = Date.now() + baseMs;
    sessionRunStartRef.current = Date.now();
    setSessionStatus("running");
    setHasInterruptedSession(false);
    setLiveAnnouncement("Sessão retomada.");
  }, [currentActivity.minutes, remainingMs, sessionStatus]);

  const handleInterruptAndSave = useCallback(() => {
    if (endTimeRef.current !== null) {
      const left = Math.max(0, endTimeRef.current - Date.now());
      endTimeRef.current = null;
      setRemainingMs(left);
    }
    commitElapsedRun();
    setSessionStatus("paused");
    setHasInterruptedSession(true);
    shouldFocusHeadingRef.current = true;
    setHubState("today-plan");
    setLiveAnnouncement("Sessão interrompida e ponto salvo na mesa de estudo.");
  }, [commitElapsedRun]);

  const handleResetSession = useCallback(() => {
    endTimeRef.current = null;
    sessionRunStartRef.current = null;
    setRemainingMs(currentActivity.minutes * 60 * 1000);
    setSessionStatus("idle");
    setHasInterruptedSession(false);
    setCompletedStepIds([]);
    setLiveAnnouncement("Bloco reiniciado.");
  }, [currentActivity.minutes]);

  const toggleChecklistStep = useCallback((stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  }, []);

  const nextUnfinishedStep = useMemo(
    () =>
      SESSION_CHECKLIST_STEPS.find((s) => !completedStepIds.includes(s.id)) ??
      SESSION_CHECKLIST_STEPS[SESSION_CHECKLIST_STEPS.length - 1],
    [completedStepIds]
  );

  const timerRingSize = rootFontScale <= 1.05 ? 180 : rootFontScale <= 1.6 ? 224 : 260;
  const timerRadius = 74;
  const timerCirc = 2 * Math.PI * timerRadius;
  const totalBlockMs = currentActivity.minutes * 60 * 1000;
  const elapsedFrac =
    totalBlockMs > 0 ? Math.min(1, Math.max(0, (totalBlockMs - remainingMs) / totalBlockMs)) : 0;
  const timerDashOffset = timerCirc * (1 - elapsedFrac);
  const progressPct = Math.round(elapsedFrac * 100);
  const studiedText = formatStudiedDuration(studiedMsTotal);

  return (
    <div
      lang="pt-BR"
      className="moy-sub4-page"
      data-moy-sub-hub="v4"
      data-moy-sub-state={hubState}
      data-text-zoom={isHighTextZoom ? "high" : "normal"}
    >
      {/* CONTROLE DISCRETO DO LABORATÓRIO (RECOLHIDO POR PADRÃO, SEPARADO DA NAV DO ASSINANTE) */}
      <div className="moy-sub4-lab-bar" role="region" aria-label="Controles do laboratório MOY">
        <div className="moy-sub4-lab-inner">
          <div className="moy-sub4-lab-top">
            <span className="moy-sub4-lab-label" data-moy-sub-demo-notice="true">
              Dados ilustrativos
            </span>
            <button
              ref={labToggleRef}
              type="button"
              className="moy-sub4-lab-toggle"
              aria-expanded={labMenuOpen}
              aria-controls="sub4-lab-states-panel"
              data-moy-sub-action="toggle-lab-states"
              onClick={() => {
                if (labMenuOpen) {
                  closeLabMenuAndRestoreFocus();
                } else {
                  setLabMenuOpen(true);
                }
              }}
            >
              <span>Ver estados do protótipo</span>
              {labMenuOpen ? (
                <ChevronUp size={16} aria-hidden="true" />
              ) : (
                <ChevronDown size={16} aria-hidden="true" />
              )}
            </button>
          </div>

          {labMenuOpen && (
            <nav
              id="sub4-lab-states-panel"
              className="moy-sub4-lab-panel"
              aria-label="Estados do protótipo"
            >
              <button
                type="button"
                className="moy-sub4-lab-btn"
                aria-current={hubState === "onboarding" ? "step" : undefined}
                data-moy-sub-nav="onboarding"
                onClick={() => navigateToState("onboarding")}
              >
                Primeiro acesso
              </button>
              <button
                type="button"
                className="moy-sub4-lab-btn"
                aria-current={hubState === "today-plan" ? "step" : undefined}
                data-moy-sub-nav="today-plan"
                onClick={() => navigateToState("today-plan")}
              >
                Plano de hoje
              </button>
              <button
                type="button"
                className="moy-sub4-lab-btn"
                aria-current={hubState === "active-session" ? "step" : undefined}
                data-moy-sub-nav="active-session"
                onClick={() => navigateToState("active-session")}
              >
                Sessão em andamento
              </button>
            </nav>
          )}
        </div>
      </div>

      {/* CABEÇALHO DO ASSINANTE */}
      <header className="moy-sub4-header">
        <div className="moy-sub4-header-inner">
          <div className="moy-sub4-brand-row">
            <MoyLogo variant="header-signature" />
            <span className="moy-sub4-brand-sep" aria-hidden="true" />
            <span className="moy-sub4-brand-title">Central de Estudos</span>
          </div>
        </div>
      </header>

      <main id="conteudo-principal" className="moy-sub4-main">
        {/* ================= ESTADO B: "HOJE" — MESA DE ESTUDO ================= */}
        {hubState === "today-plan" && (
          <>
            <div className="moy-sub4-head">
              <div className="moy-sub4-head-top">
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="moy-sub4-h1"
                  data-moy-sub-heading="today-plan"
                >
                  Hoje
                </h1>

                <div className="moy-sub4-day-progress" data-moy-sub-day-progress="true">
                  <span>
                    <strong>{completedActivityIds.length} de {planItems.length}</strong> concluídas
                  </span>
                  {studiedText && (
                    <>
                      <span className="moy-sub4-dot" aria-hidden="true">·</span>
                      <strong data-moy-sub-studied-inline="true">{studiedText}</strong>
                    </>
                  )}
                </div>
              </div>

              <div className="moy-sub4-context">
                <span className="moy-sub4-context-strong">{selectedExam.name}</span>
                <span className="moy-sub4-dot" aria-hidden="true">·</span>
                <span>{selectedRole.name}</span>
                <span className="moy-sub4-dot" aria-hidden="true">·</span>
                <span className="moy-sub4-duration-group">
                  <strong className="moy-sub4-context-strong" data-moy-sub-total-planned="true">
                    {plannedLabel}
                  </strong>
                  <button
                    type="button"
                    className="moy-sub4-inline-btn"
                    aria-expanded={showTimePicker}
                    aria-controls="sub4-time-drawer"
                    data-moy-sub-action="toggle-time-picker"
                    onClick={() => setShowTimePicker((prev) => !prev)}
                  >
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    <span>Ajustar tempo</span>
                  </button>
                </span>
              </div>

              {showTimePicker && (
                <div
                  id="sub4-time-drawer"
                  className="moy-sub4-time-drawer"
                  role="region"
                  aria-label="Ajustar tempo planejado para hoje"
                >
                  <p className="moy-sub4-time-drawer-label olivio-no-justify">
                    Quanto tempo você tem hoje?
                  </p>
                  <div className="moy-sub4-time-options" role="group" aria-label="Durações disponíveis">
                    {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                      const active = opt.minutes === selectedMinutes;
                      return (
                        <button
                          key={opt.minutes}
                          type="button"
                          className="moy-sub4-time-btn"
                          aria-pressed={active}
                          data-moy-sub-plan-time={opt.minutes}
                          onClick={() => handleSelectMinutes(opt.minutes)}
                        >
                          {active && <Check size={14} strokeWidth={2.75} aria-hidden="true" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="moy-sub4-grid">
              {/* ÁREA PRINCIPAL: MESA DE ESTUDO */}
              <section
                className="moy-sub4-desk"
                aria-labelledby="sub4-desk-topic"
                data-moy-sub-block="primary"
                data-moy-sub-desk="true"
                data-moy-sub-resume-card={hasInterruptedSession ? "true" : undefined}
              >
                <div className="moy-sub4-desk-meta">
                  <p className="moy-sub4-desk-discipline olivio-no-justify">
                    <span className="moy-sub4-status-tag">
                      {hasInterruptedSession ? "Em andamento" : "Sessão atual"}
                    </span>
                    <span>{currentActivity.subject}</span>
                  </p>
                  <p
                    className="moy-sub4-desk-time olivio-no-justify"
                    data-moy-sub-current-duration="true"
                  >
                    <Clock size={16} aria-hidden="true" />
                    <span>
                      {hasInterruptedSession
                        ? `${formatMMSS(remainingMs / 1000)} restantes`
                        : `${currentActivity.minutes} min`}
                    </span>
                  </p>
                </div>

                <div>
                  <h2 id="sub4-desk-topic" className="moy-sub4-desk-topic">
                    {currentActivity.topic}
                  </h2>
                  <p
                    className="moy-sub4-desk-preview-lead olivio-no-justify"
                    style={{ marginTop: 8 }}
                    data-moy-sub-session-preview="true"
                  >
                    {getConcreteSessionPreview(currentActivity.id)}
                  </p>
                </div>

                {/* PREVISÃO CONCRETA DA SESSÃO (OU PONTO REAL DO CHECKLIST SALVO) */}
                <div className="moy-sub4-session-sheet" data-moy-sub-session-sheet="true">
                  <div className="moy-sub4-sheet-head">
                    <p className="moy-sub4-sheet-label olivio-no-justify">
                      {hasInterruptedSession
                        ? `Progresso salvo · ${completedStepIds.length} de ${SESSION_CHECKLIST_STEPS.length} passos`
                        : "Roteiro desta sessão"}
                    </p>
                    {hasInterruptedSession && (
                      <p className="moy-sub4-sheet-next olivio-no-justify" data-moy-sub-next-step="true">
                        Próximo passo: {nextUnfinishedStep.title}
                      </p>
                    )}
                  </div>

                  {hasInterruptedSession && (
                    <div className="moy-sub4-progress-track" aria-hidden="true">
                      <div
                        className="moy-sub4-progress-fill"
                        style={{ width: `${Math.max(8, progressPct)}%` }}
                      />
                    </div>
                  )}

                  <ol className="moy-sub4-steps-preview">
                    {SESSION_CHECKLIST_STEPS.map((st) => {
                      const isDone = hasInterruptedSession && completedStepIds.includes(st.id);
                      const isNext = hasInterruptedSession && !isDone && st.id === nextUnfinishedStep.id;
                      const state = isDone ? "done" : isNext ? "next" : "pending";
                      return (
                        <li key={st.id} className="moy-sub4-step-row" data-step-state={state}>
                          <span className="moy-sub4-step-left">
                            <span className="moy-sub4-step-num">{st.order}</span>
                            <span>{st.title}</span>
                          </span>
                          {hasInterruptedSession && (
                            <span className="moy-sub4-step-badge">
                              {isDone ? "Concluído" : isNext ? "Próximo" : "Na fila"}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* AÇÃO PRINCIPAL + "POR QUE ESTUDAR ISSO?" */}
                <div className="moy-sub4-desk-actions">
                  {hasInterruptedSession ? (
                    <>
                      <button
                        type="button"
                        className="moy-sub4-cta-primary"
                        data-moy-sub-action="resume-saved"
                        onClick={() => handleStartActivity(safeActiveIndex)}
                      >
                        <Play size={18} aria-hidden="true" />
                        <span>Retomar estudo</span>
                      </button>
                      <button
                        type="button"
                        className="moy-sub4-inline-btn"
                        data-moy-sub-action="restart-from-plan"
                        onClick={handleResetSession}
                      >
                        <span>Reiniciar bloco</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="moy-sub4-cta-primary"
                      data-moy-sub-action="start-recommended"
                      onClick={() => handleStartActivity(safeActiveIndex)}
                    >
                      <Play size={18} aria-hidden="true" />
                      <span>Iniciar estudo</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="moy-sub4-inline-btn"
                    aria-expanded={showWhy}
                    aria-controls="sub4-why-panel"
                    data-moy-sub-action="toggle-why"
                    onClick={() => setShowWhy((prev) => !prev)}
                  >
                    <HelpCircle size={15} aria-hidden="true" />
                    <span>Por que estudar isso?</span>
                  </button>
                </div>

                {showWhy && (
                  <p id="sub4-why-panel" className="moy-sub4-why-box olivio-no-justify" data-moy-sub-reason-box="true">
                    {getShortRecommendationReason(currentActivity.id)}
                  </p>
                )}
              </section>

              {/* LATERAL (OU ABAIXO NO MOBILE): "DEPOIS DESTA SESSÃO" — SEM REPETIÇÃO */}
              <aside
                className="moy-sub4-next-col"
                aria-labelledby="sub4-next-heading"
                data-moy-sub-block="secondary"
              >
                <div className="moy-sub4-next-head">
                  <h2 id="sub4-next-heading" className="moy-sub4-next-title">
                    Depois desta sessão
                  </h2>
                  <p className="moy-sub4-next-total olivio-no-justify">
                    {upcomingTotalMinutes} min restantes
                  </p>
                </div>

                <ol className="moy-sub4-queue" data-moy-sub-queue="true">
                  {upcomingItems.map(({ item, idx }) => (
                    <li key={item.id} className="moy-sub4-queue-item" data-moy-sub-queue-item={item.id}>
                      <button
                        type="button"
                        className="moy-sub4-queue-btn"
                        onClick={() => handleSelectUpcoming(idx)}
                      >
                        <span className="moy-sub4-queue-num">0{idx + 1}</span>
                        <span className="moy-sub4-queue-body">
                          <span className="moy-sub4-queue-subject">{item.subject}</span>
                          <span className="moy-sub4-queue-topic">{item.topic}</span>
                        </span>
                        <span className="moy-sub4-queue-time">
                          <span>{item.minutes} min</span>
                          <ChevronRight size={15} aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>

                <div>
                  <button
                    type="button"
                    className="moy-sub4-inline-btn"
                    data-moy-sub-action="edit-onboarding"
                    onClick={() => navigateToState("onboarding")}
                  >
                    <span>Alterar concurso ou cargo</span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </aside>
            </div>
          </>
        )}

        {/* ================= ESTADO A (PRESERVADO): PRIMEIRO ACESSO ================= */}
        {hubState === "onboarding" && (
          <div className="moy-sub2-grid moy-sub2-grid--onboarding">
            <div className="moy-sub2-col" data-moy-sub-block="primary">
              <div>
                <p className="moy-sub2-eyebrow olivio-no-justify">
                  <span className="moy-sub2-eyebrow-bar" aria-hidden="true" />
                  <span>PRIMEIRO ACESSO · CONFIGURAÇÃO RÁPIDA</span>
                </p>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="moy-sub4-h1"
                  data-moy-sub-heading="onboarding"
                >
                  Configurar plano de estudos
                </h1>
                <p className="moy-sub2-subtitle olivio-no-justify">
                  Escolha o concurso, o cargo e o tempo disponível hoje.
                </p>
              </div>

              <section className="moy-sub2-step-group" aria-labelledby="sub4-exam-label">
                <h2 id="sub4-exam-label" className="moy-sub2-step-label">
                  1. Qual concurso você está preparando?
                </h2>
                <ul className="moy-sub2-list">
                  {SUBSCRIBER_EXAMS.map((exam, idx) => {
                    const active = exam.id === selectedExam.id;
                    return (
                      <li key={exam.id} className="moy-sub2-list-item">
                        <button
                          type="button"
                          className="moy-sub2-row-btn"
                          aria-pressed={active}
                          data-moy-sub-exam={exam.id}
                          onClick={() => handleSelectExam(exam.id)}
                        >
                          <span className="moy-sub2-row-num">0{idx + 1}</span>
                          <span className="moy-sub2-row-body">
                            <span className="moy-sub2-row-title">{exam.name}</span>
                            <span className="moy-sub2-row-sub">{exam.area}</span>
                          </span>
                          <span className="moy-sub2-row-end">
                            {active ? (
                              <Check size={18} strokeWidth={2.75} aria-hidden="true" />
                            ) : (
                              <ChevronRight size={18} aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="moy-sub2-step-group" aria-labelledby="sub4-role-label">
                <h2 id="sub4-role-label" className="moy-sub2-step-label">
                  2. Escolha o seu cargo
                </h2>
                <div className="moy-sub2-role-grid">
                  {selectedExam.roles.map((role) => {
                    const active = role.id === selectedRole.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        className="moy-sub2-role-btn"
                        aria-pressed={active}
                        data-moy-sub-role={role.id}
                        onClick={() => setSelectedRoleId(role.id)}
                      >
                        <span className="moy-sub2-row-title">{role.name}</span>
                        <span className="moy-sub2-row-sub">{role.education}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="moy-sub2-step-group" aria-labelledby="sub4-time-label">
                <h2 id="sub4-time-label" className="moy-sub2-step-label">
                  3. Quanto tempo você tem hoje?
                </h2>
                <div className="moy-sub2-time-seg" role="group" aria-label="Disponibilidade diária">
                  {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                    const active = opt.minutes === selectedMinutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        className="moy-sub2-time-btn"
                        aria-pressed={active}
                        data-moy-sub-time={opt.minutes}
                        onClick={() => handleSelectMinutes(opt.minutes)}
                      >
                        {active && <Check size={14} strokeWidth={2.75} aria-hidden="true" />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            <aside className="moy-sub2-col" data-moy-sub-block="secondary">
              <div className="moy-sub2-ivory-stage">
                <StageArcs stroke="rgba(234, 115, 26, 0.22)" />
                <section className="moy-sub2-white-panel" aria-labelledby="sub4-preview-title">
                  <div>
                    <h2 id="sub4-preview-title" className="moy-sub2-h2">
                      {selectedExam.name} · {timeOption.totalLabel}
                    </h2>
                    <p className="moy-sub2-meta-text olivio-no-justify" style={{ marginTop: 4 }}>
                      {selectedRole.name} ({selectedRole.education})
                    </p>
                  </div>
                  <button
                    type="button"
                    className="moy-sub2-cta-navy"
                    data-moy-sub-action="build-plan"
                    onClick={() => {
                      setLiveAnnouncement(`Mesa de estudo pronta para ${selectedRole.name}.`);
                      navigateToState("today-plan");
                    }}
                  >
                    <span>Abrir mesa de estudo</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </section>
              </div>
            </aside>
          </div>
        )}

        {/* ================= ESTADO C (PRESERVADO): SESSÃO EM ANDAMENTO ================= */}
        {hubState === "active-session" && (
          <>
            <div className="moy-sub2-top-bar">
              <div style={{ minWidth: 0 }}>
                <p className="moy-sub2-eyebrow olivio-no-justify">
                  <span className="moy-sub2-eyebrow-bar" aria-hidden="true" />
                  <span>
                    SESSÃO EM ANDAMENTO · ETAPA 0{safeActiveIndex + 1} DE 0{planItems.length}
                  </span>
                </p>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="moy-sub4-h1"
                  data-moy-sub-heading="active-session"
                >
                  {currentActivity.subject}: {currentActivity.topic}
                </h1>
                <p className="moy-sub2-subtitle olivio-no-justify">
                  {currentActivity.activity} · Duração prevista de {currentActivity.minutes} min.
                </p>
              </div>

              <div>
                <button
                  type="button"
                  className="moy-sub4-inline-btn"
                  data-moy-sub-action="back-to-plan"
                  onClick={handleInterruptAndSave}
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  <span>Voltar para Hoje</span>
                </button>
              </div>
            </div>

            <div className="moy-sub2-grid moy-sub2-grid--session">
              <div className="moy-sub2-col" data-moy-sub-block="primary">
                <section aria-labelledby="sub4-checklist-title">
                  <div className="moy-sub2-section-head">
                    <h2 id="sub4-checklist-title" className="moy-sub2-h2">
                      Roteiro deste bloco
                    </h2>
                    <p className="moy-sub2-meta-text olivio-no-justify">
                      {completedStepIds.length} de {SESSION_CHECKLIST_STEPS.length} concluídos
                    </p>
                  </div>

                  <ul className="moy-sub2-list">
                    {SESSION_CHECKLIST_STEPS.map((st) => {
                      const done = completedStepIds.includes(st.id);
                      return (
                        <li key={st.id} className="moy-sub2-list-item">
                          <button
                            type="button"
                            className="moy-sub2-row-btn"
                            aria-pressed={done}
                            data-moy-sub-step={st.id}
                            onClick={() => toggleChecklistStep(st.id)}
                          >
                            <span className="moy-sub2-check-box" aria-hidden="true">
                              {done && <Check size={15} strokeWidth={3} />}
                            </span>
                            <span className="moy-sub2-row-body">
                              <span className="moy-sub2-row-title">
                                {st.order}. {st.title}
                              </span>
                              <span className="moy-sub2-row-sub">{st.detail}</span>
                            </span>
                            <span
                              className="moy-sub2-row-end"
                              style={{ fontSize: "0.8125rem", opacity: 0.72 }}
                            >
                              {done ? "Feito" : "Pendente"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>

              <aside className="moy-sub2-col" data-moy-sub-block="secondary">
                <div className="moy-sub2-ivory-stage">
                  <StageArcs stroke="rgba(234, 115, 26, 0.22)" />
                  <section className="moy-sub2-white-panel" aria-labelledby="sub4-timer-title">
                    <h2 id="sub4-timer-title" className="moy-sub2-h2" style={{ textAlign: "center" }}>
                      Tempo da sessão
                    </h2>

                    <div className="moy-sub2-timer-wrap">
                      <div
                        className="moy-sub2-timer-ring"
                        style={{ width: timerRingSize, height: timerRingSize }}
                        data-moy-sub-timer-ring="true"
                      >
                        <svg width={timerRingSize} height={timerRingSize} viewBox="0 0 180 180" aria-hidden="true">
                          <circle cx="90" cy="90" r={timerRadius} fill="none" stroke="#F4F1E8" strokeWidth="11" />
                          <circle
                            cx="90"
                            cy="90"
                            r={timerRadius}
                            fill="none"
                            stroke="#EA731A"
                            strokeWidth="11"
                            strokeLinecap="round"
                            strokeDasharray={timerCirc}
                            strokeDashoffset={timerDashOffset}
                            transform="rotate(-90 90 90)"
                          />
                        </svg>
                        <span className="moy-sub2-timer-readout" data-moy-sub-timer-readout="true">
                          {formatMMSS(remainingMs / 1000)}
                        </span>
                      </div>

                      <p className="moy-sub2-timer-status text-center">
                        {sessionStatus === "running"
                          ? "Sessão em andamento — foco ativo"
                          : sessionStatus === "paused"
                            ? "Sessão pausada — ponto preservado"
                            : sessionStatus === "completed"
                              ? "Bloco concluído."
                              : "Pronto para iniciar este bloco"}
                      </p>
                    </div>

                    <div className="moy-sub2-timer-actions">
                      {sessionStatus === "running" ? (
                        <button
                          type="button"
                          className="moy-sub2-cta-navy"
                          data-moy-sub-action="pause-session"
                          onClick={handlePauseSession}
                        >
                          <Pause size={18} aria-hidden="true" />
                          <span>Pausar sessão</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="moy-sub2-cta-navy"
                          data-moy-sub-action="resume-session"
                          onClick={handleResumeInSession}
                        >
                          <Play size={18} aria-hidden="true" />
                          <span>{sessionStatus === "paused" ? "Retomar sessão" : "Iniciar sessão"}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="moy-sub2-btn-ivory"
                        data-moy-sub-action="interrupt-save"
                        onClick={handleInterruptAndSave}
                      >
                        <span>Interromper e voltar depois</span>
                      </button>

                      <div style={{ display: "flex", justifyContent: "center" }}>
                        <button
                          type="button"
                          className="moy-sub4-inline-btn"
                          data-moy-sub-action="reset-session"
                          onClick={handleResetSession}
                        >
                          <RotateCcw size={16} aria-hidden="true" />
                          <span>Reiniciar bloco</span>
                        </button>
                      </div>
                    </div>
                  </section>
                </div>
              </aside>
            </div>
          </>
        )}

        <div className="moy-sub4-sr-only" role="status" aria-live="polite" data-moy-sub-live="true">
          {liveAnnouncement}
        </div>
      </main>
    </div>
  );
}
