import type { Metadata } from "next";
import { LandingTemplate } from "@/components/marketing/landing-template";
import { AREA_LANDING_PAGES } from "@/lib/landing-areas";
import { buildLandingMetadata } from "@/lib/landing-seo";

const config = AREA_LANDING_PAGES.administrativos;
export const metadata: Metadata = buildLandingMetadata(config);

export default function ConcursosAdministrativosPage() {
  return <LandingTemplate config={config} />;
}
