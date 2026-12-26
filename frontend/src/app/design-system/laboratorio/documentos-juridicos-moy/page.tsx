import type { Metadata } from "next";
import { LegalDocumentViewer } from "@/components/legal/legal-document-viewer";
import {
  MOY_TERMS_OF_USE_DOC,
  MOY_PRIVACY_POLICY_DOC,
} from "@/lib/legal-documents-moy";

export const metadata: Metadata = {
  title: "Revisão Jurídica MOY — Termos de Uso e Política de Privacidade (Preview)",
  robots: { index: false, follow: false },
};

export default function DocumentosJuridicosMoyReviewPage() {
  return (
    <div>
      <div
        style={{
          background: "#f4f1e8",
          borderBottom: "2px solid #ea731a",
          padding: "14px 20px",
          color: "#082446",
          fontSize: "0.9rem",
          textAlign: "center",
        }}
      >
        <strong>Minuta para aprovação (não publicada em moy.ia.br):</strong> Termos de Uso e Política de Privacidade institucionais da MOY (<code>1.0-MOY</code>). Os documentos históricos em <code>/termos-de-uso</code> e <code>/politica-de-privacidade</code> permanecem preservados com identificação original da Olívio AI.
      </div>
      <LegalDocumentViewer doc={MOY_TERMS_OF_USE_DOC} brandLabel="Documentação Oficial • MOY" />
      <LegalDocumentViewer doc={MOY_PRIVACY_POLICY_DOC} brandLabel="Documentação Oficial • MOY" />
    </div>
  );
}
