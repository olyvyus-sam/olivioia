const BASE_SITE_URL = process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL === "true" ? "https://moy.ia.br" : "https://olivio.com.br";
import type { OlivioModuleKey } from "@/components/ui/module-icon";

export interface LandingFaqItem {
  pergunta: string;
  resposta: string;
}

export interface LandingProblemSolution {
  problema: string;
  solucao: string;
}

export interface LandingBenefit {
  titulo: string;
  descricao: string;
}

export interface LandingStep {
  numero: string;
  titulo: string;
  descricao: string;
}

export interface LandingPreviewMetric {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface LandingPageConfig {
  slug: string;
  canonicalPath: string;
  category: "ferramenta" | "area" | "banca" | "comercial";
  breadcrumbParent?: { label: string; href: string };
  seo: {
    title: string;
    description: string;
    keywords: string[];
  };
  kicker: string;
  h1: string;
  h1Accent: string;
  subtitle: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  trustBadges: string[];
  moduleIcon: OlivioModuleKey;
  preview: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: Array<{ title: string; detail: string; tag?: string }>;
    metrics: LandingPreviewMetric[];
  };
  problemsTitle: string;
  problemsSubtitle: string;
  problemsSolutions: LandingProblemSolution[];
  benefitsTitle: string;
  benefits: LandingBenefit[];
  stepsTitle: string;
  steps: LandingStep[];
  evidenceNote?: {
    title: string;
    body: string;
  };
  faqs: LandingFaqItem[];
  finalCta: {
    kicker: string;
    title: string;
    subtitle: string;
    buttonLabel: string;
    buttonHref: string;
  };
  relatedLinks: Array<{ label: string; href: string; description: string }>;
}

export interface GoogleAdsSitelink {
  titulo: string; // <= 25 chars
  descricao1: string; // <= 35 chars
  descricao2: string; // <= 35 chars
  url: string;
  path: string;
}

export const GOOGLE_ADS_SITELINKS: GoogleAdsSitelink[] = [
  {
    titulo: "Experimente Grátis",
    descricao1: "Conheça o Olivio AI",
    descricao2: "Comece a estudar com IA",
    url: `${BASE_SITE_URL}/teste-gratis`,
    path: "/teste-gratis",
  },
  {
    titulo: "Planos e Preços",
    descricao1: "Compare nossos planos",
    descricao2: "Escolha seu plano ideal",
    url: `${BASE_SITE_URL}/planos`,
    path: "/planos",
  },
  {
    titulo: "Questões de Concursos",
    descricao1: "Pratique questões de provas",
    descricao2: "Aprenda com seus erros",
    url: `${BASE_SITE_URL}/questoes-de-concursos`,
    path: "/questoes-de-concursos",
  },
  {
    titulo: "Simulados Inteligentes",
    descricao1: "Teste seus conhecimentos",
    descricao2: "Acompanhe seu desempenho",
    url: `${BASE_SITE_URL}/simulados-inteligentes`,
    path: "/simulados-inteligentes",
  },
  {
    titulo: "Inteligência Artificial",
    descricao1: "Tenha apoio da IA nos estudos",
    descricao2: "Personalize sua preparação",
    url: `${BASE_SITE_URL}/inteligencia-artificial`,
    path: "/inteligencia-artificial",
  },
  {
    titulo: "Plano de Estudos",
    descricao1: "Organize sua rotina de estudos",
    descricao2: "Estude com mais estratégia",
    url: `${BASE_SITE_URL}/plano-de-estudos`,
    path: "/plano-de-estudos",
  },
  {
    titulo: "Flashcards Inteligentes",
    descricao1: "Revise conteúdos importantes",
    descricao2: "Melhore sua memorização",
    url: `${BASE_SITE_URL}/flashcards-para-concursos`,
    path: "/flashcards-para-concursos",
  },
  {
    titulo: "Redação para Concursos",
    descricao1: "Aperfeiçoe sua escrita",
    descricao2: "Prepare-se para a discursiva",
    url: `${BASE_SITE_URL}/redacao-para-concursos`,
    path: "/redacao-para-concursos",
  },
];
