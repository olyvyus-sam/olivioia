import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles, Target } from "lucide-react";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";

export const metadata: Metadata = {
  title: "Sobre o Olivio AI — Inteligência Estratégica para Concursos",
  description:
    "Conheça o Olivio AI: plataforma brasileira de inteligência estratégica aplicada à preparação para concursos públicos, metodologia, transparência e conformidade LGPD.",
  alternates: { canonical: "https://olivio.com.br/sobre" },
  openGraph: {
    title: "Sobre o Olivio AI | OLIVIO AI",
    description:
      "Plataforma brasileira de inteligência estratégica aplicada à preparação para concursos públicos.",
    url: "https://olivio.com.br/sobre",
    type: "website",
    locale: "pt_BR",
    siteName: "OLIVIO AI",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Sobre o Olivio AI" }],
  },
};

export default function SobrePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        name: "Sobre o Olivio AI",
        url: "https://olivio.com.br/sobre",
        inLanguage: "pt-BR",
        mainEntity: {
          "@type": "Organization",
          name: "OLIVIO AI",
          url: "https://olivio.com.br",
          logo: { "@type": "ImageObject", url: "https://olivio.com.br/brand-logo.png", width: 512, height: 512 },
          slogan: "Inteligência para conquistar.",
          description:
            "Plataforma brasileira de inteligência estratégica aplicada à preparação para concursos públicos.",
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: "https://olivio.com.br" },
          { "@type": "ListItem", position: 2, name: "Sobre", item: "https://olivio.com.br/sobre" },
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
          <div className="container py-3" style={{ maxWidth: "920px" }}>
            <nav aria-label="Breadcrumb" className="mb-3 small">
              <ol className="breadcrumb mb-0">
                <li className="breadcrumb-item"><Link href="/" className="text-gold text-decoration-none">Início</Link></li>
                <li className="breadcrumb-item active text-cream" aria-current="page">Sobre</li>
              </ol>
            </nav>
            <div className="olivio-kicker text-gold mb-2">Institucional • OLIVIO AI</div>
            <h1 className="olivio-hero-title text-cream mb-3">
              Inteligência estratégica para transformar <span className="text-gold">estudo em aprovação.</span>
            </h1>
            <p className="lead mb-0" style={{ color: "rgba(244, 241, 232, 0.86)" }}>
              O Olivio AI nasceu para eliminar a desorganização e o estudo genérico na preparação para concursos públicos no Brasil, conectando o edital real, o estilo da banca e o ritmo de cada candidato em uma única plataforma.
            </p>
          </div>
        </section>

        <section className="py-5">
          <div className="container" style={{ maxWidth: "920px" }}>
            <div className="row g-4 mb-5">
              <div className="col-12 col-md-4">
                <div className="h-100 bg-white rounded-4 p-4 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
                  <Target size={22} className="text-forest mb-2" aria-hidden="true" />
                  <h2 className="h5 fw-bold text-navy font-display">Foco no Edital Real</h2>
                  <p className="small text-secondary mb-0" style={{ lineHeight: 1.65 }}>
                    Cada plano nasce diretamente do PDF do edital escolhido, verticalizando disciplinas, tópicos e pesos sem planilhas manuais.
                  </p>
                </div>
              </div>
              <div className="col-12 col-md-4">
                <div className="h-100 bg-white rounded-4 p-4 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
                  <Sparkles size={22} className="text-forest mb-2" aria-hidden="true" />
                  <h2 className="h5 fw-bold text-navy font-display">IA Aplicada ao Método</h2>
                  <p className="small text-secondary mb-0" style={{ lineHeight: 1.65 }}>
                    Questões comentadas sem repetição, Raio-X da Banca, Simulados Inteligentes, Vade Mecum interativo, Resumos em Áudio e Correção de Redação e Discursivas.
                  </p>
                </div>
              </div>
              <div className="col-12 col-md-4">
                <div className="h-100 bg-white rounded-4 p-4 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
                  <ShieldCheck size={22} className="text-forest mb-2" aria-hidden="true" />
                  <h2 className="h5 fw-bold text-navy font-display">Transparência e LGPD</h2>
                  <p className="small text-secondary mb-0" style={{ lineHeight: 1.65 }}>
                    Operação regular (CNPJ 39.936.344/0001-42), planos de pagamento único sem renovação surpresa e conformidade rigorosa com a LGPD.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-4 p-4 p-md-5 shadow-sm mb-4" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
              <h2 className="h4 fw-bold text-navy font-display mb-3">O que está incluído no ecossistema Olivio AI</h2>
              <div className="row g-2 small text-charcoal">
                {[
                  "Análise de Edital em PDF e Edital Verticalizado automático",
                  "Cronograma adaptativo ajustado à sua disponibilidade semanal",
                  "Raio-X da Banca e Questões Inéditas com controle anti-repetição",
                  "Simulados cronometrados e adaptativos por lacunas de desempenho",
                  "Caderno de Erros e Flashcards com revisão espaçada",
                  "Vade Mecum interativo, Resumos em Áudio e Mapas Mentais",
                  "Correção detalhada de Redação e Provas Discursivas com nota 0–100",
                  "Tutor Virtual para tirar dúvidas diretamente sobre seus materiais",
                ].map((item) => (
                  <div className="col-12 col-md-6 d-flex align-items-start gap-2" key={item}>
                    <CheckCircle2 size={16} className="text-forest flex-shrink-0 mt-1" aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-3 border-top d-flex flex-wrap gap-2">
                <Link href="/register?origem=sobre" className="btn btn-gold fw-semibold d-inline-flex align-items-center gap-2">
                  <span>Começar 7 dias grátis</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link href="/planos" className="btn btn-outline-navy fw-semibold">Ver planos e preços</Link>
                <Link href="/contato" className="btn btn-outline-secondary fw-semibold">Falar com a equipe</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
