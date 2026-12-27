"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ShieldCheck, ArrowRight } from "lucide-react";
import { type PublicPlan } from "@/lib/plan-offers";
import { trackMarketingEvent } from "@/lib/tracking";

export function PlansShowcase() {
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [plansLoaded, setPlansLoaded] = useState(false);

  useEffect(() => {
    trackMarketingEvent("view_plans", { source: "planos_page" });
    let active = true;
    async function loadPlans() {
      try {
        const res = await fetch("/api/v1/subscriptions/public/plans");
        if (res.ok) {
          const data: PublicPlan[] = await res.json();
          if (active && Array.isArray(data)) setPlans(data);
        }
      } catch {
        // Sem preço ou benefício de fallback: a API é a fonte autoritativa.
      } finally {
        if (active) setPlansLoaded(true);
      }
    }
    void loadPlans();
    return () => { active = false; };
  }, []);

  const comparisonBenefits = Array.from(new Set(plans.flatMap((plan) => plan.benefits || [])));

  return (
    <section className="py-5 bg-cream" id="tabela-planos">
      <div className="container py-2">
        <div className="text-center mx-auto mb-5" style={{ maxWidth: "740px" }}>
          <div className="olivio-kicker text-forest justify-content-center mb-2">Conheça os períodos de acesso</div>
          <h2 className="h2 fw-bold text-navy mb-2">Escolha o ritmo certo para a sua preparação</h2>
          <p className="text-muted mb-0">
            Veja os planos e os recursos incluídos. Você pode experimentar a plataforma por 7 dias, sem cartão de crédito e sem cobrança automática, antes de decidir.
          </p>
        </div>

        {!plans.length && (
          <p className="text-center text-muted py-4" role="status">
            {plansLoaded ? "Os planos estão temporariamente indisponíveis." : "Carregando planos…"}
          </p>
        )}
        <div className="row g-4 align-items-stretch mb-4" data-testid="public-plans-grid">
          {plans.map((plan) => {
            const annual = plan.code === "ANUAL";
            const duration = plan.duration_months;
            return (
              <div key={plan.code} className="col-12 col-lg-4">
                <article
                  className="h-100 rounded-4 p-4 d-flex flex-column position-relative"
                  data-testid={`public-plan-${plan.code.toLowerCase()}`}
                  style={{
                    backgroundColor: annual ? "#142B45" : "#FFFFFF",
                    color: annual ? "#F4F1E8" : "#142B45",
                    border: annual ? "2px solid #D6B46A" : "1px solid rgba(20, 43, 69, 0.14)",
                    boxShadow: annual ? "0 18px 40px rgba(20, 43, 69, 0.12)" : "0 4px 14px rgba(20, 43, 69, 0.05)",
                  }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="badge rounded-pill px-3 py-2 text-uppercase fw-bold" style={{ backgroundColor: annual ? "#D6B46A" : "rgba(20, 43, 69, 0.08)", color: "#142B45", fontSize: "0.7rem", letterSpacing: "0.06em" }}>
                      {annual ? "Melhor custo-benefício" : `${duration} meses de acesso`}
                    </span>
                  </div>
                  <h3 className="h4 fw-bold mb-1" style={{ color: annual ? "#F4F1E8" : "#142B45" }}>{plan.name}</h3>
                  <p className="small mb-3" style={{ color: annual ? "rgba(244, 241, 232, 0.8)" : "#5C6672" }}>
                    Acesso pelo período integral de {duration} meses.
                  </p>
                  <div className="rounded-3 p-3 mb-3" style={{ backgroundColor: annual ? "rgba(244, 241, 232, 0.06)" : "#FAF8F3", border: annual ? "1px solid rgba(214, 180, 106, 0.25)" : "1px solid rgba(20, 43, 69, 0.08)" }}>
                    <div className="small" style={{ color: annual ? "rgba(244,241,232,0.75)" : "#5C6672" }}>Valor de referência pelo período completo</div>
                    <div className="h2 fw-bold mb-0" data-testid={`public-price-${plan.code.toLowerCase()}`} style={{ color: annual ? "#D6B46A" : "#142B45" }}>{plan.price_formatted}</div>
                    <div className="small mt-1" style={{ color: annual ? "rgba(244,241,232,0.85)" : "#292D32" }}>
                      Equivalente a {plan.monthly_equivalent_formatted} por mês; não é cobrança mensal.
                    </div>
                  </div>
                  <ul className="list-unstyled d-flex flex-column gap-2 small mb-0 flex-grow-1" aria-label={`Recursos incluídos no ${plan.name}`}>
                    {(plan.benefits || []).map((benefit) => (
                      <li key={benefit} className="d-flex align-items-start gap-2">
                        <CheckCircle2 size={16} className="flex-shrink-0 mt-1" style={{ color: annual ? "#D6B46A" : "#1CA45D" }} aria-hidden="true" />
                        <span style={{ color: annual ? "rgba(244,241,232,0.9)" : "#292D32" }}>{benefit}</span>
                      </li>
                    ))}
                    {plansLoaded && !plan.benefits?.length && <li className="text-muted">Benefícios temporariamente indisponíveis.</li>}
                  </ul>
                </article>
              </div>
            );
          })}
        </div>

        <section className="mx-auto text-center rounded-4 p-4 p-md-5 mb-5" aria-labelledby="plans-trial-title" data-testid="plans-trial-invitation" style={{ maxWidth: 900, background: "#082446", color: "#F4F1E8" }}>
          <h3 id="plans-trial-title" className="h3 fw-bold mb-2">Teste grátis por 7 dias</h3>
          <p className="mb-3">Sem cartão de crédito. Sem cobrança automática.</p>
          <a href="/register?trial=7d" className="btn btn-lg fw-bold px-4" data-testid="plans-trial-cta" onClick={() => trackMarketingEvent("cta_click", { cta_location: "plans_unified_trial", cta_label: "Começar meu teste grátis" })} style={{ backgroundColor: "#EA731A", color: "#082446" }}>
            Começar meu teste grátis <ArrowRight size={18} className="ms-1" aria-hidden="true" />
          </a>
          <p className="small mt-3 mb-0">Experimente primeiro. Decida depois.</p>
        </section>

        {plans.length > 0 && (
          <div className="bg-white rounded-4 p-4 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
              <div><h3 className="h5 fw-bold text-navy mb-1">Comparativo detalhado dos planos</h3><p className="small text-muted mb-0">Recursos derivados das permissões efetivas de cada plano.</p></div>
              <span className="d-inline-flex align-items-center gap-2 small fw-semibold text-forest"><ShieldCheck size={16} />Permissões publicadas pelo backend</span>
            </div>
            <div className="table-responsive"><table className="table align-middle mb-0 small">
              <thead><tr><th>Recurso</th>{plans.map((p) => <th key={p.code} className="text-center">{p.name}</th>)}</tr></thead>
              <tbody>{comparisonBenefits.map((benefit) => <tr key={benefit}><td className="fw-medium text-navy">{benefit}</td>{plans.map((p) => <td key={p.code} className="text-center">{p.benefits?.includes(benefit) ? "Incluído" : "—"}</td>)}</tr>)}</tbody>
            </table></div>
          </div>
        )}
      </div>
    </section>
  );
}
