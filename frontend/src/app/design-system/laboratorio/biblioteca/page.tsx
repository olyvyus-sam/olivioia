import type { Metadata } from "next";
import { MoyVisualLibrary } from "@/components/moy/lab/moy-visual-library";

export const metadata: Metadata = {
  title: "Biblioteca Visual Navegável — Design System MOY",
  description:
    "Catálogo navegável de marca, composição, interface do assinante (Proposta B) e comportamento de controles do Design System MOY.",
  robots: { index: false, follow: false },
};

export default function MoyVisualLibraryPage() {
  return <MoyVisualLibrary />;
}
