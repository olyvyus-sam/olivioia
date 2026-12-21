import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { TERMS_OF_USE_DOC } from "@/lib/legal-documents";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description:
    "Termos de Uso oficiais da plataforma MOY (https://moy.ia.br) — versão 1.0, atualizada em 5 de dezembro de 2026.",
  alternates: { canonical: "https://moy.ia.br/termos-de-uso" },
  robots: { index: true, follow: true },
};

export default function TermosDeUsoPage() {
  return <LegalDocumentViewer doc={TERMS_OF_USE_DOC} />;
}
