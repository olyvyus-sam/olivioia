import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { MOY_TERMS_OF_USE_DOC } from "@/lib/legal-documents-moy";

export const metadata: Metadata = {
  title: "Termos de Uso — MOY (1.0-MOY Institucional)",
  description:
    "Minuta dos Termos de Uso institucionais da MOY (versão 1.0-MOY). Os documentos históricos da Olívio AI permanecem preservados em /termos-de-uso.",
  alternates: { canonical: "https://moy.ia.br/termos-de-uso-moy" },
  robots: { index: false, follow: false },
};

export default function TermosDeUsoMoyPage() {
  return <LegalDocumentViewer doc={MOY_TERMS_OF_USE_DOC} brandLabel="Documentação Oficial • MOY" />;
}
