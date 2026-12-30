export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  list?: string[];
  afterList?: string[];
  subsections?: Array<{
    id: string;
    heading: string;
    paragraphs?: string[];
    list?: string[];
    afterList?: string[];
  }>;
}

export interface LegalDocumentData {
  docType: "terms_of_use" | "privacy_policy" | "cancellation_refund";
  identifier?: string;
  status?: "draft" | "active" | "archived" | "institutional_draft";
  title: string;
  version: string;
  publishedAt: string;
  updatedAt: string;
  banner?: string;
  intro: string[];
  sections: LegalSection[];
  closingNote: string;
}

export const TERMS_OF_USE_DOC: LegalDocumentData = {
  docType: "terms_of_use",
  title: "TERMOS DE USO — OLÍVIO AI",
  version: "1.0",
  publishedAt: "5 de dezembro de 2026",
  updatedAt: "5 de dezembro de 2026",
  intro: [
    "Seja bem-vindo ao Olívio AI!",
    "Estes Termos de Uso estabelecem as condições de acesso e utilização da plataforma Olívio AI, disponível em https://olivio.com.br.",
    "Ao criar uma conta e utilizar nossos serviços, você declara estar ciente destes Termos de Uso e da nossa Política de Privacidade.",
  ],
  sections: [
    {
      id: "sobre",
      heading: "1. Sobre o Olívio AI",
      paragraphs: [
        "O Olívio AI é uma plataforma digital de tecnologia educacional que utiliza inteligência artificial para auxiliar estudantes e candidatos na preparação para concursos públicos, processos seletivos e outras avaliações.",
        "A plataforma disponibiliza ferramentas de aprendizagem, organização dos estudos, análise de editais, geração de questões, simulados, flashcards, acompanhamento de desempenho e outros recursos educacionais, conforme as funcionalidades disponíveis e o plano contratado.",
        "O Olívio AI é uma iniciativa independente, sem vínculo institucional com bancas examinadoras, órgãos públicos ou entidades organizadoras de concursos, salvo quando expressamente informado.",
      ],
    },
    {
      id: "cadastro",
      heading: "2. Cadastro e conta de usuário",
      paragraphs: [
        "Para utilizar determinadas funcionalidades, o usuário deverá criar uma conta e fornecer informações verdadeiras, completas e atualizadas.",
        "O usuário é responsável por:",
      ],
      list: [
        "Manter suas credenciais de acesso em segurança;",
        "Não compartilhar indevidamente sua conta com terceiros;",
        "Atualizar suas informações cadastrais;",
        "Comunicar imediatamente qualquer suspeita de acesso não autorizado;",
        "Utilizar a plataforma de acordo com estes Termos e com a legislação vigente.",
      ],
      afterList: [
        "As contas são pessoais e intransferíveis, salvo quando expressamente autorizada outra modalidade de utilização.",
        "A contratação de planos pagos é destinada a pessoas maiores de 18 anos ou legalmente capazes. O acesso de menores de idade, quando permitido, deverá observar as autorizações e medidas de proteção exigidas pela legislação aplicável.",
      ],
    },
    {
      id: "inteligencia-artificial",
      heading: "3. Utilização da inteligência artificial",
      paragraphs: [
        "O Olívio AI utiliza tecnologias de inteligência artificial para analisar informações, produzir conteúdos educacionais, identificar padrões de provas, elaborar estratégias de estudo e oferecer recomendações personalizadas.",
        "O usuário reconhece que conteúdos gerados por inteligência artificial podem apresentar erros, imprecisões, interpretações inadequadas, informações desatualizadas ou referências incorretas.",
        "Embora sejam empregados esforços para melhorar continuamente a qualidade e a confiabilidade das informações, não é possível garantir a exatidão absoluta de todos os conteúdos gerados.",
        "Recomenda-se que informações relevantes sejam verificadas em fontes oficiais, especialmente:",
      ],
      list: [
        "Editais e suas retificações;",
        "Legislações e normas;",
        "Gabaritos oficiais;",
        "Datas de inscrição e realização de provas;",
        "Resultados de concursos;",
        "Requisitos de participação;",
        "Critérios de classificação e aprovação.",
      ],
      afterList: [
        "Em caso de divergência, prevalecem os documentos e comunicados oficiais publicados pelos órgãos responsáveis.",
        "As análises de tendências, padrões de bancas e probabilidades de incidência de conteúdos possuem caráter estimativo e educacional, não representando garantia de que determinado assunto ou questão será cobrado em uma prova futura.",
      ],
    },
    {
      id: "finalidade-educacional",
      heading: "4. Finalidade educacional e ausência de garantia de aprovação",
      paragraphs: [
        "O Olívio AI constitui uma ferramenta de apoio à aprendizagem e à preparação para concursos.",
        "A utilização da plataforma não garante:",
      ],
      list: [
        "Aprovação em concursos públicos;",
        "Classificação em determinada posição;",
        "Nomeação ou posse em cargo público;",
        "Obtenção de notas específicas;",
        "Acerto integral de questões;",
        "Correspondência exata entre simulados e provas oficiais.",
      ],
      afterList: [
        "O desempenho do candidato depende de diversos fatores, incluindo dedicação, preparação individual, conhecimentos prévios, condições pessoais e critérios estabelecidos pelas organizadoras dos certames.",
        "Essa disposição não exclui a responsabilidade do Olívio AI pela adequada prestação dos serviços contratados.",
      ],
    },
    {
      id: "planos-pagamentos",
      heading: "5. Planos, assinaturas e pagamentos",
      paragraphs: [
        "O Olívio AI poderá oferecer funcionalidades gratuitas e planos pagos, com diferentes períodos de vigência, benefícios, recursos e limites de utilização.",
        "As condições comerciais, preços, formas de pagamento, periodicidade das cobranças e funcionalidades integrantes de cada plano serão apresentadas antes da conclusão da contratação.",
        "Nos planos com renovação automática, o usuário será informado previamente sobre a recorrência das cobranças e poderá solicitar seu cancelamento pelos canais disponibilizados.",
        "O processamento dos pagamentos poderá ser realizado por empresas especializadas, responsáveis pela operacionalização das respectivas transações financeiras.",
        "Alterações de preços serão comunicadas previamente e não afetarão retroativamente os períodos já contratados e pagos.",
        "Promoções e descontos poderão possuir condições e períodos específicos, devidamente informados no momento da oferta.",
      ],
    },
    {
      id: "cancelamento-arrependimento",
      heading: "6. Cancelamento e direito de arrependimento",
      paragraphs: [
        "O usuário poderá solicitar o cancelamento da assinatura por meio das funcionalidades disponíveis em sua conta ou pelos canais oficiais de atendimento.",
        "O cancelamento de uma assinatura recorrente impedirá novas renovações, observadas as condições do plano contratado e a legislação aplicável.",
        "Em contratações realizadas pela internet, o consumidor poderá exercer o direito de arrependimento no prazo legal de sete dias, contado da contratação ou do recebimento do serviço, conforme aplicável, nos termos do artigo 49 do Código de Defesa do Consumidor.",
        "Nessa hipótese, os valores pagos serão integralmente restituídos, sem imposição de multas ou penalidades.",
        "Após o prazo legal de arrependimento, eventuais restituições observarão as condições contratuais previamente informadas e os direitos assegurados pela legislação de defesa do consumidor.",
        "Nenhuma disposição destes Termos restringe os direitos legalmente assegurados ao consumidor em casos de falha na prestação dos serviços.",
      ],
    },
    {
      id: "uso-adequado",
      heading: "7. Utilização adequada da plataforma",
      paragraphs: ["É proibido utilizar o Olívio AI para:"],
      list: [
        "Praticar atividades ilícitas, fraudulentas ou abusivas;",
        "Compartilhar ou comercializar credenciais de acesso;",
        "Tentar acessar contas, bancos de dados ou áreas restritas sem autorização;",
        "Explorar vulnerabilidades ou comprometer a segurança da plataforma;",
        "Realizar extração automatizada não autorizada de conteúdos e informações;",
        "Reproduzir ou comercializar indevidamente conteúdos protegidos;",
        "Inserir arquivos maliciosos, códigos ou programas destinados a causar danos;",
        "Burlar mecanismos de pagamento ou limites de utilização;",
        "Violar direitos de propriedade intelectual;",
        "Utilizar a inteligência artificial para produzir conteúdos ilegais, discriminatórios ou prejudiciais a terceiros;",
        "Utilizar a plataforma para obter vantagens ilícitas durante provas ou avaliações.",
      ],
      afterList: [
        "O descumprimento destas condições poderá resultar em medidas proporcionais, incluindo advertência, suspensão ou encerramento da conta, respeitados os direitos do usuário e a legislação aplicável.",
      ],
    },
    {
      id: "propriedade-intelectual",
      heading: "8. Propriedade intelectual",
      paragraphs: [
        "A marca Olívio AI, sua identidade visual, interfaces, códigos-fonte, metodologias, funcionalidades, sistemas e conteúdos autorais encontram-se protegidos pela legislação aplicável à propriedade intelectual.",
        "A contratação de uma assinatura concede ao usuário uma licença pessoal, limitada, não exclusiva e intransferível de utilização dos serviços disponibilizados.",
        "Essa licença não implica transferência de titularidade sobre a tecnologia, a marca ou os demais elementos protegidos da plataforma.",
        "Documentos oficiais, questões de concursos, legislações e outros materiais de terceiros permanecem sujeitos aos direitos de seus respectivos titulares e às condições legais de utilização.",
        "O usuário poderá utilizar os materiais disponibilizados para seus estudos pessoais, observadas eventuais restrições específicas e os direitos de terceiros.",
        "Os conteúdos inseridos pelo usuário permanecem sob sua titularidade ou de seus respectivos proprietários. Sua disponibilização à plataforma autoriza o tratamento necessário à execução das funcionalidades solicitadas, sem transferência automática de propriedade.",
      ],
    },
    {
      id: "disponibilidade",
      heading: "9. Disponibilidade e manutenção",
      paragraphs: [
        "O Olívio AI buscará manter seus serviços disponíveis de forma contínua e segura.",
        "Entretanto, poderão ocorrer interrupções temporárias decorrentes de:",
      ],
      list: [
        "Manutenções preventivas ou corretivas;",
        "Atualizações tecnológicas;",
        "Instabilidades em serviços de terceiros;",
        "Falhas de conectividade;",
        "Incidentes de segurança;",
        "Eventos externos que afetem a infraestrutura.",
      ],
      afterList: [
        "Sempre que possível, manutenções programadas que provoquem indisponibilidade relevante serão comunicadas previamente.",
        "Eventuais falhas serão tratadas de acordo com sua natureza, respeitando as obrigações contratuais e os direitos dos consumidores.",
      ],
    },
    {
      id: "terceiros",
      heading: "10. Serviços e conteúdos de terceiros",
      paragraphs: [
        "A plataforma poderá utilizar serviços de terceiros para processamento de inteligência artificial, pagamentos, autenticação, comunicação, infraestrutura tecnológica e acesso a fontes externas de informação.",
        "Links externos poderão estar sujeitos a condições de uso e políticas de privacidade próprias.",
        "A utilização desses serviços não afasta as responsabilidades legalmente atribuídas ao Olívio AI perante seus usuários.",
      ],
    },
    {
      id: "privacidade",
      heading: "11. Privacidade e proteção de dados",
      paragraphs: [
        "O tratamento de dados pessoais será realizado conforme a Política de Privacidade do Olívio AI e a Lei Geral de Proteção de Dados Pessoais — Lei nº 13.709/2018.",
        "O usuário não deverá inserir informações pessoais sensíveis, documentos confidenciais ou dados de terceiros sem autorização e necessidade legítima.",
      ],
    },
    {
      id: "suspensao-encerramento",
      heading: "12. Suspensão e encerramento da conta",
      paragraphs: [
        "O usuário poderá solicitar o encerramento de sua conta pelos canais oficiais de atendimento.",
        "O Olívio AI poderá suspender ou restringir contas em situações relacionadas a:",
      ],
      list: [
        "Fraudes;",
        "Violações destes Termos;",
        "Ameaças à segurança;",
        "Determinação judicial ou administrativa;",
        "Inadimplência, observadas as condições contratuais;",
        "Utilização comprovadamente abusiva dos serviços.",
      ],
      afterList: [
        "Sempre que possível e adequado, serão informados os motivos da medida adotada e disponibilizados meios de contestação.",
      ],
    },
    {
      id: "alteracoes",
      heading: "13. Alterações nos Termos de Uso",
      paragraphs: [
        "Estes Termos poderão ser atualizados para refletir mudanças na legislação, nas funcionalidades, nos serviços ou nas condições operacionais da plataforma.",
        "Alterações relevantes serão comunicadas por meios adequados, especialmente quando afetarem direitos e obrigações do usuário.",
        "As atualizações não poderão restringir retroativamente direitos adquiridos nem modificar unilateralmente as condições de períodos já contratados em prejuízo do consumidor.",
      ],
    },
    {
      id: "legislacao",
      heading: "14. Legislação aplicável",
      paragraphs: [
        "Estes Termos são regidos pela legislação brasileira, especialmente pelo Código de Defesa do Consumidor, pelo Marco Civil da Internet, pela Lei Geral de Proteção de Dados Pessoais e pelas demais normas aplicáveis.",
        "Eventuais controvérsias poderão ser solucionadas pelos canais de atendimento, pelos órgãos de proteção ao consumidor ou pelo Poder Judiciário, respeitado o direito do consumidor de utilizar o foro legalmente competente.",
      ],
    },
    {
      id: "atendimento-contato",
      heading: "15. Atendimento e contato",
      paragraphs: [
        "Para esclarecimentos, solicitações, reclamações, cancelamentos ou informações relacionadas a estes Termos de Uso, entre em contato:",
        "Olívio AI",
        "Site: https://olivio.com.br",
        "E-mail: suporte@olivio.com.br",
        "Identificação do fornecedor:",
        "Razão social: Olivio Pereira Ferreira",
        "CNPJ: 39.936.344/0001-42",
        "Endereço empresarial: Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa - PB",
      ],
    },
  ],
  closingNote: "Olívio AI — Tecnologia e inteligência artificial a serviço da sua preparação.",
};

export const PRIVACY_POLICY_DOC: LegalDocumentData = {
  docType: "privacy_policy",
  title: "POLÍTICA DE PRIVACIDADE — OLÍVIO AI",
  version: "1.0",
  publishedAt: "5 de dezembro de 2026",
  updatedAt: "5 de dezembro de 2026",
  intro: [
    "O Olívio AI valoriza a privacidade, a segurança e a transparência no tratamento dos dados pessoais de seus usuários.",
    "Esta Política de Privacidade apresenta como os dados pessoais poderão ser coletados, utilizados, armazenados, compartilhados e protegidos durante a utilização da plataforma disponível em https://olivio.com.br.",
    "Nosso compromisso é tratar os dados pessoais de forma responsável, em conformidade com a Lei Geral de Proteção de Dados Pessoais — LGPD (Lei nº 13.709/2018), com o Marco Civil da Internet (Lei nº 12.965/2014) e com as demais normas aplicáveis.",
  ],
  sections: [
    {
      id: "controlador",
      heading: "1. Controlador dos dados pessoais",
      paragraphs: [
        "O responsável pelas decisões relacionadas ao tratamento dos dados pessoais no âmbito da plataforma Olívio AI é:",
        "Nome comercial: Olívio AI.",
        "Razão social: Olivio Pereira Ferreira",
        "CNPJ: 39.936.344/0001-42",
        "Endereço empresarial: Rua Ernestina Monteiro Pordeus, 113 Manaíra João Pessoa PB",
        "Site: https://olivio.com.br.",
        "Canal de privacidade: suporte@olivio.com.br",
      ],
    },
    {
      id: "dados-coletados",
      heading: "2. Dados pessoais coletados",
      paragraphs: [
        "A coleta de dados pessoais poderá variar conforme as funcionalidades utilizadas pelo usuário e os serviços contratados.",
      ],
      subsections: [
        {
          id: "dados-cadastrais",
          heading: "2.1. Dados cadastrais",
          paragraphs: ["Poderemos coletar:"],
          list: [
            "Nome completo;",
            "Endereço de e-mail;",
            "Número de telefone, quando informado;",
            "Informações de autenticação;",
            "Fotografia de perfil, quando disponibilizada;",
            "CPF, quando necessário para fins fiscais, contratuais ou financeiros;",
            "Informações relacionadas ao plano contratado.",
          ],
        },
        {
          id: "dados-educacionais",
          heading: "2.2. Dados educacionais e de aprendizagem",
          paragraphs: ["Para oferecer experiências de estudo personalizadas, poderemos tratar:"],
          list: [
            "Concursos de interesse;",
            "Disciplinas e conteúdos estudados;",
            "Preferências de aprendizagem;",
            "Objetivos educacionais;",
            "Disponibilidade de horários;",
            "Histórico de estudos;",
            "Respostas a questões;",
            "Resultados de simulados;",
            "Desempenho por disciplina;",
            "Histórico de revisões;",
            "Interações com flashcards;",
            "Planos e metas de estudo;",
            "Indicadores de evolução educacional.",
          ],
          afterList: [
            "Essas informações permitem adaptar os recursos da plataforma às necessidades e aos objetivos de cada usuário.",
          ],
        },
        {
          id: "dados-ia",
          heading: "2.3. Dados de interação com inteligência artificial",
          paragraphs: [
            "Durante a utilização das ferramentas de inteligência artificial, poderão ser tratados:",
          ],
          list: [
            "Perguntas e comandos enviados;",
            "Conversas com assistentes virtuais;",
            "Arquivos e documentos fornecidos pelo usuário;",
            "Solicitações de análise;",
            "Respostas geradas;",
            "Preferências de configuração;",
            "Informações necessárias à contextualização das interações.",
          ],
          afterList: [
            "Recomendamos que os usuários não incluam informações confidenciais, dados pessoais sensíveis ou informações de terceiros sem necessidade ou autorização adequada.",
          ],
        },
        {
          id: "dados-tecnicos",
          heading: "2.4. Dados técnicos e de navegação",
          paragraphs: [
            "Poderemos coletar informações técnicas necessárias ao funcionamento, à segurança e à melhoria da plataforma, tais como:",
          ],
          list: [
            "Endereço IP;",
            "Tipo de navegador;",
            "Sistema operacional;",
            "Informações sobre o dispositivo utilizado;",
            "Data e horário de acesso;",
            "Registros de autenticação;",
            "Páginas e funcionalidades acessadas;",
            "Informações sobre erros e falhas;",
            "Identificadores de sessão;",
            "Cookies e tecnologias semelhantes.",
          ],
        },
        {
          id: "dados-financeiros",
          heading: "2.5. Dados financeiros e de pagamento",
          paragraphs: ["Na contratação de serviços pagos, poderão ser tratados dados relacionados:"],
          list: [
            "Ao plano contratado;",
            "Ao valor da contratação;",
            "À situação do pagamento;",
            "À identificação da transação;",
            "Ao histórico de cobranças;",
            "À renovação ou ao cancelamento da assinatura;",
            "À emissão de documentos fiscais.",
          ],
          afterList: [
            "Os pagamentos poderão ser processados por prestadores especializados, sujeitos às suas próprias políticas de segurança e privacidade.",
            "O Olívio AI não deverá solicitar senhas bancárias, códigos de segurança ou outras credenciais financeiras por canais informais de atendimento.",
          ],
        },
      ],
    },
    {
      id: "finalidades",
      heading: "3. Finalidades do tratamento dos dados",
      paragraphs: ["Os dados pessoais poderão ser utilizados para:"],
      list: [
        "Criar e administrar contas de usuários;",
        "Realizar autenticação e controle de acesso;",
        "Disponibilizar funcionalidades contratadas;",
        "Personalizar a experiência educacional;",
        "Elaborar planos de estudo;",
        "Recomendar conteúdos e atividades;",
        "Acompanhar o progresso de aprendizagem;",
        "Gerar questões, simulados e materiais educacionais;",
        "Processar assinaturas e pagamentos;",
        "Emitir documentos fiscais;",
        "Realizar atendimento e suporte técnico;",
        "Enviar comunicações operacionais;",
        "Informar sobre concursos, editais e atualizações;",
        "Melhorar o desempenho e a experiência de utilização da plataforma;",
        "Identificar e corrigir falhas;",
        "Prevenir fraudes e acessos indevidos;",
        "Proteger a infraestrutura tecnológica;",
        "Cumprir obrigações legais e regulatórias;",
        "Exercer regularmente direitos em processos administrativos, judiciais ou arbitrais.",
      ],
      afterList: [
        "Os dados serão tratados de acordo com as finalidades informadas e limitados ao que for necessário para sua realização.",
      ],
    },
    {
      id: "bases-legais",
      heading: "4. Bases legais para o tratamento",
      paragraphs: [
        "O tratamento dos dados pessoais será fundamentado nas hipóteses previstas na LGPD, conforme a natureza e a finalidade de cada operação.",
        "As principais bases legais utilizadas poderão incluir:",
      ],
      subsections: [
        {
          id: "base-contrato",
          heading: "Execução de contrato",
          paragraphs: [
            "Para disponibilizar serviços contratados, administrar contas, oferecer funcionalidades educacionais e processar assinaturas.",
          ],
        },
        {
          id: "base-obrigacao-legal",
          heading: "Cumprimento de obrigação legal ou regulatória",
          paragraphs: [
            "Para atender exigências fiscais, contábeis, administrativas e de conservação obrigatória de informações.",
          ],
        },
        {
          id: "base-legitimo-interesse",
          heading: "Legítimo interesse",
          paragraphs: [
            "Para atividades como segurança da plataforma, prevenção de fraudes, melhoria dos serviços e outras finalidades legítimas, desde que respeitados os direitos e as expectativas dos titulares.",
          ],
        },
        {
          id: "base-consentimento",
          heading: "Consentimento",
          paragraphs: [
            "Quando necessário, para determinadas comunicações promocionais, cookies não essenciais ou outras atividades específicas que dependam de autorização do titular.",
          ],
        },
        {
          id: "base-exercicio-direitos",
          heading: "Exercício regular de direitos",
          paragraphs: [
            "Para a defesa de direitos e interesses legítimos em procedimentos judiciais, administrativos ou arbitrais.",
            "A aceitação desta Política de Privacidade não substitui a obtenção de consentimento específico quando este for exigido pela legislação.",
          ],
        },
      ],
    },
    {
      id: "uso-ia",
      heading: "5. Utilização de inteligência artificial",
      paragraphs: [
        "O Olívio AI utiliza tecnologias de inteligência artificial próprias ou disponibilizadas por fornecedores especializados, incluindo serviços de processamento de linguagem natural, como a API Gemini, fornecida pelo Google.",
        "Determinadas informações inseridas pelo usuário poderão ser encaminhadas a esses serviços com a finalidade de gerar respostas, analisar documentos, elaborar materiais educacionais e personalizar recomendações.",
        "O tratamento deverá observar a necessidade, a finalidade, a segurança das informações e as condições contratuais aplicáveis aos fornecedores tecnológicos.",
        "O Olívio AI buscará minimizar o compartilhamento de informações pessoais desnecessárias durante o processamento por inteligência artificial.",
        "A eventual utilização de informações identificáveis para treinamento ou aprimoramento de modelos de inteligência artificial deverá observar as bases legais aplicáveis, as configurações efetivamente contratadas e as informações disponibilizadas aos titulares.",
        "Informações anonimizadas poderão ser utilizadas para análises estatísticas, avaliação de desempenho e aprimoramento dos serviços, desde que não permitam identificar individualmente os usuários pelos meios razoavelmente disponíveis.",
      ],
    },
    {
      id: "decisoes-automatizadas",
      heading: "6. Personalização e decisões automatizadas",
      paragraphs: [
        "A plataforma poderá utilizar mecanismos automatizados para analisar informações educacionais e recomendar:",
      ],
      list: [
        "Conteúdos prioritários;",
        "Cronogramas de estudo;",
        "Atividades de revisão;",
        "Questões personalizadas;",
        "Simulados;",
        "Estratégias de aprendizagem;",
        "Áreas de conhecimento que necessitam de maior atenção.",
      ],
      afterList: [
        "Esses mecanismos possuem finalidade educacional e não representam decisões oficiais de aprovação, classificação ou seleção em concursos públicos.",
        "Quando houver decisões tomadas exclusivamente com base em tratamento automatizado de dados pessoais que afetem os interesses do titular, este poderá solicitar sua revisão e informações sobre os critérios utilizados, nos termos do artigo 20 da LGPD.",
      ],
    },
    {
      id: "compartilhamento",
      heading: "7. Compartilhamento de dados pessoais",
      paragraphs: [
        "O Olívio AI não comercializa dados pessoais de seus usuários.",
        "Poderá ocorrer compartilhamento de informações estritamente necessárias com prestadores de serviços e parceiros tecnológicos, incluindo:",
      ],
      list: [
        "Provedores de inteligência artificial;",
        "Serviços de processamento de pagamentos;",
        "Serviços de autenticação;",
        "Provedores de hospedagem e infraestrutura;",
        "Serviços de comunicação por e-mail;",
        "Ferramentas de atendimento ao usuário;",
        "Serviços de monitoramento e segurança;",
        "Prestadores de serviços contábeis e fiscais.",
      ],
      afterList: [
        "O compartilhamento deverá observar a finalidade correspondente, a base legal aplicável e medidas adequadas de segurança e confidencialidade.",
        "Informações também poderão ser fornecidas a autoridades públicas quando houver obrigação legal, determinação judicial ou outra hipótese prevista na legislação.",
      ],
    },
    {
      id: "transferencia-internacional",
      heading: "8. Transferência internacional de dados",
      paragraphs: [
        "Em razão da utilização de serviços tecnológicos fornecidos por empresas internacionais, determinados dados pessoais poderão ser processados ou armazenados fora do território brasileiro.",
        "Quando houver transferência internacional de dados, serão observados os mecanismos autorizados pela LGPD e pela regulamentação da Agência Nacional de Proteção de Dados — ANPD.",
        "O Olívio AI buscará utilizar fornecedores que ofereçam garantias adequadas de segurança, proteção e tratamento responsável das informações.",
      ],
    },
    {
      id: "cookies",
      heading: "9. Cookies e tecnologias semelhantes",
      paragraphs: [
        "A plataforma poderá utilizar cookies e tecnologias semelhantes para garantir seu funcionamento e melhorar a experiência de navegação.",
      ],
      subsections: [
        {
          id: "cookies-essenciais",
          heading: "Cookies essenciais",
          paragraphs: ["São utilizados para funcionalidades indispensáveis, como:"],
          list: [
            "Autenticação;",
            "Manutenção de sessões;",
            "Segurança;",
            "Preferências básicas;",
            "Disponibilidade dos serviços.",
          ],
        },
        {
          id: "cookies-desempenho",
          heading: "Cookies de desempenho e análise",
          paragraphs: [
            "Quando utilizados, permitem identificar padrões de navegação, avaliar o desempenho da plataforma e melhorar suas funcionalidades.",
          ],
        },
        {
          id: "cookies-personalizacao",
          heading: "Cookies de personalização",
          paragraphs: ["Permitem armazenar preferências e adaptar a experiência de utilização."],
        },
        {
          id: "cookies-marketing",
          heading: "Cookies de marketing",
          paragraphs: [
            "Quando utilizados, poderão auxiliar na análise de campanhas publicitárias e na apresentação de comunicações relacionadas aos interesses dos usuários.",
            "Os cookies não essenciais dependerão da base legal apropriada e, quando exigido, de consentimento prévio.",
            "O usuário poderá gerenciar suas preferências pelos mecanismos disponibilizados pela plataforma e pelas configurações do navegador.",
          ],
        },
      ],
    },
    {
      id: "comunicacoes-marketing",
      heading: "10. Comunicações e marketing",
      paragraphs: ["O Olívio AI poderá enviar comunicações relacionadas:"],
      list: [
        "À criação e segurança da conta;",
        "À recuperação de acesso;",
        "À confirmação de pagamentos;",
        "À situação das assinaturas;",
        "À atualização dos serviços;",
        "À publicação de novos concursos;",
        "À divulgação de editais;",
        "A lembretes de estudo;",
        "Às novidades da plataforma;",
        "A ofertas e campanhas promocionais.",
      ],
      afterList: [
        "As comunicações promocionais observarão a base legal aplicável e oferecerão mecanismos para descadastramento.",
        "O usuário poderá cancelar o recebimento de mensagens promocionais sem prejuízo da utilização dos serviços contratados.",
        "Comunicações essenciais relacionadas à segurança, aos pagamentos e à execução dos serviços poderão continuar sendo enviadas enquanto necessárias.",
      ],
    },
    {
      id: "armazenamento-retencao",
      heading: "11. Armazenamento e retenção dos dados",
      paragraphs: [
        "Os dados pessoais serão armazenados pelo período necessário ao cumprimento das finalidades que justificaram sua coleta.",
        "A definição do prazo de retenção considerará:",
      ],
      list: [
        "A duração da relação contratual;",
        "A necessidade de execução dos serviços;",
        "As obrigações legais e regulatórias;",
        "Os prazos prescricionais aplicáveis;",
        "A prevenção de fraudes;",
        "O exercício regular de direitos.",
      ],
      afterList: [
        "Quando aplicável, os registros de acesso à aplicação serão mantidos pelo período exigido pelo Marco Civil da Internet.",
        "Após o encerramento das finalidades de tratamento, os dados serão eliminados ou anonimizados, ressalvadas as hipóteses legais que autorizem sua conservação.",
        "Backups poderão permanecer armazenados temporariamente, conforme as políticas de retenção e segurança aplicáveis, com acesso restrito.",
      ],
    },
    {
      id: "seguranca",
      heading: "12. Segurança das informações",
      paragraphs: [
        "O Olívio AI compromete-se a adotar medidas técnicas e administrativas adequadas à proteção dos dados pessoais contra acessos não autorizados, destruição, perda, alteração, comunicação ou tratamento inadequado.",
        "Entre as medidas de proteção adotadas ou previstas, conforme a infraestrutura e os riscos identificados, poderão estar:",
      ],
      list: [
        "Comunicação por protocolos seguros;",
        "Controle de acesso;",
        "Proteção de credenciais;",
        "Segregação de ambientes tecnológicos;",
        "Monitoramento de atividades suspeitas;",
        "Atualizações de segurança;",
        "Rotinas de backup;",
        "Restrição de privilégios administrativos;",
        "Mecanismos de prevenção de fraudes;",
        "Procedimentos de resposta a incidentes.",
      ],
      afterList: [
        "Nenhum ambiente tecnológico é absolutamente imune a riscos. Por isso, o Olívio AI buscará aperfeiçoar continuamente suas práticas de segurança.",
        "Quando ocorrer incidente de segurança que possa acarretar risco ou dano relevante aos titulares, serão adotadas as providências e comunicações exigidas pela legislação e pela regulamentação aplicável.",
      ],
    },
    {
      id: "direitos-titulares",
      heading: "13. Direitos dos titulares",
      paragraphs: [
        "Nos termos da LGPD, o usuário poderá exercer, observadas as condições legais, os seguintes direitos:",
      ],
      list: [
        "Confirmar a existência de tratamento de seus dados;",
        "Solicitar acesso aos dados pessoais;",
        "Corrigir informações incompletas, inexatas ou desatualizadas;",
        "Solicitar anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados irregularmente;",
        "Solicitar a portabilidade dos dados, conforme regulamentação aplicável;",
        "Solicitar a eliminação de dados tratados com fundamento no consentimento, ressalvadas as hipóteses legais de conservação;",
        "Obter informações sobre o compartilhamento de dados;",
        "Obter informações sobre a possibilidade de não fornecer consentimento e suas consequências;",
        "Revogar consentimentos concedidos;",
        "Opor-se a tratamentos realizados em desconformidade com a legislação;",
        "Solicitar a revisão de decisões exclusivamente automatizadas que afetem seus interesses;",
        "Apresentar petição perante a ANPD e os órgãos competentes de defesa do consumidor.",
      ],
      afterList: [
        "As solicitações poderão ser encaminhadas para suporte@olivio.com.br",
        "Para proteger a privacidade e evitar fraudes, poderá ser solicitada a confirmação da identidade do requerente de forma proporcional à natureza da solicitação.",
        "Os pedidos serão atendidos dentro dos prazos estabelecidos pela legislação aplicável.",
      ],
    },
    {
      id: "exclusao-conta",
      heading: "14. Exclusão da conta",
      paragraphs: [
        "O usuário poderá solicitar a exclusão de sua conta e dos dados pessoais associados.",
        "A exclusão será realizada observando:",
      ],
      list: [
        "As obrigações legais de conservação;",
        "A necessidade de manutenção de registros fiscais e financeiros;",
        "A prevenção de fraudes;",
        "O exercício regular de direitos;",
        "Os períodos necessários à eliminação segura de cópias de segurança.",
      ],
      afterList: [
        "A exclusão poderá ocasionar a perda de acesso ao histórico de estudos, às preferências, às atividades realizadas e aos materiais armazenados na conta.",
        "O usuário será informado sobre as consequências relevantes da solicitação, quando aplicável.",
      ],
    },
    {
      id: "criancas-adolescentes",
      heading: "15. Privacidade de crianças e adolescentes",
      paragraphs: [
        "O Olívio AI é destinado prioritariamente a estudantes e candidatos à preparação para concursos e processos seletivos.",
        "Caso a plataforma permita o acesso de crianças ou adolescentes, o tratamento de seus dados pessoais deverá observar o melhor interesse desses titulares, as autorizações cabíveis e as medidas de proteção previstas na LGPD e na legislação específica aplicável.",
        "Não serão solicitadas informações de menores de idade além daquelas necessárias à finalidade legítima do serviço.",
        "A identificação de tratamento inadequado de dados de crianças ou adolescentes será objeto de avaliação e das medidas corretivas pertinentes.",
      ],
    },
    {
      id: "links-externos",
      heading: "16. Links e serviços externos",
      paragraphs: [
        "O Olívio AI poderá disponibilizar links para sites de bancas examinadoras, órgãos governamentais, instituições de ensino e outros serviços externos.",
        "Esses ambientes poderão possuir práticas próprias de coleta e tratamento de dados.",
        "Recomendamos a leitura das respectivas políticas de privacidade antes do fornecimento de informações pessoais em ambientes externos.",
      ],
    },
    {
      id: "atualizacoes",
      heading: "17. Atualizações desta Política",
      paragraphs: [
        "Esta Política de Privacidade poderá ser atualizada para refletir alterações legislativas, mudanças tecnológicas, novas funcionalidades ou modificações nas operações de tratamento de dados pessoais.",
        "A versão vigente será disponibilizada no site oficial, acompanhada da data de atualização.",
        "Quando houver alterações relevantes, os usuários serão comunicados por meios adequados.",
        "Sempre que necessário, será solicitado novo consentimento para operações que dependam dessa base legal.",
      ],
    },
    {
      id: "canal-atendimento",
      heading: "18. Canal de atendimento e privacidade",
      paragraphs: [
        "Para exercer seus direitos, esclarecer dúvidas, comunicar incidentes ou solicitar informações sobre o tratamento de dados pessoais, entre em contato:",
        "Olívio AI",
        "Site: https://olivio.com.br",
        "E-mail: suporte@olivio.com.br",
        "Assunto sugerido: Privacidade e Proteção de Dados — LGPD.",
      ],
    },
  ],
  closingNote: "Olívio AI — Inteligência artificial, educação, segurança e respeito à sua privacidade.",
};
