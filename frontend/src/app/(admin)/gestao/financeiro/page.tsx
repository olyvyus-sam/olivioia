"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, PlusCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface VendorItem {
  id: string;
  slug: string;
  name: string;
  category_path: string;
  plan_name: string | null;
  contracted_monthly_brl: string | null;
  contracted_annual_brl: string | null;
  quotas: Record<string, any>;
  status: string;
  notes: string | null;
}

interface ExpenseRow {
  id: string;
  description: string;
  category: string;
  expense_type: string;
  status: string;
  amount_brl: string | null;
  competence_month: string;
  created_by_email: string;
}

interface RevenueRow {
  id: string;
  plan_code: string | null;
  payment_method: string;
  gateway_provider: string;
  status: string;
  gross_brl: string | null;
  net_brl: string | null;
  competence_date: string;
  reconciliation_status: string;
}

export default function AdminFinanceEssentialPage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [summary, setSummary] = useState<any>(null);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [revenues, setRevenues] = useState<RevenueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Expense form
  const [expDesc, setExpDesc] = useState("");
  const [expCat, setExpCat] = useState("fornecedores_conteudo");
  const [expType, setExpType] = useState("fixed");
  const [expStatus, setExpStatus] = useState("contracted");
  const [expBrl, setExpBrl] = useState("39.90");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, e, r] = await Promise.all([
        fetchAdminApi<any>(`/admin/essential/finance/summary?competence_month=${encodeURIComponent(month)}`),
        fetchAdminApi<{ items: ExpenseRow[] }>(`/admin/essential/finance/expenses?competence_month=${encodeURIComponent(month)}`),
        fetchAdminApi<{ items: RevenueRow[] }>(`/admin/essential/finance/revenues`),
      ]);
      setSummary(s);
      setExpenses(e.items || []);
      setRevenues(r.items || []);
    } catch (err: any) {
      setError(err?.message || "Erro ao carregar Gestão Financeira.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateExpense = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const parsed = Math.round(Number(expBrl.replace(",", ".")) * 100);
    if (!expDesc.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setError("Informe descrição e valor monetário válido.");
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      await fetchAdminApi("/admin/essential/finance/expenses", {
        method: "POST",
        body: JSON.stringify({
          description: expDesc.trim(),
          category: expCat,
          expense_type: expType,
          status: expStatus,
          amount_cents: parsed,
          competence_month: month,
          is_recurring: expType === "fixed",
        }),
      });
      setExpDesc("");
      setFeedback("Despesa registrada com precisão em centavos e auditada.");
      await load();
    } catch (err: any) {
      setError(err?.message || "Falha ao registrar despesa.");
    }
  };

  return (
    <div className="container-fluid px-0" data-testid="module-finance-essential">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <CreditCard size={22} className="text-success" />
            Módulo 04 — Gestão Financeira
          </h1>
          <p className="text-muted small mb-0">
            Receitas multi-meio, despesas operacionais em centavos inteiros, fornecedores oficiais (API das Questões Pro) e conciliação AbacatePay.
          </p>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <input type="month" className="form-control form-control-sm" value={month} onChange={(e) => setMonth(e.target.value)} />
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {feedback && <div className="alert alert-success py-2 small">{feedback}</div>}

      {summary && (
        <div className="row g-3 mb-4">
          <div className="col-12 col-lg-6">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <h2 className="h6 fw-bold mb-2 d-flex align-items-center gap-2">
                  <ShieldCheck size={16} className="text-primary" />
                  Fornecedores Oficiais Contratados (Sem exposição de chaves de API)
                </h2>
                {(summary.vendors as VendorItem[]).map((v) => (
                  <div key={v.id} className="p-3 rounded-3 border bg-light small mb-2">
                    <div className="d-flex justify-content-between align-items-center">
                      <strong>{v.name} — Plano {v.plan_name}</strong>
                      <span className="badge text-bg-info text-dark">{v.status}</span>
                    </div>
                    <div className="text-muted">{v.category_path}</div>
                    <div className="mt-1">
                      Mensal contratado: <strong>R$ {v.contracted_monthly_brl}</strong> • Projeção anual: <strong>R$ {v.contracted_annual_brl}</strong>
                    </div>
                    {v.quotas?.requests_monthly && (
                      <div className="text-muted mt-1">
                        Cotas: {Number(v.quotas.requests_monthly).toLocaleString("pt-BR")} req/mês • {Number(v.quotas.questions_monthly).toLocaleString("pt-BR")} questões/mês • Uso comercial permitido
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body small">
                <h2 className="h6 fw-bold mb-2">Auditoria do Gateway Financeiro ({summary.gateway_audit.provider})</h2>
                <p className="text-muted mb-2">{summary.gateway_audit.detail}</p>
                <div className="d-flex flex-wrap gap-2">
                  <span className="badge text-bg-success">PIX Confirmado</span>
                  <span className="badge text-bg-success">Webhook HMAC</span>
                  <span className="badge text-bg-secondary">Cartão Recorrente: Não integrado</span>
                  <span className="badge text-bg-secondary">Estorno Automático: Não integrado</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cadastro real de Despesas */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-white fw-bold small d-flex align-items-center gap-2">
          <PlusCircle size={15} className="text-danger" />
          Registrar Despesa Operacional ({month})
        </div>
        <div className="card-body">
          <form onSubmit={handleCreateExpense} className="row g-2 align-items-end">
            <div className="col-12 col-md-4">
              <label className="form-label small mb-1">Descrição *</label>
              <input className="form-control form-control-sm" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Ex.: API das Questões Pro — Mensalidade" required />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small mb-1">Categoria</label>
              <select className="form-select form-select-sm" value={expCat} onChange={(e) => setExpCat(e.target.value)}>
                <option value="fornecedores_conteudo">Fornecedores Conteúdo</option>
                <option value="inteligencia_artificial">Inteligência Artificial</option>
                <option value="infraestrutura">Infraestrutura</option>
                <option value="marketing">Marketing</option>
                <option value="tributos">Tributos</option>
                <option value="servicos_externos">Serviços Externos</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small mb-1">Tipo / Status</label>
              <select className="form-select form-select-sm" value={expStatus} onChange={(e) => setExpStatus(e.target.value)}>
                <option value="planned">Prevista</option>
                <option value="contracted">Contratada</option>
                <option value="incurred">Incorrida</option>
                <option value="paid">Paga</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small mb-1">Valor (R$)</label>
              <input className="form-control form-control-sm" value={expBrl} onChange={(e) => setExpBrl(e.target.value)} required />
            </div>
            <div className="col-6 col-md-2">
              <button type="submit" className="btn btn-sm btn-primary w-100">Salvar Despesa</button>
            </div>
          </form>

          <div className="table-responsive mt-3">
            <table className="table table-sm small mb-0">
              <thead className="table-light">
                <tr><th>Descrição</th><th>Categoria</th><th>Tipo</th><th>Status</th><th>Valor (R$)</th><th>Competência</th></tr>
              </thead>
              <tbody>
                {expenses.length === 0 ? (
                  <tr><td colSpan={6} className="text-muted text-center py-3">Nenhuma despesa registrada em {month}.</td></tr>
                ) : (
                  expenses.map((e) => (
                    <tr key={e.id}>
                      <td>{e.description}</td>
                      <td><code>{e.category}</code></td>
                      <td>{e.expense_type}</td>
                      <td><span className="badge text-bg-light border">{e.status}</span></td>
                      <td className="fw-semibold">R$ {e.amount_brl}</td>
                      <td>{e.competence_month}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Receitas */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white fw-bold small">Receitas & Conciliação Multi-Meio ({revenues.length})</div>
        <div className="table-responsive">
          <table className="table table-sm small mb-0">
            <thead className="table-light">
              <tr><th>Data Comp.</th><th>Plano</th><th>Meio / Gateway</th><th>Bruto</th><th>Líquido</th><th>Status</th><th>Conciliação</th></tr>
            </thead>
            <tbody>
              {revenues.length === 0 ? (
                <tr><td colSpan={7} className="text-muted text-center py-3">Nenhuma receita lançada na tabela de conciliação.</td></tr>
              ) : (
                revenues.map((r) => (
                  <tr key={r.id}>
                    <td>{r.competence_date}</td>
                    <td>{r.plan_code || "—"}</td>
                    <td>{r.payment_method} / {r.gateway_provider}</td>
                    <td>R$ {r.gross_brl}</td>
                    <td className="fw-semibold">R$ {r.net_brl}</td>
                    <td><span className="badge text-bg-light border">{r.status}</span></td>
                    <td><span className="badge text-bg-secondary">{r.reconciliation_status}</span></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
