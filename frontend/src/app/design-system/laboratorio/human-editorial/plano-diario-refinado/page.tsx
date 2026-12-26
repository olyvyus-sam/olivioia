import type { Metadata } from "next";
import { inter, plusJakartaSans } from "@/lib/local-fonts";
import "@/components/moy/lab/moy-dobra-1-v3.css";
import "@/components/moy/lab/moy-guided-experience-v23.css";
import "@/components/moy/lab/moy-product-experience-v2.css";
import { MoyDobra1V3Hero } from "@/components/moy/lab/moy-dobra-1-v3-hero";
import { MoyGuidedExperienceV23 } from "@/components/moy/lab/moy-guided-experience-v23";
import { MoyProductExperienceV2 } from "@/components/moy/lab/moy-product-experience-v2";

export const metadata: Metadata = {
  title: "MOY — Landing Page Integrada com Plano Diário Refinado (06-C.3.4.3)",
  description:
    "Avaliação integrada das três dobras MOY: Primeira Dobra v3 (congelada), Segunda Dobra Guided Experience 2.3 (congelada) e Terceira Dobra Plano Diário MOY refinada.",
};

export default function PlanoDiarioRefinadoPage() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <main id="conteudo-principal">
        <MoyDobra1V3Hero />
        <MoyGuidedExperienceV23 />
        <MoyProductExperienceV2 id="plano-diario" />
      </main>
    </div>
  );
}
