"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  GatewayProviderDashboard,
  getAdminGatewayAuditLogs,
  getAdminQuestionProviders,
  purgeAdminProviderCache,
  testAdminProviderConnection,
  updateAdminProviderConfig,
} from "@/lib/question-gateway-api";

export function QuestionProvidersPanel() {
  const [provider, setProvider] = useState<GatewayProviderDashboard | null>(null);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [provRes, logsRes] = await Promise.all([
        getAdminQuestionProviders(),
        getAdminGatewayAuditLogs("api_das_questoes", 20),
      ]);
      setProvider(provRes.providers?.[0] || null);
      setAuditLogs((logsRes as { items?: Array<Record<string, unknown>> })?.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Falha ao carregar telemetria do provedor.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleTestConnection = async () => {
    if (!provider) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await testAdminProviderConnection(provider.provider_code);
      setActionMsg(`Teste de conexão: ${(res as { status?: string; message?: string }).status} — ${(res as { message?: string }).message}`);
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Falha ao testar conexão.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async () => {
    if (!provider) return;
    setBusy(true);
    setActionMsg(null);
    try {
      await updateAdminProviderConfig(provider.provider_code, { is_enabled: !provider.is_enabled });
      setActionMsg(`Provedor ${!provider.is_enabled ? "ativado" : "desativado"} com sucesso.`);
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Falha ao alterar estado do provedor.");
    } finally {
      setBusy(false);
    }
  };

  const handlePurgeExpired = async () => {
    if (!provider) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await purgeAdminProviderCache(provider.provider_code, "expired_only");
      setActionMsg(`Limpeza executada: ${(res as { purged_count?: number }).purged_count ?? 0} itens expirados removidos.`);
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Falha ao limpar cache expirado.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Carregando Provedores de Questões (MOY Question Gateway)...</div>;
  }

  if (error) {
    return (
      <div className="p-6 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm">
        <strong>Erro real ao consultar backend:</strong> {error}
      </div>
    );
  }

  if (!provider) {
    return <div className="p-6 text-sm text-slate-600">Nenhum provedor configurado.</div>;
  }

  const official = provider.quotas.official_provider_headers;
  const local = provider.quotas.local_ledger_estimate;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Acervo &amp; Conhecimento → Provedores de Questões
          </p>
          <h1 className="text-xl font-bold text-slate-900">
            {provider.display_name} — Plano {provider.plan_name}
          </h1>
          <p className="text-xs text-slate-500">
            Custo contratado: R$ {provider.financial.contracted_monthly_brl.toFixed(2)}/mês (R${" "}
            {provider.financial.contracted_annual_brl.toFixed(2)}/ano) · Ciclo {provider.quotas.cycle_key}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleTestConnection}
            className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            Testar Conexão (0 questões)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handlePurgeExpired}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Limpar Cache Expirado
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleToggleEnabled}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
              provider.is_enabled ? "bg-amber-600 hover:bg-amber-700" : "bg-slate-700 hover:bg-slate-800"
            }`}
          >
            {provider.is_enabled ? "Desativar Provedor" : "Ativar Provedor"}
          </button>
        </div>
      </div>

      {provider.contractual_status && (
        <div
          data-testid="contractual-status-card"
          className={`rounded-xl border p-4 text-sm space-y-1 ${
            provider.contractual_status.has_unexpected_alteration
              ? "border-amber-400 bg-amber-50 text-amber-950"
              : provider.contractual_status.is_trial_period
              ? "border-sky-300 bg-sky-50 text-sky-950"
              : "border-emerald-300 bg-emerald-50 text-emerald-950"
          }`}
        >
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs md:text-sm">
            <span>Fornecedor: <strong>{provider.display_name}</strong></span>
            <span>Plano contratado: <strong>{provider.contractual_status.contracted_plan}</strong></span>
            <span>Plano atualmente ativo: <strong>{provider.contractual_status.official_recognized_plan || "Não sincronizado"}</strong></span>
            <span>Situação: <strong>{provider.contractual_status.situation}</strong></span>
            <span>Mensalidade contratada: <strong>R$ {provider.financial.contracted_monthly_brl.toFixed(2)}</strong></span>
          </div>
          <p className="text-xs opacity-90">
            Data prevista de ativação: <strong>{provider.contractual_status.expected_activation_date || "Após período experimental de 7 dias (sem data exata fornecida pela API)"}</strong> · Última sincronização:{" "}
            <strong>{provider.contractual_status.last_synced_at || "Aguardando primeira chamada"}</strong>
          </p>
        </div>
      )}

      {actionMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          {actionMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Credencial ({provider.credential.env_var})</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {provider.credential.configured ? `Configurada (${provider.credential.masked_preview})` : "Não configurada"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Conexão: <strong>{provider.connection.status}</strong> · Plano API:{" "}
            <strong>{official.plan || "Não sincronizado"}</strong>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Requisições (Contrato: 50.000/mês)</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {official.requests_remaining !== null
              ? `${official.requests_remaining.toLocaleString("pt-BR")} restantes (oficial)`
              : `${local.requests_used.toLocaleString("pt-BR")} no Gateway`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Header fornecedor:{" "}
            {official.requests_limit !== null ? `${official.requests_limit}` : "Não disponibilizado"} · Teto provisório:{" "}
            {local.requests_used}/{provider.quotas.homologation_safety_budget.max_requests}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Questões — Mensal &amp; Diário</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {official.questions_remaining !== null && official.questions_limit !== null
              ? `${official.questions_remaining.toLocaleString("pt-BR")} / ${official.questions_limit.toLocaleString("pt-BR")} (mês)`
              : `${local.questions_delivered.toLocaleString("pt-BR")} entregues (local)`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Diário:{" "}
            {official.daily_questions_remaining !== null && official.daily_questions_remaining !== undefined
              ? `${official.daily_questions_remaining}/${official.daily_questions_limit} restantes`
              : "Não disponibilizado"}{" "}
            · Fora Gateway: {provider.quotas.reconciliation?.external_untracked_questions ?? "—"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Cache Técnico (TTL máx. {provider.cache_lifecycle.max_ttl_days}d)</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {provider.cache_lifecycle.valid_active} válidas · {provider.cache_lifecycle.expired_pending_purge} expiradas
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Licença: <strong>{provider.license.compliant ? "Conforme" : "Ação necessária"}</strong> · Quarentena:{" "}
            {provider.cache_lifecycle.quarantined}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-1.5">
          <h2 className="text-sm font-semibold text-slate-900">Observabilidade &amp; Financeiro (Honestidade de Dados)</h2>
          <p>
            Latência média:{" "}
            <strong>
              {provider.observability.avg_latency_ms !== null ? `${provider.observability.avg_latency_ms} ms` : "Sem amostras"}
            </strong>{" "}
            · Taxa de sucesso:{" "}
            <strong>
              {provider.observability.success_rate_pct !== null ? `${provider.observability.success_rate_pct}%` : "Sem amostras"}
            </strong>
          </p>
          <p>
            Despesa prevista: <strong>R$ {provider.financial.projected_cycle_expense_brl.toFixed(2)}</strong> · Despesa paga:{" "}
            <strong>
              {provider.financial.payment_recorded && provider.financial.paid_cycle_expense_brl !== null
                ? `R$ ${provider.financial.paid_cycle_expense_brl.toFixed(2)}`
                : "Não registrada (sem comprovante vinculado)"}
            </strong>
          </p>
          <p>
            Questões autorais registradas na MOY: <strong>{provider.governance.authorial_registered_count}</strong> ·
            Mapeamentos SSOT: <strong>{provider.governance.taxonomy_mappings_count}</strong> · Contestações abertas:{" "}
            <strong>{provider.governance.contestations_open_count}</strong>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-1.5">
          <h2 className="text-sm font-semibold text-slate-900">Conformidade da Licença (Cláusulas 1–7)</h2>
          <p>Uso comercial: <strong>Permitido</strong> · Processamento IA para usuário final: <strong>Permitido</strong></p>
          <p>Treinamento/fine-tuning: <strong>Bloqueado</strong> · Embeddings permanentes: <strong>Bloqueado</strong> · Exportação: <strong>Bloqueado</strong></p>
          <p>
            Documento oficial:{" "}
            <a href={provider.license.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline">
              {provider.license.url}
            </a>
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Auditoria Recente de Chamadas (Sanitizada)</h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">Nenhuma chamada registrada ainda neste ambiente.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Endpoint</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Latência</th>
                  <th className="py-2 pr-3">Req / Q</th>
                  <th className="py-2 pr-3">Origem</th>
                  <th className="py-2">Erro / Cache</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log, i) => (
                  <tr key={String(log.id || i)} className="border-b border-slate-100">
                    <td className="py-1.5 pr-3 font-mono">{String(log.endpoint || "")}</td>
                    <td className="py-1.5 pr-3">{String(log.http_status ?? "—")}</td>
                    <td className="py-1.5 pr-3">{String(log.latency_ms ?? 0)} ms</td>
                    <td className="py-1.5 pr-3">
                      {String(log.requests_charged ?? 0)} / {String(log.questions_charged ?? 0)}
                    </td>
                    <td className="py-1.5 pr-3">{String(log.feature_origin || "")}</td>
                    <td className="py-1.5">
                      {log.cache_hit ? "cache_hit" : String(log.error_code || "ok")}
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
