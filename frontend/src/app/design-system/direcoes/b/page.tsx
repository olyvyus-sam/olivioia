import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyProposalBIntelligence } from "@/components/moy/directions/proposal-b-intelligence";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Proposta B — MOY Intelligence (Preview Privado)",
  robots: { index: false, follow: false },
};

export default function ProposalBPage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyProposalBIntelligence />;
}
