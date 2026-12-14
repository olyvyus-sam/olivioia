import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyProposalFImmersive } from "@/components/moy/lab/proposal-f-immersive";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Proposta F — MOY Signature Immersive | Laboratório Privado",
  robots: { index: false, follow: false },
};

export default function MoyLabImmersivePage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyProposalFImmersive />;
}
