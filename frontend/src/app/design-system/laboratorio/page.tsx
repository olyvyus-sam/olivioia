import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyLabComparator } from "@/components/moy/lab/lab-comparator";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Laboratório de Inovação Visual MOY — Comparador (06-C.3.1)",
  robots: { index: false, follow: false },
};

export default function MoyLabComparatorPage() {
  if (!isDesignSystemGalleryEnabled()) notFound();
  return <MoyLabComparator />;
}
