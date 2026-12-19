import type { Metadata } from "next";
import { MoySubscriberHubV6 } from "@/components/moy/lab/moy-subscriber-hub-v6";

export const metadata: Metadata = {
  title: "Central de Estudos MOY — Reconstrução (06-C.4 v6)",
  description:
    "Jornada integrada da Central de Estudos MOY no laboratório de Design System (dados ilustrativos).",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CentralDeEstudosV6Page() {
  return <MoySubscriberHubV6 />;
}
