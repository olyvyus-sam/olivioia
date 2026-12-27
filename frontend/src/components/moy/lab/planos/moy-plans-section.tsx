"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import "./moy-plans-section.css";

interface PlanCardData {
  id: "trimestral" | "semestral" | "anual";
  badge: string;
  badgeVariant: "std" | "pop" | "anual";
  subtitle: string;
  isFeatured?: boolean;
}

const PLANS: PlanCardData[] = [
  { id: "trimestral", badge: "Reta final", badgeVariant: "std", subtitle: "Para organizar os próximos três meses de preparação." },
  { id: "semestral", badge: "6 meses de preparação", badgeVariant: "pop", subtitle: "Mais tempo para consolidar conteúdo e acompanhar seu progresso." },
  { id: "anual", badge: "Melhor custo-benefício", badgeVariant: "anual", subtitle: "O menor valor equivalente por mês no período integral.", isFeatured: true },
];

interface PublicPlanPrice {
  code: string;
  name: string;
  duration_months: number;
  price_cents: number;
  price_formatted: string;
  monthly_equivalent_formatted: string;
  pix_price_cents: number;
  pix_price_formatted: string;
  pix_discount_percentage: number;
  checkout_enabled: boolean;
  card_checkout_enabled?: boolean;
  badge_text?: string | null;
  benefits: string[];
}

function formatBrlCents(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function MoyPlansSection({ id = "planos" }: { id?: string }) {
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [publicPlans, setPublicPlans] = useState<PublicPlanPrice[]>([]);
  const [plansLoaded, setPlansLoaded] = useState(false);
  const trialEnabled = process.env.NEXT_PUBLIC_MOY_TRIAL_ENABLED !== "false";
  const publicPlanByCode = Object.fromEntries(publicPlans.map((item) => [item.code.toLowerCase(), item])) as Record<string, PublicPlanPrice>;
  const comparisonBenefits = Array.from(new Set(publicPlans.flatMap((item) => item.benefits || [])));

  useEffect(() => {
    let active = true;
    fetch("/api/v1/subscriptions/public/plans", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Public pricing unavailable");
        const data = await response.json();
        if (active && Array.isArray(data)) setPublicPlans(data);
      })
      .catch(() => { if (active) setPublicPlans([]); })
      .finally(() => { if (active) setPlansLoaded(true); });
    return () => { active = false; };
  }, []);
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);

  useEffect(() => {
    const checkZoom = () => {
      const rootPx = parseFloat(
        window.getComputedStyle(document.documentElement).fontSize || "16"
      );
      setTextZoomHigh(rootPx >= 22);
    };
    checkZoom();
    window.addEventListener("resize", checkZoom);
    const mo = new MutationObserver(checkZoom);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    return () => {
      window.removeEventListener("resize", checkZoom);
      mo.disconnect();
    };
  }, []);

  return (
    <section
      id={id}
      className="moy-p5-section"
      aria-labelledby="moy-p5-heading"
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      <div className="moy-p5-wrap">
        {/* Cabeçalho da quinta dobra */}
        <header className="moy-p5-header">
          <p className="moy-p5-eyebrow">
            Planos e Assinaturas
          </p>
          <h2 id="moy-p5-heading" className="moy-p5-h2">
            Escolha o ritmo certo para a sua <em>aprovação.</em>
          </h2>
          <p className="moy-p5-lead">
            Conheça os períodos de acesso e os recursos efetivamente incluídos em cada plano.
            Primeiro, experimente a plataforma; as condições de contratação são apresentadas depois do teste.
          </p>
          <div className="moy-p5-conditions">
            <span className="moy-p5-pill">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>7 dias sem cartão de crédito</span>
            </span>
            <span className="moy-p5-pill">
              <Sparkles size={16} aria-hidden="true" />
              <span>Experimente primeiro. Decida depois.</span>
            </span>
          </div>
        </header>

        {/* Três cartões alimentados pela fonte pública de preços do backend */}
        <div className="moy-p5-grid" data-testid="p5-plans-grid">
          {!plansLoaded && <p role="status" className="moy-p5-plan-status">Carregando preços oficiais…</p>}
          {plansLoaded && publicPlans.length === 0 && <p role="status" className="moy-p5-plan-status">Os preços dos planos estão temporariamente indisponíveis.</p>}
          {PLANS.map((plan) => (
            <article
              key={plan.id}
              className={
                plan.isFeatured
                  ? "moy-p5-card moy-p5-card--anual"
                  : "moy-p5-card"
              }
              data-testid={`p5-card-${plan.id}`}
              aria-labelledby={`p5-title-${plan.id}`}
            >
              <div className="moy-p5-card-head">
                <div className="moy-p5-card-top-row">
                  <span
                    className={
                      plan.badgeVariant === "anual"
                        ? "moy-p5-badge moy-p5-badge--anual"
                        : plan.badgeVariant === "pop"
                          ? "moy-p5-badge moy-p5-badge--pop"
                          : "moy-p5-badge"
                    }
                  >
                    {publicPlanByCode[plan.id]?.badge_text || plan.badge}
                  </span>
                  <span className="moy-p5-duration">{publicPlanByCode[plan.id] ? `${publicPlanByCode[plan.id].duration_months} meses` : "Período indisponível"}</span>
                </div>
                <h3 id={`p5-title-${plan.id}`} className="moy-p5-plan-name">
                  {publicPlanByCode[plan.id]?.name || "Plano temporariamente indisponível"}
                </h3>
                <p className="moy-p5-plan-sub">{plan.subtitle}</p>
              </div>

              <div className="moy-p5-price-block">
                <div className="moy-p5-ref-row">
                  <span className="moy-p5-discount-tag">Valor de referência</span>
                </div>
                <div>
                  <div className="moy-p5-pix-total" data-testid={`p5-reference-total-${plan.id}`}>
                    {publicPlanByCode[plan.id]?.price_formatted || (plansLoaded ? "Indisponível" : "Carregando…")}
                  </div>
                  <div className="moy-p5-pix-total-label">
                    Período integral{publicPlanByCode[plan.id] ? ` · ${publicPlanByCode[plan.id].duration_months} meses` : ""}
                  </div>
                </div>
                <div className="moy-p5-monthly-eq" data-testid={`p5-monthly-eq-${plan.id}`}>
                  {publicPlanByCode[plan.id]?.monthly_equivalent_formatted ? `Equivalente a ${publicPlanByCode[plan.id].monthly_equivalent_formatted} por mês` : "Equivalente mensal indisponível"}
                </div>
                <p className="moy-p5-pix-rule">
                  Valores de referência. As condições da modalidade escolhida serão apresentadas antes da contratação.
                </p>
              </div>

              <ul
                className="moy-p5-benefits"
                aria-label={`Vantagens incluídas no ${publicPlanByCode[plan.id]?.name || plan.id}`}
              >
                {(publicPlanByCode[plan.id]?.benefits || []).map((benefit) => (
                  <li key={benefit} className="moy-p5-benefit-item">
                    <CheckCircle2 size={16} aria-hidden="true" className="moy-p5-benefit-icon" />
                    <span>{benefit}</span>
                  </li>
                ))}
                {plansLoaded && !publicPlanByCode[plan.id]?.benefits?.length && (
                  <li className="moy-p5-benefit-item">Benefícios temporariamente indisponíveis.</li>
                )}
              </ul>


            </article>
          ))}
        </div>

        <section className="moy-p5-trial-invitation" aria-labelledby="moy-p5-trial-title" data-testid="plg-trial-invitation">
          <p className="moy-p5-trial-eyebrow">Experimente primeiro. Decida depois.</p>
          <h3 id="moy-p5-trial-title">Teste grátis por 7 dias</h3>
          <p>Sem cartão de crédito. Sem cobrança automática.</p>
          {trialEnabled ? (
            <a href="/register?trial=7d" className="moy-p5-trial-button" data-testid="plg-trial-cta">
              Começar meu teste grátis <ArrowRight size={18} aria-hidden="true" />
            </a>
          ) : (
            <span className="moy-p5-trial-disabled" role="status">O cadastro experimental está temporariamente indisponível.</span>
          )}
          <p className="moy-p5-trial-footnote">Experimente primeiro. Decida depois.</p>
        </section>

        {/* Comparativo montado das mesmas permissões publicadas pelo backend */}
        <div className="moy-p5-compare-box">
          <button
            type="button"
            className="moy-p5-compare-toggle"
            data-testid="p5-compare-toggle"
            aria-expanded={compareOpen}
            aria-controls="moy-p5-compare-table"
            onClick={() => setCompareOpen((v) => !v)}
          >
            {compareOpen ? (
              <ChevronUp size={17} aria-hidden="true" />
            ) : (
              <ChevronDown size={17} aria-hidden="true" />
            )}
            <span>
              {compareOpen
                ? "Recolher comparativo completo de recursos"
                : "Ver comparativo completo de recursos"}
            </span>
          </button>

          {compareOpen && (
            <div
              id="moy-p5-compare-table"
              className="moy-p5-table-wrap"
              data-testid="p5-compare-table"
            >
              <table className="moy-p5-table">
                <thead>
                  <tr>
                    <th scope="col">Recurso</th>
                    <th scope="col">Trimestral</th>
                    <th scope="col">Semestral</th>
                    <th scope="col">Anual</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonBenefits.map((benefit) => (
                    <tr key={benefit}>
                      <td><strong>{benefit}</strong></td>
                      {["trimestral", "semestral", "anual"].map((code) => (
                        <td key={code} className="text-center">
                          {publicPlanByCode[code]?.benefits?.includes(benefit) ? "Incluído" : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </section>
  );
}
