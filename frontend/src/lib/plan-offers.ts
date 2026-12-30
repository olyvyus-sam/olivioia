export interface PublicPlan {
  id?: string;
  code: string;
  name: string;
  duration_months: number;
  price_cents: number;
  price_formatted: string;
  monthly_equivalent_formatted: string;
  currency: string;
  is_active: boolean;
  checkout_enabled: boolean;
  status_label: string;
  badge_text?: string | null;
  pix_discount_percentage?: number;
  pix_price_cents?: number;
  pix_price_formatted?: string;
  pix_label?: string;
  payment_provider?: string;
  benefits?: string[];
}

export interface PlanBenefitItem {
  text: string;
  highlight?: boolean;
}

export interface PlanOfferMeta {
  code: string;
  badge: string;
  subtitle: string;
  inheritsLabel?: string;
  savingsNote?: string;
  anchorCallout?: string;
  included: PlanBenefitItem[];
  excluded?: string[];
}

export const PLAN_OFFERS: Record<string, PlanOfferMeta> = {
  TRIMESTRAL: {
    code: "TRIMESTRAL",
    badge: "RETA FINAL",
    subtitle: "Ideal para focar em 1 prova marcada nos próximos 90 dias.",
    included: [
      { text: "1 edital ativo com cronograma e Edital Verticalizado" },
      { text: "Banco de questões comentadas + Caderno de Erros e Flashcards" },
      { text: "Vade Mecum Interativo (leitura e marcação de artigos)" },
      { text: "Simulados cronometrados padrão + resumos em texto e PDF" },
      { text: "Tutor Virtual por texto e acesso ao acervo de questões por banca" },
      { text: "2 correções de Redação e Discursivas por mês" },
    ],
    excluded: [
      "Simulados Inteligentes, Raio-X completo da Banca e questões inéditas BancaDNA",
      "Resumos em Áudio, Mapas Mentais e Voz no Tutor Virtual",
      "Editais simultâneos ilimitados, Previsão de Desempenho e Relatório em PDF",
    ],
  },
  SEMESTRAL: {
    code: "SEMESTRAL",
    badge: "MAIS ESCOLHIDO",
    subtitle: "Para virar a chave, dominar a banca e multiplicar seus acertos.",
    inheritsLabel: "Tudo do plano trimestral +",
    savingsNote: "Economize R$ 26 no semestre vs. Trimestral",
    anchorCallout: "Desbloqueia Raio-X da Banca, Simulados Inteligentes e 8 correções de redação/mês.",
    included: [
      { text: "Tudo do plano trimestral +", highlight: true },
      { text: "Até 3 editais simultâneos com troca rápida de cargo", highlight: true },
      { text: "Simulados Inteligentes focados nos seus pontos fracos", highlight: true },
      { text: "Raio-X completo da Banca e até 30 questões inéditas BancaDNA/mês", highlight: true },
      { text: "8 correções de Redação e Discursivas/mês (nota e sugestões de melhoria)", highlight: true },
      { text: "Mapas Mentais Interativos + Vade Mecum com Flashcards 1-clique" },
      { text: "Tutor Virtual com entrada e leitura por voz" },
    ],
    excluded: [
      "Editais simultâneos ilimitados e Resumos em Áudio",
      "Previsão de Desempenho e Relatório de Evolução em PDF",
      "Correções acima de 8/mês e Pausa na Assinatura por até 30 Dias",
    ],
  },
  ANUAL: {
    code: "ANUAL",
    badge: "APROVAÇÃO TOTAL",
    subtitle: "Menos de R$ 1,00/dia no PIX: todas as armas da plataforma até a posse.",
    inheritsLabel: "Tudo do plano semestral +",
    savingsNote: "Economize R$ 133,69/ano • Apenas R$ 0,99 por dia no PIX",
    anchorCallout: "Só 10 correções de redação avulsas fora daqui já custam mais que o ano inteiro.",
    included: [
      { text: "Tudo do plano semestral +", highlight: true },
      { text: "Editais simultâneos ilimitados durante o período contratado", highlight: true },
      { text: "Até 60 correções de Redação e Discursivas/mês no estilo da banca (uso justo)", highlight: true },
      { text: "Estúdio Completo: Resumos em Áudio, Mapas Mentais e PDF", highlight: true },
      { text: "Raio-X completo da Banca, Simulados Inteligentes e até 150 questões inéditas BancaDNA/mês (uso justo)", highlight: true },
      { text: "Previsão de Desempenho e Relatório de Evolução em PDF", highlight: true },
      { text: "Tutor Virtual com voz e prioridade máxima de resposta" },
      { text: "Vade Mecum completo e Pausa na Assinatura por até 30 Dias" },
    ],
  },
};

export const PLAN_COMPARISON_ROWS: Array<{
  feature: string;
  trimestral: string;
  semestral: string;
  anual: string;
}> = [
  { feature: "Editais simultâneos", trimestral: "1 edital", semestral: "Até 3 editais", anual: "Ilimitados (uso justo)" },
  { feature: "Correção de Redação e Discursivas", trimestral: "2 / mês", semestral: "8 / mês", anual: "Até 60 / mês (uso justo)" },
  { feature: "Simulados Inteligentes", trimestral: "Não incluído", semestral: "Incluído", anual: "Incluído" },
  { feature: "Raio-X completo da Banca e questões inéditas BancaDNA", trimestral: "Não incluído", semestral: "Raio-X completo + 30/mês", anual: "Raio-X completo + 150/mês (uso justo)" },
  { feature: "Resumos em Áudio e Mapas Mentais", trimestral: "Apenas texto/PDF", semestral: "Mapas Mentais", anual: "Áudio + Mapas + PDF" },
  { feature: "Tutor Virtual", trimestral: "Texto", semestral: "Texto + Voz", anual: "Voz + Prioridade" },
  { feature: "Previsão de Desempenho", trimestral: "Não incluído", semestral: "Não incluído", anual: "Completo + PDF" },
  { feature: "Pausa na Assinatura por até 30 Dias", trimestral: "—", semestral: "—", anual: "Incluída" },
];
