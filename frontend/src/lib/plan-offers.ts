export interface PlanBenefitItem {
  text: string;
  highlight?: boolean;
}

export interface PlanOfferMeta {
  code: string;
  badge: string;
  subtitle: string;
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
      { text: "Banco de questões comentadas + Caderno de Erros FSRS" },
      { text: "Vade Mecum Interativo (leitura e marcação de artigos)" },
      { text: "Simulados cronometrados padrão + resumos em texto e PDF" },
      { text: "Tutor Particular IA por texto + Raio-X básico da banca" },
      { text: "2 correções de Redação & Discursivas IA por mês" },
    ],
    excluded: [
      "Simulados Adaptativos IA & Gerador BancaDNA completo",
      "Áudio-Resumos PT-BR, Mapas Mentais e Voz no Tutor",
      "Editais simultâneos ilimitados & Previsão Estatística de Nota",
    ],
  },
  SEMESTRAL: {
    code: "SEMESTRAL",
    badge: "MAIS ESCOLHIDO",
    subtitle: "Para virar a chave, dominar a banca e multiplicar seus acertos.",
    savingsNote: "Economize R$ 26 no semestre vs. Trimestral",
    anchorCallout: "Desbloqueia BancaDNA, Simulados Adaptativos e 8 Redações IA/mês.",
    included: [
      { text: "Até 3 editais simultâneos com troca rápida de cargo", highlight: true },
      { text: "Simulados Adaptativos IA focados nas suas lacunas", highlight: true },
      { text: "Inteligência da Banca + Gerador de Inéditas no BancaDNA", highlight: true },
      { text: "8 correções de Redação IA/mês (nota 0–100 + reescrita)", highlight: true },
      { text: "Mapas Mentais Interativos + Vade Mecum com Flashcards 1-clique" },
      { text: "Tutor Particular IA com entrada e leitura por Voz" },
    ],
    excluded: [
      "Editais ilimitados + Áudio-Resumos em PT-BR",
      "Correções de Redação IA ilimitadas + Pausa de 30 dias",
    ],
  },
  ANUAL: {
    code: "ANUAL",
    badge: "APROVAÇÃO TOTAL",
    subtitle: "Menos de R$ 1,00/dia no PIX: todas as armas da plataforma até a posse.",
    savingsNote: "Economize R$ 133,69/ano • Apenas R$ 0,99 por dia no PIX",
    anchorCallout: "Só 10 correções de redação avulsas fora daqui já custam mais que o ano inteiro.",
    included: [
      { text: "Editais e concursos ILIMITADOS o ano inteiro", highlight: true },
      { text: "Redação & Provas Discursivas IA com correção ilimitada por banca", highlight: true },
      { text: "Estúdio Completo: Áudio-Resumos PT-BR + Mapas Mentais + PDF", highlight: true },
      { text: "BancaDNA Completo + Simulados Adaptativos ilimitados", highlight: true },
      { text: "Previsão Estatística de Nota (IC 95%) + Relatório de Evolução PDF", highlight: true },
      { text: "Tutor Particular IA com Voz e prioridade máxima de resposta" },
      { text: "Vade Mecum completo + Direito a 1 pausa de 30 dias pós-prova" },
    ],
  },
};

export const PLAN_COMPARISON_ROWS: Array<{
  feature: string;
  trimestral: string;
  semestral: string;
  anual: string;
}> = [
  { feature: "Editais simultâneos", trimestral: "1 edital", semestral: "Até 3 editais", anual: "Ilimitados" },
  { feature: "Redação & Discursivas IA (0–100)", trimestral: "2 / mês", semestral: "8 / mês", anual: "Ilimitadas" },
  { feature: "Simulados Adaptativos IA", trimestral: "Padrão", semestral: "Incluído", anual: "Ilimitados" },
  { feature: "BancaDNA & Questões Inéditas", trimestral: "Raio-X básico", semestral: "Cota ampliada", anual: "Completo + Prioridade" },
  { feature: "Áudio-Resumos PT-BR & Mapas Mentais", trimestral: "Apenas texto/PDF", semestral: "Mapas Mentais", anual: "Áudio + Mapas + PDF" },
  { feature: "Tutor Particular IA com Voz", trimestral: "Texto", semestral: "Texto + Voz", anual: "Voz + Prioridade" },
  { feature: "Previsão de Nota (IC 95%) & Relatório PDF", trimestral: "Básico", semestral: "Diagnóstico", anual: "Completo + PDF" },
  { feature: "Pausa de 30 dias pós-prova", trimestral: "—", semestral: "—", anual: "Incluída" },
];
