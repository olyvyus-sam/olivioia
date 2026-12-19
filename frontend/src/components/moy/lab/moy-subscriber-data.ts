/**
 * MOY — Dados Demonstrativos da Etapa 06-C.4 (Experiência Visual do Assinante — Central de Estudos)
 *
 * - Reutiliza integralmente as distribuições homologadas de `daily-plan-data.ts`.
 * - Todos os dados são explicitamente identificados como ilustrativos (nenhuma chamada externa ou backend).
 * - Linguagem 100% humana, sem estatísticas inventadas de banca, pesos ou probabilidades.
 */

import {
  buildDailyPlanItems,
  DAILY_PLAN_TIME_OPTIONS,
  getDailyPlanOption,
  sumDailyPlanMinutes,
  type DailyPlanDurationMinutes,
  type DailyPlanRenderedItem,
} from "./daily-plan-data";

export {
  buildDailyPlanItems,
  DAILY_PLAN_TIME_OPTIONS,
  getDailyPlanOption,
  sumDailyPlanMinutes,
  type DailyPlanDurationMinutes,
  type DailyPlanRenderedItem,
};

export interface SubscriberExamOption {
  id: string;
  name: string;
  area: string;
  roles: readonly {
    id: string;
    name: string;
    education: string;
  }[];
}

export const SUBSCRIBER_EXAMS: readonly SubscriberExamOption[] = [
  {
    id: "trf",
    name: "Tribunal Regional Federal (TRF)",
    area: "Área Judiciária e Administrativa",
    roles: [
      {
        id: "analista-adm",
        name: "Analista Judiciário — Área Administrativa",
        education: "Nível Superior",
      },
      {
        id: "tecnico-adm",
        name: "Técnico Judiciário — Área Administrativa",
        education: "Nível Médio",
      },
    ],
  },
  {
    id: "executivo",
    name: "Executivo Federal",
    area: "Gestão Pública e Planejamento",
    roles: [
      {
        id: "analista-politicas",
        name: "Analista Técnico de Políticas Sociais",
        education: "Nível Superior",
      },
      {
        id: "agente-adm",
        name: "Agente Administrativo",
        education: "Nível Médio",
      },
    ],
  },
  {
    id: "controle",
    name: "Tribunal de Contas",
    area: "Controle Externo e Auditoria",
    roles: [
      {
        id: "auditor-controle",
        name: "Auditor de Controle Externo",
        education: "Nível Superior",
      },
      {
        id: "tecnico-controle",
        name: "Técnico de Controle Externo",
        education: "Nível Médio",
      },
    ],
  },
];

export interface SessionChecklistStep {
  id: string;
  order: string;
  title: string;
  detail: string;
}

export const SESSION_CHECKLIST_STEPS: readonly SessionChecklistStep[] = [
  {
    id: "step-leitura",
    order: "01",
    title: "Leitura orientada do assunto",
    detail:
      "Revise os conceitos essenciais e identifique as ideias centrais do tema.",
  },
  {
    id: "step-questoes",
    order: "02",
    title: "Questões comentadas de fixação",
    detail:
      "Pratique aplicando o conteúdo em questões demonstrativas com explicação clara.",
  },
  {
    id: "step-fechamento",
    order: "03",
    title: "Revisão rápida de fechamento",
    detail:
      "Consolide os pontos que exigem atenção para a próxima sessão.",
  },
];

export type SubscriberHubState = "onboarding" | "today-plan" | "active-session";
