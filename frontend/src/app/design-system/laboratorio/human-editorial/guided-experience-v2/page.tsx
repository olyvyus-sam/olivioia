import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-dobra-1-v3.css";
import "@/components/moy/lab/moy-guided-experience-v2.css";
import "@/components/moy/lab/moy-product-experience.css";
import { MoyDobra1V3Hero } from "@/components/moy/lab/moy-dobra-1-v3-hero";
import { MoyGuidedExperienceV2 } from "@/components/moy/lab/moy-guided-experience-v2";
import { MoyProductExperienceSection } from "@/components/moy/lab/moy-product-experience-section";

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
  title: "MOY — Guided Experience 2.0 (Etapa 06-C.3.4.2-R2.1)",
  description:
    "Primeira Dobra v3 oficialmente aprovada integrada à nova Segunda Dobra MOY Guided Experience 2.0 (composição tripartida e altura estável) e à Terceira Dobra Plano Diário preservada.",
  robots: { index: false, follow: false },
};

export default function MoyGuidedExperienceV2Page() {
  return (
    <main
      data-moy-guided-v2-page="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#F4F1E8]`}
    >
      {/* 1. Primeira Dobra v3 — reutilizada diretamente e preservada integralmente */}
      <MoyDobra1V3Hero id="inicio" />

      {/* 2. Nova Segunda Dobra — MOY Guided Experience 2.0 (06-C.3.4.2-R2.1) */}
      <MoyGuidedExperienceV2 id="como-funciona" />

      {/* 3. Terceira Dobra — Plano Diário MOY preservada integralmente */}
      <MoyProductExperienceSection id="plano-diario" />
    </main>
  );
}
