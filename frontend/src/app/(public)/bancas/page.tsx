import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { BOARD_LANDING_PAGES, VALIDATED_BOARD_SLUGS } from "@/lib/landing-boards";

export const metadata: Metadata = {
  title: "Bancas Examinadoras — Raio-X da Banca para Concursos",
  description:
    "Explore a preparação orientada por banca examinadora no Olivio AI: Cebraspe, FGV, FCC, VUNESP, Legalle, Instituto AOCP e IBFC.",
  alternates: { canonical: "https://olivio.com.br/bancas" },
  openGraph: {
    title: "Bancas Examinadoras para Concursos | OLIVIO AI",
    description:
      "Prepare-se no estilo exato da sua banca: Cebraspe, FGV, FCC, VUNESP, Legalle, Instituto AOCP e IBFC.",
    url: "https://olivio.com.br/bancas",
    type: "website",
    locale: "pt_BR",
    siteName: "OLIVIO AI",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Bancas Examinadoras Olivio AI" }],
  },
};

export default function BancasHubPage() {
  const boards = VALIDATED_BOARD_SLUGS.map((slug) => BOARD_LANDING_PAGES[slug]).filter(Boolean);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Bancas Examinadoras — OLIVIO AI",
        url: "https://olivio.com.br/bancas",
        inLanguage: "pt-BR",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: "https://olivio.com.br" },
          { "@type": "ListItem", position: 2, name: "Bancas Examinadoras", item: "https://olivio.com.br/bancas" },
        ],
      },
    ],
  };

  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal overflow-x-hidden">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHeader />
      <main id="main-content" className="flex-grow-1">
        <section className="bg-navy text-cream py-5" style={{ borderBottom: "1px solid rgba(214, 180, 106, 0.22)" }}>
          <div className="container py-3">
            <nav aria-label="Breadcrumb" className="mb-3 small">
              <ol className="breadcrumb mb-0">
                <li className="breadcrumb-item"><Link href="/" className="text-gold text-decoration-none">Início</Link></li>
                <li className="breadcrumb-item active text-cream" aria-current="page">Bancas Examinadoras</li>
              </ol>
            </nav>
            <div className="olivio-kicker text-gold mb-2">Raio-X da Banca • Estratégia por Organizadora</div>
            <h1 className="olivio-hero-title text-cream mb-3">
              Domine o padrão exato da sua <span className="text-gold">banca examinadora.</span>
            </h1>
            <p className="lead mb-0" style={{ maxWidth: "760px", color: "rgba(244, 241, 232, 0.86)" }}>
              Cada banca possui linguagem, nível de literalidade e armadilhas próprias. Escolha sua organizadora abaixo para ver a estratégia recomendada no Olivio AI.
            </p>
          </div>
        </section>

        <section className="py-5">
          <div className="container">
            <div className="row g-4">
              {boards.map((board) => (
                <div className="col-12 col-md-6 col-lg-4" key={board.slug}>
                  <div className="h-100 bg-white rounded-4 p-4 shadow-sm d-flex flex-column justify-content-between" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
                    <div>
                      <div className="d-inline-flex align-items-center gap-1 small fw-semibold text-forest mb-2">
                        <ShieldCheck size={15} aria-hidden="true" />
                        <span>{board.kicker}</span>
                      </div>
                      <h2 className="h5 fw-bold text-navy font-display mb-2">{board.seo.title}</h2>
                      <p className="small text-secondary mb-3" style={{ lineHeight: 1.65 }}>
                        {board.seo.description}
                      </p>
                    </div>
                    <Link href={board.canonicalPath} className="btn btn-outline-navy btn-sm fw-semibold d-inline-flex align-items-center gap-2 align-self-start">
                      <span>Ver estratégia da banca</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
