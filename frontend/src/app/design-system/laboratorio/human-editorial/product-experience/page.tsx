import type { Metadata } from "next";
import { MoyHumanEditorialHero } from "@/components/moy/lab/human-editorial-hero";
import { MoySmartFlowSection } from "@/components/moy/lab/moy-smart-flow-section";
import { MoyProductExperienceSection } from "@/components/moy/lab/moy-product-experience-section";

export const metadata: Metadata = {
  title: "MOY — Product Experience (Proposta D · Etapa 06-C.3.4.2)",
  description:
    "Composição integrada das três seções da landing page MOY com a Proposta D (MOY Product Experience) na terceira seção.",
  robots: { index: false, follow: false },
};

export default function MoyProductExperiencePage() {
  return (
    <div data-moy-integrated-3sections="proposal-d">
      <MoyHumanEditorialHero smartFlowAnchorId="como-funciona" />
      <MoySmartFlowSection id="como-funciona" />
      <MoyProductExperienceSection id="plano-diario" />
    </div>
  );
}
