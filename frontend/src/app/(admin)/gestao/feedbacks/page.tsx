"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, MessageSquareWarning, RefreshCw, X } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface FeedbackRow {
  id: string;
  user_name: string;
  user_email: string;
  page_path: string;
  category: string;
  message: string;
  status: string;
  created_at: string | null;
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

export default function GestaoFeedbacksPage() {
  const [items, setItems] = useState<FeedbackRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [alert, setAlert] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadFeedbacks = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== "all" ? `?status_filter=${encodeURIComponent(statusFilter)}` : "";
      const data = await fetchAdminApi<FeedbackRow[]>(`/admin/feedbacks${qs}`);
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setAlert({ type: "error", text: err?.message || "Erro ao carregar relatos." });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  const handleStatusChange = async (id: string, nextStatus: string) => {
    setBusyId(id);
    setAlert(null);
    try {
      await fetchAdminApi(`/admin/feedbacks/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setAlert({ type: "success", text: `Status atualizado para "${nextStatus}".` });
      await loadFeedbacks();
    } catch (err: any) {
      setAlert({ type: "error", text: err?.message || "Falha ao atualizar feedback." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="d-flex flex-column gap-4 pb-5">
      <div className="rounded-4 p-4 shadow-sm d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3" style={surfaceCard}>
        <div>
          <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
            <MessageSquareWarning className="w-6 h-6 text-gold" />
            Feedbacks &amp; Qualidade da Plataforma
          </h1>
          <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
            Triagem dos relatos de bugs, sugestões e inconsistências enviados diretamente pelos estudantes.
          </p>
        </div>

        <div className="d-flex align-items-center gap-2">
          <select
            className="form-select form-select-sm"
            style={{ width: "160px", minHeight: "40px" }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Todos os status</option>
            <option value="open">Abertos</option>
            <option value="in_progress">Em Análise</option>
            <option value="resolved">Resolvidos</option>
          </select>
          <button
            type="button"
            onClick={loadFeedbacks}
            disabled={loading}
            className="btn btn-sm btn-navy px-3"
            style={{ minHeight: "40px", color: "#DFC079" }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {alert && (
        <div className={`alert ${alert.type === "success" ? "alert-success" : "alert-danger"} d-flex justify-content-between align-items-center mb-0`}>
          <span className="small fw-semibold">{alert.text}</span>
          <button type="button" className="btn btn-sm btn-link p-0" onClick={() => setAlert(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="rounded-4 p-4 shadow-sm" style={surfaceCard}>
        {items.length === 0 ? (
          <div className="rounded-4 p-5 text-center" style={subtleBlock}>
            <CheckCircle2 className="w-9 h-9 text-emerald mx-auto mb-2" />
            <p className="fw-bold mb-1">Nenhum relato encontrado</p>
            <p className="mb-0" style={{ fontSize: "0.925rem", color: "var(--muted-text)" }}>
              Não há relatos pendentes para o filtro selecionado.
            </p>
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {items.map((fb) => (
              <div key={fb.id} className="rounded-4 p-4" style={subtleBlock}>
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="badge rounded-pill bg-navy text-gold">{fb.category}</span>
                    <span className="badge rounded-pill" style={surfaceCard}>{fb.page_path}</span>
                    <span
                      className={`badge rounded-pill ${
                        fb.status === "resolved"
                          ? "bg-success"
                          : fb.status === "in_progress"
                          ? "bg-warning text-dark"
                          : "bg-danger"
                      }`}
                    >
                      {fb.status}
                    </span>
                  </div>
                  <span style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                    {fb.user_name} ({fb.user_email}) •{" "}
                    {fb.created_at ? new Date(fb.created_at).toLocaleString("pt-BR") : "—"}
                  </span>
                </div>

                <p className="mb-3" style={{ fontSize: "0.975rem", lineHeight: 1.6 }}>
                  {fb.message}
                </p>

                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === fb.id || fb.status === "in_progress"}
                    onClick={() => handleStatusChange(fb.id, "in_progress")}
                    className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Em Análise
                  </button>
                  <button
                    type="button"
                    disabled={busyId === fb.id || fb.status === "resolved"}
                    onClick={() => handleStatusChange(fb.id, "resolved")}
                    className="btn btn-sm btn-emerald d-inline-flex align-items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Marcar Resolvido
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
