import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Entrar na Plataforma",
  description: "Acesse sua conta no Olivio AI para continuar seu plano adaptativo, questões comentadas e simulados.",
  alternates: { canonical: "https://olivio.com.br/login" },
  robots: { index: false, follow: true },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
