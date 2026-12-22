import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confirmar E-mail",
  description: "Confirme seu endereço de e-mail para liberar sua conta no MOY.",
  robots: { index: false, follow: false },
};

export default function VerificarEmailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
