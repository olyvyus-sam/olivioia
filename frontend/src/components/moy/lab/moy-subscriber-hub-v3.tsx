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
import "./moy-subscriber-hub-v3.css";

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
  if (m === 0) {
    return h === 1 ? "1 hora planejada" : `${h} horas planejadas`;
  }
  return `${h}h${String(m).padStart(2, "0")} planejadas`;
}

function formatStudiedDuration(studiedMs: number): string {
  const totalSec = Math.max(0, Math.floor(studiedMs / 1000));
  if (totalSec === 0) return "0 min";
  if (totalSec < 60) return `${totalSec} s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins} min ${secs} s` : `${mins} min`;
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

export function MoySubscriberHubV3() {
  const [hubState, setHubState] = useState<SubscriberHubState>("today-plan");
  const [labMenuOpen, setLabMenuOpen] = useState<boolean>(false);

  // Estado A — Primeiro acesso (reaproveitado da v2)
  const [selectedExamId, setSelectedExamId] = useState<string>(SUBSCRIBER_EXAMS[0].id);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(SUBSCRIBER_EXAMS[0].roles[0].id);
  const [selectedMinutes, setSelectedMinutes] = useState<DailyPlanDurationMinutes>(100);

  // Estado B — "Hoje" (Agenda única)
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
  const [activeActivityIndex, setActiveActivityIndex] = useState<number>(0);
  const [completedActivityIds, setCompletedActivityIds] = useState<string[]>([]);

  // Estado C — Sessão em andamento (reaproveitado da v2)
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

  // Destino determinístico de foco nas transições entre estados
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

  // Ao ajustar o tempo: atualiza duração planejada e preserva ponto salvo se houver sessão em curso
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
          `Tempo ajustado para ${formatPlannedDuration(nextTotal)}. Ponto salvo da sessão preservado.`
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

  const handleSelectAgendaItem = useCallback(
    (index: number) => {
      if (index === safeActiveIndex) return;
      setActiveActivityIndex(index);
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
    setLiveAnnouncement("Sessão interrompida e ponto salvo na agenda de hoje.");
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

  return (
    <div
      lang="pt-BR"
      className="moy-sub3-page"
      data-moy-sub-hub="v3"
      data-moy-sub-state={hubState}
      data-text-zoom={isHighTextZoom ? "high" : "normal"}
    >
      {/* CONTROLE DISCRETO DO LABORATÓRIO (RECOLHIDO POR PADRÃO, SEPARADO DA NAV DO ASSINANTE) */}
      <div className="moy-sub3-lab-bar" role="region" aria-label="Controles do laboratório MOY">
        <div className="moy-sub3-lab-inner">
          <div className="moy-sub3-lab-top">
            <span className="moy-sub3-lab-label" data-moy-sub-demo-notice="true">
              Dados ilustrativos
            </span>
            <button
              ref={labToggleRef}
              type="button"
              className="moy-sub3-lab-toggle"
              aria-expanded={labMenuOpen}
              aria-controls="sub3-lab-states-panel"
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
            <div id="sub3-lab-states-panel" className="moy-sub3-lab-panel">
              <nav className="moy-sub3-lab-nav" aria-label="Estados do protótipo">
                <button
                  type="button"
                  className="moy-sub3-lab-btn"
                  aria-current={hubState === "onboarding" ? "step" : undefined}
                  data-moy-sub-nav="onboarding"
                  onClick={() => navigateToState("onboarding")}
                >
                  Primeiro acesso
                </button>
                <button
                  type="button"
                  className="moy-sub3-lab-btn"
                  aria-current={hubState === "today-plan" ? "step" : undefined}
                  data-moy-sub-nav="today-plan"
                  onClick={() => navigateToState("today-plan")}
                >
                  Plano de hoje
                </button>
                <button
                  type="button"
                  className="moy-sub3-lab-btn"
                  aria-current={hubState === "active-session" ? "step" : undefined}
                  data-moy-sub-nav="active-session"
                  onClick={() => navigateToState("active-session")}
                >
                  Sessão em andamento
                </button>
              </nav>
            </div>
          )}
        </div>
      </div>

      {/* HEADER DO ASSINANTE (LIMPO, IDENTIFICAÇÃO MOY) */}
      <header className="moy-sub3-header">
        <div className="moy-sub3-header-inner">
          <div className="moy-sub3-brand-row">
            <MoyLogo variant="header-signature" />
            <span className="moy-sub3-brand-sep" aria-hidden="true" />
            <span className="moy-sub3-brand-title">Central de Estudos</span>
          </div>
        </div>
      </header>

      <main id="conteudo-principal" className="moy-sub3-main">
        {/* ================= ESTADO B: "HOJE" — AGENDA ÚNICA ================= */}
        {hubState === "today-plan" && (
          <>
            <div className="moy-sub3-today-head">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="moy-sub3-h1"
                data-moy-sub-heading="today-plan"
              >
                Hoje
              </h1>

              <div className="moy-sub3-context-row">
                <span className="moy-sub3-context-strong">{selectedExam.name}</span>
                <span className="moy-sub3-dot" aria-hidden="true">·</span>
                <span>{selectedRole.name}</span>
                <span className="moy-sub3-dot" aria-hidden="true">·</span>
                <span className="moy-sub3-duration-inline">
                  <strong className="moy-sub3-context-strong" data-moy-sub-total-planned="true">
                    {plannedLabel}
                  </strong>
                  <button
                    type="button"
                    className="moy-sub3-adjust-btn"
                    aria-expanded={showTimePicker}
                    aria-controls="sub3-time-drawer"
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
                  id="sub3-time-drawer"
                  className="moy-sub3-time-drawer"
                  role="region"
                  aria-label="Ajustar tempo planejado para hoje"
                >
                  <p className="moy-sub3-time-drawer-label olivio-no-justify">
                    Quanto tempo você tem hoje?
                  </p>
                  <div className="moy-sub3-time-options" role="group" aria-label="Durações disponíveis">
                    {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                      const active = opt.minutes === selectedMinutes;
                      return (
                        <button
                          key={opt.minutes}
                          type="button"
                          className="moy-sub3-time-btn"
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

            <div className="moy-sub3-layout">
              {/* AGENDA ÚNICA (ELEMENTO PRINCIPAL — ZERO REPETIÇÃO DE ATIVIDADES) */}
              <section
                className="moy-sub3-agenda-col"
                aria-label="Agenda de estudos de hoje"
                data-moy-sub-block="primary"
              >
                <ol className="moy-sub3-agenda-list" data-moy-sub-agenda="true">
                  {planItems.map((item, idx) => {
                    const isCurrent = idx === safeActiveIndex;
                    const isInterruptedCurrent = isCurrent && hasInterruptedSession;

                    if (isCurrent) {
                      return (
                        <li
                          key={item.id}
                          className="moy-sub3-item-open"
                          data-moy-sub-agenda-item={item.id}
                          data-moy-sub-agenda-open="true"
                          data-moy-sub-resume-card={isInterruptedCurrent ? "true" : undefined}
                        >
                          <div className="moy-sub3-open-top">
                            <p className="moy-sub3-open-state olivio-no-justify">
                              {isInterruptedCurrent
                                ? `0${idx + 1} · Em andamento`
                                : `0${idx + 1} · Próxima atividade`}
                            </p>
                            <p
                              className="moy-sub3-open-duration olivio-no-justify"
                              data-moy-sub-current-duration="true"
                            >
                              <Clock size={15} aria-hidden="true" />
                              <span>
                                {isInterruptedCurrent
                                  ? `${formatMMSS(remainingMs / 1000)} restantes`
                                  : `${item.minutes} min`}
                              </span>
                            </p>
                          </div>

                          <div>
                            <p className="moy-sub3-open-subject olivio-no-justify">{item.subject}</p>
                            <h2 className="moy-sub3-open-topic">{item.topic}</h2>
                          </div>

                          <p className="moy-sub3-open-reason olivio-no-justify" data-moy-sub-reason-box="true">
                            {getShortRecommendationReason(item.id)}
                          </p>

                          {isInterruptedCurrent && (
                            <div className="moy-sub3-resume-inline" data-moy-sub-resume-inline="true">
                              <div className="moy-sub3-resume-track" aria-hidden="true">
                                <div
                                  className="moy-sub3-resume-fill"
                                  style={{ width: `${Math.max(8, progressPct)}%` }}
                                />
                              </div>
                              <p className="moy-sub3-resume-meta olivio-no-justify">
                                <span>
                                  {completedStepIds.length} de {SESSION_CHECKLIST_STEPS.length} passos concluídos
                                </span>
                                <span>Próximo passo: {nextUnfinishedStep.title}</span>
                              </p>
                            </div>
                          )}

                          <div className="moy-sub3-open-actions">
                            {isInterruptedCurrent ? (
                              <>
                                <button
                                  type="button"
                                  className="moy-sub3-cta-primary"
                                  data-moy-sub-action="resume-saved"
                                  onClick={() => handleStartActivity(idx)}
                                >
                                  <Play size={17} aria-hidden="true" />
                                  <span>Retomar estudo</span>
                                </button>
                                <button
                                  type="button"
                                  className="moy-sub3-text-action"
                                  data-moy-sub-action="restart-from-plan"
                                  onClick={handleResetSession}
                                >
                                  <span>Reiniciar bloco</span>
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="moy-sub3-cta-primary"
                                data-moy-sub-action="start-recommended"
                                onClick={() => handleStartActivity(idx)}
                              >
                                <Play size={17} aria-hidden="true" />
                                <span>Iniciar estudo</span>
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    }

                    return (
                      <li
                        key={item.id}
                        className="moy-sub3-item-collapsed"
                        data-moy-sub-agenda-item={item.id}
                        data-moy-sub-agenda-open="false"
                      >
                        <button
                          type="button"
                          className="moy-sub3-collapsed-btn"
                          data-moy-sub-seq-item={item.id}
                          onClick={() => handleSelectAgendaItem(idx)}
                        >
                          <span className="moy-sub3-order">0{idx + 1}</span>
                          <span className="moy-sub3-collapsed-text">
                            <span className="moy-sub3-collapsed-subject">{item.subject}</span>
                            <span className="moy-sub3-collapsed-topic">{item.topic}</span>
                          </span>
                          <span className="moy-sub3-collapsed-time">
                            <span>{item.minutes} min</span>
                            <ChevronRight size={16} aria-hidden="true" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* RESUMO SIMPLIFICADO DO DIA (SOMENTE DADOS QUE MUDAM COM O USO) */}
              <aside
                className="moy-sub3-day-summary"
                aria-labelledby="sub3-summary-title"
                data-moy-sub-block="secondary"
              >
                <h2 id="sub3-summary-title" className="moy-sub3-summary-title">
                  Resumo do dia
                </h2>
                <dl className="moy-sub3-metrics-list">
                  <div className="moy-sub3-metric-row">
                    <dt>Atividades concluídas</dt>
                    <dd data-moy-sub-summary-completed="true">
                      {completedActivityIds.length} de {planItems.length}
                    </dd>
                  </div>
                  <div className="moy-sub3-metric-row">
                    <dt>Tempo estudado</dt>
                    <dd data-moy-sub-summary-studied="true">
                      {formatStudiedDuration(studiedMsTotal)}
                    </dd>
                  </div>
                </dl>

                <div>
                  <button
                    type="button"
                    className="moy-sub3-text-action"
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
                  className="moy-sub3-h1"
                  data-moy-sub-heading="onboarding"
                >
                  Configurar plano de estudos
                </h1>
                <p className="moy-sub2-subtitle olivio-no-justify">
                  Escolha o concurso, o cargo e o tempo disponível hoje.
                </p>
              </div>

              <section className="moy-sub2-step-group" aria-labelledby="sub3-exam-label">
                <h2 id="sub3-exam-label" className="moy-sub2-step-label">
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

              <section className="moy-sub2-step-group" aria-labelledby="sub3-role-label">
                <h2 id="sub3-role-label" className="moy-sub2-step-label">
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

              <section className="moy-sub2-step-group" aria-labelledby="sub3-time-label">
                <h2 id="sub3-time-label" className="moy-sub2-step-label">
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
                <section className="moy-sub2-white-panel" aria-labelledby="sub3-preview-title">
                  <div>
                    <h2 id="sub3-preview-title" className="moy-sub2-h2">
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
                      setLiveAnnouncement(`Agenda de hoje pronta para ${selectedRole.name}.`);
                      navigateToState("today-plan");
                    }}
                  >
                    <span>Ver minha agenda de hoje</span>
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
                  className="moy-sub3-h1"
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
                  className="moy-sub3-text-action"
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
                <section aria-labelledby="sub3-checklist-title">
                  <div className="moy-sub2-section-head">
                    <h2 id="sub3-checklist-title" className="moy-sub2-h2">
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
                  <section className="moy-sub2-white-panel" aria-labelledby="sub3-timer-title">
                    <h2 id="sub3-timer-title" className="moy-sub2-h2" style={{ textAlign: "center" }}>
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
                          className="moy-sub3-text-action"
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

        <div className="moy-sub3-sr-only" role="status" aria-live="polite" data-moy-sub-live="true">
          {liveAnnouncement}
        </div>
      </main>
    </div>
  );
}
