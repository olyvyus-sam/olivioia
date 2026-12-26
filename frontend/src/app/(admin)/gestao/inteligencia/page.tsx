"use client";
import { AdminSsotPanel } from "@/components/admin/admin-ssot-panel";

import { useCallback, useEffect, useState } from "react";
import { Cpu, HardDrive, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface IntelligenceDashboard {
  metrics: {
    total_docs: number;
    completed_docs: number;
    failed_docs: number;
    total_dedup_hits: number;
    pending_temp_files: number;
    total_dnas: number;
    ready_dnas: number;
    total_dna_reuses: number;
    total_tokens_used: number;
    tasks_pending: number;
  };
  storage: {
    disk_total_gb: number;
    disk_used_gb: number;
    disk_free_gb: number;
    disk_used_percent: number;
    temp_dir: string;
    temp_files_count: number;
    temp_mb: number;
  };
  dnas: Array<{
    id: string;
    dna_version: number;
    status: string;
    confidence_score: number;
    reuse_count: number;
    exam_title: string;
    board_name: string;
    position_title: string;
    updated_at: string | null;
  }>;
  cleanup_runs: Array<{
    id: string;
    dry_run: boolean;
    eligible_count: number;
    files_deleted: number;
    mb_reclaimed: number;
    ran_at: string | null;
  }>;
}

export default function AdminInteligenciaPage() {
  const [data, setData] = useState<IntelligenceDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetchAdminApi<IntelligenceDashboard>("/journey/admin/intelligence");
      setData(res);
    } catch (e: any) {
      setErr(e?.message || "Erro ao carregar painel de inteligência.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCleanup = async (dryRun: boolean) => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetchAdminApi<{
        dry_run: boolean;
        eligible_count: number;
        files_deleted: number;
        mb_reclaimed: number;
      }>("/journey/admin/cleanup", {
        method: "POST",
        body: JSON.stringify({
          dry_run: dryRun,
          completed_retention_hours: 24,
          failed_retention_hours: 72,
        }),
      });
      setMsg(
        dryRun
          ? `Simulação (Dry-Run): ${res.eligible_count} arquivo(s) temporário(s) elegível(is) para limpeza.`
          : `Limpeza segura concluída: ${res.files_deleted} arquivo(s) removido(s), ${res.mb_reclaimed} MB recuperados.`
      );
      await load();
    } catch (e: any) {
      setErr(e?.message || "Erro ao executar limpeza.");
    } finally {
      setBusy(false);
    }
  };

  const handleReprocess = async (dnaId: string, stage: string | null) => {
    setBusy(true);
    setMsg(null);
    try {
      await fetchAdminApi(`/journey/admin/reprocess/${dnaId}`, {
        method: "POST",
        body: JSON.stringify({ stage }),
      });
      setMsg(`Reprocessamento seletivo (${stage || "completo"}) enfileirado.`);
      await load();
    } catch (e: any) {
      setErr(e?.message || "Erro ao reprocessar DNA.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      <AdminSsotPanel />
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <div className="small text-gold fw-bold text-uppercase mb-1">
              Inteligência Coletiva & Armazenamento
            </div>
            <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
              <Cpu className="w-5 h-5 text-gold" />
              <span>DNA dos Concursos, Deduplicação e Limpeza Segura</span>
            </h1>
            <p className="small text-cream opacity-75 mb-0">
              Monitoramento de editais processados, economia de chamadas Gemini, reprocessamento seletivo e manutenção de disco.
            </p>
          </div>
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

      {err && <div className="alert alert-danger small mb-0">{err}</div>}
      {msg && <div className="alert alert-success small mb-0">{msg}</div>}

      {loading || !data ? (
        <div className="card bg-white border rounded-4 p-5 text-center small text-secondary">
          Carregando indicadores de inteligência...
        </div>
      ) : (
        <>
          <div className="row g-3">
            {[
              { label: "Editais Processados", val: `${data.metrics.completed_docs} / ${data.metrics.total_docs}` },
              { label: "Deduplicações (SHA-256)", val: data.metrics.total_dedup_hits },
              { label: "DNAs Consolidados", val: `${data.metrics.ready_dnas} / ${data.metrics.total_dnas}` },
              { label: "Reutilizações Coletivas", val: data.metrics.total_dna_reuses },
            ].map((k) => (
              <div className="col-6 col-md-3" key={k.label}>
                <div className="card bg-white border border-gold rounded-4 p-3 shadow-sm h-100">
                  <div className="small text-secondary fw-semibold">{k.label}</div>
                  <div className="h4 fw-extrabold text-navy mb-0 mt-1">{k.val}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Armazenamento e Limpeza Segura */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <h2 className="h6 fw-extrabold text-navy mb-0 d-flex align-items-center gap-2">
                <HardDrive className="w-4 h-4 text-gold" />
                <span>Monitoramento de Armazenamento & Cron de Limpeza</span>
              </h2>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleCleanup(true)}
                  className="btn btn-sm btn-outline-primary fw-semibold"
                >
                  Simular Limpeza (Dry-Run)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleCleanup(false)}
                  className="btn btn-sm btn-outline-danger fw-semibold d-inline-flex align-items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Executar Limpeza Segura</span>
                </button>
              </div>
            </div>

            <div className="row g-3 small">
              <div className="col-6 col-md-3">
                <div className="text-secondary">Uso de Disco</div>
                <div className="fw-bold text-navy">
                  {data.storage.disk_used_gb} GB / {data.storage.disk_total_gb} GB ({data.storage.disk_used_percent}%)
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary">Espaço Livre</div>
                <div className="fw-bold text-success">{data.storage.disk_free_gb} GB</div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary">Arquivos Temporários</div>
                <div className="fw-bold text-navy">
                  {data.storage.temp_files_count} arquivo(s) ({data.storage.temp_mb} MB)
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="text-secondary">Tarefas Assíncronas Ativas</div>
                <div className="fw-bold text-navy">{data.metrics.tasks_pending}</div>
              </div>
            </div>
          </div>

          {/* DNAs dos Concursos + Reprocessamento Seletivo */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-3">DNAs Consolidados (Camada Coletiva)</h2>
            {data.dnas.length === 0 ? (
              <div className="small text-secondary">Nenhum DNA de concurso gerado até o momento.</div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle small mb-0">
                  <thead>
                    <tr className="text-secondary">
                      <th>Concurso / Cargo</th>
                      <th>Banca</th>
                      <th>Status</th>
                      <th>Confiança</th>
                      <th>Reusos</th>
                      <th className="text-end">Reprocessamento Seletivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.dnas.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <div className="fw-bold text-navy">{d.exam_title}</div>
                          <div className="text-secondary" style={{ fontSize: "0.75rem" }}>
                            {d.position_title} (v{d.dna_version})
                          </div>
                        </td>
                        <td>{d.board_name}</td>
                        <td>
                          <span className={`badge rounded-pill ${d.status === "ready" ? "bg-success" : "bg-warning text-dark"}`}>
                            {d.status}
                          </span>
                        </td>
                        <td>{Math.round(d.confidence_score * 100)}%</td>
                        <td>{d.reuse_count}</td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleReprocess(d.id, "xray")}
                              className="btn btn-sm btn-outline-secondary"
                              title="Reprocessar apenas Raio-X da Banca"
                            >
                              Raio-X
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleReprocess(d.id, "materials")}
                              className="btn btn-sm btn-outline-secondary"
                              title="Reprocessar apenas Materiais e Cobertura"
                            >
                              Materiais
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleReprocess(d.id, null)}
                              className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Tudo</span>
                            </button>
                          </div>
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
