import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-dobra-1-v3.css";
import "@/components/moy/lab/moy-guided-experience-v23.css";
import "@/components/moy/lab/moy-product-experience-v2.css";
import "@/components/moy/lab/moy-personalization.css";
import { MoyDobra1V3Hero } from "@/components/moy/lab/moy-dobra-1-v3-hero";
import { MoyGuidedExperienceV23 } from "@/components/moy/lab/moy-guided-experience-v23";
import { MoyProductExperienceV2 } from "@/components/moy/lab/moy-product-experience-v2";
import { MoyPersonalizationSection } from "@/components/moy/lab/moy-personalization-section";
import { MoyPlansSection } from "@/components/moy/lab/planos/moy-plans-section";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MOY — Quinta Dobra: Planos e Assinaturas (Proposta B · Preview Isolado)",
  description:
    "Preview isolado das quatro dobras homologadas seguidas pela quinta dobra Planos e Assinaturas (Proposta B), com botões demonstrativos e sem cobrança real.",
  robots: { index: false, follow: false },
};

export default function PlanosAssinaturasPreviewPage() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <main id="conteudo-principal">
        <MoyDobra1V3Hero />
        <MoyGuidedExperienceV23 />
        <MoyProductExperienceV2 id="plano-diario" />
        <MoyPersonalizationSection id="personalizacao" />
        <MoyPlansSection id="planos" />
      </main>
    </div>
  );
}
