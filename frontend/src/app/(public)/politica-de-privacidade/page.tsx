import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { MOY_PRIVACY_POLICY_DOC } from "@/lib/legal-documents-moy";

export const metadata: Metadata = {
  title: "Política de Privacidade — MOY",
  description:
    "Política de Privacidade da MOY (Mind Over Yesterday) em conformidade com a LGPD — minuta institucional 1.0-MOY em revisão; versão comercial em rascunho.",
  alternates: { canonical: "https://moy.ia.br/politica-de-privacidade" },
  robots: { index: false, follow: true },
};

export default function PoliticaDePrivacidadePage() {
  return (
    <LegalDocumentViewer
      doc={MOY_PRIVACY_POLICY_DOC}
      brandLabel="Documentação Oficial • MOY — Mind Over Yesterday"
    />
  );
}
