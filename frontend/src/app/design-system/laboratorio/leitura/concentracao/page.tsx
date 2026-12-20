import type { Metadata } from "next";
import { MoyReadingConcentration } from "@/components/moy/lab/leitura/moy-reading-concentration";

export const metadata: Metadata = {
  title: "Leitura e Concentração — MOY (06-C.5)",
  description:
    "Protótipo isolado da Etapa 06-C.5 (Leitura e Concentração) no Design System MOY com dados ilustrativos.",
  robots: { index: false, follow: false },
};

export default function MoyLeituraConcentracaoPage() {
  return <MoyReadingConcentration />;
}
