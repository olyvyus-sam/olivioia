"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, RefreshCw, Save, ShieldCheck, Sparkles, X } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface PlanItem {
  id: string;
  code: string;
  name: string;
  duration_months: number;
  price_cents: number;
  price_formatted: string;
  monthly_equivalent_formatted: string;
  is_active: boolean;
  badge_text?: string | null;
}

interface QuotaConfig {
  max_ai_requests_per_day: number;
  max_questions_generated: number;
  max_simulated_exams: number;
  max_documents_processed: number;
  max_upload_size_mb: number;
  is_enforced: boolean;
}

interface PaymentsPayload {
  subscriptions: Array<{
    id: string;
    user_name: string;
    user_email: string;
    plan_name: string;
    status: string;
    payment_provider: string;
    expires_at?: string | null;
    created_at?: string | null;
  }>;
  pix_charges: Array<{
    id: string;
    plan_code: string;
    discount_percentage: number;
    original_brl: number;
    discounted_brl: number;
    provider_payment_id?: string | null;
    status: string;
    user_email?: string | null;
    user_name?: string | null;
    created_at?: string | null;
  }>;
}

const surfaceCard: React.CSSProperties = {
  backgroundColor: "var(--surface)",
  color: "var(--charcoal)",
  border: "1px solid var(--border-subtle)",
};

const subtleBlock: React.CSSProperties = {
  backgroundColor: "var(--surface-subtle)",
  color: "var(--charcoal)",
  border: "1px solid var(--border-subtle)",
};

export default function GestaoFinanceiroPage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [quotas, setQuotas] = useState<QuotaConfig | null>(null);
  const [gateway, setGateway] = useState<Record<string, any>>({});
  const [payments, setPayments] = useState<PaymentsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingCode, setSavingCode] = useState<string | null>(null);
  const [savingQuotas, setSavingQuotas] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadFinanceiro = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, pay] = await Promise.all([
        fetchAdminApi<any>("/subscriptions/admin/overview"),
        fetchAdminApi<PaymentsPayload>("/admin/payments").catch(() => ({ subscriptions: [], pix_charges: [] })),
      ]);
      const pList: PlanItem[] = ov?.plans || [];
      setPlans(pList);
      const map: Record<string, string> = {};
      pList.forEach((p) => {
        map[p.code] = (p.price_cents / 100).toFixed(2);
      });
      setPriceEdits(map);
      setQuotas(ov?.quota_config || null);
      setGateway(ov?.gateway_config || {});
      setPayments(pay);
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Erro ao carregar módulo financeiro." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFinanceiro();
  }, [loadFinanceiro]);

  const handleSavePlan = async (plan: PlanItem, toggleActive?: boolean) => {
    setSavingCode(plan.code);
    setFeedback(null);
    try {
      const parsedBrl = parseFloat((priceEdits[plan.code] || "0").replace(",", "."));
      const priceCents = Number.isFinite(parsedBrl) && parsedBrl >= 1 ? Math.round(parsedBrl * 100) : plan.price_cents;
      await fetchAdminApi(`/subscriptions/admin/plans/${plan.code}`, {
        method: "PUT",
        body: JSON.stringify({
          price_cents: priceCents,
          is_active: toggleActive !== undefined ? !plan.is_active : plan.is_active,
        }),
      });
      setFeedback({ type: "success", text: `Plano "${plan.name}" atualizado com sucesso.` });
      await loadFinanceiro();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Falha ao atualizar plano." });
    } finally {
      setSavingCode(null);
    }
  };

  const handleSaveQuotas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotas) return;
    setSavingQuotas(true);
    setFeedback(null);
    try {
      await fetchAdminApi("/subscriptions/admin/quotas", {
        method: "PUT",
        body: JSON.stringify(quotas),
      });
      setFeedback({ type: "success", text: "Cotas globais de IA atualizadas." });
      await loadFinanceiro();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Falha ao salvar cotas." });
    } finally {
      setSavingQuotas(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4 pb-5">
      <div className="rounded-4 p-4 shadow-sm d-flex justify-content-between align-items-center" style={surfaceCard}>
        <div>
          <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
            <CreditCard className="w-6 h-6 text-gold" />
            Financeiro, Planos AbacatePay PIX &amp; Cotas de IA
          </h1>
          <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
            Gerencie planos públicos, limites de consumo de IA no período gratuito e acompanhe assinaturas e cobranças PIX.
          </p>
        </div>
        <button
          type="button"
          onClick={loadFinanceiro}
          disabled={loading}
          className="btn btn-sm btn-navy px-3"
          style={{ minHeight: "40px", color: "#DFC079" }}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {feedback && (
        <div className={`alert ${feedback.type === "success" ? "alert-success" : "alert-danger"} d-flex justify-content-between align-items-center mb-0`}>
          <span className="small fw-semibold">{feedback.text}</span>
          <button type="button" className="btn btn-sm btn-link p-0" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Planos & Gateway */}
      <div className="row g-4">
        <div className="col-12 col-lg-7">
          <div className="rounded-4 p-4 shadow-sm h-100" style={surfaceCard}>
            <h2 className="h6 fw-extrabold mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              Planos &amp; Preços
            </h2>
            <div className="d-flex flex-column gap-3">
              {plans.map((p) => (
                <div key={p.id} className="rounded-4 p-3 d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3" style={subtleBlock}>
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <strong style={{ fontSize: "0.975rem" }}>{p.name}</strong>
                      <span className={`badge rounded-pill ${p.is_active ? "bg-success" : "bg-secondary"}`}>
                        {p.is_active ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                    <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                      Código: <code>{p.code}</code> • {p.duration_months} {p.duration_months === 1 ? "mês" : "meses"}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <div className="input-group input-group-sm" style={{ width: "130px" }}>
                      <span className="input-group-text">R$</span>
                      <input
                        type="text"
                        className="form-control fw-bold"
                        value={priceEdits[p.code] ?? ""}
                        onChange={(e) => setPriceEdits((prev) => ({ ...prev, [p.code]: e.target.value }))}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={savingCode === p.code}
                      onClick={() => handleSavePlan(p)}
                      className="btn btn-sm btn-navy px-2.5"
                      style={{ color: "#DFC079" }}
                      title="Salvar preço"
                    >
                      <Save className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={savingCode === p.code}
                      onClick={() => handleSavePlan(p, true)}
                      className="btn btn-sm btn-outline-secondary"
                    >
                      {p.is_active ? "Pausar" : "Ativar"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 d-flex flex-wrap gap-3" style={{ borderTop: "1px solid var(--border-subtle)", fontSize: "0.85rem" }}>
              <span>
                Provedor: <strong>{gateway.PAYMENT_PROVIDER || "abacatepay"}</strong>
              </span>
              <span>
                Pagamentos: <strong>{gateway.PAYMENTS_ENABLED ? "Ativo" : "Desativado"}</strong>
              </span>
              <span>
                Preços Públicos: <strong>{gateway.PUBLIC_PRICING_ENABLED ? "Sim" : "Não"}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Cotas de IA */}
        <div className="col-12 col-lg-5">
          <div className="rounded-4 p-4 shadow-sm h-100" style={surfaceCard}>
            <h2 className="h6 fw-extrabold mb-3 pb-2 d-flex align-items-center gap-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <Sparkles className="w-4 h-4 text-gold" />
              Cotas de Consumo IA (Trial Padrão)
            </h2>
            {quotas && (
              <form onSubmit={handleSaveQuotas} className="d-flex flex-column gap-3">
                <div>
                  <label className="form-label small fw-semibold mb-1">Requisições IA / dia</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={quotas.max_ai_requests_per_day}
                    onChange={(e) => setQuotas({ ...quotas, max_ai_requests_per_day: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold mb-1">Questões geradas (total)</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={quotas.max_questions_generated}
                    onChange={(e) => setQuotas({ ...quotas, max_questions_generated: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold mb-1">Simulados máximos</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={quotas.max_simulated_exams}
                    onChange={(e) => setQuotas({ ...quotas, max_simulated_exams: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="form-label small fw-semibold mb-1">Documentos / Editais processados</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={quotas.max_documents_processed}
                    onChange={(e) => setQuotas({ ...quotas, max_documents_processed: Number(e.target.value) })}
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingQuotas}
                  className="btn btn-gold fw-bold py-2 mt-1"
                >
                  {savingQuotas ? "Salvando cotas..." : "Salvar Limites de IA"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Cobranças PIX & Assinaturas */}
      <div className="rounded-4 p-4 shadow-sm" style={surfaceCard}>
        <h2 className="h6 fw-extrabold mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
          Cobranças PIX AbacatePay ({payments?.pix_charges?.length || 0}) &amp; Assinaturas ({payments?.subscriptions?.length || 0})
        </h2>
        {(payments?.pix_charges?.length || 0) === 0 && (payments?.subscriptions?.length || 0) === 0 ? (
          <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
            Nenhuma cobrança PIX ou assinatura registrada até o momento.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0" style={{ fontSize: "0.9rem" }}>
              <thead>
                <tr style={{ color: "var(--muted-text)", fontSize: "0.8rem" }}>
                  <th className="py-2.5">Aluno</th>
                  <th className="py-2.5">Plano</th>
                  <th className="py-2.5">Valor PIX</th>
                  <th className="py-2.5">Status</th>
                  <th className="py-2.5">ID AbacatePay</th>
                  <th className="py-2.5">Data</th>
                </tr>
              </thead>
              <tbody>
                {(payments?.pix_charges || []).map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5">
                      <div className="fw-bold">{c.user_name || "—"}</div>
                      <div style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>{c.user_email}</div>
                    </td>
                    <td className="py-2.5"><code>{c.plan_code}</code></td>
                    <td className="py-2.5 fw-bold">
                      R$ {c.discounted_brl.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} ({c.discount_percentage}% off)
                    </td>
                    <td className="py-2.5">
                      <span className="badge rounded-pill bg-navy text-gold">{c.status}</span>
                    </td>
                    <td className="py-2.5 font-monospace" style={{ fontSize: "0.8rem" }}>{c.provider_payment_id || "—"}</td>
                    <td className="py-2.5" style={{ color: "var(--muted-text)" }}>
                      {c.created_at ? new Date(c.created_at).toLocaleString("pt-BR") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
