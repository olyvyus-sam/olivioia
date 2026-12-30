import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import { MOY_CANCELLATION_REFUND_DRAFT_DOC } from "@/lib/legal-documents-moy";

export const metadata: Metadata = {
  title: "Política de Cancelamento e Reembolso — MOY (Rascunho)",
  description:
    "Rascunho não publicado da Política de Cancelamento e Reembolso da MOY (Mind Over Yesterday). Documento pendente de aprovação do proprietário e revisão jurídica.",
  alternates: { canonical: "https://moy.ia.br/politica-de-cancelamento-e-reembolso" },
  robots: { index: false, follow: false },
};

export default function PoliticaDeCancelamentoReembolsoPage() {
  return (
    <LegalDocumentViewer
      doc={MOY_CANCELLATION_REFUND_DRAFT_DOC}
      brandLabel="Documento em Rascunho • MOY — Mind Over Yesterday"
    />
  );
}
