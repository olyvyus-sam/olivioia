"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Bot, DollarSign, GraduationCap, RefreshCw, TrendingUp } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface MoneyMetric {
  value_cents: number | null;
  value_brl: string | null;
  status: string;
  formula: string;
  source: string;
  period: string;
  detail?: string | null;
}

interface RatioMetric {
  value: string | null;
  status: string;
  detail?: string | null;
}

interface ExecutiveV2 {
  competence_month: string;
  evaluated_at: string;
  financial: {
    revenue_today: MoneyMetric;
    revenue_month_cash: MoneyMetric;
    revenue_month_accrual: MoneyMetric;
    revenue_year: MoneyMetric;
    mrr: MoneyMetric;
    arr: MoneyMetric;
    expenses_fixed: MoneyMetric;
    expenses_variable: MoneyMetric;
    operating_result: MoneyMetric;
    operating_margin_pct: RatioMetric;
    average_ticket: MoneyMetric;
    fees_month: MoneyMetric;
    refunds_month: MoneyMetric;
    delinquent_subscriptions: { value: number };
  };
  commercial: {
    total_users: number;
    active_users: number;
    admins_active: number;
    paid_active: number;
    trial_active: number;
    trial_expired: number;
    courtesy_active: number;
    canceled_subscriptions: number;
    conversion_rate_pct: RatioMetric;
    churn_rate_pct: RatioMetric;
    plan_distribution: Record<string, number>;
  };
  pedagogical: {
    active_exams: number;
    study_plan_items: number;
    questions_total: number;
    questions_approved: number;
    questions_rejected: number;
    attempts_30d: number;
    accuracy_30d_pct: RatioMetric;
    simulated_exams_total: number;
  };
  ai_and_catalog: {
    telemetry_status: string;
    telemetry_detail?: string | null;
    by_provider: Array<{
      provider: string;
      model: string;
      requests: number;
      prompt_tokens: number;
      completion_tokens: number;
      avg_latency_ms: number;
      failures: number;
      direct_cost_status: string;
    }>;
    question_gateway: {
      provider_name: string;
      contracted_monthly_brl: string;
      quota_requests_monthly: number;
      quota_questions_monthly: number;
      gateway_status: string;
      detail: string;
    };
  };
  operations: {
    open_priority_actions: number;
    active_maintenance_scopes: number;
    failed_webhooks: number;
  };
}

function fmtMoney(m: MoneyMetric): string {
  if (m.status === "denominator_zero") return "Indefinido (denom. 0)";
  if (m.status === "error" || m.value_brl === null) return "Indisponível";
  const num = Number(m.value_brl);
  return `R$ ${num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtRatio(r: RatioMetric): string {
  if (r.status === "denominator_zero") return "Indefinido (denom. 0)";
  if (r.value === null) return "Indisponível";
  return `${r.value}%`;
}

export function ExecutiveEssentialOverview() {
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(defaultMonth);
  const [data, setData] = useState<ExecutiveV2 | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminApi<ExecutiveV2>(
        `/admin/essential/executive?competence_month=${encodeURIComponent(month)}`
      );
      setData(res);
    } catch (err: any) {
      setError(err?.message || "Falha ao carregar indicadores essenciais.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="card border-0 shadow-sm mb-4" data-testid="executive-essential-v2">
      <div className="card-header bg-white border-bottom py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2">
            <BarChart3 size={17} className="text-primary" />
            Painel Gerencial Integrado (Fonte Única de Verdade — Etapa 02)
          </h2>
          <p className="text-muted small mb-0">
            Precisão monetária em centavos inteiros. Indicadores com denominador zero são marcados como indefinidos (nunca R$ 0,00).
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <label htmlFor="exec-competence-month" className="small text-muted mb-0">Competência:</label>
          <input
            id="exec-competence-month"
            type="month"
            className="form-control form-control-sm"
            style={{ width: "auto" }}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      <div className="card-body">
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {loading && !data ? (
          <div className="text-muted small py-3">Carregando indicadores financeiros, comerciais, pedagógicos e de IA...</div>
        ) : data ? (
          <div className="row g-3">
            {/* Financeiro */}
            <div className="col-12 col-xl-6">
              <div className="p-3 rounded-3 border h-100">
                <h3 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                  <DollarSign size={15} className="text-success" />
                  Indicadores Financeiros ({data.competence_month})
                </h3>
                <div className="row g-2 small">
                  <div className="col-6 col-md-4"><div className="text-muted">Receita Hoje</div><div className="fw-bold">{fmtMoney(data.financial.revenue_today)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Mês (Caixa)</div><div className="fw-bold">{fmtMoney(data.financial.revenue_month_cash)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Mês (Competência)</div><div className="fw-bold">{fmtMoney(data.financial.revenue_month_accrual)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">MRR</div><div className="fw-bold">{fmtMoney(data.financial.mrr)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">ARR</div><div className="fw-bold">{fmtMoney(data.financial.arr)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Ticket Médio</div><div className="fw-bold">{fmtMoney(data.financial.average_ticket)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Desp. Fixas</div><div className="fw-bold text-danger">{fmtMoney(data.financial.expenses_fixed)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Desp. Variáveis</div><div className="fw-bold text-danger">{fmtMoney(data.financial.expenses_variable)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Resultado Op.</div><div className="fw-bold">{fmtMoney(data.financial.operating_result)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Margem Op.</div><div className="fw-bold">{fmtRatio(data.financial.operating_margin_pct)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Taxas / Estornos</div><div className="fw-bold">{fmtMoney(data.financial.fees_month)} / {fmtMoney(data.financial.refunds_month)}</div></div>
                  <div className="col-6 col-md-4"><div className="text-muted">Inadimplentes</div><div className="fw-bold">{data.financial.delinquent_subscriptions.value}</div></div>
                </div>
              </div>
            </div>

            {/* Comercial & Pedagógico */}
            <div className="col-12 col-xl-6">
              <div className="p-3 rounded-3 border h-100">
                <h3 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
                  <TrendingUp size={15} className="text-primary" />
                  Comercial & Pedagógico
                </h3>
                <div className="row g-2 small mb-3">
                  <div className="col-4"><div className="text-muted">Conversão</div><div className="fw-bold">{fmtRatio(data.commercial.conversion_rate_pct)}</div></div>
                  <div className="col-4"><div className="text-muted">Churn</div><div className="fw-bold">{fmtRatio(data.commercial.churn_rate_pct)}</div></div>
                  <div className="col-4"><div className="text-muted">Cortesias</div><div className="fw-bold">{data.commercial.courtesy_active}</div></div>
                  <div className="col-4"><div className="text-muted">Concursos</div><div className="fw-bold">{data.pedagogical.active_exams}</div></div>
                  <div className="col-4"><div className="text-muted">Questões (Aprov.)</div><div className="fw-bold">{data.pedagogical.questions_total} ({data.pedagogical.questions_approved})</div></div>
                  <div className="col-4"><div className="text-muted">Acerto 30d</div><div className="fw-bold">{fmtRatio(data.pedagogical.accuracy_30d_pct)}</div></div>
                </div>
                <div className="p-2 rounded bg-light border small">
                  <div className="fw-semibold d-flex align-items-center gap-1 mb-1">
                    <GraduationCap size={14} />
                    MOY Question Gateway — {data.ai_and_catalog.question_gateway.provider_name}
                  </div>
                  <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                    Contrato: <strong>R$ {data.ai_and_catalog.question_gateway.contracted_monthly_brl}/mês</strong> • Cotas: {data.ai_and_catalog.question_gateway.quota_requests_monthly.toLocaleString("pt-BR")} req / {data.ai_and_catalog.question_gateway.quota_questions_monthly.toLocaleString("pt-BR")} questões • Status Gateway: <span className="badge text-bg-secondary">{data.ai_and_catalog.question_gateway.gateway_status}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* IA & Provedores */}
            <div className="col-12">
              <div className="p-3 rounded-3 border">
                <h3 className="h6 fw-bold mb-2 d-flex align-items-center gap-2">
                  <Bot size={15} className="text-info" />
                  Telemetria de Inteligência Artificial (Groq gratuito, Gemini, Ollama/Qwen, NVIDIA)
                </h3>
                {data.ai_and_catalog.by_provider.length === 0 ? (
                  <div className="text-muted small">
                    {data.ai_and_catalog.telemetry_detail || "Sem chamadas de IA registradas neste ambiente."}
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm small mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>Provedor</th>
                          <th>Modelo</th>
                          <th>Requisições</th>
                          <th>Tokens (In/Out)</th>
                          <th>Latência Média</th>
                          <th>Falhas</th>
                          <th>Custo Direto</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.ai_and_catalog.by_provider.map((p, idx) => (
                          <tr key={idx}>
                            <td><code>{p.provider}</code></td>
                            <td>{p.model}</td>
                            <td>{p.requests}</td>
                            <td>{p.prompt_tokens} / {p.completion_tokens}</td>
                            <td>{p.avg_latency_ms} ms</td>
                            <td>{p.failures}</td>
                            <td><span className="badge text-bg-light border">{p.direct_cost_status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
