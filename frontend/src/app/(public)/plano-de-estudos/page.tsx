import type { Metadata } from "next";
import { LandingTemplate } from "@/components/marketing/landing-template";
import { FEATURE_LANDING_PAGES } from "@/lib/landing-features";
import { buildLandingMetadata } from "@/lib/landing-seo";

const config = FEATURE_LANDING_PAGES["plano-de-estudos"];
export const metadata: Metadata = buildLandingMetadata(config);

export default function PlanoDeEstudosPage() {
  return <LandingTemplate config={config} />;
}
