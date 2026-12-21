import type { Metadata } from "next";
import type { LandingPageConfig } from "./landing-types";

export function buildLandingMetadata(config: LandingPageConfig): Metadata {
  const fullUrl = `https://moy.ia.br${config.canonicalPath}`;
  return {
    title: config.seo.title,
    description: config.seo.description,
    keywords: config.seo.keywords,
    alternates: {
      canonical: fullUrl,
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: fullUrl,
      siteName: "MOY",
      title: `${config.seo.title} | MOY`,
      description: config.seo.description,
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: config.seo.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${config.seo.title} | MOY`,
      description: config.seo.description,
      images: ["/og-image.png"],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}
