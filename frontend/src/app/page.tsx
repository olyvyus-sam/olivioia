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
import {
  MoyFaqSection,
  MoyFinalCtaSection,
} from "@/components/moy/lab/landing-06e/moy-faq-cta-sections";
import { MoyFooter } from "@/components/moy/lab/landing-06f/moy-footer";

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
  title: "MOY — Mind Over Yesterday | Inteligência Estratégica para Concursos",
  description:
    "Supere o ontem. Conquiste o amanhã. Plataforma brasileira de inteligência estratégica para preparação em concursos públicos. Comece com 7 dias grátis sem cartão.",
  alternates: { canonical: "https://moy.ia.br/" },
  robots:
    process.env.NEXT_PUBLIC_MOY_ALLOW_INDEX === "true"
      ? { index: true, follow: true }
      : { index: false, follow: false },
};

export default function HomePage() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <main id="conteudo-principal">
        <MoyDobra1V3Hero />
        <MoyGuidedExperienceV23 />
        <MoyProductExperienceV2 id="plano-diario" />
        <MoyPersonalizationSection id="personalizacao" />
        <MoyPlansSection id="planos" />
        <MoyFaqSection id="faq" />
        <MoyFinalCtaSection id="teste-gratis" />
      </main>
      <MoyFooter id="rodape" />
    </div>
  );
}
