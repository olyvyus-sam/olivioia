import type { Metadata } from "next";
import { inter, plusJakartaSans } from "@/lib/local-fonts";
import "@/components/moy/lab/moy-subscriber-hub.css";
import { MoySubscriberHub } from "@/components/moy/lab/moy-subscriber-hub";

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
