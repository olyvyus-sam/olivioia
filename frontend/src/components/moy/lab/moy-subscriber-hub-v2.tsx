"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MoyProgressRing } from "./moy-progress-ring";
import {
  buildDailyPlanItems,
  DAILY_PLAN_TIME_OPTIONS,
  getDailyPlanOption,
  SESSION_CHECKLIST_STEPS,
  SUBSCRIBER_EXAMS,
  type DailyPlanDurationMinutes,
  type SubscriberHubState,
} from "./moy-subscriber-data";
import "./moy-subscriber-hub-v2.css";

function formatMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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

export function MoySubscriberHubV2() {
  // Tela de referência: Plano de Hoje por padrão (com suporte a ?etapa=onboarding|today-plan|active-session)
  const [hubState, setHubState] = useState<SubscriberHubState>("today-plan");

  // Estado A — Primeiro acesso
  const [selectedExamId, setSelectedExamId] = useState<string>(SUBSCRIBER_EXAMS[0].id);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(SUBSCRIBER_EXAMS[0].roles[0].id);
  const [selectedMinutes, setSelectedMinutes] = useState<DailyPlanDurationMinutes>(100);

  // Estado B — Plano de hoje
  const [activeActivityIndex, setActiveActivityIndex] = useState<number>(0);

  // Estado C — Sessão em andamento
  const [sessionStatus, setSessionStatus] = useState<"idle" | "running" | "paused" | "completed">("idle");
  const [remainingMs, setRemainingMs] = useState<number>(35 * 60 * 1000);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [hasInterruptedSession, setHasInterruptedSession] = useState<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");

  const endTimeRef = useRef<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const shouldFocusHeadingRef = useRef<boolean>(false);

  // Detecção de ampliação textual real (150% / 200%)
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

  // Destino determinístico de foco ao transitar entre estados (A <-> B <-> C)
  useEffect(() => {
    if (!shouldFocusHeadingRef.current) return;
    shouldFocusHeadingRef.current = false;
    const raf = window.requestAnimationFrame(() => {
      headingRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [hubState]);

  const navigateToState = useCallback((next: SubscriberHubState) => {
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
  const timeOption = useMemo(() => getDailyPlanOption(selectedMinutes), [selectedMinutes]);
  const currentActivity = planItems[activeActivityIndex] ?? planItems[0];

  const handleSelectExam = useCallback((examId: string) => {
    const found = SUBSCRIBER_EXAMS.find((e) => e.id === examId) ?? SUBSCRIBER_EXAMS[0];
    setSelectedExamId(found.id);
    setSelectedRoleId(found.roles[0].id);
  }, []);

  const handleSelectMinutes = useCallback((mins: DailyPlanDurationMinutes) => {
    setSelectedMinutes(mins);
    const items = buildDailyPlanItems(mins);
    setActiveActivityIndex(0);
    endTimeRef.current = null;
    setSessionStatus("idle");
    setHasInterruptedSession(false);
    setCompletedStepIds([]);
    setRemainingMs(items[0].minutes * 60 * 1000);
  }, []);

  // Sincronização temporal absoluta do cronômetro
  const syncTimer = useCallback(() => {
    if (endTimeRef.current === null) return;
    const left = endTimeRef.current - Date.now();
    if (left <= 0) {
      endTimeRef.current = null;
      setRemainingMs(0);
      setSessionStatus("completed");
      setHasInterruptedSession(false);
      setLiveAnnouncement("Atividade concluída. Mais um passo na sua preparação.");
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
    (index = 0) => {
      const target = planItems[index] ?? planItems[0];
      const isResumingSame =
        hasInterruptedSession && index === activeActivityIndex && remainingMs > 0;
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
    [activeActivityIndex, hasInterruptedSession, planItems, remainingMs]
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
    setLiveAnnouncement(
      "Sessão interrompida e ponto salvo para retomar exatamente de onde você parou."
    );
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

  // Dimensionamento proporcional dos anéis sob zoom 100% / 150% / 200%
  const evoRingSize = rootFontScale <= 1.05 ? 76 : rootFontScale <= 1.6 ? 116 : 156;
  const timerRingSize = rootFontScale <= 1.05 ? 180 : rootFontScale <= 1.6 ? 224 : 260;
  const timerRadius = 74;
  const timerCirc = 2 * Math.PI * timerRadius;
  const totalBlockMs = currentActivity.minutes * 60 * 1000;
  const elapsedFrac =
    totalBlockMs > 0
      ? Math.min(1, Math.max(0, (totalBlockMs - remainingMs) / totalBlockMs))
      : 0;
  const timerDashOffset = timerCirc * (1 - elapsedFrac);
  const progressPct = Math.round(elapsedFrac * 100);

  return (
    <div
      lang="pt-BR"
      className="moy-sub2-page"
      data-moy-sub-hub="v2"
      data-moy-sub-state={hubState}
      data-text-zoom={isHighTextZoom ? "high" : "normal"}
    >
      <header className="moy-sub2-header">
        <div className="moy-sub2-header-inner">
          <div className="moy-sub2-brand-group">
            <MoyLogo variant="header-signature" />
            <span className="moy-sub2-brand-sep" aria-hidden="true" />
            <span className="moy-sub2-brand-context">Central de Estudos</span>
            <span className="moy-sub2-demo-note">Exemplo ilustrativo</span>
          </div>

          <nav
            className="moy-sub2-nav"
            aria-label="Etapas da Central de Estudos"
          >
            <button
              type="button"
              className="moy-sub2-nav-btn"
              aria-current={hubState === "onboarding" ? "step" : undefined}
              data-moy-sub-nav="onboarding"
              onClick={() => navigateToState("onboarding")}
            >
              <span className="moy-sub2-nav-num" aria-hidden="true">01</span>
              <span>Primeiro acesso</span>
            </button>
            <button
              type="button"
              className="moy-sub2-nav-btn"
              aria-current={hubState === "today-plan" ? "step" : undefined}
              data-moy-sub-nav="today-plan"
              onClick={() => navigateToState("today-plan")}
            >
              <span className="moy-sub2-nav-num" aria-hidden="true">02</span>
              <span>Plano de hoje</span>
            </button>
            <button
              type="button"
              className="moy-sub2-nav-btn"
              aria-current={hubState === "active-session" ? "step" : undefined}
              data-moy-sub-nav="active-session"
              onClick={() => navigateToState("active-session")}
            >
              <span className="moy-sub2-nav-num" aria-hidden="true">03</span>
              <span>Sessão em andamento</span>
            </button>
          </nav>
        </div>
      </header>

      <main id="conteudo-principal" className="moy-sub2-main">
        {/* ================= ESTADO B (REFERÊNCIA): PLANO DE HOJE ================= */}
        {hubState === "today-plan" && (
          <>
            <div className="moy-sub2-top-bar">
              <div style={{ minWidth: 0 }}>
                <p className="moy-sub2-eyebrow olivio-no-justify">
                  <span className="moy-sub2-eyebrow-bar" aria-hidden="true" />
                  <span>PLANO DE HOJE · {selectedExam.name}</span>
                </p>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="moy-sub2-h1"
                  data-moy-sub-heading="today-plan"
                >
                  {hasInterruptedSession ? (
                    <>
                      Continue de onde{ }
                      <span className="moy-sub2-h1-accent">você parou.</span>
                    </>
                  ) : (
                    <>
                      Seu estudo de hoje{ }
                      <span className="moy-sub2-h1-accent">já está pronto.</span>
                    </>
                  )}
                </h1>
                <p className="moy-sub2-subtitle olivio-no-justify">
                  {selectedRole.name} · {timeOption.totalLabel} ({planItems.length} atividades organizadas).
                </p>
              </div>

              <div className="moy-sub2-time-wrap">
                <p className="moy-sub2-time-label olivio-no-justify">
                  Quanto tempo você tem hoje?
                </p>
                <div
                  className="moy-sub2-time-seg"
                  role="group"
                  aria-label="Ajustar disponibilidade de hoje"
                >
                  {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                    const active = opt.minutes === selectedMinutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        className="moy-sub2-time-btn"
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
            </div>

            <div className="moy-sub2-grid">
              <div className="moy-sub2-col" data-moy-sub-block="primary">
                {/* BLOCO PROTAGONISTA AZUL-MARINHO (Hierarquia Fold 3 + Acabamento Fold 4) */}
                <section
                  className="moy-sub2-hero-navy"
                  aria-labelledby="sub2-now-title"
                  data-moy-sub-hero-card="true"
                  data-moy-sub-resume-card={hasInterruptedSession ? "true" : undefined}
                >
                  <StageArcs stroke="rgba(234, 115, 26, 0.22)" />

                  <div className="moy-sub2-hero-content">
                    <div className="moy-sub2-hero-meta">
                      <p className="moy-sub2-hero-kicker olivio-no-justify">
                        {hasInterruptedSession
                          ? "SESSÃO INTERROMPIDA · PONTO SALVO"
                          : `PRIORIDADE AGORA · ETAPA 0${activeActivityIndex + 1} DE 0${planItems.length}`}
                      </p>
                      <p className="moy-sub2-hero-duration olivio-no-justify">
                        <Clock size={17} aria-hidden="true" />
                        <span>
                          {hasInterruptedSession
                            ? `${formatMMSS(remainingMs / 1000)} restantes`
                            : `${currentActivity.minutes} min`}
                        </span>
                      </p>
                    </div>

                    <div>
                      <p className="moy-sub2-hero-subject olivio-no-justify">
                        {currentActivity.subject}
                      </p>
                      <h2 id="sub2-now-title" className="moy-sub2-hero-topic">
                        {currentActivity.topic}
                      </h2>
                      <p className="moy-sub2-hero-desc olivio-no-justify">
                        {currentActivity.activity}
                      </p>
                    </div>

                    {hasInterruptedSession && (
                      <div className="moy-sub2-resume-strip">
                        <div className="moy-sub2-resume-track" aria-hidden="true">
                          <div
                            className="moy-sub2-resume-fill"
                            style={{ width: `${Math.max(8, progressPct)}%` }}
                          />
                        </div>
                        <div className="moy-sub2-resume-stats">
                          <span>
                            {completedStepIds.length} de {SESSION_CHECKLIST_STEPS.length} passos concluídos
                          </span>
                          <span>Próximo: {nextUnfinishedStep.title}</span>
                        </div>
                      </div>
                    )}

                    <div className="moy-sub2-hero-divider" aria-hidden="true" />

                    <p className="moy-sub2-hero-reason olivio-no-justify" data-moy-sub-reason-box="true">
                      <strong>Por que este assunto agora:</strong> {currentActivity.whyStudy}
                    </p>

                    <div className="moy-sub2-hero-actions">
                      {hasInterruptedSession ? (
                        <>
                          <button
                            type="button"
                            className="moy-sub2-cta-orange"
                            data-moy-sub-action="resume-saved"
                            onClick={() => handleStartActivity(activeActivityIndex)}
                          >
                            <Play size={18} aria-hidden="true" />
                            <span>Retomar de onde parei</span>
                            <ArrowRight size={18} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="moy-sub2-link-btn moy-sub2-link-btn--on-navy"
                            data-moy-sub-action="restart-from-plan"
                            onClick={handleResetSession}
                          >
                            <span>Reiniciar este bloco</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="moy-sub2-cta-orange"
                          data-moy-sub-action="start-recommended"
                          onClick={() => handleStartActivity(activeActivityIndex)}
                        >
                          <Play size={18} aria-hidden="true" />
                          <span>Iniciar estudo agora</span>
                          <ArrowRight size={18} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* SEQUÊNCIA DO DIA (Lista editorial limpa estilo Fold 4, sem caixas aninhadas) */}
                <section aria-labelledby="sub2-seq-title">
                  <div className="moy-sub2-section-head">
                    <h2 id="sub2-seq-title" className="moy-sub2-h2">
                      Sequência de hoje
                    </h2>
                    <p className="moy-sub2-meta-text olivio-no-justify">
                      {timeOption.totalLabel}
                    </p>
                  </div>

                  <div className="moy-sub2-dist-bar" aria-hidden="true">
                    {planItems.map((it, idx) => (
                      <span
                        key={it.id}
                        className={`moy-sub2-dist-seg moy-sub2-dist-seg--${idx % 3}`}
                        style={{ flex: it.minutes }}
                      />
                    ))}
                  </div>

                  <ul className="moy-sub2-list">
                    {planItems.map((item, idx) => {
                      const isCurrent = idx === activeActivityIndex;
                      return (
                        <li key={item.id} className="moy-sub2-list-item">
                          <button
                            type="button"
                            className="moy-sub2-row-btn"
                            aria-current={isCurrent ? "true" : undefined}
                            data-moy-sub-seq-item={item.id}
                            onClick={() => handleStartActivity(idx)}
                          >
                            <span className="moy-sub2-row-num">0{idx + 1}</span>
                            <span className="moy-sub2-row-body">
                              <span className="moy-sub2-row-subject">{item.subject}</span>
                              <span className="moy-sub2-row-title">{item.topic}</span>
                              <span className="moy-sub2-row-sub">{item.activity}</span>
                            </span>
                            <span className="moy-sub2-row-end">
                              <span>{item.minutes} min</span>
                              <ChevronRight size={18} aria-hidden="true" />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>

              {/* COLUNA SECUNDÁRIA (Palco marfim + painel branco elevado, DNA Fold 4) */}
              <aside className="moy-sub2-col" data-moy-sub-block="secondary">
                <div className="moy-sub2-ivory-stage">
                  <StageArcs stroke="rgba(234, 115, 26, 0.20)" />
                  <section
                    className="moy-sub2-white-panel"
                    aria-labelledby="sub2-evo-title"
                  >
                    <div>
                      <h2 id="sub2-evo-title" className="moy-sub2-h2">
                        Evolução nas disciplinas
                      </h2>
                      <p className="moy-sub2-meta-text olivio-no-justify" style={{ marginTop: 4 }}>
                        Referência ilustrativa do seu ritmo atual
                      </p>
                    </div>

                    <ul className="moy-sub2-evo-list">
                      {planItems.map((item, idx) => (
                        <li key={item.id} className="moy-sub2-evo-item">
                          <div
                            className="moy-sub2-evo-ring"
                            style={{ width: evoRingSize, height: evoRingSize }}
                            data-moy-sub-ring="true"
                          >
                            <MoyProgressRing
                              progress={item.progress}
                              size={evoRingSize}
                              label={item.subject}
                              delayMs={idx * 100}
                              trigger={true}
                              reducedMotion={false}
                            />
                            <span className="moy-sub2-ring-pct" data-moy-sub-ring-pct="true">
                              {item.progress}%
                            </span>
                          </div>
                          <div className="moy-sub2-evo-text">
                            <span className="moy-sub2-row-title">{item.subject}</span>
                            <span className="moy-sub2-row-sub">{item.topic}</span>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div>
                      <button
                        type="button"
                        className="moy-sub2-link-btn"
                        data-moy-sub-action="edit-onboarding"
                        onClick={() => navigateToState("onboarding")}
                      >
                        <span>Alterar concurso ou cargo</span>
                        <ChevronRight size={17} aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                </div>
              </aside>
            </div>
          </>
        )}

        {/* ================= ESTADO A: PRIMEIRO ACESSO ================= */}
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
                  className="moy-sub2-h1"
                  data-moy-sub-heading="onboarding"
                >
                  Vamos montar o seu{ }
                  <span className="moy-sub2-h1-accent">plano de estudos.</span>
                </h1>
                <p className="moy-sub2-subtitle olivio-no-justify">
                  Escolha o concurso, o cargo e o tempo disponível hoje. A MOY organiza sua rotina em segundos.
                </p>
              </div>

              <section className="moy-sub2-step-group" aria-labelledby="sub2-exam-label">
                <h2 id="sub2-exam-label" className="moy-sub2-step-label">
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

              <section className="moy-sub2-step-group" aria-labelledby="sub2-role-label">
                <h2 id="sub2-role-label" className="moy-sub2-step-label">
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

              <section className="moy-sub2-step-group" aria-labelledby="sub2-time-label">
                <h2 id="sub2-time-label" className="moy-sub2-step-label">
                  3. Quanto tempo você tem hoje?
                </h2>
                <div
                  className="moy-sub2-time-seg"
                  role="group"
                  aria-label="Disponibilidade diária de estudos"
                >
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
                <section
                  className="moy-sub2-white-panel"
                  aria-labelledby="sub2-preview-title"
                >
                  <div>
                    <p className="moy-sub2-eyebrow olivio-no-justify">
                      <span className="moy-sub2-eyebrow-bar" aria-hidden="true" />
                      <span>PRÉVIA DO SEU PLANO</span>
                    </p>
                    <h2 id="sub2-preview-title" className="moy-sub2-h2">
                      {selectedExam.name} · {timeOption.totalLabel}
                    </h2>
                    <p className="moy-sub2-meta-text olivio-no-justify" style={{ marginTop: 4 }}>
                      {selectedRole.name} ({selectedRole.education})
                    </p>
                  </div>

                  <div className="moy-sub2-dist-bar" aria-hidden="true">
                    {planItems.map((it, idx) => (
                      <span
                        key={it.id}
                        className={`moy-sub2-dist-seg moy-sub2-dist-seg--${idx % 3}`}
                        style={{ flex: it.minutes }}
                      />
                    ))}
                  </div>

                  <ul className="moy-sub2-list">
                    {planItems.map((item, idx) => (
                      <li
                        key={item.id}
                        className="moy-sub2-list-item"
                        style={{
                          paddingBlock: 12,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "baseline",
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <span className="moy-sub2-row-subject" style={{ display: "block" }}>
                            0{idx + 1} · {item.subject}
                          </span>
                          <span className="moy-sub2-row-title">{item.topic}</span>
                        </div>
                        <span className="moy-sub2-row-end">{item.minutes} min</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className="moy-sub2-cta-navy"
                    data-moy-sub-action="build-plan"
                    onClick={() => {
                      setLiveAnnouncement(
                        `Plano de hoje montado para ${selectedRole.name} com ${timeOption.totalLabel}.`
                      );
                      navigateToState("today-plan");
                    }}
                  >
                    <span>Montar meu plano de hoje</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>

                  <p className="moy-sub2-demo-note olivio-no-justify" style={{ margin: 0 }}>
                    Demonstração isolada com dados ilustrativos — nenhuma informação é enviada ao servidor.
                  </p>
                </section>
              </div>
            </aside>
          </div>
        )}

        {/* ================= ESTADO C: SESSÃO EM ANDAMENTO ================= */}
        {hubState === "active-session" && (
          <>
            <div className="moy-sub2-top-bar">
              <div style={{ minWidth: 0 }}>
                <p className="moy-sub2-eyebrow olivio-no-justify">
                  <span className="moy-sub2-eyebrow-bar" aria-hidden="true" />
                  <span>SESSÃO EM ANDAMENTO · ETAPA 0{activeActivityIndex + 1} DE 0{planItems.length}</span>
                </p>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="moy-sub2-h1"
                  data-moy-sub-heading="active-session"
                >
                  {currentActivity.subject}:{ }
                  <span className="moy-sub2-h1-accent">{currentActivity.topic}</span>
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
                  <span>Voltar ao plano de hoje</span>
                </button>
              </div>
            </div>

            <div className="moy-sub2-grid moy-sub2-grid--session">
              <div className="moy-sub2-col" data-moy-sub-block="primary">
                <div className="moy-sub2-orientation">
                  <p className="moy-sub2-step-label olivio-no-justify">
                    Foco deste bloco
                  </p>
                  <p className="moy-sub2-subtitle olivio-no-justify" style={{ marginTop: 0 }}>
                    {currentActivity.whyStudy}
                  </p>
                </div>

                <section aria-labelledby="sub2-checklist-title">
                  <div className="moy-sub2-section-head">
                    <h2 id="sub2-checklist-title" className="moy-sub2-h2">
                      Roteiro deste bloco
                    </h2>
                    <p className="moy-sub2-meta-text olivio-no-justify" data-moy-sub-checklist-summary="true">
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
                  <section
                    className="moy-sub2-white-panel"
                    aria-labelledby="sub2-timer-title"
                  >
                    <h2 id="sub2-timer-title" className="moy-sub2-h2" style={{ textAlign: "center" }}>
                      Tempo da sessão
                    </h2>

                    <div className="moy-sub2-timer-wrap">
                      <div
                        className="moy-sub2-timer-ring"
                        style={{ width: timerRingSize, height: timerRingSize }}
                        data-moy-sub-timer-ring="true"
                      >
                        <svg
                          width={timerRingSize}
                          height={timerRingSize}
                          viewBox="0 0 180 180"
                          aria-hidden="true"
                        >
                          <circle
                            cx="90"
                            cy="90"
                            r={timerRadius}
                            fill="none"
                            stroke="#F4F1E8"
                            strokeWidth="11"
                          />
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
                        <span
                          className="moy-sub2-timer-readout"
                          data-moy-sub-timer-readout="true"
                        >
                          {formatMMSS(remainingMs / 1000)}
                        </span>
                      </div>

                      <p className="moy-sub2-timer-status text-center">
                        {sessionStatus === "running"
                          ? "Sessão em andamento — foco ativo"
                          : sessionStatus === "paused"
                            ? "Sessão pausada — ponto preservado"
                            : sessionStatus === "completed"
                              ? "Bloco concluído. Excelente avanço."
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
                          <span>
                            {sessionStatus === "paused" ? "Retomar sessão" : "Iniciar sessão"}
                          </span>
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
          </>
        )}

        <div
          className="moy-sub2-sr-only"
          role="status"
          aria-live="polite"
          data-moy-sub-live="true"
        >
          {liveAnnouncement}
        </div>
      </main>
    </div>
  );
}
