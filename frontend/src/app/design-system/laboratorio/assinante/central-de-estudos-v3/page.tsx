import type { Metadata } from "next";
import { inter, plusJakartaSans } from "@/lib/local-fonts";
import "@/components/moy/lab/moy-subscriber-hub-v2.css";
import "@/components/moy/lab/moy-subscriber-hub-v3.css";
import { MoySubscriberHubV3 } from "@/components/moy/lab/moy-subscriber-hub-v3";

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
