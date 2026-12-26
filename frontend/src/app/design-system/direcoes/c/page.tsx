import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyProposalCSignature } from "@/components/moy/directions/proposal-c-signature";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Proposta C — MOY Signature (Preview Privado)",
  robots: { index: false, follow: false },
};

export default function ProposalCPage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyProposalCSignature />;
}
