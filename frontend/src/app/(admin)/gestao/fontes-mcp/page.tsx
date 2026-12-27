"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  Play,
  Power,
  Radar,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface ProviderItem {
  id: string;
  provider_code: string;
  display_name: string;
  category: string;
  classification_label: string;
  endpoint_url: string;
  protocol_version?: string | null;
  priority: number;
  status: string;
  is_enabled: boolean;
  authorization_status: string;
  terms_summary?: string | null;
  cache_ttl_seconds: number;
  rate_limit_per_min: number;
  discovered_tools: Array<{ name: string; description?: string }>;
  allowed_tools: string[];
  last_checked_at?: string | null;
  last_query_at?: string | null;
  last_response_summary?: string | null;
  last_latency_ms?: number | null;
  success_count: number;
  error_count: number;
  success_rate_pct?: number | null;
  circuit_state: string;
}

interface GatewayMetrics {
  total_requests: number;
  cache_hits: number;
  cache_hit_rate_pct: number;
  error_requests: number;
  error_rate_pct: number;
  avg_latency_ms?: number | null;
  providers_registered: number;
  contests_discovered: number;
  contests_with_official_url: number;
  contests_officially_verified: number;
  contests_with_document_gaps: number;
  rectifications_detected: number;
  past_exam_references_located: number;
  student_watchlist_links: number;
  by_tool: Array<{ provider_code: string; tool_name: string; calls: number; avg_latency_ms?: number | null }>;
}

interface AuditLogItem {
  id: string;
  provider_code: string;
  tool_name: string;
  action_type: string;
  status: string;
  http_status?: number | null;
  latency_ms?: number | null;
  result_count: number;
  total_found?: number | null;
  cache_hit: boolean;
  error_code?: string | null;
  error_message?: string | null;
  created_at?: string | null;
}

export default function FontesMcpControlCenterPage() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [metrics, setMetrics] = useState<GatewayMetrics | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [testToolName, setTestToolName] = useState("listar_concursos");
  const [testTerm, setTestTerm] = useState("UFRN");
  const [toolTestOutput, setToolTestOutput] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [overview, logsRes] = await Promise.all([
        fetchAdminApi<any>("/moy-mcp/admin/overview"),
        fetchAdminApi<any>("/moy-mcp/admin/audit-logs?limit=25"),
      ]);
      setProviders(overview?.providers || []);
      setMetrics(overview?.metrics || null);
      setAuditLogs(logsRes?.logs || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao carregar painel do MOY MCP Intelligence Gateway.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTestConnection = async (providerCode: string) => {
    setBusyAction(`test:${providerCode}`);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchAdminApi<any>(`/moy-mcp/admin/providers/${providerCode}/test`, { method: "POST" });
      setActionMsg(
        `Conexão validada para ${providerCode}: protocolo ${res.protocol_version || "ok"} em ${res.latency_ms ?? "-"} ms.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Falha ao testar conexão de ${providerCode}.`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDiscoverTools = async (providerCode: string) => {
    setBusyAction(`discover:${providerCode}`);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchAdminApi<any>(`/moy-mcp/admin/providers/${providerCode}/discover-tools`, { method: "POST" });
      setActionMsg(
        `Descoberta concluída (${providerCode}): ${res.tools_discovered_count ?? 0} ferramenta(s) descoberta(s); schema drift = ${String(res.schema_drift_detected)}.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Falha na descoberta de ferramentas.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleProvider = async (prov: ProviderItem) => {
    setBusyAction(`toggle:${prov.provider_code}`);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      await fetchAdminApi<any>(`/moy-mcp/admin/providers/${prov.provider_code}/toggle`, {
        method: "PATCH",
        body: JSON.stringify({
          is_enabled: !prov.is_enabled,
          reason: `Alteração administrativa via Control Center /gestao/fontes-mcp`,
        }),
      });
      setActionMsg(`Provedor ${prov.display_name} ${!prov.is_enabled ? "ativado" : "desativado"} com auditoria.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao alternar status do provedor.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunToolTest = async () => {
    setBusyAction("run_tool");
    setErrorMsg(null);
    setToolTestOutput(null);
    try {
      let args: Record<string, unknown> = {};
      if (testToolName === "listar_concursos") args = { regiao: "nordeste", professores: true };
      else if (testToolName === "pesquisar_concursos") args = { termo: testTerm || "UFRN" };
      else if (testToolName === "buscar_por_cargo") args = { cargo: testTerm || "professor", uf: "rn" };
      else if (testToolName === "buscar_por_cidade") args = { uf: "pb", cidade: testTerm || "João Pessoa" };
      else if (testToolName === "pesquisar_provas") args = { termo: testTerm || "UFRN" };

      const res = await fetchAdminApi<any>("/moy-mcp/admin/providers/pci_concursos/test-tool", {
        method: "POST",
        body: JSON.stringify({ tool_name: testToolName, arguments: args, bypass_cache: true }),
      });
      setToolTestOutput(
        `OK (${testToolName}) • ${res.returned_count} retornado(s) de ${res.total_found} encontrado(s) em ${res.latency_ms} ms` +
          (res.coverage_gap ? ` • ${res.coverage_gap}` : "")
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Falha ao executar ferramenta de homologação.");
    } finally {
      setBusyAction(null);
    }
  };

  const handlePurgeCache = async () => {
    setBusyAction("purge");
    setErrorMsg(null);
    try {
      const res = await fetchAdminApi<any>("/moy-mcp/admin/cache/purge", { method: "POST" });
      setActionMsg(
        `Cache expurgado: ${res.memory_cache_purged} entrada(s) em memória e ${res.expired_db_metadata_purged} metadado(s) expirado(s).`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao expurgar cache.");
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#082446] text-[#F4F1E8] px-3 py-1 text-xs font-semibold mb-2">
            <Radar className="w-3.5 h-3.5 text-[#EA731A]" />
            MOY MCP INTELLIGENCE GATEWAY • INFRAESTRUTURA INDEPENDENTE
          </div>
          <h1 className="text-2xl font-bold text-[#082446]">
            Fontes de Informação e Integrações MCP
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Orquestração auditada: PCI Concursos (Descoberta Primária) → Fontes Oficiais (Validação Documental) → API das Questões (Question Gateway).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handlePurgeCache}
            disabled={busyAction === "purge"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Trash2 className="w-4 h-4" />
            Expurgar Cache
          </button>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA731A] hover:bg-[#d66412] px-4 py-2 text-xs font-semibold text-white"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Atualizar Métricas
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {actionMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {/* Indicadores agregados reais */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Consultas MCP Totais", value: metrics.total_requests, sub: `Cache hit: ${metrics.cache_hit_rate_pct}%` },
            { label: "Concursos Descobertos", value: metrics.contests_discovered, sub: `Verificados: ${metrics.contests_officially_verified}` },
            { label: "Lacunas Documentais", value: metrics.contests_with_document_gaps, sub: `Retificações: ${metrics.rectifications_detected}` },
            { label: "Provas Localizadas", value: metrics.past_exam_references_located, sub: `Latência média: ${metrics.avg_latency_ms ?? "-"} ms` },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{kpi.label}</p>
              <p className="text-2xl font-bold text-[#082446] mt-1">{kpi.value}</p>
              <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* Registro Central de Provedores */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-[#082446] flex items-center gap-2">
          <Database className="w-5 h-5 text-[#EA731A]" />
          Registro Central de Provedores
        </h2>

        <div className="grid grid-cols-1 gap-4">
          {providers.map((prov) => (
            <div key={prov.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="rounded-full bg-[#082446] text-white px-2.5 py-0.5 text-[11px] font-bold">
                      {prov.classification_label}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        prov.is_enabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {prov.is_enabled ? prov.status.toUpperCase() : "DESATIVADO"}
                    </span>
                    <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[11px] font-semibold">
                      Circuit Breaker: {prov.circuit_state}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#082446]">{prov.display_name}</h3>
                  <p className="text-xs font-mono text-slate-600 mt-0.5">{prov.endpoint_url}</p>
                  {prov.terms_summary && <p className="text-xs text-slate-600 mt-2 max-w-3xl">{prov.terms_summary}</p>}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleTestConnection(prov.provider_code)}
                    disabled={busyAction === `test:${prov.provider_code}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#082446] hover:bg-[#0d3463] text-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    Testar Conexão
                  </button>
                  {prov.provider_code === "pci_concursos" && (
                    <button
                      type="button"
                      onClick={() => handleDiscoverTools(prov.provider_code)}
                      disabled={busyAction === `discover:${prov.provider_code}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#082446]/25 bg-[#F4F1E8] hover:bg-[#eae4d4] text-[#082446] px-3 py-1.5 text-xs font-semibold"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      Descobrir Ferramentas
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleProvider(prov)}
                    disabled={busyAction === `toggle:${prov.provider_code}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-semibold"
                  >
                    <Power className="w-3.5 h-3.5" />
                    {prov.is_enabled ? "Desativar" : "Ativar"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
                <div>
                  <span className="text-slate-400 block">Autorização</span>
                  <strong className="text-[#082446]">{prov.authorization_status}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Protocolo</span>
                  <strong className="text-[#082446]">{prov.protocol_version || "-"}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Latência / Taxa Sucesso</span>
                  <strong className="text-[#082446]">
                    {prov.last_latency_ms ?? "-"} ms • {prov.success_rate_pct ?? "-"}%
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Sucessos / Erros</span>
                  <strong className="text-[#082446]">{prov.success_count} / {prov.error_count}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Allowlist de Ferramentas</span>
                  <strong className="text-[#082446]">{prov.allowed_tools.length} autorizada(s)</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Console de Homologação de Ferramentas Autorizadas da PCI */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-[#082446] flex items-center gap-2 mb-3">
          <ShieldCheck className="w-5 h-5 text-[#EA731A]" />
          Testar Ferramenta Autorizada (PCI Concursos)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <select
              value={testToolName}
              onChange={(e) => setTestToolName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#082446]"
            >
              <option value="listar_concursos">listar_concursos (Nordeste / Professores)</option>
              <option value="pesquisar_concursos">pesquisar_concursos (Termo)</option>
              <option value="buscar_por_cargo">buscar_por_cargo (Cargo + RN)</option>
              <option value="buscar_por_cidade">buscar_por_cidade (Cidade + PB)</option>
              <option value="pesquisar_provas">pesquisar_provas (Provas Anteriores)</option>
            </select>
          </div>
          <div className="md:col-span-5">
            <input
              value={testTerm}
              onChange={(e) => setTestTerm(e.target.value)}
              placeholder="Termo / Cargo / Cidade (ex: UFRN, professor, João Pessoa)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#082446]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="button"
              onClick={handleRunToolTest}
              disabled={busyAction === "run_tool"}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EA731A] hover:bg-[#d66412] text-white px-4 py-2 text-sm font-semibold"
            >
              <Play className="w-4 h-4" />
              Executar Teste
            </button>
          </div>
        </div>
        {toolTestOutput && (
          <div className="mt-3 rounded-lg bg-[#F4F1E8] border border-[#082446]/15 px-3.5 py-2.5 text-xs font-mono text-[#082446]">
            {toolTestOutput}
          </div>
        )}
      </div>

      {/* Trilha de Auditoria */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <h2 className="text-base font-bold text-[#082446] mb-3">Auditoria de Chamadas MCP</h2>
        {auditLogs.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma chamada auditada registrada até o momento.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Data/Hora</th>
                <th className="py-2 pr-3">Provedor</th>
                <th className="py-2 pr-3">Ferramenta</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Resultados</th>
                <th className="py-2 pr-3">Latência</th>
                <th className="py-2">Cache</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3 text-slate-600">
                    {log.created_at ? new Date(log.created_at).toLocaleString("pt-BR") : "-"}
                  </td>
                  <td className="py-2 pr-3 font-semibold text-[#082446]">{log.provider_code}</td>
                  <td className="py-2 pr-3 font-mono">{log.tool_name}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        log.status === "success"
                          ? "bg-emerald-100 text-emerald-800"
                          : log.status === "empty"
                          ? "bg-slate-100 text-slate-700"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3">{log.result_count}</td>
                  <td className="py-2 pr-3">{log.latency_ms ?? "-"} ms</td>
                  <td className="py-2">{log.cache_hit ? "HIT" : "MISS"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
