import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyProposalAEditorial } from "@/components/moy/directions/proposal-a-editorial";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Proposta A — MOY Editorial (Preview Privado)",
  robots: { index: false, follow: false },
};

export default function ProposalAPage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyProposalAEditorial />;
}
