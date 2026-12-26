"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileCheck2, PlusCircle, RefreshCw, Tag } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface CommercialOverview {
  trial_policy: { duration_days: number; preserved: boolean; note: string };
  plans: Array<{ id: string; code: string; name: string; price_brl: string | null; duration_months: number; is_active: boolean }>;
  subscriptions_by_status: Record<string, number>;
  coupons: Array<{
    id: string;
    code: string;
    description: string;
    discount_type: string;
    discount_value: number;
    max_uses: number | null;
    current_uses: number;
    is_active: boolean;
  }>;
}

export default function AdminSubscriptionsCommercialPage() {
  const [data, setData] = useState<CommercialOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [desc, setDesc] = useState("");
  const [dtype, setDtype] = useState("percent");
  const [dval, setDval] = useState("10");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminApi<CommercialOverview>("/admin/essential/commercial/overview");
      setData(res);
    } catch (err: any) {
      setError(err?.message || "Erro ao carregar planos e assinaturas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateCoupon = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await fetchAdminApi("/admin/essential/commercial/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: desc.trim(),
          discount_type: dtype,
          discount_value: Number(dval),
          applicable_plan_codes: ["trimestral", "semestral", "anual"],
        }),
      });
      setCode("");
      setDesc("");
      setFeedback("Cupom comercial criado com auditoria.");
      await load();
    } catch (err: any) {
      setError(err?.message || "Falha ao criar cupom.");
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await fetchAdminApi(`/admin/essential/commercial/coupons/${id}/toggle`, { method: "PATCH" });
      await load();
    } catch (err: any) {
      setError(err?.message || "Falha ao alterar status do cupom.");
    }
  };

  return (
    <div className="container-fluid px-0" data-testid="module-commercial-essential">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <FileCheck2 size={22} className="text-primary" />
            Módulo 05 — Planos, Contratos & Assinaturas
          </h1>
          <p className="text-muted small mb-0">
            Planos Trimestral, Semestral e Anual preservados, Trial de 7 dias, máquina de estados de assinaturas e gestão de cupons.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link href="/gestao/contratos" className="btn btn-sm btn-outline-primary">
            Contratos Versionados & Aceites
          </Link>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {feedback && <div className="alert alert-success py-2 small">{feedback}</div>}

      {data && (
        <>
          <div className="alert alert-info py-2 small">
            <strong>Política de Trial:</strong> {data.trial_policy.duration_days} dias — {data.trial_policy.note}
          </div>

          <div className="row g-3 mb-4">
            {data.plans.length === 0 ? (
              <div className="col-12"><div className="alert alert-light border small">Nenhum plano cadastrado na tabela <code>subscription_plans</code> deste ambiente.</div></div>
            ) : (
              data.plans.map((p) => (
                <div key={p.id} className="col-12 col-md-4">
                  <div className="card border-0 shadow-sm h-100">
                    <div className="card-body">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <strong>{p.name}</strong>
                        <span className={`badge ${p.is_active ? "text-bg-success" : "text-bg-secondary"}`}>{p.is_active ? "Ativo" : "Inativo"}</span>
                      </div>
                      <div className="h5 fw-bold mb-1">R$ {p.price_brl}</div>
                      <div className="small text-muted">Código: <code>{p.code}</code> • Vigência: {p.duration_months} mês(es)</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white fw-bold small d-flex align-items-center gap-2">
              <Tag size={15} className="text-primary" />
              Cupons Comerciais & Cortesias ({data.coupons.length})
            </div>
            <div className="card-body">
              <form onSubmit={handleCreateCoupon} className="row g-2 align-items-end mb-3">
                <div className="col-6 col-md-2">
                  <label className="form-label small mb-1">Código *</label>
                  <input className="form-control form-control-sm" value={code} onChange={(e) => setCode(e.target.value)} placeholder="MOY15" required />
                </div>
                <div className="col-6 col-md-4">
                  <label className="form-label small mb-1">Descrição *</label>
                  <input className="form-control form-control-sm" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Campanha lançamento" required />
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small mb-1">Tipo</label>
                  <select className="form-select form-select-sm" value={dtype} onChange={(e) => setDtype(e.target.value)}>
                    <option value="percent">% Desconto</option>
                    <option value="fixed_cents">Centavos Fixos</option>
                    <option value="courtesy_days">Dias Cortesia</option>
                  </select>
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small mb-1">Valor</label>
                  <input type="number" className="form-control form-control-sm" value={dval} onChange={(e) => setDval(e.target.value)} required />
                </div>
                <div className="col-12 col-md-2">
                  <button type="submit" className="btn btn-sm btn-primary w-100 d-inline-flex align-items-center justify-content-center gap-1">
                    <PlusCircle size={13} />Criar
                  </button>
                </div>
              </form>

              <div className="table-responsive">
                <table className="table table-sm small mb-0">
                  <thead className="table-light">
                    <tr><th>Código</th><th>Descrição</th><th>Tipo</th><th>Valor</th><th>Usos</th><th>Status</th><th>Ação</th></tr>
                  </thead>
                  <tbody>
                    {data.coupons.length === 0 ? (
                      <tr><td colSpan={7} className="text-muted text-center py-3">Nenhum cupom cadastrado.</td></tr>
                    ) : (
                      data.coupons.map((c) => (
                        <tr key={c.id}>
                          <td><code>{c.code}</code></td>
                          <td>{c.description}</td>
                          <td>{c.discount_type}</td>
                          <td>{c.discount_value}</td>
                          <td>{c.current_uses}{c.max_uses ? ` / ${c.max_uses}` : ""}</td>
                          <td><span className={`badge ${c.is_active ? "text-bg-success" : "text-bg-secondary"}`}>{c.is_active ? "Ativo" : "Inativo"}</span></td>
                          <td>
                            <button type="button" className="btn btn-xs btn-outline-secondary py-0 px-2" onClick={() => handleToggle(c.id)}>
                              {c.is_active ? "Desativar" : "Ativar"}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
