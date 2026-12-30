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
  "/verificar-contrato",
  "/preferencias-de-cookies",
  "/privacidade-e-dados",
  "/llms.txt",
];

const PRIVATE_DISALLOW = [
  "/politica-de-cancelamento-e-reembolso",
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

const MOY_PUBLIC_ALLOW = [
  "/",
  "/planos",
  "/sobre",
  "/contato",
  "/termos-de-uso",
  "/politica-de-privacidade",
  "/preferencias-de-cookies",
  "/privacidade-e-dados",
];

const MOY_DISALLOW = [
  "/design-system/",
  "/api/",
  "/admin",
  "/gestao",
  "/dashboard",
  "/login",
  "/register",
  "/termos-de-uso-moy",
  "/politica-de-privacidade-moy",
  "/politica-de-cancelamento-e-reembolso",
  "/verificar-contrato",
];

export default function robots(): MetadataRoute.Robots {
  if (process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL === "true") {
    if (process.env.NEXT_PUBLIC_MOY_ALLOW_INDEX !== "true") {
      return {
        rules: [{ userAgent: "*", disallow: "/" }],
        sitemap: "https://moy.ia.br/sitemap.xml",
        host: "https://moy.ia.br",
      };
    }
    return {
      rules: [
        {
          userAgent: "*",
          allow: MOY_PUBLIC_ALLOW,
          disallow: MOY_DISALLOW,
        },
      ],
      sitemap: "https://moy.ia.br/sitemap.xml",
      host: "https://moy.ia.br",
    };
  }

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
    sitemap: "https://moy.ia.br/sitemap.xml",
    host: "https://moy.ia.br",
  };
}
