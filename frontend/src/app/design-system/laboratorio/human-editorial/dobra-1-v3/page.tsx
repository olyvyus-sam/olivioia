import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-dobra-1-v3.css";
import "@/components/moy/lab/moy-experience-v2.css";
import "@/components/moy/lab/moy-product-experience.css";
import { MoyDobra1V3Hero } from "@/components/moy/lab/moy-dobra-1-v3-hero";
import { MoySmartFlowV2 } from "@/components/moy/lab/moy-smart-flow-v2";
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
  title: "MOY — Primeira Dobra v3 (Etapa 06-C.3.4.2-R1)",
  description:
    "Reconstrução definitiva da primeira dobra MOY orientada pela referência visual aprovada, integrada às seções existentes para avaliação completa.",
  robots: { index: false, follow: false },
};

export default function MoyDobra1V3Page() {
  return (
    <main
      data-moy-dobra-1-v3="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#F4F1E8]`}
    >
      {/* 1. Primeira Dobra v3 (06-C.3.4.2-R1) — reconstruída conforme referência aprovada */}
      <MoyDobra1V3Hero id="inicio" />

      {/* 2. Segunda Seção — reutilizada intacta para navegação e contexto */}
      <MoySmartFlowV2 id="como-funciona" />

      {/* 3. Terceira Seção — reutilizada intacta preservando Plano Diário e anéis */}
      <MoyProductExperienceSection id="plano-diario" />
    </main>
  );
}
