import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { MOY_TERMS_OF_USE_DOC } from "@/lib/legal-documents-moy";

export const metadata: Metadata = {
  title: "Termos de Uso — MOY (1.0-MOY Institucional)",
  description:
    "Minuta dos Termos de Uso institucionais da MOY (versão 1.0-MOY). A rota canônica é /termos-de-uso e os documentos históricos permanecem preservados para auditoria.",
  alternates: { canonical: "https://moy.ia.br/termos-de-uso" },
  robots: { index: false, follow: false },
};

export default function TermosDeUsoMoyPage() {
  return <LegalDocumentViewer doc={MOY_TERMS_OF_USE_DOC} brandLabel="Documentação Oficial • MOY" />;
}
