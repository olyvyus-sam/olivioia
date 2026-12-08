"use client";

import { useEffect, useState, useCallback } from "react";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { fetchApi } from "@/lib/api";

interface AdminSsotOverview {
  audited_at: string;
  total_exams_audited: number;
  validated_count: number;
  pending_count: number;
  open_dependencies_total: number;
  open_conflicts_total: number;
  research_runs_total: number;
  exams: Array<{
    exam_id: string;
    title: string;
    state: string;
    ssot_version: number;
    positions_count: number;
    validated_disciplines: number;
    unverified_disciplines: number;
    open_dependencies: number;
    evidence_coverage_score: number;
  }>;
}

export function AdminSsotPanel() {
  const [overview, setOverview] = useState<AdminSsotOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<AdminSsotOverview>("/ssot/admin/overview");
      setOverview(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar a auditoria SSOT.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="card border rounded-4 shadow-sm p-4 mb-4 bg-white">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
        <div>
          <div className="small fw-bold text-uppercase d-inline-flex align-items-center gap-1.5 text-gold">
            <ShieldCheck className="w-4 h-4" />
            Governança Documental — Fonte Única da Verdade (SSOT)
          </div>
          <h2 className="h5 fw-bold text-navy mb-0">Auditoria Retroativa, Pendências e Investigações</h2>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={loadOverview}
          className="btn btn-sm btn-navy text-gold fw-bold d-inline-flex align-items-center gap-1.5 px-3 py-2 rounded-3"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Executar Auditoria Retroativa
        </button>
      </div>

      {error && <div className="alert alert-danger small py-2 mb-3">{error}</div>}

      {overview && (
        <>
          <div className="row g-2 mb-3">
            <div className="col-6 col-md-2">
              <div className="p-2.5 rounded-3 border bg-light text-center">
                <div className="text-secondary" style={{ fontSize: "11px" }}>CONCURSOS</div>
                <div className="h5 fw-bold text-navy mb-0">{overview.total_exams_audited}</div>
              </div>
            </div>
            <div className="col-6 col-md-2">
              <div className="p-2.5 rounded-3 border text-center" style={{ backgroundColor: "#EAF4EF" }}>
                <div className="text-secondary" style={{ fontSize: "11px" }}>VALIDADOS</div>
                <div className="h5 fw-bold mb-0" style={{ color: "#1E4D3B" }}>{overview.validated_count}</div>
              </div>
            </div>
            <div className="col-6 col-md-2">
              <div className="p-2.5 rounded-3 border text-center" style={{ backgroundColor: "#FEF7E6" }}>
                <div className="text-secondary" style={{ fontSize: "11px" }}>PENDENTES</div>
                <div className="h5 fw-bold mb-0" style={{ color: "#8A6A22" }}>{overview.pending_count}</div>
              </div>
            </div>
            <div className="col-6 col-md-2">
              <div className="p-2.5 rounded-3 border bg-light text-center">
                <div className="text-secondary" style={{ fontSize: "11px" }}>DEPENDÊNCIAS</div>
                <div className="h5 fw-bold text-navy mb-0">{overview.open_dependencies_total}</div>
              </div>
            </div>
            <div className="col-6 col-md-2">
              <div className="p-2.5 rounded-3 border bg-light text-center">
                <div className="text-secondary" style={{ fontSize: "11px" }}>CONFLITOS</div>
                <div className="h5 fw-bold text-navy mb-0">{overview.open_conflicts_total}</div>
              </div>
            </div>
            <div className="col-6 col-md-2">
              <div className="p-2.5 rounded-3 border bg-light text-center">
                <div className="text-secondary" style={{ fontSize: "11px" }}>INVESTIGAÇÕES</div>
                <div className="h5 fw-bold text-navy mb-0">{overview.research_runs_total}</div>
              </div>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0 small">
              <thead>
                <tr className="text-secondary">
                  <th>Concurso</th>
                  <th>Estado SSOT</th>
                  <th>Versão</th>
                  <th>Cargos</th>
                  <th>Disc. Validadas</th>
                  <th>Pendências</th>
                  <th>Cobertura</th>
                </tr>
              </thead>
              <tbody>
                {overview.exams.map((ex) => (
                  <tr key={ex.exam_id}>
                    <td className="fw-semibold text-navy">{ex.title}</td>
                    <td>
                      {ex.state === "VALIDATED" ? (
                        <span className="badge rounded-pill d-inline-flex align-items-center gap-1" style={{ backgroundColor: "#EAF4EF", color: "#1E4D3B" }}>
                          <CheckCircle2 className="w-3 h-3" /> Validado
                        </span>
                      ) : (
                        <span className="badge rounded-pill d-inline-flex align-items-center gap-1" style={{ backgroundColor: "#FEF7E6", color: "#8A6A22" }}>
                          <AlertCircle className="w-3 h-3" /> {ex.state}
                        </span>
                      )}
                    </td>
                    <td>v{ex.ssot_version}</td>
                    <td>{ex.positions_count}</td>
                    <td>{ex.validated_disciplines}</td>
                    <td>{ex.open_dependencies}</td>
                    <td>{ex.evidence_coverage_score}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
