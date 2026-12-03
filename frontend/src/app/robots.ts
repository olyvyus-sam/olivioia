import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register"],
        disallow: ["/api/", "/admin", "/gestao", "/dashboard", "/agentes", "/cronograma"],
      },
    ],
    sitemap: "https://olivio.com.br/sitemap.xml",
    host: "https://olivio.com.br",
  };
}
