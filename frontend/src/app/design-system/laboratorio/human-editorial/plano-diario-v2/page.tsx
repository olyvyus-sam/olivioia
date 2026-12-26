import type { Metadata } from "next";
import { MoyHumanEditorialHero } from "@/components/moy/lab/human-editorial-hero";
import { MoySmartFlowSection } from "@/components/moy/lab/moy-smart-flow-section";
import { MoyDailyPlanRefinedSection } from "@/components/moy/lab/moy-daily-plan-refined-section";

export const metadata: Metadata = {
  title: "MOY — Plano Diário MOY (Versão Refinada 06-C.3.4.1)",
  description:
    "Composição integrada das três seções da landing page MOY com o refinamento editorial e espacial da terceira seção (Plano Diário MOY).",
  robots: { index: false, follow: false },
};

export default function MoyHumanEditorialPlanoDiarioV2Page() {
  return (
    <div data-moy-integrated-3sections="v2-refined">
      <MoyHumanEditorialHero smartFlowAnchorId="como-funciona" />
      <MoySmartFlowSection id="como-funciona" />
      <MoyDailyPlanRefinedSection id="plano-diario" />
    </div>
  );
}
