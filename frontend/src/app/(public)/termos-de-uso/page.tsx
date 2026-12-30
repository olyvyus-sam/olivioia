import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { MOY_TERMS_OF_USE_DOC } from "@/lib/legal-documents-moy";

export const metadata: Metadata = {
  title: "Termos de Uso — MOY",
  description:
    "Termos de Uso da MOY (Mind Over Yesterday) — minuta institucional 1.0-MOY. Documento em revisão; a versão comercial está em rascunho pendente de aprovação e revisão jurídica.",
  alternates: { canonical: "https://moy.ia.br/termos-de-uso" },
  robots: { index: false, follow: true },
};

export default function TermosDeUsoPage() {
  return (
    <LegalDocumentViewer
      doc={MOY_TERMS_OF_USE_DOC}
      brandLabel="Documentação Oficial • MOY — Mind Over Yesterday"
    />
  );
}
