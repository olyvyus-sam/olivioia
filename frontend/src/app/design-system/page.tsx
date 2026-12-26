import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDesignSystemGalleryEnabled } from "@/lib/design-system/gallery-guard";
import { DesignSystemGalleryClient } from "./gallery-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MOY Design System — Galeria Oficial (Preview Privado)",
  description:
    "Galeria interativa privada do Design System oficial da MOY (Etapa 06-C). Uso exclusivo em desenvolvimento e homologação.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DesignSystemPage() {
  if (!isDesignSystemGalleryEnabled()) {
    notFound();
  }

  return <DesignSystemGalleryClient />;
}
