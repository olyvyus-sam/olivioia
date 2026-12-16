import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-dobra-1-v3.css";
import "@/components/moy/lab/moy-guided-experience-v22.css";
import "@/components/moy/lab/moy-product-experience.css";
import { MoyDobra1V3Hero } from "@/components/moy/lab/moy-dobra-1-v3-hero";
import { MoyGuidedExperienceV22 } from "@/components/moy/lab/moy-guided-experience-v22";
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
  title: "MOY — Guided Experience 2.2 (Etapa 06-C.3.4.2-R2.3)",
  description:
    "Primeira Dobra v3 oficialmente aprovada integrada à Segunda Dobra MOY Guided Experience 2.2 (desktop aprovado 100% preservado + mobile-first com leitura integral e zero truncamento) e à Terceira Dobra Plano Diário preservada.",
  robots: { index: false, follow: false },
};

export default function MoyGuidedExperienceV22Page() {
  return (
    <main
      data-moy-guided-v22-page="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#F4F1E8]`}
    >
      {/* 1. Primeira Dobra v3 — preservada integralmente */}
      <MoyDobra1V3Hero id="inicio" />

      {/* 2. Segunda Dobra — MOY Guided Experience 2.2 (06-C.3.4.2-R2.3) */}
      <MoyGuidedExperienceV22 id="como-funciona" />

      {/* 3. Terceira Dobra — Plano Diário MOY preservada integralmente */}
      <MoyProductExperienceSection id="plano-diario" />
    </main>
  );
}
