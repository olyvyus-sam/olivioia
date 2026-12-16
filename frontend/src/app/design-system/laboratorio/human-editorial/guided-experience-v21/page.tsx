import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-dobra-1-v3.css";
import "@/components/moy/lab/moy-guided-experience-v21.css";
import "@/components/moy/lab/moy-product-experience.css";
import { MoyDobra1V3Hero } from "@/components/moy/lab/moy-dobra-1-v3-hero";
import { MoyGuidedExperienceV21 } from "@/components/moy/lab/moy-guided-experience-v21";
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
  title: "MOY — Guided Experience 2.1 (Etapa 06-C.3.4.2-R2.2)",
  description:
    "Primeira Dobra v3 oficialmente aprovada integrada à Segunda Dobra MOY Guided Experience 2.1 (área útil ampliada, 30/40/30, alinhamento exato das bases e 3 módulos independentes no mobile) e à Terceira Dobra Plano Diário preservada.",
  robots: { index: false, follow: false },
};

export default function MoyGuidedExperienceV21Page() {
  return (
    <main
      data-moy-guided-v21-page="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#F4F1E8]`}
    >
      {/* 1. Primeira Dobra v3 — reutilizada diretamente e preservada integralmente */}
      <MoyDobra1V3Hero id="inicio" />

      {/* 2. Nova Segunda Dobra — MOY Guided Experience 2.1 (06-C.3.4.2-R2.2) */}
      <MoyGuidedExperienceV21 id="como-funciona" />

      {/* 3. Terceira Dobra — Plano Diário MOY preservada integralmente */}
      <MoyProductExperienceSection id="plano-diario" />
    </main>
  );
}
