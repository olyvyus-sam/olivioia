import type { Metadata } from "next";
import { inter, plusJakartaSans } from "@/lib/local-fonts";
import "@/components/moy/lab/moy-dobra-1-v3.css";
import "@/components/moy/lab/moy-guided-experience-v23.css";
import "@/components/moy/lab/moy-product-experience-v2.css";
import "@/components/moy/lab/moy-personalization.css";
import { MoyDobra1V3Hero } from "@/components/moy/lab/moy-dobra-1-v3-hero";
import { MoyGuidedExperienceV23 } from "@/components/moy/lab/moy-guided-experience-v23";
import { MoyProductExperienceV2 } from "@/components/moy/lab/moy-product-experience-v2";
import { MoyPersonalizationSection } from "@/components/moy/lab/moy-personalization-section";

export const metadata: Metadata = {
  title:
    "MOY — Landing Page Integrada com Personalização Inteligente (06-C.3.5)",
  description:
    "Avaliação integrada das quatro dobras MOY: Primeira Dobra v3, Segunda Dobra Guided Experience 2.3, Terceira Dobra Plano Diário MOY refinada e Quarta Dobra Personalização Inteligente (Proposta A revisada).",
};

export default function PersonalizacaoInteligentePage() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <main id="conteudo-principal">
        <MoyDobra1V3Hero />
        <MoyGuidedExperienceV23 />
        <MoyProductExperienceV2 id="plano-diario" />
        <MoyPersonalizationSection id="personalizacao" />
      </main>
    </div>
  );
}
