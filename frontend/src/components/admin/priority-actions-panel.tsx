"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, PlusCircle, RefreshCw, RotateCcw, UserCheck } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface PriorityActionItem {
  id: string;
  origin: string;
  category: string;
  title: string;
  description: string;
  severity: "critical" | "high" | "medium" | "low";
  status: string;
  assignee_email: string | null;
  due_at: string | null;
  recommended_action: string | null;
  created_by_email: string;
  created_at: string | null;
  history: Array<{ at: string; actor: string; action: string; reason: string }>;
}

export function PriorityActionsPanel() {
  const [items, setItems] = useState<PriorityActionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [origin, setOrigin] = useState("operations");
  const [category, setCategory] = useState("financeiro");
  const [severity, setSeverity] = useState<"critical" | "high" | "medium" | "low">("medium");
  const [recommended, setRecommended] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const res = await fetchAdminApi<{ total: number; items: PriorityActionItem[] }>(
        `/admin/essential/priority-actions${qs}`
      );
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (e: any) {
      setError(e?.message || "Erro ao carregar fila de ações prioritárias.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4 || description.trim().length < 5) return;
    setSubmitting(true);
    setError(null);
    try {
      await fetchAdminApi("/admin/essential/priority-actions", {
        method: "POST",
        body: JSON.stringify({
          origin,
          category,
          title: title.trim(),
          description: description.trim(),
          severity,
          recommended_action: recommended.trim() || undefined,
        }),
      });
      setTitle("");
      setDescription("");
      setRecommended("");
      setShowForm(false);
      await load();
    } catch (err: any) {
      setError(err?.message || "Falha ao registrar ação prioritária.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (id: string, action: "acknowledge" | "resolve" | "reopen") => {
    const reason = window.prompt(`Justificativa obrigatória para "${action}" (mínimo 5 caracteres):`);
    if (!reason || reason.trim().length < 5) return;
    try {
      await fetchAdminApi(`/admin/essential/priority-actions/${id}/transition`, {
        method: "POST",
        body: JSON.stringify({ action, reason: reason.trim() }),
      });
      await load();
    } catch (err: any) {
      setError(err?.message || "Falha ao atualizar ação.");
    }
  };

  const sevBadge = (s: string) =>
    s === "critical" ? "text-bg-danger" : s === "high" ? "text-bg-warning" : s === "medium" ? "text-bg-info" : "text-bg-secondary";

  return (
    <section className="card border-0 shadow-sm mb-4" data-testid="priority-actions-panel">
      <div className="card-header bg-white border-bottom py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2">
            <AlertCircle size={17} className="text-warning" />
            Central de Ações Prioritárias ({total})
          </h2>
          <p className="text-muted small mb-0">
            Fila persistente de pendências operacionais, financeiras, de segurança e qualidade (zero alertas artificiais).
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <select
            aria-label="Filtrar ações por status"
            className="form-select form-select-sm"
            style={{ width: "auto" }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Todos os status</option>
            <option value="open">Abertas</option>
            <option value="acknowledged">Reconhecidas</option>
            <option value="in_progress">Em andamento</option>
            <option value="resolved">Resolvidas</option>
            <option value="reopened">Reabertas</option>
          </select>
          <button
            type="button"
            className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1"
            onClick={() => setShowForm((v) => !v)}
          >
            <PlusCircle size={14} />
            Nova Ação
          </button>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      <div className="card-body">
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {showForm && (
          <form onSubmit={handleCreate} className="p-3 rounded-3 border bg-light mb-3 row g-2">
            <div className="col-12 col-md-5">
              <input
                className="form-control form-control-sm"
                placeholder="Título da ação prioritária *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="col-6 col-md-2">
              <select className="form-select form-select-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="financeiro">Financeiro</option>
                <option value="webhook">Webhook</option>
                <option value="infraestrutura">Infraestrutura</option>
                <option value="ia_cotas">Cotas IA</option>
                <option value="api_questoes">API Questões</option>
                <option value="seguranca">Segurança</option>
                <option value="qualidade">Qualidade</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <select
                className="form-select form-select-sm"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as any)}
              >
                <option value="critical">Crítica</option>
                <option value="high">Alta</option>
                <option value="medium">Média</option>
                <option value="low">Baixa</option>
              </select>
            </div>
            <div className="col-12 col-md-3">
              <input
                className="form-control form-control-sm"
                placeholder="Origem (ex.: abacatepay)"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
              />
            </div>
            <div className="col-12">
              <textarea
                rows={2}
                className="form-control form-control-sm"
                placeholder="Descrição detalhada *"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>
            <div className="col-12 col-md-9">
              <input
                className="form-control form-control-sm"
                placeholder="Ação recomendada (opcional)"
                value={recommended}
                onChange={(e) => setRecommended(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-3 d-flex gap-2 justify-content-end">
              <button type="submit" className="btn btn-sm btn-success" disabled={submitting}>
                Registrar
              </button>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowForm(false)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        {loading && items.length === 0 ? (
          <div className="text-muted small py-3">Carregando fila de ações prioritárias...</div>
        ) : items.length === 0 ? (
          <div className="text-muted small py-2">
            Nenhuma ação prioritária registrada para o filtro selecionado.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm table-hover align-middle small mb-0">
              <thead className="table-light">
                <tr>
                  <th>Criticidade</th>
                  <th>Título / Descrição</th>
                  <th>Categoria</th>
                  <th>Status</th>
                  <th>Responsável</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id}>
                    <td>
                      <span className={`badge ${sevBadge(it.severity)}`}>{it.severity.toUpperCase()}</span>
                    </td>
                    <td>
                      <div className="fw-semibold">{it.title}</div>
                      <div className="text-muted" style={{ fontSize: "0.76rem" }}>{it.description}</div>
                    </td>
                    <td><code>{it.category}</code></td>
                    <td><span className="badge text-bg-light border">{it.status}</span></td>
                    <td>{it.assignee_email || "—"}</td>
                    <td className="text-nowrap">
                      <div className="d-flex gap-1">
                        {it.status === "open" && (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline-primary py-0 px-2"
                            onClick={() => handleTransition(it.id, "acknowledge")}
                          >
                            <UserCheck size={12} className="me-1" />Reconhecer
                          </button>
                        )}
                        {it.status !== "resolved" ? (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline-success py-0 px-2"
                            onClick={() => handleTransition(it.id, "resolve")}
                          >
                            <CheckCircle2 size={12} className="me-1" />Resolver
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline-warning py-0 px-2"
                            onClick={() => handleTransition(it.id, "reopen")}
                          >
                            <RotateCcw size={12} className="me-1" />Reabrir
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
