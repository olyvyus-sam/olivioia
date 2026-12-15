import type { Metadata } from "next";
import { MoyExperienceHeroV2 } from "@/components/moy/lab/moy-experience-hero-v2";
import { MoySmartFlowV2 } from "@/components/moy/lab/moy-smart-flow-v2";
import { MoyProductExperienceSection } from "@/components/moy/lab/moy-product-experience-section";
import "@/components/moy/lab/moy-experience-v2.css";

export const metadata: Metadata = {
  title: "MOY — Product Experience: Human Intelligence (Experience v2)",
  description:
    "Redesign estrutural unificado das três seções da landing page MOY sob a direção MOY Product Experience — Human Intelligence.",
  robots: { index: false, follow: false },
};

export default function MoyExperienceV2Page() {
  return (
    <div className="moy-exp2-root" data-moy-experience-v2="true">
      <MoyExperienceHeroV2 id="inicio" />
      <MoySmartFlowV2 id="como-funciona" />
      <MoyProductExperienceSection id="plano-diario" />
    </div>
  );
}
