import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { MOY_PRIVACY_POLICY_DOC } from "@/lib/legal-documents-moy";

export const metadata: Metadata = {
  title: "Política de Privacidade — MOY (1.0-MOY Institucional)",
  description:
    "Minuta da Política de Privacidade institucional da MOY (versão 1.0-MOY). A rota canônica é /politica-de-privacidade e os documentos históricos permanecem preservados para auditoria.",
  alternates: { canonical: "https://moy.ia.br/politica-de-privacidade" },
  robots: { index: false, follow: false },
};

export default function PoliticaDePrivacidadeMoyPage() {
  return <LegalDocumentViewer doc={MOY_PRIVACY_POLICY_DOC} brandLabel="Documentação Oficial • MOY" />;
}
