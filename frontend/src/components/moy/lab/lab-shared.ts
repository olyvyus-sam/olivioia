/**
 * Contratos compartilhados do Laboratório de Inovação Visual MOY (Etapa 06-C.3.1)
 *
 * Conteúdo comercial comum às propostas D, E e F (Seção 10).
 * Linguagem 100% humana (Seção 19).
 * Nenhuma promessa comercial inventada; teste gratuito de 7 dias verificado em landing-boards.ts.
 */

export type LabProposalId = "c" | "d" | "e" | "f";

export const MOY_LAB_COPY = {
  signature: "Supere o ontem. Conquiste o amanhã.",
  headline: "Saiba exatamente o que estudar para o seu concurso.",
  description:
    "Transforme seu edital em um plano de estudos personalizado. Organize sua rotina, pratique com inteligência e acompanhe sua evolução.",
  primaryCta: "Começar meus estudos",
  secondaryCta: "Conhecer a plataforma",
  verifiedTrialNote: "Teste gratuito de 7 dias",
} as const;

export const MOY_LAB_NAV_ITEMS = [
  { id: "como-funciona", label: "Como funciona" },
  { id: "recursos", label: "Recursos" },
  { id: "planos", label: "Planos" },
  { id: "faq", label: "Perguntas frequentes" },
] as const;

export const MOY_LAB_PROPOSALS: Record<
  LabProposalId,
  {
    id: LabProposalId;
    code: string;
    name: string;
    shortName: string;
    subtitle: string;
    route: string;
    inspiration: string;
  }
> = {
  c: {
    id: "c",
    code: "Proposta C",
    name: "MOY Signature (Controle 06-C.3)",
    shortName: "C · Controle",
    subtitle: "Versão consolidada na Etapa 06-C.3 preservada integralmente como controle.",
    route: "/design-system/direcoes/signature",
    inspiration: "Referência consolidada 06-C.3",
  },
  d: {
    id: "d",
    code: "Proposta D",
    name: "MOY Signature Editorial",
    shortName: "D · Editorial",
    subtitle: "Minimalismo editorial atemporal em Marfim MOY, tipografia monumental e Trajetória MOY arquitetônica.",
    route: "/design-system/laboratorio/editorial",
    inspiration: "Apple · Pentagram · Editorial Suíço",
  },
  e: {
    id: "e",
    code: "Proposta E",
    name: "MOY Signature Motion",
    shortName: "E · Motion",
    subtitle: "Demonstração visual interativa em 5 momentos com camadas de profundidade e movimento orientado ao produto.",
    route: "/design-system/laboratorio/motion",
    inspiration: "Linear · Framer · Vercel",
  },
  f: {
    id: "f",
    code: "Proposta F",
    name: "MOY Signature Immersive",
    shortName: "F · Immersive",
    subtitle: "Atmosfera imersiva em Azul-marinho MOY com iluminação controlada e Trajetória MOY panorâmica.",
    route: "/design-system/laboratorio/immersive",
    inspiration: "Stripe · Direção de Arte Digital",
  },
};

export function getLabNavFeedback(itemId: string, label: string): string {
  if (itemId === "planos") {
    return "A seção de Planos será apresentada na versão completa da página inicial da MOY.";
  }
  if (itemId === "faq") {
    return "As Perguntas frequentes estarão disponíveis na versão completa da página inicial.";
  }
  if (itemId === "como-funciona") {
    return "Veja como a MOY organiza seus estudos do edital até a sua rotina diária.";
  }
  if (itemId === "recursos") {
    return "Conheça os recursos da MOY pensados para facilitar a sua rotina de preparação.";
  }
  return `A seção "${label}" estará disponível na versão completa da plataforma.`;
}
