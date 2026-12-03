"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface AdminUserRow {
  id: string;
  full_name: string;
  email: string;
  cpf?: string;
  role: string;
  is_active: boolean;
  created_at?: string | null;
  access_state: string;
  has_access: boolean;
  expires_at?: string | null;
  days_remaining?: number | null;
}

interface OverviewUsersResp {
  metrics: Record<string, number>;
  users: AdminUserRow[];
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

export default function GestaoUsuariosPage() {
  const [data, setData] = useState<OverviewUsersResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [grantDays, setGrantDays] = useState<number>(30);
  const [grantPlan, setGrantPlan] = useState<string>("ANUAL");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminApi<OverviewUsersResp>("/subscriptions/admin/overview");
      setData(res);
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Erro ao carregar usuários." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleGrantAccess = async (user: AdminUserRow) => {
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      await fetchAdminApi(`/subscriptions/admin/users/${user.id}/grant-access`, {
        method: "POST",
        body: JSON.stringify({
          days: grantDays,
          plan_code: grantPlan,
          reason: `Concessão via Console /gestao (${grantPlan} • ${grantDays}d)`,
        }),
      });
      setFeedback({ type: "success", text: `Plano ${grantPlan} (${grantDays} dias) concedido para ${user.email}.` });
      await loadUsers();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Falha ao conceder acesso." });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRevokeAccess = async (user: AdminUserRow) => {
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      await fetchAdminApi(`/subscriptions/admin/users/${user.id}/revoke-access`, {
        method: "POST",
      });
      setFeedback({ type: "success", text: `Acesso revogado para ${user.email}.` });
      await loadUsers();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Falha ao revogar acesso." });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleActive = async (user: AdminUserRow) => {
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      await fetchAdminApi(`/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !user.is_active }),
      });
      setFeedback({
        type: "success",
        text: `Conta ${!user.is_active ? "reativada" : "desativada"}: ${user.email}.`,
      });
      await loadUsers();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Erro ao atualizar status da conta." });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleChangeRole = async (user: AdminUserRow, nextRole: string) => {
    if (nextRole === user.role) return;
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      await fetchAdminApi(`/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      setFeedback({
        type: "success",
        text: `Papel de ${user.email} alterado para "${nextRole}".`,
      });
      await loadUsers();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Erro ao alterar papel do usuário." });
    } finally {
      setBusyUserId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const list = data?.users || [];
    const q = searchTerm.trim().toLowerCase();
    return list.filter((u) => {
      if (statusFilter !== "all" && u.access_state !== statusFilter) return false;
      if (!q) return true;
      return (
        (u.full_name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.cpf || "").toLowerCase().includes(q)
      );
    });
  }, [data?.users, searchTerm, statusFilter]);

  return (
    <div className="d-flex flex-column gap-4 pb-5">
      <div className="rounded-4 p-4 shadow-sm d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3" style={surfaceCard}>
        <div>
          <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
            <Users className="w-6 h-6 text-gold" />
            Usuários, Trials &amp; Controle de Acessos
          </h1>
          <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
            Busque estudantes, conceda ou revogue dias de acesso, gerencie contas ativas e atribua papéis.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <label htmlFor="grant-days" className="small fw-semibold mb-0">Concessão padrão:</label>
          <select
            id="grant-days"
            className="form-select form-select-sm"
            style={{ width: "120px", minHeight: "40px" }}
            value={grantDays}
            onChange={(e) => setGrantDays(Number(e.target.value))}
          >
            <option value={7}>7 dias</option>
            <option value={15}>15 dias</option>
            <option value={30}>30 dias</option>
            <option value={90}>90 dias</option>
            <option value={365}>365 dias</option>
          </select>
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="btn btn-sm btn-navy px-3"
            style={{ minHeight: "40px", color: "#DFC079" }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`alert ${feedback.type === "success" ? "alert-success" : "alert-danger"} d-flex justify-content-between align-items-center mb-0`}>
          <span className="small fw-semibold">{feedback.text}</span>
          <button type="button" className="btn btn-sm btn-link p-0" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filtros */}
      <div className="rounded-4 p-4 shadow-sm" style={surfaceCard}>
        <div className="row g-3 align-items-end mb-4">
          <div className="col-12 col-md-6">
            <label htmlFor="user-search" className="form-label fw-semibold mb-1" style={{ fontSize: "0.875rem" }}>
              Buscar usuário (nome, e-mail ou CPF)
            </label>
            <div className="input-group">
              <span className="input-group-text">
                <Search className="w-4 h-4" />
              </span>
              <input
                id="user-search"
                type="text"
                className="form-control"
                style={{ minHeight: "42px" }}
                placeholder="Digite nome, e-mail ou CPF..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="col-12 col-md-4">
            <label htmlFor="user-status-filter" className="form-label fw-semibold mb-1" style={{ fontSize: "0.875rem" }}>
              Estado de Acesso
            </label>
            <select
              id="user-status-filter"
              className="form-select"
              style={{ minHeight: "42px" }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Todos ({data?.users?.length || 0})</option>
              <option value="TRIAL_ACTIVE">Trial Ativo</option>
              <option value="TRIAL_EXPIRED">Trial Expirado</option>
              <option value="SUBSCRIPTION_ACTIVE">Assinante Pago</option>
              <option value="ACCESS_GRANTED_ADMIN">Acesso Concedido / Admin</option>
              <option value="ACCESS_BLOCKED">Bloqueado</option>
            </select>
          </div>

          <div className="col-12 col-md-2">
            <label htmlFor="grant-plan-select" className="form-label small fw-semibold mb-1" style={{ color: "var(--muted-text)" }}>
              Plano p/ concessão
            </label>
            <select
              id="grant-plan-select"
              className="form-select"
              style={{ minHeight: "42px" }}
              value={grantPlan}
              onChange={(e) => setGrantPlan(e.target.value)}
            >
              <option value="ANUAL">ANUAL</option>
              <option value="SEMESTRAL">SEMESTRAL</option>
              <option value="TRIMESTRAL">TRIMESTRAL</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0" style={{ fontSize: "0.9rem" }}>
            <thead>
              <tr style={{ color: "var(--muted-text)", fontSize: "0.8rem" }}>
                <th className="py-3">Usuário</th>
                <th className="py-3">Acesso</th>
                <th className="py-3">Papel</th>
                <th className="py-3">Conta</th>
                <th className="py-3 text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td className="py-3">
                    <div className="fw-bold">{u.full_name}</div>
                    <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>{u.email}</div>
                  </td>
                  <td className="py-3">
                    <span
                      className={`badge rounded-pill ${
                        u.has_access ? "bg-success" : "bg-secondary"
                      }`}
                    >
                      {u.access_state}
                    </span>
                    {u.days_remaining !== null && u.days_remaining !== undefined && (
                      <div style={{ fontSize: "0.78rem", color: "var(--muted-text)" }} className="mt-1">
                        {u.days_remaining}d restantes
                      </div>
                    )}
                  </td>
                  <td className="py-3">
                    <select
                      className="form-select form-select-sm"
                      style={{ width: "118px" }}
                      disabled={busyUserId === u.id}
                      value={u.role}
                      onChange={(e) => handleChangeRole(u, e.target.value)}
                    >
                      <option value="student">student</option>
                      <option value="auditor">auditor</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-3">
                    <span className={`badge rounded-pill ${u.is_active ? "bg-success" : "bg-danger"}`}>
                      {u.is_active ? "Ativa" : "Desativada"}
                    </span>
                  </td>
                  <td className="py-3 text-end">
                    <div className="d-inline-flex flex-wrap justify-content-end gap-1.5">
                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => handleGrantAccess(u)}
                        className="btn btn-sm btn-emerald px-2.5"
                      >
                        +{grantDays}d
                      </button>
                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => handleRevokeAccess(u)}
                        className="btn btn-sm btn-outline-warning px-2.5"
                      >
                        Revogar
                      </button>
                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => handleToggleActive(u)}
                        className={`btn btn-sm ${u.is_active ? "btn-outline-danger" : "btn-outline-success"} px-2.5`}
                        title={u.is_active ? "Desativar conta" : "Ativar conta"}
                      >
                        {u.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
