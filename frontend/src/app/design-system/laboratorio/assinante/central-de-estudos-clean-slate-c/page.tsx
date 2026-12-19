import type { Metadata } from "next";
import { MoyCleanSlateC } from "@/components/moy/lab/clean-slate/clean-slate-c";

export const metadata: Metadata = {
  title: "Central de Estudos MOY — Clean Slate C",
  description: "Proposta C (Mesa de Imersão Split-Screen Editorial) — Operação Clean Slate 06-C.4.",
  robots: { index: false, follow: false },
};

export default function CentralDeEstudosCleanSlateCPage() {
  return <MoyCleanSlateC />;
}
