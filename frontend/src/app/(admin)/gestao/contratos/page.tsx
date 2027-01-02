"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Download, Edit3, Eye, FileCheck2, FilePlus2, Power, RefreshCw, Search, X } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";
import { downloadAuthenticatedContractPdf } from "@/components/contracts/my-contracts-section";

interface AdminContractRow {
  id: string;
  contract_number: string;
  verification_code: string;
  contract_version_label?: string;
  contract_version?: string;
  contract_status: string;
  payment_status: string;
  subscription_status: string;
  content_sha256?: string;
  external_payment_id: string | null;
  plan_code: string;
  plan_name: string;
  final_price_cents?: number;
  final_price_formatted?: string;
  amount_formatted?: string;
  payment_method?: string;
  user_email: string;
  user_name: string;
  accepted_at: string | null;
  formalized_at: string | null;
}

interface ContractVersionRow {
  id: string;
  version_label?: string;
  version?: string;
  title: string;
  content_template?: string | null;
  content_sha256?: string | null;
  summary_of_changes?: string | null;
  change_summary?: string | null;
  is_active?: boolean;
  status?: string;
  published_at: string | null;
  effective_at: string | null;
  created_at: string | null;
}

interface AdminDashboardResponse {
  kpis?: {
    total_contracts?: number;
    active?: number;
    awaiting_payment?: number;
    cancelled_or_closed?: number;
    refunded?: number;
  };
  metrics?: {
    total_contracts?: number;
    active_contracts?: number;
    awaiting_payment?: number;
    cancelled_or_refunded?: number;
  };
  contracts?: AdminContractRow[];
  versions?: ContractVersionRow[];
  commercial_runtime_enabled?: boolean;
  active_version?: string | null;
  audit_events?: Array<{ id: string; admin_email: string; action: string; target_id: string | null; details: Record<string, unknown>; created_at: string | null }>;
}

export default function AdminContratosPage() {
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [showVersionForm, setShowVersionForm] = useState(false);
  const [newVersionLabel, setNewVersionLabel] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [editingVersionId, setEditingVersionId] = useState<string | null>(null);
  const [newBody, setNewBody] = useState("");
  const [savingVersion, setSavingVersion] = useState(false);
  const [versionMsg, setVersionMsg] = useState<string | null>(null);
  const [readingVersion, setReadingVersion] = useState<ContractVersionRow | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter) qs.set("status_filter", statusFilter);
      const queryStr = qs.toString() ? `?${qs.toString()}` : "";
      const res = await fetchAdminApi<AdminDashboardResponse>(`/contracts/admin/dashboard${queryStr}`);
      setData(res);
    } catch (err: any) {
      setError(err?.message || "Erro ao carregar painel de contratos.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleDownloadPdf = async (row: AdminContractRow) => {
    setDownloadingId(row.id);
    try {
      await downloadAuthenticatedContractPdf(row.id, row.contract_number, true);
    } catch (err: any) {
      setError(err?.message || "Erro ao baixar PDF do contrato.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePublishVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVersion(true);
    setVersionMsg(null);
    setError(null);
    try {
      const method = editingVersionId ? "PUT" : "POST";
      const path = editingVersionId ? `/contracts/admin/versions/${editingVersionId}` : "/contracts/admin/versions";
      await fetchAdminApi(path, {
        method,
        body: JSON.stringify({
          version: newVersionLabel.trim(),
          version: newVersionLabel.trim(),
          version_label: newVersionLabel.trim(),
          title: newTitle.trim(),
          change_summary: newSummary.trim(),
          summary_of_changes: newSummary.trim(),
          content_template: newBody.trim(),
          body_template: newBody.trim(),
        }),
      });
      setVersionMsg(editingVersionId ? `Rascunho ${newVersionLabel} atualizado.` : `Rascunho ${newVersionLabel} criado; permanece inativo até publicação explícita.`);
      setNewVersionLabel("");
      setNewTitle("");
      setNewSummary("");
      setNewBody("");
      setEditingVersionId(null);
      setShowVersionForm(false);
      await loadDashboard();
    } catch (err: any) {
      setError(err?.message || "Não foi possível publicar a nova versão.");
    } finally {
      setSavingVersion(false);
    }
  };

  const runVersionAction = async (version: ContractVersionRow, action: "publish" | "activate" | "deactivate") => {
    const descriptions = { publish: "Publicar e ativar", activate: "Reativar", deactivate: "Desativar" };
    if (!window.confirm(`${descriptions[action]} a versão ${version.version_label || version.version || "--"}? Versões já aceitas por consumidores continuarão preservadas.`)) return;
    setError(null);
    try {
      await fetchAdminApi(`/contracts/admin/versions/${version.id}/${action}`, { method: "POST" });
      setVersionMsg(`Versão ${version.version_label || version.version || "--"}: operação concluída.`);
      await loadDashboard();
    } catch (err: any) {
      setError(err?.message || "Não foi possível alterar o estado da versão.");
    }
  };

  const editDraft = (version: ContractVersionRow) => {
    setEditingVersionId(version.id);
    setNewVersionLabel(version.version_label || version.version || "");
    setNewTitle(version.title);
    setNewSummary(version.change_summary || version.summary_of_changes || "");
    setNewBody(version.content_template || "");
    setShowVersionForm(true);
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <div className="small text-gold fw-bold text-uppercase mb-1">
              Módulo Jurídico & Comercial
            </div>
            <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-gold" />
              <span>Contratos Eletrônicos e Assinaturas</span>
            </h1>
            <p className="small text-cream opacity-75 mb-0">
              Auditoria de contratos formalizados, trilha de aceites, download de PDFs oficiais e versionamento da minuta padrão.
            </p>
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              onClick={() => setShowVersionForm((v) => !v)}
              className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-1"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Nova Versão da Minuta</span>
            </button>
            <button
              type="button"
              onClick={loadDashboard}
              className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Atualizar</span>
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger small mb-0">{error}</div>}
      {versionMsg && <div className="alert alert-success small mb-0">{versionMsg}</div>}

      {/* KPIs */}
      {data && (() => {
        const totalContracts = data.metrics?.total_contracts ?? data.kpis?.total_contracts ?? 0;
        const activeContracts = data.metrics?.active_contracts ?? data.kpis?.active ?? 0;
        const awaitingPayment = data.metrics?.awaiting_payment ?? data.kpis?.awaiting_payment ?? 0;
        const cancelledOrRefunded =
          data.metrics?.cancelled_or_refunded ??
          ((data.kpis?.cancelled_or_closed ?? 0) + (data.kpis?.refunded ?? 0));
        return (
        <div className="row g-3">
          {[
            { label: "Total Emitidos", val: totalContracts },
            { label: "Ativos / Formalizados", val: activeContracts },
            { label: "Aguardando Pagamento", val: awaitingPayment },
            { label: "Cancelados / Reembolsados", val: cancelledOrRefunded },
          ].map((k) => (
            <div className="col-6 col-md-3" key={k.label}>
              <div className="card bg-white border border-gold rounded-4 p-3 shadow-sm h-100">
                <div className="small text-secondary fw-semibold">{k.label}</div>
                <div className="h3 fw-extrabold text-navy mb-0 mt-1">{k.val}</div>
              </div>
            </div>
          ))}
        </div>
        );
      })()}

      {/* Formulário de Nova Versão */}
      {showVersionForm && (
        <form onSubmit={handlePublishVersion} className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
          <h2 className="h6 fw-extrabold text-navy mb-3">{editingVersionId ? "Editar rascunho contratual" : "Criar rascunho contratual"}</h2>
          <div className="row g-3 mb-3">
            <div className="col-12 col-md-4">
              <label className="form-label small fw-bold">Versão (ex.: 1.1-MOY)</label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={newVersionLabel}
                onChange={(e) => setNewVersionLabel(e.target.value)}
                required
              />
            </div>
            <div className="col-12 col-md-8">
              <label className="form-label small fw-bold">Título da versão</label>
              <input type="text" className="form-control form-control-sm" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
            </div>
            <div className="col-12">
              <label className="form-label small fw-bold">Resumo das alterações</label>
              <input
                type="text"
                className="form-control form-control-sm"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                required
              />
            </div>
            <div className="col-12">
              <label className="form-label small fw-bold">
                Corpo do template (suporta placeholders: {"{customer_name}"}, {"{plan_name}"}, {"{final_price}"}, etc.)
              </label>
              <textarea
                rows={8}
                className="form-control form-control-sm font-monospace"
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="d-flex gap-2">
            <button type="submit" disabled={savingVersion} className="btn btn-sm btn-navy text-cream fw-bold">
              {savingVersion ? "Salvando..." : editingVersionId ? "Salvar rascunho" : "Criar rascunho"}
            </button>
            <button type="button" onClick={() => setShowVersionForm(false)} className="btn btn-sm btn-outline-secondary">
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Filtros + Tabela de Contratos */}
      <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h2 className="h6 fw-extrabold text-navy mb-0">Contratos Emitidos</h2>
          <div className="d-flex flex-wrap gap-2">
            <div className="input-group input-group-sm" style={{ width: "260px" }}>
              <span className="input-group-text bg-white">
                <Search className="w-3.5 h-3.5 text-secondary" />
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Buscar nº, nome ou e-mail..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="form-select form-select-sm"
              style={{ width: "180px" }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Todos os status</option>
              <option value="active">Formalizados / Ativos</option>
              <option value="awaiting_payment">Aguardando Pagamento</option>
              <option value="cancelled">Cancelados</option>
              <option value="refunded">Reembolsados</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="small text-secondary py-4 text-center">Carregando contratos...</div>
        ) : !data || !Array.isArray(data.contracts) || data.contracts.length === 0 ? (
          <div className="small text-secondary py-4 text-center">
            Nenhum contrato encontrado para os filtros aplicados.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle small mb-0">
              <thead>
                <tr className="text-secondary">
                  <th>Número</th>
                  <th>Contratante</th>
                  <th>Plano / Valor</th>
                  <th>Status</th>
                  <th>Versão</th>
                  <th>Aceite</th>
                  <th className="text-end">PDF</th>
                </tr>
              </thead>
              <tbody>
                {data.contracts.map((c) => (
                  <tr key={c.id}>
                    <td className="font-monospace fw-bold text-navy">{c.contract_number}</td>
                    <td>
                      <div className="fw-semibold text-navy">{c.user_name}</div>
                      <div className="text-secondary" style={{ fontSize: "0.75rem" }}>
                        {c.user_email}
                      </div>
                    </td>
                    <td>
                      <div className="fw-semibold">{c.plan_name}</div>
                      <div className="text-secondary">{c.final_price_formatted || c.amount_formatted || "--"}</div>
                    </td>
                    <td>
                      <span
                        className={`badge rounded-pill ${
                          c.contract_status === "active"
                            ? "bg-success"
                            : c.contract_status === "awaiting_payment"
                            ? "bg-warning text-dark"
                            : "bg-secondary"
                        }`}
                      >
                        {c.contract_status}
                      </span>
                    </td>
                    <td>{c.contract_version_label || c.contract_version || "--"}</td>
                    <td>{c.accepted_at ? new Date(c.accepted_at).toLocaleString("pt-BR") : "--"}</td>
                    <td className="text-end">
                      <button
                        type="button"
                        disabled={downloadingId === c.id}
                        onClick={() => handleDownloadPdf(c)}
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Histórico de Versões */}
      {data && Array.isArray(data.versions) && data.versions.length > 0 && (
        <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
          <h2 className="h6 fw-extrabold text-navy mb-3">Histórico de Versões da Minuta Padrão</h2>
          <div className="alert alert-info small mb-3">
          Contrato usado em novas aceitações: <strong>{data.active_version || "nenhum"}</strong>. Liberação comercial pelo backend: <strong>{data.commercial_runtime_enabled ? "habilitada" : "desabilitada"}</strong>.
        </div>
        <div className="d-flex flex-column gap-2 small">
            {data.versions.map((v) => (
              <div
                key={v.id}
                className="p-3 rounded-3 bg-cream border d-flex flex-wrap justify-content-between align-items-center gap-2"
              >
                <div>
                  <span className="fw-bold text-navy">Versão {v.version_label || v.version || "--"}</span>{" "}
                  {(v.is_active ?? String(v.status || "").toLowerCase() === "active") && <span className="badge bg-success ms-1">Ativa no catálogo</span>}
                  <span className={`badge ms-1 ${v.status === "draft" ? "bg-warning text-dark" : v.status === "active" ? "bg-success" : "bg-secondary"}`}>{v.status || "archived"}</span>
                  <div className="text-secondary">{v.summary_of_changes || v.change_summary || v.title}</div>
                  <div className="text-secondary font-monospace" style={{ fontSize: "0.72rem" }}>SHA-256 {v.content_sha256 || "--"}</div>
                  <div className="text-secondary" style={{ fontSize: "0.75rem" }}>Vigência: {v.effective_at ? new Date(v.effective_at).toLocaleString("pt-BR") : "na publicação"} · Publicada: {v.published_at ? new Date(v.published_at).toLocaleString("pt-BR") : "não publicada"}</div>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <span className="text-secondary">
                    {v.published_at ? new Date(v.published_at).toLocaleDateString("pt-BR") : "--"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReadingVersion(v)}
                    className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1 fw-semibold"
                    data-testid={`read-contract-version-${v.version_label || v.version || v.id}`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ler minuta</span>
                  </button>
                  <div className="d-flex gap-2">
                    {v.status === "draft" && <><button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => editDraft(v)}><Edit3 className="w-3 h-3 me-1" />Editar rascunho</button><button type="button" className="btn btn-sm btn-success" onClick={() => runVersionAction(v, "publish")}><Check className="w-3 h-3 me-1" />Publicar</button></>}
                    {v.status === "archived" && <button type="button" className="btn btn-sm btn-outline-success" onClick={() => runVersionAction(v, "activate")}><Check className="w-3 h-3 me-1" />Ativar</button>}
                    {(v.is_active ?? String(v.status || "").toLowerCase() === "active") && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => runVersionAction(v, "deactivate")}><Power className="w-3 h-3 me-1" />Desativar</button>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal de Leitura Integral da Minuta (qualquer versão) */}
      {readingVersion && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ backgroundColor: "rgba(8, 36, 70, 0.72)", zIndex: 1200 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="contract-reader-title"
          onClick={() => setReadingVersion(null)}
        >
          <div
            className="bg-white rounded-4 shadow-lg border d-flex flex-column w-100"
            style={{ maxWidth: "860px", maxHeight: "88vh" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-bottom d-flex align-items-start justify-content-between gap-3">
              <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                  <span className="badge rounded-pill" style={{ backgroundColor: "#082446", color: "#fff" }}>
                    Versão {readingVersion.version_label || readingVersion.version || "--"}
                  </span>
                  {(readingVersion.is_active ?? String(readingVersion.status || "").toLowerCase() === "active") ? (
                    <span className="badge bg-success">Ativa</span>
                  ) : (
                    <span className="badge bg-secondary">{readingVersion.status || "Arquivada"}</span>
                  )}
                  <span className="small text-secondary">
                    {readingVersion.published_at
                      ? `Publicada em ${new Date(readingVersion.published_at).toLocaleString("pt-BR")}`
                      : ""}
                  </span>
                </div>
                <h3 id="contract-reader-title" className="h5 fw-extrabold text-navy mb-1">
                  {readingVersion.title || "Minuta Contratual MOY"}
                </h3>
                {readingVersion.content_sha256 && (
                  <div className="small text-secondary font-monospace" style={{ fontSize: "0.72rem" }}>
                    SHA-256: {readingVersion.content_sha256}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReadingVersion(null)}
                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center justify-content-center"
                aria-label="Fechar leitura do contrato"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="p-4 overflow-auto"
              style={{
                whiteSpace: "pre-wrap",
                lineHeight: 1.65,
                fontSize: "0.92rem",
                color: "#1b2a3d",
                backgroundColor: "#F4F1E8",
              }}
            >
              {readingVersion.content_template?.trim()
                ? readingVersion.content_template
                : "Texto integral da minuta indisponível para esta versão."}
            </div>

            <div className="p-3 border-top d-flex justify-content-end">
              <button
                type="button"
                onClick={() => setReadingVersion(null)}
                className="btn btn-sm fw-bold px-4"
                style={{ backgroundColor: "#082446", color: "#fff" }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      {data && (data.audit_events || []).length > 0 && (
        <section className="card bg-white border border-gold rounded-4 p-4 shadow-sm" aria-labelledby="contract-audit-heading">
          <h2 id="contract-audit-heading" className="h6 fw-extrabold text-navy mb-3">Auditoria de versões contratuais</h2>
          <div className="table-responsive"><table className="table table-sm align-middle small mb-0">
            <thead><tr><th>Data</th><th>Operação</th><th>Responsável</th><th>Versão / alvo</th></tr></thead>
            <tbody>{data.audit_events?.map((event) => <tr key={event.id}><td>{event.created_at ? new Date(event.created_at).toLocaleString("pt-BR") : "--"}</td><td>{event.action}</td><td>{event.admin_email}</td><td className="font-monospace">{event.target_id || "--"}</td></tr>)}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
