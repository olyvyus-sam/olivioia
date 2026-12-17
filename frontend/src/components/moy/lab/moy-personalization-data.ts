/**
 * MOY — Dados e Regras Demonstrativas da Quarta Dobra: Personalização Inteligente (Etapa 06-C.3.5)
 *
 * - Reutiliza integralmente a fonte homologada `daily-plan-data.ts` para as distribuições de tempo.
 * - Paleta institucional estrita: #082446 (azul-marinho), #EA731A (laranja), #F4F1E8 (marfim), #FFFFFF (branco).
 * - Rastreabilidade explícita dos 8 diferenciais proprietários (MOY-DIF-01..08).
 * - Zero fabricação de estatísticas de banca, pesos, probabilidades ou números de páginas.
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

export type PersonalizationSituationId =
  | "less-time"
  | "what-to-study"
  | "many-errors"
  | "keep-focus";

export interface PersonalizationOption {
  id: PersonalizationSituationId;
  label: string;
  differentials: readonly string[];
}

export const PERSONALIZATION_OPTIONS: readonly PersonalizationOption[] = [
  {
    id: "less-time",
    label: "Hoje tenho menos tempo",
    differentials: ["MOY-DIF-02", "MOY-DIF-07"],
  },
  {
    id: "what-to-study",
    label: "Não sei o que estudar",
    differentials: ["MOY-DIF-03", "MOY-DIF-04"],
  },
  {
    id: "many-errors",
    label: "Estou errando muitas questões",
    differentials: ["MOY-DIF-01", "MOY-DIF-06"],
  },
  {
    id: "keep-focus",
    label: "Preciso manter o foco",
    differentials: ["MOY-DIF-05", "MOY-DIF-08"],
  },
];

export const PERSONALIZATION_DEFAULT_TIME: DailyPlanDurationMinutes = 30;
export const PERSONALIZATION_ORIGINAL_TIME: DailyPlanDurationMinutes = 120;

export interface ReorganizationStatus {
  kind: "reduced" | "kept" | "expanded";
  prefix: string;
  fromBold: string;
  middle: string;
  toBold: string;
  suffix: string;
  complementaryNote: string;
}

const DURATION_SPOKEN_LABELS: Record<DailyPlanDurationMinutes, string> = {
  30: "30 minutos",
  60: "1 hora",
  100: "1h40",
  120: "2 horas",
  180: "3 horas",
};

export function getReorganizationStatus(
  minutes: DailyPlanDurationMinutes
): ReorganizationStatus {
  const target = DURATION_SPOKEN_LABELS[minutes];
  if (minutes < PERSONALIZATION_ORIGINAL_TIME) {
    return {
      kind: "reduced",
      prefix: "Plano ajustado de ",
      fromBold: "2 horas",
      middle: " para ",
      toBold: target,
      suffix: "",
      complementaryNote: "As demais atividades ficam para depois.",
    };
  }
  if (minutes === PERSONALIZATION_ORIGINAL_TIME) {
    return {
      kind: "kept",
      prefix: "Plano mantido em ",
      fromBold: "2 horas",
      middle: "",
      toBold: "",
      suffix: " conforme sua rotina original",
      complementaryNote: "Todas as atividades previstas para hoje estão incluídas.",
    };
  }
  return {
    kind: "expanded",
    prefix: "Plano ampliado de ",
    fromBold: "2 horas",
    middle: " para ",
    toBold: target,
    suffix: "",
    complementaryNote:
      "Tempo extra distribuído para aprofundar sua preparação hoje.",
  };
}

/** Experiência 02 — Não sei o que estudar (MOY-DIF-03 + MOY-DIF-04) */
export interface WhatToStudyData {
  subject: string;
  topic: string;
  summary: string;
  whyStudyTitle: string;
  whyStudyText: string;
  editalSourceLabel: string;
  editalDiscipline: string;
  editalExcerpt: string;
  editalDisclaimer: string;
}

export const WHAT_TO_STUDY_DATA: WhatToStudyData = {
  subject: "Língua Portuguesa",
  topic: "Interpretação de textos",
  summary: "Este assunto faz parte do conteúdo previsto no edital do seu cargo.",
  whyStudyTitle: "Por que estudar isso agora?",
  whyStudyText:
    "Exemplo ilustrativo: interpretar textos com clareza fortalece sua leitura em toda a prova e aparece como ponto inicial organizado na sua rotina de estudos.",
  editalSourceLabel: "Trecho demonstrativo do edital ilustrativo",
  editalDiscipline: "Língua Portuguesa — Conteúdo Programático Demonstrativo",
  editalExcerpt:
    "Compreensão e interpretação de textos de gêneros variados; reconhecimento de tipos e gêneros textuais; domínio dos mecanismos de coesão e coerência textual.",
  editalDisclaimer:
    "Conteúdo demonstrativo ilustrativo — nenhuma numeração de página, peso ou estatística de banca é inventada.",
};

/** Experiência 03 — Estou errando muitas questões (MOY-DIF-01 + MOY-DIF-06) */
export interface DiagnosticMetricItem {
  id: string;
  topic: string;
  correct: number;
  total: number;
  percentage: number;
  isPriority: boolean;
}

export const PERFORMANCE_DIAGNOSTIC_ITEMS: readonly DiagnosticMetricItem[] = [
  {
    id: "interpretacao",
    topic: "Interpretação de textos",
    correct: 9,
    total: 10,
    percentage: Math.round((9 / 10) * 100),
    isPriority: false,
  },
  {
    id: "pontuacao",
    topic: "Pontuação",
    correct: 15,
    total: 20,
    percentage: Math.round((15 / 20) * 100),
    isPriority: false,
  },
  {
    id: "concordancia",
    topic: "Concordância verbal",
    correct: 4,
    total: 10,
    percentage: Math.round((4 / 10) * 100),
    isPriority: true,
  },
];

export const PERFORMANCE_DIAGNOSTIC_MESSAGE =
  "Você acertou 4 de 10 questões de concordância verbal. Que tal revisar esse assunto e praticar mais um pouco?";

export const SUGGESTED_REVISION_STEPS: readonly {
  order: string;
  title: string;
  duration: string;
}[] = [
  {
    order: "01",
    title: "Revisão objetiva das regras centrais de concordância verbal",
    duration: "10 min",
  },
  {
    order: "02",
    title: "Prática guiada com questões comentadas do assunto",
    duration: "15 min",
  },
  {
    order: "03",
    title: "Fechamento rápido para consolidar os pontos de atenção",
    duration: "5 min",
  },
];

/** Experiência 04 — Preciso manter o foco (MOY-DIF-05 + MOY-DIF-08) */
export type FocusDurationMinutes = 15 | 25 | 45;

export const FOCUS_DURATION_OPTIONS: readonly FocusDurationMinutes[] = [
  15, 25, 45,
];
export const FOCUS_DEFAULT_MINUTES: FocusDurationMinutes = 25;
