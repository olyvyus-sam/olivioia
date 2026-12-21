import type { MetadataRoute } from "next";
import { FEATURE_LANDING_PAGES } from "@/lib/landing-features";
import { AREA_LANDING_PAGES } from "@/lib/landing-areas";
import { VALIDATED_BOARD_SLUGS } from "@/lib/landing-boards";
import { EDITORIAL_GUIDES } from "@/lib/editorial-guides";

export const dynamic = "force-dynamic";

const BACKEND_INTERNAL_URL =
  process.env.INTERNAL_API_URL || "http://concurso-backend:8000/api/v1";

const LAST_EDITORIAL_UPDATE = new Date("2026-12-06T00:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL === "true") {
    const MOY_LAST_UPDATE = new Date("2026-12-21T00:00:00.000Z");
    return [
      { url: "https://moy.ia.br", lastModified: MOY_LAST_UPDATE, changeFrequency: "weekly", priority: 1.0 },
      { url: "https://moy.ia.br/planos", lastModified: MOY_LAST_UPDATE, changeFrequency: "weekly", priority: 0.9 },
      { url: "https://moy.ia.br/sobre", lastModified: MOY_LAST_UPDATE, changeFrequency: "monthly", priority: 0.8 },
      { url: "https://moy.ia.br/contato", lastModified: MOY_LAST_UPDATE, changeFrequency: "monthly", priority: 0.8 },
      { url: "https://moy.ia.br/termos-de-uso-moy", lastModified: MOY_LAST_UPDATE, changeFrequency: "monthly", priority: 0.6 },
      { url: "https://moy.ia.br/politica-de-privacidade-moy", lastModified: MOY_LAST_UPDATE, changeFrequency: "monthly", priority: 0.6 },
      { url: "https://moy.ia.br/preferencias-de-cookies", lastModified: MOY_LAST_UPDATE, changeFrequency: "monthly", priority: 0.5 },
      { url: "https://moy.ia.br/privacidade-e-dados", lastModified: MOY_LAST_UPDATE, changeFrequency: "monthly", priority: 0.6 },
    ];
  }

  const baseEntries: MetadataRoute.Sitemap = [
    { url: "https://olivio.com.br", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "daily", priority: 1.0 },
    { url: "https://olivio.com.br/planos", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "weekly", priority: 0.95 },
    { url: "https://olivio.com.br/analise-de-edital", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "weekly", priority: 0.92 },
    { url: "https://olivio.com.br/bancas", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "weekly", priority: 0.9 },
    { url: "https://olivio.com.br/guias", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "weekly", priority: 0.85 },
    { url: "https://olivio.com.br/sobre", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "monthly", priority: 0.75 },
    { url: "https://olivio.com.br/contato", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "monthly", priority: 0.7 },
    ...Object.values(FEATURE_LANDING_PAGES).map((page) => ({
      url: `https://olivio.com.br${page.canonicalPath}`,
      lastModified: LAST_EDITORIAL_UPDATE,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...Object.values(AREA_LANDING_PAGES).map((page) => ({
      url: `https://olivio.com.br${page.canonicalPath}`,
      lastModified: LAST_EDITORIAL_UPDATE,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...VALIDATED_BOARD_SLUGS.map((slug) => ({
      url: `https://olivio.com.br/bancas/${slug}`,
      lastModified: LAST_EDITORIAL_UPDATE,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...EDITORIAL_GUIDES.map((guide) => ({
      url: `https://olivio.com.br/guias/${guide.slug}`,
      lastModified: new Date(`${guide.updatedAt}T00:00:00.000Z`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: "https://olivio.com.br/termos-de-uso", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "monthly", priority: 0.6 },
    { url: "https://olivio.com.br/politica-de-privacidade", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "monthly", priority: 0.6 },
    { url: "https://olivio.com.br/preferencias-de-cookies", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "monthly", priority: 0.5 },
    { url: "https://olivio.com.br/privacidade-e-dados", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "monthly", priority: 0.6 },
    { url: "https://olivio.com.br/verificar-contrato", lastModified: LAST_EDITORIAL_UPDATE, changeFrequency: "monthly", priority: 0.55 },
  ];

  try {
    const res = await fetch(`${BACKEND_INTERNAL_URL}/catalog/public-exams`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const exams: Array<{ id: string; updated_at?: string }> = await res.json();
      if (Array.isArray(exams)) {
        for (const exam of exams) {
          if (exam?.id) {
            baseEntries.push({
              url: `https://olivio.com.br/concurso/${exam.id}`,
              lastModified: exam.updated_at ? new Date(exam.updated_at) : LAST_EDITORIAL_UPDATE,
              changeFrequency: "weekly",
              priority: 0.75,
            });
          }
        }
      }
    }
  } catch {
    // Fallback silencioso caso o backend esteja indisponível durante o build estático
  }

  return baseEntries;
}
