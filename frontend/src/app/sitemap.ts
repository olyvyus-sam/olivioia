import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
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
}
