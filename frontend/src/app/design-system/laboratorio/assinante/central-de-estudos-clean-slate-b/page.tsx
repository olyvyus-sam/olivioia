import type { Metadata } from "next";
import { MoyCleanSlateB } from "@/components/moy/lab/clean-slate/clean-slate-b";

export const metadata: Metadata = {
  title: "Central de Estudos MOY — Clean Slate B",
  description: "Proposta B (Ateliê de Ritmo em Dois Atos) — Operação Clean Slate 06-C.4.",
  robots: { index: false, follow: false },
};

export default function CentralDeEstudosCleanSlateBPage() {
  return <MoyCleanSlateB />;
}
