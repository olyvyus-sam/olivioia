import type { Metadata } from "next";
import { MoyDesignSystem10Portal } from "@/components/moy/lab/ds10/moy-ds-1.0-portal";

export const metadata: Metadata = {
  title: "MOY 06-C.8 — Portal Consolidado Design System MOY 1.0 (Laboratório)",
  description:
    "Consolidação do Design System MOY 1.0: tokens canônicos, catálogo de interfaces homologadas de 06-C.3 a 06-C.7, guia WCAG 2.2 AA, ativos da marca (PND-01) e índice de quarentena.",
  robots: { index: false, follow: false },
};

export default function MoyDesignSystem10Page() {
  return <MoyDesignSystem10Portal />;
}
