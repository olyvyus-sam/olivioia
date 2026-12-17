import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-personalization.css";
import { MoyPersonalizationSection } from "@/components/moy/lab/moy-personalization-section";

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
  title: "MOY — Comparador Visual Quarta Dobra (06-C.3.5)",
  description:
    "Comparação visual entre a referência conceitual aprovada (Proposta A revisada) e a implementação real interativa da Quarta Dobra MOY.",
};

export default function PersonalizacaoComparativoPage() {
  return (
    <div
      className={`${plusJakartaSans.variable} ${inter.variable}`}
      style={{ backgroundColor: "#F4F1E8", minHeight: "100vh", color: "#082446" }}
    >
      <header
        style={{
          padding: "20px 24px",
          borderBottom: "1px solid rgba(8, 36, 70, 0.12)",
          backgroundColor: "#FFFFFF",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div>
          <p
            style={{
              margin: 0,
              fontSize: "0.75rem",
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#C2550A",
            }}
          >
            ETAPA 06-C.3.5 — COMPARADOR VISUAL
          </p>
          <h1
            style={{
              margin: "4px 0 0 0",
              fontSize: "1.25rem",
              fontWeight: 800,
              color: "#082446",
            }}
          >
            Quarta Dobra MOY — Personalização Inteligente (Proposta A Revisada)
          </h1>
        </div>
        <a
          href="/design-system/laboratorio/human-editorial/personalizacao-inteligente#personalizacao"
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "10px 16px",
            borderRadius: "10px",
            backgroundColor: "#082446",
            color: "#FFFFFF",
            fontWeight: 700,
            textDecoration: "none",
            fontSize: "0.9375rem",
          }}
        >
          Abrir página integrada (4 dobras) →
        </a>
      </header>

      <main style={{ padding: "24px 0" }}>
        <div
          style={{
            maxWidth: "1680px",
            margin: "0 auto 16px auto",
            padding: "0 24px",
            fontSize: "0.9375rem",
            color: "#082446",
          }}
        >
          Implementação real isolada (HTML/CSS/React interativo) para inspeção
          direta em qualquer resolução e escala textual:
        </div>
        <MoyPersonalizationSection id="personalizacao-isolada" />
      </main>
    </div>
  );
}
