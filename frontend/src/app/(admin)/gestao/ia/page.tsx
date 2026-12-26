"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Bot, Gauge, Play, RefreshCw, ShieldAlert } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface AiOpsDashboard {
  infrastructure: {
    ollama: {
      status: string;
      models: Array<{ name: string; size_mb: number }>;
      loaded_models: Array<{ name: string; size_mb: number }>;
    };
    litellm: { status: string; url: string };
    redis_cache: { status: string };
    providers_configured: { gemini: boolean; groq: boolean; cerebras: boolean };
  };
  settings: {
    zero_external_cost_mode: boolean;
    litellm_enabled: boolean;
    redis_cache_enabled: boolean;
    ollama_max_concurrency: number;
  };
  telemetry_30d: {
    total_requests: number;
    cache_hits: number;
    cache_hit_rate_percent: number;
    error_count: number;
    total_prompt_tokens: number;
    total_completion_tokens: number;
    avg_latency_ms: number;
  };
  by_provider: Array<{
    provider: string;
    requests: number;
    total_tokens: number;
    avg_latency_ms: number;
  }>;
}

export default function AdminIaPage() {
  const [data, setData] = useState<AiOpsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [benchResult, setBenchResult] = useState<Record<string, any> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetchAdminApi<AiOpsDashboard>("/ai-ops/dashboard");
      setData(res);
    } catch (e: any) {
      setErr(e?.message || "Erro ao carregar Central de IA.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSetting = async (key: keyof AiOpsDashboard["settings"], value: boolean) => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      await fetchAdminApi("/ai-ops/settings", {
        method: "PUT",
        body: JSON.stringify({ [key]: value }),
      });
      setMsg("Configuração de roteamento atualizada em tempo real.");
      await load();
    } catch (e: any) {
      setErr(e?.message || "Não foi possível salvar a configuração.");
    } finally {
      setBusy(false);
    }
  };

  const runQuickBenchmark = async () => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    setBenchResult(null);
    try {
      const res = await fetchAdminApi<{ benchmark: Record<string, any> }>("/ai-ops/benchmark-quick", {
        method: "POST",
      });
      setBenchResult(res.benchmark);
      await load();
    } catch (e: any) {
      setErr(e?.message || "Erro ao executar benchmark.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <div className="small text-gold fw-bold text-uppercase mb-1">
              Orquestração Híbrida • FinOps • Governança
            </div>
            <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
              <Bot className="w-5 h-5 text-gold" />
              <span>Central Administrativa de IA & Roteamento</span>
            </h1>
            <p className="small text-cream opacity-75 mb-0">
              Monitoramento ao vivo do Ollama exclusivo, LiteLLM Proxy OSS, Cache Redis, telemetria de tokens e Modo Custo Externo Zero.
            </p>
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={runQuickBenchmark}
              className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-1"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Benchmark Rápido</span>
            </button>
            <button
              type="button"
              onClick={load}
              className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Atualizar</span>
            </button>
          </div>
        </div>
      </div>

      {err && <div className="alert alert-danger small mb-0">{err}</div>}
      {msg && <div className="alert alert-success small mb-0">{msg}</div>}

      {loading || !data ? (
        <div className="card bg-white border rounded-4 p-5 text-center small text-secondary">
          Consultando provedores de IA e telemetria...
        </div>
      ) : (
        <>
          {/* Status da Infraestrutura */}
          <div className="row g-3">
            {[
              { name: "Ollama Exclusivo", status: data.infrastructure.ollama.status, sub: `${data.infrastructure.ollama.models.length} modelo(s) instalados` },
              { name: "LiteLLM Proxy OSS", status: data.infrastructure.litellm.status, sub: "Gateway MIT interno" },
              { name: "Cache Redis LLM", status: data.infrastructure.redis_cache.status, sub: `${data.telemetry_30d.cache_hit_rate_percent}% hit rate` },
              { name: "Google Gemini API", status: data.infrastructure.providers_configured.gemini ? "online" : "offline", sub: "Chave via .env (segura)" },
            ].map((s) => (
              <div className="col-6 col-md-3" key={s.name}>
                <div className="card bg-white border border-gold rounded-4 p-3 shadow-sm h-100">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-bold text-navy">{s.name}</span>
                    <span className={`badge rounded-pill ${s.status === "online" ? "bg-success" : "bg-secondary"}`}>
                      {s.status}
                    </span>
                  </div>
                  <div className="text-secondary" style={{ fontSize: "0.76rem" }}>{s.sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Controles Operacionais em Tempo Real */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-gold" />
              <span>Controles de Roteamento e Custo</span>
            </h2>
            <div className="row g-3 small">
              {[
                {
                  key: "zero_external_cost_mode" as const,
                  title: "Modo Custo Externo Zero",
                  desc: "Bloqueia chamadas a APIs externas e força 100% da inferência no Ollama exclusivo local.",
                  val: data.settings.zero_external_cost_mode,
                },
                {
                  key: "litellm_enabled" as const,
                  title: "Gateway LiteLLM Proxy OSS",
                  desc: "Roteamento unificado com fallback automático e balanceamento entre provedores.",
                  val: data.settings.litellm_enabled,
                },
                {
                  key: "redis_cache_enabled" as const,
                  title: "Cache Redis de Respostas LLM",
                  desc: "Reutiliza respostas determinísticas por 24h, reduzindo consumo de tokens e latência.",
                  val: data.settings.redis_cache_enabled,
                },
              ].map((ctrl) => (
                <div className="col-12 col-md-4" key={ctrl.key}>
                  <div className="p-3 rounded-3 bg-cream border h-100 d-flex flex-column justify-content-between gap-2">
                    <div>
                      <div className="fw-bold text-navy">{ctrl.title}</div>
                      <div className="text-secondary" style={{ fontSize: "0.76rem" }}>{ctrl.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleSetting(ctrl.key, !ctrl.val)}
                      className={`btn btn-sm fw-bold ${ctrl.val ? "btn-success" : "btn-outline-secondary"}`}
                    >
                      {ctrl.val ? "ATIVADO (Clique p/ desativar)" : "DESATIVADO (Clique p/ ativar)"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Telemetria 30 dias */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
              <Gauge className="w-4 h-4 text-gold" />
              <span>Telemetria Real de IA (Últimos 30 dias)</span>
            </h2>
            <div className="row g-3 small mb-3">
              <div className="col-6 col-md-3">
                <div className="text-secondary">Requisições</div>
                <div className="h5 fw-extrabold text-navy mb-0">{data.telemetry_30d.total_requests}</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary">Cache Hit Rate</div>
                <div className="h5 fw-extrabold text-success mb-0">{data.telemetry_30d.cache_hit_rate_percent}%</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary">Tokens (In + Out)</div>
                <div className="h5 fw-extrabold text-navy mb-0">
                  {(data.telemetry_30d.total_prompt_tokens + data.telemetry_30d.total_completion_tokens).toLocaleString("pt-BR")}
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary">Latência Média</div>
                <div className="h5 fw-extrabold text-navy mb-0">{data.telemetry_30d.avg_latency_ms} ms</div>
              </div>
            </div>

            {data.by_provider.length > 0 && (
              <div className="table-responsive">
                <table className="table table-sm small mb-0">
                  <thead>
                    <tr className="text-secondary">
                      <th>Provedor</th>
                      <th>Requisições</th>
                      <th>Tokens</th>
                      <th>Latência Média</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.by_provider.map((p) => (
                      <tr key={p.provider}>
                        <td className="fw-bold text-navy">{p.provider}</td>
                        <td>{p.requests}</td>
                        <td>{p.total_tokens.toLocaleString("pt-BR")}</td>
                        <td>{p.avg_latency_ms} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Resultado do Benchmark Rápido */}
          {benchResult && (
            <div className="card bg-cream border border-gold rounded-4 p-4 shadow-sm small">
              <h2 className="h6 fw-extrabold text-navy mb-2 d-flex align-items-center gap-2">
                <Activity className="w-4 h-4 text-gold" />
                <span>Resultado do Benchmark Controlado</span>
              </h2>
              <div className="row g-3">
                {Object.entries(benchResult).map(([k, v]: [string, any]) => (
                  <div className="col-12 col-md-6" key={k}>
                    <div className="p-3 rounded-3 bg-white border">
                      <div className="fw-bold text-navy mb-1">
                        {k} — <span className="text-forest">{v.latency_ms} ms</span>
                      </div>
                      <pre className="mb-0 text-secondary" style={{ whiteSpace: "pre-wrap", fontSize: "0.75rem" }}>
                        {v.preview}
                      </pre>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
