import type { Metadata } from "next";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { ContractVerifierClient } from "@/components/contracts/contract-verifier-client";

export const metadata: Metadata = {
  title: "Verificar Integridade de Contrato",
  description:
    "Verifique a autenticidade e integridade SHA-256 de contratos eletrônicos emitidos pela plataforma Olívio AI sem exposição de dados pessoais.",
  alternates: { canonical: "https://olivio.com.br/verificar-contrato" },
  robots: { index: true, follow: true },
};

export default function VerificarContratoPage() {
  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal">
      <PublicHeader />
      <section className="bg-navy text-cream py-5" style={{ borderBottom: "3px solid #D6B46A" }}>
        <div className="container py-2">
          <div className="olivio-kicker text-gold mb-2">Transparência • Contratação Eletrônica</div>
          <h1 className="h2 fw-bold text-cream mb-2">Verificação de Integridade de Contrato</h1>
          <p className="mb-0 small" style={{ color: "rgba(244, 241, 232, 0.84)", maxWidth: "700px" }}>
            Valide o código de verificação e o hash SHA-256 de um Contrato Eletrônico de Prestação de Serviços emitido pelo Olívio AI.
          </p>
        </div>
      </section>
      <main className="flex-grow-1 py-5">
        <div className="container">
          <ContractVerifierClient />
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
