"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  PLAN_COMPARISON_ROWS,
  PLAN_OFFERS,
  type PublicPlan,
} from "@/lib/plan-offers";
import { trackMarketingEvent } from "@/lib/tracking";
import { ArrowRight, Check, CheckCircle2, Minus, ShieldCheck } from "lucide-react";

export function PlansShowcase() {
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [plansLoaded, setPlansLoaded] = useState(false);

  useEffect(() => {
    trackMarketingEvent("view_plans", { source: "planos_page" });
    async function loadPlans() {
      try {
        const res = await fetch("/api/v1/subscriptions/public/plans");
        if (res.ok) {
          const data: PublicPlan[] = await res.json();
          if (Array.isArray(data)) setPlans(data);
        }
      } catch {
        /* sem fallback de preço local; o backend é a fonte autoritativa */
      } finally {
        setPlansLoaded(true);
      }
    }
    loadPlans();
  }, []);

  return (
    <section className="py-5 bg-cream" id="tabela-planos">
      <div className="container py-2">
        <div className="text-center mx-auto mb-5" style={{ maxWidth: "740px" }}>
          <div className="olivio-kicker text-forest justify-content-center mb-2">
            Investimento transparente • Desconto real no PIX
          </div>
          <h2 className="h2 fw-bold text-navy mb-2">
            Escolha o plano ideal para o seu prazo de aprovação
          </h2>
          <p className="text-muted mb-0">
            Todos os planos começam com acesso imediato à plataforma. Se preferir, teste gratuitamente por 7 dias sem cartão antes de assinar.
          </p>
        </div>

        {/* Cards usam exclusivamente os valores fornecidos pela API comercial. */}
        {!plans.length ? (
          <p className="text-center text-muted py-4" role="status">
            {plansLoaded ? "Os valores dos planos estão temporariamente indisponíveis." : "Carregando condições dos planos…"}
          </p>
        ) : null}
        <div className="row g-4 align-items-stretch mb-5">
          {plans.map((plan) => {
            const meta = PLAN_OFFERS[plan.code] || PLAN_OFFERS.TRIMESTRAL;
            const isAnnual = plan.code === "ANUAL";
            const isSemestral = plan.code === "SEMESTRAL";
            const isFeatured = isAnnual || isSemestral;

            return (
              <div key={plan.code} className="col-12 col-lg-4">
                <div
                  className="h-100 rounded-4 p-4 d-flex flex-column position-relative"
                  style={{
                    backgroundColor: isAnnual ? "#142B45" : "#FFFFFF",
                    color: isAnnual ? "#F4F1E8" : "#142B45",
                    border: isAnnual
                      ? "2px solid #D6B46A"
                      : isSemestral
                        ? "2px solid #174D3A"
                        : "1px solid rgba(20, 43, 69, 0.14)",
                    boxShadow: isFeatured
                      ? "0 18px 40px rgba(20, 43, 69, 0.12)"
                      : "0 4px 14px rgba(20, 43, 69, 0.05)",
                  }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span
                      className="badge rounded-pill px-3 py-2 text-uppercase fw-bold"
                      style={{
                        backgroundColor: isAnnual
                          ? "#D6B46A"
                          : isSemestral
                            ? "#174D3A"
                            : "rgba(20, 43, 69, 0.08)",
                        color: isAnnual ? "#142B45" : isSemestral ? "#F4F1E8" : "#142B45",
                        fontSize: "0.7rem",
                        letterSpacing: "0.06em",
                      }}
                    >
                      {plan.badge_text || meta.badge}
                    </span>
                    {plan.pix_label && (
                      <span
                        className="small fw-semibold"
                        style={{ color: isAnnual ? "#6CE5A3" : "#1CA45D", fontSize: "0.78rem" }}
                      >
                        {plan.pix_label}
                      </span>
                    )}
                  </div>

                  <h3 className="h4 fw-bold mb-1" style={{ color: isAnnual ? "#F4F1E8" : "#142B45" }}>
                    {plan.name}
                  </h3>
                  <p
                    className="small mb-3"
                    style={{ color: isAnnual ? "rgba(244, 241, 232, 0.8)" : "#5C6672" }}
                  >
                    {meta.subtitle}
                  </p>

                  {/* Preço */}
                  <div
                    className="rounded-3 p-3 mb-3"
                    style={{
                      backgroundColor: isAnnual
                        ? "rgba(244, 241, 232, 0.06)"
                        : "#FAF8F3",
                      border: isAnnual
                        ? "1px solid rgba(214, 180, 106, 0.25)"
                        : "1px solid rgba(20, 43, 69, 0.08)",
                    }}
                  >
                    <div className="d-flex align-items-baseline gap-2">
                      <span
                        className="h2 fw-bold mb-0"
                        style={{ color: isAnnual ? "#D6B46A" : "#142B45" }}
                      >
                        {plan.monthly_equivalent_formatted}
                      </span>
                      <span
                        className="small"
                        style={{ color: isAnnual ? "rgba(244,241,232,0.72)" : "#5C6672" }}
                      >
                        /mês equivalente
                      </span>
                    </div>
                    <div
                      className="small mt-1"
                      style={{ color: isAnnual ? "rgba(244,241,232,0.85)" : "#292D32" }}
                    >
                      Total: <strong>{plan.price_formatted}</strong> ({plan.duration_months} meses)
                    </div>
                    {plan.pix_price_formatted && (
                      <div
                        className="small fw-semibold mt-1"
                        style={{ color: isAnnual ? "#6CE5A3" : "#174D3A" }}
                      >
                        No PIX: {plan.pix_price_formatted} ({plan.pix_discount_percentage}% OFF)
                      </div>
                    )}
                    {meta.savingsNote && (
                      <div
                        className="mt-2 pt-2 small"
                        style={{
                          borderTop: isAnnual
                            ? "1px solid rgba(244,241,232,0.12)"
                            : "1px solid rgba(20,43,69,0.08)",
                          color: isAnnual ? "#D6B46A" : "#174D3A",
                          fontSize: "0.78rem",
                        }}
                      >
                        {meta.savingsNote}
                      </div>
                    )}
                  </div>

                  {/* Benefícios incluídos */}
                  <ul className="list-unstyled d-flex flex-column gap-2 small mb-4 flex-grow-1">
                    {meta.included.map((item) => (
                      <li key={item.text} className="d-flex align-items-start gap-2">
                        <CheckCircle2
                          size={16}
                          className="flex-shrink-0 mt-1"
                          style={{ color: isAnnual ? "#D6B46A" : "#1CA45D" }}
                        />
                        <span
                          className={item.highlight ? "fw-semibold" : ""}
                          style={{
                            color: isAnnual
                              ? item.highlight
                                ? "#FFFFFF"
                                : "rgba(244,241,232,0.86)"
                              : "#292D32",
                          }}
                        >
                          {item.text}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA */}
                  <div className="d-flex flex-column gap-2 mt-auto">
                    <Link
                      href="/contato"
                      onClick={() =>
                        trackMarketingEvent("cta_click", {
                          cta_location: "plans_card",
                          cta_label: `Falar com a MOY (${plan.code})`,
                          plan_code: plan.code,
                        })
                      }
                      className={`btn btn-lg w-100 fw-semibold d-inline-flex align-items-center justify-content-center gap-2 ${
                        isAnnual
                          ? "btn-gold"
                          : isSemestral
                            ? "btn-navy text-cream"
                            : "btn-outline-navy"
                      }`}
                    >
                      <span>Falar com a MOY</span>
                      <ArrowRight size={17} />
                    </Link>
                    <div
                      className="text-center"
                      style={{
                        fontSize: "0.75rem",
                        color: isAnnual ? "rgba(244,241,232,0.78)" : "#475569",
                      }}
                    >
                      Valores informativos — contratação disponível no lançamento institucional
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tabela Comparativa Completa */}
        <div
          className="bg-white rounded-4 p-4 shadow-sm"
          style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}
        >
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
            <div>
              <h3 className="h5 fw-bold text-navy mb-1">Comparativo detalhado dos planos</h3>
              <p className="small text-muted mb-0">
                Todos os planos incluem Edital Verticalizado, Questões Comentadas, Caderno de Erros, Flashcards e Vade Mecum.
              </p>
            </div>
            <span className="d-inline-flex align-items-center gap-2 small fw-semibold text-forest">
              <ShieldCheck size={16} />
              <span>Valores informativos — lançamento comercial</span>
            </span>
          </div>

          <div className="table-responsive">
            <table className="table align-middle mb-0 small">
              <thead>
                <tr style={{ borderBottom: "2px solid rgba(20, 43, 69, 0.12)" }}>
                  <th className="py-3 text-navy">Recurso</th>
                  <th className="py-3 text-center text-navy">Trimestral</th>
                  <th className="py-3 text-center text-forest">Semestral</th>
                  <th className="py-3 text-center text-navy" style={{ backgroundColor: "rgba(214, 180, 106, 0.14)" }}>
                    Anual (Melhor Custo-Benefício)
                  </th>
                </tr>
              </thead>
              <tbody>
                {PLAN_COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-3 fw-medium text-navy">{row.feature}</td>
                    <td className="py-3 text-center text-muted">
                      {row.trimestral === "—" ? <Minus size={14} /> : row.trimestral}
                    </td>
                    <td className="py-3 text-center fw-medium text-forest">
                      {row.semestral === "—" ? <Minus size={14} /> : row.semestral}
                    </td>
                    <td
                      className="py-3 text-center fw-bold text-navy"
                      style={{ backgroundColor: "rgba(214, 180, 106, 0.08)" }}
                    >
                      <span className="d-inline-flex align-items-center gap-1">
                        <Check size={14} className="text-forest" />
                        <span>{row.anual}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
