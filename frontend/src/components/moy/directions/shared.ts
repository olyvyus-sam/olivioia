/**
 * MOY — Etapa 06-C.2: Conteúdo Comum e Contratos das Três Direções Visuais
 * As três propostas (A, B e C) utilizam exatamente o mesmo conteúdo principal
 * para garantir comparação visual justa (Seção 08).
 */

export type DirectionId = "a" | "b" | "c";

export const MOY_DIRECTION_COPY = {
  brand: "MOY",
  headline: "Saiba exatamente o que estudar para o seu concurso.",
  subheadline:
    "Transforme seu edital em um plano de estudos personalizado. Organize sua rotina, pratique com inteligência e acompanhe sua evolução.",
  primaryCta: "Começar meus estudos",
  secondaryCta: "Conhecer a plataforma",
  institutionalSignature: "Supere o ontem. Conquiste o amanhã.",
  commercialPositioning: "A inteligência da sua aprovação.",
  emotionalSignature: "Seu sonho merece um futuro.",
} as const;

export const MOY_EXPERIMENTAL_NAV_ITEMS = [
  { id: "como-funciona", label: "Como funciona" },
  { id: "recursos", label: "Recursos" },
  { id: "planos", label: "Planos" },
] as const;

export const MOY_DIRECTION_META: Record<
  DirectionId,
  {
    id: DirectionId;
    code: string;
    name: string;
    concept: string;
    summary: string;
    route: string;
  }
> = {
  a: {
    id: "a",
    code: "Proposta A",
    name: "MOY Editorial",
    concept: "Sofisticação, autoridade e clareza",
    summary:
      "Predominância de Marfim #F4F1E8, composição editorial assimétrica, ritmo tipográfico e transição orgânica de edital bruto para plano estruturado.",
    route: "/design-system/direcoes/a",
  },
  b: {
    id: "b",
    code: "Proposta B",
    name: "MOY Intelligence",
    concept: "Tecnologia inteligente e transformação",
    summary:
      "Predominância de Azul-marinho #082446, contraste AAA em Marfim, pulso energético em Laranja #EA731A e demonstração interativa em 6 etapas do funcionamento real.",
    route: "/design-system/direcoes/b",
  },
  c: {
    id: "c",
    code: "Proposta C",
    name: "MOY Signature",
    concept: "Uma mente que supera o ontem",
    summary:
      "Integração autoral de Marfim e Azul-marinho com grafismo vetorial proprietário de trajetórias progressivas (Ontem → Hoje → Amanhã).",
    route: "/design-system/direcoes/c",
  },
};
