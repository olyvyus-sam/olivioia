import type { Metadata } from "next";
import { inter, plusJakartaSans } from "@/lib/local-fonts";
import "@/components/moy/lab/moy-subscriber-hub-v2.css";
import { MoySubscriberHubV2 } from "@/components/moy/lab/moy-subscriber-hub-v2";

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
