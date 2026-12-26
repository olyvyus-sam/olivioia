"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Clock,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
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
import "./moy-subscriber-hub.css";

function formatMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function MoySubscriberHub() {
  const [hubState, setHubState] = useState<SubscriberHubState>("onboarding");

  // Estado A — Primeiro acesso
  const [selectedExamId, setSelectedExamId] = useState<string>(
    SUBSCRIBER_EXAMS[0].id
  );
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    SUBSCRIBER_EXAMS[0].roles[0].id
  );
  const [selectedMinutes, setSelectedMinutes] =
    useState<DailyPlanDurationMinutes>(100);

  // Estado B — Plano de hoje
  const [showReason, setShowReason] = useState<boolean>(true);
  const [activeActivityIndex, setActiveActivityIndex] = useState<number>(0);

  // Estado C — Sessão em andamento (Iniciar, Interromper e Retomar)
  const [sessionStatus, setSessionStatus] = useState<
    "idle" | "running" | "paused" | "completed"
  >("idle");
  const [remainingMs, setRemainingMs] = useState<number>(35 * 60 * 1000);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [hasInterruptedSession, setHasInterruptedSession] =
    useState<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");
  const endTimeRef = useRef<number | null>(null);

  // Detecção de ampliação textual real (150% / 200%) para reflow e anéis proporcionais
  const [rootFontScale, setRootFontScale] = useState<number>(1);
  const [isHighTextZoom, setIsHighTextZoom] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncZoom = () => {
      const fs = parseFloat(
        window.getComputedStyle(document.documentElement).fontSize || "16"
      );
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

  const selectedExam = useMemo(
    () =>
      SUBSCRIBER_EXAMS.find((e) => e.id === selectedExamId) ??
      SUBSCRIBER_EXAMS[0],
    [selectedExamId]
  );

  const selectedRole = useMemo(
    () =>
      selectedExam.roles.find((r) => r.id === selectedRoleId) ??
      selectedExam.roles[0],
    [selectedExam, selectedRoleId]
  );

  const planItems = useMemo(
    () => buildDailyPlanItems(selectedMinutes),
    [selectedMinutes]
  );

  const timeOption = useMemo(
    () => getDailyPlanOption(selectedMinutes),
    [selectedMinutes]
  );

  const currentActivity = planItems[activeActivityIndex] ?? planItems[0];

  const handleSelectExam = useCallback((examId: string) => {
    const found =
      SUBSCRIBER_EXAMS.find((e) => e.id === examId) ?? SUBSCRIBER_EXAMS[0];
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

  // Sincronização temporal absoluta do cronômetro da sessão
  const syncTimer = useCallback(() => {
    if (endTimeRef.current === null) return;
    const left = endTimeRef.current - Date.now();
    if (left <= 0) {
      endTimeRef.current = null;
      setRemainingMs(0);
      setSessionStatus("completed");
      setHasInterruptedSession(false);
      setLiveAnnouncement(
        "Atividade concluída. Mais um passo na sua preparação."
      );
    } else {
      setRemainingMs(left);
    }
  }, []);

  useEffect(() => {
    if (sessionStatus !== "running") return;
    if (endTimeRef.current === null) {
      endTimeRef.current = Date.now() + remainingMs;
    }
    const timer = window.setInterval(syncTimer, 250);
    const onVis = () => {
      if (!document.hidden) syncTimer();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [sessionStatus, remainingMs, syncTimer]);

  const handleStartActivity = useCallback(
    (index = 0) => {
      const target = planItems[index] ?? planItems[0];
      const isResumingSame =
        hasInterruptedSession &&
        index === activeActivityIndex &&
        remainingMs > 0;
      setActiveActivityIndex(index);
      const startMs = isResumingSame ? remainingMs : target.minutes * 60 * 1000;
      if (!isResumingSame) {
        setCompletedStepIds([]);
      }
      setRemainingMs(startMs);
      endTimeRef.current = Date.now() + startMs;
      setSessionStatus("running");
      setHasInterruptedSession(false);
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
    setHubState("today-plan");
    setLiveAnnouncement(
      "Sessão interrompida e ponto salvo para retomar de onde você parou."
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
      prev.includes(stepId)
        ? prev.filter((id) => id !== stepId)
        : [...prev, stepId]
    );
  }, []);

  const nextUnfinishedStep = useMemo(
    () =>
      SESSION_CHECKLIST_STEPS.find((s) => !completedStepIds.includes(s.id)) ??
      SESSION_CHECKLIST_STEPS[SESSION_CHECKLIST_STEPS.length - 1],
    [completedStepIds]
  );

  // Dimensionamento proporcional dos anéis sob zoom 100% / 150% / 200%
  const evoRingSize =
    rootFontScale <= 1.05 ? 88 : rootFontScale <= 1.6 ? 124 : 160;
  const timerRingSize =
    rootFontScale <= 1.05 ? 176 : rootFontScale <= 1.6 ? 220 : 256;
  const timerRadius = 74;
  const timerCirc = 2 * Math.PI * timerRadius;
  const totalBlockMs = currentActivity.minutes * 60 * 1000;
  const elapsedFrac =
    totalBlockMs > 0
      ? Math.min(1, Math.max(0, (totalBlockMs - remainingMs) / totalBlockMs))
      : 0;
  const timerDashOffset = timerCirc * (1 - elapsedFrac);

  return (
    <div
      lang="pt-BR"
      className="moy-sub-page"
      data-moy-sub-hub="true"
      data-moy-sub-state={hubState}
      data-text-zoom={isHighTextZoom ? "high" : "normal"}
    >
      <header className="moy-sub-header">
        <div className="moy-sub-header-inner">
          <div className="moy-sub-brand-row">
            <span className="moy-sub-brand-mark">
              moy<span className="moy-sub-brand-dot">.ia</span>
            </span>
            <span className="moy-sub-demo-pill">
              Central de Estudos · Exemplo ilustrativo
            </span>
          </div>

          <nav
            className="moy-sub-stepper"
            aria-label="Etapas demonstrativas da Central de Estudos"
          >
            <button
              type="button"
              className="moy-sub-step-btn"
              aria-current={hubState === "onboarding" ? "step" : undefined}
              data-moy-sub-nav="onboarding"
              onClick={() => setHubState("onboarding")}
            >
              <span className="moy-sub-step-num" aria-hidden="true">
                1
              </span>
              <span>Primeiro acesso</span>
            </button>
            <button
              type="button"
              className="moy-sub-step-btn"
              aria-current={hubState === "today-plan" ? "step" : undefined}
              data-moy-sub-nav="today-plan"
              onClick={() => setHubState("today-plan")}
            >
              <span className="moy-sub-step-num" aria-hidden="true">
                2
              </span>
              <span>Plano de hoje</span>
            </button>
            <button
              type="button"
              className="moy-sub-step-btn"
              aria-current={hubState === "active-session" ? "step" : undefined}
              data-moy-sub-nav="active-session"
              onClick={() => setHubState("active-session")}
            >
              <span className="moy-sub-step-num" aria-hidden="true">
                3
              </span>
              <span>Sessão em andamento</span>
            </button>
          </nav>
        </div>
      </header>

      <main id="conteudo-principal" className="moy-sub-main">
        {/* ================= ESTADO A: PRIMEIRO ACESSO ================= */}
        {hubState === "onboarding" && (
          <>
            <div>
              <p className="moy-sub-eyebrow olivio-no-justify">
                <span className="moy-sub-eyebrow-bar" aria-hidden="true" />
                <span>PRIMEIRO ACESSO · CONFIGURAÇÃO RÁPIDA</span>
              </p>
              <h1 className="moy-sub-h1">
                Vamos montar o seu plano de estudos.
              </h1>
              <p className="moy-sub-lead olivio-no-justify">
                Escolha o concurso, o cargo e quanto tempo você tem hoje. A MOY
                organiza sua rotina em poucos segundos (demonstração local com
                dados ilustrativos).
              </p>
            </div>

            <div className="moy-sub-grid">
              <div className="moy-sub-col" data-moy-sub-block="primary">
                <section
                  className="moy-sub-card"
                  aria-labelledby="sub-exam-title"
                >
                  <h2 id="sub-exam-title" className="moy-sub-h2">
                    1. Qual concurso você está preparando?
                  </h2>
                  <div className="moy-sub-choice-grid">
                    {SUBSCRIBER_EXAMS.map((exam) => {
                      const active = exam.id === selectedExam.id;
                      return (
                        <button
                          key={exam.id}
                          type="button"
                          className="moy-sub-choice"
                          aria-pressed={active}
                          data-moy-sub-exam={exam.id}
                          onClick={() => handleSelectExam(exam.id)}
                        >
                          <span>
                            <span className="moy-sub-choice-title">
                              {exam.name}
                            </span>
                            <span className="moy-sub-choice-sub">
                              {exam.area}
                            </span>
                          </span>
                          {active && (
                            <Check
                              size={20}
                              strokeWidth={2.6}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section
                  className="moy-sub-card"
                  aria-labelledby="sub-role-title"
                >
                  <h2 id="sub-role-title" className="moy-sub-h2">
                    2. Escolha o seu cargo
                  </h2>
                  <div className="moy-sub-choice-grid moy-sub-choice-grid--2">
                    {selectedExam.roles.map((role) => {
                      const active = role.id === selectedRole.id;
                      return (
                        <button
                          key={role.id}
                          type="button"
                          className="moy-sub-choice"
                          aria-pressed={active}
                          data-moy-sub-role={role.id}
                          onClick={() => setSelectedRoleId(role.id)}
                        >
                          <span>
                            <span className="moy-sub-choice-title">
                              {role.name}
                            </span>
                            <span className="moy-sub-choice-sub">
                              {role.education}
                            </span>
                          </span>
                          {active && (
                            <Check
                              size={20}
                              strokeWidth={2.6}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section
                  className="moy-sub-card"
                  aria-labelledby="sub-time-title"
                >
                  <h2 id="sub-time-title" className="moy-sub-h2">
                    3. Quanto tempo você tem disponível hoje?
                  </h2>
                  <div
                    className="moy-sub-time-grid"
                    role="group"
                    aria-label="Selecionar disponibilidade diária"
                  >
                    {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                      const active = opt.minutes === selectedMinutes;
                      return (
                        <button
                          key={opt.minutes}
                          type="button"
                          className="moy-sub-time-btn"
                          aria-pressed={active}
                          data-moy-sub-time={opt.minutes}
                          onClick={() => handleSelectMinutes(opt.minutes)}
                        >
                          {active && (
                            <Check
                              size={16}
                              strokeWidth={2.75}
                              aria-hidden="true"
                            />
                          )}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              <aside className="moy-sub-col" data-moy-sub-block="secondary">
                <div className="moy-sub-card moy-sub-card--hero">
                  <p className="moy-sub-eyebrow olivio-no-justify">
                    <span className="moy-sub-eyebrow-bar" aria-hidden="true" />
                    <span>RESUMO DA SUA ESCOLHA</span>
                  </p>
                  <h2 className="moy-sub-h2">Tudo pronto para começar</h2>
                  <div className="moy-sub-meta-row">
                    <span className="moy-sub-tag">
                      <BookOpen size={16} aria-hidden="true" />
                      <span>{selectedExam.name}</span>
                    </span>
                    <span className="moy-sub-tag">
                      <Clock size={16} aria-hidden="true" />
                      <span>{timeOption.totalLabel}</span>
                    </span>
                  </div>
                  <p className="moy-sub-lead olivio-no-justify">
                    <strong>Cargo:</strong> {selectedRole.name} (
                    {selectedRole.education}). {timeOption.summaryText}
                  </p>
                  <button
                    type="button"
                    className="moy-sub-cta"
                    data-moy-sub-action="build-plan"
                    onClick={() => setHubState("today-plan")}
                  >
                    <span>Montar meu plano de hoje</span>
                    <ArrowRight size={20} aria-hidden="true" />
                  </button>
                  <p
                    className="olivio-no-justify"
                    style={{
                      margin: 0,
                      fontSize: "0.8125rem",
                      color: "var(--sub-navy-muted)",
                    }}
                  >
                    Demonstração visual isolada (06-C.4) — nenhum dado pessoal é
                    salvo ou enviado ao servidor.
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}

        {/* ================= ESTADO B: PLANO DE HOJE ================= */}
        {hubState === "today-plan" && (
          <>
            <div>
              <p className="moy-sub-eyebrow olivio-no-justify">
                <span className="moy-sub-eyebrow-bar" aria-hidden="true" />
                <span>PLANO DE HOJE · {selectedExam.name.toUpperCase()}</span>
              </p>
              <h1 className="moy-sub-h1">
                {hasInterruptedSession
                  ? "Continue exatamente de onde você parou."
                  : "Seu plano de estudos para hoje está pronto."}
              </h1>
              <p className="moy-sub-lead olivio-no-justify">
                {selectedRole.name} · {timeOption.totalLabel} ({planItems.length}{" "}
                atividades organizadas).
              </p>
            </div>

            <div className="moy-sub-grid">
              <div className="moy-sub-col" data-moy-sub-block="primary">
                {/* Cartão de retomada (MOY-DIF-07) quando há sessão interrompida */}
                {hasInterruptedSession && (
                  <section
                    className="moy-sub-card moy-sub-card--resume"
                    aria-labelledby="sub-resume-title"
                    data-moy-sub-resume-card="true"
                  >
                    <p
                      className="olivio-no-justify"
                      style={{
                        margin: 0,
                        fontSize: "0.8125rem",
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "#EA731A",
                      }}
                    >
                      RETOMAR DE ONDE PAREI
                    </p>
                    <h2 id="sub-resume-title" className="moy-sub-h2">
                      {currentActivity.subject} — {currentActivity.topic}
                    </h2>
                    <p className="olivio-no-justify" style={{ margin: 0 }}>
                      Tempo restante salvo:{" "}
                      <strong>{formatMMSS(remainingMs / 1000)}</strong> ·
                      Próximo passo: <strong>{nextUnfinishedStep.title}</strong>
                      .
                    </p>
                    <div className="moy-sub-btn-row">
                      <button
                        type="button"
                        className="moy-sub-cta moy-sub-cta--orange"
                        data-moy-sub-action="resume-saved"
                        onClick={() => handleStartActivity(activeActivityIndex)}
                      >
                        <Play size={19} aria-hidden="true" />
                        <span>Retomar atividade agora</span>
                      </button>
                    </div>
                  </section>
                )}

                {/* Atividade recomendada agora */}
                <section
                  className="moy-sub-card moy-sub-card--hero"
                  aria-labelledby="sub-rec-title"
                >
                  <div className="moy-sub-meta-row">
                    <span className="moy-sub-tag">
                      <Sparkles size={16} aria-hidden="true" />
                      <span>Atividade recomendada agora</span>
                    </span>
                    <span className="moy-sub-tag">
                      <Clock size={16} aria-hidden="true" />
                      <span>{currentActivity.minutes} min estimados</span>
                    </span>
                  </div>

                  <div>
                    <p
                      className="olivio-no-justify"
                      style={{
                        margin: "0 0 4px 0",
                        fontSize: "0.9375rem",
                        fontWeight: 700,
                        color: "var(--sub-navy-soft)",
                      }}
                    >
                      {currentActivity.subject}
                    </p>
                    <h2 id="sub-rec-title" className="moy-sub-h2">
                      {currentActivity.topic}
                    </h2>
                    <p
                      className="olivio-no-justify"
                      style={{
                        margin: "6px 0 0 0",
                        color: "var(--sub-navy-soft)",
                      }}
                    >
                      {currentActivity.activity}.
                    </p>
                  </div>

                  {showReason && (
                    <div
                      className="moy-sub-reason-box"
                      data-moy-sub-reason-box="true"
                    >
                      <strong>Por que estudar isso agora?</strong>{" "}
                      {currentActivity.whyStudy}
                    </div>
                  )}

                  <div className="moy-sub-btn-row">
                    {!hasInterruptedSession && (
                      <button
                        type="button"
                        className="moy-sub-cta"
                        data-moy-sub-action="start-recommended"
                        onClick={() => handleStartActivity(activeActivityIndex)}
                      >
                        <Play size={19} aria-hidden="true" />
                        <span>Iniciar atividade agora</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="moy-sub-secondary"
                      aria-expanded={showReason}
                      data-moy-sub-action="toggle-reason"
                      onClick={() => setShowReason((p) => !p)}
                    >
                      <span>
                        {showReason
                          ? "Ocultar motivo"
                          : "Por que estudar isso?"}
                      </span>
                    </button>
                  </div>
                </section>

                {/* Demais atividades do dia + ajuste rápido de tempo */}
                <section
                  className="moy-sub-card"
                  aria-labelledby="sub-all-plan-title"
                >
                  <h2 id="sub-all-plan-title" className="moy-sub-h2">
                    Sequência completa do dia
                  </h2>
                  <ul className="moy-sub-plan-list">
                    {planItems.map((item, idx) => (
                      <li key={item.id} className="moy-sub-plan-item">
                        <div className="moy-sub-plan-info">
                          <span className="moy-sub-plan-order">
                            ETAPA {item.order} · {item.subject}
                          </span>
                          <span className="moy-sub-plan-topic">
                            {item.topic}
                          </span>
                          <span className="moy-sub-plan-act">
                            {item.activity}
                          </span>
                        </div>
                        <span className="moy-sub-plan-min">
                          {item.minutes} min
                        </span>
                        <button
                          type="button"
                          className="moy-sub-secondary"
                          data-moy-sub-start-idx={idx}
                          onClick={() => handleStartActivity(idx)}
                        >
                          <span>Estudar</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <aside className="moy-sub-col" data-moy-sub-block="secondary">
                <section
                  className="moy-sub-card"
                  aria-labelledby="sub-adjust-time-title"
                >
                  <h2 id="sub-adjust-time-title" className="moy-sub-h2">
                    Hoje tenho menos tempo?
                  </h2>
                  <p
                    className="olivio-no-justify"
                    style={{
                      margin: 0,
                      fontSize: "0.9375rem",
                      color: "var(--sub-navy-soft)",
                    }}
                  >
                    Reorganize o plano instantaneamente conforme sua rotina
                    agora:
                  </p>
                  <div
                    className="moy-sub-time-grid"
                    role="group"
                    aria-label="Ajustar tempo disponível hoje"
                  >
                    {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                      const active = opt.minutes === selectedMinutes;
                      return (
                        <button
                          key={opt.minutes}
                          type="button"
                          className="moy-sub-time-btn"
                          aria-pressed={active}
                          data-moy-sub-plan-time={opt.minutes}
                          onClick={() => handleSelectMinutes(opt.minutes)}
                        >
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section
                  className="moy-sub-card"
                  aria-labelledby="sub-evo-title"
                >
                  <h2 id="sub-evo-title" className="moy-sub-h2">
                    Sua evolução ilustrativa
                  </h2>
                  <div className="moy-sub-rings-list">
                    {planItems.map((item) => (
                      <div key={item.id} className="moy-sub-ring-row">
                        <div
                          className="moy-sub-ring-box"
                          style={{ width: evoRingSize, height: evoRingSize }}
                          data-moy-sub-ring="true"
                        >
                          <MoyProgressRing
                            progress={item.progress}
                            label={item.subject}
                            delayMs={item.delayMs}
                            trigger={true}
                            reducedMotion={false}
                            size={evoRingSize}
                          />
                          <span
                            className="moy-sub-ring-pct"
                            data-moy-sub-ring-pct="true"
                          >
                            {item.progress}%
                          </span>
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <span className="moy-sub-choice-title">
                            {item.subject}
                          </span>
                          <span className="moy-sub-choice-sub">
                            {item.topic}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="moy-sub-reason-box">
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        fontWeight: 800,
                      }}
                    >
                      <Award size={18} color="#EA731A" aria-hidden="true" />
                      Minha próxima conquista:
                    </span>{" "}
                    Concluir a primeira atividade do plano de hoje.
                  </div>
                  <button
                    type="button"
                    className="moy-sub-secondary"
                    onClick={() => setHubState("onboarding")}
                  >
                    <SlidersHorizontal size={17} aria-hidden="true" />
                    <span>Alterar concurso ou cargo</span>
                  </button>
                </section>
              </aside>
            </div>
          </>
        )}

        {/* ================= ESTADO C: SESSÃO EM ANDAMENTO ================= */}
        {hubState === "active-session" && (
          <>
            <div>
              <p className="moy-sub-eyebrow olivio-no-justify">
                <span className="moy-sub-eyebrow-bar" aria-hidden="true" />
                <span>SESSÃO EM ANDAMENTO · MODO CONCENTRAÇÃO</span>
              </p>
              <h1 className="moy-sub-h1">
                {currentActivity.subject}: {currentActivity.topic}
              </h1>
              <p className="moy-sub-lead olivio-no-justify">
                Concentre-se neste bloco. Se precisar parar, interrompa com um
                clique para retomar exatamente deste ponto depois.
              </p>
            </div>

            <div className="moy-sub-grid">
              <div className="moy-sub-col" data-moy-sub-block="primary">
                <section
                  className="moy-sub-card moy-sub-card--hero"
                  aria-labelledby="sub-session-steps-title"
                >
                  <div className="moy-sub-meta-row">
                    <span className="moy-sub-tag">
                      <BookOpen size={16} aria-hidden="true" />
                      <span>Etapa {currentActivity.order} do plano</span>
                    </span>
                    <span className="moy-sub-tag">
                      <Clock size={16} aria-hidden="true" />
                      <span>Duração prevista: {currentActivity.minutes} min</span>
                    </span>
                  </div>

                  <h2 id="sub-session-steps-title" className="moy-sub-h2">
                    Roteiro deste bloco de estudo
                  </h2>

                  <ul className="moy-sub-checklist">
                    {SESSION_CHECKLIST_STEPS.map((st) => {
                      const done = completedStepIds.includes(st.id);
                      return (
                        <li key={st.id}>
                          <button
                            type="button"
                            className="moy-sub-check-btn"
                            aria-pressed={done}
                            data-moy-sub-step={st.id}
                            onClick={() => toggleChecklistStep(st.id)}
                          >
                            <span
                              className="moy-sub-check-box"
                              aria-hidden="true"
                            >
                              {done && <Check size={15} strokeWidth={3} />}
                            </span>
                            <span style={{ minWidth: 0 }}>
                              <span className="moy-sub-choice-title">
                                {st.order}. {st.title}
                              </span>
                              <span className="moy-sub-choice-sub">
                                {st.detail}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="moy-sub-reason-box">
                    <strong>Ponto atual de retomada:</strong>{" "}
                    {completedStepIds.length} de{" "}
                    {SESSION_CHECKLIST_STEPS.length} passos concluídos ·
                    Próximo: {nextUnfinishedStep.title}.
                  </div>
                </section>
              </div>

              <aside className="moy-sub-col" data-moy-sub-block="secondary">
                <section
                  className="moy-sub-card"
                  aria-labelledby="sub-timer-title"
                >
                  <h2 id="sub-timer-title" className="moy-sub-h2">
                    Tempo da sessão
                  </h2>

                  <div className="moy-sub-timer-wrap">
                    <div
                      className="moy-sub-timer-box"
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
                          strokeWidth="12"
                        />
                        <circle
                          cx="90"
                          cy="90"
                          r={timerRadius}
                          fill="none"
                          stroke="#EA731A"
                          strokeWidth="12"
                          strokeLinecap="round"
                          strokeDasharray={timerCirc}
                          strokeDashoffset={timerDashOffset}
                          transform="rotate(-90 90 90)"
                        />
                      </svg>
                      <span
                        className="moy-sub-timer-readout"
                        data-moy-sub-timer-readout="true"
                      >
                        {formatMMSS(remainingMs / 1000)}
                      </span>
                    </div>

                    <p
                      className="olivio-no-justify"
                      style={{
                        margin: 0,
                        fontSize: "0.9375rem",
                        fontWeight: 700,
                        color: "var(--sub-navy-soft)",
                      }}
                    >
                      {sessionStatus === "running"
                        ? "Sessão em andamento — foco ativo"
                        : sessionStatus === "paused"
                          ? "Sessão pausada — seu ponto está preservado"
                          : sessionStatus === "completed"
                            ? "Bloco concluído. Excelente avanço."
                            : "Pronto para iniciar este bloco"}
                    </p>
                  </div>

                  {sessionStatus === "running" ? (
                    <button
                      type="button"
                      className="moy-sub-cta"
                      data-moy-sub-action="pause-session"
                      onClick={handlePauseSession}
                    >
                      <Pause size={19} aria-hidden="true" />
                      <span>Pausar sessão</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="moy-sub-cta"
                      data-moy-sub-action="resume-session"
                      onClick={handleResumeInSession}
                    >
                      <Play size={19} aria-hidden="true" />
                      <span>
                        {sessionStatus === "paused"
                          ? "Retomar sessão"
                          : "Iniciar sessão"}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="moy-sub-secondary"
                    data-moy-sub-action="interrupt-save"
                    onClick={handleInterruptAndSave}
                  >
                    <span>Interromper e salvar ponto</span>
                  </button>

                  <button
                    type="button"
                    className="moy-sub-secondary"
                    data-moy-sub-action="reset-session"
                    onClick={handleResetSession}
                  >
                    <RotateCcw size={17} aria-hidden="true" />
                    <span>Reiniciar bloco</span>
                  </button>
                </section>
              </aside>
            </div>
          </>
        )}

        <div
          className="moy-sub-sr-only"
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
