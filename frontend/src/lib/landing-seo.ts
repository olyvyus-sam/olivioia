import type { Metadata } from "next";
import type { LandingPageConfig } from "./landing-types";

export function buildLandingMetadata(config: LandingPageConfig): Metadata {
  const SITE_URL = "https://moy.ia.br";
  const SITE_NAME = "MOY";
  const fullUrl = `${SITE_URL}${config.canonicalPath}`;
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
      siteName: SITE_NAME,
      title: `${config.seo.title} | ${SITE_NAME}`,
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
      title: `${config.seo.title} | ${SITE_NAME}`,
      description: config.seo.description,
      images: ["/og-image.png"],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}
