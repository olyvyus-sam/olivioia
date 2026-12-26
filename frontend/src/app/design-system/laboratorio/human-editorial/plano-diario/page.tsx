import type { Metadata } from "next";
import { MoyHumanEditorialHero } from "@/components/moy/lab/human-editorial-hero";
import { MoySmartFlowSection } from "@/components/moy/lab/moy-smart-flow-section";
import { MoyDailyPlanSection } from "@/components/moy/lab/moy-daily-plan-section";

export const metadata: Metadata = {
  title: "MOY — Human Editorial + Fluxo Inteligente + Plano Diário MOY",
  description:
    "Composição integrada das três seções da landing page MOY: Primeira Dobra Human Editorial, Fluxo Inteligente MOY e Plano Diário MOY.",
  robots: { index: false, follow: false },
};

export default function MoyHumanEditorialPlanoDiarioPage() {
  return (
    <div data-moy-integrated-3sections="true">
      <MoyHumanEditorialHero smartFlowAnchorId="como-funciona" />
      <MoySmartFlowSection id="como-funciona" />
      <MoyDailyPlanSection id="plano-diario" />
    </div>
  );
}
