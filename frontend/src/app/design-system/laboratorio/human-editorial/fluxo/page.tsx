import type { Metadata } from "next";
import { MoyHumanEditorialHero } from "@/components/moy/lab/human-editorial-hero";
import { MoySmartFlowSection } from "@/components/moy/lab/moy-smart-flow-section";

export const metadata: Metadata = {
  title: "MOY — Human Editorial + Fluxo Inteligente MOY",
  description:
    "Composição integrada da primeira dobra Human Editorial aprovada e da segunda seção interativa Fluxo Inteligente MOY.",
  robots: { index: false, follow: false },
};

export default function MoyHumanEditorialFluxoPage() {
  return (
    <div data-moy-integrated-page="true">
      <MoyHumanEditorialHero smartFlowAnchorId="como-funciona" />
      <MoySmartFlowSection id="como-funciona" />
    </div>
  );
}
