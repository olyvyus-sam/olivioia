import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-guided-experience-v21.css";
import "@/components/moy/lab/moy-guided-experience-v22.css";
import { MoyGuidedExperienceV21 } from "@/components/moy/lab/moy-guided-experience-v21";
import { MoyGuidedExperienceV22 } from "@/components/moy/lab/moy-guided-experience-v22";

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
  title: "MOY — Comparativo Guided Experience 2.1 × 2.2 (06-C.3.4.2-R2.3)",
  description:
    "Comparação direta em navegador real entre MOY Guided Experience 2.1 (mobile reprovado) e MOY Guided Experience 2.2 (correção mobile-first + desktop aprovado preservado).",
  robots: { index: false, follow: false },
};

export default function MoyGuidedExperienceV22ComparativoPage() {
  return (
    <main
      data-moy-guided-v22-comparativo="true"
      className={`${plusJakartaSans.variable} ${inter.variable} min-h-screen bg-[#082446] text-white`}
    >
      <header className="mx-auto max-w-[2400px] px-6 py-8 sm:px-10">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#EA731A]">
          Laboratório MOY · Etapa 06-C.3.4.2-R2.3
        </p>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
          Comparativo Real: Guided Experience 2.1 (antes) × Guided Experience 2.2 (depois)
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[#CBD9E8] sm:text-base">
          Verifique no mobile a eliminação total de truncamentos (Slide 05, cabeçalho, disciplinas e
          atividades), controles horizontais, barra de 5 marcadores sem botão órfão e preservação
          pixel a pixel do desktop aprovado.
        </p>
      </header>

      <section aria-label="Versão corrigida 2.2" className="border-t-4 border-[#EA731A]">
        <div className="bg-[#0F3460] px-6 py-3 text-sm font-bold text-white sm:px-10">
          DEPOIS — MOY Guided Experience 2.2 (zero truncamento mobile · Slide 05 reestruturado · desktop 2.1 preservado)
        </div>
        <MoyGuidedExperienceV22 id="como-funciona-v22" />
      </section>

      <section aria-label="Versão anterior 2.1" className="border-t-4 border-[#4A607A]">
        <div className="bg-[#1B2B40] px-6 py-3 text-sm font-bold text-[#CBD9E8] sm:px-10">
          ANTES — MOY Guided Experience 2.1 (referência desktop aprovada / mobile com truncamentos)
        </div>
        <MoyGuidedExperienceV21 id="como-funciona-v21" />
      </section>
    </main>
  );
}
