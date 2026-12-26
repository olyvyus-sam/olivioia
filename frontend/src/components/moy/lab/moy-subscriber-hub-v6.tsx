"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Menu,
  Pause,
  Play,
  SlidersHorizontal,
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
import "./moy-subscriber-hub-v6.css";

const STORAGE_KEY = "moy_06c4_v6_state_v1";

interface V6Activity {
  id: string;
  order: string;
  discipline: string;
  topic: string;
  activityType: string;
  minutes: number;
  reason: string;
  instruction: string;
}

interface PausedSession {
  examId: string;
  roleId: string;
  activityId: string;
  remainingSeconds: number;
  totalSeconds: number;
  completedStepIds: string[];
  interruptedAtIso: string;
}

interface PendingTimeConflict {
  targetDuration: DailyPlanDurationMinutes;
  reason: string;
}

interface ExamActivityCatalogEntry {
  discipline: string;
  topic: string;
  activityType: string;
  reason: string;
  instruction: string;
}

const EXAM_CATALOG: Record<string, readonly ExamActivityCatalogEntry[]> = {
  trf: [
    {
      discipline: "Português",
      topic: "Interpretação de textos",
      activityType: "Leitura guiada + questões comentadas",
      reason:
        "Primeira etapa do seu plano ilustrativo para TRF, preparando leitura e interpretação antes da prática jurídica.",
      instruction:
        "Leia o trecho orientado sobre interpretação de textos, marque os pontos-chave e resolva as questões comentadas de fixação.",
    },
    {
      discipline: "Direito Administrativo",
      topic: "Atos administrativos",
      activityType: "Estudo orientado + prática aplicada",
      reason:
        "Tema central da área administrativa do TRF, organizado logo após Português para alternar foco cognitivo.",
      instruction:
        "Revise requisitos, atributos e espécies de atos administrativos e conclua os exercícios demonstrativos.",
    },
    {
      discipline: "Raciocínio Lógico",
      topic: "Proposições lógicas",
      activityType: "Revisão objetiva + fechamento",
      reason:
        "Bloco final do dia para consolidar conectivos e equivalências em formato curto e objetivo.",
      instruction:
        "Pratique tabelas-verdade e equivalências lógicas, registrando no fechamento os itens para revisão.",
    },
  ],
  executivo: [
    {
      discipline: "Administração Pública",
      topic: "Gestão por resultados e políticas públicas",
      activityType: "Leitura guiada + questões comentadas",
      reason:
        "Abertura do plano ilustrativo do Executivo Federal focada no núcleo de gestão pública do cargo selecionado.",
      instruction:
        "Leia o resumo orientado sobre ciclo de políticas públicas e resolva as questões comentadas do bloco.",
    },
    {
      discipline: "Direito Constitucional",
      topic: "Administração Pública na Constituição",
      activityType: "Estudo de artigos + prática aplicada",
      reason:
        "Complementa o primeiro bloco conectando princípios constitucionais à rotina administrativa federal.",
      instruction:
        "Revise os artigos 37 a 41 da Constituição e valide a compreensão nas questões comentadas.",
    },
    {
      discipline: "Português",
      topic: "Redação oficial e coesão",
      activityType: "Revisão objetiva + fechamento",
      reason:
        "Fechamento prático do plano diário para manter consistência de leitura e escrita formal.",
      instruction:
        "Revise atributos da redação oficial e conclua a revisão rápida de fechamento.",
    },
  ],
  controle: [
    {
      discipline: "Auditoria Governamental",
      topic: "Planejamento e evidências de auditoria",
      activityType: "Leitura guiada + questões comentadas",
      reason:
        "Início do plano ilustrativo para Tribunal de Contas priorizando o eixo técnico de controle externo.",
      instruction:
        "Leia os critérios de planejamento e materialidade e resolva as questões comentadas de fixação.",
    },
    {
      discipline: "Administração Financeira e Orçamentária",
      topic: "PPA, LDO e LOA",
      activityType: "Estudo orientado + prática aplicada",
      reason:
        "Segundo bloco do dia para conectar orçamento público às rotinas de fiscalização do cargo.",
      instruction:
        "Revise o ciclo orçamentário e pratique questões demonstrativas sobre créditos adicionais.",
    },
    {
      discipline: "Direito Administrativo",
      topic: "Licitações e contratos (Lei 14.133)",
      activityType: "Revisão objetiva + fechamento",
      reason:
        "Encerramento do plano diário consolidando modalidades e fases licitatórias.",
      instruction:
        "Revise as modalidades da Lei 14.133 e conclua o checklist de fechamento da sessão.",
    },
  ],
};

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatDurationHuman(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (m === 0) return h === 1 ? "1 hora" : `${h} horas`;
  return `${h}h${String(m).padStart(2, "0")}`;
}

function getNextPendingStepTitle(completedIds: readonly string[]): string {
  const next = SESSION_CHECKLIST_STEPS.find((s) => !completedIds.includes(s.id));
  return next ? next.title : "Todos os passos do checklist concluídos";
}

function buildExamActivities(
  examId: string,
  durationMinutes: DailyPlanDurationMinutes
): V6Activity[] {
  const baseItems = buildDailyPlanItems(durationMinutes);
  const catalog = EXAM_CATALOG[examId] ?? EXAM_CATALOG.trf;

  return baseItems.map((base, idx) => {
    const entry = catalog[idx] ?? catalog[0];
    return {
      id: `${examId}-act-${idx + 1}`,
      order: String(idx + 1).padStart(2, "0"),
      discipline: entry.discipline,
      topic: entry.topic,
      activityType: entry.activityType,
      minutes: base.minutes,
      reason: entry.reason,
      instruction: entry.instruction,
    };
  });
}

export function MoySubscriberHubV6() {
  // Inicia no Estado A (Primeiro Acesso) para demonstrar a jornada completa de ponta a ponta;
  // também permite navegação direta via sidebar/controles do laboratório.
  const [hubState, setHubState] = useState<SubscriberHubState>("onboarding");
  const [selectedExamId, setSelectedExamId] = useState<string>(SUBSCRIBER_EXAMS[0].id);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    SUBSCRIBER_EXAMS[0].roles[0].id
  );
  const [durationMinutes, setDurationMinutes] =
    useState<DailyPlanDurationMinutes>(100);
  const [activeActivityId, setActiveActivityId] = useState<string>("trf-act-1");

  // Sessão interrompida (salva em sessionStorage)
  const [pausedSession, setPausedSession] = useState<PausedSession | null>(null);

  // Estado da Sessão ativa (Estado C)
  const [sessionRemainingSec, setSessionRemainingSec] = useState<number>(35 * 60);
  const [sessionTotalSec, setSessionTotalSec] = useState<number>(35 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);

  // Controles auxiliares de UI
  const [timeDrawerOpen, setTimeDrawerOpen] = useState<boolean>(false);
  const [pendingConflict, setPendingConflict] =
    useState<PendingTimeConflict | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [labOpen, setLabOpen] = useState<boolean>(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  // Refs para gestão de foco acessível
  const onboardingHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const todayHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const sessionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const timerAnchorRef = useRef<{ startedAtMs: number; baseSeconds: number } | null>(
    null
  );

  // Hidratação segura de sessionStorage (persistência válida durante a sessão do navegador)
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.selectedExamId) setSelectedExamId(parsed.selectedExamId);
        if (parsed.selectedRoleId) setSelectedRoleId(parsed.selectedRoleId);
        if (parsed.durationMinutes) setDurationMinutes(parsed.durationMinutes);
        if (parsed.activeActivityId) setActiveActivityId(parsed.activeActivityId);
        if (parsed.pausedSession) setPausedSession(parsed.pausedSession);
      }
    } catch {
      // Ignora storage indisponível
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          selectedExamId,
          selectedRoleId,
          durationMinutes,
          activeActivityId,
          pausedSession,
        })
      );
    } catch {
      // Ignora storage indisponível
    }
  }, [
    hydrated,
    selectedExamId,
    selectedRoleId,
    durationMinutes,
    activeActivityId,
    pausedSession,
  ]);

  // Detecção de ampliação textual (200%) para reflow natural
  useEffect(() => {
    const checkZoom = () => {
      const rootSize = parseFloat(
        window.getComputedStyle(document.documentElement).fontSize || "16"
      );
      setTextZoomHigh(rootSize >= 22);
    };
    checkZoom();
    window.addEventListener("resize", checkZoom);
    const mo = new MutationObserver(checkZoom);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    return () => {
      window.removeEventListener("resize", checkZoom);
      mo.disconnect();
    };
  }, []);

  // Dados derivados do concurso/cargo/tempo escolhidos
  const selectedExam = useMemo(
    () => SUBSCRIBER_EXAMS.find((e) => e.id === selectedExamId) ?? SUBSCRIBER_EXAMS[0],
    [selectedExamId]
  );

  const selectedRole = useMemo(
    () =>
      selectedExam.roles.find((r) => r.id === selectedRoleId) ??
      selectedExam.roles[0],
    [selectedExam, selectedRoleId]
  );

  const activities = useMemo(
    () => buildExamActivities(selectedExam.id, durationMinutes),
    [selectedExam.id, durationMinutes]
  );

  const totalPlannedMinutes = useMemo(
    () => sumDailyPlanMinutes(buildDailyPlanItems(durationMinutes)),
    [durationMinutes]
  );

  // Atividade atual em destaque (garante unicidade na tela Hoje)
  const currentActivity = useMemo(() => {
    if (pausedSession && pausedSession.examId === selectedExam.id) {
      const pausedMatch = activities.find((a) => a.id === pausedSession.activityId);
      if (pausedMatch) return pausedMatch;
    }
    return activities.find((a) => a.id === activeActivityId) ?? activities[0];
  }, [activities, activeActivityId, pausedSession, selectedExam.id]);

  // Atividades seguintes (exclui estritamente a atividade atual para evitar qualquer repetição)
  const upcomingActivities = useMemo(
    () => activities.filter((a) => a.id !== currentActivity.id),
    [activities, currentActivity.id]
  );

  const remainingSequenceMinutes = useMemo(
    () => upcomingActivities.reduce((acc, item) => acc + item.minutes, 0),
    [upcomingActivities]
  );

  const isCurrentActivityPaused = Boolean(
    pausedSession &&
      pausedSession.examId === selectedExam.id &&
      pausedSession.activityId === currentActivity.id
  );

  // Cronômetro regressivo real ancorado em relógio monotônico (Date.now)
  useEffect(() => {
    if (hubState !== "active-session" || !timerRunning) {
      timerAnchorRef.current = null;
      return;
    }

    timerAnchorRef.current = {
      startedAtMs: Date.now(),
      baseSeconds: sessionRemainingSec,
    };

    const intervalId = window.setInterval(() => {
      if (!timerAnchorRef.current) return;
      const elapsedSec = Math.floor(
        (Date.now() - timerAnchorRef.current.startedAtMs) / 1000
      );
      const nextRemaining = Math.max(
        0,
        timerAnchorRef.current.baseSeconds - elapsedSec
      );
      setSessionRemainingSec(nextRemaining);
      if (nextRemaining === 0) {
        setTimerRunning(false);
      }
    }, 250);

    return () => window.clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hubState, timerRunning]);

  // Gestão de foco nas transições de tela
  const focusScreenHeading = useCallback((target: SubscriberHubState) => {
    window.requestAnimationFrame(() => {
      if (target === "onboarding") onboardingHeadingRef.current?.focus();
      if (target === "today-plan") todayHeadingRef.current?.focus();
      if (target === "active-session") sessionHeadingRef.current?.focus();
    });
  }, []);

  const navigateToState = useCallback(
    (next: SubscriberHubState) => {
      setDemoNotice(null);
      setMobileMenuOpen(false);
      setHubState(next);
      focusScreenHeading(next);
    },
    [focusScreenHeading]
  );

  // Troca de concurso mantendo apenas cargos compatíveis
  const handleSelectExam = (examId: string) => {
    const exam = SUBSCRIBER_EXAMS.find((e) => e.id === examId);
    if (!exam) return;
    setSelectedExamId(exam.id);
    if (!exam.roles.some((r) => r.id === selectedRoleId)) {
      setSelectedRoleId(exam.roles[0].id);
    }
    setActiveActivityId(`${exam.id}-act-1`);
  };

  // Confirmar Primeiro Acesso -> Hoje
  const handleConfirmOnboarding = () => {
    const nextActivities = buildExamActivities(selectedExam.id, durationMinutes);
    setActiveActivityId(nextActivities[0].id);
    if (pausedSession && pausedSession.examId !== selectedExam.id) {
      setPausedSession(null);
    }
    setPendingConflict(null);
    setTimeDrawerOpen(false);
    navigateToState("today-plan");
  };

  // Ajuste de tempo com proteção de conflito para sessão interrompida
  const handleRequestDurationChange = (nextDuration: DailyPlanDurationMinutes) => {
    if (nextDuration === durationMinutes) {
      setTimeDrawerOpen(false);
      return;
    }

    if (pausedSession && pausedSession.examId === selectedExam.id) {
      const candidateActivities = buildExamActivities(selectedExam.id, nextDuration);
      const match = candidateActivities.find(
        (a) => a.id === pausedSession.activityId
      );
      if (!match) {
        setPendingConflict({
          targetDuration: nextDuration,
          reason: `O plano de ${formatDurationHuman(nextDuration)} reorganiza o dia em ${candidateActivities.length} atividades e remove a atividade interrompida. Seu progresso salvo permanece protegido até você decidir.`,
        });
        return;
      }
      if (match.minutes * 60 < pausedSession.remainingSeconds) {
        setPendingConflict({
          targetDuration: nextDuration,
          reason: `Em ${formatDurationHuman(nextDuration)}, "${match.topic}" passa para ${match.minutes} min, abaixo dos ${formatClock(pausedSession.remainingSeconds)} restantes da sua sessão interrompida. Seu progresso salvo permanece protegido até você decidir.`,
        });
        return;
      }
    }

    setPendingConflict(null);
    setDurationMinutes(nextDuration);
    setTimeDrawerOpen(false);
  };

  const handleResolveConflictDiscardPause = () => {
    if (!pendingConflict) return;
    const nextDuration = pendingConflict.targetDuration;
    const nextActivities = buildExamActivities(selectedExam.id, nextDuration);
    setPausedSession(null);
    setDurationMinutes(nextDuration);
    setActiveActivityId(nextActivities[0].id);
    setPendingConflict(null);
    setTimeDrawerOpen(false);
  };

  // Iniciar ou retomar atividade atual -> Estado C
  const handleStartOrResume = () => {
    setDemoNotice(null);
    setTimeDrawerOpen(false);
    setPendingConflict(null);

    if (isCurrentActivityPaused && pausedSession) {
      setSessionRemainingSec(pausedSession.remainingSeconds);
      setSessionTotalSec(pausedSession.totalSeconds);
      setCompletedStepIds([...pausedSession.completedStepIds]);
    } else {
      const totalSec = currentActivity.minutes * 60;
      setSessionRemainingSec(totalSec);
      setSessionTotalSec(totalSec);
      setCompletedStepIds([]);
    }

    setTimerRunning(true);
    setHubState("active-session");
    focusScreenHeading("active-session");
  };

  // Interromper e voltar depois -> captura identidade, tempo restante e checklist -> Hoje
  const handleInterruptAndReturn = () => {
    let exactRemaining = sessionRemainingSec;
    if (timerRunning && timerAnchorRef.current) {
      const elapsedSec = Math.floor(
        (Date.now() - timerAnchorRef.current.startedAtMs) / 1000
      );
      exactRemaining = Math.max(
        0,
        timerAnchorRef.current.baseSeconds - elapsedSec
      );
    }

    setTimerRunning(false);
    setSessionRemainingSec(exactRemaining);

    setPausedSession({
      examId: selectedExam.id,
      roleId: selectedRole.id,
      activityId: currentActivity.id,
      remainingSeconds: exactRemaining,
      totalSeconds: sessionTotalSec,
      completedStepIds: [...completedStepIds],
      interruptedAtIso: new Date().toISOString(),
    });

    setHubState("today-plan");
    focusScreenHeading("today-plan");
  };

  const handleToggleChecklistStep = (stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  };

  const handleSelectUpcomingActivity = (activity: V6Activity) => {
    setActiveActivityId(activity.id);
    if (isCurrentActivityPaused) {
      setDemoNotice(
        `A atividade "${currentActivity.topic}" segue com progresso salvo (${formatClock(pausedSession!.remainingSeconds)} restantes). Para estudar "${activity.topic}", conclua ou descarte a pausa ou selecione-a novamente.`
      );
    }
  };

  const activeDurationOption = getDailyPlanOption(durationMinutes);

  const renderSidebarNav = () => (
    <nav aria-label="Navegação da Central de Estudos">
      <ul className="moy-v6-nav-list">
        <li>
          <button
            type="button"
            className="moy-v6-nav-btn"
            aria-current={hubState === "today-plan" ? "page" : undefined}
            onClick={() => navigateToState("today-plan")}
          >
            <Calendar size={18} aria-hidden="true" />
            <span>Hoje</span>
          </button>
        </li>
        <li>
          <button
            type="button"
            className="moy-v6-nav-btn"
            aria-current={hubState === "active-session" ? "page" : undefined}
            onClick={handleStartOrResume}
          >
            <BookOpen size={18} aria-hidden="true" />
            <span>Sessão de estudo</span>
          </button>
        </li>
        <li>
          <button
            type="button"
            className="moy-v6-nav-btn"
            aria-current={hubState === "onboarding" ? "page" : undefined}
            onClick={() => navigateToState("onboarding")}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            <span>Configurar plano</span>
          </button>
        </li>
        <li>
          <button
            type="button"
            className="moy-v6-nav-btn"
            onClick={() => {
              setMobileMenuOpen(false);
              setDemoNotice(
                "Meu edital é um atalho demonstrativo neste protótipo visual (06-C.4). A integração documental real pertence à etapa 06-J."
              );
            }}
          >
            <FileText size={18} aria-hidden="true" />
            <span>Meu edital</span>
          </button>
        </li>
      </ul>
    </nav>
  );

  const renderLabControls = () => (
    <div className="moy-v6-lab-box" data-testid="moy-v6-lab-controls">
      <p className="moy-v6-lab-tag">
        Protótipo visual 06-C.4 · Dados ilustrativos
      </p>
      <button
        type="button"
        className="moy-v6-lab-toggle"
        aria-expanded={labOpen}
        aria-controls="moy-v6-lab-states-panel"
        onClick={() => setLabOpen((prev) => !prev)}
      >
        <span>Estados do protótipo</span>
        {labOpen ? (
          <ChevronUp size={16} aria-hidden="true" />
        ) : (
          <ChevronDown size={16} aria-hidden="true" />
        )}
      </button>
      {labOpen && (
        <div id="moy-v6-lab-states-panel" className="moy-v6-lab-states">
          <button
            type="button"
            className="moy-v6-lab-state-btn"
            aria-current={hubState === "onboarding" ? "step" : undefined}
            onClick={() => navigateToState("onboarding")}
          >
            A. Primeiro acesso
          </button>
          <button
            type="button"
            className="moy-v6-lab-state-btn"
            aria-current={hubState === "today-plan" ? "step" : undefined}
            onClick={() => navigateToState("today-plan")}
          >
            B. Hoje (plano do dia)
          </button>
          <button
            type="button"
            className="moy-v6-lab-state-btn"
            aria-current={hubState === "active-session" ? "step" : undefined}
            onClick={handleStartOrResume}
          >
            C. Sessão de estudo
          </button>
        </div>
      )}
    </div>
  );

  const pausedProgressPercent =
    isCurrentActivityPaused && pausedSession && pausedSession.totalSeconds > 0
      ? Math.min(
          100,
          Math.max(
            4,
            Math.round(
              ((pausedSession.totalSeconds - pausedSession.remainingSeconds) /
                pausedSession.totalSeconds) *
                100
            )
          )
        )
      : 0;

  return (
    <div
      className="moy-v6-page"
      data-moy-sub-state={hubState}
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      <div className="moy-v6-shell">
        {/* Cabeçalho Mobile compacto em azul-marinho */}
        <header className="moy-v6-mobile-header">
          <div className="moy-v6-brand">
            <span className="moy-v6-wordmark">
              mo<span className="moy-v6-wordmark-accent">y</span>.ia
            </span>
            <span className="moy-v6-brand-sub">Central de Estudos</span>
          </div>

          <button
            type="button"
            className="moy-v6-menu-btn"
            aria-expanded={mobileMenuOpen}
            aria-controls="moy-v6-mobile-drawer"
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X size={20} aria-hidden="true" />
            ) : (
              <Menu size={20} aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </header>

        {mobileMenuOpen && (
          <div id="moy-v6-mobile-drawer" className="moy-v6-mobile-drawer">
            {renderSidebarNav()}
            {renderLabControls()}
          </div>
        )}

        {/* Sidebar Desktop em azul-marinho institucional */}
        <aside className="moy-v6-sidebar" aria-label="Menu lateral do assinante">
          <div className="moy-v6-sidebar-top">
            <div className="moy-v6-brand">
              <span className="moy-v6-wordmark">
                mo<span className="moy-v6-wordmark-accent">y</span>.ia
              </span>
              <span className="moy-v6-brand-sub">Central de Estudos</span>
            </div>
            {renderSidebarNav()}
          </div>
          {renderLabControls()}
        </aside>

        {/* Área de trabalho clara (#F4F1E8) */}
        <main className="moy-v6-main" id="conteudo-central-moy">
          {demoNotice && (
            <div className="moy-v6-notice" role="status" aria-live="polite">
              <p className="moy-v6-notice-text">{demoNotice}</p>
              <div className="moy-v6-notice-actions">
                <button
                  type="button"
                  className="moy-v6-btn-secondary"
                  onClick={() => setDemoNotice(null)}
                >
                  Entendi
                </button>
              </div>
            </div>
          )}

          {/* ==================== ESTADO A — PRIMEIRO ACESSO ==================== */}
          {hubState === "onboarding" && (
            <>
              <div className="moy-v6-header">
                <h1
                  ref={onboardingHeadingRef}
                  tabIndex={-1}
                  className="moy-v6-h1"
                >
                  Monte seu plano de hoje
                </h1>
                <p className="moy-v6-subtitle">
                  Escolha o concurso, o cargo e quanto tempo você tem disponível.
                  A sequência detalhada será organizada na tela Hoje.
                </p>
              </div>

              <div className="moy-v6-grid">
                <div className="moy-v6-onboard-steps">
                  <fieldset className="moy-v6-fieldset">
                    <legend className="moy-v6-legend">1. Concurso</legend>
                    <div className="moy-v6-option-grid">
                      {SUBSCRIBER_EXAMS.map((exam) => (
                        <button
                          key={exam.id}
                          type="button"
                          className="moy-v6-choice-btn"
                          aria-pressed={selectedExam.id === exam.id}
                          onClick={() => handleSelectExam(exam.id)}
                        >
                          <span className="moy-v6-choice-title">{exam.name}</span>
                          <span className="moy-v6-choice-sub">{exam.area}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="moy-v6-fieldset">
                    <legend className="moy-v6-legend">
                      2. Cargo compatível com {selectedExam.name}
                    </legend>
                    <div className="moy-v6-option-grid">
                      {selectedExam.roles.map((role) => (
                        <button
                          key={role.id}
                          type="button"
                          className="moy-v6-choice-btn"
                          aria-pressed={selectedRole.id === role.id}
                          onClick={() => setSelectedRoleId(role.id)}
                        >
                          <span className="moy-v6-choice-title">{role.name}</span>
                          <span className="moy-v6-choice-sub">
                            {role.education}
                          </span>
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="moy-v6-fieldset">
                    <legend className="moy-v6-legend">
                      3. Disponibilidade de hoje
                    </legend>
                    <div className="moy-v6-time-group">
                      {DAILY_PLAN_TIME_OPTIONS.map((opt) => (
                        <button
                          key={opt.minutes}
                          type="button"
                          className="moy-v6-time-pill"
                          aria-pressed={durationMinutes === opt.minutes}
                          onClick={() => setDurationMinutes(opt.minutes)}
                        >
                          <Clock size={15} aria-hidden="true" />
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>

                {/* Resumo curto + CTA principal (sem antecipar a lista detalhada) */}
                <aside
                  className="moy-v6-summary-card"
                  aria-label="Resumo da configuração"
                >
                  <p className="moy-v6-kicker">Resumo da escolha</p>
                  <dl className="moy-v6-summary-dl">
                    <div className="moy-v6-summary-row">
                      <dt className="moy-v6-summary-dt">Concurso</dt>
                      <dd className="moy-v6-summary-dd">{selectedExam.name}</dd>
                    </div>
                    <div className="moy-v6-summary-row">
                      <dt className="moy-v6-summary-dt">Cargo</dt>
                      <dd className="moy-v6-summary-dd">{selectedRole.name}</dd>
                    </div>
                    <div className="moy-v6-summary-row">
                      <dt className="moy-v6-summary-dt">Tempo planejado</dt>
                      <dd className="moy-v6-summary-dd">
                        {formatDurationHuman(totalPlannedMinutes)} ·{" "}
                        {activities.length} atividades
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    className="moy-v6-cta"
                    data-testid="v6-confirm-onboarding"
                    onClick={handleConfirmOnboarding}
                  >
                    <span>Montar meu plano</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </aside>
              </div>
            </>
          )}

          {/* ==================== ESTADO B — HOJE ==================== */}
          {hubState === "today-plan" && (
            <>
              <div className="moy-v6-header">
                <div className="moy-v6-header-row">
                  <h1 ref={todayHeadingRef} tabIndex={-1} className="moy-v6-h1">
                    Hoje
                  </h1>
                  <div className="moy-v6-context-controls">
                    <span
                      className="moy-v6-plan-total"
                      data-testid="v6-planned-total"
                    >
                      {formatDurationHuman(totalPlannedMinutes)} planejadas
                    </span>
                    <button
                      type="button"
                      className="moy-v6-text-btn"
                      aria-expanded={timeDrawerOpen}
                      aria-controls="moy-v6-time-drawer"
                      onClick={() => setTimeDrawerOpen((prev) => !prev)}
                    >
                      Ajustar tempo
                    </button>
                  </div>
                </div>

                <div className="moy-v6-context-bar">
                  <p className="moy-v6-context-exam">
                    {selectedExam.name} · {selectedRole.name}
                  </p>
                  <button
                    type="button"
                    className="moy-v6-text-btn"
                    onClick={() => navigateToState("onboarding")}
                  >
                    Alterar concurso ou cargo
                  </button>
                </div>
              </div>

              {timeDrawerOpen && (
                <div
                  id="moy-v6-time-drawer"
                  className="moy-v6-drawer"
                  role="region"
                  aria-label="Ajustar disponibilidade de hoje"
                >
                  <p className="moy-v6-drawer-label">
                    Quanto tempo você tem hoje?
                  </p>
                  <div className="moy-v6-time-group">
                    {DAILY_PLAN_TIME_OPTIONS.map((opt) => (
                      <button
                        key={opt.minutes}
                        type="button"
                        className="moy-v6-time-pill"
                        aria-pressed={durationMinutes === opt.minutes}
                        onClick={() => handleRequestDurationChange(opt.minutes)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {pendingConflict && (
                <div
                  className="moy-v6-notice"
                  role="alert"
                  data-testid="v6-time-conflict"
                >
                  <h2 className="moy-v6-notice-title">
                    Este ajuste afeta sua sessão interrompida
                  </h2>
                  <p className="moy-v6-notice-text">{pendingConflict.reason}</p>
                  <div className="moy-v6-notice-actions">
                    <button
                      type="button"
                      className="moy-v6-cta"
                      onClick={() => {
                        setPendingConflict(null);
                        setTimeDrawerOpen(false);
                      }}
                    >
                      Manter progresso salvo
                    </button>
                    <button
                      type="button"
                      className="moy-v6-btn-secondary"
                      onClick={handleResolveConflictDiscardPause}
                    >
                      Aplicar {formatDurationHuman(pendingConflict.targetDuration)} e
                      descartar pausa
                    </button>
                  </div>
                </div>
              )}

              <div className="moy-v6-grid">
                {/* Foco principal: Atividade atual (única na tela) */}
                <section
                  className="moy-v6-focus-card"
                  aria-labelledby="v6-current-topic"
                  data-testid="v6-focus-card"
                >
                  <div className="moy-v6-focus-top">
                    <p className="moy-v6-kicker">
                      {isCurrentActivityPaused
                        ? `Sessão interrompida · Atividade ${currentActivity.order} de 0${activities.length}`
                        : `Agora · Atividade ${currentActivity.order} de 0${activities.length}`}
                    </p>
                    <span className="moy-v6-duration-badge">
                      <Clock size={14} aria-hidden="true" />
                      <span>{currentActivity.minutes} min</span>
                    </span>
                  </div>

                  <p className="moy-v6-meta-line">
                    {currentActivity.discipline} · {currentActivity.activityType}
                  </p>

                  <h2 id="v6-current-topic" className="moy-v6-topic-title">
                    {currentActivity.topic}
                  </h2>

                  <p className="moy-v6-reason">{currentActivity.reason}</p>

                  {isCurrentActivityPaused && pausedSession && (
                    <div
                      className="moy-v6-resume-panel"
                      data-testid="v6-resume-panel"
                    >
                      <div className="moy-v6-resume-row">
                        <p
                          className="moy-v6-resume-time"
                          data-testid="v6-resume-remaining"
                        >
                          {formatClock(pausedSession.remainingSeconds)} restantes
                        </p>
                        <p className="moy-v6-resume-steps">
                          {pausedSession.completedStepIds.length} de{" "}
                          {SESSION_CHECKLIST_STEPS.length} passos concluídos
                        </p>
                      </div>
                      <div
                        className="moy-v6-progress-track"
                        aria-hidden="true"
                      >
                        <div
                          className="moy-v6-progress-fill"
                          style={{ width: `${pausedProgressPercent}%` }}
                        />
                      </div>
                      <p
                        className="moy-v6-next-step"
                        data-testid="v6-resume-next-step"
                      >
                        <strong>Próximo passo:</strong>{" "}
                        {getNextPendingStepTitle(pausedSession.completedStepIds)}
                      </p>
                    </div>
                  )}

                  <div className="moy-v6-actions">
                    <button
                      type="button"
                      className="moy-v6-cta"
                      data-testid="v6-primary-cta"
                      onClick={handleStartOrResume}
                    >
                      <Play size={18} aria-hidden="true" />
                      <span>
                        {isCurrentActivityPaused
                          ? "Retomar estudo"
                          : "Iniciar estudo"}
                      </span>
                    </button>
                  </div>
                </section>

                {/* Sequência restante do plano (sem repetir a atividade atual) */}
                <section
                  className="moy-v6-sequence"
                  aria-labelledby="v6-seq-heading"
                >
                  <div className="moy-v6-seq-head">
                    <h2 id="v6-seq-heading" className="moy-v6-seq-title">
                      Depois desta sessão
                    </h2>
                    <p className="moy-v6-seq-sub">
                      {upcomingActivities.length}{" "}
                      {upcomingActivities.length === 1
                        ? "atividade"
                        : "atividades"}{" "}
                      · {formatDurationHuman(remainingSequenceMinutes)}
                    </p>
                  </div>

                  <ol className="moy-v6-seq-list" data-testid="v6-upcoming-list">
                    {upcomingActivities.map((item) => (
                      <li key={item.id} className="moy-v6-seq-item">
                        <button
                          type="button"
                          className="moy-v6-seq-btn"
                          onClick={() => handleSelectUpcomingActivity(item)}
                        >
                          <span className="moy-v6-seq-order">{item.order}</span>
                          <span className="moy-v6-seq-body">
                            <span className="moy-v6-seq-subject">
                              {item.discipline}
                            </span>
                            <span className="moy-v6-seq-topic">{item.topic}</span>
                            <span className="moy-v6-seq-type">
                              {item.activityType}
                            </span>
                          </span>
                          <span className="moy-v6-seq-time">
                            {item.minutes} min
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            </>
          )}

          {/* ==================== ESTADO C — SESSÃO DE ESTUDO ==================== */}
          {hubState === "active-session" && (
            <>
              <div className="moy-v6-header">
                <div className="moy-v6-header-row">
                  <button
                    type="button"
                    className="moy-v6-text-btn"
                    onClick={handleInterruptAndReturn}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Voltar para Hoje</span>
                  </button>
                  <span className="moy-v6-plan-total">
                    {selectedExam.name} · {activeDurationOption.label}
                  </span>
                </div>

                <h1
                  ref={sessionHeadingRef}
                  tabIndex={-1}
                  className="moy-v6-h1"
                >
                  {currentActivity.topic}
                </h1>
                <p className="moy-v6-subtitle">
                  {currentActivity.discipline} · {currentActivity.activityType} ·{" "}
                  {currentActivity.minutes} min planejados
                </p>
              </div>

              <div className="moy-v6-grid">
                <section
                  className="moy-v6-focus-card"
                  aria-label="Instrução e checklist da atividade"
                >
                  <p className="moy-v6-kicker">O que fazer agora</p>
                  <p className="moy-v6-instruction-box">
                    {currentActivity.instruction}
                  </p>

                  <p className="moy-v6-kicker">Passos desta sessão</p>
                  <ul className="moy-v6-checklist" data-testid="v6-checklist">
                    {SESSION_CHECKLIST_STEPS.map((step) => {
                      const done = completedStepIds.includes(step.id);
                      return (
                        <li key={step.id}>
                          <label
                            className="moy-v6-check-label"
                            data-done={done ? "true" : "false"}
                          >
                            <input
                              type="checkbox"
                              className="moy-v6-check-input"
                              checked={done}
                              data-step-id={step.id}
                              onChange={() => handleToggleChecklistStep(step.id)}
                            />
                            <span className="moy-v6-check-text">
                              <span className="moy-v6-check-title">
                                {step.order} · {step.title}
                              </span>
                              <span className="moy-v6-check-detail">
                                {step.detail}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <aside
                  className="moy-v6-timer-card"
                  aria-label="Cronômetro da sessão"
                >
                  <p className="moy-v6-kicker">Tempo restante</p>
                  <div
                    className="moy-v6-timer-display"
                    role="timer"
                    aria-live="off"
                    data-testid="v6-timer-display"
                  >
                    {formatClock(sessionRemainingSec)}
                  </div>
                  <p className="moy-v6-timer-status" data-testid="v6-timer-status">
                    {timerRunning
                      ? "Cronômetro em andamento"
                      : "Cronômetro pausado"}
                  </p>

                  <div className="moy-v6-timer-actions">
                    <button
                      type="button"
                      className="moy-v6-btn-secondary"
                      data-testid="v6-toggle-timer"
                      onClick={() => setTimerRunning((prev) => !prev)}
                    >
                      {timerRunning ? (
                        <>
                          <Pause size={16} aria-hidden="true" />
                          <span>Pausar cronômetro</span>
                        </>
                      ) : (
                        <>
                          <Play size={16} aria-hidden="true" />
                          <span>Continuar cronômetro</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="moy-v6-cta"
                      data-testid="v6-interrupt-btn"
                      onClick={handleInterruptAndReturn}
                    >
                      <span>Interromper e voltar depois</span>
                    </button>
                  </div>

                  <p className="moy-v6-persistence-note">
                    Ao interromper, a atividade, o tempo restante e os passos
                    marcados ficam salvos localmente apenas durante esta sessão
                    do navegador (dados ilustrativos).
                  </p>
                </aside>
              </div>
            </>
          )}

          <footer className="moy-v6-footer">
            <span>
              Central de Estudos MOY · Protótipo visual isolado (dados
              ilustrativos)
            </span>
            <span>
              Persistência local válida somente durante esta sessão do navegador.
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
