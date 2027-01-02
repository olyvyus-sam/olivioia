"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Eye, EyeOff, GitMerge, RefreshCw, RotateCw, X } from "lucide-react";
import { fetchAdminApi } from "@/lib/admin-api";

interface ExamRow {
  id: string;
  title: string;
  institution: string;
  year: number;
  is_active: boolean;
  board_name: string;
  questions_count: number;
}

interface DiagnosticsPayload {
  metrics: Record<string, number>;
  recent_jobs: Array<{
    id: string;
    status: string;
    sha256_hash: string;
    is_duplicate_reused: boolean;
    current_stage_message?: string;
    progress_percent?: number;
    error_message?: string | null;
    created_at?: string | null;
  }>;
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

export default function GestaoCatalogoPage() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [diag, setDiag] = useState<DiagnosticsPayload | null>(null);
  const [sourceExamId, setSourceExamId] = useState("");
  const [targetExamId, setTargetExamId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [exData, diagData] = await Promise.all([
        fetchAdminApi<ExamRow[]>("/admin/exams"),
        fetchAdminApi<DiagnosticsPayload>("/catalog/admin/diagnostics").catch(() => null),
      ]);
      setExams(Array.isArray(exData) ? exData : []);
      setDiag(diagData);
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Erro ao carregar catálogo." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const handleToggleExam = async (ex: ExamRow) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fetchAdminApi(`/admin/exams/${ex.id}/toggle`, { method: "PATCH" });
      setFeedback({
        type: "success",
        text: `Concurso "${ex.title}" ${ex.is_active ? "ocultado" : "reativado"} no catálogo.`,
      });
      await loadCatalog();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Falha ao alterar visibilidade do concurso." });
    } finally {
      setBusy(false);
    }
  };

  const handleMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceExamId || !targetExamId || sourceExamId === targetExamId) {
      setFeedback({ type: "error", text: "Selecione dois concursos distintos para realizar a fusão." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await fetchAdminApi("/catalog/admin/merge-exams", {
        method: "POST",
        body: JSON.stringify({ source_exam_id: sourceExamId, target_exam_id: targetExamId }),
      });
      setFeedback({ type: "success", text: "Concursos fundidos com sucesso sem perda de questões ou documentos." });
      setSourceExamId("");
      setTargetExamId("");
      await loadCatalog();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Erro ao fundir concursos." });
    } finally {
      setBusy(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setBusy(true);
    try {
      await fetchAdminApi(`/catalog/jobs/${jobId}/retry`, { method: "POST" });
      setFeedback({ type: "success", text: "Análise reenfileirada para processamento." });
      await loadCatalog();
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Erro ao reprocessar job." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4 pb-5">
      <div className="rounded-4 p-4 shadow-sm d-flex justify-content-between align-items-center" style={surfaceCard}>
        <div>
          <h1 className="h4 fw-extrabold mb-1 d-flex align-items-center gap-2">
            <BookOpen className="w-6 h-6 text-gold" />
            Catálogo de Concursos, Editais &amp; Fila de Processamento
          </h1>
          <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
            Controle os concursos visíveis no catálogo, faça fusão segura de duplicidades e acompanhe as análises de PDFs.
          </p>
        </div>
        <button
          type="button"
          onClick={loadCatalog}
          disabled={loading}
          className="btn btn-sm btn-navy px-3"
          style={{ minHeight: "40px", color: "#DFC079" }}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {feedback && (
        <div className={`alert ${feedback.type === "success" ? "alert-success" : "alert-danger"} d-flex justify-content-between align-items-center mb-0`}>
          <span className="small fw-semibold">{feedback.text}</span>
          <button type="button" className="btn btn-sm btn-link p-0" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Métricas do Catálogo */}
      {diag && (
        <div className="row g-3">
          {[
            { label: "Concursos no Catálogo", value: diag.metrics.total_catalog_exams || 0 },
            { label: "Base Permanente de Questões", value: diag.metrics.total_permanent_questions || 0 },
            { label: "Análises em Processamento", value: diag.metrics.total_processing_jobs || 0 },
            { label: "Análises com Falha", value: diag.metrics.failed_jobs_count || 0 },
          ].map((k) => (
            <div key={k.label} className="col-6 col-lg-3">
              <div className="rounded-4 p-3 shadow-sm" style={surfaceCard}>
                <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>{k.label}</div>
                <div className="fw-extrabold mt-1" style={{ fontSize: "1.5rem" }}>
                  {k.value.toLocaleString("pt-BR")}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lista de Concursos */}
      <div className="rounded-4 p-4 shadow-sm" style={surfaceCard}>
        <h2 className="h6 fw-extrabold mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
          Concursos Cadastrados ({exams.length})
        </h2>
        <div className="table-responsive">
          <table className="table align-middle mb-0" style={{ fontSize: "0.9rem" }}>
            <thead>
              <tr style={{ color: "var(--muted-text)", fontSize: "0.8rem" }}>
                <th className="py-2.5">Concurso</th>
                <th className="py-2.5">Banca</th>
                <th className="py-2.5">Ano</th>
                <th className="py-2.5">Questões</th>
                <th className="py-2.5">Status</th>
                <th className="py-2.5 text-end">Ação</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td className="py-2.5">
                    <div className="fw-bold">{ex.title}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>{ex.institution}</div>
                  </td>
                  <td className="py-2.5">{ex.board_name}</td>
                  <td className="py-2.5">{ex.year}</td>
                  <td className="py-2.5 fw-bold">{ex.questions_count.toLocaleString("pt-BR")}</td>
                  <td className="py-2.5">
                    <span className={`badge rounded-pill ${ex.is_active ? "bg-success" : "bg-secondary"}`}>
                      {ex.is_active ? "Visível" : "Oculto"}
                    </span>
                  </td>
                  <td className="py-2.5 text-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleExam(ex)}
                      className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                    >
                      {ex.is_active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {ex.is_active ? "Ocultar" : "Ativar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fusão de Duplicidades + Fila de Jobs */}
      <div className="row g-4">
        <div className="col-12 col-lg-5">
          <div className="rounded-4 p-4 shadow-sm h-100" style={surfaceCard}>
            <h2 className="h6 fw-extrabold mb-3 pb-2 d-flex align-items-center gap-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <GitMerge className="w-4 h-4 text-gold" />
              Fundir Concursos Duplicados
            </h2>
            <form onSubmit={handleMerge} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-semibold mb-1">Concurso de Origem (será desativado)</label>
                <select className="form-select form-select-sm" value={sourceExamId} onChange={(e) => setSourceExamId(e.target.value)}>
                  <option value="">Selecione a origem...</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>{ex.title} ({ex.questions_count} qs)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label small fw-semibold mb-1">Concurso Canônico de Destino</label>
                <select className="form-select form-select-sm" value={targetExamId} onChange={(e) => setTargetExamId(e.target.value)}>
                  <option value="">Selecione o destino...</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>{ex.title} ({ex.questions_count} qs)</option>
                  ))}
                </select>
              </div>
              <button type="submit" disabled={busy || !sourceExamId || !targetExamId} className="btn btn-navy fw-bold" style={{ color: "#DFC079" }}>
                Executar Fusão Segura
              </button>
            </form>
          </div>
        </div>

        <div className="col-12 col-lg-7">
          <div className="rounded-4 p-4 shadow-sm h-100" style={surfaceCard}>
            <h2 className="h6 fw-extrabold mb-3 pb-2" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              Fila de Análises de Editais (IA) ({diag?.recent_jobs?.length || 0})
            </h2>
            {(diag?.recent_jobs?.length || 0) === 0 ? (
              <p className="mb-0" style={{ fontSize: "0.925rem", color: "var(--muted-text)" }}>
                Nenhuma análise recente registrada.
              </p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {(diag?.recent_jobs || []).slice(0, 10).map((j) => (
                  <div key={j.id} className="rounded-3 p-3 d-flex justify-content-between align-items-center gap-2" style={subtleBlock}>
                    <div>
                      <div className="fw-bold small">
                        <span className="badge rounded-pill bg-navy text-gold me-2">{j.status}</span>
                        {j.current_stage_message || j.sha256_hash}
                      </div>
                      {j.error_message && <div className="text-danger small mt-1">{j.error_message}</div>}
                    </div>
                    {j.status === "failed" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRetryJob(j.id)}
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Reprocessar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
