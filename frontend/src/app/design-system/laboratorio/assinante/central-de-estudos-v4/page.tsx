import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-subscriber-hub-v2.css";
import "@/components/moy/lab/moy-subscriber-hub-v4.css";
import { MoySubscriberHubV4 } from "@/components/moy/lab/moy-subscriber-hub-v4";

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
  title: "MOY — Mesa de estudo · Central de Estudos v4 (Laboratório 06-C.4)",
  description:
    "Proposta 'Mesa de estudo' (v4) para o Estado B ('Hoje') da Central de Estudos MOY com dados ilustrativos.",
};

export default function CentralDeEstudosV4Page() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <MoySubscriberHubV4 />
    </div>
  );
}
