import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { PRIVACY_POLICY_DOC } from "@/lib/legal-documents";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description:
    "Política de Privacidade oficial do Olívio AI em conformidade com a LGPD (Lei nº 13.709/2018) e o Marco Civil da Internet — versão 1.0.",
  alternates: { canonical: "https://olivio.com.br/politica-de-privacidade" },
  robots: { index: true, follow: true },
};

export default function PoliticaDePrivacidadePage() {
  return <LegalDocumentViewer doc={PRIVACY_POLICY_DOC} />;
}
