"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck, RefreshCw, Save, CheckCircle2, Ban } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface SecurityOverview {
  total_users: number;
  verified_users: number;
  pending_verification_users: number;
  trial_ledger_entries: number;
  pending_reviews: number;
  invalid_cpf_attempts: number;
  duplicate_attempts: number;
  disposable_email_attempts: number;
  trial_reuse_blocked: number;
  honeypot_blocked: number;
  medium_risk_events: number;
  high_risk_events: number;
  emails_verified_events: number;
}

interface SecurityEventItem {
  id: string;
  event_type: string;
  risk_level: string;
  risk_score: number;
  ip_address?: string | null;
  masked_cpf?: string | null;
  email_masked?: string | null;
  status: string;
  details: Record<string, unknown>;
  created_at?: string | null;
}

interface SecurityRules {
  max_registrations_per_ip_24h: number;
  max_accounts_per_device_30d: number;
  medium_risk_threshold: number;
  high_risk_threshold: number;
  block_disposable_emails: boolean;
  require_email_verification: boolean;
  turnstile_enabled: boolean;
}

export default function GestaoSegurancaPage() {
  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [events, setEvents] = useState<SecurityEventItem[]>([]);
  const [rules, setRules] = useState<SecurityRules | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingRules, setSavingRules] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, evs, rls] = await Promise.all([
        fetchAdminApi<SecurityOverview>("/admin/security/overview"),
        fetchAdminApi<SecurityEventItem[]>("/admin/security/events?limit=50"),
        fetchAdminApi<SecurityRules>("/admin/security/rules"),
      ]);
      setOverview(ov);
      setEvents(evs);
      setRules(rls);
    } catch (e: any) {
      setFeedback(e?.message || "Erro ao carregar painel de segurança.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rules) return;
    setSavingRules(true);
    setFeedback(null);
    try {
      const res = await fetchAdminApi<{ message: string }>("/admin/security/rules", {
        method: "PUT",
        body: JSON.stringify(rules),
      });
      setFeedback(res.message);
    } catch (err: any) {
      setFeedback(err?.message || "Não foi possível salvar as regras.");
    } finally {
      setSavingRules(false);
    }
  };

  const handleReview = async (id: string, decision: "approved" | "blocked") => {
    try {
      await fetchAdminApi(`/admin/security/events/${id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      await loadAll();
    } catch (err: any) {
      setFeedback(err?.message || "Erro ao registrar revisão.");
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h1 className="h4 fw-bold text-navy mb-1 d-flex align-items-center gap-2">
            <ShieldCheck size={22} className="text-forest" />
            Segurança Cadastral e Prevenção de Fraudes
          </h1>
          <p className="small text-secondary mb-0">
            Monitoramento de CPFs, período gratuito único, risco cadastral e revisão administrativa (dados mascarados conforme LGPD).
          </p>
        </div>
        <button type="button" onClick={loadAll} className="btn btn-sm btn-outline-navy d-inline-flex align-items-center gap-1">
          <RefreshCw size={14} /> Atualizar
        </button>
      </div>

      {feedback && <div className="alert alert-info py-2 px-3 small mb-0">{feedback}</div>}

      {overview && (
        <div className="row g-3">
          {[
            { label: "Total de Cadastros", val: overview.total_users },
            { label: "E-mails Confirmados", val: overview.verified_users },
            { label: "Confirmação Pendente", val: overview.pending_verification_users },
            { label: "CPFs no Ledger de Trial", val: overview.trial_ledger_entries },
            { label: "CPFs Inválidos Bloqueados", val: overview.invalid_cpf_attempts },
            { label: "Tentativas de Duplicidade", val: overview.duplicate_attempts },
            { label: "Reuso de Trial Bloqueado", val: overview.trial_reuse_blocked },
            { label: "Revisões Pendentes", val: overview.pending_reviews },
          ].map((k) => (
            <div className="col-6 col-md-3" key={k.label}>
              <div className="bg-white rounded-3 p-3 border shadow-sm">
                <div className="small text-secondary">{k.label}</div>
                <div className="h4 fw-bold text-navy mb-0">{k.val}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {rules && (
        <form onSubmit={handleSaveRules} className="bg-white rounded-4 p-4 border shadow-sm">
          <h2 className="h6 fw-bold text-navy mb-3">Regras Configuráveis de Risco (sem necessidade de deploy)</h2>
          <div className="row g-3">
            <div className="col-6 col-md-3">
              <label className="form-label small fw-semibold">Máx. cadastros / IP (24h)</label>
              <input type="number" className="form-control form-control-sm" value={rules.max_registrations_per_ip_24h} onChange={(e) => setRules({ ...rules, max_registrations_per_ip_24h: Number(e.target.value) })} />
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small fw-semibold">Máx. contas / Dispositivo (30d)</label>
              <input type="number" className="form-control form-control-sm" value={rules.max_accounts_per_device_30d} onChange={(e) => setRules({ ...rules, max_accounts_per_device_30d: Number(e.target.value) })} />
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small fw-semibold">Limiar Risco Médio</label>
              <input type="number" className="form-control form-control-sm" value={rules.medium_risk_threshold} onChange={(e) => setRules({ ...rules, medium_risk_threshold: Number(e.target.value) })} />
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small fw-semibold">Limiar Risco Alto</label>
              <input type="number" className="form-control form-control-sm" value={rules.high_risk_threshold} onChange={(e) => setRules({ ...rules, high_risk_threshold: Number(e.target.value) })} />
            </div>
            <div className="col-12 d-flex flex-wrap gap-4 pt-1">
              <label className="form-check-label small d-flex align-items-center gap-2">
                <input type="checkbox" className="form-check-input mt-0" checked={rules.block_disposable_emails} onChange={(e) => setRules({ ...rules, block_disposable_emails: e.target.checked })} />
                Bloquear e-mails descartáveis
              </label>
              <label className="form-check-label small d-flex align-items-center gap-2">
                <input type="checkbox" className="form-check-input mt-0" checked={rules.require_email_verification} onChange={(e) => setRules({ ...rules, require_email_verification: e.target.checked })} />
                Exigir confirmação de e-mail
              </label>
              <label className="form-check-label small d-flex align-items-center gap-2">
                <input type="checkbox" className="form-check-input mt-0" checked={rules.turnstile_enabled} onChange={(e) => setRules({ ...rules, turnstile_enabled: e.target.checked })} />
                Exigir Cloudflare Turnstile (requer chave no .env)
              </label>
            </div>
          </div>
          <div className="mt-3">
            <button type="submit" disabled={savingRules} className="btn btn-sm btn-navy fw-semibold d-inline-flex align-items-center gap-1">
              <Save size={14} /> {savingRules ? "Salvando..." : "Salvar Regras"}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-4 p-4 border shadow-sm">
        <h2 className="h6 fw-bold text-navy mb-3 d-flex align-items-center gap-2">
          <ShieldAlert size={18} className="text-warning" /> Eventos Recentes de Segurança
        </h2>
        {loading ? (
          <div className="small text-secondary">Carregando eventos...</div>
        ) : events.length === 0 ? (
          <div className="small text-secondary">Nenhum evento de segurança registrado até o momento.</div>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle small mb-0">
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Risco</th>
                  <th>CPF (mascarado)</th>
                  <th>E-mail</th>
                  <th>IP</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="font-monospace">{ev.event_type}</td>
                    <td>
                      <span className={`badge ${ev.risk_level === "high" ? "bg-danger" : ev.risk_level === "medium" ? "bg-warning text-dark" : "bg-success"}`}>
                        {ev.risk_level} ({ev.risk_score})
                      </span>
                    </td>
                    <td className="font-monospace">{ev.masked_cpf || "—"}</td>
                    <td>{ev.email_masked || "—"}</td>
                    <td className="font-monospace">{ev.ip_address || "—"}</td>
                    <td>{ev.status}</td>
                    <td>
                      {ev.status === "pending_review" ? (
                        <div className="d-flex gap-1">
                          <button type="button" onClick={() => handleReview(ev.id, "approved")} className="btn btn-xs btn-outline-success py-0 px-2" title="Aprovar / Liberar">
                            <CheckCircle2 size={13} />
                          </button>
                          <button type="button" onClick={() => handleReview(ev.id, "blocked")} className="btn btn-xs btn-outline-danger py-0 px-2" title="Manter bloqueado">
                            <Ban size={13} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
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
