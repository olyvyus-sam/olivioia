import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-subscriber-hub-v2.css";
import { MoySubscriberHubV2 } from "@/components/moy/lab/moy-subscriber-hub-v2";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  style: ["normal", "italic"],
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
  title: "MOY — Central de Estudos v2 (Laboratório 06-C.4)",
  description:
    "Redesign editorial da Central de Estudos MOY — Plano de hoje, Primeiro acesso e Sessão em andamento com dados ilustrativos.",
};

export default function CentralDeEstudosV2Page() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <MoySubscriberHubV2 />
    </div>
  );
}
