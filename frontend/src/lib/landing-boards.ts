import type { LandingPageConfig } from "./landing-types";

/**
 * Somente bancas efetivamente cadastradas e estruturadas na base real do Olivio AI
 * (`exam_boards` / `board_intelligence_profiles`).
 * IDECAN, Consulplan e Quadrix NÃO são publicadas aqui até possuírem base validada.
 */
export const BOARD_LANDING_PAGES: Record<string, LandingPageConfig> = {
  legalle: {
    slug: "legalle",
    canonicalPath: "/bancas/legalle",
    category: "banca",
    breadcrumbParent: { label: "Bancas Examinadoras", href: "/bancas" },
    seo: {
      title: "Banca Legalle Concursos — Padrão de Provas e Preparação com IA",
      description:
        "Prepare-se para provas da banca Legalle Concursos com o BancaDNA do Olivio AI: foco em literalidade, múltipla escolha (5 alternativas), questões comentadas e flashcards.",
      keywords: [
        "banca legalle concursos",
        "como estudar para banca legalle",
        "questoes estilo legalle",
        "edital legalle concursos",
      ],
    },
    kicker: "Inteligência de Banca • Perfil validado no BancaDNA",
    h1: "Como se preparar para a",
    h1Accent: "banca Legalle Concursos.",
    subtitle:
      "Banca com forte atuação no Sul do Brasil (RS, SC, PR), fundações estaduais, municípios e magistério. Treine com base no perfil calibrado da Legalle dentro do Olivio AI.",
    primaryCtaLabel: "Estudar no padrão Legalle",
    primaryCtaHref: "/register?banca=legalle",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Perfil de alta robustez no BancaDNA",
      "Múltipla escolha (5 alternativas)",
      "Forte foco em literalidade e legislação",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Evidências do perfil Legalle no Olivio AI",
      title: "Características identificadas na base calibrada da banca",
      subtitle: "Dados verificáveis registrados no módulo de Inteligência de Banca da plataforma.",
      items: [
        {
          title: "Formato predominante: múltipla escolha (5 alternativas)",
          detail: "Enunciados diretos que testam leitura atenta de palavras-chave, exceções e afirmações (I, II, III).",
          tag: "Formato",
        },
        {
          title: "Forte cobrança de literalidade e legislação",
          detail: "Na base calibrada do Olivio AI, a banca demonstra predominância de cobrança literal de normas e conceitos.",
          tag: "Padrão observado",
        },
        {
          title: "Dificuldade média equilibrada (nível intermediário)",
          detail: "Exige consistência alta em Português, Legislação Municipal/Estadual e Conhecimentos Específicos.",
          tag: "Estratégia",
        },
      ],
      metrics: [
        { label: "Robustez no BancaDNA", value: "Alta", highlight: true },
        { label: "Formato", value: "5 alternativas" },
        { label: "Ênfase", value: "Literalidade / Lei" },
      ],
    },
    problemsTitle: "Onde candidatos perdem pontos em provas da Legalle",
    problemsSubtitle: "Provas literais derrubam quem estuda só por resumos vagos sem ler a letra da lei.",
    problemsSolutions: [
      {
        problema: "Troca sutil de uma palavra na letra da lei ('sempre' por 'em regra', 'vedado' por 'permitido').",
        solucao: "Combine Vade Mecum interativo com Flashcards para fixar a redação exata dos dispositivos.",
      },
      {
        problema: "Falta de material organizado para legislações locais e regimentos de fundações e municípios.",
        solucao: "Importe os PDFs das leis locais para o Olivio AI e estude com o Professor Particular IA.",
      },
      {
        problema: "Questões de análise de assertivas (I, II e III) que exigem certeza em cada item.",
        solucao: "Treine no Caderno de Erros revisando exatamente as exceções que geram dúvida.",
      },
    ],
    benefitsTitle: "Como o Olivio AI prepara você para a Legalle",
    benefits: [
      {
        titulo: "Perfil calibrado no BancaDNA",
        descricao: "Consulte o estilo da banca e gere treinos alinhados ao seu edital dentro da plataforma.",
      },
      {
        titulo: "Edital Verticalizado automático",
        descricao: "Suba o PDF do seu edital da Legalle e receba todas as disciplinas organizadas.",
      },
      {
        titulo: "Vade Mecum + Flashcards de Legislação",
        descricao: "Estratégia ideal para o perfil fortemente literal observado nas provas da banca.",
      },
      {
        titulo: "Questões comentadas e inéditas",
        descricao: "Pratique com explicações objetivas e identifique pegadinhas recorrentes.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Avalie sua consistência em Português, Legislação e Específicas antes da prova.",
      },
      {
        titulo: "Caderno de Erros automático",
        descricao: "Elimine falhas repetidas em questões de assertivas e literalidade.",
      },
    ],
    stepsTitle: "Treine para a Legalle em 3 passos",
    steps: [
      {
        numero: "01",
        titulo: "Crie sua conta gratuita de 7 dias",
        descricao: "Sem cartão de crédito e acesso imediato ao painel de estudos.",
      },
      {
        numero: "02",
        titulo: "Envie o PDF do seu edital Legalle",
        descricao: "Estruture automaticamente disciplinas, legislação local e cronograma.",
      },
      {
        numero: "03",
        titulo: "Combine BancaDNA, Vade Mecum e Flashcards",
        descricao: "Mantenha alta precisão nos detalhes literais até o dia da prova.",
      },
    ],
    evidenceNote: {
      title: "Compromisso com transparência e evidências reais",
      body: "As características apresentadas refletem o perfil de alta robustez registrado no módulo Inteligência de Banca do Olivio AI. Ao subir seu edital e provas anteriores, a plataforma aprofunda o direcionamento para o seu cargo específico.",
    },
    faqs: [
      {
        pergunta: "O Olivio AI funciona para concursos municipais e de fundações organizados pela Legalle?",
        resposta: "Sim. Você pode enviar o PDF de qualquer edital da Legalle (municípios, fundações estaduais e magistério) e montar todo o plano de estudos na plataforma.",
      },
      {
        pergunta: "Qual a melhor estratégia para a banca Legalle?",
        resposta: "Pelo forte foco em literalidade e legislação, combinar leitura ativa da legislação no Vade Mecum, Flashcards de repetição espaçada e baterias de questões comentadas gera excelente retenção.",
      },
    ],
    finalCta: {
      kicker: "Estude no estilo da sua banca",
      title: "Prepare-se para a Legalle com foco em literalidade e revisão ativa.",
      subtitle: "Comece seus 7 dias gratuitos sem cartão de crédito agora mesmo.",
      buttonLabel: "Estudar no padrão Legalle",
      buttonHref: "/register?banca=legalle-final",
    },
    relatedLinks: [
      { label: "Concursos de Educação", href: "/concursos/educacao", description: "Forte atuação da Legalle em magistério e fundações." },
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Fixe a literalidade da legislação sem esquecer." },
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Verticalize seu edital da Legalle automaticamente." },
    ],
  },

  cebraspe: {
    slug: "cebraspe",
    canonicalPath: "/bancas/cebraspe",
    category: "banca",
    breadcrumbParent: { label: "Bancas Examinadoras", href: "/bancas" },
    seo: {
      title: "Banca Cebraspe (CESPE) — Estratégia e Preparação com IA",
      description:
        "Prepare-se para provas do Cebraspe com controle de erros, simulados cronometrados, questões comentadas, flashcards e correção de redação discursiva.",
      keywords: [
        "banca cebraspe",
        "como estudar para cebraspe",
        "estrategia certo e errado cebraspe",
        "plano de estudos cebraspe",
      ],
    },
    kicker: "Inteligência de Banca • Cebraspe (antigo CESPE/UnB)",
    h1: "Estude com precisão para a",
    h1Accent: "banca Cebraspe.",
    subtitle:
      "Referência em certames federais, policiais, tribunais e controle. Em provas do Cebraspe, compreender o enunciado, controlar a taxa de erro e dominar a interpretação faz toda a diferença.",
    primaryCtaLabel: "Estudar para o Cebraspe",
    primaryCtaHref: "/register?banca=cebraspe",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Foco em controle de erros",
      "Simulados cronometrados",
      "Correção de Discursiva IA",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Preparação orientada ao perfil Cebraspe",
      title: "Segurança conceitual para não cair em extrapolações",
      subtitle: "Banca cadastrada na plataforma com suporte completo para upload de editais e provas anteriores.",
      items: [
        {
          title: "Leitura rigorosa de afirmações",
          detail: "Provas do Cebraspe exigem distinguir com clareza o que é regra, exceção e jurisprudência.",
          tag: "Precisão",
        },
        {
          title: "Gestão estratégica do Caderno de Erros",
          detail: "No modelo em que um erro pode anular um acerto, mapear temas de insegurança é vital.",
          tag: "Controle de risco",
        },
        {
          title: "Discursiva estruturada por aspectos",
          detail: "Treine redações atendendo ponto a ponto ao comando do tema com avaliação de 0 a 100.",
          tag: "Redação IA",
        },
      ],
      metrics: [
        { label: "Presença", value: "PF • PRF • Tribunais", highlight: true },
        { label: "Foco crítico", value: "Reduzir erros" },
        { label: "Discursiva", value: "Treino por critério" },
      ],
    },
    problemsTitle: "O que mais derruba candidatos em provas do Cebraspe",
    problemsSubtitle: "Chutar sem critério e estudar superficialmente custa pontos líquidos preciosos.",
    problemsSolutions: [
      {
        problema: "Perder pontos líquidos por errar questões em que confundiu uma exceção conceitual.",
        solucao: "O Caderno de Erros e os Flashcards consolidam as exceções que mais geram dúvida.",
      },
      {
        problema: "Dificuldade em interpretar enunciados que misturam teoria, Vade Mecum e casos práticos.",
        solucao: "Questões comentadas e Professor Particular IA ajudam a destrinchar o raciocínio da cobrança.",
      },
      {
        problema: "Deixar aspectos obrigatórios sem resposta na prova discursiva do Cebraspe.",
        solucao: "O Laboratório de Redação IA avalia domínio do tema, estrutura, coesão e norma culta.",
      },
    ],
    benefitsTitle: "Como o Olivio AI ajuda na sua preparação para o Cebraspe",
    benefits: [
      {
        titulo: "Edital Verticalizado completo",
        descricao: "Organize editais extensos de PF, PRF, tribunais federais, agências e órgãos de controle.",
      },
      {
        titulo: "Caderno de Erros com revisão ativa",
        descricao: "Identifique exatamente os assuntos onde você erra e transforme em domínio seguro.",
      },
      {
        titulo: "Flashcards de exceções e jurisprudência",
        descricao: "Fixe detalhes conceituais com repetição espaçada até o dia da prova.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Treine tomada de decisão sob pressão e gestão de tempo em provas longas.",
      },
      {
        titulo: "Correção de Redação no perfil Cebraspe",
        descricao: "Selecione Cebraspe no Laboratório de Redação para gerar temas e receber nota 0–100.",
      },
      {
        titulo: "Perfil da banca enriquecível",
        descricao: "A banca já está cadastrada no Olivio AI e se adapta ao edital e provas que você enviar.",
      },
    ],
    stepsTitle: "Comece sua preparação para o Cebraspe",
    steps: [
      {
        numero: "01",
        titulo: "Suba o PDF do seu edital Cebraspe",
        descricao: "Gere o Edital Verticalizado e o cronograma ajustado ao seu prazo.",
      },
      {
        numero: "02",
        titulo: "Treine questões e blinde seu Caderno de Erros",
        descricao: "Elimine pontos de insegurança antes de encarar a prova oficial.",
      },
      {
        numero: "03",
        titulo: "Valide em simulados e discursivas",
        descricao: "Acompanhe sua evolução real por disciplina semana após semana.",
      },
    ],
    evidenceNote: {
      title: "Transparência sobre dados do BancaDNA",
      body: "A banca Cebraspe está cadastrada no Olivio AI com perfil inicial em expansão contínua. Não exibimos percentuais estatísticos artificiais: sua estratégia é construída com base no seu edital real, no seu desempenho em questões e nas provas adicionadas à plataforma.",
    },
    faqs: [
      {
        pergunta: "O Laboratório de Redação tem opção específica para Cebraspe?",
        resposta: "Sim. Você pode selecionar Cebraspe diretamente para gerar sugestões de temas e receber correção critério a critério.",
      },
      {
        pergunta: "Posso usar para PF, PRF, Tribunais e órgãos federais do Cebraspe?",
        resposta: "Sim. Basta importar o PDF do edital do seu concurso para estruturar todo o cronograma e acompanhamento.",
      },
    ],
    finalCta: {
      kicker: "Segurança conceitual no Cebraspe",
      title: "Reduza seus erros e eleve sua nota líquida com método.",
      subtitle: "Comece seu teste gratuito de 7 dias sem cartão de crédito agora mesmo.",
      buttonLabel: "Estudar para o Cebraspe",
      buttonHref: "/register?banca=cebraspe-final",
    },
    relatedLinks: [
      { label: "Carreiras Policiais", href: "/concursos/policiais", description: "PF, PRF e Polícias Civis frequentemente organizadas pelo Cebraspe." },
      { label: "Redação para Concursos", href: "/redacao-para-concursos", description: "Treine discursivas com correção IA." },
      { label: "Simulados Inteligentes", href: "/simulados-inteligentes", description: "Treine tomada de decisão sob cronômetro." },
    ],
  },

  fgv: {
    slug: "fgv",
    canonicalPath: "/bancas/fgv",
    category: "banca",
    breadcrumbParent: { label: "Bancas Examinadoras", href: "/bancas" },
    seo: {
      title: "Banca FGV — Estratégia de Estudo e Preparação com IA",
      description:
        "Prepare-se para provas da FGV (Fundação Getulio Vargas) com foco em interpretação, estudos de caso, questões comentadas, simulados e redação IA.",
      keywords: [
        "banca fgv concursos",
        "como estudar para fgv",
        "portugues fgv concurso",
        "plano de estudos fgv",
      ],
    },
    kicker: "Inteligência de Banca • Fundação Getulio Vargas",
    h1: "Domine a exigência interpretativa da",
    h1Accent: "banca FGV.",
    subtitle:
      "Conhecida pela complexidade de Língua Portuguesa, estudos de caso em Direito e questões contextualizadas em Tribunais, Fiscos e Órgãos Federais. Estude com foco em compreensão real.",
    primaryCtaLabel: "Estudar para a FGV",
    primaryCtaHref: "/register?banca=fgv",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Foco em interpretação e casos práticos",
      "Caderno de Erros para pegadinhas",
      "Correção de Redação FGV",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Preparação orientada ao perfil FGV",
      title: "Vá além da decoreba: entenda a aplicação prática do conteúdo",
      subtitle: "Banca cadastrada na plataforma para Tribunais, Área Fiscal, Polícias e Ministérios Públicos.",
      items: [
        {
          title: "Estudos de caso e situações-problema",
          detail: "Treine identificar qual regra jurídica ou administrativa se aplica ao cenário narrado.",
          tag: "Aplicação prática",
        },
        {
          title: "Português com forte carga semântica",
          detail: "Use questões comentadas e Caderno de Erros para reconhecer o padrão de interpretação da FGV.",
          tag: "Diferencial",
        },
        {
          title: "Gestão de tempo em enunciados longos",
          detail: "Simulados cronometrados treinam leitura rápida sem perder detalhes decisivos.",
          tag: "Ritmo de prova",
        },
      ],
      metrics: [
        { label: "Áreas fortes", value: "Tribunais • Fiscal", highlight: true },
        { label: "Exigência", value: "Casos & Interpretação" },
        { label: "Discursiva", value: "Correção IA 0–100" },
      ],
    },
    problemsTitle: "Por que a FGV surpreende quem estuda só por decoreba",
    problemsSubtitle: "Enunciados longos e alternativas muito parecidas exigem treino constante de interpretação.",
    problemsSolutions: [
      {
        problema: "Ficar em dúvida entre duas alternativas muito próximas em Português ou Direito.",
        solucao: "Questões comentadas + Caderno de Erros treinam seu olho para a justificativa exata.",
      },
      {
        problema: "Falta de tempo no final da prova por causa do tamanho dos enunciados.",
        solucao: "Simulados cronometrados condicionam leitura objetiva e gestão de tempo por questão.",
      },
      {
        problema: "Dificuldade em estruturar respostas discursivas técnicas com boa argumentação.",
        solucao: "Laboratório de Redação IA avalia estrutura, fundamentação, coesão e norma culta.",
      },
    ],
    benefitsTitle: "Como o Olivio AI apoia sua preparação para a FGV",
    benefits: [
      {
        titulo: "Edital Verticalizado completo",
        descricao: "Mapeie todas as disciplinas do seu edital FGV com controle de domínio por tópico.",
      },
      {
        titulo: "Questões comentadas com explicação clara",
        descricao: "Entenda o raciocínio por trás de cada alternativa e evite repetir erros.",
      },
      {
        titulo: "Professor Particular IA para dúvidas conceituais",
        descricao: "Peça exemplos práticos e explicações aprofundadas baseadas no seu material.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Treine resistência mental para provas longas e densas.",
      },
      {
        titulo: "Flashcards de regras e exceções",
        descricao: "Tenha a base teórica automática na mente para gastar energia apenas na interpretação.",
      },
      {
        titulo: "Redação no estilo FGV",
        descricao: "Selecione FGV no Laboratório de Redação para praticar temas e receber correção 0–100.",
      },
    ],
    stepsTitle: "Estruture seu estudo para a FGV",
    steps: [
      {
        numero: "01",
        titulo: "Suba o edital do concurso FGV",
        descricao: "Receba o Edital Verticalizado e seu cronograma semanal personalizado.",
      },
      {
        numero: "02",
        titulo: "Resolva questões e registre cada erro",
        descricao: "Entenda os padrões de distração e consolide a base com flashcards.",
      },
      {
        numero: "03",
        titulo: "Treine tempo nos simulados e na discursiva",
        descricao: "Chegue preparado para enunciados extensos e cobrança interpretativa.",
      },
    ],
    evidenceNote: {
      title: "Transparência sobre dados do BancaDNA",
      body: "A FGV está cadastrada no Olivio AI com perfil institucional em expansão contínua. Não fabricamos estatísticas: combinamos as características reconhecidas da banca com o seu edital e seu histórico real de desempenho.",
    },
    faqs: [
      {
        pergunta: "O Olivio AI ajuda em concursos da FGV para Tribunais e Área Fiscal?",
        resposta: "Sim. Você pode importar editais de TJs, SEFAZ, ISS, Receita e outros certames da FGV e gerenciar toda a preparação na plataforma.",
      },
      {
        pergunta: "Posso treinar redação especificamente para a FGV?",
        resposta: "Sim. O Laboratório de Redação permite escolher a banca FGV para sugestão de temas e correção detalhada de 0 a 100.",
      },
    ],
    finalCta: {
      kicker: "Preparação de alto nível",
      title: "Encare a FGV com método, interpretação afiada e gestão de tempo.",
      subtitle: "Experimente o Olivio AI gratuitamente por 7 dias sem cartão de crédito.",
      buttonLabel: "Estudar para a FGV",
      buttonHref: "/register?banca=fgv-final",
    },
    relatedLinks: [
      { label: "Concursos de Tribunais", href: "/concursos/tribunais", description: "Forte atuação da FGV em TJs e MPs." },
      { label: "Carreiras Fiscais", href: "/concursos/fiscais", description: "SEFAZ, ISS e Receita Federal." },
      { label: "Simulados Inteligentes", href: "/simulados-inteligentes", description: "Treine ritmo para enunciados extensos." },
    ],
  },

  fcc: {
    slug: "fcc",
    canonicalPath: "/bancas/fcc",
    category: "banca",
    breadcrumbParent: { label: "Bancas Examinadoras", href: "/bancas" },
    seo: {
      title: "Banca FCC (Fundação Carlos Chagas) — Preparação com IA",
      description:
        "Prepare-se para provas da FCC em Tribunais (TRTs, TREs, TJs) e Defensorias com Vade Mecum interativo, flashcards de legislação no Vade Mecum, questões comentadas e redação IA.",
      keywords: [
        "banca fcc concursos",
        "como estudar para fcc",
        "questoes fcc tribunais",
        "plano de estudos fcc",
      ],
    },
    kicker: "Inteligência de Banca • Fundação Carlos Chagas",
    h1: "Precisão legislativa no Vade Mecum e método para",
    h1Accent: "provas da banca FCC.",
    subtitle:
      "Tradicional em TRTs, TREs, Tribunais de Justiça e Defensorias Públicas. A FCC exige domínio consistente de legislação, gramática e clareza na prova discursiva.",
    primaryCtaLabel: "Estudar para a FCC",
    primaryCtaHref: "/register?banca=fcc",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Vade Mecum + Flashcards de Legislação",
      "Forte em TRTs, TREs e TJs",
      "Correção de Redação FCC",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Preparação orientada ao perfil FCC",
      title: "Consistência alta para superar notas de corte competitivas",
      subtitle: "Banca cadastrada na plataforma com suporte completo a editais de tribunais e defensorias.",
      items: [
        {
          title: "Domínio sólido de legislação",
          detail: "Estude Constituição, CLT, CPC, Regimentos e leis específicas com grifos e flashcards.",
          tag: "Vade Mecum",
        },
        {
          title: "Português técnico e gramática aplicada",
          detail: "Resolva questões comentadas focando em sintaxe, concordância, regência e reescrita.",
          tag: "Alto peso",
        },
        {
          title: "Redação dissertativa bem estruturada",
          detail: "Treine clareza argumentativa e norma culta no Laboratório de Redação selecionando FCC.",
          tag: "Discursiva",
        },
      ],
      metrics: [
        { label: "Especialidade", value: "TRTs • TREs • TJs", highlight: true },
        { label: "Base", value: "Vade Mecum + Gramática" },
        { label: "Discursiva", value: "Correção IA 0–100" },
      ],
    },
    problemsTitle: "O que decide a aprovação em concursos da FCC",
    problemsSubtitle: "Com provas muito bem estruturadas, quem erra menos nos detalhes garante a nomeação.",
    problemsSolutions: [
      {
        problema: "Trocar prazos, exceções ou competências em questões literais de Direito.",
        solucao: "Vade Mecum interativo + Flashcards de repetição espaçada blindam sua memorização.",
      },
      {
        problema: "Perder pontos em questões clássicas de gramática e reescrita de frases.",
        solucao: "Caderno de Erros registra suas dúvidas gramaticais para revisão sistemática.",
      },
      {
        problema: "Falta de prática semanal em redação discursiva para tribunais.",
        solucao: "Pratique com temas no perfil FCC e receba avaliação de 0 a 100 em segundos.",
      },
    ],
    benefitsTitle: "Como o Olivio AI potencializa seu estudo para a FCC",
    benefits: [
      {
        titulo: "Edital Verticalizado de Técnico e Analista",
        descricao: "Acompanhe cada disciplina do seu TRT, TRE ou TJ em um painel claro.",
      },
      {
        titulo: "Vade Mecum interativo",
        descricao: "Marque artigos prioritários e converta diretamente em flashcards de revisão.",
      },
      {
        titulo: "Questões comentadas + Caderno de Erros",
        descricao: "Corrija falhas recorrentes e suba sua taxa de acerto com consistência.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Mantenha ritmo firme em provas extensas de tribunais.",
      },
      {
        titulo: "Correção de Redação para FCC",
        descricao: "Evolua nos 4 critérios avaliados com sugestões práticas de reescrita.",
      },
      {
        titulo: "Aproveitamento entre vários tribunais",
        descricao: "Gerencie mais de um edital simultaneamente conforme seu plano.",
      },
    ],
    stepsTitle: "Comece sua preparação para a FCC",
    steps: [
      {
        numero: "01",
        titulo: "Importe o edital do seu tribunal",
        descricao: "Gere o Edital Verticalizado e distribua sua carga horária semanal.",
      },
      {
        numero: "02",
        titulo: "Combine Vade Mecum, Questões e Flashcards",
        descricao: "Construa retenção sólida nos detalhes que diferenciam os primeiros colocados.",
      },
      {
        numero: "03",
        titulo: "Treine simulados e redações regularmente",
        descricao: "Acompanhe sua evolução real em cada disciplina até o dia da prova.",
      },
    ],
    evidenceNote: {
      title: "Transparência sobre dados do BancaDNA",
      body: "A FCC está cadastrada no Olivio AI com perfil institucional em evolução contínua. Não apresentamos números inventados: sua estratégia é guiada pelo seu edital real e pelo seu desempenho na plataforma.",
    },
    faqs: [
      {
        pergunta: "O Olivio AI serve para TRTs e TREs organizados pela FCC?",
        resposta: "Sim. Você pode importar o PDF do edital do seu TRT, TRE ou TJ e organizar todo o plano de estudos, revisões e redações.",
      },
    ],
    finalCta: {
      kicker: "Consistência nos tribunais",
      title: "Alcance a precisão que as provas da FCC exigem.",
      subtitle: "Experimente gratuitamente por 7 dias sem cartão de crédito.",
      buttonLabel: "Estudar para a FCC",
      buttonHref: "/register?banca=fcc-final",
    },
    relatedLinks: [
      { label: "Concursos de Tribunais", href: "/concursos/tribunais", description: "Veja a estratégia completa para TJ, TRT e TRE." },
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Memorize legislação no Vade Mecum e prazos processuais." },
      { label: "Redação para Concursos", href: "/redacao-para-concursos", description: "Treine discursivas no perfil FCC." },
    ],
  },

  vunesp: {
    slug: "vunesp",
    canonicalPath: "/bancas/vunesp",
    category: "banca",
    breadcrumbParent: { label: "Bancas Examinadoras", href: "/bancas" },
    seo: {
      title: "Banca VUNESP — Estratégia de Estudo e Preparação com IA",
      description:
        "Prepare-se para provas da VUNESP (TJ-SP, PC-SP, PM-SP, Prefeituras) com Edital Verticalizado, questões comentadas, Vade Mecum, flashcards e redação IA.",
      keywords: [
        "banca vunesp concursos",
        "como estudar para vunesp",
        "plano de estudos tj sp vunesp",
        "questoes vunesp concurso",
      ],
    },
    kicker: "Inteligência de Banca • Fundação VUNESP",
    h1: "Treine com foco objetivo para a",
    h1Accent: "banca VUNESP.",
    subtitle:
      "Principal organizadora de grandes certames em São Paulo e no Brasil — como TJ-SP, PC-SP, PM-SP e prefeituras. Múltipla escolha de 5 alternativas com cobrança objetiva e alta competitividade.",
    primaryCtaLabel: "Estudar para a VUNESP",
    primaryCtaHref: "/register?banca=vunesp",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Múltipla escolha (5 alternativas)",
      "Forte em TJ-SP, Polícias e Prefeituras",
      "Correção de Redação VUNESP",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Preparação orientada ao perfil VUNESP",
      title: "Alto índice de acerto em Português, Vade Mecum e Raciocínio Lógico",
      subtitle: "Banca cadastrada na plataforma com foco em objetividade e repetição inteligente.",
      items: [
        {
          title: "Questões objetivas de 5 alternativas",
          detail: "Enunciados claros onde o diferencial está em dominar bem a base e não perder pontos fáceis.",
          tag: "Objetividade",
        },
        {
          title: "Português, RLM e Informática decisivos",
          detail: "Disciplinas básicas têm peso expressivo em certames como Escrevente TJ-SP e prefeituras.",
          tag: "Alto peso",
        },
        {
          title: "Normas da Corregedoria e Vade Mecum",
          detail: "Use Vade Mecum e Flashcards para memorizar artigos literais cobrados com frequência.",
          tag: "Vade Mecum",
        },
      ],
      metrics: [
        { label: "Certames", value: "TJ-SP • PC • PM • Pref.", highlight: true },
        { label: "Formato", value: "5 alternativas" },
        { label: "Discursiva", value: "Correção IA 0–100" },
      ],
    },
    problemsTitle: "O que exige atenção máxima nas provas da VUNESP",
    problemsSubtitle: "Em provas objetivas de alta concorrência, cada erro bobo faz diferença na classificação.",
    problemsSolutions: [
      {
        problema: "Perder pontos em artigos literais do CPC, CPP ou Normas da Corregedoria.",
        solucao: "Vade Mecum interativo + Flashcards mantêm cada prazo e inciso revisados na hora certa.",
      },
      {
        problema: "Oscilar em Raciocínio Lógico, Matemática e Informática por falta de prática semanal.",
        solucao: "Cronograma distribui prática constante de questões com Caderno de Erros automático.",
      },
      {
        problema: "Falta de acompanhamento claro do quanto do edital já foi realmente dominado.",
        solucao: "Edital Verticalizado mostra seu progresso real por disciplina e tópico.",
      },
    ],
    benefitsTitle: "Como o Olivio AI acelera sua preparação para a VUNESP",
    benefits: [
      {
        titulo: "Edital Verticalizado pronto em minutos",
        descricao: "Envie o PDF do edital do TJ-SP, PC-SP, PM-SP ou prefeitura e organize tudo.",
      },
      {
        titulo: "Questões comentadas + Caderno de Erros",
        descricao: "Pratique com correção clara e elimine falhas repetidas.",
      },
      {
        titulo: "Flashcards para Vade Mecum e normas locais",
        descricao: "Fixe detalhes literais com revisões automáticas de repetição espaçada.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Treine velocidade e consistência para atingir notas competitivas.",
      },
      {
        titulo: "Redação no estilo VUNESP",
        descricao: "Selecione VUNESP no Laboratório de Redação para treinar discursivas com nota 0–100.",
      },
      {
        titulo: "Professor Particular IA 24h",
        descricao: "Tire dúvidas sobre seus PDFs, normas da corregedoria e legislação estadual.",
      },
    ],
    stepsTitle: "Comece sua preparação para a VUNESP",
    steps: [
      {
        numero: "01",
        titulo: "Suba o PDF do seu edital VUNESP",
        descricao: "Organize disciplinas básicas e específicas em um plano realista.",
      },
      {
        numero: "02",
        titulo: "Execute ciclos de questões e flashcards",
        descricao: "Garanta constância em Português, Direito, RLM e Informática.",
      },
      {
        numero: "03",
        titulo: "Valide sua nota nos simulados",
        descricao: "Identifique matérias abaixo da meta e corrija antes da prova.",
      },
    ],
    evidenceNote: {
      title: "Transparência sobre dados do BancaDNA",
      body: "A VUNESP está cadastrada no Olivio AI com perfil inicial validado (múltipla escolha, 5 alternativas) em expansão contínua. Sua preparação combina esse perfil com o edital real e suas métricas pessoais.",
    },
    faqs: [
      {
        pergunta: "Funciona para Escrevente do TJ-SP e concursos de prefeituras da VUNESP?",
        resposta: "Sim. Basta importar o PDF do edital e acompanhar todo o conteúdo verticalizado com cronograma, questões e flashcards.",
      },
    ],
    finalCta: {
      kicker: "Foco na nota de corte",
      title: "Prepare-se para a VUNESP com constância e controle total do edital.",
      subtitle: "Teste gratuitamente por 7 dias sem cartão de crédito.",
      buttonLabel: "Estudar para a VUNESP",
      buttonHref: "/register?banca=vunesp-final",
    },
    relatedLinks: [
      { label: "Concursos de Tribunais", href: "/concursos/tribunais", description: "Estratégia dedicada para TJ-SP e tribunais." },
      { label: "Carreiras Policiais", href: "/concursos/policiais", description: "Preparação para PC-SP e PM-SP." },
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Monte seu cronograma automático em minutos." },
    ],
  },

  "instituto-aocp": {
    slug: "instituto-aocp",
    canonicalPath: "/bancas/instituto-aocp",
    category: "banca",
    breadcrumbParent: { label: "Bancas Examinadoras", href: "/bancas" },
    seo: {
      title: "Banca Instituto AOCP — Estratégia e Preparação com IA",
      description:
        "Prepare-se para concursos do Instituto AOCP (prefeituras, saúde, polícias e universidades) com Edital Verticalizado, questões comentadas, flashcards e redação IA.",
      keywords: [
        "instituto aocp concursos",
        "como estudar para instituto aocp",
        "questoes instituto aocp",
        "plano de estudos aocp",
      ],
    },
    kicker: "Inteligência de Banca • Instituto AOCP",
    h1: "Organize sua preparação para o",
    h1Accent: "Instituto AOCP.",
    subtitle:
      "Banca com forte atuação em concursos municipais, estaduais, saúde, segurança pública e universidades em todo o Brasil. Estude com foco no conteúdo programático do seu edital.",
    primaryCtaLabel: "Estudar para o Instituto AOCP",
    primaryCtaHref: "/register?banca=instituto-aocp",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Edital Verticalizado automático",
      "Forte em Saúde, Polícias e Prefeituras",
      "Correção de Redação AOCP",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Preparação orientada ao Instituto AOCP",
      title: "Método claro para vencer provas objetivas e específicas",
      subtitle: "Banca cadastrada no Olivio AI com suporte a editais de todas as regiões do país.",
      items: [
        {
          title: "Cobertura fiel ao edital",
          detail: "Verticalize cada tópico exigido para não deixar assuntos específicos de fora da sua rotina.",
          tag: "Edital completo",
        },
        {
          title: "Base sólida em Português e Legislação",
          detail: "Combine questões comentadas, Caderno de Erros e revisão por flashcards.",
          tag: "Revisão ativa",
        },
        {
          title: "Redação treinada no padrão da banca",
          detail: "Selecione AOCP no Laboratório de Redação para receber correção critério a critério.",
          tag: "Discursiva",
        },
      ],
      metrics: [
        { label: "Atuação", value: "Nacional • Regional", highlight: true },
        { label: "Foco", value: "Saúde • Polícias • Pref." },
        { label: "Discursiva", value: "Correção IA 0–100" },
      ],
    },
    problemsTitle: "Como evitar surpresas em concursos do Instituto AOCP",
    problemsSubtitle: "Cobrir o edital inteiro com revisão organizada é o caminho mais seguro para pontuar alto.",
    problemsSolutions: [
      {
        problema: "Deixar tópicos específicos do cargo para a última semana por falta de cronograma.",
        solucao: "O cronograma distribui todas as disciplinas do edital proporcionalmente até a data da prova.",
      },
      {
        problema: "Esquecer normas locais, legislação do SUS ou estatutos estaduais.",
        solucao: "Use Vade Mecum interativo e Flashcards para revisar legislação sem sobrecarga.",
      },
      {
        problema: "Não medir o rendimento real antes da prova oficial.",
        solucao: "Simulados cronometrados revelam suas matérias mais frágeis com antecedência.",
      },
    ],
    benefitsTitle: "Recursos do Olivio AI para sua prova do Instituto AOCP",
    benefits: [
      {
        titulo: "Edital Verticalizado automático",
        descricao: "Suba o PDF do seu edital do Instituto AOCP e acompanhe cada assunto.",
      },
      {
        titulo: "Questões comentadas + Caderno de Erros",
        descricao: "Pratique diariamente e transforme erros em revisão direcionada.",
      },
      {
        titulo: "Flashcards com repetição espaçada",
        descricao: "Memorize conceitos técnicos e artigos de lei até o dia do exame.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Treine tempo de prova e acompanhe sua evolução por disciplina.",
      },
      {
        titulo: "Laboratório de Redação com opção AOCP",
        descricao: "Pratique temas aderentes e receba nota de 0 a 100 pontos.",
      },
      {
        titulo: "Professor Particular IA",
        descricao: "Tire dúvidas com base nos seus próprios PDFs e leis do concurso.",
      },
    ],
    stepsTitle: "Comece agora sua preparação para o Instituto AOCP",
    steps: [
      {
        numero: "01",
        titulo: "Suba o PDF do seu edital AOCP",
        descricao: "Estruture todas as matérias do cargo automaticamente.",
      },
      {
        numero: "02",
        titulo: "Siga seu plano diário com questões e revisões",
        descricao: "Mantenha constância mesmo com poucas horas livres por dia.",
      },
      {
        numero: "03",
        titulo: "Ajuste suas lacunas com simulados",
        descricao: "Concentre a reta final nos tópicos com menor taxa de acerto.",
      },
    ],
    evidenceNote: {
      title: "Transparência sobre dados do BancaDNA",
      body: "O Instituto AOCP está cadastrado no Olivio AI com perfil institucional em expansão. Não inventamos estatísticas: seu direcionamento é construído a partir do seu edital real e do seu histórico de prática.",
    },
    faqs: [
      {
        pergunta: "Posso usar o Olivio AI para concursos da saúde e prefeituras do Instituto AOCP?",
        resposta: "Sim. Basta enviar o PDF do edital do seu cargo para montar todo o plano de estudos, questões e flashcards.",
      },
    ],
    finalCta: {
      kicker: "Estude com direção",
      title: "Domine o conteúdo do seu edital Instituto AOCP sem improvisos.",
      subtitle: "Comece seus 7 dias gratuitos sem cartão de crédito agora mesmo.",
      buttonLabel: "Estudar para o Instituto AOCP",
      buttonHref: "/register?banca=instituto-aocp-final",
    },
    relatedLinks: [
      { label: "Concursos da Saúde", href: "/concursos/saude", description: "Forte atuação do Instituto AOCP em hospitais e prefeituras." },
      { label: "Concursos Administrativos", href: "/concursos/administrativos", description: "Estratégia para cargos técnicos e municipais." },
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Verticalize seu edital automaticamente." },
    ],
  },

  ibfc: {
    slug: "ibfc",
    canonicalPath: "/bancas/ibfc",
    category: "banca",
    breadcrumbParent: { label: "Bancas Examinadoras", href: "/bancas" },
    seo: {
      title: "Banca IBFC — Estratégia de Estudo e Preparação com IA",
      description:
        "Prepare-se para provas da banca IBFC (polícias, saúde, EBSERH e municípios) com Edital Verticalizado, questões comentadas, flashcards e correção de redação IA.",
      keywords: [
        "banca ibfc concursos",
        "como estudar para ibfc",
        "questoes ibfc concurso",
        "plano de estudos ibfc",
      ],
    },
    kicker: "Inteligência de Banca • Instituto Brasileiro de Formação e Capacitação",
    h1: "Prepare-se com estratégia para a",
    h1Accent: "banca IBFC.",
    subtitle:
      "Banca frequente em concursos policiais, penitenciários, área da saúde (como EBSERH) e certames municipais e estaduais. Estude com revisão constante e foco nos pontos do edital.",
    primaryCtaLabel: "Estudar para a IBFC",
    primaryCtaHref: "/register?banca=ibfc",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Forte em Polícias, Saúde e Municípios",
      "Questões comentadas + Caderno de Erros",
      "Correção de Redação IBFC",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Preparação orientada ao perfil IBFC",
      title: "Constância em teoria, Vade Mecum e resolução de questões",
      subtitle: "Banca cadastrada na plataforma para editais policiais, hospitalares e administrativos.",
      items: [
        {
          title: "Edital coberto sem lacunas",
          detail: "Verticalize seu edital da IBFC para controlar cada disciplina básica e específica.",
          tag: "Organização",
        },
        {
          title: "Memorização de legislação e normas",
          detail: "Use Vade Mecum e Flashcards para fixar legislação penal, SUS ou estatutos estaduais.",
          tag: "Retenção",
        },
        {
          title: "Redação treinada para a IBFC",
          detail: "Selecione IBFC no Laboratório de Redação e receba correção detalhada de 0 a 100.",
          tag: "Discursiva",
        },
      ],
      metrics: [
        { label: "Áreas fortes", value: "Polícias • Saúde • Mun.", highlight: true },
        { label: "Revisão", value: "Flashcards + Erros" },
        { label: "Discursiva", value: "Correção IA 0–100" },
      ],
    },
    problemsTitle: "Como ganhar vantagem nas provas da IBFC",
    problemsSubtitle: "Provas concorridas premiam quem mantém revisão contínua e não acumula falhas básicas.",
    problemsSolutions: [
      {
        problema: "Estudar a matéria uma vez só e chegar na prova sem lembrar os conceitos centrais.",
        solucao: "Flashcards de repetição espaçada mantêm o conteúdo ativo até a semana do exame.",
      },
      {
        problema: "Não saber quais matérias estão derrubando sua nota geral.",
        solucao: "Simulados cronometrados e painel de desempenho apontam suas prioridades reais.",
      },
      {
        problema: "Falta de prática na prova discursiva quando prevista no edital.",
        solucao: "Laboratório de Redação IA avalia seus textos com opção dedicada para a banca IBFC.",
      },
    ],
    benefitsTitle: "Como o Olivio AI ajuda na sua preparação para a IBFC",
    benefits: [
      {
        titulo: "Edital Verticalizado automático",
        descricao: "Importe o PDF do seu edital IBFC e acompanhe seu domínio tópico por tópico.",
      },
      {
        titulo: "Cronograma adaptado à sua rotina",
        descricao: "Estude com metas realistas mesmo trabalhando ou em escala de plantão.",
      },
      {
        titulo: "Questões comentadas + Caderno de Erros",
        descricao: "Pratique diariamente e transforme falhas em revisão direcionada.",
      },
      {
        titulo: "Vade Mecum + Flashcards",
        descricao: "Fixe artigos de lei e regras técnicas com agilidade pelo celular ou computador.",
      },
      {
        titulo: "Correção de Redação para IBFC",
        descricao: "Receba avaliação de 0 a 100 com pontos fortes, melhorias e sugestão de reescrita.",
      },
      {
        titulo: "Professor Particular IA",
        descricao: "Tire dúvidas diretamente com base nos seus PDFs e leis do edital.",
      },
    ],
    stepsTitle: "Comece sua preparação para a IBFC",
    steps: [
      {
        numero: "01",
        titulo: "Envie o PDF do seu edital IBFC",
        descricao: "Estruture automaticamente o Edital Verticalizado e o plano semanal.",
      },
      {
        numero: "02",
        titulo: "Combine questões, flashcards e Vade Mecum",
        descricao: "Construa retenção consistente ao longo das semanas.",
      },
      {
        numero: "03",
        titulo: "Meça seu progresso em simulados",
        descricao: "Corrija pontos fracos antes da data oficial da prova.",
      },
    ],
    evidenceNote: {
      title: "Transparência sobre dados do BancaDNA",
      body: "A IBFC está cadastrada no Olivio AI com perfil institucional em evolução contínua. Não exibimos estatísticas fabricadas: toda orientação parte do seu edital real e da sua evolução na plataforma.",
    },
    faqs: [
      {
        pergunta: "O Olivio AI serve para concursos policiais e de saúde organizados pela IBFC?",
        resposta: "Sim. Basta enviar o PDF do seu edital para organizar o cronograma, questões, flashcards e redações.",
      },
    ],
    finalCta: {
      kicker: "Preparação organizada",
      title: "Encare sua prova da IBFC com constância, dados e revisão ativa.",
      subtitle: "Comece seu teste gratuito de 7 dias sem cartão de crédito agora mesmo.",
      buttonLabel: "Estudar para a IBFC",
      buttonHref: "/register?banca=ibfc-final",
    },
    relatedLinks: [
      { label: "Carreiras Policiais", href: "/concursos/policiais", description: "Forte atuação da IBFC em polícias estaduais e penais." },
      { label: "Concursos da Saúde", href: "/concursos/saude", description: "Estratégia para EBSERH e hospitais públicos." },
      { label: "Questões de Concursos", href: "/questoes-de-concursos", description: "Pratique diariamente com comentários." },
    ],
  },
};

export const VALIDATED_BOARD_SLUGS = Object.keys(BOARD_LANDING_PAGES);
