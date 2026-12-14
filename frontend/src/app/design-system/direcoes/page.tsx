import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyDirectionsComparator } from "@/components/moy/directions/directions-comparator";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MOY 06-C.2 — Comparador de Direções Visuais (Preview Privado)",
  robots: { index: false, follow: false },
};

export default function DirectionsComparatorPage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyDirectionsComparator />;
}
