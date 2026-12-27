"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Cloud,
  ExternalLink,
  History,
  Loader2,
  Power,
  RefreshCw,
  ShieldAlert,
  Wrench,
  XCircle,
} from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

export interface MaintenanceScopeItem {
  scope_key: string;
  label: string;
  category: string;
  description: string;
  enabled: boolean;
  scheduled_active: boolean;
  scheduled_upcoming: boolean;
  effective_enabled: boolean;
  title: string;
  message: string;
  scheduled_start_at: string | null;
  scheduled_end_at: string | null;
  estimated_return_at: string | null;
  retry_after_seconds: number | null;
  updated_by_email: string | null;
  last_reason: string | null;
  updated_at: string | null;
}

export interface MaintenanceHistoryItem {
  id: string;
  scope_key: string;
  action: string;
  reason: string;
  actor_email: string;
  cloudflare_purge_status: string | null;
  cloudflare_purge_detail: string | null;
  correlation_id: string | null;
  created_at: string | null;
}

interface PublicProbeResult {
  checked_at: string;
  url: string;
  http_status: number | null;
  expected_http_status: number;
  consistent: boolean;
  cf_cache_status: string | null;
  cache_control: string | null;
  retry_after: string | null;
  tunnel_status: "operational" | "unavailable" | "unverified";
  tunnel_detail: string;
  external_cache_status: "validated" | "inconsistent" | "pending";
  external_cache_detail: string;
  divergence_detail: string | null;
}

interface MaintenanceOverviewResponse {
  scopes: MaintenanceScopeItem[];
  active_scopes: string[];
  cloudflare: {
    configured: boolean;
    status: string;
    detail: string;
    tunnel?: { status: string; detail: string };
    external_cache?: { status: string; detail: string };
    purge_integration?: { status: string; required?: boolean; env_vars?: string[]; detail: string };
    public_probe?: PublicProbeResult | null;
  };
  redis?: { status: string; detail: string };
  persistence?: { source_of_truth: string; status: string };
  history: MaintenanceHistoryItem[];
  evaluated_at: string;
}

function fmtRecife(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Recife",
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

function fromDatetimeLocalValue(val: string): string | null {
  if (!val.trim()) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function MaintenanceControlCenter({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<MaintenanceOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger"; text: string } | null>(null);

  const [editingScope, setEditingScope] = useState<MaintenanceScopeItem | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [formReason, setFormReason] = useState("");
  const [formStart, setFormStart] = useState("");
  const [formEnd, setFormEnd] = useState("");
  const [formReturn, setFormReturn] = useState("");
  const [confirmGlobal, setConfirmGlobal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminApi<MaintenanceOverviewResponse>(
        `/admin/maintenance?history_limit=${compact ? 10 : 50}&verify_public=true`
      );
      setData(res);
    } catch (err: any) {
      setError(err?.message || "Falha ao consultar o estado real do modo de manutenção.");
    } finally {
      setLoading(false);
    }
  }, [compact]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openEditor = (scope: MaintenanceScopeItem) => {
    setEditingScope(scope);
    setFormTitle(scope.title || "");
    setFormMessage(scope.message || "");
    setFormReason("");
    setFormStart(toDatetimeLocalValue(scope.scheduled_start_at));
    setFormEnd(toDatetimeLocalValue(scope.scheduled_end_at));
    setFormReturn(toDatetimeLocalValue(scope.estimated_return_at));
    setConfirmGlobal(false);
    setFeedback(null);
  };

  const handleApplyChange = async (targetEnabled?: boolean) => {
    if (!editingScope) return;
    if (formReason.trim().length < 5) {
      setFeedback({ type: "danger", text: "Informe uma justificativa com pelo menos 5 caracteres." });
      return;
    }
    const willActivateGlobal =
      editingScope.scope_key === "global_system" &&
      (targetEnabled === true || Boolean(formStart));
    if (willActivateGlobal && !confirmGlobal) {
      setFeedback({
        type: "danger",
        text: "Marque a caixa de confirmação explícita para ativar ou agendar a manutenção geral.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const payload: Record<string, any> = {
        title: formTitle.trim() || undefined,
        message: formMessage.trim() || undefined,
        reason: formReason.trim(),
        confirm_global: confirmGlobal,
      };
      if (typeof targetEnabled === "boolean") {
        payload.enabled = targetEnabled;
      }
      const isoStart = fromDatetimeLocalValue(formStart);
      const isoEnd = fromDatetimeLocalValue(formEnd);
      const isoReturn = fromDatetimeLocalValue(formReturn);
      if (isoStart) payload.scheduled_start_at = isoStart;
      if (isoEnd) payload.scheduled_end_at = isoEnd;
      if (isoReturn) payload.estimated_return_at = isoReturn;
      else payload.clear_estimated_return = true;

      const res = await fetchAdminApi<{
        action: string;
        cloudflare_purge: { status: string; detail: string };
      }>(`/admin/maintenance/${editingScope.scope_key}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      const purgeLabel =
        res.cloudflare_purge.status === "purged"
          ? "Purge Cloudflare executado"
          : res.cloudflare_purge.status === "not_configured"
          ? "Bypass de cache ativo na origem (purge API opcional não configurado)"
          : `Purge Cloudflare: ${res.cloudflare_purge.status}`;
      setFeedback({
        type: "success",
        text: `Escopo "${editingScope.label}" persistido no PostgreSQL (${res.action}). ${purgeLabel}. Verificando domínio público...`,
      });
      setEditingScope(null);
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: "danger", text: err?.message || "Erro ao aplicar alteração de manutenção." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelSchedule = async (scope: MaintenanceScopeItem) => {
    const reason = window.prompt(
      `Informe a justificativa para cancelar o agendamento de "${scope.label}" (mínimo 5 caracteres):`
    );
    if (!reason || reason.trim().length < 5) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await fetchAdminApi(`/admin/maintenance/${scope.scope_key}/cancel-schedule`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim() }),
      });
      setFeedback({ type: "success", text: `Agendamento de "${scope.label}" cancelado com auditoria.` });
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: "danger", text: err?.message || "Falha ao cancelar agendamento." });
    } finally {
      setSubmitting(false);
    }
  };

  const buildPreviewUrl = (scope: MaintenanceScopeItem, customTitle?: string, customMsg?: string, customReturn?: string) => {
    const params = new URLSearchParams({
      preview: "1",
      scope: scope.scope_key,
      title: customTitle ?? scope.title,
      message: customMsg ?? scope.message,
    });
    const ret = customReturn || scope.estimated_return_at;
    if (ret) params.set("return_at", ret);
    return `/manutencao?${params.toString()}`;
  };

  return (
    <section className="card border-0 shadow-sm mb-4" aria-label="Central de Controle de Manutenção">
      <div className="card-header bg-white border-bottom py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <div className="d-flex align-items-center gap-2">
            <Wrench size={18} className="text-primary" />
            <h2 className="h6 fw-bold mb-0">Central de Controle Independente do Modo de Manutenção</h2>
            <span className="badge text-bg-primary">P0</span>
          </div>
          <p className="text-muted small mb-0 mt-1">
            Persistência em PostgreSQL + cache Redis + HTTP 503 no servidor. O console <code>/gestao</code> e webhooks financeiros nunca são bloqueados.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          {data?.cloudflare && (() => {
            const tunnelStatus = data.cloudflare.tunnel?.status || "unverified";
            const cacheStatus = data.cloudflare.external_cache?.status || "pending";
            const purgeConfigured = data.cloudflare.configured;
            return (
              <div className="d-flex flex-wrap align-items-center gap-1" data-testid="cloudflare-status-indicators">
                <span
                  data-testid="indicator-cf-tunnel"
                  className={`badge d-inline-flex align-items-center gap-1 ${
                    tunnelStatus === "operational"
                      ? "text-bg-success"
                      : tunnelStatus === "unavailable"
                      ? "text-bg-danger"
                      : "text-bg-secondary"
                  }`}
                  title={data.cloudflare.tunnel?.detail || "Estado do Cloudflare Tunnel"}
                >
                  <Cloud size={12} />
                  Tunnel:{" "}
                  {tunnelStatus === "operational"
                    ? "Operacional"
                    : tunnelStatus === "unavailable"
                    ? "Indisponível"
                    : "Não verificado"}
                </span>
                <span
                  data-testid="indicator-cf-cache"
                  className={`badge ${
                    cacheStatus === "validated"
                      ? "text-bg-success"
                      : cacheStatus === "inconsistent"
                      ? "text-bg-danger"
                      : "text-bg-warning"
                  }`}
                  title={data.cloudflare.external_cache?.detail || "Política de cache externo"}
                >
                  Cache externo:{" "}
                  {cacheStatus === "validated"
                    ? "Validado"
                    : cacheStatus === "inconsistent"
                    ? "Inconsistente"
                    : "Pendente"}
                </span>
                <span
                  data-testid="indicator-cf-purge"
                  className={`badge ${purgeConfigured ? "text-bg-success" : "text-bg-light border text-dark"}`}
                  title={data.cloudflare.purge_integration?.detail || data.cloudflare.detail}
                >
                  Purge API: {purgeConfigured ? "Configurado" : "Opcional (não configurado)"}
                </span>
              </div>
            );
          })()}
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
            onClick={loadOverview}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "spin" : ""} />
            Atualizar
          </button>
        </div>
      </div>

      <div className="card-body">
        {error && (
          <div className="alert alert-danger d-flex align-items-center gap-2" role="alert">
            <AlertTriangle size={18} />
            <div>
              <strong>Erro ao consultar manutenção:</strong> {error}
            </div>
          </div>
        )}

        {feedback && (
          <div className={`alert alert-${feedback.type} py-2 small`} role="status">
            {feedback.text}
          </div>
        )}

        {loading && !data ? (
          <div className="text-center py-4 text-muted">
            <Loader2 size={22} className="mb-2" />
            <div className="small">Consultando estado real dos escopos de manutenção...</div>
          </div>
        ) : data ? (
          <>
            {(() => {
              const lp = data.scopes.find((s) => s.scope_key === "landing_page");
              if (!lp) return null;
              return (
                <div
                  data-testid="landing-maintenance-card"
                  className={`rounded-3 p-3 p-md-4 mb-4 border-2 ${
                    lp.effective_enabled
                      ? "border-danger bg-danger bg-opacity-10"
                      : "border-primary bg-primary bg-opacity-10"
                  }`}
                >
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                    <div style={{ maxWidth: 680 }}>
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <span className="badge text-bg-dark">CONTROLE EXCLUSIVO P0</span>
                        <h3 className="h6 fw-bold mb-0">Landing Page Institucional — https://moy.ia.br</h3>
                        <span
                          data-testid="landing-maintenance-status"
                          className={`badge ${lp.effective_enabled ? "text-bg-danger" : "text-bg-success"}`}
                        >
                          {lp.effective_enabled ? "EM MANUTENÇÃO (HTTP 503)" : "OPERACIONAL (HTTP 200)"}
                        </span>
                      </div>
                      <p className="small text-body-secondary mb-2">
                        Ative ou desative exclusivamente a manutenção da Landing Page sem interromper a área do estudante, sessões autenticadas, simulados, Tutor Virtual, IA, assinaturas, webhooks financeiros ou o console <code>/gestao</code>.
                      </p>
                      <div className="d-flex flex-wrap gap-3 small text-muted">
                        <span><strong>Última alteração:</strong> {fmtRecife(lp.updated_at)}</span>
                        <span><strong>Responsável:</strong> {lp.updated_by_email || "—"}</span>
                        {lp.last_reason && <span><strong>Justificativa:</strong> {lp.last_reason}</span>}
                        {lp.estimated_return_at && (
                          <span><strong>Previsão de retorno:</strong> {fmtRecife(lp.estimated_return_at)}</span>
                        )}
                      </div>
                      {data.cloudflare?.public_probe && (
                        <div
                          data-testid="landing-public-probe"
                          className={`mt-2 px-3 py-2 rounded-2 small ${
                            data.cloudflare.public_probe.consistent
                              ? "bg-white border border-success-subtle text-dark"
                              : "bg-danger text-white"
                          }`}
                        >
                          <div className="d-flex flex-wrap align-items-center gap-3">
                            <span>
                              <strong>Estado efetivo no domínio público:</strong>{" "}
                              {data.cloudflare.public_probe.http_status !== null
                                ? `HTTP ${data.cloudflare.public_probe.http_status}`
                                : "Indisponível"}
                            </span>
                            {data.cloudflare.public_probe.cf_cache_status && (
                              <span>
                                <strong>CF-Cache:</strong> {data.cloudflare.public_probe.cf_cache_status}
                              </span>
                            )}
                            <span>
                              <strong>Última verificação:</strong>{" "}
                              {fmtRecife(data.cloudflare.public_probe.checked_at)}
                            </span>
                          </div>
                          {data.cloudflare.public_probe.divergence_detail && (
                            <div className="fw-semibold mt-1" role="alert">
                              ⚠ {data.cloudflare.public_probe.divergence_detail}
                            </div>
                          )}
                        </div>
                      )}
                      {data.redis && data.redis.status !== "healthy" && (
                        <div className="mt-2 small text-warning-emphasis">
                          <strong>Cache Redis:</strong> {data.redis.detail}
                        </div>
                      )}
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid="btn-toggle-landing-maintenance"
                        className={`btn btn-sm fw-semibold d-inline-flex align-items-center gap-1 ${
                          lp.effective_enabled ? "btn-success" : "btn-danger"
                        }`}
                        onClick={() => openEditor(lp)}
                      >
                        <Power size={15} />
                        {lp.effective_enabled
                          ? "Desativar Manutenção da Landing Page"
                          : "Ativar Manutenção da Landing Page"}
                      </button>
                      <a
                        href={buildPreviewUrl(lp)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm btn-outline-dark d-inline-flex align-items-center gap-1"
                      >
                        <ExternalLink size={14} />
                        Pré-visualizar
                      </a>
                      <a
                        href="#maintenance-history-section"
                        className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                      >
                        <History size={14} />
                        Histórico
                      </a>
                    </div>
                  </div>
                </div>
              );
            })()}
            <div className="row g-3">
              {data.scopes
                .filter((scope) => scope.scope_key !== "landing_page")
                .map((scope) => {
                const isLanding = scope.scope_key === "landing_page";
                const isGlobal = scope.scope_key === "global_system";
                const borderClass = scope.effective_enabled
                  ? "border-danger bg-danger bg-opacity-10"
                  : isLanding
                  ? "border-primary"
                  : isGlobal
                  ? "border-warning"
                  : "border";

                return (
                  <div key={scope.scope_key} className="col-12 col-md-6 col-xl-4">
                    <div className={`h-100 rounded-3 p-3 d-flex flex-column justify-content-between ${borderClass}`}>
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <div className="fw-semibold small d-flex align-items-center gap-1">
                              {isGlobal && <ShieldAlert size={14} className="text-danger" />}
                              {scope.label}
                            </div>
                            <code className="text-muted" style={{ fontSize: "0.72rem" }}>
                              {scope.scope_key}
                            </code>
                          </div>
                          <span
                            className={`badge ${
                              scope.effective_enabled
                                ? "text-bg-danger"
                                : scope.scheduled_upcoming
                                ? "text-bg-warning"
                                : "text-bg-success"
                            }`}
                          >
                            {scope.effective_enabled
                              ? "EM MANUTENÇÃO"
                              : scope.scheduled_upcoming
                              ? "AGENDADA"
                              : "OPERACIONAL"}
                          </span>
                        </div>

                        <p className="text-muted mb-2" style={{ fontSize: "0.8rem" }}>
                          {scope.description}
                        </p>

                        {scope.scheduled_start_at && (
                          <div className="small text-warning-emphasis mb-2 d-flex align-items-center gap-1">
                            <CalendarClock size={13} />
                            <span>
                              Janela: {fmtRecife(scope.scheduled_start_at)}
                              {scope.scheduled_end_at ? ` → ${fmtRecife(scope.scheduled_end_at)}` : ""}
                            </span>
                          </div>
                        )}

                        {scope.updated_at && (
                          <div className="text-muted mb-2" style={{ fontSize: "0.73rem" }}>
                            Última alteração: {fmtRecife(scope.updated_at)} por {scope.updated_by_email || "sistema"}
                          </div>
                        )}
                      </div>

                      <div className="d-flex flex-wrap gap-2 pt-2 border-top">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            scope.effective_enabled ? "btn-success" : isGlobal ? "btn-outline-danger" : "btn-outline-primary"
                          } d-inline-flex align-items-center gap-1`}
                          onClick={() => openEditor(scope)}
                        >
                          <Power size={13} />
                          {scope.effective_enabled ? "Gerenciar / Desativar" : "Configurar / Ativar"}
                        </button>

                        <a
                          href={buildPreviewUrl(scope)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                        >
                          <ExternalLink size={13} />
                          Pré-visualizar
                        </a>

                        {scope.scheduled_start_at && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1"
                            onClick={() => handleCancelSchedule(scope)}
                            disabled={submitting}
                          >
                            <XCircle size={13} />
                            Cancelar janela
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {editingScope && (
              <div className="mt-4 p-3 p-md-4 rounded-3 border border-primary bg-light">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h3 className="h6 fw-bold mb-0">
                      Configurar Escopo: {editingScope.label} (<code>{editingScope.scope_key}</code>)
                    </h3>
                    <div className="small text-muted">
                      Estado atual: {editingScope.effective_enabled ? "EM MANUTENÇÃO" : "OPERACIONAL"}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => setEditingScope(null)}
                  >
                    Fechar
                  </button>
                </div>

                <div className="row g-3">
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold">Título exibido na página</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold">Previsão de retorno (gera Retry-After)</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={formReturn}
                      onChange={(e) => setFormReturn(e.target.value)}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Mensagem personalizada aos usuários</label>
                    <textarea
                      rows={2}
                      className="form-control form-control-sm"
                      value={formMessage}
                      onChange={(e) => setFormMessage(e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold">Agendar início (opcional)</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={formStart}
                      onChange={(e) => setFormStart(e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold">Agendar término (opcional)</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={formEnd}
                      onChange={(e) => setFormEnd(e.target.value)}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">
                      Justificativa administrativa <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Ex.: Atualização da Landing Page institucional para nova campanha comercial"
                      value={formReason}
                      onChange={(e) => setFormReason(e.target.value)}
                    />
                  </div>

                  {editingScope.scope_key === "global_system" && (
                    <div className="col-12">
                      <div className="form-check p-3 rounded border border-danger bg-danger bg-opacity-10">
                        <input
                          id="confirmGlobalMaint"
                          type="checkbox"
                          className="form-check-input ms-0 me-2"
                          checked={confirmGlobal}
                          onChange={(e) => setConfirmGlobal(e.target.checked)}
                        />
                        <label htmlFor="confirmGlobalMaint" className="form-check-label small fw-semibold text-danger">
                          Confirmo que desejo colocar TODO o sistema (Landing Page + Área do Estudante) em manutenção geral. O console /gestao e webhooks financeiros permanecerão ativos.
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="col-12 d-flex flex-wrap gap-2 pt-2">
                    {!editingScope.enabled ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        disabled={submitting}
                        onClick={() => handleApplyChange(true)}
                      >
                        Ativar Manutenção Imediatamente
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-success d-inline-flex align-items-center gap-1"
                        disabled={submitting}
                        onClick={() => handleApplyChange(false)}
                      >
                        <CheckCircle2 size={14} />
                        Desativar Manutenção e Restaurar Acesso
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={submitting}
                      onClick={() => handleApplyChange(undefined)}
                    >
                      Salvar Mensagem / Agendamento
                    </button>

                    <a
                      href={buildPreviewUrl(
                        editingScope,
                        formTitle,
                        formMessage,
                        fromDatetimeLocalValue(formReturn) || undefined
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                    >
                      <ExternalLink size={13} />
                      Pré-visualizar com texto atual
                    </a>
                  </div>
                </div>
              </div>
            )}

            <div id="maintenance-history-section" className="mt-4">
              <div className="d-flex align-items-center gap-2 mb-2">
                <History size={16} className="text-secondary" />
                <h3 className="h6 fw-bold mb-0">Histórico Auditável de Alterações</h3>
              </div>
              {data.history.length === 0 ? (
                <div className="text-muted small py-2">
                  Nenhuma alteração registrada no histórico de manutenção até o momento.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm table-hover align-middle small mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Data (Recife)</th>
                        <th>Escopo</th>
                        <th>Ação</th>
                        <th>Responsável</th>
                        <th>Justificativa</th>
                        <th>Cloudflare</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.history.map((h) => (
                        <tr key={h.id}>
                          <td className="text-nowrap">{fmtRecife(h.created_at)}</td>
                          <td><code>{h.scope_key}</code></td>
                          <td><span className="badge text-bg-light border">{h.action}</span></td>
                          <td>{h.actor_email}</td>
                          <td>{h.reason}</td>
                          <td>
                            <span className="badge text-bg-secondary" title={h.cloudflare_purge_detail || ""}>
                              {h.cloudflare_purge_status || "—"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
