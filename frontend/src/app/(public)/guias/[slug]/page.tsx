import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Calendar, Clock } from "lucide-react";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { EDITORIAL_GUIDES, getEditorialGuide } from "@/lib/editorial-guides";

export function generateStaticParams() {
  return EDITORIAL_GUIDES.map((g) => ({ slug: g.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const guide = getEditorialGuide(params.slug);
  if (!guide) {
    return { title: "Guia não encontrado", robots: { index: false, follow: true } };
  }
  const url = `https://olivio.com.br/guias/${guide.slug}`;
  return {
    title: guide.title,
    description: guide.description,
    keywords: guide.keywords,
    alternates: { canonical: url },
    openGraph: {
      title: `${guide.title} | OLIVIO AI`,
      description: guide.description,
      url,
      type: "article",
      locale: "pt_BR",
      siteName: "OLIVIO AI",
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: guide.title }],
    },
  };
}

export default function GuiaDetailPage({ params }: { params: { slug: string } }) {
  const guide = getEditorialGuide(params.slug);
  if (!guide) notFound();

  const url = `https://olivio.com.br/guias/${guide.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: guide.title,
        description: guide.description,
        inLanguage: "pt-BR",
        datePublished: guide.publishedAt,
        dateModified: guide.updatedAt,
        mainEntityOfPage: url,
        author: { "@type": "Organization", name: "OLIVIO AI", url: "https://olivio.com.br" },
        publisher: {
          "@type": "Organization",
          name: "OLIVIO AI",
          logo: { "@type": "ImageObject", url: "https://olivio.com.br/brand-logo.png", width: 512, height: 512 },
        },
        image: "https://olivio.com.br/og-image.png",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: "https://olivio.com.br" },
          { "@type": "ListItem", position: 2, name: "Guias", item: "https://olivio.com.br/guias" },
          { "@type": "ListItem", position: 3, name: guide.shortTitle, item: url },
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
          <div className="container py-2" style={{ maxWidth: "860px" }}>
            <nav aria-label="Breadcrumb" className="mb-3 small">
              <ol className="breadcrumb mb-0">
                <li className="breadcrumb-item"><Link href="/" className="text-gold text-decoration-none">Início</Link></li>
                <li className="breadcrumb-item"><Link href="/guias" className="text-gold text-decoration-none">Guias</Link></li>
                <li className="breadcrumb-item active text-cream" aria-current="page">{guide.shortTitle}</li>
              </ol>
            </nav>
            <div className="d-flex flex-wrap align-items-center gap-3 small mb-3" style={{ color: "rgba(244, 241, 232, 0.85)" }}>
              <span className="badge bg-gold text-navy">{guide.category}</span>
              <span className="d-inline-flex align-items-center gap-1"><Clock size={14} aria-hidden="true" /> {guide.readTimeMinutes} min</span>
              <span className="d-inline-flex align-items-center gap-1"><Calendar size={14} aria-hidden="true" /> Revisado em {guide.updatedLabel}</span>
            </div>
            <h1 className="h1 fw-bold text-cream font-display mb-3">{guide.title}</h1>
            <p className="lead mb-0" style={{ color: "rgba(244, 241, 232, 0.88)" }}>{guide.intro}</p>
          </div>
        </section>

        <article className="py-5">
          <div className="container" style={{ maxWidth: "860px" }}>
            <div className="bg-white rounded-4 p-4 p-md-5 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
              {guide.sections.map((sec, idx) => (
                <section key={idx} className={idx > 0 ? "mt-4 pt-3 border-top" : ""}>
                  <h2 className="h4 fw-bold text-navy font-display mb-3">{sec.heading}</h2>
                  {sec.paragraphs.map((p, i) => (
                    <p key={i} className="text-charcoal mb-3" style={{ lineHeight: 1.75 }}>
                      {p}
                    </p>
                  ))}
                  {sec.bullets && (
                    <ul className="mb-3" style={{ lineHeight: 1.75 }}>
                      {sec.bullets.map((b, i) => (
                        <li key={i} className="mb-1 text-charcoal">{b}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}

              <div className="mt-5 p-4 rounded-4 bg-navy text-cream d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div>
                  <h3 className="h5 fw-bold text-gold mb-1">Aplique este método automaticamente com o Olivio AI</h3>
                  <p className="small mb-0" style={{ color: "rgba(244, 241, 232, 0.85)" }}>
                    Envie o PDF do seu edital e teste gratuitamente por 7 dias sem cartão de crédito.
                  </p>
                </div>
                <Link href={`/register?origem=guia_${guide.slug}`} className="btn btn-gold fw-semibold flex-shrink-0 d-inline-flex align-items-center gap-2">
                  <span>Começar 7 dias grátis</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-4 pt-3 border-top d-flex flex-wrap justify-content-between align-items-center gap-3">
                <Link href="/guias" className="text-forest fw-semibold text-decoration-none d-inline-flex align-items-center gap-1 small">
                  <ArrowLeft size={15} aria-hidden="true" /> Voltar para todos os guias
                </Link>
                <div className="d-flex flex-wrap gap-3 small">
                  {guide.relatedLinks.map((rl) => (
                    <Link key={rl.href} href={rl.href} className="text-navy fw-semibold text-decoration-underline">
                      {rl.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </article>
      </main>
      <PublicFooter />
    </div>
  );
}
