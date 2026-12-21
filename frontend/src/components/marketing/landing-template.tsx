"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { LandingPageConfig } from "@/lib/landing-types";
import { PublicHeader } from "./public-header";
import { PublicFooter } from "./public-footer";
import { MobileStickyCta } from "./mobile-sticky-cta";
import { ModuleIcon } from "@/components/ui/module-icon";
import { trackMarketingEvent } from "@/lib/tracking";
import { DEFAULT_PUBLIC_PLANS } from "@/lib/plan-offers";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface LandingTemplateProps {
  config: LandingPageConfig;
  extraContent?: React.ReactNode;
}

export function LandingTemplate({ config, extraContent }: LandingTemplateProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    trackMarketingEvent("landing_page_view", {
      landing_slug: config.slug,
      landing_category: config.category,
    });
  }, [config.slug, config.category]);

  const handleCta = (location: string, label: string) => {
    trackMarketingEvent("cta_click", {
      landing_slug: config.slug,
      cta_location: location,
      cta_label: label,
    });
  };

  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "Início", item: "https://moy.ia.br" },
    ...(config.breadcrumbParent
      ? [
          {
            "@type": "ListItem",
            position: 2,
            name: config.breadcrumbParent.label,
            item: `https://moy.ia.br${config.breadcrumbParent.href}`,
          },
        ]
      : []),
    {
      "@type": "ListItem",
      position: config.breadcrumbParent ? 3 : 2,
      name: config.seo.title,
      item: `https://moy.ia.br${config.canonicalPath}`,
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems,
      },
      {
        "@type": "SoftwareApplication",
        name: "MOY",
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        url: `https://moy.ia.br${config.canonicalPath}`,
        offers:
          config.slug === "planos"
            ? [
                {
                  "@type": "Offer",
                  name: "Teste Gratuito de 7 Dias",
                  price: "0",
                  priceCurrency: "BRL",
                  description: "Teste gratuito de 7 dias sem cartão de crédito.",
                },
                ...DEFAULT_PUBLIC_PLANS.map((plan) => ({
                  "@type": "Offer",
                  name: plan.name,
                  price: (plan.price_cents / 100).toFixed(2),
                  priceCurrency: "BRL",
                  availability: "https://schema.org/InStock",
                  url: "https://moy.ia.br/planos",
                  description: `${plan.name} (${plan.duration_months} meses) — ${plan.status_label}`,
                })),
              ]
            : {
                "@type": "Offer",
                price: "0",
                priceCurrency: "BRL",
                description: "Teste gratuito de 7 dias sem cartão de crédito.",
              },
      },
      ...(config.faqs.length > 0
        ? [
            {
              "@type": "FAQPage",
              mainEntity: config.faqs.map((faq) => ({
                "@type": "Question",
                name: faq.pergunta,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: faq.resposta,
                },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PublicHeader />

      <main id="main-content" className="flex-grow-1">
        {/* 1. HERO SECTION (#142B45) */}
        <section
          className="bg-navy text-cream py-5"
          style={{ borderBottom: "1px solid rgba(214, 180, 106, 0.22)" }}
        >
          <div className="container py-3 py-lg-4">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-4">
              <ol
                className="breadcrumb mb-0 small"
                style={{ ["--bs-breadcrumb-divider" as string]: "''" }}
              >
                <li className="breadcrumb-item d-inline-flex align-items-center gap-1">
                  <Link href="/" className="text-decoration-none" style={{ color: "rgba(244,241,232,0.72)" }}>
                    Início
                  </Link>
                  <ChevronRight size={13} style={{ color: "rgba(214,180,106,0.75)" }} />
                </li>
                {config.breadcrumbParent && (
                  <li className="breadcrumb-item d-inline-flex align-items-center gap-1">
                    <Link
                      href={config.breadcrumbParent.href}
                      className="text-decoration-none"
                      style={{ color: "rgba(244,241,232,0.72)" }}
                    >
                      {config.breadcrumbParent.label}
                    </Link>
                    <ChevronRight size={13} style={{ color: "rgba(214,180,106,0.75)" }} />
                  </li>
                )}
                <li
                  className="breadcrumb-item active"
                  aria-current="page"
                  style={{ color: "#D6B46A" }}
                >
                  {config.kicker.split("•")[0].trim()}
                </li>
              </ol>
            </nav>

            <div className="row g-5 align-items-center">
              <div className="col-12 col-lg-7">
                <div className="olivio-kicker text-gold mb-3">
                  <Sparkles size={14} className="me-1" />
                  <span>{config.kicker}</span>
                </div>

                <h1 className="display-5 fw-bold text-cream mb-3" style={{ lineHeight: 1.15 }}>
                  {config.h1}{" "}
                  <span className="text-gold">{config.h1Accent}</span>
                </h1>

                <p
                  className="lead mb-4"
                  style={{ color: "rgba(244, 241, 232, 0.86)", maxWidth: "600px", fontSize: "1.08rem" }}
                >
                  {config.subtitle}
                </p>

                <div className="d-flex flex-column flex-sm-row gap-3 mb-4">
                  <Link
                    href="/planos"
                    onClick={() => handleCta("hero_primary", config.primaryCtaLabel)}
                    className="btn btn-gold btn-lg px-4 py-3 fw-semibold d-inline-flex align-items-center justify-content-center gap-2"
                  >
                    <span>Conhecer os planos</span>
                    <ArrowRight size={18} />
                  </Link>
                  {config.secondaryCtaLabel && config.secondaryCtaHref && (
                    <Link
                      href={config.secondaryCtaHref}
                      onClick={() => handleCta("hero_secondary", config.secondaryCtaLabel!)}
                      className="btn btn-outline-cream btn-lg px-4 py-3 d-inline-flex align-items-center justify-content-center"
                    >
                      {config.secondaryCtaLabel}
                    </Link>
                  )}
                </div>

                <div className="d-flex flex-wrap gap-3 small" style={{ color: "rgba(244, 241, 232, 0.82)" }}>
                  {config.trustBadges.map((badge) => (
                    <span key={badge} className="d-inline-flex align-items-center gap-2">
                      <CheckCircle2 size={15} className="text-gold flex-shrink-0" />
                      <span>{badge}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Demonstração Visual da Ferramenta */}
              <div className="col-12 col-lg-5">
                <div
                  className="rounded-4 p-4 shadow-lg"
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(214, 180, 106, 0.3)",
                  }}
                >
                  <div className="d-flex align-items-center gap-3 mb-3">
                    <div
                      className="rounded-3 p-2 d-inline-flex align-items-center justify-content-center"
                      style={{ backgroundColor: "rgba(214, 180, 106, 0.16)" }}
                    >
                      <ModuleIcon module={config.moduleIcon} size="md" />
                    </div>
                    <div>
                      <div
                        className="text-uppercase fw-semibold"
                        style={{ color: "#D6B46A", fontSize: "0.72rem", letterSpacing: "0.08em" }}
                      >
                        {config.preview.eyebrow}
                      </div>
                      <div className="fw-bold text-cream" style={{ fontSize: "1.02rem" }}>
                        {config.preview.title}
                      </div>
                    </div>
                  </div>

                  <p className="small mb-3" style={{ color: "rgba(244, 241, 232, 0.78)" }}>
                    {config.preview.subtitle}
                  </p>

                  <div className="d-flex flex-column gap-2 mb-3">
                    {config.preview.items.map((item) => (
                      <div
                        key={item.title}
                        className="rounded-3 p-3"
                        style={{
                          backgroundColor: "rgba(15, 33, 54, 0.72)",
                          border: "1px solid rgba(244, 241, 232, 0.1)",
                        }}
                      >
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                          <span className="fw-semibold text-cream small">{item.title}</span>
                          {item.tag && (
                            <span
                              className="badge rounded-pill flex-shrink-0"
                              style={{
                                backgroundColor: "rgba(28, 164, 93, 0.18)",
                                color: "#6CE5A3",
                                fontSize: "0.68rem",
                                fontWeight: 600,
                              }}
                            >
                              {item.tag}
                            </span>
                          )}
                        </div>
                        <div style={{ color: "rgba(244, 241, 232, 0.76)", fontSize: "0.82rem", lineHeight: 1.5 }}>
                          {item.detail}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="row g-2">
                    {config.preview.metrics.map((metric) => (
                      <div key={metric.label} className="col-4">
                        <div
                          className="rounded-3 p-2 text-center h-100"
                          style={{
                            backgroundColor: metric.highlight
                              ? "rgba(214, 180, 106, 0.14)"
                              : "rgba(244, 241, 232, 0.05)",
                            border: metric.highlight
                              ? "1px solid rgba(214, 180, 106, 0.4)"
                              : "1px solid rgba(244, 241, 232, 0.08)",
                          }}
                        >
                          <div
                            className="fw-bold"
                            style={{
                              color: metric.highlight ? "#D6B46A" : "#F4F1E8",
                              fontSize: "0.86rem",
                            }}
                          >
                            {metric.value}
                          </div>
                          <div style={{ color: "rgba(244, 241, 232, 0.7)", fontSize: "0.7rem" }}>
                            {metric.label}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CONTEÚDO EXTRA OPCIONAL (EX: TABELA DE PLANOS EM /planos) */}
        {extraContent}

        {/* 2. PROBLEMAS vs SOLUÇÕES */}
        <section className="py-5 bg-white">
          <div className="container py-3">
            <div className="text-center mx-auto mb-5" style={{ maxWidth: "700px" }}>
              <div className="olivio-kicker text-forest justify-content-center mb-2">
                Diagnóstico & Solução
              </div>
              <h2 className="h2 fw-bold text-navy mb-2">{config.problemsTitle}</h2>
              <p className="text-muted mb-0">{config.problemsSubtitle}</p>
            </div>

            <div className="row g-4">
              {config.problemsSolutions.map((item) => (
                <div key={item.problema} className="col-12 col-md-4">
                  <div
                    className="h-100 rounded-4 p-4 d-flex flex-column justify-content-between"
                    style={{
                      backgroundColor: "#FAF8F3",
                      border: "1px solid rgba(20, 43, 69, 0.1)",
                    }}
                  >
                    <div className="mb-3">
                      <div className="d-inline-flex align-items-center gap-2 text-danger small fw-semibold mb-2">
                        <AlertTriangle size={15} />
                        <span>O obstáculo</span>
                      </div>
                      <p className="small text-charcoal mb-0" style={{ lineHeight: 1.6 }}>
                        {item.problema}
                      </p>
                    </div>
                    <div
                      className="pt-3"
                      style={{ borderTop: "1px dashed rgba(20, 43, 69, 0.14)" }}
                    >
                      <div className="d-inline-flex align-items-center gap-2 text-forest small fw-semibold mb-2">
                        <CheckCircle2 size={15} />
                        <span>Como a MOY resolve</span>
                      </div>
                      <p className="small fw-medium text-navy mb-0" style={{ lineHeight: 1.6 }}>
                        {item.solucao}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. PRINCIPAIS BENEFÍCIOS */}
        <section className="py-5 bg-cream">
          <div className="container py-3">
            <div className="text-center mx-auto mb-5" style={{ maxWidth: "680px" }}>
              <div className="olivio-kicker text-forest justify-content-center mb-2">
                Recursos reais da plataforma
              </div>
              <h2 className="h2 fw-bold text-navy mb-0">{config.benefitsTitle}</h2>
            </div>

            <div className="row g-4">
              {config.benefits.map((benefit) => (
                <div key={benefit.titulo} className="col-12 col-md-6 col-lg-4">
                  <div
                    className="h-100 bg-white rounded-4 p-4 shadow-sm"
                    style={{ border: "1px solid rgba(20, 43, 69, 0.08)" }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <CheckCircle2 size={18} className="text-forest flex-shrink-0" />
                      <h3 className="h6 fw-bold text-navy mb-0">{benefit.titulo}</h3>
                    </div>
                    <p className="small text-muted mb-0" style={{ lineHeight: 1.65 }}>
                      {benefit.descricao}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. COMO FUNCIONA */}
        <section className="py-5 bg-white">
          <div className="container py-3">
            <div className="text-center mx-auto mb-5" style={{ maxWidth: "640px" }}>
              <div className="olivio-kicker text-forest justify-content-center mb-2">
                Passo a passo
              </div>
              <h2 className="h2 fw-bold text-navy mb-0">{config.stepsTitle}</h2>
            </div>

            <div className="row g-4">
              {config.steps.map((step) => (
                <div key={step.numero} className="col-12 col-md-4">
                  <div
                    className="h-100 rounded-4 p-4"
                    style={{
                      backgroundColor: "#FAF8F3",
                      border: "1px solid rgba(20, 43, 69, 0.1)",
                    }}
                  >
                    <div
                      className="fw-bold font-display mb-2"
                      style={{ color: "#174D3A", fontSize: "1.6rem" }}
                    >
                      {step.numero}
                    </div>
                    <h3 className="h5 fw-bold text-navy mb-2">{step.titulo}</h3>
                    <p className="small text-muted mb-0" style={{ lineHeight: 1.65 }}>
                      {step.descricao}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Nota de transparência/evidência (ex: páginas de bancas) */}
            {config.evidenceNote && (
              <div
                className="mt-5 rounded-4 p-4 d-flex gap-3 align-items-start mx-auto"
                style={{
                  maxWidth: "820px",
                  backgroundColor: "rgba(23, 77, 58, 0.06)",
                  border: "1px solid rgba(23, 77, 58, 0.2)",
                }}
              >
                <ShieldCheck size={22} className="text-forest flex-shrink-0 mt-1" />
                <div>
                  <div className="fw-bold text-navy small mb-1">{config.evidenceNote.title}</div>
                  <p className="small text-charcoal mb-0" style={{ lineHeight: 1.6 }}>
                    {config.evidenceNote.body}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 5. PERGUNTAS FREQUENTES */}
        <section className="py-5 bg-cream">
          <div className="container py-3" style={{ maxWidth: "820px" }}>
            <div className="text-center mb-4">
              <div className="olivio-kicker text-forest justify-content-center mb-2">
                Dúvidas comuns
              </div>
              <h2 className="h2 fw-bold text-navy mb-0">Perguntas Frequentes</h2>
            </div>

            <div className="d-flex flex-column gap-3">
              {config.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.pergunta}
                    className="bg-white rounded-4 overflow-hidden"
                    style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-100 bg-transparent border-0 p-4 d-flex justify-content-between align-items-center text-start gap-3"
                      aria-expanded={isOpen}
                    >
                      <span className="fw-bold text-navy">{faq.pergunta}</span>
                      <ChevronDown
                        size={18}
                        className="text-forest flex-shrink-0"
                        style={{
                          transform: isOpen ? "rotate(180deg)" : "none",
                          transition: "transform 0.2s ease",
                        }}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-0 small text-charcoal" style={{ lineHeight: 1.7 }}>
                        {faq.resposta}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. LINKS RELACIONADOS (INTERNAL LINKING SEO) */}
        {config.relatedLinks.length > 0 && (
          <section className="py-4 bg-white" style={{ borderTop: "1px solid rgba(20, 43, 69, 0.08)" }}>
            <div className="container py-2">
              <div className="small fw-bold text-uppercase text-muted mb-3" style={{ letterSpacing: "0.06em" }}>
                Continue explorando a MOY
              </div>
              <div className="row g-3">
                {config.relatedLinks.map((link) => (
                  <div key={link.href} className="col-12 col-md-4">
                    <Link
                      href={link.href}
                      className="text-decoration-none d-block h-100 rounded-4 p-3"
                      style={{
                        backgroundColor: "#FAF8F3",
                        border: "1px solid rgba(20, 43, 69, 0.1)",
                      }}
                    >
                      <div className="fw-bold text-navy small d-flex align-items-center justify-content-between mb-1">
                        <span>{link.label}</span>
                        <ArrowRight size={14} className="text-forest" />
                      </div>
                      <div className="text-muted" style={{ fontSize: "0.8rem" }}>
                        {link.description}
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 7. CHAMADA FINAL (#174D3A) */}
        <section
          className="py-5 text-cream text-center"
          style={{ background: "linear-gradient(180deg, #082446 0%, #061B36 100%)", borderTop: "1px solid rgba(234, 115, 26, 0.35)" }}
        >
          <div className="container py-4" style={{ maxWidth: "720px" }}>
            <div className="d-flex justify-content-center mb-3">
              <picture className="d-inline-flex align-items-center">
                <source srcSet="/brand/moy/moy-header-dark.webp" type="image/webp" />
                <img
                  src="/brand/moy/moy-header-dark.png"
                  alt="MOY — Mind Over Yesterday"
                  width={963}
                  height={299}
                  style={{ width: 156, height: "auto", display: "block" }}
                />
              </picture>
            </div>
            <div className="olivio-kicker text-gold justify-content-center mb-2">
              {config.finalCta.kicker}
            </div>
            <h2 className="h1 fw-bold text-cream mb-3">{config.finalCta.title}</h2>
            <p className="mb-4" style={{ color: "rgba(244, 241, 232, 0.88)" }}>
              {config.finalCta.subtitle}
            </p>
            <div className="d-flex flex-column flex-sm-row justify-content-center gap-3">
              <Link
                href="/contato"
                onClick={() => handleCta("final_cta", config.finalCta.buttonLabel)}
                className="btn btn-gold btn-lg px-5 py-3 fw-semibold d-inline-flex align-items-center justify-content-center gap-2"
              >
                <span>Falar com a MOY</span>
                <ArrowRight size={18} />
              </Link>
              <Link
                href="/planos"
                className="btn btn-outline-cream btn-lg px-4 py-3"
              >
                Conhecer os planos
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
      <MobileStickyCta href="/planos" label="Conhecer os planos" source={config.slug} />
    </div>
  );
}
