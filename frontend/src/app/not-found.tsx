import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Compass, Home, Layers, Sparkles } from "lucide-react";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";

export const metadata: Metadata = {
  title: "Página não encontrada (404)",
  description:
    "O endereço acessado não existe ou foi movido. Volte para a página inicial do Olivio AI ou explore nossos planos e bancas.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal overflow-x-hidden">
      <PublicHeader />
      <main id="main-content" className="flex-grow-1 d-flex align-items-center py-5">
        <div className="container py-4">
          <div
            className="mx-auto bg-white rounded-4 p-4 p-md-5 shadow-sm text-center"
            style={{ maxWidth: "680px", border: "1px solid rgba(20, 43, 69, 0.1)" }}
          >
            <div
              className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-3 small fw-semibold"
              style={{
                backgroundColor: "rgba(20, 43, 69, 0.08)",
                color: "#142B45",
              }}
            >
              <Compass size={15} aria-hidden="true" />
              <span>Erro 404 — Endereço não encontrado</span>
            </div>

            <h1 className="h2 fw-bold text-navy font-display mb-3">
              Não encontramos esta página no Olivio AI.
            </h1>

            <p className="text-secondary mb-4" style={{ lineHeight: 1.65 }}>
              O link pode estar desatualizado ou digitado incorretamente. Use um dos atalhos
              abaixo para continuar sua preparação estratégica para concursos públicos.
            </p>

            <div className="d-flex flex-wrap justify-content-center gap-2 mb-4">
              <Link
                href="/"
                className="btn btn-navy px-4 py-2 d-inline-flex align-items-center gap-2 fw-semibold"
              >
                <Home size={16} aria-hidden="true" />
                <span>Voltar ao início</span>
              </Link>
              <Link
                href="/register?origem=404"
                className="btn btn-gold px-4 py-2 d-inline-flex align-items-center gap-2 fw-semibold"
              >
                <Sparkles size={16} aria-hidden="true" />
                <span>Testar 7 dias grátis</span>
              </Link>
              <Link
                href="/planos"
                className="btn btn-outline-navy px-4 py-2 d-inline-flex align-items-center gap-2 fw-semibold"
              >
                <Layers size={16} aria-hidden="true" />
                <span>Ver planos</span>
              </Link>
            </div>

            <div className="pt-3 border-top d-flex flex-wrap justify-content-center gap-3 small">
              <Link href="/bancas" className="text-forest fw-semibold text-decoration-none">
                Bancas examinadoras
              </Link>
              <Link href="/analise-de-edital" className="text-forest fw-semibold text-decoration-none">
                Análise de edital com IA
              </Link>
              <Link href="/guias" className="text-forest fw-semibold text-decoration-none">
                Guias de preparação
              </Link>
              <Link href="/contato" className="text-forest fw-semibold text-decoration-none">
                <ArrowLeft size={13} className="me-1" aria-hidden="true" />
                Falar com o suporte
              </Link>
            </div>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
