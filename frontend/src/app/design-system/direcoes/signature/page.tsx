import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoySignatureView } from "@/components/moy/directions/signature-compare-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MOY Signature Consolidada — Direção Oficial | Preview Privado",
  robots: { index: false, follow: false },
};

export default function MoySignatureConsolidatedPage({
  searchParams,
}: {
  searchParams?: { compare?: string };
}) {
  if (!isDesignSystemGalleryEnabled()) {
    notFound();
  }
  const compareMode = searchParams?.compare === "c";
  return <MoySignatureView compareMode={compareMode} />;
}
