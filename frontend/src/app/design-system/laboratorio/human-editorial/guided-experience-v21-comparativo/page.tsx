import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-guided-experience-v2.css";
import "@/components/moy/lab/moy-guided-experience-v21.css";
import { MoyGuidedExperienceV2 } from "@/components/moy/lab/moy-guided-experience-v2";
import { MoyGuidedExperienceV21 } from "@/components/moy/lab/moy-guided-experience-v21";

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
  title: "MOY — Comparativo Guided Experience 2.0 × 2.1 (06-C.3.4.2-R2.2)",
  description:
    "Comparação direta em navegador real entre MOY Guided Experience 2.0 (R2.1) e MOY Guided Experience 2.1 (R2.2).",
  robots: { index: false, follow: false },
};

export default function MoyGuidedExperienceV21ComparativoPage() {
  return (
    <main
      data-moy-guided-v21-comparativo="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#082446] text-white`}
    >
      <header className="mx-auto max-w-[2400px] px-6 py-8 sm:px-10">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#EA731A]">
          Laboratório MOY · Etapa 06-C.3.4.2-R2.2
        </p>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
          Comparativo Real: Guided Experience 2.0 (anterior) × Guided Experience 2.1 (nova)
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[#CBD9E8] sm:text-base">
          Compare área útil horizontal (especialmente em 1920px–2560px / zoom 75%), distribuição
          30/40/30, alinhamento exato das bases das 3 colunas, eliminação de alturas artificiais e
          independência dos 3 módulos no mobile.
        </p>
      </header>

      <section aria-label="Versão nova 2.1" className="border-t-4 border-[#EA731A]">
        <div className="bg-[#0F3460] px-6 py-3 text-sm font-bold text-white sm:px-10">
          NOVA — MOY Guided Experience 2.1 (max-width 2400px · 30/40/30 · bases alinhadas · intrínseco · mobile solto)
        </div>
        <MoyGuidedExperienceV21 id="como-funciona-v21" />
      </section>

      <section aria-label="Versão anterior 2.0" className="border-t-4 border-[#4A607A]">
        <div className="bg-[#1B2B40] px-6 py-3 text-sm font-bold text-[#CBD9E8] sm:px-10">
          ANTERIOR — MOY Guided Experience 2.0 (max-width 1800px · 28/44/28 · min-height 960/840px)
        </div>
        <MoyGuidedExperienceV2 id="como-funciona-v20" />
      </section>
    </main>
  );
}
