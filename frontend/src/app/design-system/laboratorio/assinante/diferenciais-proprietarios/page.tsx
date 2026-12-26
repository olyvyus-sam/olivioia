import type { Metadata } from "next";
import { MoyProprietaryDifferentials } from "@/components/moy/lab/diferenciais/moy-proprietary-differentials";

export const metadata: Metadata = {
  title: "MOY 06-C.7 — Diferenciais Proprietários na Área do Assinante (Laboratório)",
  description:
    "Protótipo isolado da Etapa 06-C.7: jornada navegável do assinante unindo fundamento no edital (MOY-DIF-04), recomendação (MOY-DIF-03/06) e ação/retomada no plano (MOY-DIF-02/07/08) com dados ilustrativos.",
  robots: { index: false, follow: false },
};

export default function MoyProprietaryDifferentialsPage() {
  return <MoyProprietaryDifferentials />;
}
