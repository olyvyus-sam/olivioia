import type { Metadata } from "next";
import { inter, plusJakartaSans } from "@/lib/local-fonts";
import "@/components/moy/lab/moy-subscriber-hub-v2.css";
import "@/components/moy/lab/moy-subscriber-hub-v4.css";
import { MoySubscriberHubV4 } from "@/components/moy/lab/moy-subscriber-hub-v4";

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
