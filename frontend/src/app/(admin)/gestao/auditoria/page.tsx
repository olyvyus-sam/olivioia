"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw, ShieldCheck } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface AuditLogRow {
  id: string;
  admin_email: string;
  action: string;
  target_type?: string | null;
  target_id?: string | null;
  details: Record<string, any>;
  ip_address?: string | null;
  created_at?: string | null;
}

interface HealthData {
  status: string;
  environment?: string;
  version?: string;
  services?: Record<string, string>;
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

export default function GestaoAuditoriaPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [auditRes, healthRes] = await Promise.all([
        fetchAdminApi<AuditLogRow[]>("/admin/audit-logs"),
        fetch("/api/v1/health").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      setLogs(Array.isArray(auditRes) ? auditRes : []);
      setHealth(healthRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="d-flex flex-column gap-4 pb-5">
      <div className="rounded-4 p-4 shadow-sm d-flex justify-content-between align-items-center" style={surfaceCard}>
        <div>
          <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
            <Activity className="w-6 h-6 text-emerald" />
            Saúde Técnica &amp; Auditoria Administrativa
          </h1>
          <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
            Monitoramento dos 6 serviços de infraestrutura e trilha imutável de ações executadas no Console Gerencial.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="btn btn-sm btn-navy px-3"
          style={{ minHeight: "40px", color: "#DFC079" }}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Saúde dos 6 Serviços */}
      {health && (
        <div className="rounded-4 p-4 shadow-sm" style={surfaceCard}>
          <div className="d-flex justify-content-between align-items-center mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <h2 className="h6 fw-extrabold mb-0">Serviços Monitorados</h2>
            <span className="badge rounded-pill" style={subtleBlock}>
              Ambiente: <strong>{health.environment || "—"}</strong> • Versão {health.version || "0.1.0"}
            </span>
          </div>
          <div className="row g-3">
            {Object.entries(health.services || {}).map(([name, st]) => (
              <div key={name} className="col-6 col-md-4 col-lg-2">
                <div className="rounded-3 p-3 text-center" style={subtleBlock}>
                  <div className="fw-bold text-uppercase mb-1" style={{ fontSize: "0.8rem" }}>{name}</div>
                  <span className={`badge rounded-pill ${st === "healthy" ? "bg-success" : "bg-danger"}`}>
                    {st}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Trilha de Auditoria */}
      <div className="rounded-4 p-4 shadow-sm" style={surfaceCard}>
        <h2 className="h6 fw-extrabold mb-3 pb-2 d-flex align-items-center gap-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
          <ShieldCheck className="w-4 h-4 text-gold" />
          Trilha de Auditoria Administrativa ({logs.length})
        </h2>

        {logs.length === 0 ? (
          <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
            Nenhum evento administrativo registrado até o momento.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0" style={{ fontSize: "0.88rem" }}>
              <thead>
                <tr style={{ color: "var(--muted-text)", fontSize: "0.78rem" }}>
                  <th className="py-2.5">Data / Hora</th>
                  <th className="py-2.5">Administrador</th>
                  <th className="py-2.5">Ação</th>
                  <th className="py-2.5">Alvo</th>
                  <th className="py-2.5">Detalhes</th>
                  <th className="py-2.5">IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5" style={{ color: "var(--muted-text)", whiteSpace: "nowrap" }}>
                      {log.created_at ? new Date(log.created_at).toLocaleString("pt-BR") : "—"}
                    </td>
                    <td className="py-2.5 fw-semibold">{log.admin_email}</td>
                    <td className="py-2.5">
                      <span className="badge rounded-pill bg-navy text-gold">{log.action}</span>
                    </td>
                    <td className="py-2.5 font-monospace" style={{ fontSize: "0.8rem" }}>
                      {log.target_type ? `${log.target_type}:${(log.target_id || "").slice(0, 8)}` : "—"}
                    </td>
                    <td className="py-2.5 font-monospace" style={{ fontSize: "0.78rem", maxWidth: "320px", wordBreak: "break-word" }}>
                      {JSON.stringify(log.details || {})}
                    </td>
                    <td className="py-2.5 font-monospace" style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>
                      {log.ip_address || "—"}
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
