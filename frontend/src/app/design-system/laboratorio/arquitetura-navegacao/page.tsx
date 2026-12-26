import type { Metadata } from "next";
import { MoyInformationArchitecture } from "@/components/moy/lab/arquitetura/moy-information-architecture";

export const metadata: Metadata = {
  title: "MOY 06-D — Arquitetura de Informação e Navegação (Laboratório)",
  description:
    "Protótipo isolado da Etapa 06-D: layouts base, cabeçalho público, navegação autenticada do assinante e hierarquia de informação MOY 1.0.",
  robots: { index: false, follow: false },
};

export default function MoyInformationArchitecturePage() {
  return <MoyInformationArchitecture />;
}
