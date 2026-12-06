import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Redefinir Senha",
  description: "Defina uma nova senha para acessar sua conta no Olivio AI.",
  robots: { index: false, follow: false },
};

export default function RedefinirSenhaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
