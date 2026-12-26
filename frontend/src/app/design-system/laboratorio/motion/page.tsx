import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyProposalEMotion } from "@/components/moy/lab/proposal-e-motion";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Proposta E — MOY Signature Motion | Laboratório Privado",
  robots: { index: false, follow: false },
};

export default function MoyLabMotionPage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyProposalEMotion />;
}
