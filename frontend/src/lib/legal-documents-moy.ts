import type { LegalDocumentData } from "./legal-documents";

export const MOY_TERMS_OF_USE_DOC: LegalDocumentData = {
  docType: "terms_of_use",
  title: "TERMOS DE USO — MOY (Mind Over Yesterday)",
  version: "1.0-MOY (Institucional)",
  publishedAt: "A definir na publicação em https://moy.ia.br",
  updatedAt: "Minuta para aprovação — 21/12/2026",
  intro: [
    "A MOY (Mind Over Yesterday — Supere o ontem. Conquiste o amanhã.), acessível em https://moy.ia.br, é uma iniciativa digital de tecnologia educacional voltada à preparação para concursos públicos brasileiros.",
    "Na presente fase de lançamento institucional, o site tem caráter exclusivamente informativo. Funcionalidades de cadastro de conta, teste gratuito de 7 dias, contratação de assinaturas, checkout e cobrança ainda não estão disponíveis e serão liberadas apenas no lançamento comercial, regido por versão específica destes Termos."
  ],
  sections: [
    {
      id: "responsavel",
      heading: "1. Identificação do Responsável Legal",
      list: [
        "Nome comercial: MOY (Mind Over Yesterday)",
        "Razão social / Responsável: Olivio Pereira Ferreira",
        "CNPJ: 39.936.344/0001-42",
        "Endereço: Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB",
        "Domínio abrangido: https://moy.ia.br",
        "Canal de contato proposto: suporte@moy.ia.br (ativação oficial pendente de confirmação de recebimento)",
        "WhatsApp de suporte: +54 9 11 6888-8202 (ativação oficial pendente de confirmação de recebimento)"
      ]
    },
    {
      id: "escopo",
      heading: "2. Escopo da Fase Institucional",
      paragraphs: [
        "Nesta fase institucional, o visitante pode consultar informações sobre a proposta educacional, áreas, bancas e guias informativos; visualizar planos, valores e descontos de caráter meramente informativo; gerenciar preferências de cookies; verificar a integridade SHA-256 de contratos eletrônicos já emitidos pela Olívio AI em /verificar-contrato; e entrar em contato pelos canais disponibilizados."
      ]
    },
    {
      id: "planos-informativos",
      heading: "3. Planos Informativos e Lançamento Comercial",
      paragraphs: [
        "Os valores, descontos progressivos no PIX (5% Trimestral, 8% Semestral e 10% Anual) e benefícios exibidos na landing page e em /planos são informativos nesta etapa.",
        "A disponibilidade do teste gratuito de 7 dias, das assinaturas, do checkout via AbacatePay e das regras finais de cartão de crédito, parcelamento, renovação, cancelamento e reembolso ocorrerá somente na abertura do lançamento comercial."
      ]
    },
    {
      id: "propriedade-intelectual",
      heading: "4. Propriedade Intelectual",
      list: [
        "Marca nominativa e slogans institucionais confirmados: MOY, Mind Over Yesterday e Supere o ontem. Conquiste o amanhã.",
        "Assinatura horizontal moy.ia e demais elementos gráficos oficiais publicados no site.",
        "Códigos-fonte, layouts, interfaces, textos editoriais e estruturas funcionais desenvolvidos para a plataforma.",
        "A titularidade da marca histórica Olívio AI e seus registros contratuais permanece preservada em favor de Olivio Pereira Ferreira (CNPJ 39.936.344/0001-42)."
      ]
    },
    {
      id: "historico",
      heading: "5. Preservação de Documentos e Contratos Históricos",
      paragraphs: [
        "A publicação destes Termos não revoga nem altera os Termos de Uso versão 1.0 (https://olivio.com.br), os contratos eletrônicos já emitidos ou os hashes SHA-256 vinculados à Olívio AI. A verificação de integridade permanece acessível em /verificar-contrato."
      ]
    },
    {
      id: "foro",
      heading: "6. Foro e Atualizações",
      paragraphs: [
        "Estes Termos poderão ser atualizados quando novas funcionalidades entrarem em operação, indicando nova versão e data de vigência. Fica eleito o foro da comarca de João Pessoa - PB, sem prejuízo das normas de proteção ao consumidor aplicáveis."
      ]
    }
  ],
  closingNote: "MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã."
};

export const MOY_PRIVACY_POLICY_DOC: LegalDocumentData = {
  docType: "privacy_policy",
  title: "POLÍTICA DE PRIVACIDADE — MOY (Mind Over Yesterday)",
  version: "1.0-MOY (Institucional)",
  publishedAt: "A definir na publicação em https://moy.ia.br",
  updatedAt: "Minuta para aprovação — 21/12/2026",
  intro: [
    "A MOY (Mind Over Yesterday) valoriza a privacidade, a segurança e a transparência no tratamento dos dados pessoais de seus visitantes, em conformidade com a LGPD (Lei nº 13.709/2018) e o Marco Civil da Internet (Lei nº 12.965/2014).",
    "Nesta fase institucional em https://moy.ia.br, não estão ativos os módulos de cadastro de conta, teste gratuito, assinaturas, processamento de pagamento (checkout) nem geração de conteúdo por inteligência artificial para alunos."
  ],
  sections: [
    {
      id: "controlador",
      heading: "1. Controlador dos Dados",
      list: [
        "Nome comercial: MOY (Mind Over Yesterday)",
        "Controlador / Razão social: Olivio Pereira Ferreira",
        "CNPJ: 39.936.344/0001-42",
        "Endereço: Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB",
        "Domínio abrangido: https://moy.ia.br",
        "Canal de privacidade proposto: suporte@moy.ia.br (ativação oficial pendente do teste de recebimento)"
      ]
    },
    {
      id: "dados-tratados",
      heading: "2. Dados Efetivamente Tratados Nesta Fase",
      list: [
        "Registros técnicos de navegação pública (endereço IP, data/hora, navegador e páginas acessadas) via infraestrutura Cloudflare e servidor de hospedagem.",
        "Preferências de cookies registradas pelo banner de consentimento (CookieConsentBanner) e gerenciáveis em /preferencias-de-cookies.",
        "Página de contato (/contato) e rodapé: não há formulário nem armazenamento próprio de mensagens nesta fase; o contato ocorre diretamente por link mailto:suporte@moy.ia.br ou link externo para WhatsApp (+54 9 11 6888-8202).",
        "Verificador de contrato (/verificar-contrato): consulta técnica de código e hash SHA-256 para validação de integridade de contratos históricos da Olívio AI, sem exposição de dados pessoais."
      ]
    },
    {
      id: "servicos-externos",
      heading: "3. Cookies e Serviços Externos Identificados na Candidata",
      list: [
        "Google Tag Manager e Google Ads estão DESATIVADOS nesta versão institucional da MOY: nenhuma tag de marketing ou analytics de terceiros é carregada ou gera requisições.",
        "Cloudflare Proxy e Cloudflare Email Routing (route1/2/3.mx.cloudflare.net) para proteção de rede e roteamento de suporte@moy.ia.br.",
        "WhatsApp (Meta Platforms), acionado exclusivamente quando o visitante clica voluntariamente no link externo de suporte."
      ]
    },
    {
      id: "moy-ia-comercial",
      heading: "4. Processamento pela MOY IA na futura operação comercial",
      paragraphs: [
        "Os recursos comerciais da MOY IA permanecem inativos nesta fase institucional. Quando forem ativados, documentos, trechos de documentos, comandos e outros dados enviados pelo usuário que sejam necessários à ferramenta poderão ser processados em infraestrutura local dedicada e, conforme o recurso, por provedores especializados de inteligência artificial contratados.",
        "A MOY deverá limitar os dados compartilhados ao necessário para a funcionalidade solicitada, adotar controles de segurança e informar, antes da ativação comercial, os fornecedores envolvidos, as condições aplicáveis de armazenamento e eventual processamento internacional. Não inclua senhas, dados bancários ou informações sigilosas de terceiros nos comandos."
      ]
    },
    {
      id: "direitos",
      heading: "5. Direitos do Titular (LGPD — Art. 18)",
      paragraphs: [
        "O titular pode solicitar confirmação de tratamento, acesso, correção, anonimização, bloqueio, eliminação, portabilidade, informação sobre compartilhamento e revogação do consentimento.",
        "As solicitações poderão ser encaminhadas para o canal proposto suporte@moy.ia.br (ativação oficial pendente do teste de recebimento)."
      ]
    },
    {
      id: "preservacao",
      heading: "6. Documentos Históricos da Olívio AI",
      paragraphs: [
        "Os documentos jurídicos históricos (Política de Privacidade versão 1.0 de https://olivio.com.br), contratos emitidos e hashes SHA-256 vinculados à Olívio AI permanecem preservados integralmente."
      ]
    }
  ],
  closingNote: "MOY — Mind Over Yesterday. Transparência, segurança e respeito à sua privacidade."
};
