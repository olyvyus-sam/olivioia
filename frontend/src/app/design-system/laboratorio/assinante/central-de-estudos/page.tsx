import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "@/components/moy/lab/moy-subscriber-hub.css";
import { MoySubscriberHub } from "@/components/moy/lab/moy-subscriber-hub";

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
  title: "MOY — Central de Estudos do Assinante (Laboratório 06-C.4)",
  description:
    "Protótipo visual interativo da Etapa 06-C.4 (Experiência Visual do Assinante): Primeiro acesso, Plano de hoje e Sessão em andamento com retomada.",
};

export default function CentralDeEstudosLabPage() {
  return (
    <div className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <MoySubscriberHub />
    </div>
  );
}
