/**
 * MOY — Fonte Única de Dados e Regras Demonstrativas do Fluxo Inteligente (Etapa 06-C.3.3)
 *
 * - Linguagem 100% humana (zero jargões técnicos proibidos).
 * - Exemplos ilustrativos claramente identificados, sem fabricação de dados oficiais.
 * - Isolamento estrito de conteúdos por cargo e soma matemática exata por duração.
 * - Guard documental rigoroso: selecionar arquivo nunca equivale a validação automática.
 */

export type SmartFlowRoleId = "analista-adm" | "tecnico-jud" | "auditor-fiscal";
export type SmartFlowDurationMinutes = 30 | 60 | 120 | 180;

/** Intervalo padrão de avanço automático entre etapas do Fluxo Inteligente MOY (ms). */
export const SMART_FLOW_AUTO_ADVANCE_MS = 4500;

export type DocumentaryScenarioState =
  | "complement_needed"
  | "locate_document"
  | "pending_conference"
  | "confirmed_example"
  | "unconfirmed_blocked";

export interface SmartFlowStepMeta {
  index: number;
  number: string;
  id: string;
  title: string;
  shortTitle: string;
  description: string;
}

export interface SmartFlowTopicEvidence {
  documentName: string;
  page: string;
  section: string;
  excerpt: string;
}

export interface SmartFlowSubject {
  id: string;
  name: string;
  weight: "alta" | "media";
  whyStudy: string;
  topics: readonly string[];
  evidence: SmartFlowTopicEvidence;
  /** Progresso ilustrativo independente da duração em minutos */
  illustrativeProgress: number;
}

export interface SmartFlowRole {
  id: SmartFlowRoleId;
  title: string;
  area: string;
  level: string;
  exampleNotice: string;
  subjects: readonly SmartFlowSubject[];
  evolutionSummary: {
    previousWeekMinutes: number;
    currentWeekMinutes: number;
    completedActivities: number;
    nextGoal: string;
    focusRecommendation: string;
  };
}

export interface SmartFlowPlanActivity {
  id: string;
  subjectId: string;
  subjectName: string;
  activityType: string;
  minutes: number;
  priorityNote: string;
  illustrativeProgress: number;
  delayMs: number;
}

export const SMART_FLOW_STEPS: readonly SmartFlowStepMeta[] = [
  {
    index: 0,
    number: "01",
    id: "envie-seu-edital",
    title: "Envie seu edital",
    shortTitle: "Edital",
    description: "Apresente o edital do concurso que você deseja fazer.",
  },
  {
    index: 1,
    number: "02",
    id: "escolha-seu-cargo",
    title: "Escolha seu cargo",
    shortTitle: "Cargo",
    description:
      "Veja os cargos encontrados no edital e escolha aquele para o qual deseja se preparar.",
  },
  {
    index: 2,
    number: "03",
    id: "descubra-o-que-estudar",
    title: "Descubra o que estudar",
    shortTitle: "Conteúdos",
    description:
      "Conheça as disciplinas e os assuntos previstos para o cargo que você escolheu.",
  },
  {
    index: 3,
    number: "04",
    id: "organize-sua-rotina",
    title: "Organize sua rotina",
    shortTitle: "Rotina",
    description:
      "Informe quanto tempo você tem disponível e descubra como distribuir seus estudos.",
  },
  {
    index: 4,
    number: "05",
    id: "receba-seu-plano",
    title: "Receba seu plano",
    shortTitle: "Plano",
    description:
      "Veja o que estudar, por onde começar e quanto tempo dedicar a cada atividade.",
  },
  {
    index: 5,
    number: "06",
    id: "acompanhe-sua-evolucao",
    title: "Acompanhe sua evolução",
    shortTitle: "Evolução",
    description:
      "Entenda seus avanços e descubra quais assuntos merecem mais atenção.",
  },
] as const;

export const SMART_FLOW_DURATIONS: readonly {
  minutes: SmartFlowDurationMinutes;
  label: string;
  shortLabel: string;
}[] = [
  { minutes: 30, label: "30 minutos", shortLabel: "30 min" },
  { minutes: 60, label: "1 hora", shortLabel: "1h" },
  { minutes: 120, label: "2 horas", shortLabel: "2h" },
  { minutes: 180, label: "3 horas", shortLabel: "3h" },
] as const;

export const SMART_FLOW_ROLES: readonly SmartFlowRole[] = [
  {
    id: "analista-adm",
    title: "Analista Administrativo",
    area: "Gestão Pública",
    level: "Nível Superior",
    exampleNotice: "Edital de exemplo — Concurso Administrativo",
    subjects: [
      {
        id: "adm-portugues",
        name: "Português",
        weight: "alta",
        whyStudy: "Presente em toda a prova objetiva e decisiva para interpretação de questões.",
        topics: [
          "Compreensão e interpretação de textos",
          "Coesão, coerência e reescrita de frases",
          "Concordância verbal e nominal",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 14",
          section: "Anexo II — Conhecimentos Gerais, item 1.1",
          excerpt:
            "Leitura, compreensão e interpretação de textos oficiais, coesão referencial e concordância.",
        },
        illustrativeProgress: 35,
      },
      {
        id: "adm-dir-adm",
        name: "Direito Administrativo",
        weight: "alta",
        whyStudy: "Disciplina central do cargo de Analista Administrativo no exemplo apresentado.",
        topics: [
          "Princípios da Administração Pública",
          "Atos administrativos e poderes",
          "Licitações e contratos administrativos",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 16",
          section: "Anexo II — Conhecimentos Específicos, item 2.3",
          excerpt:
            "Regime jurídico administrativo, atos, poderes, organização e contratações públicas.",
        },
        illustrativeProgress: 70,
      },
      {
        id: "adm-gestao",
        name: "Administração Pública",
        weight: "media",
        whyStudy: "Conecta planejamento estratégico, orçamento e atendimento ao cidadão.",
        topics: [
          "Planejamento governamental e indicadores",
          "Gestão por processos e resultados",
          "Ética e governança no setor público",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 18",
          section: "Anexo II — Conhecimentos Específicos, item 3.1",
          excerpt:
            "Evolução da administração pública, indicadores de desempenho e governança.",
        },
        illustrativeProgress: 25,
      },
    ],
    evolutionSummary: {
      previousWeekMinutes: 210,
      currentWeekMinutes: 290,
      completedActivities: 9,
      nextGoal: "Concluir revisão de Atos Administrativos",
      focusRecommendation:
        "Reforce Interpretação de Textos antes da próxima bateria de exercícios.",
    },
  },
  {
    id: "tecnico-jud",
    title: "Técnico Judiciário",
    area: "Área Judiciária",
    level: "Nível Médio / Superior",
    exampleNotice: "Edital de exemplo — Tribunal Regional",
    subjects: [
      {
        id: "jud-const",
        name: "Direito Constitucional",
        weight: "alta",
        whyStudy: "Base das questões específicas de tribunais e organização do Judiciário.",
        topics: [
          "Direitos e garantias fundamentais",
          "Organização do Poder Judiciário",
          "Funções essenciais à Justiça",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 19",
          section: "Anexo III — Conteúdo do Cargo, item 1.2",
          excerpt:
            "Direitos fundamentais, remédios constitucionais e estrutura do Poder Judiciário.",
        },
        illustrativeProgress: 45,
      },
      {
        id: "jud-proc",
        name: "Noções de Direito Processual",
        weight: "alta",
        whyStudy: "Concentra rotinas de cartório, prazos e atos processuais do dia a dia.",
        topics: [
          "Atos processuais e comunicação",
          "Prazos e nulidades processuais",
          "Competência e recursos básicos",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 21",
          section: "Anexo III — Conteúdo do Cargo, item 2.1",
          excerpt:
            "Forma, tempo e lugar dos atos processuais, citações, intimações e prazos.",
        },
        illustrativeProgress: 60,
      },
      {
        id: "jud-info",
        name: "Informática Aplicada",
        weight: "media",
        whyStudy: "Exigida para rotina de sistemas eletrônicos e segurança da informação.",
        topics: [
          "Editor de textos e planilhas",
          "Segurança da informação e certificação digital",
          "Organização de arquivos e nuvem",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 15",
          section: "Anexo III — Conhecimentos Básicos, item 3.4",
          excerpt:
            "Conceitos de segurança, assinatura digital, planilhas e editoração eletrônica.",
        },
        illustrativeProgress: 30,
      },
    ],
    evolutionSummary: {
      previousWeekMinutes: 180,
      currentWeekMinutes: 255,
      completedActivities: 8,
      nextGoal: "Fechar a lista de Prazos Processuais",
      focusRecommendation:
        "Dedique 15 minutos extras a Direitos Fundamentais na próxima sessão.",
    },
  },
  {
    id: "auditor-fiscal",
    title: "Auditor Fiscal",
    area: "Carreira Fiscal",
    level: "Nível Superior",
    exampleNotice: "Edital de exemplo — Secretaria da Fazenda",
    subjects: [
      {
        id: "fis-trib",
        name: "Direito Tributário",
        weight: "alta",
        whyStudy: "Maior peso no exemplo de prova fiscal e base para legislação específica.",
        topics: [
          "Sistema Tributário Nacional e princípios",
          "Obrigação e crédito tributário",
          "Lançamento, suspensão e extinção",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 24",
          section: "Anexo IV — Conhecimentos Específicos, item 1.1",
          excerpt:
            "Limitações ao poder de tributar, fato gerador, responsabilidade e crédito tributário.",
        },
        illustrativeProgress: 40,
      },
      {
        id: "fis-cont",
        name: "Contabilidade Geral",
        weight: "alta",
        whyStudy: "Essencial para análise de demonstrações e questões práticas da área fiscal.",
        topics: [
          "Estrutura conceitual e patrimônio",
          "Escrituração e balanço patrimonial",
          "Demonstração do resultado do exercício",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 26",
          section: "Anexo IV — Conhecimentos Específicos, item 2.2",
          excerpt:
            "Reconhecimento contábil, balanço patrimonial, apuração de resultado e ajustes.",
        },
        illustrativeProgress: 55,
      },
      {
        id: "fis-aud",
        name: "Auditoria Fiscal",
        weight: "media",
        whyStudy: "Integra técnicas de amostragem, evidências e conferência documental.",
        topics: [
          "Planejamento e procedimentos de auditoria",
          "Amostragem e avaliação de riscos",
          "Relatórios e achados de fiscalização",
        ],
        evidence: {
          documentName: "Edital de exemplo (ilustrativo)",
          page: "Página 29",
          section: "Anexo IV — Conhecimentos Específicos, item 3.1",
          excerpt:
            "Testes de observância e substantivos, evidências de auditoria e parecer técnico.",
        },
        illustrativeProgress: 20,
      },
    ],
    evolutionSummary: {
      previousWeekMinutes: 240,
      currentWeekMinutes: 330,
      completedActivities: 11,
      nextGoal: "Completar revisão de Crédito Tributário",
      focusRecommendation:
        "Revise lançamentos contábeis antes de avançar para demonstrações avançadas.",
    },
  },
] as const;

export function getSmartFlowRole(roleId: SmartFlowRoleId): SmartFlowRole {
  return SMART_FLOW_ROLES.find((r) => r.id === roleId) ?? SMART_FLOW_ROLES[0];
}

/**
 * Distribuição determinística e exata do tempo de estudo.
 * Garante que a soma das atividades corresponda exatamente à duração selecionada
 * (30, 60, 120 ou 180 minutos) e prioriza disciplinas centrais quando o tempo é reduzido.
 */
export function buildRoutineDistribution(
  roleId: SmartFlowRoleId,
  totalMinutes: SmartFlowDurationMinutes
): SmartFlowPlanActivity[] {
  const role = getSmartFlowRole(roleId);
  const [s1, s2, s3] = role.subjects;

  if (totalMinutes === 30) {
    // Priorização "Hoje tenho menos tempo": foca nas duas disciplinas de maior peso (20 + 10 = 30 min)
    return [
      {
        id: `${s1.id}-30`,
        subjectId: s1.id,
        subjectName: s1.name,
        activityType: "Revisão essencial + 5 questões",
        minutes: 20,
        priorityNote: "Prioridade alta para dia com menos tempo",
        illustrativeProgress: s1.illustrativeProgress,
        delayMs: 250,
      },
      {
        id: `${s2.id}-30`,
        subjectId: s2.id,
        subjectName: s2.name,
        activityType: "Fixação rápida de pontos-chave",
        minutes: 10,
        priorityNote: "Mantém o ritmo da disciplina principal",
        illustrativeProgress: s2.illustrativeProgress,
        delayMs: 500,
      },
    ];
  }

  const splits: Record<Exclude<SmartFlowDurationMinutes, 30>, readonly [number, number, number]> = {
    60: [25, 20, 15],
    120: [45, 45, 30],
    180: [70, 65, 45],
  };

  const [m1, m2, m3] = splits[totalMinutes];

  return [
    {
      id: `${s1.id}-${totalMinutes}`,
      subjectId: s1.id,
      subjectName: s1.name,
      activityType: "Leitura guiada + questões comentadas",
      minutes: m1,
      priorityNote: "Comece por aqui",
      illustrativeProgress: s1.illustrativeProgress,
      delayMs: 250,
    },
    {
      id: `${s2.id}-${totalMinutes}`,
      subjectId: s2.id,
      subjectName: s2.name,
      activityType: "Estudo do assunto principal + prática",
      minutes: m2,
      priorityNote: "Foco específico do cargo",
      illustrativeProgress: s2.illustrativeProgress,
      delayMs: 500,
    },
    {
      id: `${s3.id}-${totalMinutes}`,
      subjectId: s3.id,
      subjectName: s3.name,
      activityType: "Revisão objetiva e fechamento",
      minutes: m3,
      priorityNote: "Consolidação do dia",
      illustrativeProgress: s3.illustrativeProgress,
      delayMs: 750,
    },
  ];
}

export function sumActivityMinutes(activities: readonly SmartFlowPlanActivity[]): number {
  return activities.reduce((acc, item) => acc + item.minutes, 0);
}

export function validatePlanDurationSum(
  activities: readonly SmartFlowPlanActivity[],
  expectedTotal: number
): { valid: boolean; actualSum: number; expectedTotal: number } {
  const actualSum = sumActivityMinutes(activities);
  return {
    valid: actualSum === expectedTotal && activities.length > 0,
    actualSum,
    expectedTotal,
  };
}

export function formatMinutesHuman(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return h === 1 ? "1 hora" : `${h} horas`;
  return `${h}h${String(m).padStart(2, "0")}`;
}

/**
 * Guard documental demonstrativo:
 * Somente libera a prévia de plano quando o estado for `confirmed_example`
 * E o conjunto documental de exemplo coerente tiver sido explicitamente conferido.
 * Selecionar um arquivo (`pending_conference`) NUNCA libera o plano automaticamente.
 */
export function canUnlockPlanInDocumentaryDemo(
  state: DocumentaryScenarioState,
  coherentExampleConfirmed: boolean
): boolean {
  return state === "confirmed_example" && coherentExampleConfirmed === true;
}

/**
 * Guard de navegação documental (NC-02):
 * Enquanto o cenário documental alternativo estiver aberto sem conferência explícita
 * do conjunto de exemplo coerente, nenhuma navegação lateral (etapas 01..06, Anterior,
 * Próxima, Continuar, Recomeçar ou autoplay) pode exibir um plano como liberado.
 */
export function isDocumentaryBlockingNavigation(
  docOpen: boolean,
  state: DocumentaryScenarioState,
  coherentExampleConfirmed: boolean
): boolean {
  return docOpen && !canUnlockPlanInDocumentaryDemo(state, coherentExampleConfirmed);
}

export const DOCUMENTARY_COMPLEMENT_TYPES = [
  "Anexos do edital",
  "Retificações oficiais",
  "Conteúdos programáticos em arquivo separado",
  "Comunicados complementares da banca",
] as const;
