import type { Metadata } from "next";
import { MoyCleanSlateA } from "@/components/moy/lab/clean-slate/clean-slate-a";

export const metadata: Metadata = {
  title: "Central de Estudos MOY — Clean Slate A",
  description: "Proposta A (Estúdio Editorial em Palco Contínuo) — Operação Clean Slate 06-C.4.",
  robots: { index: false, follow: false },
};

export default function CentralDeEstudosCleanSlateAPage() {
  return <MoyCleanSlateA />;
}
