"use client";

import Link from "next/link";
import type { LegalDocumentData } from "@/lib/legal-documents";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { Calendar, FileText, Printer, ShieldCheck } from "lucide-react";

interface LegalDocumentViewerProps {
  doc: LegalDocumentData;
  brandLabel?: string;
}

export function LegalDocumentViewer({ doc, brandLabel = "Documentação Oficial • MOY — Mind Over Yesterday" }: LegalDocumentViewerProps) {
  const otherLink =
    doc.docType === "terms_of_use"
      ? { href: "/politica-de-privacidade", label: "Ler Política de Privacidade" }
      : doc.docType === "privacy_policy"
        ? { href: "/termos-de-uso", label: "Ler Termos de Uso" }
        : { href: "/termos-de-uso", label: "Ler Termos de Uso" };
  const isDraft = doc.status === "draft" || doc.status === "institutional_draft";
  const draftBanner =
    doc.banner ||
    (isDraft
      ? "Documento em revisão — não publicado como versão vigente. Aguarda aprovação do proprietário e revisão jurídica."
      : null);

  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal">
      <div className="d-print-none">
        <PublicHeader />
      </div>

      {/* Cabeçalho do documento */}
      <section
        className="bg-navy text-cream py-5"
        style={{ borderBottom: "3px solid #D6B46A" }}
      >
        <div className="container py-2">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <div className="olivio-kicker text-gold mb-2">
                <ShieldCheck size={14} className="me-1" />
                <span>{brandLabel}</span>
              </div>
              <h1 className="h2 fw-bold text-cream mb-2">{doc.title}</h1>
              <div className="d-flex flex-wrap gap-3 small" style={{ color: "rgba(244, 241, 232, 0.82)" }}>
                <span className="d-inline-flex align-items-center gap-1.5">
                  <FileText size={14} className="text-gold" />
                  <span>Versão {doc.version}</span>
                </span>
                {doc.identifier && (
                  <span className="d-inline-flex align-items-center gap-1.5">
                    <ShieldCheck size={14} className="text-gold" />
                    <span>ID {doc.identifier}</span>
                  </span>
                )}
                <span className="d-inline-flex align-items-center gap-1.5">
                  <Calendar size={14} className="text-gold" />
                  <span>Publicação: {doc.publishedAt}</span>
                </span>
                <span className="d-inline-flex align-items-center gap-1.5">
                  <Calendar size={14} className="text-gold" />
                  <span>Última atualização: {doc.updatedAt}</span>
                </span>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2 d-print-none">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-outline-cream btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"
              >
                <Printer size={15} />
                <span>Imprimir / Salvar PDF</span>
              </button>
              <Link
                href="/politica-de-cancelamento-e-reembolso"
                className="btn btn-outline-cream btn-sm px-3 py-2 fw-semibold"
              >
                Cancelamento e Reembolso
              </Link>
              <Link
                href={otherLink.href}
                className="btn btn-gold btn-sm px-3 py-2 fw-semibold"
              >
                {otherLink.label}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Conteúdo + Sumário Navegável */}
      <main className="flex-grow-1 py-5">
        <div className="container">
          <div className="row g-4 align-items-start">
            {/* Sumário Lateral */}
            <aside className="col-12 col-lg-3 d-print-none">
              <nav
                aria-label="Sumário do documento"
                className="bg-white rounded-4 p-4 shadow-sm"
                style={{
                  position: "sticky",
                  top: "96px",
                  border: "1px solid rgba(20, 43, 69, 0.1)",
                  maxHeight: "calc(100vh - 120px)",
                  overflowY: "auto",
                }}
              >
                <div
                  className="small fw-bold text-uppercase text-navy mb-3"
                  style={{ letterSpacing: "0.06em", fontSize: "0.74rem" }}
                >
                  Sumário
                </div>
                <ul className="list-unstyled d-flex flex-column gap-2 mb-0 small">
                  {doc.sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="text-decoration-none text-charcoal d-block py-1"
                        style={{ lineHeight: 1.35 }}
                      >
                        {section.heading}
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 pt-3 border-top d-flex flex-column gap-2 small">
                  <Link href="/preferencias-de-cookies" className="text-forest fw-semibold text-decoration-none">
                    Preferências de Cookies →
                  </Link>
                  <Link href="/privacidade-e-dados" className="text-forest fw-semibold text-decoration-none">
                    Privacidade e Dados (LGPD) →
                  </Link>
                </div>
              </nav>
            </aside>

            {/* Corpo Integral do Documento */}
            <article className="col-12 col-lg-9">
              <div
                className="bg-white rounded-4 p-4 p-md-5 shadow-sm"
                style={{ border: "1px solid rgba(20, 43, 69, 0.1)", lineHeight: 1.75 }}
              >
                {draftBanner && (
                  <div
                    role="note"
                    className="alert alert-warning border-0 small fw-semibold mb-4"
                    data-testid="legal-draft-banner"
                  >
                    {draftBanner}
                  </div>
                )}
                {/* Introdução */}
                <div className="mb-4 pb-4 border-bottom">
                  {doc.intro.map((p, idx) => (
                    <p key={idx} className={idx === 0 ? "fw-semibold text-navy mb-2" : "text-charcoal mb-2"}>
                      {p}
                    </p>
                  ))}
                </div>

                {/* Seções */}
                <div className="d-flex flex-column gap-4">
                  {doc.sections.map((section) => (
                    <section
                      key={section.id}
                      id={section.id}
                      style={{ scrollMarginTop: "100px" }}
                      className="pb-3 border-bottom"
                    >
                      <h2 className="h5 fw-bold text-navy mb-3">{section.heading}</h2>

                      {section.paragraphs?.map((p, idx) => (
                        <p key={idx} className="text-charcoal mb-2">
                          {p}
                        </p>
                      ))}

                      {section.list && (
                        <ul className="mb-3 ps-4">
                          {section.list.map((item, idx) => (
                            <li key={idx} className="mb-1 text-charcoal">
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}

                      {section.afterList?.map((p, idx) => (
                        <p key={idx} className="text-charcoal mb-2">
                          {p}
                        </p>
                      ))}

                      {section.subsections && (
                        <div className="d-flex flex-column gap-3 mt-3 ps-md-3">
                          {section.subsections.map((sub) => (
                            <div key={sub.id} id={sub.id} style={{ scrollMarginTop: "100px" }}>
                              <h3 className="h6 fw-bold text-forest mb-2">{sub.heading}</h3>
                              {sub.paragraphs?.map((p, idx) => (
                                <p key={idx} className="text-charcoal mb-2">
                                  {p}
                                </p>
                              ))}
                              {sub.list && (
                                <ul className="mb-2 ps-4">
                                  {sub.list.map((item, idx) => (
                                    <li key={idx} className="mb-1 text-charcoal">
                                      {item}
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {sub.afterList?.map((p, idx) => (
                                <p key={idx} className="text-charcoal mb-2">
                                  {p}
                                </p>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  ))}
                </div>

                {/* Fechamento */}
                <div
                  className="mt-4 p-4 rounded-3 text-center fw-semibold text-navy"
                  style={{ backgroundColor: "#FAF8F3", border: "1px solid rgba(214, 180, 106, 0.35)" }}
                >
                  {doc.closingNote}
                </div>
              </div>
            </article>
          </div>
        </div>
      </main>

      <div className="d-print-none">
        <PublicFooter />
      </div>
    </div>
  );
}
