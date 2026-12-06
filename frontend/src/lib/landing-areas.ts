import type { LandingPageConfig } from "./landing-types";

export const AREA_LANDING_PAGES: Record<string, LandingPageConfig> = {
  educacao: {
    slug: "educacao",
    canonicalPath: "/concursos/educacao",
    category: "area",
    breadcrumbParent: { label: "Áreas de Concurso", href: "/#ecossistema" },
    seo: {
      title: "Concursos da Área de Educação — Prepare-se com IA",
      description:
        "Organize seu edital de magistério, professor ou técnico em educação com cronograma automático, Vade Mecum (LDB, BNCC, ECA), questões comentadas e flashcards.",
      keywords: [
        "concursos educacao",
        "estudar para concurso de professor",
        "ldb bncc flashcards concurso",
        "plano de estudos magisterio",
      ],
    },
    kicker: "Carreiras de Educação • Magistério e Redes Públicas",
    h1: "Preparação sob medida para",
    h1Accent: "concursos da Área de Educação.",
    subtitle:
      "Concilie a rotina em sala de aula com um plano de estudos realista. Transforme o edital da sua secretaria, prefeitura ou fundação em metas diárias com foco em legislação educacional e conhecimentos pedagógicos.",
    primaryCtaLabel: "Montar meu plano para Educação",
    primaryCtaHref: "/register?area=educacao",
    secondaryCtaLabel: "Ver planos e preços",
    secondaryCtaHref: "/planos",
    trustBadges: [
      "Ideal para quem leciona e tem pouco tempo",
      "Vade Mecum + Flashcards de LDB e ECA",
      "7 dias grátis sem cartão",
    ],
    moduleIcon: "editais",
    preview: {
      eyebrow: "Foco real nos editais de Educação",
      title: "Do edital municipal ou estadual à revisão da legislação",
      subtitle: "Estruturado para cargos de Professor, Pedagogo, Orientador e Técnico Educacional.",
      items: [
        {
          title: "Legislação Educacional sem decoreba perdida",
          detail: "Estude LDB (Lei 9.394/96), ECA, BNCC e Estatuto do Magistério com Vade Mecum interativo e flashcards.",
          tag: "Vade Mecum + Revisão",
        },
        {
          title: "Conhecimentos Pedagógicos e Específicos",
          detail: "Resolva questões comentadas de didática, avaliação da aprendizagem e conteúdo específico da sua disciplina.",
          tag: "Prática dirigida",
        },
        {
          title: "Blocos curtos para quem trabalha",
          detail: "Cronograma adaptado para janelas de 1h a 2h por dia entre aulas e correções.",
          tag: "Rotina real",
        },
      ],
      metrics: [
        { label: "Disciplinas-chave", value: "LDB • BNCC • ECA", highlight: true },
        { label: "Revisão rápida", value: "Flashcards no celular" },
        { label: "Upload de edital", value: "Qualquer município" },
      ],
    },
    problemsTitle: "Os maiores desafios de quem presta concurso para Educação",
    problemsSubtitle: "Editais municipais e estaduais variam muito e sobram poucas horas fora da sala de aula.",
    problemsSolutions: [
      {
        problema: "Falta de tempo entre planejamento de aulas, correção de provas e vida pessoal.",
        solucao: "O cronograma organiza blocos objetivos de acordo com suas horas reais na semana.",
      },
      {
        problema: "Cobrança literal de artigos da LDB, ECA, Constituição e leis municipais.",
        solucao: "Combine leitura marcada no Vade Mecum com Flashcards de repetição espaçada.",
      },
      {
        problema: "Editais regionais de bancas variadas sem material estruturado pronto.",
        solucao: "Envie o PDF do edital do seu município ou estado e receba o Edital Verticalizado na hora.",
      },
    ],
    benefitsTitle: "Como o Olivio AI acelera sua aprovação no magistério",
    benefits: [
      {
        titulo: "Edital Verticalizado de qualquer certame",
        descricao: "Prefeituras, Secretarias Estaduais, Institutos Federais e Fundações Educacionais.",
      },
      {
        titulo: "Memorização de legislação educacional",
        descricao: "Revise artigos, incisos e prazos da LDB e do ECA sem esquecer na semana da prova.",
      },
      {
        titulo: "Questões comentadas de Português e Pedagógicos",
        descricao: "Treine interpretação de texto, gramática e teorias pedagógicas com explicações diretas.",
      },
      {
        titulo: "Caderno de Erros automático",
        descricao: "Cada questão errada vira revisão priorizada para você não cair na mesma pegadinha.",
      },
      {
        titulo: "Correção de Redação e Discursivas",
        descricao: "Prepare-se para provas dissertativas sobre temas educacionais com nota de 0 a 100.",
      },
      {
        titulo: "Professor Particular IA 24h",
        descricao: "Tire dúvidas sobre seus próprios PDFs de apostilas, regimentos e leis locais.",
      },
    ],
    stepsTitle: "Comece sua preparação para Educação",
    steps: [
      {
        numero: "01",
        titulo: "Suba o PDF do edital do seu cargo",
        descricao: "A plataforma separa Português, Legislação, Pedagógicos e Conhecimentos Específicos.",
      },
      {
        numero: "02",
        titulo: "Informe quantas horas livres você tem",
        descricao: "Receba uma agenda semanal realista que cabe na sua rotina de trabalho.",
      },
      {
        numero: "03",
        titulo: "Alterne questões, flashcards e simulados",
        descricao: "Acompanhe seu domínio em cada tópico do edital até o dia da prova.",
      },
    ],
    faqs: [
      {
        pergunta: "Serve para concursos municipais de professor com bancas regionais?",
        resposta: "Sim. Você pode enviar o PDF de qualquer edital municipal, estadual ou federal e estruturar todo o estudo dentro da plataforma.",
      },
      {
        pergunta: "Posso enviar leis municipais ou planos de carreira em PDF?",
        resposta: "Sim. Você pode adicionar seus materiais na biblioteca e usar o Professor Particular IA para estudar com base neles.",
      },
      {
        pergunta: "Consigo revisar pelo celular nos intervalos entre aulas?",
        resposta: "Sim. Tanto os Flashcards quanto as Questões Comentadas funcionam perfeitamente no celular.",
      },
    ],
    finalCta: {
      kicker: "Conquiste sua efetivação",
      title: "Estude com clareza mesmo com a rotina corrida da sala de aula.",
      subtitle: "Experimente o Olivio AI gratuitamente por 7 dias sem cartão de crédito.",
      buttonLabel: "Montar meu plano para Educação",
      buttonHref: "/register?area=educacao-final",
    },
    relatedLinks: [
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Veja como verticalizar seu edital automaticamente." },
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Fixe LDB, ECA e legislação educacional." },
      { label: "Banca Legalle", href: "/bancas/legalle", description: "Veja o perfil da banca forte em magistério e fundações." },
    ],
  },

  policiais: {
    slug: "policiais",
    canonicalPath: "/concursos/policiais",
    category: "area",
    breadcrumbParent: { label: "Áreas de Concurso", href: "/#ecossistema" },
    seo: {
      title: "Concursos de Carreiras Policiais — Estudo Estratégico com IA",
      description:
        "Prepare-se para PF, PRF, PC, PM e Polícia Penal com Edital Verticalizado, Vade Mecum (Penal, Processo Penal, Legislação Especial), simulados cronometrados e redação IA.",
      keywords: [
        "concursos policiais",
        "estudar para policia civil federal",
        "plano de estudos carreira policial",
        "legislacao penal flashcards concurso",
      ],
    },
    kicker: "Carreiras Policiais • PF, PRF, PC, PM e Polícia Penal",
    h1: "Disciplina e estratégia para",
    h1Accent: "concursos de Carreiras Policiais.",
    subtitle:
      "Domine Direito Penal, Processo Penal, Legislação Extravagante, Português e Informática com ciclos de questões comentadas, Vade Mecum interativo e simulados sob cronômetro.",
    primaryCtaLabel: "Montar meu plano Policial",
    primaryCtaHref: "/register?area=policiais",
    secondaryCtaLabel: "Conhecer simulados",
    secondaryCtaHref: "/simulados-inteligentes",
    trustBadges: [
      "Vade Mecum + Flashcards de Legislação",
      "Simulados cronometrados estilo prova",
      "Correção de Redação discursiva",
    ],
    moduleIcon: "bancadna",
    preview: {
      eyebrow: "Preparação de alta intensidade",
      title: "Controle cirúrgico sobre Direito, Legislação Especial e Redação",
      subtitle: "Para Agente, Escrivão, Investigador, Soldado, Oficial e Policial Penal.",
      items: [
        {
          title: "Legislação Penal e Extravagante na ponta da língua",
          detail: "Revise Código Penal, CPP, Lei de Drogas, Abuso de Autoridade e Crimes Hediondos com flashcards.",
          tag: "Vade Mecum",
        },
        {
          title: "Simulados com ritmo de prova real",
          detail: "Treine resistência mental e controle de tempo em blocos objetivos de múltiplas matérias.",
          tag: "Cronometrado",
        },
        {
          title: "Redação discursiva treinada toda semana",
          detail: "Pratique temas de segurança pública e direitos humanos com correção critério a critério.",
          tag: "Nota 0–100",
        },
      ],
      metrics: [
        { label: "Núcleo", value: "Penal • CPP • Leis", highlight: true },
        { label: "Revisão de erros", value: "Caderno automático" },
        { label: "Múltiplos editais", value: "PC + PM + PF" },
      ],
    },
    problemsTitle: "O que derruba candidatos nas provas policiais",
    problemsSubtitle: "Editais extensos com muitas leis especiais e provas discursivas eliminatórias exigem método.",
    problemsSolutions: [
      {
        problema: "Confundir penas, prazos e hipóteses entre dezenas de leis extravagantes.",
        solucao: "Vade Mecum interativo integrado a Flashcards de repetição espaçada fixa cada detalhe.",
      },
      {
        problema: "Fazer muitas questões sem mapear se o erro foi em Penal, Português ou Informática.",
        solucao: "O painel de desempenho e o Caderno de Erros isolam suas matérias abaixo de 70%.",
      },
      {
        problema: "Deixar a redação de lado e perder posições decisivas na etapa discursiva.",
        solucao: "O Laboratório de Redação IA corrige seus textos em segundos com foco na banca.",
      },
    ],
    benefitsTitle: "Ferramentas do Olivio AI essenciais para Carreiras Policiais",
    benefits: [
      {
        titulo: "Edital Verticalizado completo",
        descricao: "Visualize cada artigo e assunto exigido em PF, PRF, Polícias Civis, Militares e Penais.",
      },
      {
        titulo: "Vade Mecum + Flashcards 1-clique",
        descricao: "Marque dispositivos críticos de Penal e Processo Penal e revise periodicamente.",
      },
      {
        titulo: "Simulados adaptativos",
        descricao: "Reforce automaticamente as matérias onde sua taxa de acerto está menor.",
      },
      {
        titulo: "BancaDNA para bancas policiais",
        descricao: "Estruture seu treino de acordo com o perfil de bancas como Cebraspe, FGV, VUNESP e IBFC.",
      },
      {
        titulo: "Caderno de Erros focado em pegadinhas",
        descricao: "Reúna exceções legais e pegadinhas de interpretação para revisão antes da prova.",
      },
      {
        titulo: "Acompanhamento de múltiplos editais",
        descricao: "Aproveite a base comum para prestar mais de uma polícia estadual ou federal.",
      },
    ],
    stepsTitle: "Como organizar sua preparação policial",
    steps: [
      {
        numero: "01",
        titulo: "Importe o edital da polícia desejada",
        descricao: "Suba o PDF do edital atual ou do último certame para estruturar o ciclo de estudos.",
      },
      {
        numero: "02",
        titulo: "Combine teoria, Vade Mecum e baterias de questões",
        descricao: "Execute sua meta diária mantendo revisões constantes de Penal, CPP e Português.",
      },
      {
        numero: "03",
        titulo: "Valide nos simulados e na redação",
        descricao: "Meça sua evolução semanal e corrija gargalos com base nos seus dados reais.",
      },
    ],
    faqs: [
      {
        pergunta: "Posso estudar para mais de uma Polícia Civil ou Militar ao mesmo tempo?",
        resposta: "Sim. O plano Semestral permite até 3 editais simultâneos e o plano Anual libera editais ilimitados com troca rápida.",
      },
      {
        pergunta: "O Olivio AI ajuda na prova discursiva policial?",
        resposta: "Sim. Você pode gerar temas de segurança pública e atualidades por banca e receber correção de 0 a 100 pontos.",
      },
    ],
    finalCta: {
      kicker: "Foco na farda e no distintivo",
      title: "Treine com o rigor e a constância que a carreira policial exige.",
      subtitle: "Teste o Olivio AI gratuitamente por 7 dias sem cartão de crédito.",
      buttonLabel: "Montar meu plano Policial",
      buttonHref: "/register?area=policiais-final",
    },
    relatedLinks: [
      { label: "Banca Cebraspe", href: "/bancas/cebraspe", description: "Prepare-se para o estilo tradicional de PF, PRF e PCs." },
      { label: "Banca IBFC", href: "/bancas/ibfc", description: "Conheça o perfil frequente em polícias estaduais e penais." },
      { label: "Redação para Concursos", href: "/redacao-para-concursos", description: "Garanta nota alta na prova discursiva." },
    ],
  },

  tribunais: {
    slug: "tribunais",
    canonicalPath: "/concursos/tribunais",
    category: "area",
    breadcrumbParent: { label: "Áreas de Concurso", href: "/#ecossistema" },
    seo: {
      title: "Concursos de Tribunais (TJ, TRT, TRE, TRF) — Estude com IA",
      description:
        "Prepare-se para Técnico e Analista Judiciário em TJs, TRTs, TREs e TRFs com Vade Mecum interativo, questões comentadas, flashcards e redação IA.",
      keywords: [
        "concursos de tribunais",
        "estudar para tecnico judiciario",
        "analista judiciario plano de estudos",
        "concurso tj trt tre trf",
      ],
    },
    kicker: "Carreiras de Tribunais • TJ, TRT, TRE, TRF e MPU",
    h1: "Alta precisão jurídica para",
    h1Accent: "concursos de Tribunais.",
    subtitle:
      "Em provas de Técnico e Analista Judiciário, poucos pontos separam o aprovado do cadastro reserva. Domine Constitucional, Administrativo, Processual, Regimento Interno e Português com método.",
    primaryCtaLabel: "Montar meu plano para Tribunais",
    primaryCtaHref: "/register?area=tribunais",
    secondaryCtaLabel: "Ver planos e preços",
    secondaryCtaHref: "/planos",
    trustBadges: [
      "Foco em Vade Mecum + Regimento Interno",
      "Ideal para Técnico e Analista",
      "7 dias grátis sem cartão",
    ],
    moduleIcon: "legislacao",
    preview: {
      eyebrow: "Estratégia para notas de corte altas",
      title: "Domínio completo de Direito, Vade Mecum e Discursiva",
      subtitle: "Para candidatos de TJs estaduais, TRTs, TREs, TRFs e Ministérios Públicos.",
      items: [
        {
          title: "Vade Mecum interativo para artigos cobrados",
          detail: "Leia Constituição, CPC, CPP, CLT e leis de organização judiciária com grifos e flashcards.",
          tag: "Vade Mecum",
        },
        {
          title: "Regimento Interno no seu Tutor IA",
          detail: "Suba o PDF do Regimento Interno do seu tribunal e tire dúvidas citando o próprio texto.",
          tag: "Material próprio",
        },
        {
          title: "Estudo de Caso e Redação Discursiva",
          detail: "Treine clareza, fundamentação e norma culta com correção detalhada de 0 a 100.",
          tag: "Discursiva",
        },
      ],
      metrics: [
        { label: "Cargos", value: "Técnico & Analista", highlight: true },
        { label: "Bancas fortes", value: "FCC • FGV • VUNESP" },
        { label: "Revisão", value: "Flashcards + Erros" },
      ],
    },
    problemsTitle: "Por que notas de corte em Tribunais exigem revisão cirúrgica",
    problemsSubtitle: "A concorrência qualificada torna indispensável zerar erros evitáveis em legislação literal e português.",
    problemsSolutions: [
      {
        problema: "Esquecer prazos processuais e competências constitucionais na véspera da prova.",
        solucao: "Flashcards com repetição espaçada mantêm prazos e artigos frescos até o dia do exame.",
      },
      {
        problema: "Regimentos internos extensos e específicos de cada tribunal estadual ou regional.",
        solucao: "Envie o PDF do Regimento para sua biblioteca e gere resumos e revisões guiadas.",
      },
      {
        problema: "Ficar preso em 75%–80% de acertos sem descobrir onde perde os pontos decisivos.",
        solucao: "O Caderno de Erros e os Simulados Adaptativos atacam exatamente suas falhas recorrentes.",
      },
    ],
    benefitsTitle: "Como o Olivio AI eleva sua nota em Tribunais",
    benefits: [
      {
        titulo: "Edital Verticalizado de Técnico e Analista",
        descricao: "Acompanhe cada tópico de Constitucional, Administrativo, Civil, Processo e Português.",
      },
      {
        titulo: "Vade Mecum com grifos e flashcards",
        descricao: "Estude legislação literal no Vade Mecum de forma ativa convertendo artigos-chave em cartões de memorização.",
      },
      {
        titulo: "Treino alinhado às bancas de tribunais",
        descricao: "Prepare-se considerando perfis de FCC, FGV, Cebraspe e VUNESP.",
      },
      {
        titulo: "Correção de Redação e Discursivas",
        descricao: "Evolua em estrutura, coesão, argumentação e domínio da norma culta.",
      },
      {
        titulo: "Aproveitamento entre múltiplos tribunais",
        descricao: "Use a mesma base de disciplinas para prestar concursos de vários estados.",
      },
      {
        titulo: "Relatórios de evolução por matéria",
        descricao: "Enxergue com clareza se já atingiu competitividade real em cada disciplina.",
      },
    ],
    stepsTitle: "Estruture seu estudo para Tribunais",
    steps: [
      {
        numero: "01",
        titulo: "Carregue o edital do tribunal escolhido",
        descricao: "Organize automaticamente o edital verticalizado para Técnico ou Analista.",
      },
      {
        numero: "02",
        titulo: "Combine Vade Mecum, Questões e Flashcards",
        descricao: "Mantenha um ciclo contínuo entre teoria, prática comentada e revisão espaçada.",
      },
      {
        numero: "03",
        titulo: "Simule provas completas e treine a discursiva",
        descricao: "Elimine lacunas antes da prova oficial e suba sua consistência de acertos.",
      },
    ],
    faqs: [
      {
        pergunta: "Posso subir o PDF do Regimento Interno do TJ ou TRT que vou prestar?",
        resposta: "Sim. Seus PDFs podem ser adicionados à plataforma para consulta com o Professor Particular IA e organização do estudo.",
      },
      {
        pergunta: "Funciona tanto para Técnico Judiciário quanto para Analista?",
        resposta: "Sim. O Edital Verticalizado se adapta exatamente às disciplinas e ao nível de profundidade do cargo escolhido.",
      },
    ],
    finalCta: {
      kicker: "Rumo à posse no Judiciário",
      title: "Alcance a precisão que as notas de corte de Tribunais exigem.",
      subtitle: "Comece seus 7 dias gratuitos sem cartão de crédito agora mesmo.",
      buttonLabel: "Montar meu plano para Tribunais",
      buttonHref: "/register?area=tribunais-final",
    },
    relatedLinks: [
      { label: "Banca FCC", href: "/bancas/fcc", description: "Tradicional em TRTs, TREs e Tribunais de Justiça." },
      { label: "Banca FGV", href: "/bancas/fgv", description: "Forte em TJs e provas de alta interpretação." },
      { label: "Banca VUNESP", href: "/bancas/vunesp", description: "Referência em concursos como TJ-SP." },
    ],
  },

  fiscais: {
    slug: "fiscais",
    canonicalPath: "/concursos/fiscais",
    category: "area",
    breadcrumbParent: { label: "Áreas de Concurso", href: "/#ecossistema" },
    seo: {
      title: "Concursos da Área Fiscal (SEFAZ, ISS, Receita) — Planejamento com IA",
      description:
        "Gerencie editais extensos da Área Fiscal com cronograma adaptativo, controle de domínio em 15+ disciplinas, Caderno de Erros e flashcards de Tributário e Contabilidade.",
      keywords: [
        "concursos area fiscal",
        "plano de estudos sefaz iss",
        "estudar para auditor fiscal",
        "cronograma area fiscal ia",
      ],
    },
    kicker: "Carreiras Fiscais • Receita Federal, SEFAZ e ISS",
    h1: "Controle de longo prazo para",
    h1Accent: "concursos da Área Fiscal.",
    subtitle:
      "Editais fiscais reúnem de 12 a 20 disciplinas de alta densidade — Tributário, Contabilidade, Auditoria, TI, Estatística e Legislação Tributária. Organize sua maratona sem perder o controle das revisões.",
    primaryCtaLabel: "Montar meu plano Fiscal",
    primaryCtaHref: "/register?area=fiscais",
    secondaryCtaLabel: "Ver plano Anual",
    secondaryCtaHref: "/planos",
    trustBadges: [
      "Gestão de editais com 15+ disciplinas",
      "Revisão contínua de Tributário e CTN",
      "7 dias grátis sem cartão",
    ],
    moduleIcon: "desempenho",
    preview: {
      eyebrow: "Engenharia de estudo para alto volume",
      title: "Mantenha dezenas de matérias vivas simultaneamente",
      subtitle: "Para Auditor-Fiscal, Analista Tributário e Fiscal de Rendas municipais e estaduais.",
      items: [
        {
          title: "Ciclo inteligente multi-disciplina",
          detail: "Equilibre Tributário, Contabilidade Geral/Avançada, Auditoria, TI e Estatística sem abandonar matérias antigas.",
          tag: "Ciclo equilibrado",
        },
        {
          title: "Legislação Tributária e CTN em Flashcards",
          detail: "Memorize imunidades, alíquotas, prazos decadenciais e exceções da legislação estadual/municipal.",
          tag: "Retenção longa",
        },
        {
          title: "Analytics de lacunas por matéria",
          detail: "Identifique exatamente quais disciplinas estão travando sua média global antes do pós-edital.",
          tag: "Gestão por dados",
        },
      ],
      metrics: [
        { label: "Disciplinas", value: "12 a 20 matérias", highlight: true },
        { label: "Horizonte", value: "Pré e Pós-edital" },
        { label: "Diagnóstico", value: "Por tópico" },
      ],
    },
    problemsTitle: "Por que a Área Fiscal exige gestão profissional do estudo",
    problemsSubtitle: "Sem controle de revisão e desempenho, você avança em Contabilidade e esquece Direito Tributário.",
    problemsSolutions: [
      {
        problema: "Volume gigantesco de disciplinas que torna planilhas manuais impossíveis de manter.",
        solucao: "Edital Verticalizado e cronograma adaptativo centralizam tudo com barra de domínio por tópico.",
      },
      {
        problema: "Legislação tributária específica de cada estado (ICMS) ou município (ISS) no pós-edital.",
        solucao: "Importe o PDF da legislação local para o Tutor Virtual e crie flashcards dos artigos mais cobrados.",
      },
      {
        problema: "Não saber se vale mais investir horas em TI, Auditoria ou Contabilidade na reta final.",
        solucao: "O painel de desempenho e os simulados mostram exatamente onde cada hora gera mais pontos.",
      },
    ],
    benefitsTitle: "Como o Olivio AI sustenta sua maratona fiscal",
    benefits: [
      {
        titulo: "Visão macro e micro do edital",
        descricao: "Acompanhe seu avanço percentual em cada disciplina e em cada subtópico.",
      },
      {
        titulo: "Repetição espaçada de regras e exceções",
        descricao: "Mantenha prazos do CTN, CPCs contábeis e normas de auditoria sempre acessíveis na memória.",
      },
      {
        titulo: "Caderno de Erros para questões complexas",
        descricao: "Registre armadilhas de cálculos, contabilidade e interpretação tributária para refazer.",
      },
      {
        titulo: "Múltiplos fiscos na mesma conta",
        descricao: "Prepare a base comum e ajuste rapidamente quando sair um novo edital de SEFAZ ou ISS.",
      },
      {
        titulo: "Resumos e mapas mentais sob demanda",
        descricao: "Sintetize assuntos densos para revisões rápidas nas semanas que antecedem a prova.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Treine provas longas mantendo clareza de raciocínio do começo ao fim.",
      },
    ],
    stepsTitle: "Estruture sua preparação fiscal",
    steps: [
      {
        numero: "01",
        titulo: "Cadastre seu fisco-alvo ou edital base",
        descricao: "Suba o edital da SEFAZ, ISS ou Receita para montar seu Edital Verticalizado.",
      },
      {
        numero: "02",
        titulo: "Execute ciclos balanceados + revisões",
        descricao: "Combine avanço de conteúdo novo com revisões constantes de questões e flashcards.",
      },
      {
        numero: "03",
        titulo: "Ajuste o foco no pós-edital",
        descricao: "Use o painel de desempenho para atacar lacunas críticas e legislação específica.",
      },
    ],
    faqs: [
      {
        pergunta: "Consigo acompanhar mais de um concurso fiscal (ex: SEFAZ + ISS)?",
        resposta: "Sim. O plano Semestral suporta até 3 editais simultâneos e o plano Anual libera editais ilimitados durante o ano inteiro.",
      },
      {
        pergunta: "O plano Anual permite pausar a assinatura após a prova?",
        resposta: "Sim. O Plano Anual inclui Pausa na Assinatura por até 30 Dias.",
      },
    ],
    finalCta: {
      kicker: "Consistência até a aprovação fiscal",
      title: "Gerencie um edital gigante com clareza, dados e revisão contínua.",
      subtitle: "Comece agora seu teste gratuito de 7 dias sem cartão de crédito.",
      buttonLabel: "Montar meu plano Fiscal",
      buttonHref: "/register?area=fiscais-final",
    },
    relatedLinks: [
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Veja como controlar editais extensos sem planilhas." },
      { label: "Banca FGV", href: "/bancas/fgv", description: "Muito presente em concursos de SEFAZ, ISS e Receita." },
      { label: "Planos e Preços", href: "/planos", description: "Conheça o Plano Anual com editais ilimitados." },
    ],
  },

  bancarios: {
    slug: "bancarios",
    canonicalPath: "/concursos/bancarios",
    category: "area",
    breadcrumbParent: { label: "Áreas de Concurso", href: "/#ecossistema" },
    seo: {
      title: "Concursos Bancários (BB, Caixa, Banrisul, BNB) — Estude com IA",
      description:
        "Prepare-se para Banco do Brasil, Caixa e bancos regionais com foco em Conhecimentos Bancários, Vendas e Negociação, Matemática Financeira, Informática e Redação.",
      keywords: [
        "concursos bancarios",
        "estudar para banco do brasil caixa",
        "conhecimentos bancarios flashcards",
        "plano de estudos concurso bancario",
      ],
    },
    kicker: "Carreiras Bancárias • BB, Caixa, BNB e Bancos Estaduais",
    h1: "Foco absoluto nos pontos decisivos",
    h1Accent: "dos concursos Bancários.",
    subtitle:
      "Concursos bancários têm editais enxutos, concorrência massiva e peso alto em Conhecimentos Bancários, Vendas e Negociação, Informática, Matemática Financeira e Redação. Estude com precisão cirúrgica.",
    primaryCtaLabel: "Montar meu plano Bancário",
    primaryCtaHref: "/register?area=bancarios",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Foco em Conhecimentos Bancários e Vendas",
      "Treino de Redação eliminatória",
      "7 dias grátis sem cartão",
    ],
    moduleIcon: "questoes",
    preview: {
      eyebrow: "Reta de alta competitividade",
      title: "Domine as matérias de maior peso e zere erros bobos",
      subtitle: "Para Escriturário, Técnico Bancário, Agente Comercial e Agente de Tecnologia.",
      items: [
        {
          title: "Conhecimentos Bancários + Atualidades do Mercado",
          detail: "Revise SFN, Bacen, CMN, Pix, Open Finance, garantias e compliance com flashcards objetivos.",
          tag: "Alto peso",
        },
        {
          title: "Vendas, Negociação e Atendimento",
          detail: "Pratique questões comentadas sobre CDC, LGPD, ética e estratégias comerciais.",
          tag: "Diferencial",
        },
        {
          title: "Redação dissertativo-argumentativa",
          detail: "Treine temas de mercado financeiro, tecnologia e sociedade com nota de 0 a 100.",
          tag: "Eliminatória",
        },
      ],
      metrics: [
        { label: "Foco", value: "Bancários • Vendas • TI", highlight: true },
        { label: "Treino", value: "Questões + Simulados" },
        { label: "Discursiva", value: "Correção IA 0–100" },
      ],
    },
    problemsTitle: "Por que a concorrência em bancos exige alta taxa de acerto",
    problemsSubtitle: "Como o edital é mais acessível, quem vence é quem revisa melhor e erra menos.",
    problemsSolutions: [
      {
        problema: "Esquecer siglas e funções de órgãos do Sistema Financeiro Nacional (CMN, Bacen, CVM).",
        solucao: "Flashcards de repetição espaçada fixam cada órgão, sigla e atribuição sem confusão.",
      },
      {
        problema: "Perder pontos em Matemática Financeira e Informática por falta de prática constante.",
        solucao: "Cronograma distribui prática frequente de questões com Caderno de Erros automático.",
      },
      {
        problema: "Ser eliminado na redação mesmo indo bem na prova objetiva.",
        solucao: "Treine no Laboratório de Redação IA com correção estruturada critério a critério.",
      },
    ],
    benefitsTitle: "O que o Olivio AI oferece para quem busca vaga em banco",
    benefits: [
      {
        titulo: "Edital Verticalizado rápido",
        descricao: "Estruture todo o conteúdo de Agente Comercial ou TI em poucos minutos.",
      },
      {
        titulo: "Questões comentadas com revisão de erros",
        descricao: "Resolva baterias diárias e elimine falhas em Português, Bancários e Vendas.",
      },
      {
        titulo: "Flashcards para mercado financeiro",
        descricao: "Memorize conceitos de taxa Selic, Copom, garantias, LGPD e lavagem de dinheiro.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Ganhe velocidade para resolver questões de cálculo e interpretação dentro do tempo.",
      },
      {
        titulo: "Correção de Redação e Discursivas com orientações claras",
        descricao: "Garanta tranquilidade na etapa eliminatória de escrita.",
      },
      {
        titulo: "Tutor Virtual para tirar dúvidas",
        descricao: "Peça explicações didáticas sobre juros compostos, amortização ou termos bancários.",
      },
    ],
    stepsTitle: "Comece sua preparação bancária hoje",
    steps: [
      {
        numero: "01",
        titulo: "Suba o edital do banco desejado",
        descricao: "Importe o PDF do último edital do BB, Caixa ou banco estadual.",
      },
      {
        numero: "02",
        titulo: "Siga o cronograma com foco nas matérias de maior peso",
        descricao: "Equilibre Conhecimentos Bancários, Vendas, Português, Informática e Matemática.",
      },
      {
        numero: "03",
        titulo: "Acompanhe sua evolução até atingir nota competitiva",
        descricao: "Use simulados, Caderno de Erros e correções de redação toda semana.",
      },
    ],
    faqs: [
      {
        pergunta: "Serve para quem está começando do zero para concurso bancário?",
        resposta: "Sim. A plataforma organiza o edital do básico ao avançado e o Tutor Virtual explica qualquer conceito que você não dominar.",
      },
      {
        pergunta: "Posso usar para cargos de Agente de Tecnologia (TI) em bancos?",
        resposta: "Sim. Basta enviar o PDF do edital da área de TI para estruturar todas as disciplinas específicas no seu cronograma.",
      },
    ],
    finalCta: {
      kicker: "Conquiste sua vaga bancária",
      title: "Organize seu estudo e dispute as primeiras posições com método.",
      subtitle: "Teste gratuitamente por 7 dias sem cartão de crédito.",
      buttonLabel: "Montar meu plano Bancário",
      buttonHref: "/register?area=bancarios-final",
    },
    relatedLinks: [
      { label: "Questões de Concursos", href: "/questoes-de-concursos", description: "Treine questões comentadas todos os dias." },
      { label: "Redação para Concursos", href: "/redacao-para-concursos", description: "Garanta aprovação na etapa discursiva." },
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Memorize órgãos e regras do mercado financeiro." },
    ],
  },

  administrativos: {
    slug: "administrativos",
    canonicalPath: "/concursos/administrativos",
    category: "area",
    breadcrumbParent: { label: "Áreas de Concurso", href: "/#ecossistema" },
    seo: {
      title: "Concursos Administrativos (INSS, Prefeituras, Universidades, Conselhos)",
      description:
        "Prepare-se para Técnico e Assistente Administrativo em prefeituras, universidades, autarquias e órgãos federais com Edital Verticalizado, questões e flashcards.",
      keywords: [
        "concursos administrativos",
        "estudar para assistente administrativo concurso",
        "plano de estudos concurso prefeitura",
        "administracao publica flashcards concurso",
      ],
    },
    kicker: "Carreiras Administrativas • Órgãos Federais, Estaduais e Municipais",
    h1: "Aproveite a base comum dos",
    h1Accent: "concursos Administrativos.",
    subtitle:
      "A área administrativa oferece oportunidades o ano inteiro em prefeituras, universidades federais, autarquias, conselhos e agências. Construa uma base sólida em Português, Informática, RLM, Administração e Direito Administrativo.",
    primaryCtaLabel: "Montar meu plano Administrativo",
    primaryCtaHref: "/register?area=administrativos",
    secondaryCtaLabel: "Ver planos e preços",
    secondaryCtaHref: "/planos",
    trustBadges: [
      "Reaproveite a base em vários editais",
      "Ideal para nível médio e superior",
      "7 dias grátis sem cartão",
    ],
    moduleIcon: "cronograma",
    preview: {
      eyebrow: "Estratégia multi-concursos",
      title: "Uma base forte que abre dezenas de editais no ano",
      subtitle: "Para Assistente em Administração, Técnico Administrativo, Agente e Analista.",
      items: [
        {
          title: "Núcleo comum sempre afiado",
          detail: "Português, Raciocínio Lógico, Informática, Direito Constitucional e Administrativo.",
          tag: "Base universal",
        },
        {
          title: "Administração Geral, Pública e Arquivologia",
          detail: "Fixe teorias administrativas, gestão de pessoas, protocolo e redação oficial com flashcards.",
          tag: "Específicas",
        },
        {
          title: "Adaptação rápida a cada novo edital",
          detail: "Saiu edital na sua cidade ou universidade? Suba o PDF e ajuste o plano em minutos.",
          tag: "Agilidade",
        },
      ],
      metrics: [
        { label: "Oportunidades", value: "O ano inteiro", highlight: true },
        { label: "Níveis", value: "Médio e Superior" },
        { label: "Adaptação", value: "Qualquer edital PDF" },
      ],
    },
    problemsTitle: "O dilema de quem presta concursos administrativos",
    problemsSubtitle: "Muitos editais parecidos saem ao mesmo tempo e sem método o candidato se perde trocando de material.",
    problemsSolutions: [
      {
        problema: "Começar do zero toda vez que sai um novo edital de prefeitura, conselho ou universidade.",
        solucao: "Mantenha sua base consolidada e verticalize apenas as diferenças do novo edital.",
      },
      {
        problema: "Confundir detalhes de Arquivologia, Redação Oficial, Lei 8.112 e Nova Lei de Licitações.",
        solucao: "Vade Mecum + Flashcards mantêm regras literais sempre frescas na memória.",
      },
      {
        problema: "Estudar sem constância por trabalhar em horário comercial.",
        solucao: "Cronograma inteligente encaixa metas diárias enxutas que você consegue cumprir.",
      },
    ],
    benefitsTitle: "Por que usar o Olivio AI na área administrativa",
    benefits: [
      {
        titulo: "Verticalização de qualquer edital local ou federal",
        descricao: "Prefeituras, Câmaras, Universidades (TAE), Conselhos Regionais, INSS e Agências.",
      },
      {
        titulo: "Questões comentadas das matérias-chave",
        descricao: "Pratique Português, Informática, RLM, Administração Pública e Direito Administrativo.",
      },
      {
        titulo: "Flashcards de Redação Oficial e Licitações",
        descricao: "Memorize pronomes de tratamento, modalidades de licitação e prazos legais.",
      },
      {
        titulo: "Caderno de Erros automático",
        descricao: "Conserte falhas recorrentes antes de encarar provas de notas de corte altas.",
      },
      {
        titulo: "Múltiplos editais simultâneos",
        descricao: "Preste vários certames da sua região sem perder o controle do que já estudou.",
      },
      {
        titulo: "Tutor Virtual baseado nas suas leis locais",
        descricao: "Envie a Lei Orgânica ou Estatuto dos Servidores do seu município para tirar dúvidas.",
      },
    ],
    stepsTitle: "Como começar sua preparação administrativa",
    steps: [
      {
        numero: "01",
        titulo: "Envie o edital do concurso escolhido",
        descricao: "Estruture todas as disciplinas básicas e específicas em minutos.",
      },
      {
        numero: "02",
        titulo: "Construa constância com blocos diários",
        descricao: "Siga o cronograma combinando questões comentadas, Vade Mecum e flashcards.",
      },
      {
        numero: "03",
        titulo: "Meça seu progresso nos simulados",
        descricao: "Chegue no dia da prova conhecendo seu desempenho real por matéria.",
      },
    ],
    faqs: [
      {
        pergunta: "Funciona para concursos de nível médio (Assistente/Técnico Administrativo)?",
        resposta: "Sim! Grande parte dos nossos recursos — Edital Verticalizado, Questões Comentadas, Flashcards e Vade Mecum — foi desenhada para atender tanto nível médio quanto superior.",
      },
      {
        pergunta: "Posso enviar a Lei Orgânica do meu município em PDF?",
        resposta: "Sim. Você pode enviar seus PDFs de legislação local e utilizá-los como base no seu estudo com a IA.",
      },
    ],
    finalCta: {
      kicker: "Estabilidade com estratégia",
      title: "Transforme a constância diária na sua aprovação administrativa.",
      subtitle: "Comece agora seu teste gratuito de 7 dias sem cartão de crédito.",
      buttonLabel: "Montar meu plano Administrativo",
      buttonHref: "/register?area=administrativos-final",
    },
    relatedLinks: [
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Organize seu edital administrativo em minutos." },
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Fixe Arquivologia, Redação Oficial e Licitações." },
      { label: "Planos e Preços", href: "/planos", description: "Compare planos para 1, 3 ou editais ilimitados." },
    ],
  },

  saude: {
    slug: "saude",
    canonicalPath: "/concursos/saude",
    category: "area",
    breadcrumbParent: { label: "Áreas de Concurso", href: "/#ecossistema" },
    seo: {
      title: "Concursos da Área da Saúde (EBSERH, SUS, Enfermagem, Medicina)",
      description:
        "Prepare-se para EBSERH, prefeituras e hospitais públicos. Domine Legislação do SUS (Lei 8.080/90, 8.142/90), políticas públicas e conhecimentos específicos com IA.",
      keywords: [
        "concursos area da saude",
        "estudar para ebserh enfermagem",
        "legislacao do sus flashcards concurso",
        "plano de estudos concurso saude",
      ],
    },
    kicker: "Carreiras da Saúde • EBSERH, Secretarias e Hospitais Públicos",
    h1: "Estudo inteligente para quem",
    h1Accent: "presta concursos da Saúde.",
    subtitle:
      "Concilie plantões e rotina clínica com um plano de estudos que se adapta aos seus turnos. Domine Legislação do SUS, Políticas Públicas de Saúde, Português e seus Conhecimentos Específicos.",
    primaryCtaLabel: "Montar meu plano para Saúde",
    primaryCtaHref: "/register?area=saude",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Adaptável à rotina de plantões",
      "SUS (Lei 8.080 e 8.142) em Flashcards",
      "7 dias grátis sem cartão",
    ],
    moduleIcon: "flashcards",
    preview: {
      eyebrow: "Feito para a rotina real da saúde",
      title: "Legislação do SUS + Específicas organizadas no seu ritmo",
      subtitle: "Para Enfermeiro, Técnico de Enfermagem, Farmacêutico, Psicólogo, Fisioterapeuta, Dentista e Médico.",
      items: [
        {
          title: "Legislação do SUS sem confusão",
          detail: "Estude Lei 8.080/90, Lei 8.142/90, Decreto 7.508/11, PNAB e Constituição (arts. 196–200) com Vade Mecum e flashcards.",
          tag: "Obrigatório no SUS",
        },
        {
          title: "Conhecimentos Específicos do seu cargo",
          detail: "Suba o PDF do seu edital e organize todos os protocolos e tópicos técnicos da sua profissão.",
          tag: "Personalizado",
        },
        {
          title: "Revisões curtas entre turnos e folgas",
          detail: "Use flashcards no celular em blocos de 10 minutos e faça baterias de questões nos dias de folga.",
          tag: "Flexível",
        },
      ],
      metrics: [
        { label: "Base comum", value: "SUS • Português • RLM", highlight: true },
        { label: "Rotina", value: "Flexível p/ plantões" },
        { label: "Upload PDF", value: "Protocolos e Editais" },
      ],
    },
    problemsTitle: "Os maiores obstáculos dos profissionais da saúde em concursos",
    problemsSubtitle: "Escalas irregulares e cobrança pesada de legislação do SUS exigem um método flexível e objetivo.",
    problemsSolutions: [
      {
        problema: "Plantões de 12x36 ou escalas variáveis que quebram cronogramas rígidos de segunda a sexta.",
        solucao: "Organize seu plano por disponibilidade real e acompanhe o progresso direto no Edital Verticalizado.",
      },
      {
        problema: "Errar detalhes literais da Lei 8.080/90, Lei 8.142/90, redes de atenção e princípios do SUS.",
        solucao: "Vade Mecum interativo + Flashcards com repetição espaçada blindam sua memória na legislação.",
      },
      {
        problema: "Dificuldade para revisar protocolos extensos do Ministério da Saúde e manuais técnicos.",
        solucao: "Envie seus PDFs para o Olivio AI gerar resumos objetivos e tirar dúvidas com o Tutor Virtual.",
      },
    ],
    benefitsTitle: "Como o Olivio AI apoia sua aprovação na Saúde",
    benefits: [
      {
        titulo: "Edital Verticalizado para qualquer cargo da saúde",
        descricao: "EBSERH, prefeituras, estados, residências multiprofissionais e hospitais universitários.",
      },
      {
        titulo: "Memorização ativa da Legislação do SUS",
        descricao: "Fixe princípios, diretrizes, competências das esferas de governo e controle social.",
      },
      {
        titulo: "Questões comentadas + Caderno de Erros",
        descricao: "Identifique exatamente onde perde pontos entre SUS, Português e Específicas.",
      },
      {
        titulo: "Estudo pelo celular nos intervalos",
        descricao: "Revise flashcards e resolva questões rápidas sem depender de computador.",
      },
      {
        titulo: "Resumos e mapas mentais dos seus PDFs",
        descricao: "Transforme manuais técnicos e protocolos em material de revisão rápida.",
      },
      {
        titulo: "Simulados cronometrados",
        descricao: "Treine resistência e gestão de tempo antes da prova oficial.",
      },
    ],
    stepsTitle: "Organize seu estudo na Saúde em 3 passos",
    steps: [
      {
        numero: "01",
        titulo: "Importe o edital da EBSERH ou secretaria",
        descricao: "Separe automaticamente Legislação do SUS, Básicas e Específicas da sua formação.",
      },
      {
        numero: "02",
        titulo: "Adapte o ritmo à sua escala",
        descricao: "Combine sessões mais longas nas folgas com revisões curtas de flashcards nos dias de plantão.",
      },
      {
        numero: "03",
        titulo: "Acompanhe seu domínio até a prova",
        descricao: "Concentre esforços nos tópicos de menor acerto identificados no seu painel.",
      },
    ],
    faqs: [
      {
        pergunta: "Funciona para Enfermagem, Técnico de Enfermagem e outras profissões da saúde?",
        resposta: "Sim. Basta enviar o PDF do edital do seu cargo específico para estruturar o Edital Verticalizado, cronograma e materiais de estudo.",
      },
      {
        pergunta: "Consigo estudar para EBSERH e concursos municipais ao mesmo tempo?",
        resposta: "Sim. A base de Legislação do SUS e Específicas é reaproveitada, e os planos Semestral e Anual permitem gerenciar múltiplos editais simultaneamente.",
      },
    ],
    finalCta: {
      kicker: "Sua carreira pública na Saúde",
      title: "Estude com método mesmo em meio à rotina intensa de plantões.",
      subtitle: "Comece agora seu teste gratuito de 7 dias sem cartão de crédito.",
      buttonLabel: "Montar meu plano para Saúde",
      buttonHref: "/register?area=saude-final",
    },
    relatedLinks: [
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Fixe Lei 8.080, Lei 8.142 e protocolos clínicos." },
      { label: "Banca IBFC", href: "/bancas/ibfc", description: "Banca recorrente em concursos da saúde e EBSERH." },
      { label: "Banca Instituto AOCP", href: "/bancas/instituto-aocp", description: "Tradicional em certames hospitalares e prefeituras." },
    ],
  },
};
