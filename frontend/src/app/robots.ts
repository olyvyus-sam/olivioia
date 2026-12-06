import type { MetadataRoute } from "next";

const PUBLIC_ALLOW = [
  "/",
  "/sobre",
  "/contato",
  "/planos",
  "/teste-gratis",
  "/analise-de-edital",
  "/questoes-de-concursos",
  "/simulados-inteligentes",
  "/inteligencia-artificial",
  "/plano-de-estudos",
  "/flashcards-para-concursos",
  "/redacao-para-concursos",
  "/bancas",
  "/bancas/",
  "/guias",
  "/guias/",
  "/concurso/",
  "/concursos/educacao",
  "/concursos/policiais",
  "/concursos/tribunais",
  "/concursos/fiscais",
  "/concursos/bancarios",
  "/concursos/administrativos",
  "/concursos/saude",
  "/termos-de-uso",
  "/politica-de-privacidade",
  "/preferencias-de-cookies",
  "/privacidade-e-dados",
  "/verificar-contrato",
  "/llms.txt",
];

const PRIVATE_DISALLOW = [
  "/api/",
  "/admin",
  "/gestao",
  "/dashboard",
  "/login",
  "/register",
  "/agentes",
  "/assinatura",
  "/biblioteca",
  "/caderno-erros",
  "/concursos/disponiveis",
  "/cronograma",
  "/desempenho",
  "/edital-verticalizado",
  "/estudar-banca",
  "/flashcards",
  "/inteligencia-banca",
  "/perfil",
  "/questoes",
  "/redacao",
  "/resumos",
  "/sessao",
  "/simulados",
  "/tutor",
  "/tutoriais",
  "/vade-mecum",
];

const TRAINING_BOTS_DISALLOW = [
  "GPTBot",
  "Google-Extended",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "Bytespider",
  "Applebot-Extended",
  "meta-externalagent",
  "Diffbot",
];

const SEARCH_RETRIEVAL_BOTS_ALLOW = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Claude-SearchBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      ...SEARCH_RETRIEVAL_BOTS_ALLOW.map((userAgent) => ({
        userAgent,
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      })),
      ...TRAINING_BOTS_DISALLOW.map((userAgent) => ({
        userAgent,
        disallow: "/",
      })),
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: "https://olivio.com.br/sitemap.xml",
    host: "https://olivio.com.br",
  };
}
