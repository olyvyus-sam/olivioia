import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, Clock } from "lucide-react";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { EDITORIAL_GUIDES } from "@/lib/editorial-guides";

export const metadata: Metadata = {
  title: "Guias de Preparação para Concursos Públicos",
  description:
    "Guias práticos e verificáveis sobre análise de edital, padrões de bancas examinadoras, revisão espaçada, Caderno de Erros e glossário de concursos públicos.",
  alternates: { canonical: "https://olivio.com.br/guias" },
  openGraph: {
    title: "Guias de Preparação para Concursos Públicos | OLIVIO AI",
    description:
      "Conteúdo editorial prático sobre análise de edital, bancas examinadoras e métodos de estudo para concursos públicos.",
    url: "https://olivio.com.br/guias",
    type: "website",
    locale: "pt_BR",
    siteName: "OLIVIO AI",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Guias Olivio AI" }],
  },
};

export default function GuiasIndexPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Guias de Preparação para Concursos Públicos — OLIVIO AI",
        url: "https://olivio.com.br/guias",
        inLanguage: "pt-BR",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: "https://olivio.com.br" },
          { "@type": "ListItem", position: 2, name: "Guias", item: "https://olivio.com.br/guias" },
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
                <li className="breadcrumb-item">
                  <Link href="/" className="text-gold text-decoration-none">Início</Link>
                </li>
                <li className="breadcrumb-item active text-cream" aria-current="page">Guias</li>
              </ol>
            </nav>
            <div className="olivio-kicker text-gold mb-2">Biblioteca Editorial • Método Verificável</div>
            <h1 className="olivio-hero-title text-cream mb-3">
              Guias de preparação estratégica para <span className="text-gold">concursos públicos.</span>
            </h1>
            <p className="lead mb-0" style={{ maxWidth: "740px", color: "rgba(244, 241, 232, 0.86)" }}>
              Conteúdos práticos e objetivos para estruturar seu edital, dominar sua banca examinadora e consolidar retenção de longo prazo.
            </p>
          </div>
        </section>

        <section className="py-5">
          <div className="container py-2">
            <div className="row g-4">
              {EDITORIAL_GUIDES.map((guide) => (
                <div className="col-12 col-md-6" key={guide.slug}>
                  <article
                    className="h-100 bg-white rounded-4 p-4 shadow-sm d-flex flex-column justify-content-between"
                    style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}
                  >
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-3 small text-secondary mb-2">
                        <span className="badge bg-navy text-gold">{guide.category}</span>
                        <span className="d-inline-flex align-items-center gap-1">
                          <Clock size={14} aria-hidden="true" /> {guide.readTimeMinutes} min de leitura
                        </span>
                        <span className="d-inline-flex align-items-center gap-1">
                          <Calendar size={14} aria-hidden="true" /> Atualizado em {guide.updatedLabel}
                        </span>
                      </div>
                      <h2 className="h4 fw-bold text-navy font-display mb-2">
                        <Link href={`/guias/${guide.slug}`} className="text-navy text-decoration-none">
                          {guide.title}
                        </Link>
                      </h2>
                      <p className="text-secondary mb-3" style={{ lineHeight: 1.65 }}>
                        {guide.description}
                      </p>
                    </div>
                    <div>
                      <Link
                        href={`/guias/${guide.slug}`}
                        className="btn btn-outline-navy btn-sm fw-semibold d-inline-flex align-items-center gap-2"
                      >
                        <BookOpen size={15} aria-hidden="true" />
                        <span>Ler guia completo</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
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
