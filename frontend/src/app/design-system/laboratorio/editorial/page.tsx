import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyProposalDEditorial } from "@/components/moy/lab/proposal-d-editorial";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Proposta D — MOY Signature Editorial | Laboratório Privado",
  robots: { index: false, follow: false },
};

export default function MoyLabEditorialPage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyProposalDEditorial />;
}
