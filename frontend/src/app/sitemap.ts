import type { MetadataRoute } from "next";

const BACKEND_INTERNAL_URL =
  process.env.INTERNAL_API_URL || "http://concurso-backend:8000/api/v1";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const baseEntries: MetadataRoute.Sitemap = [
    {
      url: "https://olivio.com.br",
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: "https://olivio.com.br/register",
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: "https://olivio.com.br/login",
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  try {
    const res = await fetch(`${BACKEND_INTERNAL_URL}/catalog/public-exams`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const exams: Array<{ id: string }> = await res.json();
      if (Array.isArray(exams)) {
        for (const exam of exams) {
          if (exam?.id) {
            baseEntries.push({
              url: `https://olivio.com.br/concurso/${exam.id}`,
              lastModified: now,
              changeFrequency: "weekly",
              priority: 0.85,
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
