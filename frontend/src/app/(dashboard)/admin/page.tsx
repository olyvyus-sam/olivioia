"use client";

import Link from "next/link";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Database,
  Layers,
  Lock,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

interface AdminOverviewData {
  metrics: {
    total_users: number;
    trial_active: number;
    trial_expired: number;
    admin_granted: number;
    subscription_active: number;
    subscription_expired: number;
    access_blocked: number;
  };
  gateway_config: {
    PAYMENTS_ENABLED: boolean;
    PAYMENT_PROVIDER: string;
    CHECKOUT_ENABLED: boolean;
    RECURRING_BILLING_ENABLED: boolean;
    PUBLIC_PRICING_ENABLED: boolean;
  };
  quota_config: {
    max_ai_requests_per_day: number;
    max_questions_generated: number;
    max_simulated_exams: number;
    max_documents_processed: number;
    max_upload_size_mb: number;
    is_enforced: boolean;
  };
  plans: Array<{
    id: string;
    code: string;
    name: string;
    duration_months: number;
    price_cents: number;
    price_formatted: string;
    monthly_equivalent_formatted: string;
    is_active: boolean;
    checkout_enabled: boolean;
    badge_text?: string | null;
  }>;
  users: Array<{
    id: string;
    full_name: string;
    email: string;
    cpf?: string | null;
    role: string;
    is_active: boolean;
    created_at?: string | null;
    access_state: string;
    has_access: boolean;
    starts_at?: string | null;
    expires_at?: string | null;
    days_remaining?: number | null;
    hours_remaining?: number | null;
  }>;
  recent_events: Array<{
    id: string;
    user_id?: string | null;
    event_type: string;
    metadata: Record<string, unknown>;
    created_at: string;
  }>;
}

interface CatalogDiagnosticsData {
  metrics: {
    total_catalog_exams: number;
    total_permanent_questions: number;
    ai_generated_questions: number;
    official_exam_questions: number;
    total_processing_jobs: number;
    duplicate_documents_reused: number;
    failed_jobs_count: number;
    total_student_exam_enrollments: number;
  };
  recent_jobs: Array<{
    id: string;
    status: string;
    sha256_hash: string;
    is_duplicate_reused: boolean;
    dedup_resolution: string | null;
    current_stage_message: string;
    progress_percent: number;
    retry_count: number;
    error_message: string | null;
    events_count: number;
    created_at: string | null;
  }>;
  recent_questions: Array<{
    id: string;
    statement_preview: string;
    is_ai_generated: boolean;
    official_exam_name: string | null;
    source_reference: string;
    difficulty_level: number;
    created_at: string | null;
  }>;
}

export default function AdminControlPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [catalogDiag, setCatalogDiag] = useState<CatalogDiagnosticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [grantDaysMap, setGrantDaysMap] = useState<Record<string, number>>({});
  const [planPriceMap, setPlanPriceMap] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState(false);

  const loadOverview = async (search?: string) => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const q = search ? `?search=${encodeURIComponent(search)}` : "";
      const [res, diagRes] = await Promise.all([
        fetchApi<AdminOverviewData>(`/subscriptions/admin/overview${q}`),
        fetchApi<CatalogDiagnosticsData>("/catalog/admin/diagnostics").catch(() => null),
      ]);
      setData(res);
      if (diagRes) {
        setCatalogDiag(diagRes);
      }
      const prices: Record<string, string> = {};
      res.plans.forEach((p) => {
        prices[p.code] = (p.price_cents / 100).toFixed(2);
      });
      setPlanPriceMap(prices);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Acesso restrito a administradores.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleGrantAccess = async (userId: string) => {
    const days = grantDaysMap[userId] || 30;
    setActionLoading(true);
    try {
      await fetchApi(`/subscriptions/admin/users/${userId}/grant-access`, {
        method: "POST",
        body: JSON.stringify({
          days,
          reason: `Concessão manual de ${days} dias via Painel Admin`,
        }),
      });
      await loadOverview(searchQuery);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Erro ao conceder acesso.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRevokeAccess = async (userId: string) => {
    setActionLoading(true);
    try {
      await fetchApi(`/subscriptions/admin/users/${userId}/revoke-access`, {
        method: "POST",
      });
      await loadOverview(searchQuery);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Erro ao revogar acesso.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdatePlan = async (planCode: string, isActive: boolean) => {
    const rawReais = planPriceMap[planCode] || "129.90";
    const cents = Math.round(parseFloat(rawReais.replace(",", ".")) * 100);
    if (isNaN(cents) || cents < 100) {
      alert("Informe um valor válido em reais (ex: 129.90).");
      return;
    }

    setActionLoading(true);
    try {
      await fetchApi(`/subscriptions/admin/plans/${planCode}`, {
        method: "PUT",
        body: JSON.stringify({
          price_cents: cents,
          is_active: isActive,
        }),
      });
      await loadOverview(searchQuery);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Erro ao atualizar plano da homepage.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRetryCatalogJob = async (jobId: string) => {
    setActionLoading(true);
    try {
      await fetchApi(`/catalog/jobs/${jobId}/retry`, { method: "POST" });
      await loadOverview(searchQuery);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Erro ao reprocessar tarefa.");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="py-5 text-center">
        <RefreshCw className="w-8 h-8 animate-spin text-navy mx-auto mb-2" />
        <p className="small text-secondary">Carregando Painel Administrativo...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="card bg-white border border-danger shadow-lg p-5 rounded-4 max-w-xl mx-auto my-5 text-center">
        <ShieldAlert className="w-12 h-12 text-danger mx-auto mb-3" />
        <h2 className="h4 fw-extrabold text-navy mb-2">Acesso Restrito ao Painel Admin</h2>
        <p className="text-secondary small mb-4">{errorMsg || "É necessário estar autenticado como administrador para acessar este painel."}</p>
        <div className="d-flex flex-column flex-sm-row justify-content-center gap-2">
          <Link
            href="/login?redirect=/admin"
            className="btn btn-navy fw-bold px-4 py-2 rounded-3 shadow-sm"
          >
            Fazer Login como Administrador
          </Link>
          <button
            type="button"
            onClick={() => loadOverview()}
            className="btn btn-outline-secondary px-4 py-2 rounded-3"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid px-0 pb-5 space-y-4">
      {/* Cabeçalho Administrativo */}
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm mb-4">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <ShieldCheck className="w-6 h-6 text-gold" />
              <h1 className="h4 fw-extrabold text-cream mb-0">
                Painel Administrativo — Usuários, Trials, Catálogo Central & Base Permanente de Questões
              </h1>
            </div>
            <p className="small text-cream opacity-80 mb-0">
              Controle de períodos gratuitos de 7 dias (168h UTC), concessões administrativas, monitoramento de tarefas de IA, detecção de duplicidades e acervo cumulativo.
            </p>
          </div>
          <div className="d-flex align-items-center gap-2 shrink-0">
            <span className="badge rounded-pill bg-forest text-gold border border-gold px-3 py-2">
              <Lock className="w-3.5 h-3.5 me-1 d-inline" />
              Gateway: STANDBY (Checkout Desativado)
            </span>
          </div>
        </div>
      </div>

      {/* Atalho Motor de Bancas */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 text-white rounded-lg p-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          </div>
          <div>
            <p className="font-semibold text-blue-900 text-sm">Motor de Inteligência de Bancas</p>
            <p className="text-xs text-blue-600">Acervo oficial, revisão de classificações e importação de provas</p>
          </div>
        </div>
        <Link href="/admin/bancas" className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors">
          Acessar Painel
        </Link>
      </div>


      {/* 6 Indicadores Principais de Usuários & Acessos */}
      <div className="row row-cols-2 row-cols-md-3 row-cols-xl-6 g-3 mb-4">
        <div className="col">
          <div className="card card-premium bg-white p-3 h-100">
            <div className="small fw-bold text-secondary">Total Cadastrados</div>
            <div className="h3 fw-extrabold text-navy mb-0">{data.metrics.total_users}</div>
          </div>
        </div>
        <div className="col">
          <div className="card card-premium bg-white p-3 h-100">
            <div className="small fw-bold text-emerald">Em Teste Grátis (7d)</div>
            <div className="h3 fw-extrabold text-emerald mb-0">{data.metrics.trial_active}</div>
          </div>
        </div>
        <div className="col">
          <div className="card card-premium bg-white p-3 h-100">
            <div className="small fw-bold text-danger">Teste Encerrado</div>
            <div className="h3 fw-extrabold text-danger mb-0">{data.metrics.trial_expired}</div>
          </div>
        </div>
        <div className="col">
          <div className="card card-premium bg-white p-3 h-100">
            <div className="small fw-bold text-gold-deep">Acesso Admin</div>
            <div className="h3 fw-extrabold text-navy mb-0">{data.metrics.admin_granted}</div>
          </div>
        </div>
        <div className="col">
          <div className="card card-premium bg-white p-3 h-100">
            <div className="small fw-bold text-forest">Assinaturas Ativas</div>
            <div className="h3 fw-extrabold text-forest mb-0">{data.metrics.subscription_active}</div>
          </div>
        </div>
        <div className="col">
          <div className="card card-premium bg-white p-3 h-100">
            <div className="small fw-bold text-secondary">Assinaturas Vencidas</div>
            <div className="h3 fw-extrabold text-secondary mb-0">{data.metrics.subscription_expired}</div>
          </div>
        </div>
      </div>

      {/* Seção 15: Diagnóstico do Catálogo de Concursos, Fila IA, Duplicidades e Base Permanente */}
      {catalogDiag && (
        <div className="card card-premium bg-white p-4 mb-4 border-navy">
          <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 pb-3 mb-3 border-bottom">
            <div>
              <h2 className="h5 fw-extrabold text-navy d-flex align-items-center gap-2 mb-0">
                <Database className="w-5 h-5 text-gold-deep" />
                <span>Catálogo Centralizado, Fila de Processamento IA & Base Permanente de Questões</span>
              </h2>
              <small className="text-secondary">
                Monitoramento em tempo real de reutilização de editais duplicados (SHA-256 / Textual), tarefas de IA e questões preservadas
              </small>
            </div>
          </div>

          <div className="row row-cols-2 row-cols-md-4 g-3 mb-4">
            <div className="col">
              <div className="p-3 rounded-3 bg-cream border">
                <div className="small fw-bold text-secondary">Concursos no Catálogo</div>
                <div className="h4 fw-extrabold text-navy mb-0">
                  {catalogDiag.metrics.total_catalog_exams}
                </div>
                <div className="text-secondary" style={{ fontSize: "11px" }}>
                  Vínculos de alunos: {catalogDiag.metrics.total_student_exam_enrollments}
                </div>
              </div>
            </div>
            <div className="col">
              <div className="p-3 rounded-3 bg-cream border">
                <div className="small fw-bold text-emerald">Base Permanente de Questões</div>
                <div className="h4 fw-extrabold text-emerald mb-0">
                  {catalogDiag.metrics.total_permanent_questions}
                </div>
                <div className="text-secondary" style={{ fontSize: "11px" }}>
                  IA: {catalogDiag.metrics.ai_generated_questions} • Oficiais: {catalogDiag.metrics.official_exam_questions}
                </div>
              </div>
            </div>
            <div className="col">
              <div className="p-3 rounded-3 bg-cream border">
                <div className="small fw-bold text-navy">Editais Duplicados Reutilizados</div>
                <div className="h4 fw-extrabold text-navy mb-0">
                  {catalogDiag.metrics.duplicate_documents_reused}
                </div>
                <div className="text-secondary" style={{ fontSize: "11px" }}>
                  Economia de 100% de reprocessamento IA
                </div>
              </div>
            </div>
            <div className="col">
              <div className="p-3 rounded-3 bg-cream border">
                <div className="small fw-bold text-secondary">Tarefas de Processamento IA</div>
                <div className="h4 fw-extrabold text-navy mb-0">
                  {catalogDiag.metrics.total_processing_jobs}
                </div>
                <div className="text-danger fw-semibold" style={{ fontSize: "11px" }}>
                  Falhas: {catalogDiag.metrics.failed_jobs_count}
                </div>
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-12 col-lg-7">
              <h3 className="h6 fw-bold text-navy mb-2">
                Últimas Tarefas da Fila Persistente (`processing_jobs`)
              </h3>
              <div className="table-responsive" style={{ maxHeight: "260px" }}>
                <table className="table table-sm table-hover align-middle small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Status</th>
                      <th>SHA-256</th>
                      <th>Resolução / Duplicidade</th>
                      <th>Etapa Atual</th>
                      <th className="text-end">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {catalogDiag.recent_jobs.map((jb) => (
                      <tr key={jb.id}>
                        <td>
                          <span
                            className={`badge rounded-pill ${
                              jb.status === "COMPLETED"
                                ? "bg-emerald text-white"
                                : jb.status === "FAILED"
                                ? "bg-danger text-white"
                                : "bg-gold text-navy"
                            }`}
                          >
                            {jb.status} ({jb.progress_percent}%)
                          </span>
                        </td>
                        <td className="font-monospace">{jb.sha256_hash}</td>
                        <td>
                          {jb.is_duplicate_reused ? (
                            <span className="badge bg-navy text-gold">
                              Reutilizado ({jb.dedup_resolution})
                            </span>
                          ) : (
                            <span className="text-secondary">
                              {jb.dedup_resolution || "Pipeline Completo"}
                            </span>
                          )}
                        </td>
                        <td className="text-truncate" style={{ maxWidth: "220px" }}>
                          {jb.current_stage_message}
                        </td>
                        <td className="text-end">
                          {jb.status === "FAILED" && (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleRetryCatalogJob(jb.id)}
                              className="btn btn-sm btn-warning fw-bold py-0 px-2"
                            >
                              Reprocessar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <h3 className="h6 fw-bold text-navy mb-2 d-flex align-items-center gap-1.5">
                <Layers className="w-4 h-4 text-gold" />
                <span>Auditoria de Questões Recentes na Base Permanente</span>
              </h3>
              <div className="overflow-auto d-flex flex-column gap-2" style={{ maxHeight: "260px" }}>
                {catalogDiag.recent_questions.map((q) => (
                  <div key={q.id} className="p-2.5 rounded-3 bg-cream border small">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="badge bg-navy text-gold" style={{ fontSize: "10px" }}>
                        {q.is_ai_generated ? "GERADA POR IA" : "PROVA OFICIAL"} • Nível {q.difficulty_level}
                      </span>
                      <span className="text-secondary" style={{ fontSize: "10px" }}>
                        {q.official_exam_name}
                      </span>
                    </div>
                    <div className="text-navy fw-semibold" style={{ fontSize: "12px" }}>
                      {q.statement_preview}
                    </div>
                    <div className="text-secondary mt-1" style={{ fontSize: "10px" }}>
                      Fonte: {q.source_reference}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gestão de Usuários e Acessos */}
      <div className="card card-premium bg-white p-4 mb-4">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pb-3 mb-3 border-bottom">
          <div>
            <h2 className="h5 fw-extrabold text-navy d-flex align-items-center gap-2 mb-0">
              <Users className="w-5 h-5 text-forest" />
              <span>Gerenciamento de Usuários e Direitos de Acesso</span>
            </h2>
            <small className="text-secondary">
              Consulte início/vencimento em UTC, conceda dias de acesso manual ou revogue permissões
            </small>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadOverview(searchQuery);
            }}
            className="d-flex gap-2"
          >
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white">
                <Search className="w-4 h-4 text-secondary" />
              </span>
              <input
                type="text"
                placeholder="Buscar nome, e-mail ou CPF..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="form-control"
              />
            </div>
            <button type="submit" className="btn btn-sm btn-navy px-3">
              Filtrar
            </button>
          </form>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle small mb-0">
            <thead className="table-light">
              <tr>
                <th>Usuário / E-mail / CPF</th>
                <th>Perfil</th>
                <th>Estado Efetivo</th>
                <th>Início / Vencimento (UTC)</th>
                <th>Restante</th>
                <th className="text-end">Ações Administrativas</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="fw-bold text-navy">{u.full_name}</div>
                    <div className="text-secondary">{u.email}</div>
                    {u.cpf && <div className="font-monospace text-muted" style={{ fontSize: "11px" }}>CPF: {u.cpf}</div>}
                  </td>
                  <td>
                    <span className="badge bg-navy text-gold text-uppercase">{u.role}</span>
                  </td>
                  <td>
                    <span
                      className={`badge rounded-pill ${
                        u.has_access ? "bg-emerald text-white" : "bg-danger text-white"
                      }`}
                    >
                      {u.access_state}
                    </span>
                  </td>
                  <td>
                    <div>Início: {u.starts_at ? new Date(u.starts_at).toLocaleString("pt-BR") : "-"}</div>
                    <div>
                      Fim: {u.expires_at ? new Date(u.expires_at).toLocaleString("pt-BR") : "Permanente (Admin)"}
                    </div>
                  </td>
                  <td>
                    {u.days_remaining !== null && u.days_remaining !== undefined
                      ? `${u.days_remaining}d (${u.hours_remaining}h)`
                      : "Ilimitado"}
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex align-items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={grantDaysMap[u.id] || 30}
                        onChange={(e) =>
                          setGrantDaysMap({ ...grantDaysMap, [u.id]: Number(e.target.value) })
                        }
                        className="form-control form-control-sm text-center"
                        style={{ width: "68px" }}
                        title="Quantidade de dias a conceder"
                      />
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleGrantAccess(u.id)}
                        className="btn btn-sm btn-emerald"
                      >
                        Conceder Dias
                      </button>
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleRevokeAccess(u.id)}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Encerrar Acesso
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Configuração dos Planos Exibidos EXCLUSIVAMENTE na Homepage Pública */}
      <div className="row g-4">
        <div className="col-12 col-lg-7">
          <div className="card card-premium bg-white p-4 h-100">
            <h2 className="h5 fw-extrabold text-navy d-flex align-items-center gap-2 mb-1">
              <Settings className="w-5 h-5 text-gold-deep" />
              <span>Preços e Visibilidade dos Planos na Homepage Pública</span>
            </h2>
            <p className="small text-secondary mb-3">
              Estes valores aparecem <strong>somente na página pública inicial (`olivio.com.br`)</strong> com indicação &quot;EM BREVE&quot;. O checkout permanece travado em `false`.
            </p>

            <div className="d-flex flex-column gap-3">
              {data.plans.map((p) => (
                <div
                  key={p.code}
                  className="p-3 rounded-3 bg-cream border border-navy d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3"
                >
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="fw-extrabold text-navy">{p.name}</span>
                      <span className="badge bg-navy text-gold">{p.duration_months} meses</span>
                      <span
                        className={`badge ${
                          p.is_active ? "bg-emerald text-white" : "bg-secondary text-white"
                        }`}
                      >
                        {p.is_active ? "Visível na Homepage" : "Oculto"}
                      </span>
                    </div>
                    <div className="small text-secondary mt-1">
                      Atual: <strong>{p.price_formatted}</strong> (Equiv. {p.monthly_equivalent_formatted}/mês) • Checkout: Desativado
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2">
                    <div className="input-group input-group-sm" style={{ width: "135px" }}>
                      <span className="input-group-text">R$</span>
                      <input
                        type="text"
                        value={planPriceMap[p.code] || ""}
                        onChange={(e) =>
                          setPlanPriceMap({ ...planPriceMap, [p.code]: e.target.value })
                        }
                        className="form-control fw-bold"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleUpdatePlan(p.code, p.is_active)}
                      className="btn btn-sm btn-navy"
                    >
                      Salvar Preço
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleUpdatePlan(p.code, !p.is_active)}
                      className="btn btn-sm btn-outline-secondary"
                    >
                      {p.is_active ? "Ocultar" : "Exibir"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Histórico de Eventos e Auditoria */}
        <div className="col-12 col-lg-5">
          <div className="card card-premium bg-white p-4 h-100">
            <h2 className="h5 fw-extrabold text-navy d-flex align-items-center gap-2 mb-1">
              <Clock className="w-5 h-5 text-forest" />
              <span>Log de Eventos & Auditoria (Trial / Cron / Admin)</span>
            </h2>
            <p className="small text-secondary mb-3">
              Últimos eventos registrados em `subscription_events`
            </p>

            <div className="overflow-auto d-flex flex-column gap-2" style={{ maxHeight: "310px" }}>
              {data.recent_events.map((ev) => (
                <div key={ev.id} className="p-2.5 rounded-3 bg-cream border small">
                  <div className="d-flex justify-content-between fw-bold text-navy">
                    <span>{ev.event_type}</span>
                    <span className="text-secondary" style={{ fontSize: "11px" }}>
                      {new Date(ev.created_at).toLocaleString("pt-BR")}
                    </span>
                  </div>
                  <div className="font-monospace text-secondary mt-1" style={{ fontSize: "11px" }}>
                    {JSON.stringify(ev.metadata)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
