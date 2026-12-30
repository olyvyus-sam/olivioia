"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchAdminApi } from "@/lib/admin-api";
import { CheckCircle2, FileText, PlusCircle, RefreshCw, ShieldCheck } from "lucide-react";

interface AdminPrivacyDashboard {
  kpis: {
    total_active_users: number;
    requests_open: number;
    requests_in_progress: number;
    requests_completed: number;
    requests_near_due: number;
    marketing_opt_in_active: number;
    cookie_choices_logged: number;
  };
  documents: Array<{
    id: string;
    doc_type: string;
    version: string;
    title: string;
    content_sha256: string;
    change_summary: string | null;
    published_at: string | null;
    status: string;
    requires_reacceptance: boolean;
    accepted_users: number;
    pending_users: number;
  }>;
  requests: Array<{
    protocol: string;
    category: string;
    category_label: string;
    status: string;
    sla_days: number;
    due_at: string | null;
    description: string;
    admin_response: string | null;
    assigned_to: string | null;
    user_email: string | null;
    user_name: string | null;
    created_at: string | null;
  }>;
}

interface AdminCancellationRow {
  protocol: string;
  status: string;
  request_type: string;
  reason: string;
  within_withdrawal_window: boolean;
  amount_paid_cents: number | null;
  payment_method: string | null;
  decision: string | null;
  approved_by: string | null;
  refund_reference: string | null;
  refund_amount_cents: number | null;
  refund_completed_at: string | null;
  created_at: string | null;
  user_email?: string | null;
  user_name?: string | null;
  withdrawal_deadline_at?: string | null;
}

export default function GestaoPrivacidadePage() {
  const [data, setData] = useState<AdminPrivacyDashboard | null>(null);
  const [cancellations, setCancellations] = useState<AdminCancellationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelBusyProtocol, setCancelBusyProtocol] = useState<string | null>(null);
  const [refundProtocol, setRefundProtocol] = useState<string | null>(null);
  const [refundReference, setRefundReference] = useState("");
  const [refundMethod, setRefundMethod] = useState("PIX");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundProof, setRefundProof] = useState("");

  // Novo documento
  const [showNewDoc, setShowNewDoc] = useState(false);
  const [docType, setDocType] = useState<"terms_of_use" | "privacy_policy" | "cancellation_refund">("terms_of_use");
  const [docVersion, setDocVersion] = useState("1.1");
  const [docTitle, setDocTitle] = useState("Termos de Uso — MOY");
  const [docSummary, setDocSummary] = useState("");
  const [docContent, setDocContent] = useState("");
  const [requiresReacc, setRequiresReacc] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Resposta a solicitação
  const [editingProto, setEditingProto] = useState<string | null>(null);
  const [respStatus, setRespStatus] = useState("completed");
  const [respText, setRespText] = useState("");
  const [savingReq, setSavingReq] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, cancellationRows] = await Promise.all([
        fetchAdminApi<AdminPrivacyDashboard>("/privacy/admin/dashboard"),
        fetchAdminApi<AdminCancellationRow[]>("/privacy/admin/cancellations").catch(() => []),
      ]);
      setData(res);
      setCancellations(Array.isArray(cancellationRows) ? cancellationRows : []);
    } catch (err: any) {
      setError(err?.message || "Erro ao carregar painel de privacidade.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handlePublishDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm(`Confirmar publicação da versão ${docVersion} de ${docType}? A versão anterior será arquivada sem sobrescrita.`)) {
      return;
    }
    setPublishing(true);
    try {
      await fetchAdminApi("/privacy/admin/documents", {
        method: "POST",
        body: JSON.stringify({
          doc_type: docType,
          version: docVersion,
          title: docTitle,
          change_summary: docSummary,
          content_markdown: docContent,
          requires_reacceptance: requiresReacc,
        }),
      });
      setShowNewDoc(false);
      setDocSummary("");
      setDocContent("");
      await loadDashboard();
    } catch (err: any) {
      alert(err?.message || "Erro ao publicar versão.");
    } finally {
      setPublishing(false);
    }
  };

  const handleUpdateRequest = async (protocol: string) => {
    setSavingReq(true);
    try {
      await fetchAdminApi(`/privacy/admin/requests/${protocol}`, {
        method: "PATCH",
        body: JSON.stringify({ status: respStatus, admin_response: respText }),
      });
      setEditingProto(null);
      setRespText("");
      await loadDashboard();
    } catch (err: any) {
      alert(err?.message || "Erro ao atualizar solicitação.");
    } finally {
      setSavingReq(false);
    }
  };

  const handleCancellationAction = async (protocol: string, action: string) => {
    let reason: string | null = null;
    if (action === "reject" || action === "approve_refund") {
      reason = window.prompt(
        action === "reject"
          ? "Justificativa da rejeição (obrigatória):"
          : "Justificativa da análise (obrigatória fora dos 7 dias; opcional dentro):"
      );
      if (action === "reject" && !reason) return;
    }
    if (!window.confirm(`Confirmar ação administrativa "${action}" no protocolo ${protocol}? Nenhum estorno automático será executado.`)) {
      return;
    }
    setCancelBusyProtocol(protocol);
    try {
      await fetchAdminApi(`/privacy/admin/cancellations/${protocol}`, {
        method: "PATCH",
        body: JSON.stringify({ action, reason: reason || undefined }),
      });
      await loadDashboard();
    } catch (err: any) {
      alert(err?.message || "Erro ao atualizar protocolo de cancelamento.");
    } finally {
      setCancelBusyProtocol(null);
    }
  };

  const handleRegisterManualRefund = async (e: React.FormEvent, protocol: string) => {
    e.preventDefault();
    const cents = Math.round(Number(refundAmount.replace(",", ".")) * 100);
    if (!Number.isFinite(cents) || cents <= 0) {
      alert("Informe o valor do estorno manual em reais.");
      return;
    }
    if (!window.confirm(`Registrar estorno MANUAL de R$ ${(cents / 100).toFixed(2)} para ${protocol}? O gateway não será acionado.`)) {
      return;
    }
    setCancelBusyProtocol(protocol);
    try {
      await fetchAdminApi(`/privacy/admin/cancellations/${protocol}/manual-refund`, {
        method: "POST",
        body: JSON.stringify({
          refund_reference: refundReference.trim(),
          refund_method: refundMethod.trim(),
          refund_amount_cents: cents,
          proof_note: refundProof.trim(),
        }),
      });
      setRefundProtocol(null);
      setRefundReference("");
      setRefundAmount("");
      setRefundProof("");
      await loadDashboard();
    } catch (err: any) {
      alert(err?.message || "Erro ao registrar estorno manual.");
    } finally {
      setCancelBusyProtocol(null);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-gold" />
            Privacidade e Conformidade (LGPD)
          </h1>
          <p className="mb-0 small text-muted">
            Gestão de versões jurídicas (SHA-256), aceites, consentimentos opcionais e protocolos de titulares.
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="btn btn-sm btn-navy fw-semibold d-inline-flex align-items-center gap-1.5"
        >
          <RefreshCw size={14} />
          <span>Atualizar</span>
        </button>
      </div>

      {error && <div className="alert alert-danger small mb-0">{error}</div>}

      {data && (
        <>
          {/* KPIs */}
          <div className="row g-3">
            {[
              { label: "Solicitações Abertas", value: data.kpis.requests_open },
              { label: "Em Andamento", value: data.kpis.requests_in_progress },
              { label: "Concluídas", value: data.kpis.requests_completed },
              { label: "Próximas do Prazo", value: data.kpis.requests_near_due },
              { label: "Opt-in Promocional Ativo", value: data.kpis.marketing_opt_in_active },
              { label: "Escolhas de Cookies", value: data.kpis.cookie_choices_logged },
            ].map((kpi) => (
              <div key={kpi.label} className="col-6 col-md-4 col-lg-2">
                <div className="bg-white rounded-4 p-3 border shadow-sm h-100">
                  <div className="h4 fw-extrabold text-navy mb-0">{kpi.value}</div>
                  <div className="small text-muted">{kpi.label}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Documentos Jurídicos Versionados */}
          <div className="bg-white rounded-4 p-4 border shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-extrabold text-navy mb-0 d-flex align-items-center gap-2">
                <FileText size={18} className="text-forest" />
                <span>Documentos Jurídicos &amp; Taxa de Aceite</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowNewDoc((p) => !p)}
                className="btn btn-sm btn-outline-navy fw-semibold d-inline-flex align-items-center gap-1"
              >
                <PlusCircle size={14} />
                <span>{showNewDoc ? "Fechar" : "Nova versão"}</span>
              </button>
            </div>

            {showNewDoc && (
              <form onSubmit={handlePublishDoc} className="p-3 rounded-3 mb-3 border bg-light d-flex flex-column gap-2">
                <div className="row g-2">
                  <div className="col-12 col-md-4">
                    <select
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as "terms_of_use" | "privacy_policy" | "cancellation_refund")}
                      className="form-select form-select-sm"
                    >
                      <option value="terms_of_use">Termos de Uso</option>
                      <option value="privacy_policy">Política de Privacidade</option>
                      <option value="cancellation_refund">Política de Cancelamento e Reembolso</option>
                    </select>
                  </div>
                  <div className="col-12 col-md-2">
                    <input
                      type="text"
                      required
                      value={docVersion}
                      onChange={(e) => setDocVersion(e.target.value)}
                      placeholder="Ex: 1.1"
                      className="form-control form-control-sm"
                    />
                  </div>
                  <div className="col-12 col-md-6">
                    <input
                      type="text"
                      required
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Título oficial"
                      className="form-control form-control-sm"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={docSummary}
                  onChange={(e) => setDocSummary(e.target.value)}
                  placeholder="Resumo objetivo das alterações"
                  className="form-control form-control-sm"
                />
                <textarea
                  rows={4}
                  required
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Conteúdo integral da nova versão..."
                  className="form-control form-control-sm"
                />
                <div className="d-flex justify-content-between align-items-center">
                  <label className="small d-inline-flex align-items-center gap-2">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={requiresReacc}
                      onChange={(e) => setRequiresReacc(e.target.checked)}
                    />
                    <span>Exigir nova ciência/aceite dos usuários</span>
                  </label>
                  <button type="submit" disabled={publishing} className="btn btn-sm btn-navy fw-semibold">
                    {publishing ? "Publicando..." : "Publicar nova versão"}
                  </button>
                </div>
              </form>
            )}

            <div className="table-responsive">
              <table className="table table-sm align-middle small mb-0">
                <thead>
                  <tr className="text-muted">
                    <th>Documento</th>
                    <th>Versão</th>
                    <th>Status</th>
                    <th>SHA-256</th>
                    <th>Aceitos</th>
                    <th>Pendentes</th>
                  </tr>
                </thead>
                <tbody>
                  {data.documents.map((doc) => (
                    <tr key={doc.id}>
                      <td className="fw-semibold text-navy">{doc.title}</td>
                      <td><code>v{doc.version}</code></td>
                      <td>
                        <span className={`badge ${doc.status === "active" ? "bg-success" : "bg-secondary"}`}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="font-monospace" style={{ fontSize: "0.76rem" }}>
                        {doc.content_sha256.slice(0, 16)}...
                      </td>
                      <td className="fw-bold text-forest">{doc.accepted_users}</td>
                      <td className="text-muted">{doc.pending_users}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ciclo de cancelamento / arrependimento / reembolso manual */}
          <div className="bg-white rounded-4 p-4 border shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-1">Cancelamentos, Arrependimentos e Reembolsos Manuais ({cancellations.length})</h2>
            <p className="small text-muted mb-3">
              Estorno automatizado não suportado pelo gateway. A aprovação de reembolso apenas habilita o registro manual com referência e comprovante; a aprovação de cancelamento não gera reembolso.
            </p>
            {cancellations.length === 0 ? (
              <p className="small text-muted mb-0">Nenhuma solicitação de cancelamento registrada.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle small mb-0">
                  <thead>
                    <tr className="text-muted">
                      <th>Protocolo</th>
                      <th>Titular</th>
                      <th>Tipo / Janela</th>
                      <th>Status</th>
                      <th>Valor / Reembolso</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cancellations.map((c) => (
                      <tr key={c.protocol}>
                        <td className="font-monospace fw-bold">{c.protocol}</td>
                        <td>
                          <div>{c.user_name || "—"}</div>
                          <div className="text-muted" style={{ fontSize: "0.75rem" }}>{c.user_email}</div>
                        </td>
                        <td>
                          <div className="fw-semibold">{c.request_type}</div>
                          <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                            {c.within_withdrawal_window ? "Dentro de 7 dias" : "Fora da janela / a analisar"}
                          </div>
                        </td>
                        <td><span className="badge bg-navy text-gold">{c.status}</span></td>
                        <td>
                          <div>{c.amount_paid_cents != null ? `R$ ${(c.amount_paid_cents / 100).toFixed(2)}` : "—"}</div>
                          {c.refund_reference && (
                            <div className="text-success" style={{ fontSize: "0.75rem" }}>
                              Manual: {c.refund_reference}
                            </div>
                          )}
                        </td>
                        <td>
                          {c.status === "requested" && (
                            <div className="d-flex flex-wrap gap-1">
                              <button
                                type="button"
                                disabled={cancelBusyProtocol === c.protocol}
                                onClick={() => handleCancellationAction(c.protocol, "start_review")}
                                className="btn btn-xs btn-outline-secondary"
                              >
                                Analisar
                              </button>
                              <button
                                type="button"
                                disabled={cancelBusyProtocol === c.protocol}
                                onClick={() => handleCancellationAction(c.protocol, "approve_cancellation")}
                                className="btn btn-xs btn-outline-navy"
                              >
                                Aprovar cancelamento
                              </button>
                              <button
                                type="button"
                                disabled={cancelBusyProtocol === c.protocol}
                                onClick={() => handleCancellationAction(c.protocol, "approve_refund")}
                                className="btn btn-xs btn-navy"
                              >
                                Aprovar reembolso
                              </button>
                              <button
                                type="button"
                                disabled={cancelBusyProtocol === c.protocol}
                                onClick={() => handleCancellationAction(c.protocol, "reject")}
                                className="btn btn-xs btn-outline-danger"
                              >
                                Rejeitar
                              </button>
                            </div>
                          )}
                          {c.status === "under_review" && (
                            <div className="d-flex flex-wrap gap-1">
                              <button
                                type="button"
                                disabled={cancelBusyProtocol === c.protocol}
                                onClick={() => handleCancellationAction(c.protocol, "approve_cancellation")}
                                className="btn btn-xs btn-outline-navy"
                              >
                                Aprovar cancelamento
                              </button>
                              <button
                                type="button"
                                disabled={cancelBusyProtocol === c.protocol}
                                onClick={() => handleCancellationAction(c.protocol, "approve_refund")}
                                className="btn btn-xs btn-navy"
                              >
                                Aprovar reembolso
                              </button>
                              <button
                                type="button"
                                disabled={cancelBusyProtocol === c.protocol}
                                onClick={() => handleCancellationAction(c.protocol, "reject")}
                                className="btn btn-xs btn-outline-danger"
                              >
                                Rejeitar
                              </button>
                            </div>
                          )}
                          {c.status === "approved_pending_manual_refund" && (
                            <div className="d-flex flex-column gap-2" style={{ minWidth: "260px" }}>
                              {refundProtocol === c.protocol ? (
                                <form onSubmit={(e) => handleRegisterManualRefund(e, c.protocol)} className="d-flex flex-column gap-1">
                                  <input
                                    required
                                    className="form-control form-control-sm"
                                    placeholder="Referência/comprovante do estorno"
                                    value={refundReference}
                                    onChange={(e) => setRefundReference(e.target.value)}
                                  />
                                  <div className="d-flex gap-1">
                                    <input
                                      required
                                      className="form-control form-control-sm"
                                      placeholder="Meio (PIX)"
                                      value={refundMethod}
                                      onChange={(e) => setRefundMethod(e.target.value)}
                                    />
                                    <input
                                      required
                                      className="form-control form-control-sm"
                                      placeholder="Valor (R$)"
                                      inputMode="decimal"
                                      value={refundAmount}
                                      onChange={(e) => setRefundAmount(e.target.value)}
                                    />
                                  </div>
                                  <input
                                    required
                                    className="form-control form-control-sm"
                                    placeholder="Nota do comprovante (obrigatória)"
                                    value={refundProof}
                                    onChange={(e) => setRefundProof(e.target.value)}
                                  />
                                  <div className="d-flex gap-1">
                                    <button type="submit" disabled={cancelBusyProtocol === c.protocol} className="btn btn-xs btn-navy">
                                      Confirmar estorno manual
                                    </button>
                                    <button type="button" onClick={() => setRefundProtocol(null)} className="btn btn-xs btn-outline-secondary">
                                      Cancelar
                                    </button>
                                  </div>
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRefundProtocol(c.protocol);
                                    setRefundAmount(c.amount_paid_cents ? (c.amount_paid_cents / 100).toFixed(2) : "");
                                  }}
                                  className="btn btn-xs btn-navy"
                                >
                                  Registrar estorno manual
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Solicitações de Titulares (DSAR) */}
          <div className="bg-white rounded-4 p-4 border shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
              <CheckCircle2 size={18} className="text-forest" />
              <span>Solicitações de Titulares (LGPD &amp; CDC) ({data.requests.length})</span>
            </h2>
            {data.requests.length === 0 ? (
              <p className="small text-muted mb-0">Nenhuma solicitação de titular registrada até o momento.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle small mb-0">
                  <thead>
                    <tr className="text-muted">
                      <th>Protocolo</th>
                      <th>Titular</th>
                      <th>Categoria / SLA</th>
                      <th>Status</th>
                      <th>Prazo</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.requests.map((r) => (
                      <tr key={r.protocol}>
                        <td className="font-monospace fw-bold">{r.protocol}</td>
                        <td>
                          <div>{r.user_name || "—"}</div>
                          <div className="text-muted" style={{ fontSize: "0.75rem" }}>{r.user_email}</div>
                        </td>
                        <td>
                          <div className="fw-semibold">{r.category_label}</div>
                          <div className="text-muted" style={{ fontSize: "0.75rem" }}>{r.description}</div>
                        </td>
                        <td><span className="badge bg-navy text-gold">{r.status}</span></td>
                        <td>{r.due_at ? new Date(r.due_at).toLocaleDateString("pt-BR") : "—"} ({r.sla_days}d)</td>
                        <td>
                          {editingProto === r.protocol ? (
                            <div className="d-flex flex-column gap-1" style={{ minWidth: "200px" }}>
                              <select
                                value={respStatus}
                                onChange={(e) => setRespStatus(e.target.value)}
                                className="form-select form-select-sm"
                              >
                                <option value="in_progress">Em andamento</option>
                                <option value="completed">Concluída</option>
                                <option value="rejected">Indeferida</option>
                              </select>
                              <input
                                type="text"
                                placeholder="Resposta ao titular..."
                                value={respText}
                                onChange={(e) => setRespText(e.target.value)}
                                className="form-control form-control-sm"
                              />
                              <div className="d-flex gap-1">
                                <button
                                  type="button"
                                  disabled={savingReq}
                                  onClick={() => handleUpdateRequest(r.protocol)}
                                  className="btn btn-xs btn-navy"
                                >
                                  Salvar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingProto(null)}
                                  className="btn btn-xs btn-outline-secondary"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProto(r.protocol);
                                setRespStatus(r.status === "open" ? "completed" : r.status);
                                setRespText(r.admin_response || "");
                              }}
                              className="btn btn-sm btn-outline-navy"
                            >
                              Atender
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
