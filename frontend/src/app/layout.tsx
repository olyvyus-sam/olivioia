import type { Metadata, Viewport } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#142B45",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://olivio.com.br"),
  title:
    "OLIVIO AI — Plataforma de Estudos para Concursos Públicos com Inteligência Artificial",
  description:
    "Menos tempo organizando materiais, mais tempo estudando para o seu concurso. Transforme editais em plano de estudos personalizado, questões comentadas, simulados, resumos e revisões. Experimente 7 dias grátis sem cartão.",
  keywords: [
    "IA para concursos",
    "inteligência artificial para concursos públicos",
    "plataforma de estudos para concursos",
    "plano de estudos com IA",
    "questões para concursos",
    "simulados para concursos",
    "análise de edital com IA",
    "resumos para concursos",
    "concursos públicos 2026",
  ],
  alternates: {
    canonical: "https://olivio.com.br",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "https://olivio.com.br",
    siteName: "OLIVIO AI",
    title:
      "OLIVIO AI — Seu Concurso, Seu Plano de Estudos e Sua Preparação com Inteligência Artificial",
    description:
      "Envie seu edital ou escolha um concurso disponível no catálogo e receba um plano de estudos estruturado, questões comentadas, simulados, resumos e cartões de revisão. Comece seus 7 dias grátis.",
  },
  twitter: {
    card: "summary_large_image",
    title: "OLIVIO AI — Preparação Inteligente para Concursos Públicos",
    description:
      "Transforme editais em plano de estudos personalizado, questões, simulados e revisões com Inteligência Artificial. 7 dias grátis sem cartão.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "any" },
      { url: "/icon.png?v=2", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?v=2",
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
        <link rel="icon" href="/favicon.ico?v=2" sizes="any" />
        <link rel="icon" href="/icon.png?v=2" type="image/png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
      </head>
      <body className="min-vh-100 bg-cream text-charcoal overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
