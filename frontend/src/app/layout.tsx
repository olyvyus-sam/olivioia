import type { Metadata, Viewport } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#142B45" },
    { media: "(prefers-color-scheme: dark)", color: "#0F2136" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://olivio.com.br"),
  title: {
    default: "OLIVIO AI — Inteligência para conquistar.",
    template: "%s | OLIVIO AI",
  },
  description:
    "Plataforma de inteligência estratégica aplicada à preparação para concursos públicos. Transforme editais em plano adaptativo, questões comentadas, simulados, BancaDNA, Vade Mecum e revisões FSRS.",
  keywords: [
    "OLIVIO AI",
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
    canonical: "https://olivio.com.br",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "https://olivio.com.br",
    siteName: "OLIVIO AI",
    title: "OLIVIO AI — Inteligência para conquistar.",
    description:
      "Plataforma de inteligência estratégica para concursos públicos: plano adaptativo, BancaDNA, questões comentadas, simulados, Vade Mecum e revisão espaçada FSRS.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "OLIVIO AI — Inteligência para conquistar.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "OLIVIO AI — Inteligência para conquistar.",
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
      { url: "/brand/marca_check.svg", type: "image/svg+xml" },
      { url: "/favicon.ico?v=3", sizes: "any" },
      { url: "/favicon-32x32.png?v=3", sizes: "32x32", type: "image/png" },
      { url: "/icon.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?v=3",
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
      </head>
      <body className="min-vh-100 bg-cream text-charcoal overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
