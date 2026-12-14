import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { MoyHumanEditorialHero } from "@/components/moy/lab/human-editorial-hero";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MOY — Primeira Dobra Human Editorial (06-C.3.2-C) | Preview Privado",
  robots: { index: false, follow: false },
};

export default function MoyHumanEditorialPage() {
  if (!isDesignSystemGalleryEnabled()) {
    notFound();
  }
  return <MoyHumanEditorialHero />;
}
