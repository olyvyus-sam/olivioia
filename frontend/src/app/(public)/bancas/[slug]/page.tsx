import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingTemplate } from "@/components/marketing/landing-template";
import { BOARD_LANDING_PAGES, VALIDATED_BOARD_SLUGS } from "@/lib/landing-boards";
import { buildLandingMetadata } from "@/lib/landing-seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return VALIDATED_BOARD_SLUGS.map((slug) => ({ slug }));
}

export function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Metadata {
  const config = BOARD_LANDING_PAGES[params.slug];
  if (!config) return {};
  return buildLandingMetadata(config);
}

export default function BancaLandingPage({
  params,
}: {
  params: { slug: string };
}) {
  const config = BOARD_LANDING_PAGES[params.slug];
  if (!config) notFound();
  return <LandingTemplate config={config} />;
}
