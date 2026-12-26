"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Menu,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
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
import "./moy-subscriber-hub-v5.css";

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

function getConcreteInstruction(itemId: string): string {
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

function MoyDarkBrandLockup() {
  return (
    <div className="moy-sub5-brand-lockup">
      <span className="moy-sub5-wordmark" aria-label="moy.ia">
        mo<span className="moy-sub5-wordmark-accent">y</span>.ia
      </span>
      <span className="moy-sub5-brand-sub">Central de Estudos</span>
    </div>
  );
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

export function MoySubscriberHubV5() {
  const [hubState, setHubState] = useState<SubscriberHubState>("today-plan");
  const [labMenuOpen, setLabMenuOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [navNotice, setNavNotice] = useState<string>("");

  // Estado A — Primeiro acesso (preservado)
  const [selectedExamId, setSelectedExamId] = useState<string>(SUBSCRIBER_EXAMS[0].id);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(SUBSCRIBER_EXAMS[0].roles[0].id);
  const [selectedMinutes, setSelectedMinutes] = useState<DailyPlanDurationMinutes>(100);

  // Estado B — "Hoje" (Azul-marinho contínuo)
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
  const [showTodayPlan, setShowTodayPlan] = useState<boolean>(false);
  const [activeActivityIndex, setActiveActivityIndex] = useState<number>(0);

  // Estado C — Sessão em andamento (preservado)
  const [sessionStatus, setSessionStatus] = useState<"idle" | "running" | "paused" | "completed">("idle");
  const [remainingMs, setRemainingMs] = useState<number>(35 * 60 * 1000);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [hasInterruptedSession, setHasInterruptedSession] = useState<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const endTimeRef = useRef<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const shouldFocusHeadingRef = useRef<boolean>(false);
  const labToggleRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);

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

  const closeMobileMenuAndRestoreFocus = useCallback(() => {
    setMobileMenuOpen(false);
    window.requestAnimationFrame(() => {
      mobileMenuBtnRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (labMenuOpen) {
        e.preventDefault();
        closeLabMenuAndRestoreFocus();
      } else if (mobileMenuOpen) {
        e.preventDefault();
        closeMobileMenuAndRestoreFocus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [labMenuOpen, mobileMenuOpen, closeLabMenuAndRestoreFocus, closeMobileMenuAndRestoreFocus]);

  const navigateToState = useCallback((next: SubscriberHubState) => {
    setLabMenuOpen(false);
    setMobileMenuOpen(false);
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

  const examCompactLabel = useMemo(() => {
    if (selectedExam.id === "trf") return "TRF";
    return selectedExam.name;
  }, [selectedExam]);

  const roleCompactLabel = useMemo(() => {
    if (selectedRole.id === "analista-adm") return "Analista Judiciário";
    return selectedRole.name;
  }, [selectedRole]);

  const planItems = useMemo(() => buildDailyPlanItems(selectedMinutes), [selectedMinutes]);
  const totalPlannedMinutes = useMemo(() => sumDailyPlanMinutes(planItems), [planItems]);
  const plannedLabel = useMemo(() => formatPlannedDuration(totalPlannedMinutes), [totalPlannedMinutes]);
  const timeOption = useMemo(() => getDailyPlanOption(selectedMinutes), [selectedMinutes]);
  const safeActiveIndex = Math.min(activeActivityIndex, Math.max(0, planItems.length - 1));
  const currentActivity = planItems[safeActiveIndex] ?? planItems[0];

  const remainingPlanItems = useMemo(
    () =>
      planItems
        .map((item, idx) => ({ item, idx }))
        .filter(({ idx }) => idx !== safeActiveIndex),
    [planItems, safeActiveIndex]
  );

  const handleSelectExam = useCallback((examId: string) => {
    const found = SUBSCRIBER_EXAMS.find((e) => e.id === examId) ?? SUBSCRIBER_EXAMS[0];
    setSelectedExamId(found.id);
    setSelectedRoleId(found.roles[0].id);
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
      setRemainingMs(0);
      setSessionStatus("completed");
      setHasInterruptedSession(false);
      setLiveAnnouncement("Atividade concluída.");
    } else {
      setRemainingMs(left);
    }
  }, []);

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
      setShowTodayPlan(false);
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
    setSessionStatus("paused");
    setLiveAnnouncement("Sessão pausada.");
  }, []);

  const handleResumeInSession = useCallback(() => {
    const baseMs =
      sessionStatus === "completed" || remainingMs <= 0
        ? currentActivity.minutes * 60 * 1000
        : remainingMs;
    setRemainingMs(baseMs);
    endTimeRef.current = Date.now() + baseMs;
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
    setSessionStatus("paused");
    setHasInterruptedSession(true);
    shouldFocusHeadingRef.current = true;
    setHubState("today-plan");
    setLiveAnnouncement("Sessão interrompida e ponto salvo.");
  }, []);

  const handleResetSession = useCallback(() => {
    endTimeRef.current = null;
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

  const handleSubscriberNav = useCallback((target: "hoje" | "plano" | "evolucao") => {
    setMobileMenuOpen(false);
    if (target === "hoje") {
      setNavNotice("");
      setShowTodayPlan(false);
      headingRef.current?.focus();
    } else if (target === "plano") {
      setNavNotice("");
      setShowTodayPlan(true);
      setLiveAnnouncement("Plano de hoje expandido abaixo da atividade atual.");
    } else {
      setNavNotice("A área de Evolução será detalhada na próxima etapa, após a aprovação visual de Hoje.");
    }
  }, []);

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
      className="moy-sub5-page"
      data-moy-sub-hub="v5"
      data-moy-sub-state={hubState}
      data-text-zoom={isHighTextZoom ? "high" : "normal"}
    >
      {/* CONTROLES DISCRETOS DO LABORATÓRIO (SEPARADOS DA NAVEGAÇÃO DO ASSINANTE) */}
      <div className="moy-sub5-lab-bar" role="region" aria-label="Controles do laboratório MOY">
        <div className="moy-sub5-lab-inner">
          <div className="moy-sub5-lab-top">
            <span className="moy-sub5-lab-label" data-moy-sub-demo-notice="true">
              Dados ilustrativos
            </span>
            <button
              ref={labToggleRef}
              type="button"
              className="moy-sub5-lab-toggle"
              aria-expanded={labMenuOpen}
              aria-controls="sub5-lab-states-panel"
              data-moy-sub-action="toggle-lab-states"
              onClick={() => {
                if (labMenuOpen) closeLabMenuAndRestoreFocus();
                else setLabMenuOpen(true);
              }}
            >
              <span>Ver estados do protótipo</span>
              {labMenuOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
            </button>
          </div>

          {labMenuOpen && (
            <nav id="sub5-lab-states-panel" className="moy-sub5-lab-panel" aria-label="Estados do protótipo">
              <button
                type="button"
                className="moy-sub5-lab-btn"
                aria-current={hubState === "onboarding" ? "step" : undefined}
                data-moy-sub-nav="onboarding"
                onClick={() => navigateToState("onboarding")}
              >
                Primeiro acesso
              </button>
              <button
                type="button"
                className="moy-sub5-lab-btn"
                aria-current={hubState === "today-plan" ? "step" : undefined}
                data-moy-sub-nav="today-plan"
                onClick={() => navigateToState("today-plan")}
              >
                Plano de hoje
              </button>
              <button
                type="button"
                className="moy-sub5-lab-btn"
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

      {/* ================= ESTADO B: "HOJE" — COMPOSIÇÃO AZUL-MARINHO #082446 ================= */}
      {hubState === "today-plan" && (
        <div className="moy-sub5-shell" data-moy-sub-dark-shell="true">
          {/* CABEÇALHO MOBILE COMPACTO */}
          <header className="moy-sub5-mobile-header">
            <MoyDarkBrandLockup />
            <button
              ref={mobileMenuBtnRef}
              type="button"
              className="moy-sub5-menu-btn"
              aria-label={mobileMenuOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
              aria-expanded={mobileMenuOpen}
              aria-controls="sub5-mobile-nav-drawer"
              data-moy-sub-action="toggle-mobile-nav"
              onClick={() => {
                if (mobileMenuOpen) closeMobileMenuAndRestoreFocus();
                else setMobileMenuOpen(true);
              }}
            >
              {mobileMenuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
            </button>
          </header>

          {mobileMenuOpen && (
            <nav
              id="sub5-mobile-nav-drawer"
              className="moy-sub5-mobile-drawer"
              aria-label="Navegação da Central de Estudos"
            >
              <button
                type="button"
                className="moy-sub5-nav-item"
                aria-current="page"
                onClick={() => handleSubscriberNav("hoje")}
              >
                Hoje
              </button>
              <button
                type="button"
                className="moy-sub5-nav-item"
                onClick={() => handleSubscriberNav("plano")}
              >
                Meu plano
              </button>
              <button
                type="button"
                className="moy-sub5-nav-item"
                onClick={() => handleSubscriberNav("evolucao")}
              >
                Evolução
              </button>
            </nav>
          )}

          {/* NAVEGAÇÃO LATERAL COMPACTA (NOTEBOOK / DESKTOP) */}
          <aside className="moy-sub5-sidebar" aria-label="Navegação principal do assinante">
            <MoyDarkBrandLockup />
            <nav aria-label="Seções da Central de Estudos">
              <ul className="moy-sub5-nav-list">
                <li>
                  <button
                    type="button"
                    className="moy-sub5-nav-item"
                    aria-current="page"
                    data-moy-sub-sidebar="hoje"
                    onClick={() => handleSubscriberNav("hoje")}
                  >
                    Hoje
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="moy-sub5-nav-item"
                    data-moy-sub-sidebar="plano"
                    onClick={() => handleSubscriberNav("plano")}
                  >
                    Meu plano
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="moy-sub5-nav-item"
                    data-moy-sub-sidebar="evolucao"
                    onClick={() => handleSubscriberNav("evolucao")}
                  >
                    Evolução
                  </button>
                </li>
              </ul>
            </nav>
          </aside>

          {/* ÁREA CENTRAL DE FOCO NA PRÓXIMA ATIVIDADE */}
          <main id="conteudo-principal" className="moy-sub5-content">
            <div className="moy-sub5-head">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="moy-sub5-h1"
                data-moy-sub-heading="today-plan"
              >
                Hoje
              </h1>
              <p className="moy-sub5-exam-line olivio-no-justify">
                {examCompactLabel} · {roleCompactLabel}
              </p>
              <div className="moy-sub5-meta-row">
                <strong style={{ color: "#FFFFFF" }} data-moy-sub-total-planned="true">
                  {plannedLabel}
                </strong>
                <span className="moy-sub5-meta-sep" aria-hidden="true">|</span>
                <button
                  type="button"
                  className="moy-sub5-link-dark"
                  aria-expanded={showTimePicker}
                  aria-controls="sub5-time-drawer"
                  data-moy-sub-action="toggle-time-picker"
                  onClick={() => setShowTimePicker((prev) => !prev)}
                >
                  Ajustar tempo
                </button>
              </div>
            </div>

            {navNotice && (
              <div className="moy-sub5-notice" role="status" data-moy-sub-nav-notice="true">
                <span>{navNotice}</span>
                <button
                  type="button"
                  className="moy-sub5-link-dark"
                  onClick={() => setNavNotice("")}
                >
                  Fechar
                </button>
              </div>
            )}

            {showTimePicker && (
              <div
                id="sub5-time-drawer"
                className="moy-sub5-time-drawer"
                role="region"
                aria-label="Ajustar tempo planejado para hoje"
              >
                <span style={{ fontSize: "0.875rem", fontWeight: 700 }}>
                  Quanto tempo você tem hoje?
                </span>
                <div className="moy-sub5-time-options" role="group" aria-label="Durações disponíveis">
                  {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                    const active = opt.minutes === selectedMinutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        className="moy-sub5-time-btn"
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

            {/* QUADRO PROTAGONISTA DA ATIVIDADE ATUAL (PRONTO OU INTERROMPIDO) */}
            <section
              className="moy-sub5-focus-frame"
              aria-labelledby="sub5-activity-topic"
              data-moy-sub-block="primary"
              data-moy-sub-resume-card={hasInterruptedSession ? "true" : undefined}
            >
              <p className="moy-sub5-frame-kicker olivio-no-justify">
                {hasInterruptedSession ? "Em andamento" : "Próxima atividade"}
              </p>

              <p
                className="moy-sub5-frame-meta olivio-no-justify"
                data-moy-sub-current-duration="true"
              >
                {currentActivity.subject} ·{" "}
                {hasInterruptedSession
                  ? `${formatMMSS(remainingMs / 1000)} restantes`
                  : `${currentActivity.minutes} min`}
              </p>

              <h2 id="sub5-activity-topic" className="moy-sub5-frame-topic">
                {currentActivity.topic}
              </h2>

              <p
                className="moy-sub5-frame-desc olivio-no-justify"
                data-moy-sub-instruction="true"
              >
                {getConcreteInstruction(currentActivity.id)}
              </p>

              {hasInterruptedSession && (
                <div className="moy-sub5-resume-block" data-moy-sub-resume-block="true">
                  <div className="moy-sub5-progress-track" aria-hidden="true">
                    <div
                      className="moy-sub5-progress-fill"
                      style={{ width: `${Math.max(8, progressPct)}%` }}
                    />
                  </div>
                  <p className="moy-sub5-resume-text olivio-no-justify" data-moy-sub-next-step="true">
                    Próximo passo: {nextUnfinishedStep.title}
                  </p>
                  <p className="moy-sub5-resume-sub olivio-no-justify">
                    {completedStepIds.length} de {SESSION_CHECKLIST_STEPS.length} passos concluídos
                  </p>
                </div>
              )}

              <div className="moy-sub5-actions">
                {hasInterruptedSession ? (
                  <>
                    <button
                      type="button"
                      className="moy-sub5-cta"
                      data-moy-sub-action="resume-saved"
                      onClick={() => handleStartActivity(safeActiveIndex)}
                    >
                      <span>Retomar estudo</span>
                    </button>
                    <button
                      type="button"
                      className="moy-sub5-link-dark"
                      data-moy-sub-action="restart-from-plan"
                      onClick={handleResetSession}
                    >
                      Reiniciar bloco
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="moy-sub5-cta"
                    data-moy-sub-action="start-recommended"
                    onClick={() => handleStartActivity(safeActiveIndex)}
                  >
                    <span>Iniciar estudo</span>
                  </button>
                )}
              </div>
            </section>

            {/* PROGRAMAÇÃO RESTANTE RECOLHIDA POR PADRÃO EM "VER PLANO DE HOJE" */}
            <div className="moy-sub5-plan-wrap" data-moy-sub-block="secondary">
              <button
                type="button"
                className="moy-sub5-plan-toggle"
                aria-expanded={showTodayPlan}
                aria-controls="sub5-today-plan-panel"
                data-moy-sub-action="toggle-today-plan"
                onClick={() => setShowTodayPlan((prev) => !prev)}
              >
                <span>Ver plano de hoje</span>
                {showTodayPlan ? (
                  <ChevronUp size={18} aria-hidden="true" />
                ) : (
                  <ChevronDown size={18} aria-hidden="true" />
                )}
              </button>

              {showTodayPlan && (
                <div id="sub5-today-plan-panel" data-moy-sub-plan-panel="true">
                  <ol className="moy-sub5-plan-list">
                    {remainingPlanItems.map(({ item, idx }) => (
                      <li key={item.id} className="moy-sub5-plan-item" data-moy-sub-plan-item={item.id}>
                        <button
                          type="button"
                          className="moy-sub5-plan-row-btn"
                          onClick={() => handleSelectUpcoming(idx)}
                        >
                          <span className="moy-sub5-plan-num">0{idx + 1}</span>
                          <span className="moy-sub5-plan-body">
                            <span className="moy-sub5-plan-subj">{item.subject}</span>
                            <span className="moy-sub5-plan-topic">{item.topic}</span>
                          </span>
                          <span className="moy-sub5-plan-time">
                            <span>{item.minutes} min</span>
                            <ChevronRight size={16} aria-hidden="true" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  <div style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="moy-sub5-link-dark"
                      data-moy-sub-action="edit-onboarding"
                      onClick={() => navigateToState("onboarding")}
                    >
                      <span>Alterar concurso ou cargo</span>
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      )}

      {/* ================= ESTADO A (PRESERVADO): PRIMEIRO ACESSO ================= */}
      {hubState === "onboarding" && (
        <main id="conteudo-principal" className="moy-sub5-light-main">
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
                  className="moy-sub2-h1"
                  data-moy-sub-heading="onboarding"
                >
                  Configurar plano de estudos
                </h1>
                <p className="moy-sub2-subtitle olivio-no-justify">
                  Escolha o concurso, o cargo e o tempo disponível hoje.
                </p>
              </div>

              <section className="moy-sub2-step-group" aria-labelledby="sub5-exam-label">
                <h2 id="sub5-exam-label" className="moy-sub2-step-label">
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
                            {active ? <Check size={18} strokeWidth={2.75} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="moy-sub2-step-group" aria-labelledby="sub5-role-label">
                <h2 id="sub5-role-label" className="moy-sub2-step-label">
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

              <section className="moy-sub2-step-group" aria-labelledby="sub5-time-label">
                <h2 id="sub5-time-label" className="moy-sub2-step-label">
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
                <section className="moy-sub2-white-panel" aria-labelledby="sub5-preview-title">
                  <div>
                    <h2 id="sub5-preview-title" className="moy-sub2-h2">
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
                    onClick={() => navigateToState("today-plan")}
                  >
                    <span>Ir para Hoje</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </section>
              </div>
            </aside>
          </div>
        </main>
      )}

      {/* ================= ESTADO C (PRESERVADO): SESSÃO EM ANDAMENTO ================= */}
      {hubState === "active-session" && (
        <main id="conteudo-principal" className="moy-sub5-light-main">
          <div className="moy-sub2-top-bar">
            <div style={{ minWidth: 0 }}>
              <p className="moy-sub2-eyebrow olivio-no-justify">
                <span className="moy-sub2-eyebrow-bar" aria-hidden="true" />
                <span>SESSÃO EM ANDAMENTO · ETAPA 0{safeActiveIndex + 1} DE 0{planItems.length}</span>
              </p>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="moy-sub2-h1"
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
                className="moy-sub2-link-btn"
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
              <section aria-labelledby="sub5-checklist-title">
                <div className="moy-sub2-section-head">
                  <h2 id="sub5-checklist-title" className="moy-sub2-h2">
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
                          <span className="moy-sub2-row-end" style={{ fontSize: "0.8125rem", opacity: 0.72 }}>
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
                <section className="moy-sub2-white-panel" aria-labelledby="sub5-timer-title">
                  <h2 id="sub5-timer-title" className="moy-sub2-h2" style={{ textAlign: "center" }}>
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
                        className="moy-sub2-link-btn"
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
        </main>
      )}

      <div className="moy-sub5-sr-only" role="status" aria-live="polite" data-moy-sub-live="true">
        {liveAnnouncement}
      </div>
    </div>
  );
}
