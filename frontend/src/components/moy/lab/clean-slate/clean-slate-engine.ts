"use client";

/**
 * MOY — Clean Slate Plan & Session Engine (Etapa 06-C.4)
 *
 * Motor funcional limpo e independente criado a partir do zero para a Operação CLEAN SLATE.
 * Reutiliza EXCLUSIVAMENTE o módulo oficial aprovado `daily-plan-data.ts` (Dobras 3 e 4).
 * Zero importações de qualquer versão rejeitada (v1 a v6).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildDailyPlanItems,
  DAILY_PLAN_TIME_OPTIONS,
  sumDailyPlanMinutes,
  type DailyPlanDurationMinutes,
} from "../daily-plan-data";

export { DAILY_PLAN_TIME_OPTIONS, type DailyPlanDurationMinutes };

export type CleanSlateView = "setup" | "today" | "session";
export type CleanSlateUiStatus = "ready" | "loading" | "empty" | "error";

export interface CleanSlateRole {
  id: string;
  name: string;
  level: string;
}

export interface CleanSlateExam {
  id: string;
  shortName: string;
  name: string;
  area: string;
  roles: readonly CleanSlateRole[];
}

export interface CleanSlateActivity {
  id: string;
  order: string;
  discipline: string;
  topic: string;
  format: string;
  minutes: number;
  whyNow: string;
  guidance: string;
}

export interface CleanSlateStep {
  id: string;
  order: string;
  title: string;
  detail: string;
}

export interface CleanSlateSavedSession {
  examId: string;
  roleId: string;
  activityId: string;
  remainingSec: number;
  totalSec: number;
  doneStepIds: string[];
}

export const CLEAN_SLATE_EXAMS: readonly CleanSlateExam[] = [
  {
    id: "trf",
    shortName: "TRF",
    name: "Tribunal Regional Federal (TRF)",
    area: "Área Judiciária e Administrativa",
    roles: [
      { id: "analista-adm", name: "Analista Judiciário — Área Administrativa", level: "Nível Superior" },
      { id: "tecnico-adm", name: "Técnico Judiciário — Área Administrativa", level: "Nível Médio" },
    ],
  },
  {
    id: "executivo",
    shortName: "Executivo Federal",
    name: "Executivo Federal",
    area: "Gestão Pública e Políticas Sociais",
    roles: [
      { id: "atps", name: "Analista Técnico de Políticas Sociais", level: "Nível Superior" },
      { id: "agente-adm", name: "Agente Administrativo", level: "Nível Médio" },
    ],
  },
  {
    id: "tcu",
    shortName: "Tribunal de Contas",
    name: "Tribunal de Contas",
    area: "Controle Externo e Auditoria",
    roles: [
      { id: "auditor", name: "Auditor de Controle Externo", level: "Nível Superior" },
      { id: "tecnico-controle", name: "Técnico de Controle Externo", level: "Nível Médio" },
    ],
  },
];

export const CLEAN_SLATE_STEPS: readonly CleanSlateStep[] = [
  {
    id: "leitura",
    order: "01",
    title: "Leitura orientada do núcleo do tema",
    detail: "Percorra os conceitos centrais e destaque as ideias-chave do assunto.",
  },
  {
    id: "pratica",
    order: "02",
    title: "Questões comentadas de aplicação",
    detail: "Resolva exercícios ilustrativos observando o raciocínio de cada resposta.",
  },
  {
    id: "sintese",
    order: "03",
    title: "Fechamento e pontos de revisão",
    detail: "Registre o que ficou sólido e o que merece retorno na próxima sessão.",
  },
];

const EXAM_TRACKS: Record<
  string,
  readonly {
    discipline: string;
    topic: string;
    format: string;
    whyNow: string;
    guidance: string;
  }[]
> = {
  trf: [
    {
      discipline: "Português",
      topic: "Interpretação de textos",
      format: "Leitura guiada + questões comentadas",
      whyNow: "Abre o seu dia fortalecendo leitura crítica antes das disciplinas jurídicas.",
      guidance: "Leia o trecho orientado sobre coesão e inferência textual e conclua as questões comentadas.",
    },
    {
      discipline: "Direito Administrativo",
      topic: "Atos administrativos",
      format: "Estudo orientado + prática aplicada",
      whyNow: "Tema estruturante do cargo escolhido, posicionado no bloco principal de concentração.",
      guidance: "Revise requisitos, atributos e formas de extinção dos atos administrativos com exercícios.",
    },
    {
      discipline: "Raciocínio Lógico",
      topic: "Proposições lógicas",
      format: "Revisão objetiva + fechamento",
      whyNow: "Fecha a rotina com prática curta de equivalências e conectivos lógicos.",
      guidance: "Resolva a sequência curta de proposições e conclua o fechamento do dia.",
    },
  ],
  executivo: [
    {
      discipline: "Administração Pública",
      topic: "Gestão por resultados e políticas públicas",
      format: "Leitura guiada + questões comentadas",
      whyNow: "Prioriza o eixo central do Executivo Federal logo no início do seu bloco de foco.",
      guidance: "Revise o ciclo de formulação e avaliação de políticas públicas e pratique as questões.",
    },
    {
      discipline: "Direito Constitucional",
      topic: "Administração Pública na Constituição",
      format: "Estudo de artigos + prática aplicada",
      whyNow: "Conecta princípios constitucionais diretamente à rotina de gestão pública.",
      guidance: "Percorra os artigos 37 a 41 da Constituição e valide cada ponto nas questões comentadas.",
    },
    {
      discipline: "Português",
      topic: "Redação oficial e clareza",
      format: "Revisão objetiva + fechamento",
      whyNow: "Encerra o plano consolidando escrita institucional e leitura objetiva.",
      guidance: "Revise atributos da redação oficial e feche os pontos de atenção da sessão.",
    },
  ],
  tcu: [
    {
      discipline: "Auditoria Governamental",
      topic: "Planejamento e evidências de auditoria",
      format: "Leitura guiada + questões comentadas",
      whyNow: "Inicia o dia no núcleo técnico de controle externo com maior exigência de atenção.",
      guidance: "Estude critérios de materialidade e suficiência de evidências com prática comentada.",
    },
    {
      discipline: "Orçamento Público (AFO)",
      topic: "PPA, LDO e LOA",
      format: "Estudo orientado + prática aplicada",
      whyNow: "Aprofunda a articulação orçamentária exigida no cargo de controle.",
      guidance: "Revise o ciclo orçamentário e pratique questões sobre créditos adicionais.",
    },
    {
      discipline: "Direito Administrativo",
      topic: "Licitações e contratos (Lei 14.133)",
      format: "Revisão objetiva + fechamento",
      whyNow: "Consolida modalidades e fases licitatórias em bloco objetivo de fechamento.",
      guidance: "Revise as fases do processo licitatório e conclua o checklist de síntese.",
    },
  ],
};

export function formatMinutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return h === 1 ? "1 hora" : `${h} horas`;
  return `${h}h${String(m).padStart(2, "0")}`;
}

export function formatClockMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getNextStepTitle(doneIds: readonly string[]): string {
  const pending = CLEAN_SLATE_STEPS.find((s) => !doneIds.includes(s.id));
  return pending ? pending.title : "Todos os passos concluídos";
}

export function useCleanSlateStudyHub(storageNamespace: string) {
  const storageKey = `moy_clean_slate_${storageNamespace}_v1`;

  const [view, setView] = useState<CleanSlateView>("today");
  const [uiStatus, setUiStatus] = useState<CleanSlateUiStatus>("ready");
  const [examId, setExamId] = useState<string>(CLEAN_SLATE_EXAMS[0].id);
  const [roleId, setRoleId] = useState<string>(CLEAN_SLATE_EXAMS[0].roles[0].id);
  const [duration, setDuration] = useState<DailyPlanDurationMinutes>(100);
  const [focusedId, setFocusedId] = useState<string>("trf-1");
  const [savedSession, setSavedSession] = useState<CleanSlateSavedSession | null>(null);

  const [remainingSec, setRemainingSec] = useState<number>(35 * 60);
  const [totalSec, setTotalSec] = useState<number>(35 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [doneStepIds, setDoneStepIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const anchorRef = useRef<{ startedAt: number; baseSec: number } | null>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.examId) setExamId(parsed.examId);
        if (parsed.roleId) setRoleId(parsed.roleId);
        if (parsed.duration) setDuration(parsed.duration);
        if (parsed.focusedId) setFocusedId(parsed.focusedId);
        if (parsed.savedSession) setSavedSession(parsed.savedSession);
      }
    } catch {
      // sessionStorage indisponível
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({ examId, roleId, duration, focusedId, savedSession })
      );
    } catch {
      // ignora erro de quota
    }
  }, [hydrated, storageKey, examId, roleId, duration, focusedId, savedSession]);

  const exam = useMemo(
    () => CLEAN_SLATE_EXAMS.find((e) => e.id === examId) ?? CLEAN_SLATE_EXAMS[0],
    [examId]
  );

  const role = useMemo(
    () => exam.roles.find((r) => r.id === roleId) ?? exam.roles[0],
    [exam, roleId]
  );

  const activities = useMemo<CleanSlateActivity[]>(() => {
    const base = buildDailyPlanItems(duration);
    const track = EXAM_TRACKS[exam.id] ?? EXAM_TRACKS.trf;
    return base.map((item, i) => {
      const meta = track[i] ?? track[0];
      return {
        id: `${exam.id}-${i + 1}`,
        order: String(i + 1).padStart(2, "0"),
        discipline: meta.discipline,
        topic: meta.topic,
        format: meta.format,
        minutes: item.minutes,
        whyNow: meta.whyNow,
        guidance: meta.guidance,
      };
    });
  }, [exam.id, duration]);

  const totalMinutes = useMemo(
    () => sumDailyPlanMinutes(buildDailyPlanItems(duration)),
    [duration]
  );

  const currentActivity = useMemo(() => {
    if (savedSession && savedSession.examId === exam.id) {
      const found = activities.find((a) => a.id === savedSession.activityId);
      if (found) return found;
    }
    return activities.find((a) => a.id === focusedId) ?? activities[0];
  }, [activities, focusedId, savedSession, exam.id]);

  const upcomingActivities = useMemo(
    () => activities.filter((a) => a.id !== currentActivity.id),
    [activities, currentActivity.id]
  );

  const isPaused = Boolean(
    savedSession &&
      savedSession.examId === exam.id &&
      savedSession.activityId === currentActivity.id
  );

  useEffect(() => {
    if (view !== "session" || !running) {
      anchorRef.current = null;
      return;
    }
    anchorRef.current = { startedAt: Date.now(), baseSec: remainingSec };
    const id = window.setInterval(() => {
      if (!anchorRef.current) return;
      const elapsed = Math.floor((Date.now() - anchorRef.current.startedAt) / 1000);
      const next = Math.max(0, anchorRef.current.baseSec - elapsed);
      setRemainingSec(next);
      if (next === 0) setRunning(false);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, running]);

  const selectExam = useCallback(
    (nextExamId: string) => {
      const target = CLEAN_SLATE_EXAMS.find((e) => e.id === nextExamId);
      if (!target) return;
      setExamId(target.id);
      if (!target.roles.some((r) => r.id === roleId)) {
        setRoleId(target.roles[0].id);
      }
      setFocusedId(`${target.id}-1`);
    },
    [roleId]
  );

  const confirmSetup = useCallback(() => {
    setUiStatus("ready");
    setFocusedId(`${exam.id}-1`);
    if (savedSession && savedSession.examId !== exam.id) {
      setSavedSession(null);
    }
    setView("today");
  }, [exam.id, savedSession]);

  const startOrResume = useCallback(() => {
    setUiStatus("ready");
    if (isPaused && savedSession) {
      setRemainingSec(savedSession.remainingSec);
      setTotalSec(savedSession.totalSec);
      setDoneStepIds([...savedSession.doneStepIds]);
    } else {
      const secs = currentActivity.minutes * 60;
      setRemainingSec(secs);
      setTotalSec(secs);
      setDoneStepIds([]);
    }
    setRunning(true);
    setView("session");
  }, [isPaused, savedSession, currentActivity.minutes]);

  const interruptSession = useCallback(() => {
    let exact = remainingSec;
    if (running && anchorRef.current) {
      const elapsed = Math.floor((Date.now() - anchorRef.current.startedAt) / 1000);
      exact = Math.max(0, anchorRef.current.baseSec - elapsed);
    }
    setRunning(false);
    setRemainingSec(exact);
    setSavedSession({
      examId: exam.id,
      roleId: role.id,
      activityId: currentActivity.id,
      remainingSec: exact,
      totalSec,
      doneStepIds: [...doneStepIds],
    });
    setView("today");
  }, [remainingSec, running, exam.id, role.id, currentActivity.id, totalSec, doneStepIds]);

  const toggleStep = useCallback((stepId: string) => {
    setDoneStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  }, []);

  return {
    view,
    setView,
    uiStatus,
    setUiStatus,
    exam,
    role,
    setRoleId,
    selectExam,
    duration,
    setDuration,
    activities,
    totalMinutes,
    currentActivity,
    upcomingActivities,
    setFocusedId,
    savedSession,
    isPaused,
    remainingSec,
    totalSec,
    running,
    setRunning,
    doneStepIds,
    toggleStep,
    confirmSetup,
    startOrResume,
    interruptSession,
  };
}
