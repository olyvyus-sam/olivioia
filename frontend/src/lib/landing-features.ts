import type { LandingPageConfig } from "./landing-types";

export const FEATURE_LANDING_PAGES: Record<string, LandingPageConfig> = {
  "teste-gratis": {
    slug: "teste-gratis",
    canonicalPath: "/teste-gratis",
    category: "comercial",
    seo: {
      title: "Experimente Grátis por 7 Dias — Sem Cartão de Crédito",
      description:
        "Teste o Olivio AI gratuitamente por 7 dias sem cartão de crédito. Envie o PDF do seu edital e gere cronograma, questões comentadas, Simulados Inteligentes, Flashcards e Tutor Virtual.",
      keywords: [
        "teste gratis concurso ia",
        "experimentar plataforma concurso",
        "olivio ai teste gratis",
        "estudar para concurso com ia gratis",
      ],
    },
    kicker: "Avaliação gratuita • 7 dias sem cartão",
    h1: "Teste o Olivio AI por 7 dias",
    h1Accent: "sem cadastrar cartão de crédito.",
    subtitle:
      "Crie sua conta em menos de 1 minuto, envie o PDF do seu edital e experimente na prática como a inteligência artificial organiza sua rotina de estudos do início ao fim.",
    primaryCtaLabel: "Começar meu teste gratuito",
    primaryCtaHref: "/register?origem=teste-gratis",
    secondaryCtaLabel: "Ver planos e preços",
    secondaryCtaHref: "/planos",
    trustBadges: [
      "7 dias completos de avaliação",
      "Sem cartão de crédito",
      "Sem cobrança automática",
    ],
    moduleIcon: "editais",
    preview: {
      eyebrow: "O que você destrava imediatamente",
      title: "Seu ambiente completo de preparação",
      subtitle: "Sem burocracia: cadastre-se com e-mail e comece a estudar no mesmo minuto.",
      items: [
        {
          title: "Edital Verticalizado + Cronograma",
          detail: "Envie o PDF do seu edital e receba disciplinas e tópicos organizados automaticamente.",
          tag: "Incluído no teste",
        },
        {
          title: "Questões Comentadas + Caderno de Erros",
          detail: "Resolva questões com gabarito explicado e salve erros automaticamente para revisão.",
          tag: "Incluído no teste",
        },
        {
          title: "Flashcards, Vade Mecum e Tutor Virtual",
          detail: "Revise no momento certo, grife artigos de lei e tire dúvidas baseadas no seu material.",
          tag: "Incluído no teste",
        },
      ],
      metrics: [
        { label: "Duração do teste", value: "7 dias", highlight: true },
        { label: "Cartão exigido", value: "Nenhum" },
        { label: "Tempo de cadastro", value: "< 1 min" },
      ],
    },
    problemsTitle: "Por que testar antes de assinar faz diferença",
    problemsSubtitle: "Você comprova o método com o seu próprio edital antes de investir qualquer valor.",
    problemsSolutions: [
      {
        problema: "Medo de assinar uma plataforma complexa e não se adaptar ao método.",
        solucao: "Você testa o fluxo real com o seu edital e sua carga horária real durante 7 dias.",
      },
      {
        problema: "Cobranças surpresa no cartão ao final de testes gratuitos.",
        solucao: "Não pedimos cartão de crédito no cadastro. Se não escolher um plano, nada é cobrado.",
      },
      {
        problema: "Perder dias montando planilhas manuais antes de começar a estudar.",
        solucao: "Em minutos o Olivio AI extrai os tópicos do edital e monta sua primeira semana de estudo.",
      },
    ],
    benefitsTitle: "Tudo o que você pode explorar nos 7 dias gratuitos",
    benefits: [
      {
        titulo: "Upload real do seu edital",
        descricao: "Importe o PDF do concurso que você está mirando e veja o edital verticalizado pronto.",
      },
      {
        titulo: "Cronograma adaptável à sua rotina",
        descricao: "Informe quantas horas pode estudar por dia e receba uma agenda equilibrada por prioridade.",
      },
      {
        titulo: "Questões comentadas e simulados",
        descricao: "Pratique com correção comentada e acompanhe seus pontos fortes e fracos por disciplina.",
      },
      {
        titulo: "Flashcards com revisão inteligente",
        descricao: "Crie e revise cartões que voltam exatamente quando você está prestes a esquecer.",
      },
      {
        titulo: "Vade Mecum interativo",
        descricao: "Leia artigos de Vade Mecum, faça marcações e transforme dispositivos em cartões de revisão.",
      },
      {
        titulo: "Tutor Virtual",
        descricao: "Tire dúvidas com respostas fundamentadas no seu próprio edital e materiais enviados.",
      },
    ],
    stepsTitle: "Comece em 3 passos simples",
    steps: [
      {
        numero: "01",
        titulo: "Crie sua conta gratuita",
        descricao: "Informe nome, e-mail e senha. Não solicitamos cartão de crédito nem dados bancários.",
      },
      {
        numero: "02",
        titulo: "Adicione seu concurso ou edital PDF",
        descricao: "Escolha um concurso estruturado ou envie o PDF do seu edital para mapeamento automático.",
      },
      {
        numero: "03",
        titulo: "Estude com cronograma, questões e revisões",
        descricao: "Execute sua primeira sessão guiada e acompanhe sua evolução real durante os 7 dias.",
      },
    ],
    faqs: [
      {
        pergunta: "Preciso cadastrar cartão de crédito para usar os 7 dias grátis?",
        resposta: "Não. O cadastro é livre de cartão de crédito e não existe cobrança automática ao término dos 7 dias.",
      },
      {
        pergunta: "O que acontece quando o período de 7 dias termina?",
        resposta: "Sua conta permanece salva com todo o seu progresso. Você decide livremente se deseja assinar o plano Trimestral, Semestral ou Anual.",
      },
      {
        pergunta: "Posso enviar o PDF de qualquer edital brasileiro?",
        resposta: "Sim. Você pode importar editais de concursos municipais, estaduais ou federais e acompanhar todos os tópicos dentro da plataforma.",
      },
      {
        pergunta: "Funciona no celular e no computador?",
        resposta: "Sim. O Olivio AI é responsivo e funciona no navegador do computador, tablet ou celular.",
      },
    ],
    finalCta: {
      kicker: "Sem risco e sem cartão",
      title: "Experimente o Olivio AI com o seu edital hoje mesmo.",
      subtitle: "Crie sua conta em menos de 1 minuto e tenha 7 dias completos para comprovar a diferença na sua rotina.",
      buttonLabel: "Começar meu teste gratuito",
      buttonHref: "/register?origem=teste-gratis-final",
    },
    relatedLinks: [
      { label: "Planos e Preços", href: "/planos", description: "Compare Trimestral, Semestral e Anual com desconto no PIX." },
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Veja como o cronograma automático organiza seu edital." },
      { label: "Inteligência Artificial", href: "/inteligencia-artificial", description: "Entenda como a IA personaliza sua preparação." },
    ],
  },

  "questoes-de-concursos": {
    slug: "questoes-de-concursos",
    canonicalPath: "/questoes-de-concursos",
    category: "ferramenta",
    breadcrumbParent: { label: "Ferramentas", href: "/#ecossistema" },
    seo: {
      title: "Questões de Concursos Comentadas e Caderno de Erros com IA",
      description:
        "Resolva questões de concursos filtradas por banca, disciplina e concurso, com comentários explicativos, Caderno de Erros automático e apoio de IA.",
      keywords: [
        "questoes de concursos comentadas",
        "banco de questoes concurso ia",
        "caderno de erros automatico concurso",
        "resolver questoes por banca",
      ],
    },
    kicker: "Prática dirigida • Questões & Caderno de Erros",
    h1: "Resolva questões de concursos",
    h1Accent: "e transforme cada erro em domínio.",
    subtitle:
      "Pratique questões filtradas por banca, disciplina e concurso com gabarito comentado item a item. Cada questão errada entra automaticamente no seu Caderno de Erros para revisão ativa.",
    primaryCtaLabel: "Começar a resolver questões",
    primaryCtaHref: "/register?origem=questoes",
    secondaryCtaLabel: "Ver simulados inteligentes",
    secondaryCtaHref: "/simulados-inteligentes",
    trustBadges: [
      "Filtros por banca, disciplina e concurso",
      "Comentários explicativos claros",
      "Caderno de Erros automático",
    ],
    moduleIcon: "questoes",
    preview: {
      eyebrow: "Fluxo de estudo ativo por questões",
      title: "Pratique, entenda o porquê e não repita o erro",
      subtitle: "Integração direta entre questões comentadas, Caderno de Erros e Flashcards.",
      items: [
        {
          title: "Filtros objetivos por banca e disciplina",
          detail: "Selecione exatamente a disciplina, assunto ou banca que precisa treinar na sessão.",
          tag: "Foco total",
        },
        {
          title: "Comentário didático e apoio da IA",
          detail: "Entenda por que a alternativa correta está certa e qual pegadinha invalida as demais.",
          tag: "Gabarito comentado",
        },
        {
          title: "Caderno de Erros + Flashcard em 1 clique",
          detail: "Errou? O item vai direto para o Caderno de Erros e pode virar flashcard de revisão.",
          tag: "Revisão ativa",
        },
      ],
      metrics: [
        { label: "Caderno de Erros", value: "Automático", highlight: true },
        { label: "Geração sob demanda", value: "Estilo banca" },
        { label: "Desempenho", value: "Por disciplina" },
      ],
    },
    problemsTitle: "O erro clássico de quem só resolve questões soltas",
    problemsSubtitle: "Fazer centenas de questões sem revisar os erros mantém a nota estagnada.",
    problemsSolutions: [
      {
        problema: "Errar uma questão hoje e errar a mesma pegadinha na semana da prova.",
        solucao: "O Caderno de Erros registra automaticamente suas falhas para você refazer até dominar.",
      },
      {
        problema: "Ficar em dúvida no gabarito e perder 20 minutos procurando explicação em fóruns.",
        solucao: "Cada questão traz comentário estruturado e apoio do Tutor Virtual.",
      },
      {
        problema: "Não saber quais disciplinas realmente estão puxando sua nota para baixo.",
        solucao: "O painel de desempenho mostra sua taxa de acerto por disciplina e tópico do edital.",
      },
    ],
    benefitsTitle: "O que você ganha ao treinar questões no Olivio AI",
    benefits: [
      {
        titulo: "Filtros precisos por concurso e banca",
        descricao: "Direcione sua prática para as disciplinas e estilos de cobrança do seu edital.",
      },
      {
        titulo: "Comentários explicativos",
        descricao: "Compreenda o fundamento jurídico, gramatical ou lógico por trás de cada resposta.",
      },
      {
        titulo: "Identificação automática de dificuldades",
        descricao: "Visualize rapidamente em quais matérias você está abaixo do ideal.",
      },
      {
        titulo: "Geração de questões no estilo da banca",
        descricao: "Complemente seu treino com questões inéditas calibradas para o tópico que você estuda.",
      },
      {
        titulo: "Conversão direta para Flashcards",
        descricao: "Transforme conceitos de questões difíceis em cartões de memorização em segundos.",
      },
      {
        titulo: "Histórico completo de evolução",
        descricao: "Acompanhe volume resolvido, acertos e progresso por assunto em um só lugar.",
      },
    ],
    stepsTitle: "Como funciona a prática por questões",
    steps: [
      {
        numero: "01",
        titulo: "Escolha o filtro da sua sessão",
        descricao: "Defina disciplina, banca ou tópico do seu edital verticalizado.",
      },
      {
        numero: "02",
        titulo: "Resolva e leia o comentário",
        descricao: "Responda no seu ritmo e confira a justificativa detalhada imediatamente.",
      },
      {
        numero: "03",
        titulo: "Revise no Caderno de Erros",
        descricao: "Refaça os erros registrados e gere flashcards dos pontos que mais derrubam sua nota.",
      },
    ],
    faqs: [
      {
        pergunta: "As questões vêm com gabarito comentado?",
        resposta: "Sim. Você confere o gabarito e a explicação objetiva para entender exatamente o raciocínio da questão.",
      },
      {
        pergunta: "Como funciona o Caderno de Erros automático?",
        resposta: "Sempre que você erra uma questão, ela é automaticamente organizada no seu Caderno de Erros para que você revise e marque quando dominar o assunto.",
      },
      {
        pergunta: "Posso filtrar por banca e disciplina?",
        resposta: "Sim. Você pode combinar filtros de concurso, banca, disciplina e status (não resolvidas, erradas, acertadas).",
      },
    ],
    finalCta: {
      kicker: "Pratique com inteligência",
      title: "Transforme sua rotina de questões em evolução mensurável.",
      subtitle: "Comece seu teste gratuito de 7 dias sem cartão e resolva sua primeira bateria comentada agora.",
      buttonLabel: "Começar a resolver questões",
      buttonHref: "/register?origem=questoes-final",
    },
    relatedLinks: [
      { label: "Simulados Inteligentes", href: "/simulados-inteligentes", description: "Treine sob cronômetro e meça seu nível real." },
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Fixe os pontos que você errou nas questões." },
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Integre suas metas de questões ao cronograma." },
    ],
  },

  "simulados-inteligentes": {
    slug: "simulados-inteligentes",
    canonicalPath: "/simulados-inteligentes",
    category: "ferramenta",
    breadcrumbParent: { label: "Ferramentas", href: "/#ecossistema" },
    seo: {
      title: "Simulados Inteligentes e Cronometrados para Concursos",
      description:
        "Faça simulados cronometrados orientados pelo seu edital e banca. Meça desempenho por disciplina, identifique lacunas e envie erros direto para o Caderno de Erros.",
      keywords: [
        "simulados para concursos",
        "simulado inteligente concurso ia",
        "simulado cronometrado concurso",
        "avaliar desempenho concurso",
      ],
    },
    kicker: "Avaliação realista • Simulados cronometrados",
    h1: "Simulados inteligentes para",
    h1Accent: "medir sua nota antes do dia da prova.",
    subtitle:
      "Treine em ambiente cronometrado com cadernos montados a partir do conteúdo do seu edital e das suas maiores lacunas de desempenho, sem surpresas na hora da prova oficial.",
    primaryCtaLabel: "Faça seu primeiro simulado",
    primaryCtaHref: "/register?origem=simulados",
    secondaryCtaLabel: "Conhecer planos",
    secondaryCtaHref: "/planos",
    trustBadges: [
      "Cronômetro realista de prova",
      "Diagnóstico por disciplina",
      "Integração com Caderno de Erros",
    ],
    moduleIcon: "simulados",
    preview: {
      eyebrow: "Simulação orientada por dados",
      title: "Cada simulado revela exatamente onde ganhar pontos",
      subtitle: "Priorize questões inéditas e matérias com menor aproveitamento.",
      items: [
        {
          title: "Montagem alinhada ao edital",
          detail: "Crie simulados personalizados pelas disciplinas do seu concurso e quantidade de questões.",
          tag: "Personalizável",
        },
        {
          title: "Relatório pós-simulado por matéria",
          detail: "Veja percentual de acertos, tempo médio por questão e disciplinas críticas abaixo de 70%.",
          tag: "Diagnóstico claro",
        },
        {
          title: "Ciclo fechado com revisão",
          detail: "Os erros do simulado alimentam automaticamente seu Caderno de Erros e suas prioridades.",
          tag: "Evolução contínua",
        },
      ],
      metrics: [
        { label: "Modo de treino", value: "Cronometrado", highlight: true },
        { label: "Foco adaptativo", value: "Lacunas < 70%" },
        { label: "Histórico", value: "Evolução real" },
      ],
    },
    problemsTitle: "Chegar na prova sem treinar tempo e resistência custa caro",
    problemsSubtitle: "Saber a matéria isoladamente é diferente de manter alto desempenho sob cronômetro.",
    problemsSolutions: [
      {
        problema: "Falta de tempo no dia da prova oficial e chutes apressados nas últimas questões.",
        solucao: "Simulados cronometrados treinam ritmo real de leitura, decisão e gestão de tempo.",
      },
      {
        problema: "Fazer simulados genéricos que não refletem as matérias do seu edital.",
        solucao: "Configure simulados diretamente a partir das disciplinas e tópicos do concurso escolhido.",
      },
      {
        problema: "Terminar o simulado apenas com uma nota geral, sem saber o que revisar na segunda-feira.",
        solucao: "Receba diagnóstico detalhado por disciplina e envie seus erros direto para revisão ativa.",
      },
    ],
    benefitsTitle: "Por que fazer simulados no Olivio AI",
    benefits: [
      {
        titulo: "Simulados personalizados por edital",
        descricao: "Monte provas sob medida para o concurso e o cargo que você escolheu.",
      },
      {
        titulo: "Priorização de questões inéditas",
        descricao: "Evite decorar gabaritos repetidos e teste seu conhecimento real em novos enunciados.",
      },
      {
        titulo: "Foco automático nas matérias frágeis",
        descricao: "Os Simulados Inteligentes reforçam disciplinas onde seu aproveitamento está mais baixo.",
      },
      {
        titulo: "Leitura do padrão da banca",
        descricao: "Treine considerando características de cobrança e pegadinhas recorrentes da organizadora.",
      },
      {
        titulo: "Acompanhamento histórico da nota",
        descricao: "Compare simulados anteriores e visualize seu ganho real semana após semana.",
      },
      {
        titulo: "Zero retrabalho na correção",
        descricao: "Correção instantânea com gabarito comentado e envio automático dos erros para revisão.",
      },
    ],
    stepsTitle: "Como fazer seu simulado em 3 passos",
    steps: [
      {
        numero: "01",
        titulo: "Defina concurso, matérias e tamanho",
        descricao: "Escolha um simulado completo do edital ou focado nas disciplinas que precisa testar.",
      },
      {
        numero: "02",
        titulo: "Resolva com cronômetro ativo",
        descricao: "Simule a pressão real de prova sem distrações e marque questões para revisão antes de entregar.",
      },
      {
        numero: "03",
        titulo: "Analise o relatório e corrija as lacunas",
        descricao: "Veja onde perdeu pontos e ataque diretamente os tópicos críticos no seu plano de estudos.",
      },
    ],
    faqs: [
      {
        pergunta: "Qual a diferença entre Questões e Simulados no Olivio AI?",
        resposta: "Em Questões você estuda item a item com comentários imediatos. Em Simulados você resolve uma bateria cronometrada e recebe o diagnóstico completo ao finalizar.",
      },
      {
        pergunta: "Os erros do simulado vão para o Caderno de Erros?",
        resposta: "Sim. Todas as questões erradas ficam disponíveis para revisão posterior no Caderno de Erros.",
      },
      {
        pergunta: "Posso testar os simulados nos 7 dias grátis?",
        resposta: "Sim. Ao criar sua conta gratuita você já pode montar e executar simulados imediatamente.",
      },
    ],
    finalCta: {
      kicker: "Treine como no dia da prova",
      title: "Descubra seu nível real e ajuste sua rota com dados.",
      subtitle: "Crie sua conta gratuita por 7 dias sem cartão e faça seu primeiro simulado inteligente agora.",
      buttonLabel: "Faça seu primeiro simulado",
      buttonHref: "/register?origem=simulados-final",
    },
    relatedLinks: [
      { label: "Questões de Concursos", href: "/questoes-de-concursos", description: "Treine item a item com comentários detalhados." },
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Reajuste sua rotina com base no resultado dos simulados." },
      { label: "Planos e Preços", href: "/planos", description: "Veja quais planos incluem Simulados Inteligentes ilimitados." },
    ],
  },

  "inteligencia-artificial": {
    slug: "inteligencia-artificial",
    canonicalPath: "/inteligencia-artificial",
    category: "ferramenta",
    breadcrumbParent: { label: "Ferramentas", href: "/#ecossistema" },
    seo: {
      title: "Inteligência Artificial para Concursos Públicos",
      description:
        "Descubra como a inteligência artificial do Olivio AI (com modelos Gemini) lê seu edital, personaliza seu plano de estudos, analisa bancas e tira dúvidas com base no seu material.",
      keywords: [
        "inteligencia artificial para concursos",
        "ia para estudar para concurso",
        "professor particular ia concurso",
        "analise de edital com ia",
      ],
    },
    kicker: "Tecnologia aplicada à aprovação • Modelos Gemini",
    h1: "Inteligência artificial feita",
    h1Accent: "exclusivamente para concurseiros.",
    subtitle:
      "Enquanto chats genéricos dão respostas soltas, o Olivio AI utiliza inteligência artificial Gemini integrada ao seu edital, ao seu desempenho e aos seus próprios materiais de estudo.",
    primaryCtaLabel: "Estude com inteligência artificial",
    primaryCtaHref: "/register?origem=inteligencia-artificial",
    secondaryCtaLabel: "Ver plano de estudos",
    secondaryCtaHref: "/plano-de-estudos",
    trustBadges: [
      "Powered by Gemini (Google AI)",
      "Respostas baseadas no seu material",
      "Foco total em concursos brasileiros",
    ],
    moduleIcon: "tutor",
    preview: {
      eyebrow: "Onde a IA atua na sua preparação",
      title: "Do PDF do edital ao gabarito comentado em um fluxo integrado",
      subtitle: "Sem precisar escrever prompts complexos: cada ferramenta já vem estruturada para concursos.",
      items: [
        {
          title: "Leitura automática de editais em PDF",
          detail: "Extrai cargos, disciplinas e tópicos para criar seu Edital Verticalizado e cronograma.",
          tag: "Organização",
        },
        {
          title: "Tutor Virtual com citações",
          detail: "Explica conteúdos difíceis com base nos PDFs, leis e editais da sua biblioteca.",
          tag: "Sem invenções",
        },
        {
          title: "Raio-X da Banca, Resumos em Áudio, Flashcards e Redação",
          detail: "Gera materiais de revisão, analisa padrões de bancas com base em provas e corrige discursivas.",
          tag: "Ecossistema completo",
        },
      ],
      metrics: [
        { label: "Motor de IA", value: "Gemini", highlight: true },
        { label: "Base de resposta", value: "Seu edital + PDFs" },
        { label: "Disponibilidade", value: "24 horas" },
      ],
    },
    problemsTitle: "Por que usar uma IA genérica não basta para passar em concurso",
    problemsSubtitle: "Copiar e colar textos em chats soltos gera perda de tempo e respostas fora do edital.",
    problemsSolutions: [
      {
        problema: "Chats genéricos que inventam artigos de lei ou fogem do conteúdo cobrado na prova.",
        solucao: "O Tutor Virtual do Olivio AI consulta diretamente seus PDFs, editais e legislação estruturada.",
      },
      {
        problema: "Falta de continuidade: o chat não sabe o que você já estudou nem o que está errando.",
        solucao: "No Olivio AI, sua evolução em questões, simulados e revisões orienta toda a preparação.",
      },
      {
        problema: "Perder tempo tentando criar comandos para organizar edital, resumos e flashcards.",
        solucao: "Tudo já está pronto em botões diretos: cronograma, questões, resumos, mapas e correção de redação.",
      },
    ],
    benefitsTitle: "Benefícios práticos da IA na sua rotina diária",
    benefits: [
      {
        titulo: "Análise estruturada de editais",
        descricao: "Transforme dezenas de páginas de edital em um checklist claro por disciplina e assunto.",
      },
      {
        titulo: "Personalização real do cronograma",
        descricao: "Distribuição inteligente das matérias de acordo com seu tempo disponível e data da prova.",
      },
      {
        titulo: "Explicações didáticas 24 horas",
        descricao: "Travou em Direito Administrativo, Raciocínio Lógico ou Português? Peça explicação passo a passo.",
      },
      {
        titulo: "Geração de materiais sob medida",
        descricao: "Crie resumos pedagógicos, Mapas Mentais, Flashcards e Resumos em Áudio alinhados ao seu concurso.",
      },
      {
        titulo: "Raio-X da Banca e identificação de padrões",
        descricao: "Quando há base de provas analisadas, visualize estilos de cobrança e armadilhas recorrentes.",
      },
      {
        titulo: "Correção detalhada de redação",
        descricao: "Receba avaliação critério a critério (0 a 100) com pontos fortes, melhorias e sugestão de reescrita.",
      },
    ],
    stepsTitle: "Como a IA trabalha a seu favor desde o dia 1",
    steps: [
      {
        numero: "01",
        titulo: "Você informa seu edital e sua rotina",
        descricao: "Suba o PDF do edital ou escolha um concurso disponível e informe suas horas diárias.",
      },
      {
        numero: "02",
        titulo: "A plataforma estrutura todo o ecossistema",
        descricao: "Cronograma, tópicos prioritários, questões, revisões e tutor ficam sincronizados ao seu cargo.",
      },
      {
        numero: "03",
        titulo: "A IA adapta conforme seu desempenho",
        descricao: "Seus acertos e erros mostram onde acelerar e onde reforçar até o dia da prova.",
      },
    ],
    faqs: [
      {
        pergunta: "Qual inteligência artificial o Olivio AI utiliza?",
        resposta: "O Olivio AI utiliza modelos Gemini por meio da API oficial do Google AI Studio, integrados a um fluxo pedagógico desenhado para concursos públicos brasileiros.",
      },
      {
        pergunta: "Preciso saber usar prompts ou entender de tecnologia?",
        resposta: "Não. Toda a interface foi pensada para ser direta: você clica em enviar edital, gerar cronograma, resolver questões ou tirar dúvida em linguagem natural.",
      },
      {
        pergunta: "A IA inventa leis ou informações fora do meu material?",
        resposta: "Nosso Tutor Virtual prioriza os documentos, leis e editais vinculados ao seu estudo, indicando a base utilizada nas respostas.",
      },
    ],
    finalCta: {
      kicker: "Estude com método e tecnologia",
      title: "Coloque a inteligência artificial para trabalhar pela sua aprovação.",
      subtitle: "Comece agora seu teste gratuito de 7 dias sem cartão de crédito.",
      buttonLabel: "Estude com inteligência artificial",
      buttonHref: "/register?origem=ia-final",
    },
    relatedLinks: [
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Veja como o edital vira cronograma automático." },
      { label: "Redação para Concursos", href: "/redacao-para-concursos", description: "Conheça a correção discursiva assistida por IA." },
      { label: "Experimente Grátis", href: "/teste-gratis", description: "Teste todas as ferramentas por 7 dias sem cartão." },
    ],
  },

  "plano-de-estudos": {
    slug: "plano-de-estudos",
    canonicalPath: "/plano-de-estudos",
    category: "ferramenta",
    breadcrumbParent: { label: "Ferramentas", href: "/#ecossistema" },
    seo: {
      title: "Plano de Estudos e Edital Verticalizado Automático para Concursos",
      description:
        "Transforme o PDF do seu edital em um Edital Verticalizado e cronograma de estudos personalizado. Organize disciplinas, metas diárias e revisões programadas.",
      keywords: [
        "plano de estudos concurso",
        "edital verticalizado automatico",
        "cronograma de estudos concurso",
        "organizar estudos concurso",
      ],
    },
    kicker: "Organização estratégica • Edital Verticalizado + Cronograma",
    h1: "Transforme seu edital em um",
    h1Accent: "plano de estudos executável.",
    subtitle:
      "Chega de perder fins de semana montando planilhas que ficam desatualizadas na primeira semana. Envie o PDF do edital e receba seu Edital Verticalizado com cronograma adaptado ao seu tempo.",
    primaryCtaLabel: "Organize seus estudos agora",
    primaryCtaHref: "/register?origem=plano-de-estudos",
    secondaryCtaLabel: "Experimentar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Edital Verticalizado automático",
      "Adaptado às suas horas livres",
      "Revisões já programadas",
    ],
    moduleIcon: "cronograma",
    preview: {
      eyebrow: "Do PDF bruto à rotina diária clara",
      title: "Saiba exatamente o que estudar hoje, amanhã e na semana da prova",
      subtitle: "Disciplinas distribuídas por peso, prazo e nível de domínio.",
      items: [
        {
          title: "Edital Verticalizado vivo",
          detail: "Todos os tópicos extraídos do PDF com barra de progresso real por disciplina.",
          tag: "Checklist completo",
        },
        {
          title: "Cronograma adaptado ao seu ritmo",
          detail: "Estuda 2h por dia trabalhando ou 6h em dedicação integral? A grade se ajusta a você.",
          tag: "Rotina realista",
        },
        {
          title: "Sessões guiadas + revisões na agenda",
          detail: "Cada bloco indica teoria, questões e revisões para você sentar e executar sem travar.",
          tag: "Zero procrastinação",
        },
      ],
      metrics: [
        { label: "Edital Verticalizado", value: "Automático", highlight: true },
        { label: "Recálculo de metas", value: "Dinâmico" },
        { label: "Controle de domínio", value: "Por tópico" },
      ],
    },
    problemsTitle: "Por que a maioria dos concurseiros abandona o cronograma",
    problemsSubtitle: "Planilhas estáticas não acompanham imprevistos, atrasos nem o avanço real nas matérias.",
    problemsSolutions: [
      {
        problema: "Passar dias tentando entender e verticalizar um edital gigante antes de estudar.",
        solucao: "Faça upload do PDF e deixe o Olivio AI estruturar cargos, disciplinas e tópicos automaticamente.",
      },
      {
        problema: "Sentar para estudar e perder 30 minutos decidindo qual matéria abrir hoje.",
        solucao: "Sua agenda diária já chega pronta, priorizando o que tem maior peso e urgência.",
      },
      {
        problema: "Atrasar um dia por causa do trabalho e sentir que o planejamento inteiro quebrou.",
        solucao: "Reorganize seu ritmo dentro da plataforma mantendo o controle de cada tópico do edital.",
      },
    ],
    benefitsTitle: "O que o Plano de Estudos do Olivio AI entrega",
    benefits: [
      {
        titulo: "Distribuição equilibrada das disciplinas",
        descricao: "Combine matérias básicas e específicas em ciclos inteligentes sem sobrecarregar um único tema.",
      },
      {
        titulo: "Priorização orientada ao edital",
        descricao: "Foque primeiro nos assuntos centrais e acompanhe o percentual concluído do edital.",
      },
      {
        titulo: "Personalização por carga horária",
        descricao: "Configure dias da semana e horas disponíveis de acordo com sua realidade.",
      },
      {
        titulo: "Revisões integradas à rotina",
        descricao: "Combine estudo de novos tópicos com revisões programadas e flashcards.",
      },
      {
        titulo: "Acompanhamento de metas diárias",
        descricao: "Marque sessões concluídas e visualize sua constância ao longo das semanas.",
      },
      {
        titulo: "Múltiplos editais conforme seu plano",
        descricao: "Gerencie 1 edital no Trimestral, até 3 no Semestral ou editais ilimitados no Anual.",
      },
    ],
    stepsTitle: "Como montar seu plano em minutos",
    steps: [
      {
        numero: "01",
        titulo: "Importe o PDF do seu edital",
        descricao: "Suba o arquivo oficial do concurso ou escolha um certame já estruturado.",
      },
      {
        numero: "02",
        titulo: "Informe sua disponibilidade semanal",
        descricao: "Defina quantas horas por dia pode dedicar e a data prevista da prova.",
      },
      {
        numero: "03",
        titulo: "Execute e acompanhe seu domínio",
        descricao: "Siga a agenda diária, resolva questões do tópico e veja sua evolução no edital.",
      },
    ],
    faqs: [
      {
        pergunta: "Consigo usar mesmo tendo apenas 1 ou 2 horas livres por dia?",
        resposta: "Sim. O cronograma respeita exatamente a carga horária que você informa, organizando blocos objetivos para quem trabalha ou estuda.",
      },
      {
        pergunta: "O Edital Verticalizado é gerado a partir do PDF do meu concurso?",
        resposta: "Sim. Você pode enviar o PDF oficial do edital e a plataforma organiza as disciplinas e tópicos para acompanhamento.",
      },
      {
        pergunta: "Posso editar ou ajustar meu plano depois de criado?",
        resposta: "Sim. Você pode ajustar sua disponibilidade, acompanhar tópicos já dominados e evoluir conforme seu ritmo.",
      },
    ],
    finalCta: {
      kicker: "Chega de estudar sem direção",
      title: "Organize seu edital inteiro em minutos e foque em executar.",
      subtitle: "Crie sua conta gratuita por 7 dias sem cartão e gere seu plano de estudos agora.",
      buttonLabel: "Organize seus estudos agora",
      buttonHref: "/register?origem=plano-final",
    },
    relatedLinks: [
      { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", description: "Garanta que você não esqueça o que estudou no plano." },
      { label: "Questões de Concursos", href: "/questoes-de-concursos", description: "Pratique cada tópico do seu edital com comentários." },
      { label: "Planos e Preços", href: "/planos", description: "Veja quantos editais simultâneos cada plano libera." },
    ],
  },

  "flashcards-para-concursos": {
    slug: "flashcards-para-concursos",
    canonicalPath: "/flashcards-para-concursos",
    category: "ferramenta",
    breadcrumbParent: { label: "Ferramentas", href: "/#ecossistema" },
    seo: {
      title: "Flashcards Inteligentes com Repetição Espaçada para Concursos",
      description:
        "Memorize leis, prazos, jurisprudência e regras de concursos com Flashcards de repetição espaçada. Crie cartões a partir de questões erradas e do Vade Mecum.",
      keywords: [
        "flashcards para concursos",
        "flashcards concursos",
        "repeticao espacada concurso",
        "memorizacao ativa concursos",
      ],
    },
    kicker: "Memorização ativa • Repetição espaçada",
    h1: "Revise no momento certo e",
    h1Accent: "memorize até o dia da prova.",
    subtitle:
      "Os Flashcards do Olivio AI agendam automaticamente suas revisões conforme o seu nível de facilidade em cada cartão, para você reter prazos, leis e exceções sem reler tudo do zero.",
    primaryCtaLabel: "Comece a revisar com flashcards",
    primaryCtaHref: "/register?origem=flashcards",
    secondaryCtaLabel: "Testar 7 dias grátis",
    secondaryCtaHref: "/teste-gratis",
    trustBadges: [
      "Repetição espaçada automática",
      "Crie cartões a partir de erros",
      "Integrado ao Vade Mecum",
    ],
    moduleIcon: "flashcards",
    preview: {
      eyebrow: "Exemplo prático de revisão ativa",
      title: "Menos releitura passiva, mais retenção de longo prazo",
      subtitle: "Cada cartão mede o que você domina e o que precisa voltar antes.",
      items: [
        {
          title: "Frente: Qual o prazo do recurso administrativo na Lei 9.784/99?",
          detail: "Verso: Em regra, 10 dias, contados a partir da ciência ou divulgação oficial da decisão (Art. 59).",
          tag: "Direito Administrativo",
        },
        {
          title: "Frente: Quando a crase é facultativa?",
          detail: "Verso: Antes de pronome possessivo feminino singular, nome próprio feminino e após a preposição 'até'.",
          tag: "Língua Portuguesa",
        },
        {
          title: "Agendamento inteligente em 4 botões",
          detail: "Você avalia se errou, achou difícil, bom ou fácil — o sistema define a próxima data ideal.",
          tag: "Revisão automática",
        },
      ],
      metrics: [
        { label: "Método", value: "Repetição espaçada", highlight: true },
        { label: "Origem", value: "Erros + Vade Mecum" },
        { label: "Ritmo", value: "10–15 min/dia" },
      ],
    },
    problemsTitle: "O problema da curva do esquecimento nos concursos",
    problemsSubtitle: "Estudar uma matéria em janeiro e só revisá-la em maio faz você perder quase tudo.",
    problemsSolutions: [
      {
        problema: "Esquecer prazos, exceções e artigos literais estudados semanas atrás.",
        solucao: "A repetição espaçada traz o cartão de volta exatamente antes de você esquecer.",
      },
      {
        problema: "Perder horas configurando aplicativos externos desconectados do seu edital.",
        solucao: "Os flashcards já vivem dentro do Olivio AI, integrados ao seu Caderno de Erros e Vade Mecum.",
      },
      {
        problema: "Revisar o que já sabe e deixar de lado justamente o que ainda confunde.",
        solucao: "Cartões difíceis aparecem com mais frequência; cartões dominados recebem intervalos maiores.",
      },
    ],
    benefitsTitle: "Por que revisar com os Flashcards do Olivio AI",
    benefits: [
      {
        titulo: "Revisões agendadas automaticamente",
        descricao: "Sem planilhas manuais de 24h/7d/30d: o sistema calcula a revisão certa para cada cartão.",
      },
      {
        titulo: "Criação a partir do Caderno de Erros",
        descricao: "Transforme questões erradas em flashcards objetivos em poucos segundos.",
      },
      {
        titulo: "Integração com o Vade Mecum",
        descricao: "Converta artigos importantes da Vade Mecum diretamente em cartões de memorização.",
      },
      {
        titulo: "Organização por disciplina e concurso",
        descricao: "Mantenha seus baralhos limpos e alinhados às matérias do seu edital.",
      },
      {
        titulo: "Estude em qualquer intervalo do dia",
        descricao: "Revise 15 ou 20 cartões pelo celular no transporte, no intervalo ou antes de dormir.",
      },
      {
        titulo: "Combinação ideal com questões",
        descricao: "Memorize a base teórica com flashcards e valide a aplicação prática nas questões comentadas.",
      },
    ],
    stepsTitle: "Como funciona sua rotina de flashcards",
    steps: [
      {
        numero: "01",
        titulo: "Crie ou gere seus cartões",
        descricao: "Adicione seus próprios cartões ou converta erros de questões e artigos de lei.",
      },
      {
        numero: "02",
        titulo: "Responda ativamente antes de virar",
        descricao: "Force a memória ativa e compare sua resposta com o verso do cartão.",
      },
      {
        numero: "03",
        titulo: "Avalie a dificuldade e deixe o sistema agendar",
        descricao: "O Olivio AI programa a próxima revisão no intervalo ideal para fixação duradoura.",
      },
    ],
    faqs: [
      {
        pergunta: "Preciso configurar intervalos de revisão manualmente?",
        resposta: "Não. Basta indicar quão fácil ou difícil foi lembrar a resposta e o Olivio AI agenda automaticamente a data ideal da próxima revisão.",
      },
      {
        pergunta: "Posso criar flashcards a partir das questões que erro?",
        resposta: "Sim. O Caderno de Erros e o Vade Mecum se integram diretamente aos Flashcards para acelerar sua revisão.",
      },
      {
        pergunta: "Os Flashcards estão disponíveis em todos os planos?",
        resposta: "Sim! Você já pode usar os Flashcards no teste gratuito de 7 dias e em todos os planos (Trimestral, Semestral e Anual).",
      },
    ],
    finalCta: {
      kicker: "Retenção de longo prazo",
      title: "Pare de esquecer o que você já se esforçou para aprender.",
      subtitle: "Comece seus 7 dias gratuitos sem cartão e monte sua rotina de revisão inteligente hoje.",
      buttonLabel: "Comece a revisar com flashcards",
      buttonHref: "/register?origem=flashcards-final",
    },
    relatedLinks: [
      { label: "Questões de Concursos", href: "/questoes-de-concursos", description: "Transforme erros de questões em flashcards." },
      { label: "Plano de Estudos", href: "/plano-de-estudos", description: "Encaixe suas revisões no cronograma diário." },
      { label: "Experimente Grátis", href: "/teste-gratis", description: "Teste a plataforma completa por 7 dias sem cartão." },
    ],
  },

  "redacao-para-concursos": {
    slug: "redacao-para-concursos",
    canonicalPath: "/redacao-para-concursos",
    category: "ferramenta",
    breadcrumbParent: { label: "Ferramentas", href: "/#ecossistema" },
    seo: {
      title: "Redação para Concursos — Correção Detalhada com IA por Critérios",
      description:
        "Treine provas discursivas e redações de concursos com sugestão de temas por banca e correção detalhada de 0 a 100 pontos critério a critério.",
      keywords: [
        "redacao para concursos",
        "correcao de redacao ia concurso",
        "prova discursiva concurso",
        "treinar redacao concurso",
      ],
    },
    kicker: "Provas discursivas • Correção critério a critério",
    h1: "Aperfeiçoe sua redação para",
    h1Accent: "garantir pontos decisivos na discursiva.",
    subtitle:
      "Pratique com temas aderentes à sua banca, escreva na folha estruturada com contagem de palavras e linhas estimadas, e receba correção detalhada de 0 a 100 pontos com sugestões práticas de reescrita.",
    primaryCtaLabel: "Melhore sua redação",
    primaryCtaHref: "/register?origem=redacao",
    secondaryCtaLabel: "Ver planos com correções IA",
    secondaryCtaHref: "/planos",
    trustBadges: [
      "Nota de 0 a 100 por critérios",
      "Sugestão de temas por banca",
      "Pontos fortes, melhorias e reescrita",
    ],
    moduleIcon: "redacoes",
    preview: {
      eyebrow: "Laboratório de Redação IA",
      title: "Avaliação técnica nos 4 pilares cobrados em concursos",
      subtitle: "Receba retorno imediato para corrigir falhas antes da prova oficial.",
      items: [
        {
          title: "1. Domínio do Tema & Fundamentação",
          detail: "Avalia pertinência ao recorte proposto, repertório técnico e atendimento aos tópicos do comando.",
          tag: "Critério oficial",
        },
        {
          title: "2. Estrutura Dissertativa & Progressão",
          detail: "Analisa introdução, desenvolvimento argumentativo, encadeamento lógico e conclusão.",
          tag: "Critério oficial",
        },
        {
          title: "3. Coesão, Coerência e Norma Culta",
          detail: "Identifica problemas gramaticais, conectivos, clareza e entrega sugestão de trecho reescrito.",
          tag: "Orientações práticas",
        },
      ],
      metrics: [
        { label: "Escala de avaliação", value: "0 a 100 pts", highlight: true },
        { label: "Critérios avaliados", value: "4 pilares" },
        { label: "Histórico", value: "Salvo na conta" },
      ],
    },
    problemsTitle: "Por que a prova discursiva elimina candidatos bem colocados na objetiva",
    problemsSubtitle: "Deixar a redação para as últimas semanas ou escrever sem correção técnica trava sua evolução.",
    problemsSolutions: [
      {
        problema: "Não saber quais temas têm a cara da sua banca (Cebraspe, FGV, FCC, VUNESP, AOCP, IBFC).",
        solucao: "Use o gerador de temas por banca e área para treinar comandos realistas.",
      },
      {
        problema: "Pagar caro por correções avulsas e esperar dias para receber o retorno.",
        solucao: "Receba avaliação estruturada em segundos com nota por critério e pontos exatos de melhoria.",
      },
      {
        problema: "Receber comentários vagos sem saber como melhorar um parágrafo na prática.",
        solucao: "Veja seus pontos fortes, falhas específicas e exemplo de reescrita para elevar o nível do texto.",
      },
    ],
    benefitsTitle: "Recursos reais do Laboratório de Redação do Olivio AI",
    benefits: [
      {
        titulo: "Sugestão de temas por banca e área",
        descricao: "Gere propostas com comando e aspectos obrigatórios no estilo das principais bancas.",
      },
      {
        titulo: "Contagem de palavras e linhas estimadas",
        descricao: "Controle o tamanho do texto em tempo real para respeitar o limite da folha definitiva.",
      },
      {
        titulo: "Nota detalhada de 0 a 100",
        descricao: "Pontuação clara em Domínio do Tema, Estrutura, Coesão/Coerência e Norma Culta.",
      },
      {
        titulo: "Diagnóstico de pontos fortes e ajustes",
        descricao: "Saiba exatamente o que manter e o que corrigir já na próxima redação.",
      },
      {
        titulo: "Trecho reescrito como referência",
        descricao: "Compare seu parágrafo com uma versão aprimorada para acelerar o aprendizado.",
      },
      {
        titulo: "Histórico completo de evolução",
        descricao: "Acompanhe todas as redações enviadas e observe o crescimento da sua nota ao longo do tempo.",
      },
    ],
    stepsTitle: "Como funciona a correção no Olivio AI",
    steps: [
      {
        numero: "01",
        titulo: "Escolha a banca e o tema",
        descricao: "Selecione sua banca (Cebraspe, FGV, FCC, VUNESP, AOCP, IBFC ou Geral) e gere ou digite um tema.",
      },
      {
        numero: "02",
        titulo: "Escreva sua redação",
        descricao: "Desenvolva o texto acompanhando contagem de palavras e linhas estimadas.",
      },
      {
        numero: "03",
        titulo: "Receba a correção completa",
        descricao: "Analise sua nota por critério, os pontos de melhoria e o trecho reescrito.",
      },
    ],
    faqs: [
      {
        pergunta: "Quantas correções de redação cada plano inclui?",
        resposta: "O Plano Trimestral inclui 2 correções por mês, o Plano Semestral inclui 8 correções por mês e o Plano Anual oferece correções ilimitadas.",
      },
      {
        pergunta: "Quais critérios são avaliados na correção?",
        resposta: "Avaliamos 4 pilares fundamentais: Domínio do Tema & Fundamentação, Estrutura & Progressão, Coesão & Coerência e Norma Culta & Gramática, totalizando de 0 a 100 pontos.",
      },
      {
        pergunta: "Posso treinar temas próprios de provas anteriores?",
        resposta: "Sim. Você pode tanto gerar sugestões de temas pela plataforma quanto inserir o tema exato de uma prova anterior ou edital.",
      },
    ],
    finalCta: {
      kicker: "Diferencial competitivo na discursiva",
      title: "Transforme a redação no seu maior salto de classificação.",
      subtitle: "Comece seus 7 dias gratuitos sem cartão e teste o Laboratório de Redação IA agora.",
      buttonLabel: "Melhore sua redação",
      buttonHref: "/register?origem=redacao-final",
    },
    relatedLinks: [
      { label: "Planos e Preços", href: "/planos", description: "Compare as cotas de correção de redação por plano." },
      { label: "Inteligência Artificial", href: "/inteligencia-artificial", description: "Conheça toda a tecnologia IA da plataforma." },
      { label: "Simulados Inteligentes", href: "/simulados-inteligentes", description: "Combine preparo discursivo com simulados objetivos." },
    ],
  },
};
