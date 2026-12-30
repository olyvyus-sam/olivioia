import type { Metadata } from "next";
import Link from "next/link";
import { Mail, ShieldCheck, FileText } from "lucide-react";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { CONTACT_EMAIL, PRIVACY_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Contato e Suporte Oficial",
  description:
    "Entre em contato com a equipe da MOY para suporte técnico, dúvidas sobre planos, privacidade (LGPD) ou atendimento institucional.",
  alternates: { canonical: "https://moy.ia.br/contato" },
  openGraph: {
    title: "Contato e Suporte Oficial | MOY",
    description: "Canais oficiais de atendimento e suporte técnico da MOY.",
    url: "https://moy.ia.br/contato",
    type: "website",
    locale: "pt_BR",
    siteName: "MOY",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Contata MOY" }],
  },
};

export default function ContatoPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        name: "Contato e Suporte — MOY",
        url: "https://moy.ia.br/contato",
        inLanguage: "pt-BR",
        mainEntity: {
          "@type": "Organization",
          name: "MOY",
          url: "https://moy.ia.br",
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: CONTACT_EMAIL,
            availableLanguage: ["Portuguese"],
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: "https://moy.ia.br" },
          { "@type": "ListItem", position: 2, name: "Contato", item: "https://moy.ia.br/contato" },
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
          <div className="container py-3" style={{ maxWidth: "880px" }}>
            <nav aria-label="Breadcrumb" className="mb-3 small">
              <ol className="breadcrumb mb-0">
                <li className="breadcrumb-item"><Link href="/" className="text-gold text-decoration-none">Início</Link></li>
                <li className="breadcrumb-item active text-cream" aria-current="page">Contato</li>
              </ol>
            </nav>
            <div className="olivio-kicker text-gold mb-2">Canais Oficiais</div>
            <h1 className="olivio-hero-title text-cream mb-3">
              Fale com a equipe da <span className="text-gold">MOY.</span>
            </h1>
            <p className="lead mb-0" style={{ color: "rgba(244, 241, 232, 0.86)" }}>
              Utilize nossos canais oficiais para dúvidas sobre planos, suporte técnico ou solicitações relacionadas à privacidade e proteção de dados (LGPD).
            </p>
          </div>
        </section>

        <section className="py-5">
          <div className="container" style={{ maxWidth: "880px" }}>
            <div className="row g-4">
              <div className="col-12 col-md-6">
                <div className="h-100 bg-white rounded-4 p-4 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
                  <Mail size={22} className="text-forest mb-2" aria-hidden="true" />
                  <h2 className="h5 fw-bold text-navy font-display">Canais Oficiais de Atendimento</h2>
                  <p className="small text-secondary mb-2" style={{ lineHeight: 1.65 }}>
                    Suporte técnico e comercial:{" "}
                    <a className="fw-semibold text-forest" href={`mailto:${CONTACT_EMAIL}`}>
                      {CONTACT_EMAIL}
                    </a>
                  </p>
                  <p className="small text-secondary mb-3" style={{ lineHeight: 1.65 }}>
                    Privacidade e proteção de dados (LGPD):{" "}
                    <a className="fw-semibold text-forest" href={`mailto:${PRIVACY_EMAIL}`}>
                      {PRIVACY_EMAIL}
                    </a>
                  </p>
                  <Link href="/privacidade-e-dados" className="btn btn-navy btn-sm fw-semibold">
                    Central de Privacidade
                  </Link>
                </div>
              </div>
              <div className="col-12 col-md-6">
                <div className="h-100 bg-white rounded-4 p-4 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
                  <ShieldCheck size={22} className="text-forest mb-2" aria-hidden="true" />
                  <h2 className="h5 fw-bold text-navy font-display">Suporte Técnico na Plataforma</h2>
                  <p className="small text-secondary mb-3" style={{ lineHeight: 1.65 }}>
                    O suporte técnico e financeiro também pode ser tratado na área autenticada da plataforma, com registro de protocolo, ou pelo e-mail oficial {CONTACT_EMAIL}.
                  </p>
                  <Link href="/login" className="btn btn-outline-navy btn-sm fw-semibold">
                    Acessar minha conta
                  </Link>
                </div>
              </div>
              <div className="col-12">
                <div className="bg-white rounded-4 p-4 shadow-sm d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
                  <div className="d-flex align-items-start gap-3">
                    <FileText size={22} className="text-forest flex-shrink-0 mt-1" aria-hidden="true" />
                    <div>
                      <h2 className="h6 fw-bold text-navy mb-1">Privacidade, LGPD e Dados Institucionais</h2>
                      <p className="small text-secondary mb-0">
                        CNPJ: 39.936.344/0001-42 · Consulte seus direitos de titular ou verifique a autenticidade de um contrato.
                      </p>
                    </div>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    <Link href="/privacidade-e-dados" className="btn btn-outline-navy btn-sm fw-semibold">Privacidade e Dados</Link>
                    <Link href="/verificar-contrato" className="btn btn-outline-secondary btn-sm fw-semibold">Verificar Contrato</Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
