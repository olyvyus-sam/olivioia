/**
 * MOY Design System 1.0 — Tokens Canônicos e Catálogo Homologado (Etapa 06-C.8)
 * Paleta institucional inegociável: #082446, #EA731A, #F4F1E8, #FFFFFF
 * Nota: Azul-claro (#EDF3F9) é exceção histórica restrita à 2ª Dobra comercial.
 */

export const MOY_DS_VERSION = "1.0.0-lab";

export const MOY_COLOR_TOKENS = [
  {
    token: "--moy-navy",
    name: "Azul-Marinho Institucional",
    hex: "#082446",
    usage: "Títulos principais, superfícies de foco/contexto, botões secundários ativos e texto sobre claro.",
    contrastNote: "15,54:1 sobre #FFFFFF · 13,76:1 sobre #F4F1E8 · 5,16:1 sobre #EA731A",
  },
  {
    token: "--moy-orange",
    name: "Laranja Institucional",
    hex: "#EA731A",
    usage: "Ação principal (CTA sólido com texto #082446), indicador lateral de seleção e destaques gráficos.",
    contrastNote: "5,16:1 com texto #082446 (AA). Para texto laranja sobre branco/marfim usar #9A3F04 (>= 5,8:1).",
  },
  {
    token: "--moy-ivory",
    name: "Marfim Institucional",
    hex: "#F4F1E8",
    usage: "Cabeçalho institucional, superfícies de apoio, alertas documentais e painel secundário.",
    contrastNote: "13,76:1 com texto #082446 (AAA).",
  },
  {
    token: "--moy-white",
    name: "Branco Neutro",
    hex: "#FFFFFF",
    usage: "Fundo geral da área do assinante, folhas de leitura prolongada e superfícies internas limpas.",
    contrastNote: "15,54:1 com texto #082446 (AAA).",
  },
] as const;

export const MOY_TYPOGRAPHY_TOKENS = [
  {
    token: "--moy-font-display",
    family: "Plus Jakarta Sans",
    weights: "600, 700, 800",
    usage: "Títulos, subtítulos estruturais, rótulos de ação, badges e métricas.",
  },
  {
    token: "--moy-font-body",
    family: "Inter",
    weights: "400, 500, 600, 700",
    usage: "Texto corrido, leitura prolongada (max-width 62–66ch, line-height 1.65–1.75) e descrições.",
  },
] as const;

export const MOY_LAYOUT_TOKENS = [
  { token: "--moy-container-max", value: "1240px–1280px", rule: "Largura útil padrão da área do assinante com padding fluido clamp(16px, 3.2vw, 48px)." },
  { token: "--moy-reading-measure", value: "62ch–66ch", rule: "Coluna de leitura confortável na 06-C.5 e no visualizador de fonte da 06-C.6." },
  { token: "--moy-touch-target", value: "min 44px × 44px", rule: "Alvo mínimo de toque em todos os controles interativos (WCAG 2.2 AA)." },
  { token: "--moy-focus-ring", value: "3px solid, offset 2px", rule: "Anel de foco visível obrigatório com contraste >= 3:1 sobre o fundo adjacente." },
  { token: "--moy-reflow-200", value: "overflow-x: clip + 1 coluna em zoom >= 150%", rule: "Reflow natural sem rolagem horizontal em 320px a 200%." },
] as const;

export interface HomologatedModule {
  id: string;
  stage: string;
  title: string;
  category: "comercial" | "assinante" | "catalogo";
  route: string;
  commitApp: string;
  frozenRefs: string;
  summary: string;
}

export const MOY_HOMOLOGATED_MODULES: HomologatedModule[] = [
  {
    id: "dobra-1",
    stage: "06-C.3.4.2-R1.1",
    title: "Primeira Dobra — Apresentação MOY (v3)",
    category: "comercial",
    route: "/design-system/laboratorio/human-editorial/dobra-1-v3",
    commitApp: "e31b8a9d",
    frozenRefs: "6 referências imutáveis (desktop/mobile)",
    summary: "Abertura institucional em Marfim #F4F1E8 com fotografia oficial, curva orgânica e sem cartão flutuante.",
  },
  {
    id: "dobra-2",
    stage: "06-C.3.4.2-R2.5.2",
    title: "Segunda Dobra — Guided Experience v2.3",
    category: "comercial",
    route: "/design-system/laboratorio/human-editorial/guided-experience-v23",
    commitApp: "e31b8a9d",
    frozenRefs: "105 cenários + 6 referências congeladas",
    summary: "Percurso interativo de 5 etapas (exceção histórica: fundo #EDF3F9 restrito exclusivamente a esta dobra).",
  },
  {
    id: "dobra-3",
    stage: "06-C.3.4.3.1",
    title: "Terceira Dobra — Plano Diário MOY v2",
    category: "comercial",
    route: "/design-system/laboratorio/human-editorial/plano-diario-refinado",
    commitApp: "8f2e45c1",
    frozenRefs: "105 cenários + anéis responsivos 200%",
    summary: "Demonstração em Azul-Marinho #082446 com seletor de disponibilidade (30 min a 3h) e indicadores circulares.",
  },
  {
    id: "dobra-4",
    stage: "06-C.3.5.2",
    title: "Quarta Dobra — Personalização Inteligente",
    category: "comercial",
    route: "/design-system/laboratorio/human-editorial/personalizacao-inteligente",
    commitApp: "e1d227d5",
    frozenRefs: "40 referências imutáveis (10 resoluções × 4 experiências)",
    summary: "Fundo branco + painel marfim com 4 experiências interativas e cronômetro real de concentração.",
  },
  {
    id: "central-b",
    stage: "06-C.4",
    title: "Central de Estudos — Proposta B",
    category: "assinante",
    route: "/design-system/laboratorio/assinante/central-de-estudos-clean-slate-b",
    commitApp: "f22dd972 / d56f92d4",
    frozenRefs: "Estética f22dd972 + foco d56f92d4",
    summary: "Área diária do assinante em dois atos: atividade atual em azul-marinho e sequência seguinte em marfim.",
  },
  {
    id: "biblioteca",
    stage: "06-C.4",
    title: "Biblioteca Visual Navegável MOY",
    category: "catalogo",
    route: "/design-system/laboratorio/biblioteca",
    commitApp: "d8ac1bdd",
    frozenRefs: "Homologada em DEC-06C4-03",
    summary: "Catálogo interativo de marca, controles e glossário de instruções de design.",
  },
  {
    id: "leitura-06c5",
    stage: "06-C.5",
    title: "Leitura e Concentração",
    category: "assinante",
    route: "/design-system/laboratorio/leitura/concentracao",
    commitApp: "4fd102a8",
    frozenRefs: "4 referências oficiais (1366×768 e 390×844, normal e concentração)",
    summary: "Folha de leitura 66ch, Modo concentração preservando âncora do parágrafo visível e marcador manual de retomada.",
  },
  {
    id: "documental-06c6",
    stage: "06-C.6",
    title: "Experiência Documental Inteligente",
    category: "assinante",
    route: "/design-system/laboratorio/documental/experiencia-documental",
    commitApp: "a4ab6207",
    frozenRefs: "8 referências oficiais (3 cenários em desktop e mobile)",
    summary: "Rastreabilidade de edital/anexo, bloqueio explícito por anexo ausente e comparação vigente × superada.",
  },
  {
    id: "diferenciais-06c7",
    stage: "06-C.7",
    title: "Diferenciais Proprietários na Área do Assinante",
    category: "assinante",
    route: "/design-system/laboratorio/assinante/diferenciais-proprietarios",
    commitApp: "a574cacb",
    frozenRefs: "10 referências oficiais (5 estados em desktop e mobile)",
    summary: "Jornada unificada sob um único concurso/cargo conectando MOY-DIF-02, 03, 04, 06, 07 e 08.",
  },
];

export const MOY_QUARANTINE_ROUTES = [
  "central-de-estudos (v1) até central-de-estudos-v6 — quarentena Clean Slate (preservadas apenas para histórico/rollback).",
  "central-de-estudos-clean-slate-a e central-de-estudos-clean-slate-c — alternativas conceituais não selecionadas.",
  "guided-experience (v1) e guided-experience-v2 / v21 / v22 — versões intermediárias superadas pela v2.3.",
] as const;
