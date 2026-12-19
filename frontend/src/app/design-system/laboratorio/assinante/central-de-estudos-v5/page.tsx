import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-subscriber-hub-v2.css";
import "@/components/moy/lab/moy-subscriber-hub-v5.css";
import { MoySubscriberHubV5 } from "@/components/moy/lab/moy-subscriber-hub-v5";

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
  title: "MOY — Hoje · Central de Estudos v5 (Azul-marinho · 06-C.4)",
  description:
    "Proposta em azul-marinho contínuo (#082446) para a tela 'Hoje' da Central de Estudos MOY com dados ilustrativos.",
};

export default function CentralDeEstudosV5Page() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <MoySubscriberHubV5 />
    </div>
  );
}
