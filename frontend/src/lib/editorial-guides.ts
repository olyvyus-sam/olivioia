export interface EditorialGuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface EditorialGuide {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  category: string;
  readTimeMinutes: number;
  publishedAt: string;
  updatedAt: string;
  updatedLabel: string;
  keywords: string[];
  intro: string;
  sections: EditorialGuideSection[];
  relatedLinks: Array<{ label: string; href: string }>;
}

export const EDITORIAL_GUIDES: EditorialGuide[] = [
  {
    slug: "como-analisar-edital-concurso-publico",
    title: "Como Analisar um Edital de Concurso Público Passo a Passo",
    shortTitle: "Como Analisar um Edital",
    description:
      "Método objetivo para ler o edital do seu concurso, identificar pesos das disciplinas, critérios de eliminação e montar um Edital Verticalizado sem perder tempo.",
    category: "Planejamento",
    readTimeMinutes: 7,
    publishedAt: "2026-12-06",
    updatedAt: "2026-12-06",
    updatedLabel: "06 de dezembro de 2026",
    keywords: [
      "como analisar edital de concurso",
      "edital verticalizado",
      "planejamento para concursos públicos",
    ],
    intro:
      "O edital é a lei do concurso. Antes de abrir qualquer apostila ou resolver a primeira bateria de questões, entender a arquitetura da prova evita o erro mais caro da preparação: investir dezenas de horas em assuntos de peso baixo enquanto negligencia critérios eliminatórios.",
    sections: [
      {
        heading: "1. Comece pela estrutura da prova e critérios de eliminação",
        paragraphs: [
          "Localize imediatamente quantas questões existem por disciplina, qual o peso de cada bloco (Conhecimentos Básicos vs. Específicos) e se há nota mínima por matéria ou apenas no conjunto da prova.",
          "Verifique também se há penalização por erro (como no modelo Certo/Errado do Cebraspe), etapa discursiva/redação e prova de títulos. Essa leitura inicial define a estratégia de risco e alocação de tempo.",
        ],
        bullets: [
          "Data provável da prova e prazo de inscrição",
          "Número de questões e peso por disciplina",
          "Critério de desempate e nota de corte mínima",
          "Regras de prova discursiva ou redação",
        ],
      },
      {
        heading: "2. Transforme o conteúdo programático em Edital Verticalizado",
        paragraphs: [
          "O conteúdo programático geralmente vem em blocos contínuos de texto difíceis de acompanhar. Verticalizar o edital significa quebrar cada disciplina em tópicos individuais acompanháveis, permitindo marcar teoria, revisão, Vade Mecum e desempenho em questões por item.",
          "No Olivio AI, você pode enviar o PDF oficial do edital para gerar automaticamente o Edital Verticalizado e o cronograma semanal proporcional aos pesos de cada disciplina.",
        ],
      },
      {
        heading: "3. Priorize pela matriz Peso × Incidência da Banca",
        paragraphs: [
          "Nem todos os tópicos listados no edital aparecem com a mesma frequência. Cruzar o peso oficial do edital com o histórico da banca examinadora revela onde concentrar revisões e baterias extras de questões.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Análise de Edital com IA", href: "/analise-de-edital" },
      { label: "Plano de Estudos Adaptativo", href: "/plano-de-estudos" },
      { label: "Hub de Bancas Examinadoras", href: "/bancas" },
    ],
  },
  {
    slug: "como-identificar-padroes-banca-examinadora",
    title: "Como Identificar os Padrões de uma Banca Examinadora",
    shortTitle: "Padrões de Bancas Examinadoras",
    description:
      "Entenda como diferenciar o estilo de cobrança de Cebraspe, FGV, FCC, VUNESP, Legalle, Instituto AOCP e IBFC para estudar com precisão cirúrgica.",
    category: "Estratégia de Banca",
    readTimeMinutes: 8,
    publishedAt: "2026-12-06",
    updatedAt: "2026-12-06",
    updatedLabel: "06 de dezembro de 2026",
    keywords: [
      "padrão de banca examinadora",
      "cebraspe fgv fcc vunesp",
      "como estudar para a banca do concurso",
    ],
    intro:
      "Dois candidatos com o mesmo domínio teórico podem obter notas muito diferentes na mesma prova se apenas um deles conhecer o perfil da banca examinadora. Cada organizadora possui estilo próprio de redação de enunciados, nível de literalidade e armadilhas recorrentes.",
    sections: [
      {
        heading: "1. Observe a proporção entre literalidade e interpretação aplicada",
        paragraphs: [
          "Bancas como FCC, VUNESP, Legalle, IBFC e Instituto AOCP costumam cobrar com forte atenção o texto legal atualizado e regras objetivas. Já FGV e Cebraspe elevam a carga interpretativa, usando situações hipotéticas, jurisprudência e enunciados mais densos.",
        ],
      },
      {
        heading: "2. Mapeie o formato da cobrança e a gestão de chute",
        paragraphs: [
          "Em provas de múltipla escolha (A–E ou A–D), a eliminação criteriosa das alternativas incorretas aumenta o índice de acerto. Em provas Certo/Errado com anulação de ponto, deixar em branco uma afirmação incerta é parte estratégica da nota final.",
        ],
        bullets: [
          "Analise enunciados antigos da mesma banca e área",
          "Classifique os tipos de pegadinha mais frequentes (exceções legais, prazos, inversão de conceitos)",
          "Treine sob cronômetro real para calibrar o tempo médio por questão",
        ],
      },
      {
        heading: "3. Use o Raio-X da Banca e baterias filtradas sem repetição",
        paragraphs: [
          "Resolver questões aleatórias dilui o ganho de padrão. Treinar de forma orientada ao perfil da banca e registrar cada deslize no Caderno de Erros acelera o reconhecimento imediato das armadilhas no dia da prova.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Explorar todas as Bancas", href: "/bancas" },
      { label: "Questões Comentadas com IA", href: "/questoes-de-concursos" },
      { label: "Simulados Inteligentes", href: "/simulados-inteligentes" },
    ],
  },
  {
    slug: "revisao-espacada-e-caderno-de-erros",
    title: "Revisão Espaçada e Caderno de Erros: Método Prático de Retenção",
    shortTitle: "Revisão Espaçada e Caderno de Erros",
    description:
      "Aprenda a combinar Flashcards com repetição espaçada e Caderno de Erros ativo para evitar a curva do esquecimento até o dia da prova.",
    category: "Memória e Revisão",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06",
    updatedAt: "2026-12-06",
    updatedLabel: "06 de dezembro de 2026",
    keywords: [
      "revisão espaçada concursos",
      "caderno de erros concurso",
      "flashcards para concursos",
    ],
    intro:
      "A maioria dos candidatos não reprova por falta de contato com a matéria, mas por esquecer detalhes decisivos semanas depois de estudá-los. Revisão espaçada e Caderno de Erros atacam exatamente a curva do esquecimento.",
    sections: [
      {
        heading: "1. Por que reler grifos passivamente gera falsa sensação de domínio",
        paragraphs: [
          "A releitura passiva cria familiaridade visual com o texto, mas não treina a recuperação ativa exigida na hora da prova. Quando você responde a uma pergunta ou tenta lembrar um prazo sem consultar a resposta, fortalece a trilha de memória de longo prazo.",
        ],
      },
      {
        heading: "2. Como usar o Caderno de Erros de forma objetiva",
        paragraphs: [
          "Toda questão errada (ou acertada no chute) revela uma lacuna concreta. Em vez de acumular centenas de anotações longas, registre o motivo real do erro: desconhecimento do artigo no Vade Mecum, confusão de conceitos ou leitura apressada do enunciado.",
        ],
        bullets: [
          "Revise erros em blocos curtos e frequentes",
          "Converta regras, exceções e prazos recorrentes em Flashcards enxutos",
          "Acompanhe a queda na taxa de reincidência por disciplina",
        ],
      },
    ],
    relatedLinks: [
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos" },
      { label: "Questões e Caderno de Erros", href: "/questoes-de-concursos" },
      { label: "Testar 7 dias grátis", href: "/teste-gratis" },
    ],
  },
  {
    slug: "glossario-concursos-publicos",
    title: "Glossário Essencial de Concursos Públicos",
    shortTitle: "Glossário de Concursos",
    description:
      "Definições claras e objetivas dos principais termos do universo dos concursos públicos: edital verticalizado, cadastro de reserva, nota de corte, prova discursiva e mais.",
    category: "Fundamentos",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06",
    updatedAt: "2026-12-06",
    updatedLabel: "06 de dezembro de 2026",
    keywords: [
      "glossário concursos públicos",
      "o que é edital verticalizado",
      "o que é cadastro de reserva",
    ],
    intro:
      "Quem inicia a jornada nos concursos públicos encontra rapidamente siglas e termos técnicos em editais e fóruns. Este glossário reúne as definições essenciais de forma direta e verificável.",
    sections: [
      {
        heading: "Termos de Edital e Seleção",
        paragraphs: [
          "Conhecer a terminologia oficial evita surpresas na inscrição, na convocação e no cálculo da sua classificação.",
        ],
        bullets: [
          "Edital Verticalizado: lista estruturada tópico a tópico de todo o conteúdo programático do edital para controle de avanço.",
          "Banca Examinadora: instituição contratada pelo órgão público para elaborar, aplicar e corrigir as provas (ex.: Cebraspe, FGV, FCC, VUNESP, Legalle, AOCP, IBFC).",
          "Cadastro de Reserva (CR): lista de aprovados além das vagas imediatas que podem ser nomeados durante o prazo de validade do concurso.",
          "Nota de Corte: pontuação mínima obtida pelo último candidato classificado dentro do número de vagas ou habilitado para a etapa seguinte.",
          "Cláusula de Barreira: regra do edital que limita quantos candidatos avançam para correção da discursiva ou etapas posteriores.",
        ],
      },
      {
        heading: "Termos de Estudo e Desempenho",
        paragraphs: [
          "No dia a dia da preparação, estes conceitos ajudam a medir evolução real com precisão.",
        ],
        bullets: [
          "Vade Mecum: coletânea organizada da legislação aplicável ao cargo para leitura ativa, marcação de artigos e revisão.",
          "Repetição Espaçada: técnica de revisão em intervalos crescentes calibrados conforme a facilidade ou dificuldade de lembrança.",
          "Caderno de Erros: repositório vivo das questões erradas pelo candidato para revisão dirigida até a consolidação do tema.",
          "Prova Discursiva / Redação: etapa escrita que avalia domínio técnico do tema, argumentação, coesão e norma culta.",
        ],
      },
    ],
    relatedLinks: [
      { label: "O que é o Olivio AI (Sobre)", href: "/sobre" },
      { label: "Análise de Edital com IA", href: "/analise-de-edital" },
      { label: "Planos e Preços", href: "/planos" },
    ],
  },
];

export function getEditorialGuide(slug: string): EditorialGuide | undefined {
  return EDITORIAL_GUIDES.find((g) => g.slug === slug);
}
