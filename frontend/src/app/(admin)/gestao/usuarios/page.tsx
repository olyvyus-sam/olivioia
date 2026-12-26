"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Gift, Lock, RefreshCw, Search, ShieldOff, Unlock, Users } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface UserAxes {
  role: string;
  registration: string;
  access: string;
  contract: string;
  financial: string;
  trial: string;
  engagement: string;
  privacy: string;
}

interface EssentialUserRow {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string | null;
  entitlement_status: string | null;
  attempts_30d: number;
  axes: UserAxes;
}

interface UserDetail {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  axes: UserAxes;
  pedagogical_aggregate: { question_attempts_30d: number; simulated_exams_total: number; privacy_notice: string };
  subscriptions: Array<{ id: string; status: string; created_at: string | null }>;
  payments: Array<{ id: string; gross_brl: string | null; payment_method: string; status: string; competence_date: string }>;
  audit_history: Array<{ action: string; actor: string; created_at: string | null }>;
}

export default function AdminUsersEssentialPage() {
  const [items, setItems] = useState<EssentialUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const limit = 25;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selected, setSelected] = useState<UserDetail | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      if (q.trim()) params.set("q", q.trim());
      if (roleFilter) params.set("role", roleFilter);
      if (activeFilter) params.set("is_active", activeFilter);
      const res = await fetchAdminApi<{ total: number; items: EssentialUserRow[] }>(
        `/admin/essential/users?${params.toString()}`
      );
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      setError(err?.message || "Erro ao consultar base de usuários.");
    } finally {
      setLoading(false);
    }
  }, [q, roleFilter, activeFilter, offset]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id: string) => {
    setError(null);
    try {
      const det = await fetchAdminApi<UserDetail>(`/admin/essential/users/${id}`);
      setSelected(det);
    } catch (err: any) {
      setError(err?.message || "Falha ao carregar perfil do usuário.");
    }
  };

  const runAction = async (
    u: EssentialUserRow,
    action: "block" | "unblock" | "revoke_sessions" | "grant_courtesy" | "revoke_courtesy"
  ) => {
    const reason = window.prompt(`Justificativa obrigatória para "${action}" em ${u.email} (mín. 5 caracteres):`);
    if (!reason || reason.trim().length < 5) return;
    setFeedback(null);
    setError(null);
    try {
      await fetchAdminApi(`/admin/essential/users/${u.id}/action`, {
        method: "POST",
        body: JSON.stringify({ action, reason: reason.trim(), courtesy_days: 30 }),
      });
      setFeedback(`Ação "${action}" executada e auditada para ${u.email}.`);
      await load();
      if (selected?.id === u.id) await openDetail(u.id);
    } catch (err: any) {
      setError(err?.message || "Falha ao executar ação administrativa.");
    }
  };

  return (
    <div className="container-fluid px-0" data-testid="module-users-essential">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h1 className="h4 fw-bold mb-1 d-flex align-items-center gap-2">
            <Users size={22} className="text-primary" />
            Módulo 03 — Usuários & Assinantes ({total})
          </h1>
          <p className="text-muted small mb-0">
            Classificação multidimensional em 8 eixos independentes (Papel, Cadastro, Acesso, Contrato, Financeiro, Trial, Engajamento e Privacidade).
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={load} disabled={loading}>
          <RefreshCw size={14} className="me-1" />Atualizar
        </button>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {feedback && <div className="alert alert-success py-2 small">{feedback}</div>}

      <div className="card border-0 shadow-sm mb-3">
        <div className="card-body py-3">
          <div className="row g-2 align-items-center">
            <div className="col-12 col-md-5">
              <div className="input-group input-group-sm">
                <span className="input-group-text"><Search size={14} /></span>
                <input
                  className="form-control"
                  placeholder="Buscar por nome ou e-mail..."
                  value={q}
                  onChange={(e) => { setOffset(0); setQ(e.target.value); }}
                />
              </div>
            </div>
            <div className="col-6 col-md-3">
              <select className="form-select form-select-sm" value={roleFilter} onChange={(e) => { setOffset(0); setRoleFilter(e.target.value); }}>
                <option value="">Todos os papéis</option>
                <option value="student">Estudante</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <select className="form-select form-select-sm" value={activeFilter} onChange={(e) => { setOffset(0); setActiveFilter(e.target.value); }}>
                <option value="">Todos status</option>
                <option value="true">Ativos</option>
                <option value="false">Bloqueados</option>
              </select>
            </div>
            <div className="col-12 col-md-2 text-end small text-muted">
              Exibindo {items.length} de {total}
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle small mb-0">
            <thead className="table-light">
              <tr>
                <th>Usuário</th>
                <th>Papel / Cadastro</th>
                <th>Acesso / Contrato</th>
                <th>Financeiro / Trial</th>
                <th>Engajamento / Privacidade</th>
                <th>Ações Auditadas</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted py-4">Nenhum usuário encontrado.</td></tr>
              ) : (
                items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="fw-semibold">{u.full_name}</div>
                      <div className="text-muted" style={{ fontSize: "0.75rem" }}>{u.email}</div>
                    </td>
                    <td>
                      <span className="badge text-bg-dark me-1">{u.axes.role}</span>
                      <span className="badge text-bg-light border">{u.axes.registration}</span>
                    </td>
                    <td>
                      <span className={`badge me-1 ${u.axes.access === "enabled" ? "text-bg-success" : "text-bg-danger"}`}>{u.axes.access}</span>
                      <span className="badge text-bg-info text-dark">{u.axes.contract}</span>
                    </td>
                    <td>
                      <span className="badge text-bg-light border me-1">{u.axes.financial}</span>
                      <span className="badge text-bg-warning text-dark">{u.axes.trial}</span>
                    </td>
                    <td>
                      <span className="badge text-bg-secondary me-1">{u.axes.engagement}</span>
                      <span className="badge text-bg-light border">{u.axes.privacy}</span>
                    </td>
                    <td className="text-nowrap">
                      <div className="d-flex flex-wrap gap-1">
                        <button type="button" className="btn btn-xs btn-outline-primary py-0 px-2" onClick={() => openDetail(u.id)} title="Ver perfil">
                          <Eye size={12} />
                        </button>
                        {u.is_active ? (
                          <button type="button" className="btn btn-xs btn-outline-danger py-0 px-2" onClick={() => runAction(u, "block")} title="Bloquear">
                            <Lock size={12} />
                          </button>
                        ) : (
                          <button type="button" className="btn btn-xs btn-outline-success py-0 px-2" onClick={() => runAction(u, "unblock")} title="Desbloquear">
                            <Unlock size={12} />
                          </button>
                        )}
                        <button type="button" className="btn btn-xs btn-outline-secondary py-0 px-2" onClick={() => runAction(u, "revoke_sessions")} title="Revogar sessões">
                          <ShieldOff size={12} />
                        </button>
                        <button type="button" className="btn btn-xs btn-outline-info py-0 px-2" onClick={() => runAction(u, "grant_courtesy")} title="Conceder cortesia 30d">
                          <Gift size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="card-footer bg-white d-flex justify-content-between align-items-center py-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
            Anterior
          </button>
          <span className="small text-muted">Página {Math.floor(offset / limit) + 1}</span>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>
            Próxima
          </button>
        </div>
      </div>

      {selected && (
        <div className="card border-primary shadow-sm mb-4">
          <div className="card-header bg-primary bg-opacity-10 d-flex justify-content-between align-items-center">
            <strong>Perfil Consolidado: {selected.full_name} ({selected.email})</strong>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setSelected(null)}>Fechar</button>
          </div>
          <div className="card-body small">
            <div className="mb-2 text-muted">{selected.pedagogical_aggregate.privacy_notice}</div>
            <div className="d-flex flex-wrap gap-3 mb-3">
              <span><strong>Questões (30d):</strong> {selected.pedagogical_aggregate.question_attempts_30d}</span>
              <span><strong>Simulados:</strong> {selected.pedagogical_aggregate.simulated_exams_total}</span>
              <span><strong>Assinaturas:</strong> {selected.subscriptions.length}</span>
              <span><strong>Pagamentos:</strong> {selected.payments.length}</span>
            </div>
            <div className="fw-semibold mb-1">Histórico Auditável Recente</div>
            {selected.audit_history.length === 0 ? (
              <div className="text-muted">Nenhum evento de auditoria administrativa para este usuário.</div>
            ) : (
              <ul className="mb-0">
                {selected.audit_history.map((a, i) => (
                  <li key={i}><code>{a.action}</code> por {a.actor} em {a.created_at ? new Date(a.created_at).toLocaleString("pt-BR") : "—"}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
