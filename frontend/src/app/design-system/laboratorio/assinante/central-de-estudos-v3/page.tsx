import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-subscriber-hub-v2.css";
import "@/components/moy/lab/moy-subscriber-hub-v3.css";
import { MoySubscriberHubV3 } from "@/components/moy/lab/moy-subscriber-hub-v3";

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
  title: "MOY — Hoje · Central de Estudos v3 (Laboratório 06-C.4)",
  description:
    "Redesign do Estado B ('Hoje') da Central de Estudos MOY — agenda única de uso diário com dados ilustrativos.",
};

export default function CentralDeEstudosV3Page() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <MoySubscriberHubV3 />
    </div>
  );
}
