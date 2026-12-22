import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Criar Conta — 7 Dias Grátis sem Cartão",
  description: "Crie sua conta gratuita no MOY e teste por 7 dias sem cartão de crédito.",
  alternates: { canonical: "https://moy.ia.br/register" },
  robots: { index: false, follow: true },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
