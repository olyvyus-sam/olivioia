import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-product-experience.css";
import "@/components/moy/lab/moy-product-experience-v2.css";
import { MoyProductExperienceSection } from "@/components/moy/lab/moy-product-experience-section";
import { MoyProductExperienceV2 } from "@/components/moy/lab/moy-product-experience-v2";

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
  title: "MOY — Comparativo Terceira Dobra ANTES × DEPOIS (06-C.3.4.3)",
  description:
    "Comparação direta entre a versão anterior da terceira dobra (Product Experience v1) e a versão refinada (v2 — azul-marinho predominante e Grade Editorial Comum MOY).",
};

export default function PlanoDiarioRefinadoComparativoPage() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable} bg-[#061C38]`}>
      <header className="border-b border-white/10 bg-[#061C38] px-6 py-4 text-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#EA731A]">
              ETAPA 06-C.3.4.3 • COMPARADOR VISUAL
            </p>
            <h1 className="mt-1 text-xl font-extrabold">
              Terceira Dobra — Plano Diário MOY (ANTES × DEPOIS)
            </h1>
          </div>
          <nav className="flex flex-wrap gap-3 text-sm font-bold">
            <a href="#antes-v1" className="rounded-full bg-white/10 px-4 py-2 text-white hover:bg-white/20">
              ANTES (v1)
            </a>
            <a href="#depois-v2" className="rounded-full bg-[#EA731A] px-4 py-2 text-[#082446] hover:bg-[#F4832E]">
              DEPOIS (v2 Refinada)
            </a>
          </nav>
        </div>
      </header>

      <main>
        <section id="antes-v1">
          <div className="bg-[#1C2A3A] px-6 py-3 text-center text-xs font-extrabold uppercase tracking-[0.16em] text-[#F4F1E8]">
            ANTES — Versão anterior (Product Experience v1)
          </div>
          <MoyProductExperienceSection id="plano-diario-antes" />
        </section>

        <section id="depois-v2">
          <div className="bg-[#EA731A] px-6 py-3 text-center text-xs font-extrabold uppercase tracking-[0.16em] text-[#082446]">
            DEPOIS — Versão refinada (Product Experience v2 — Etapa 06-C.3.4.3)
          </div>
          <MoyProductExperienceV2 id="plano-diario" />
        </section>
      </main>
    </div>
  );
}
