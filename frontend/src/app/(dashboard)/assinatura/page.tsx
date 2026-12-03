"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, RefreshCw, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { PLAN_OFFERS } from "@/lib/plan-offers";

interface QuotaItem {
  key: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
}

interface MyUsageResponse {
  month_label: string;
  role: string;
  access: {
    has_access: boolean;
    state: string;
    days_remaining?: number | null;
    banner_message?: string | null;
  };
  quotas: QuotaItem[];
}

interface PublicPlan {
  code: string;
  name: string;
  duration_months?: number;
  price_formatted?: string;
  pix_price_formatted?: string;
  pix_label?: string;
  asaas_link?: string;
}

export default function AssinaturaPage() {
  const [usage, setUsage] = useState<MyUsageResponse | null>(null);
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [u, p] = await Promise.all([
        fetchApi<MyUsageResponse>("/subscriptions/my-usage"),
        fetchApi<PublicPlan[]>("/subscriptions/public/plans").catch(() => []),
      ]);
      setUsage(u);
      setPlans(p);
    } catch (err) {
      console.error("Erro ao carregar assinatura:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stateLabels: Record<string, string> = {
    TRIAL_ACTIVE: "Período Gratuito Ativo (7 Dias)",
    PAID_ACTIVE: "Assinatura Premium Ativa",
    ADMIN_BYPASS: "Acesso Administrativo Ilimitado",
    TRIAL_EXPIRED: "Período Gratuito Encerrado",
    ACCESS_BLOCKED: "Acesso Suspenso",
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-forest text-gold border border-gold px-3 py-1 mb-2">
              <CreditCard className="w-3.5 h-3.5" />
              <span>MINHA ASSINATURA & CONSUMO DE IA</span>
            </div>
            <h1 className="h4 fw-extrabold text-cream mb-1">
              Transparência total do seu <span className="text-gold">plano e cotas mensais</span>
            </h1>
            <p className="small text-cream opacity-75 mb-0">
              Acompanhe em tempo real o uso dos recursos de Inteligência Artificial no mês ({usage?.month_label || "--"}) e gerencie seu acesso.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Atualizar Uso</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card bg-white border border-gold rounded-4 p-5 text-center text-secondary">
          Carregando status da conta...
        </div>
      ) : (
        <>
          {/* Status atual */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
              <div className="d-flex align-items-center gap-3">
                <div
                  className="rounded-3 bg-forest border border-gold text-gold d-flex align-items-center justify-content-center"
                  style={{ width: "48px", height: "48px" }}
                >
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="small text-secondary fw-bold text-uppercase">Status do Acesso</div>
                  <div className="h5 fw-extrabold text-navy mb-0">
                    {stateLabels[usage?.access?.state || ""] || usage?.access?.state || "Ativo"}
                  </div>
                </div>
              </div>
              {usage?.access?.days_remaining !== undefined && usage?.access?.days_remaining !== null && (
                <span className="badge rounded-pill bg-navy text-gold px-3 py-2 fs-6">
                  {usage.access.days_remaining} dia(s) restante(s)
                </span>
              )}
            </div>
          </div>

          {/* Medidor de Cotas de IA */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
              <Zap className="w-4 h-4 text-gold" />
              Consumo Mensal de Recursos ({usage?.month_label})
            </h2>
            <div className="row g-3">
              {(usage?.quotas || []).map((q) => {
                const pct = Math.min(100, Math.round((q.used / Math.max(1, q.limit)) * 100));
                return (
                  <div className="col-12 col-md-6" key={q.key}>
                    <div className="p-3 rounded-3 bg-cream border border-gold h-100">
                      <div className="d-flex justify-content-between small fw-bold text-navy mb-1">
                        <span>{q.label}</span>
                        <span>
                          {q.used} / {q.limit} ({q.unit})
                        </span>
                      </div>
                      <div className="progress bg-white" style={{ height: "8px" }}>
                        <div
                          className={`progress-bar ${pct > 85 ? "bg-danger" : "bg-emerald"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Planos de Upgrade */}
          {plans.length > 0 && (
            <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
              <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold" />
                Planos Disponíveis (Liberação Automática via PIX / Cartão)
              </h2>
              <div className="row g-3">
                {plans.map((plan) => {
                  const codeKey = plan.code.toUpperCase();
                  const offer = PLAN_OFFERS[codeKey] || PLAN_OFFERS.TRIMESTRAL;
                  const isAnual = codeKey === "ANUAL";
                  return (
                    <div className="col-12 col-md-4" key={plan.code}>
                      <div className={`p-4 rounded-4 text-cream border h-100 d-flex flex-column justify-content-between ${isAnual ? "bg-forest border-2 border-gold" : "bg-navy border-gold"}`}>
                        <div>
                          <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                            <span className="small fw-extrabold text-gold text-uppercase">{plan.name}</span>
                            <span className="badge rounded-pill bg-gold text-navy fw-extrabold" style={{ fontSize: "10px" }}>
                              {offer.badge}
                            </span>
                          </div>
                          <p className="text-cream opacity-80 mb-2" style={{ fontSize: "12.5px" }}>
                            {offer.subtitle}
                          </p>
                          <div className="h4 fw-extrabold text-gold mb-1">
                            {plan.pix_price_formatted || plan.price_formatted}
                          </div>
                          {offer.savingsNote && (
                            <div className="small fw-bold text-emerald mb-2">{offer.savingsNote}</div>
                          )}
                          {plan.pix_label && (
                            <span className="badge bg-gold text-navy mb-3">{plan.pix_label}</span>
                          )}
                          <ul className="list-unstyled small text-cream d-flex flex-column gap-1.5 mb-3">
                            {offer.included.map((item, idx) => (
                              <li key={idx} className="d-flex align-items-start gap-1.5">
                                <CheckCircle2 className={`w-3.5 h-3.5 flex-shrink-0 mt-1 ${isAnual ? "text-gold" : "text-emerald"}`} />
                                <span className={item.highlight ? "fw-bold" : "opacity-85"}>{item.text}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        {plan.asaas_link && (
                          <a
                            href={plan.asaas_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-gold text-navy fw-extrabold w-100"
                          >
                            {isAnual ? "Garantir Plano Anual →" : "Assinar Agora →"}
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
