/**
 * MOY — Dados e Regras Demonstrativas da Terceira Seção: Plano Diário MOY (Etapa 06-C.3.4)
 *
 * - Compatível com o cartão homologado da primeira dobra (100 min = 35 + 40 + 25).
 * - Linguagem 100% humana (zero jargões técnicos proibidos).
 * - Percentuais de progresso ilustrativos permanecem estritamente invariantes ao alterar o tempo.
 * - Nenhuma associação indevida a cargo específico e nenhuma fabricação de dados de edital.
 */

export type DailyPlanDurationMinutes = 30 | 60 | 100 | 120 | 180;

export interface DailyPlanTimeOption {
  minutes: DailyPlanDurationMinutes;
  label: string;
  totalLabel: string;
  summaryText: string;
}

export interface DailyPlanSubjectBase {
  id: "portugues" | "direito-adm" | "raciocinio-logico";
  subject: string;
  topic: string;
  activity: string;
  /** Progresso ilustrativo independente da duração (invariante ao mudar o tempo) */
  progress: number;
  delayMs: number;
  whyStudy: string;
}

export interface DailyPlanRenderedItem extends DailyPlanSubjectBase {
  order: string;
  minutes: number;
  isNextRecommended: boolean;
}

export const DAILY_PLAN_DEFAULT_DURATION: DailyPlanDurationMinutes = 100;

export const DAILY_PLAN_TIME_OPTIONS: readonly DailyPlanTimeOption[] = [
  {
    minutes: 30,
    label: "30 min",
    totalLabel: "30 min de estudos",
    summaryText: "Rotina enxuta com 2 atividades prioritárias para manter o ritmo hoje.",
  },
  {
    minutes: 60,
    label: "1 hora",
    totalLabel: "1 hora de estudos",
    summaryText: "Sessão equilibrada com 3 atividades objetivas para avançar com constância.",
  },
  {
    minutes: 100,
    label: "1h40",
    totalLabel: "1h40 de estudos",
    summaryText: "Distribuição balanceada entre teoria, prática e revisão nas 3 disciplinas.",
  },
  {
    minutes: 120,
    label: "2 horas",
    totalLabel: "2 horas de estudos",
    summaryText: "Bloco consistente com tempo dedicado para aprofundamento e questões.",
  },
  {
    minutes: 180,
    label: "3 horas",
    totalLabel: "3 horas de estudos",
    summaryText: "Jornada estendida com prática aprofundada e revisão completa do dia.",
  },
];

export const DAILY_PLAN_SUBJECTS: readonly DailyPlanSubjectBase[] = [
  {
    id: "portugues",
    subject: "Português",
    topic: "Interpretação de textos",
    activity: "Leitura orientada e questões comentadas",
    progress: 35,
    delayMs: 300,
    whyStudy:
      "Exemplo ilustrativo: este assunto faz parte do conteúdo previsto para o seu concurso e está incluído no seu planejamento de hoje para consolidar sua base de leitura.",
  },
  {
    id: "direito-adm",
    subject: "Direito Administrativo",
    topic: "Atos administrativos",
    activity: "Estudo e aplicação prática",
    progress: 70,
    delayMs: 600,
    whyStudy:
      "Exemplo ilustrativo: este assunto faz parte do conteúdo previsto para o seu concurso e aparece no plano de hoje para reforçar a prática do conteúdo em andamento.",
  },
  {
    id: "raciocinio-logico",
    subject: "Raciocínio Lógico",
    topic: "Proposições lógicas",
    activity: "Resolução de questões e revisão",
    progress: 25,
    delayMs: 900,
    whyStudy:
      "Exemplo ilustrativo: este assunto faz parte do conteúdo previsto para o seu concurso e foi incluído no planejamento de hoje para fortalecer seu ritmo de resolução.",
  },
];

const DAILY_PLAN_SPLITS: Record<DailyPlanDurationMinutes, readonly number[]> = {
  30: [20, 10],
  60: [25, 20, 15],
  100: [35, 40, 25],
  120: [45, 45, 30],
  180: [70, 65, 45],
};

export function getDailyPlanOption(
  minutes: DailyPlanDurationMinutes
): DailyPlanTimeOption {
  return (
    DAILY_PLAN_TIME_OPTIONS.find((opt) => opt.minutes === minutes) ??
    DAILY_PLAN_TIME_OPTIONS[2]
  );
}

export function buildDailyPlanItems(
  minutes: DailyPlanDurationMinutes
): DailyPlanRenderedItem[] {
  const splits = DAILY_PLAN_SPLITS[minutes] ?? DAILY_PLAN_SPLITS[100];
  return splits.map((splitMinutes, idx) => {
    const base = DAILY_PLAN_SUBJECTS[idx];
    return {
      ...base,
      order: `0${idx + 1}`,
      minutes: splitMinutes,
      isNextRecommended: idx === 0,
    };
  });
}

export function sumDailyPlanMinutes(
  items: readonly DailyPlanRenderedItem[]
): number {
  return items.reduce((acc, item) => acc + item.minutes, 0);
}
