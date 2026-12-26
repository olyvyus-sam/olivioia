import type { Metadata, Viewport } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./globals.css";
import { CookieConsentBanner } from "@/components/legal/cookie-consent-banner";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#082446" },
    { media: "(prefers-color-scheme: dark)", color: "#061B35" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://moy.ia.br"),
  title: {
    default: "MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã.",
    template: "%s | MOY",
  },
  description:
    "Plataforma de IA para concursos públicos: transforme editais em plano de estudos, questões comentadas, simulados, Raio-X da Banca, Vade Mecum e Flashcards.",
  keywords: [
    "MOY",
    "IA para concursos",
    "inteligência artificial para concursos públicos",
    "plataforma de estudos para concursos",
    "plano de estudos com IA",
    "questões para concursos",
    "simulados para concursos",
    "BancaDNA",
    "análise de edital com IA",
    "concursos públicos 2026",
  ],
  alternates: {
    canonical: "https://moy.ia.br",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "https://moy.ia.br",
    siteName: "MOY",
    title: "MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã.",
    description:
      "Plataforma de inteligência estratégica para concursos públicos: plano de estudos, Raio-X da Banca, questões comentadas, simulados, Vade Mecum e Flashcards.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã.",
    description:
      "Inteligência estratégica aplicada à preparação para concursos públicos. 7 dias grátis sem cartão.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/brand/moy-favicon/favicon.ico?v=4", sizes: "any" },
      { url: "/brand/moy-favicon/favicon-32x32.png?v=4", sizes: "32x32", type: "image/png" },
      { url: "/brand/moy-favicon/favicon-16x16.png?v=4", sizes: "16x16", type: "image/png" },
      { url: "/brand/moy-favicon/icon-192.png?v=4", sizes: "192x192", type: "image/png" },
      { url: "/brand/moy-favicon/icon-512.png?v=4", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/brand/moy-favicon/favicon.ico?v=4",
    apple: "/brand/moy-favicon/apple-touch-icon.png?v=4",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" data-bs-theme="light">
      <head>
        <link
          rel="preload"
          href="/fonts/plus-jakarta-sans-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/inter-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {process.env.NEXT_PUBLIC_ENABLE_TRACKING === "true" && process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL !== "true" && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){window.dataLayer.push(arguments);}
                  gtag('consent', 'default', {
                    ad_storage: 'denied',
                    ad_user_data: 'denied',
                    ad_personalization: 'denied',
                    analytics_storage: 'denied',
                    functionality_storage: 'denied',
                    security_storage: 'granted'
                  });
                  window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
                  gtag('js', new Date());
                  gtag('config', 'AW-18613931323');
                `,
              }}
            />
            <script
              async
              src="https://www.googletagmanager.com/gtm.js?id=GTM-NBLQRKXJ"
            />
          </>
        )}
      </head>
      <body className="min-vh-100 bg-cream text-charcoal overflow-x-hidden">
        {process.env.NEXT_PUBLIC_ENABLE_TRACKING === "true" && process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL !== "true" && (
          <noscript>
            <iframe
              src="https://www.googletagmanager.com/ns.html?id=GTM-NBLQRKXJ"
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}
        {children}
        <CookieConsentBanner />
      </body>
    </html>
  );
}
