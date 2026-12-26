"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  FileText,
  History,
  Pause,
  Play,
  RotateCcw,
  Scale,
  Target,
  X,
} from "lucide-react";
import {
  buildDailyPlanItems,
  DAILY_PLAN_TIME_OPTIONS,
  FOCUS_DEFAULT_MINUTES,
  FOCUS_DURATION_OPTIONS,
  getReorganizationStatus,
  PERFORMANCE_DIAGNOSTIC_ITEMS,
  PERFORMANCE_DIAGNOSTIC_MESSAGE,
  PERSONALIZATION_DEFAULT_TIME,
  PERSONALIZATION_OPTIONS,
  SUGGESTED_REVISION_STEPS,
  WHAT_TO_STUDY_DATA,
  type DailyPlanDurationMinutes,
  type FocusDurationMinutes,
  type PersonalizationSituationId,
} from "./moy-personalization-data";
import "./moy-personalization.css";

export interface MoyPersonalizationSectionProps {
  /** Identificador de âncora da quarta dobra (padrão: "personalizacao") */
  id?: string;
}

function formatTimerMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderOptionIcon(id: PersonalizationSituationId) {
  switch (id) {
    case "less-time":
      return <Clock size={22} strokeWidth={2} aria-hidden="true" />;
    case "what-to-study":
      return <BookOpen size={22} strokeWidth={2} aria-hidden="true" />;
    case "many-errors":
      return <Target size={22} strokeWidth={2} aria-hidden="true" />;
    case "keep-focus":
      return <Crosshair size={22} strokeWidth={2} aria-hidden="true" />;
  }
}

function renderActivityIcon(subjectId: string) {
  if (subjectId === "direito-adm") {
    return (
      <span className="moy-p4-activity-icon moy-p4-activity-icon--orange">
        <Scale size={22} strokeWidth={2} aria-hidden="true" />
      </span>
    );
  }
  if (subjectId === "raciocinio-logico") {
    return (
      <span className="moy-p4-activity-icon">
        <Target size={22} strokeWidth={2} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="moy-p4-activity-icon">
      <BookOpen size={22} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}

export function MoyPersonalizationSection({
  id = "personalizacao",
}: MoyPersonalizationSectionProps) {
  const [activeSituation, setActiveSituation] =
    useState<PersonalizationSituationId>("less-time");

  // Experiência 01 — Hoje tenho menos tempo (MOY-DIF-02 + MOY-DIF-07)
  const [selectedMinutes, setSelectedMinutes] =
    useState<DailyPlanDurationMinutes>(PERSONALIZATION_DEFAULT_TIME);
  const [showResumeDemo, setShowResumeDemo] = useState(false);

  // Experiência 02 — Não sei o que estudar (MOY-DIF-03 + MOY-DIF-04)
  const [whatToStudyPanel, setWhatToStudyPanel] = useState<
    "none" | "why" | "edital"
  >("none");

  // Experiência 03 — Estou errando muitas questões (MOY-DIF-01 + MOY-DIF-06)
  const [showRevisionDemo, setShowRevisionDemo] = useState(false);

  // Experiência 04 — Preciso manter o foco (MOY-DIF-05 + MOY-DIF-08)
  const [focusPreset, setFocusPreset] = useState<FocusDurationMinutes>(
    FOCUS_DEFAULT_MINUTES
  );
  const [focusRemainingMs, setFocusRemainingMs] = useState<number>(
    FOCUS_DEFAULT_MINUTES * 60 * 1000
  );
  const [focusStatus, setFocusStatus] = useState<
    "idle" | "running" | "paused" | "completed"
  >("idle");
  const [focusLiveAnnouncement, setFocusLiveAnnouncement] = useState<string>("");
  const endTimeRef = useRef<number | null>(null);

  // Detecção de ampliação textual real (150%/200%) para reflow e anel do cronômetro
  const [isHighTextZoom, setIsHighTextZoom] = useState(false);
  const [rootFontScale, setRootFontScale] = useState(1);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const resumeBtnRef = useRef<HTMLButtonElement | null>(null);
  const revisionBtnRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<
    Partial<Record<PersonalizationSituationId, HTMLButtonElement | null>>
  >({});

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

  // Cronômetro baseado em referência temporal absoluta (sem deriva e resiliente a suspensão de aba)
  const syncTimerFromClock = useCallback(() => {
    if (endTimeRef.current === null) return;
    const left = endTimeRef.current - Date.now();
    if (left <= 0) {
      endTimeRef.current = null;
      setFocusRemainingMs(0);
      setFocusStatus("completed");
      setFocusLiveAnnouncement(
        "Sessão concluída. Mais um passo na sua preparação."
      );
    } else {
      setFocusRemainingMs(left);
    }
  }, []);

  useEffect(() => {
    if (focusStatus !== "running") return;
    if (endTimeRef.current === null) {
      endTimeRef.current = Date.now() + focusRemainingMs;
    }
    const interval = window.setInterval(syncTimerFromClock, 250);
    const onVisibility = () => {
      if (!document.hidden) {
        syncTimerFromClock();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [focusStatus, focusRemainingMs, syncTimerFromClock]);

  const handleSelectFocusPreset = useCallback((mins: FocusDurationMinutes) => {
    endTimeRef.current = null;
    setFocusPreset(mins);
    setFocusRemainingMs(mins * 60 * 1000);
    setFocusStatus("idle");
    setFocusLiveAnnouncement(`Duração selecionada: ${mins} minutos.`);
  }, []);

  const handleStartOrResumeFocus = useCallback(() => {
    const baseMs =
      focusStatus === "completed" || focusRemainingMs <= 0
        ? focusPreset * 60 * 1000
        : focusRemainingMs;
    endTimeRef.current = Date.now() + baseMs;
    setFocusRemainingMs(baseMs);
    const wasPaused = focusStatus === "paused";
    setFocusStatus("running");
    setFocusLiveAnnouncement(
      wasPaused
        ? "Sessão de concentração retomada."
        : `Sessão de concentração iniciada (${focusPreset} minutos).`
    );
  }, [focusPreset, focusRemainingMs, focusStatus]);

  const handlePauseFocus = useCallback(() => {
    if (endTimeRef.current !== null) {
      const left = Math.max(0, endTimeRef.current - Date.now());
      endTimeRef.current = null;
      setFocusRemainingMs(left);
    }
    setFocusStatus("paused");
    setFocusLiveAnnouncement("Sessão de concentração pausada.");
  }, []);

  const handleResetFocus = useCallback(() => {
    endTimeRef.current = null;
    setFocusRemainingMs(focusPreset * 60 * 1000);
    setFocusStatus("idle");
    setFocusLiveAnnouncement(
      `Cronômetro reiniciado para ${focusPreset} minutos.`
    );
  }, [focusPreset]);

  const handleSelectSituation = useCallback(
    (nextId: PersonalizationSituationId, fromUserClick = false) => {
      setActiveSituation(nextId);
      if (
        fromUserClick &&
        typeof window !== "undefined" &&
        window.innerWidth < 1024 &&
        panelRef.current
      ) {
        const rect = panelRef.current.getBoundingClientRect();
        const isOutside = rect.top < 0 || rect.top > window.innerHeight - 80;
        if (isOutside) {
          const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches;
          panelRef.current.scrollIntoView({
            behavior: reduced ? "auto" : "smooth",
            block: "nearest",
          });
        }
      }
    },
    []
  );

  const handleTabKeyDown = useCallback(
    (
      e: React.KeyboardEvent<HTMLButtonElement>,
      idx: number
    ) => {
      let nextIdx: number | null = null;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        nextIdx = (idx + 1) % PERSONALIZATION_OPTIONS.length;
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        nextIdx =
          (idx - 1 + PERSONALIZATION_OPTIONS.length) %
          PERSONALIZATION_OPTIONS.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = PERSONALIZATION_OPTIONS.length - 1;
      }
      if (nextIdx !== null) {
        e.preventDefault();
        const nextOpt = PERSONALIZATION_OPTIONS[nextIdx];
        handleSelectSituation(nextOpt.id, false);
        tabRefs.current[nextOpt.id]?.focus();
      }
    },
    [handleSelectSituation]
  );

  // Fechar painéis internos demonstrativos com Escape e retornar foco
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showResumeDemo) {
        setShowResumeDemo(false);
        resumeBtnRef.current?.focus();
      } else if (showRevisionDemo) {
        setShowRevisionDemo(false);
        revisionBtnRef.current?.focus();
      } else if (whatToStudyPanel !== "none") {
        setWhatToStudyPanel("none");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showResumeDemo, showRevisionDemo, whatToStudyPanel]);

  const planItems = useMemo(
    () => buildDailyPlanItems(selectedMinutes),
    [selectedMinutes]
  );
  const reorgStatus = useMemo(
    () => getReorganizationStatus(selectedMinutes),
    [selectedMinutes]
  );

  // Geometria proporcional do cronômetro circular sob 100%, 150% e 200%
  const focusRingSize =
    rootFontScale <= 1.05 ? 168 : rootFontScale <= 1.6 ? 220 : 256;
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const totalFocusMs = focusPreset * 60 * 1000;
  const elapsedFraction =
    totalFocusMs > 0
      ? Math.min(1, Math.max(0, (totalFocusMs - focusRemainingMs) / totalFocusMs))
      : 0;
  const dashOffset = ringCircumference * (1 - elapsedFraction);

  return (
    <section
      id={id}
      lang="pt-BR"
      className="moy-p4-section"
      aria-labelledby="moy-p4-heading"
      data-moy-p4-section="true"
      data-text-zoom={isHighTextZoom ? "high" : "normal"}
    >
      <div className="moy-p4-inner">
        {/* BLOCO 1 / COLUNA ESQUERDA (independente) */}
        <div className="moy-p4-left" data-moy-p4-block="left">
          <p className="moy-p4-eyebrow">
            <span className="moy-p4-eyebrow-line" aria-hidden="true" />
            <span>FEITO PARA A SUA REALIDADE</span>
          </p>

          <h2 id="moy-p4-heading" className="moy-p4-title">
            <span className="moy-p4-title-line1">Sua rotina muda.</span>
            <span className="moy-p4-title-line2">A MOY acompanha.</span>
          </h2>

          <p className="moy-p4-description olivio-no-justify">
            A MOY adapta seus estudos ao tempo que você tem, às suas
            dificuldades e à sua evolução.
          </p>

          <div
            className="moy-p4-options"
            role="tablist"
            aria-label="Situações reais de estudo na MOY"
            aria-orientation="vertical"
          >
            {PERSONALIZATION_OPTIONS.map((opt, idx) => {
              const isSelected = activeSituation === opt.id;
              return (
                <button
                  key={opt.id}
                  ref={(el) => {
                    tabRefs.current[opt.id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`moy-p4-tab-${opt.id}`}
                  aria-selected={isSelected}
                  aria-controls={`moy-p4-panel-${opt.id}`}
                  className="moy-p4-option"
                  data-moy-p4-option={opt.id}
                  data-moy-differentials={opt.differentials.join(",")}
                  onClick={() => handleSelectSituation(opt.id, true)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  <span className="moy-p4-option-icon">
                    {renderOptionIcon(opt.id)}
                  </span>
                  <span className="moy-p4-option-label">{opt.label}</span>
                  <ChevronRight
                    size={20}
                    strokeWidth={2.2}
                    className="moy-p4-option-chevron"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* BLOCO 2 / COLUNA DIREITA (independente) */}
        <div
          ref={panelRef}
          className="moy-p4-right"
          data-moy-p4-block="right"
        >
          <div className="moy-p4-ivory-frame">
            {/* Arcos decorativos sutis em laranja (canto superior direito) */}
            <svg
              className="moy-p4-arcs-top"
              viewBox="0 0 180 180"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="170" cy="10" r="80" stroke="currentColor" strokeWidth="1.25" />
              <circle cx="170" cy="10" r="115" stroke="currentColor" strokeWidth="1.25" />
              <circle cx="170" cy="10" r="150" stroke="currentColor" strokeWidth="1.25" />
            </svg>

            {/* Arcos decorativos sutis em laranja (canto inferior esquerdo) */}
            <svg
              className="moy-p4-arcs-bottom"
              viewBox="0 0 180 180"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="10" cy="170" r="65" stroke="currentColor" strokeWidth="1.25" />
              <circle cx="10" cy="170" r="100" stroke="currentColor" strokeWidth="1.25" />
              <circle cx="10" cy="170" r="135" stroke="currentColor" strokeWidth="1.25" />
            </svg>

            {/* EXPERIÊNCIA 01 — HOJE TENHO MENOS TEMPO */}
            {activeSituation === "less-time" && (
              <div
                key="less-time"
                role="tabpanel"
                id="moy-p4-panel-less-time"
                aria-labelledby="moy-p4-tab-less-time"
                className="moy-p4-card"
                data-moy-p4-panel="less-time"
              >
                <div className="moy-p4-card-header">
                  <div className="moy-p4-card-title-group">
                    <Calendar
                      size={26}
                      strokeWidth={2}
                      className="moy-p4-card-icon"
                      aria-hidden="true"
                    />
                    <h3 className="moy-p4-card-title">Meu plano de hoje</h3>
                  </div>
                  <span className="moy-p4-badge">Exemplo ilustrativo</span>
                </div>

                <p className="moy-p4-card-question">
                  Quanto tempo você tem agora?
                </p>

                <div
                  className="moy-p4-time-grid"
                  role="group"
                  aria-label="Selecionar tempo disponível agora"
                >
                  {DAILY_PLAN_TIME_OPTIONS.map((opt) => {
                    const active = selectedMinutes === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        aria-pressed={active}
                        className="moy-p4-time-btn"
                        data-moy-p4-time={opt.minutes}
                        onClick={() => {
                          setSelectedMinutes(opt.minutes);
                          setShowResumeDemo(false);
                        }}
                      >
                        {active && (
                          <Check size={16} strokeWidth={2.75} aria-hidden="true" />
                        )}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  className="moy-p4-status-banner"
                  data-moy-p4-status={reorgStatus.kind}
                >
                  <CheckCircle2
                    size={20}
                    strokeWidth={2.2}
                    className="moy-p4-status-icon"
                    aria-hidden="true"
                  />
                  <span>
                    {reorgStatus.prefix}
                    <strong>{reorgStatus.fromBold}</strong>
                    {reorgStatus.middle}
                    {reorgStatus.toBold && <strong>{reorgStatus.toBold}</strong>}
                    {reorgStatus.suffix}
                  </span>
                </div>

                <div
                  className="moy-p4-dist-bar"
                  role="img"
                  aria-label={`Distribuição proporcional das atividades somando ${selectedMinutes} minutos`}
                  data-moy-p4-dist-bar="true"
                >
                  {planItems.map((item, idx) => (
                    <span
                      key={item.id}
                      className={`moy-p4-dist-seg moy-p4-dist-seg--${idx}`}
                      style={{ flexGrow: item.minutes }}
                      data-moy-p4-seg-min={item.minutes}
                    />
                  ))}
                </div>

                <ul className="moy-p4-activities" data-moy-p4-activities="true">
                  {planItems.map((item) => (
                    <li
                      key={item.id}
                      className="moy-p4-activity"
                      data-moy-p4-activity={item.id}
                    >
                      {renderActivityIcon(item.id)}
                      <div className="moy-p4-activity-info">
                        <span className="moy-p4-activity-subject">
                          {item.subject}
                        </span>
                        <span className="moy-p4-activity-topic">
                          {item.topic}
                        </span>
                      </div>
                      <span
                        className="moy-p4-activity-min"
                        data-moy-p4-activity-min={item.minutes}
                      >
                        {item.minutes} min
                      </span>
                    </li>
                  ))}
                </ul>

                <p
                  className="moy-p4-complementary olivio-no-justify"
                  data-moy-p4-complementary="true"
                >
                  <History size={18} strokeWidth={2} aria-hidden="true" />
                  <span>{reorgStatus.complementaryNote}</span>
                </p>

                <button
                  ref={resumeBtnRef}
                  type="button"
                  className="moy-p4-cta"
                  data-moy-p4-resume-btn="true"
                  aria-expanded={showResumeDemo}
                  onClick={() => setShowResumeDemo((prev) => !prev)}
                >
                  <span>Continuar meus estudos</span>
                  <ArrowRight size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>

                {showResumeDemo && (
                  <div
                    className="moy-p4-detail-box"
                    data-moy-p4-resume-box="true"
                  >
                    <div className="moy-p4-detail-head">
                      <p className="moy-p4-detail-title">
                        Retomar de onde parei (demonstração)
                      </p>
                      <button
                        type="button"
                        className="moy-p4-close-btn"
                        aria-label="Fechar demonstração de retomada"
                        onClick={() => {
                          setShowResumeDemo(false);
                          resumeBtnRef.current?.focus();
                        }}
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </div>
                    <p style={{ margin: 0 }}>
                      Próxima etapa pronta para retomar:{" "}
                      <strong>
                        {planItems[0].subject} — {planItems[0].topic}
                      </strong>{" "}
                      ({planItems[0].minutes} min).
                    </p>
                    <p className="moy-p4-disclaimer">
                      Exemplo ilustrativo — nenhuma ação real de cadastro ou
                      servidor é disparada nesta demonstração.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* EXPERIÊNCIA 02 — NÃO SEI O QUE ESTUDAR */}
            {activeSituation === "what-to-study" && (
              <div
                key="what-to-study"
                role="tabpanel"
                id="moy-p4-panel-what-to-study"
                aria-labelledby="moy-p4-tab-what-to-study"
                className="moy-p4-card"
                data-moy-p4-panel="what-to-study"
              >
                <div className="moy-p4-card-header">
                  <div className="moy-p4-card-title-group">
                    <BookOpen
                      size={26}
                      strokeWidth={2}
                      className="moy-p4-card-icon"
                      aria-hidden="true"
                    />
                    <h3 className="moy-p4-card-title">Por onde começar?</h3>
                  </div>
                  <span className="moy-p4-badge">Exemplo ilustrativo</span>
                </div>

                <div className="moy-p4-activity">
                  <span className="moy-p4-activity-icon moy-p4-activity-icon--orange">
                    <BookOpen size={22} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div className="moy-p4-activity-info">
                    <span className="moy-p4-activity-subject">
                      {WHAT_TO_STUDY_DATA.subject}
                    </span>
                    <span className="moy-p4-activity-topic">
                      {WHAT_TO_STUDY_DATA.topic}
                    </span>
                  </div>
                </div>

                <div className="moy-p4-status-banner">
                  <CheckCircle2
                    size={20}
                    strokeWidth={2.2}
                    className="moy-p4-status-icon"
                    aria-hidden="true"
                  />
                  <span>{WHAT_TO_STUDY_DATA.summary}</span>
                </div>

                <div className="moy-p4-btn-row">
                  <button
                    type="button"
                    className="moy-p4-secondary-btn"
                    data-moy-p4-why-btn="true"
                    aria-expanded={whatToStudyPanel === "why"}
                    onClick={() =>
                      setWhatToStudyPanel((prev) =>
                        prev === "why" ? "none" : "why"
                      )
                    }
                  >
                    <span>Por que estudar isso?</span>
                  </button>
                  <button
                    type="button"
                    className="moy-p4-secondary-btn"
                    data-moy-p4-edital-btn="true"
                    aria-expanded={whatToStudyPanel === "edital"}
                    onClick={() =>
                      setWhatToStudyPanel((prev) =>
                        prev === "edital" ? "none" : "edital"
                      )
                    }
                  >
                    <FileText size={18} aria-hidden="true" />
                    <span>Ver trecho do edital</span>
                  </button>
                </div>

                {whatToStudyPanel === "why" && (
                  <div className="moy-p4-detail-box" data-moy-p4-why-box="true">
                    <div className="moy-p4-detail-head">
                      <p className="moy-p4-detail-title">
                        {WHAT_TO_STUDY_DATA.whyStudyTitle}
                      </p>
                      <button
                        type="button"
                        className="moy-p4-close-btn"
                        aria-label="Fechar justificativa pedagógica"
                        onClick={() => setWhatToStudyPanel("none")}
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </div>
                    <p style={{ margin: 0 }}>{WHAT_TO_STUDY_DATA.whyStudyText}</p>
                  </div>
                )}

                {whatToStudyPanel === "edital" && (
                  <div
                    className="moy-p4-detail-box"
                    data-moy-p4-edital-box="true"
                  >
                    <div className="moy-p4-detail-head">
                      <p className="moy-p4-detail-title">
                        {WHAT_TO_STUDY_DATA.editalSourceLabel}
                      </p>
                      <button
                        type="button"
                        className="moy-p4-close-btn"
                        aria-label="Fechar trecho do edital"
                        onClick={() => setWhatToStudyPanel("none")}
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </div>
                    <p style={{ margin: 0, fontWeight: 700 }}>
                      {WHAT_TO_STUDY_DATA.editalDiscipline}
                    </p>
                    <p style={{ margin: 0 }}>
                      “{WHAT_TO_STUDY_DATA.editalExcerpt}”
                    </p>
                    <p className="moy-p4-disclaimer">
                      {WHAT_TO_STUDY_DATA.editalDisclaimer}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* EXPERIÊNCIA 03 — ESTOU ERRANDO MUITAS QUESTÕES */}
            {activeSituation === "many-errors" && (
              <div
                key="many-errors"
                role="tabpanel"
                id="moy-p4-panel-many-errors"
                aria-labelledby="moy-p4-tab-many-errors"
                className="moy-p4-card"
                data-moy-p4-panel="many-errors"
              >
                <div className="moy-p4-card-header">
                  <div className="moy-p4-card-title-group">
                    <Target
                      size={26}
                      strokeWidth={2}
                      className="moy-p4-card-icon"
                      aria-hidden="true"
                    />
                    <h3 className="moy-p4-card-title">
                      Descubra onde concentrar seus esforços.
                    </h3>
                  </div>
                  <span className="moy-p4-badge">Exemplo ilustrativo</span>
                </div>

                <ul className="moy-p4-diag-list">
                  {PERFORMANCE_DIAGNOSTIC_ITEMS.map((item) => (
                    <li
                      key={item.id}
                      className="moy-p4-diag-item"
                      data-moy-p4-diag={item.id}
                      data-moy-p4-pct={item.percentage}
                    >
                      <div className="moy-p4-diag-top">
                        <span className="moy-p4-diag-topic">{item.topic}</span>
                        <span className="moy-p4-diag-score">
                          {item.correct} de {item.total} acertos —{" "}
                          {item.percentage}%
                        </span>
                      </div>
                      {item.isPriority && (
                        <span className="moy-p4-diag-priority-tag">
                          <Target size={14} aria-hidden="true" />
                          Prioridade de revisão
                        </span>
                      )}
                      <div
                        className="moy-p4-diag-track"
                        role="img"
                        aria-label={`${item.topic}: ${item.percentage}% de acertos`}
                      >
                        <div
                          className={`moy-p4-diag-fill${
                            item.isPriority ? " moy-p4-diag-fill--priority" : ""
                          }`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="moy-p4-status-banner">
                  <Target
                    size={20}
                    strokeWidth={2.2}
                    className="moy-p4-status-icon"
                    aria-hidden="true"
                  />
                  <span>{PERFORMANCE_DIAGNOSTIC_MESSAGE}</span>
                </div>

                <button
                  ref={revisionBtnRef}
                  type="button"
                  className="moy-p4-cta"
                  data-moy-p4-revision-btn="true"
                  aria-expanded={showRevisionDemo}
                  onClick={() => setShowRevisionDemo((prev) => !prev)}
                >
                  <span>Ver revisão sugerida</span>
                  <ArrowRight size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>

                {showRevisionDemo && (
                  <div
                    className="moy-p4-detail-box"
                    data-moy-p4-revision-box="true"
                  >
                    <div className="moy-p4-detail-head">
                      <p className="moy-p4-detail-title">
                        Sequência ilustrativa de revisão — Concordância verbal
                      </p>
                      <button
                        type="button"
                        className="moy-p4-close-btn"
                        aria-label="Fechar sequência de revisão"
                        onClick={() => {
                          setShowRevisionDemo(false);
                          revisionBtnRef.current?.focus();
                        }}
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </div>
                    <ol className="moy-p4-rev-list">
                      {SUGGESTED_REVISION_STEPS.map((st) => (
                        <li key={st.order} className="moy-p4-rev-step">
                          <span>
                            <strong>{st.order}.</strong> {st.title}
                          </span>
                          <strong>{st.duration}</strong>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}

            {/* EXPERIÊNCIA 04 — PRECISO MANTER O FOCO (MODO CONCENTRAÇÃO NA 4ª DOBRA) */}
            {activeSituation === "keep-focus" && (
              <div
                key="keep-focus"
                role="tabpanel"
                id="moy-p4-panel-keep-focus"
                aria-labelledby="moy-p4-tab-keep-focus"
                className="moy-p4-card"
                data-moy-p4-panel="keep-focus"
              >
                <div className="moy-p4-card-header">
                  <div className="moy-p4-card-title-group">
                    <Crosshair
                      size={26}
                      strokeWidth={2}
                      className="moy-p4-card-icon"
                      aria-hidden="true"
                    />
                    <h3 className="moy-p4-card-title">Uma coisa de cada vez.</h3>
                  </div>
                  <span className="moy-p4-badge">Exemplo ilustrativo</span>
                </div>

                <p className="moy-p4-card-question">
                  Escolha o tempo e estude sem distrações.
                </p>

                <div
                  className="moy-p4-focus-presets"
                  role="group"
                  aria-label="Selecionar duração da sessão de concentração"
                >
                  {FOCUS_DURATION_OPTIONS.map((mins) => {
                    const active = focusPreset === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={active}
                        className="moy-p4-time-btn"
                        data-moy-p4-focus-preset={mins}
                        onClick={() => handleSelectFocusPreset(mins)}
                      >
                        {active && (
                          <Check size={16} strokeWidth={2.75} aria-hidden="true" />
                        )}
                        <span>{mins} minutos</span>
                      </button>
                    );
                  })}
                </div>

                <div className="moy-p4-focus-ring-wrap">
                  <div
                    className="moy-p4-focus-ring-box"
                    style={{ width: focusRingSize, height: focusRingSize }}
                    data-moy-p4-focus-ring="true"
                  >
                    <svg
                      width={focusRingSize}
                      height={focusRingSize}
                      viewBox="0 0 180 180"
                      aria-hidden="true"
                    >
                      <circle
                        cx="90"
                        cy="90"
                        r={ringRadius}
                        fill="none"
                        stroke="#F4F1E8"
                        strokeWidth="12"
                      />
                      <circle
                        cx="90"
                        cy="90"
                        r={ringRadius}
                        fill="none"
                        stroke="#EA731A"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 90 90)"
                      />
                    </svg>
                    <span
                      className="moy-p4-focus-time"
                      data-moy-p4-focus-time="true"
                    >
                      {formatTimerMMSS(focusRemainingMs / 1000)}
                    </span>
                  </div>
                </div>

                {focusStatus === "completed" && (
                  <div
                    className="moy-p4-status-banner"
                    data-moy-p4-focus-completed="true"
                  >
                    <CheckCircle2
                      size={20}
                      strokeWidth={2.2}
                      className="moy-p4-status-icon"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>
                        Sessão concluída. Mais um passo na sua preparação.
                      </strong>
                    </span>
                  </div>
                )}

                <div className="moy-p4-focus-controls">
                  {focusStatus === "running" ? (
                    <button
                      type="button"
                      className="moy-p4-cta"
                      data-moy-p4-focus-action="pause"
                      onClick={handlePauseFocus}
                    >
                      <Pause size={19} aria-hidden="true" />
                      <span>Pausar</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="moy-p4-cta"
                      data-moy-p4-focus-action={
                        focusStatus === "paused" ? "resume" : "start"
                      }
                      onClick={handleStartOrResumeFocus}
                    >
                      <Play size={19} aria-hidden="true" />
                      <span>
                        {focusStatus === "paused"
                          ? "Continuar"
                          : "Iniciar sessão"}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="moy-p4-secondary-btn"
                    data-moy-p4-focus-action="reset"
                    onClick={handleResetFocus}
                  >
                    <RotateCcw size={18} aria-hidden="true" />
                    <span>Reiniciar</span>
                  </button>
                </div>

                <div className="moy-p4-status-banner">
                  <Award
                    size={20}
                    strokeWidth={2.2}
                    className="moy-p4-status-icon"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Minha próxima conquista:</strong> Concluir uma
                    sessão de concentração.
                  </span>
                </div>

                <div
                  className="moy-p4-sr-only"
                  role="status"
                  aria-live="polite"
                  data-moy-p4-focus-live="true"
                >
                  {focusLiveAnnouncement}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
