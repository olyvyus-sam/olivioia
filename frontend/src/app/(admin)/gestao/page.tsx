"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Database,
  FileText,
  MessageSquareWarning,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";
import { MaintenanceControlCenter } from "@/components/admin/maintenance-control-center";
import { ExecutiveEssentialOverview } from "@/components/admin/executive-essential-overview";
import { PriorityActionsPanel } from "@/components/admin/priority-actions-panel";

interface ExecutiveSummary {
  funnel?: Record<string, number | null>;
  admin_user: { id: string; full_name: string; email: string };
  environment: string;
  users: {
    total: number;
    active: number;
    inactive?: number;
    admins_active?: number;
    courtesy_active?: number;
    other_active?: number;
    new_7d: number;
    new_30d: number;
    trial_active: number;
    trial_expired: number;
    paid_active: number;
    conversion_rate_pct: number;
  };
  engagement: {
    total_questions: number;
    attempts_today: number;
    attempts_30d: number;
    simulated_completed: number;
    essays_evaluated: number;
    vade_mecum_norms: number;
  };
  operations: {
    open_feedbacks: number;
    pending_review_questions: number;
    pix_confirmed_count: number | null;
    pix_confirmed_brl: number | null;
    pix_data_status?: string;
    pix_error_detail?: string | null;
  };
  recent_users: Array<{
    id: string;
    full_name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: string | null;
  }>;
}

interface HealthResponse {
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

export default function GestaoOverviewPage() {
  const [summary, setSummary] = useState<ExecutiveSummary | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumData, healthRes] = await Promise.all([
        fetchAdminApi<ExecutiveSummary>("/admin/executive-summary"),
        fetch("/api/v1/health").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      setSummary(sumData);
      if (healthRes) setHealth(healthRes);
    } catch (err: any) {
      setError(err?.message || "Erro ao carregar visão executiva.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading && !summary) {
    return (
      <div className="rounded-4 p-5 text-center shadow-sm" style={surfaceCard}>
        <RefreshCw className="w-8 h-8 text-gold animate-spin mx-auto mb-3" />
        <p className="fw-semibold mb-0">Consolidando indicadores executivos da plataforma...</p>
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-4 pb-5">
      {/* Banner Executivo */}
      <section
        className="rounded-4 p-4 p-md-5 shadow-sm"
        style={{
          backgroundColor: "var(--navy)",
          color: "#F4F1E8",
          border: "1px solid rgba(214, 180, 106, 0.35)",
        }}
      >
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <span
              className="badge rounded-pill px-3 py-1.5 fw-bold mb-2"
              style={{ backgroundColor: "rgba(23, 77, 58, 0.9)", color: "#DFC079", fontSize: "0.78rem" }}
            >
              Painel Gerencial Completo • Moy IA
            </span>
            <h1 className="h2 fw-extrabold mb-1" style={{ color: "#F4F1E8" }}>
              Visão Geral Executiva
            </h1>
            <p className="mb-0" style={{ fontSize: "0.975rem", color: "rgba(244, 241, 232, 0.82)" }}>
              Acompanhe base de alunos, conversão Trial → Pago, consumo pedagógico, saúde da infraestrutura e pendências operacionais em tempo real.
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="btn btn-gold px-4 py-2 fw-bold d-inline-flex align-items-center gap-2 flex-shrink-0"
            style={{ minHeight: "44px" }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Atualizar Painel
          </button>
        </div>
      </section>

      {error && (
        <div className="alert alert-danger rounded-3 mb-0">{error}</div>
      )}

      {summary && (
        <>
          {summary.funnel && Object.keys(summary.funnel).length > 0 && <section className="rounded-4 p-4 mb-4" style={surfaceCard}>
            <h2 className="h5">Jornada de experimentação e assinaturas</h2>
            <p>Eventos públicos por sessão consentida. Conversões pela primeira contratação confirmada após o início do teste. Valores financeiros com registro de conciliação.</p>
            <dl className="row">{Object.entries(summary.funnel).map(([key,value]) => <div key={key} className="col-12 col-md-4"><dt>{key}</dt><dd>{value ?? "Sem dados"}</dd></div>)}</dl>
          </section>}
          <section className="row g-3">
            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCard}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <Users className="w-4 h-4 text-gold" />
                  <span>Base de Usuários</span>
                </div>
                <div className="fw-extrabold mb-1" style={{ fontSize: "1.75rem" }}>
                  {summary.users.total.toLocaleString("pt-BR")}
                </div>
                <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                  +{summary.users.new_7d} nos últimos 7d • {summary.users.active} ativos
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCard}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <TrendingUp className="w-4 h-4 text-emerald" />
                  <span>Trials &amp; Conversão</span>
                </div>
                <div className="fw-extrabold mb-1" style={{ fontSize: "1.75rem" }}>
                  {summary.users.conversion_rate_pct}%
                </div>
                <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                  {summary.users.paid_active} pagos • {summary.users.trial_active} trial • {summary.users.trial_expired} exp.
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCard}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <CreditCard className="w-4 h-4 text-gold" />
                  <span>Receita PIX Confirmada</span>
                </div>
                <div className="fw-extrabold mb-1" style={{ fontSize: "1.75rem" }}>
                  {summary.operations.pix_confirmed_brl !== null
                    ? `R$ ${summary.operations.pix_confirmed_brl.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                    : "Indisponível"}
                </div>
                <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                  {summary.operations.pix_confirmed_count !== null
                    ? `${summary.operations.pix_confirmed_count} pagamentos PIX confirmados`
                    : (summary.operations.pix_error_detail || "Erro de consulta SQL")}
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCard}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
                  <BookOpen className="w-4 h-4 text-emerald" />
                  <span>Questões Resolvidas</span>
                </div>
                <div className="fw-extrabold mb-1" style={{ fontSize: "1.75rem" }}>
                  {summary.engagement.attempts_30d.toLocaleString("pt-BR")}
                </div>
                <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                  {summary.engagement.attempts_today} hoje • {summary.engagement.simulated_completed} simulados
                </div>
              </div>
            </div>
          </section>

          {/* Acervo + Alertas Operacionais + Saúde dos Serviços */}
          <div className="row g-4">
            {/* Saúde dos 6 Serviços */}
            <div className="col-12 col-lg-5">
              <div className="rounded-4 p-4 shadow-sm h-100" style={surfaceCard}>
                <div className="d-flex justify-content-between align-items-center mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <h2 className="h6 fw-extrabold mb-0 d-flex align-items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald" />
                    Infraestrutura em Tempo Real
                  </h2>
                  <Link href="/gestao/auditoria" className="small fw-semibold text-decoration-none">
                    Detalhes <ArrowRight className="w-3.5 h-3.5 d-inline" />
                  </Link>
                </div>

                <div className="row g-2.5 mb-3">
                  {Object.entries(health?.services || {}).map(([svc, st]) => {
                    const ok = st === "healthy";
                    return (
                      <div key={svc} className="col-6">
                        <div className="rounded-3 p-2.5 d-flex justify-content-between align-items-center" style={subtleBlock}>
                          <span className="fw-bold text-uppercase" style={{ fontSize: "0.8rem" }}>{svc}</span>
                          <span className={`badge rounded-pill ${ok ? "bg-success" : "bg-danger"}`}>
                            {st}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-3 p-3 d-flex flex-column gap-2" style={subtleBlock}>
                  <div className="d-flex justify-content-between" style={{ fontSize: "0.875rem" }}>
                    <span style={{ color: "var(--muted-text)" }}>Ambiente FastAPI:</span>
                    <strong className={summary.environment === "development" ? "text-warning-emphasis" : "text-emerald"}>
                      {summary.environment}
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between" style={{ fontSize: "0.875rem" }}>
                    <span style={{ color: "var(--muted-text)" }}>Acervo de Questões:</span>
                    <strong>{summary.engagement.total_questions.toLocaleString("pt-BR")}</strong>
                  </div>
                  <div className="d-flex justify-content-between" style={{ fontSize: "0.875rem" }}>
                    <span style={{ color: "var(--muted-text)" }}>Redações Corrigidas IA:</span>
                    <strong>{summary.engagement.essays_evaluated.toLocaleString("pt-BR")}</strong>
                  </div>
                  <div className="d-flex justify-content-between" style={{ fontSize: "0.875rem" }}>
                    <span style={{ color: "var(--muted-text)" }}>Normas no Vade Mecum:</span>
                    <strong>{summary.engagement.vade_mecum_norms}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Pendências Operacionais & Atalhos */}
            <div className="col-12 col-lg-7">
              <div className="rounded-4 p-4 shadow-sm h-100 d-flex flex-column justify-content-between" style={surfaceCard}>
                <div>
                  <h2 className="h6 fw-extrabold mb-3 pb-2 d-flex align-items-center gap-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <ShieldCheck className="w-4 h-4 text-gold" />
                    Ações &amp; Pendências Operacionais
                  </h2>

                  <div className="row g-3 mb-4">
                    <div className="col-12 col-sm-6">
                      <Link href="/gestao/feedbacks" className="text-decoration-none d-block rounded-4 p-3 h-100" style={subtleBlock}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <MessageSquareWarning className="w-5 h-5 text-warning" />
                          <span className="badge rounded-pill bg-navy text-gold">{summary.operations.open_feedbacks}</span>
                        </div>
                        <div className="fw-bold" style={{ fontSize: "0.95rem", color: "var(--charcoal)" }}>
                          Relatos de Estudantes
                        </div>
                        <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                          Triagem de bugs e sugestões enviadas
                        </div>
                      </Link>
                    </div>

                    <div className="col-12 col-sm-6">
                      <Link href="/gestao/bancas" className="text-decoration-none d-block rounded-4 p-3 h-100" style={subtleBlock}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <Database className="w-5 h-5 text-emerald" />
                          <span className="badge rounded-pill bg-navy text-gold">{summary.operations.pending_review_questions}</span>
                        </div>
                        <div className="fw-bold" style={{ fontSize: "0.95rem", color: "var(--charcoal)" }}>
                          Curadoria BancaDNA
                        </div>
                        <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                          Questões aguardando revisão e perfis
                        </div>
                      </Link>
                    </div>

                    <div className="col-12 col-sm-6">
                      <Link href="/gestao/usuarios" className="text-decoration-none d-block rounded-4 p-3 h-100" style={subtleBlock}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <Users className="w-5 h-5 text-gold" />
                          <span className="badge rounded-pill bg-emerald text-white">{summary.users.total}</span>
                        </div>
                        <div className="fw-bold" style={{ fontSize: "0.95rem", color: "var(--charcoal)" }}>
                          Usuários &amp; Concessões
                        </div>
                        <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                          Gerenciar trials, papéis e acessos
                        </div>
                      </Link>
                    </div>

                    <div className="col-12 col-sm-6">
                      <Link href="/gestao/catalogo" className="text-decoration-none d-block rounded-4 p-3 h-100" style={subtleBlock}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <FileText className="w-5 h-5 text-gold" />
                          <ArrowRight className="w-4 h-4" />
                        </div>
                        <div className="fw-bold" style={{ fontSize: "0.95rem", color: "var(--charcoal)" }}>
                          Catálogo &amp; Editais
                        </div>
                        <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                          Fusão de duplicidades e fila de PDFs
                        </div>
                      </Link>
                    </div>
                  </div>
                </div>

                {summary.environment === "development" && (
                  <div className="rounded-3 p-3 d-flex align-items-start gap-2.5" style={{ backgroundColor: "rgba(214, 180, 106, 0.16)", border: "1px solid var(--gold)" }}>
                    <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                    <div style={{ fontSize: "0.85rem" }}>
                      <strong>Aviso de Ambiente:</strong> O back-end está com <code>ENVIRONMENT=development</code>. Em produção final, altere para <code>production</code> no <code>.env</code>.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Últimos Usuários Cadastrados */}
          <section className="rounded-4 p-4 shadow-sm mb-4" style={surfaceCard}>
            <h2 className="h6 fw-extrabold mb-2">Conciliação Exata da Base de Usuários Ativos</h2>
            <p className="text-muted small mb-3">
              Fonte única de verdade (elimina divergências entre contas ativas e entitlements):
            </p>
            <div className="d-flex flex-wrap gap-2 small">
              <span className="badge text-bg-primary">Ativos totais: {summary.users.active}</span>
              <span className="badge text-bg-success">Pagantes: {summary.users.paid_active}</span>
              <span className="badge text-bg-info">Trial ativo: {summary.users.trial_active}</span>
              <span className="badge text-bg-warning">Trial expirado: {summary.users.trial_expired}</span>
              <span className="badge text-bg-secondary">Cortesia (Admin): {summary.users.courtesy_active ?? 0}</span>
              <span className="badge text-bg-dark">Administradores: {summary.users.admins_active ?? 0}</span>
              <span className="badge text-bg-light border text-dark">Outros ativos: {summary.users.other_active ?? 0}</span>
              <span className="badge text-bg-light border text-muted">Inativos: {summary.users.inactive ?? 0}</span>
            </div>
            {summary.operations.pix_data_status === "error" && (
              <div className="alert alert-warning mt-3 mb-0 py-2 small">
                <strong>Aviso de integridade:</strong> {summary.operations.pix_error_detail || "Falha ao consultar receita PIX (não exibido como zero)."}
              </div>
            )}
          </section>

          <MaintenanceControlCenter compact={true} />

          <ExecutiveEssentialOverview />

          <PriorityActionsPanel />

          <section className="rounded-4 p-4 shadow-sm" style={surfaceCard}>
            <div className="d-flex justify-content-between align-items-center mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <h2 className="h6 fw-extrabold mb-0">Últimos Cadastros</h2>
              <Link href="/gestao/usuarios" className="btn btn-sm btn-navy px-3" style={{ color: "#DFC079" }}>
                Gerenciar Todos
              </Link>
            </div>
            <div className="table-responsive">
              <table className="table align-middle mb-0" style={{ fontSize: "0.925rem" }}>
                <thead>
                  <tr style={{ color: "var(--muted-text)", fontSize: "0.825rem" }}>
                    <th className="py-2.5">Nome</th>
                    <th className="py-2.5">E-mail</th>
                    <th className="py-2.5">Papel</th>
                    <th className="py-2.5">Status</th>
                    <th className="py-2.5">Cadastro</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recent_users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 fw-bold">{u.full_name}</td>
                      <td className="py-2.5" style={{ color: "var(--muted-text)" }}>{u.email}</td>
                      <td className="py-2.5">
                        <span className="badge rounded-pill" style={subtleBlock}>{u.role}</span>
                      </td>
                      <td className="py-2.5">
                        <span className={`badge rounded-pill ${u.is_active ? "bg-success" : "bg-danger"}`}>
                          {u.is_active ? "Ativo" : "Desativado"}
                        </span>
                      </td>
                      <td className="py-2.5" style={{ color: "var(--muted-text)" }}>
                        {u.created_at ? new Date(u.created_at).toLocaleString("pt-BR") : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
