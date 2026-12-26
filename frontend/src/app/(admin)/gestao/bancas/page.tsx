"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { fetchAdminApi } from "@/lib/admin-api";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Cpu,
  ExternalLink,
  FileText,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";

interface BoardOption {
  id: string;
  name: string;
  sample_questions_count: number;
  robustness_level: string;
}

interface AdminStats {
  total_exam_papers: number;
  total_questions_in_platform: number;
  official_questions_acervo: number;
  questions_pending_review: number;
  estimated_gemini_tokens_used: number;
  estimated_cost_usd: string;
}

interface InventoryData {
  diretorio_origem: string;
  modo: string;
  total_diretorios_examinados: number;
  total_arquivos_encontrados: number;
  total_arquivos_selecionados: number;
  total_arquivos_ignorados: number;
  total_unicos_selecionados: number;
  total_duplicatas_sha256: number;
  total_arquivos_invalidos: number;
  distribuicao_subtipos: Array<{ subtipo: string; quantidade: number; pct: number }>;
}

interface OfficialSource {
  id: string;
  board_id: string;
  name: string;
  base_url: string;
  source_type: string;
  check_interval_hours: number;
  last_checked_at: string | null;
  next_check_at: string | null;
  status: string;
  last_error: string | null;
}

interface MonitoredContest {
  id: string;
  title: string;
  institution: string;
  year: number;
  contest_url: string;
  status: string;
  monitoring_status: string;
  roles_list: string[];
}

interface UnifiedDoc {
  id: string;
  title: string;
  document_type: string;
  origin_mode: string;
  file_hash_sha256: string;
  file_size_bytes: number;
  processing_status: string;
  ingested_at: string;
}

interface DistractorTaxonomy {
  id: string;
  name: string;
  description: string;
}

interface PendingReviewItem {
  id: string;
  board_name: string;
  statement: string;
  correct_option: string;
  source_reference?: string;
  review_status: string;
}

const surfaceCardStyle: React.CSSProperties = {
  backgroundColor: "var(--surface)",
  color: "var(--charcoal)",
  border: "1px solid var(--border-subtle)",
};

const subtleBlockStyle: React.CSSProperties = {
  backgroundColor: "var(--surface-subtle)",
  color: "var(--charcoal)",
  border: "1px solid var(--border-subtle)",
};

export default function GestaoBancasPage() {
  const [activeTab, setActiveTab] = useState<
    "dna" | "review" | "sources" | "documents" | "inventory" | "taxonomy"
  >("dna");

  const [boards, setBoards] = useState<BoardOption[]>([]);
  const [selectedBoardId, setSelectedBoardId] = useState<string>("");

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [inventory, setInventory] = useState<InventoryData | null>(null);
  const [sources, setSources] = useState<OfficialSource[]>([]);
  const [contests, setContests] = useState<MonitoredContest[]>([]);
  const [documents, setDocuments] = useState<UnifiedDoc[]>([]);
  const [taxonomies, setTaxonomies] = useState<DistractorTaxonomy[]>([]);
  const [pendingReview, setPendingReview] = useState<PendingReviewItem[]>([]);
  const [pendingTotal, setPendingTotal] = useState<number>(0);
  const [dnaProfile, setDnaProfile] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [loadingDna, setLoadingDna] = useState(false);
  const [checkingSourceId, setCheckingSourceId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filtros de usabilidade
  const [docSearch, setDocSearch] = useState("");
  const [taxSearch, setTaxSearch] = useState("");

  const loadBaseData = useCallback(async () => {
    setLoading(true);
    try {
      const [boardsRes, statsRes, invRes, srcRes, cntRes, docRes, taxRes, revRes] = await Promise.all([
        fetchAdminApi<BoardOption[]>("/bancas").catch(() => []),
        fetchAdminApi<AdminStats>("/bancas/admin/stats").catch(() => null),
        fetchAdminApi<InventoryData>("/banca-dna/inventory").catch(() => null),
        fetchAdminApi<OfficialSource[]>("/banca-dna/sources").catch(() => []),
        fetchAdminApi<MonitoredContest[]>("/banca-dna/contests").catch(() => []),
        fetchAdminApi<UnifiedDoc[]>("/banca-dna/documents").catch(() => []),
        fetchAdminApi<{ taxonomias?: DistractorTaxonomy[] }>("/banca-dna/distractor-taxonomy").catch(() => ({ taxonomias: [] })),
        fetchAdminApi<{ total?: number; items?: PendingReviewItem[] }>("/bancas/admin/pending-review?limit=30").catch(() => ({ total: 0, items: [] })),
      ]);

      const bList = Array.isArray(boardsRes) ? boardsRes : [];
      setBoards(bList);
      if (bList.length > 0 && !selectedBoardId) {
        setSelectedBoardId(bList[0].id);
      }

      if (statsRes) setStats(statsRes);
      if (invRes) setInventory(invRes);
      setSources(Array.isArray(srcRes) ? srcRes : []);
      setContests(Array.isArray(cntRes) ? cntRes : []);
      setDocuments(Array.isArray(docRes) ? docRes : []);
      setTaxonomies(Array.isArray(taxRes?.taxonomias) ? taxRes.taxonomias : []);
      setPendingReview(Array.isArray(revRes?.items) ? revRes.items : []);
      setPendingTotal(Number(revRes?.total || 0));
    } catch (e: any) {
      setFeedback({ type: "error", text: e?.message || "Erro ao carregar painel administrativo de bancas." });
    } finally {
      setLoading(false);
    }
  }, [selectedBoardId]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  // Carrega BancaDNA da banca selecionada
  useEffect(() => {
    if (!selectedBoardId) return;
    let cancelled = false;
    async function loadDna() {
      setLoadingDna(true);
      try {
        const dnaRes = await fetchAdminApi(`/banca-dna/profiles/${selectedBoardId}`);
        if (!cancelled) setDnaProfile(dnaRes);
      } catch {
        if (!cancelled) setDnaProfile(null);
      } finally {
        if (!cancelled) setLoadingDna(false);
      }
    }
    loadDna();
    return () => {
      cancelled = true;
    };
  }, [selectedBoardId]);

  const handleCheckSource = async (sourceId: string, sourceName: string) => {
    setCheckingSourceId(sourceId);
    setFeedback(null);
    try {
      await fetchAdminApi(`/banca-dna/sources/${sourceId}/check-now`, { method: "POST" });
      setFeedback({
        type: "success",
        text: `Verificação da fonte "${sourceName}" executada com sucesso.`,
      });
      loadBaseData();
    } catch (e: any) {
      setFeedback({
        type: "error",
        text: e?.message || `Falha ao verificar a fonte "${sourceName}".`,
      });
    } finally {
      setCheckingSourceId(null);
    }
  };

  const handleReviewDecision = async (questionId: string, action: "approve" | "reject") => {
    setReviewingId(questionId);
    setFeedback(null);
    try {
      await fetchAdminApi(`/bancas/admin/questions/${questionId}/review`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      setPendingReview((prev) => prev.filter((item) => item.id !== questionId));
      setPendingTotal((prev) => Math.max(0, prev - 1));
      setFeedback({
        type: "success",
        text: action === "approve" ? "Questão aprovada para o acervo." : "Questão marcada como rejeitada.",
      });
    } catch (e: any) {
      setFeedback({
        type: "error",
        text: e?.message || "Não foi possível registrar a decisão de curadoria.",
      });
    } finally {
      setReviewingId(null);
    }
  };

  const filteredDocuments = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (d) =>
        (d.title || "").toLowerCase().includes(q) ||
        (d.document_type || "").toLowerCase().includes(q) ||
        (d.origin_mode || "").toLowerCase().includes(q)
    );
  }, [documents, docSearch]);

  const filteredTaxonomies = useMemo(() => {
    const q = taxSearch.trim().toLowerCase();
    if (!q) return taxonomies;
    return taxonomies.filter(
      (t) =>
        (t.name || "").toLowerCase().includes(q) ||
        (t.description || "").toLowerCase().includes(q)
    );
  }, [taxonomies, taxSearch]);

  const selectedBoard = boards.find((b) => b.id === selectedBoardId) || null;

  return (
    <div className="mx-auto pb-5" style={{ maxWidth: "1180px" }}>
      {/* ═══ CABEÇALHO PRINCIPAL LIMPO & SELETOR DE BANCA ═══ */}
      <section
        className="rounded-4 p-4 p-md-5 mb-4 shadow-sm"
        style={{
          backgroundColor: "var(--navy)",
          color: "#F4F1E8",
          border: "1px solid rgba(214, 180, 106, 0.35)",
        }}
      >
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-start gap-4 mb-4">
          <div style={{ maxWidth: "68ch" }}>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <span
                className="badge rounded-pill px-3 py-2 fw-bold d-inline-flex align-items-center gap-1.5"
                style={{ backgroundColor: "rgba(23, 77, 58, 0.9)", color: "#DFC079", fontSize: "0.78rem" }}
              >
                <Cpu className="w-3.5 h-3.5" />
                Administração • BancaDNA Engine 3.0
              </span>
              <span
                className="badge rounded-pill px-3 py-2 fw-semibold"
                style={{ backgroundColor: "rgba(28, 164, 93, 0.22)", color: "#7CE8AF", fontSize: "0.78rem" }}
              >
                Monitoramento Ativo
              </span>
            </div>

            <h1 className="h2 fw-extrabold mb-2 d-flex align-items-center gap-2.5" style={{ color: "#F4F1E8" }}>
              <ShieldCheck className="w-7 h-7 text-gold flex-shrink-0" />
              <span>Gestão de Inteligência de Bancas</span>
            </h1>
            <p className="mb-0" style={{ fontSize: "1rem", lineHeight: 1.6, color: "rgba(244, 241, 232, 0.85)" }}>
              Supervisione perfis psicométricos BancaDNA, revise classificações pendentes, acompanhe fontes oficiais e audite a base unificada de documentos.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2 flex-shrink-0">
            <Link
              href="/inteligencia-banca"
              className="btn btn-gold px-3 py-2 d-inline-flex align-items-center gap-2"
              style={{ minHeight: "44px" }}
            >
              <Compass className="w-4 h-4" />
              Visão do Estudante
            </Link>
            <Link
              href="/estudar-banca"
              className="btn btn-forest px-3 py-2 border border-gold d-inline-flex align-items-center gap-2"
              style={{ minHeight: "44px" }}
            >
              <Target className="w-4 h-4 text-gold" />
              Testar Padrão
            </Link>
            <button
              type="button"
              onClick={loadBaseData}
              disabled={loading}
              className="btn btn-outline-light px-3 py-2 d-inline-flex align-items-center gap-2"
              style={{ minHeight: "44px", borderColor: "rgba(214, 180, 106, 0.55)", color: "#F4F1E8" }}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>
        </div>

        {/* Seletor de Banca para inspeção do DNA */}
        <div className="row g-3 pt-4 align-items-end" style={{ borderTop: "1px solid rgba(244, 241, 232, 0.14)" }}>
          <div className="col-12 col-md-6">
            <label
              htmlFor="admin-board-select"
              className="form-label fw-bold mb-1.5"
              style={{ fontSize: "0.875rem", color: "#DFC079" }}
            >
              Banca em Inspeção (DNA Psicométrico)
            </label>
            <select
              id="admin-board-select"
              className="form-select fw-semibold"
              style={{ minHeight: "44px", fontSize: "0.9375rem" }}
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — {b.sample_questions_count.toLocaleString("pt-BR")} questões ({b.robustness_level})
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-6 d-flex justify-content-md-end">
            <div style={{ fontSize: "0.875rem", color: "rgba(244, 241, 232, 0.78)" }}>
              {stats ? (
                <span>
                  Custo estimado Gemini (classificação):{" "}
                  <strong className="text-gold">{stats.estimated_cost_usd}</strong> •{" "}
                  {stats.estimated_gemini_tokens_used.toLocaleString("pt-BR")} tokens
                </span>
              ) : (
                <span>Carregando telemetria operacional...</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FEEDBACK INLINE (SEM ALERT DO NAVEGADOR) */}
      {feedback && (
        <div
          className={`alert ${feedback.type === "success" ? "alert-success" : "alert-danger"} d-flex justify-content-between align-items-center gap-2 rounded-3 mb-4`}
          style={{ fontSize: "0.95rem" }}
        >
          <div className="d-flex align-items-center gap-2 fw-semibold">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-link p-1"
            onClick={() => setFeedback(null)}
            aria-label="Fechar notificação"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ═══ 4 KPIs REAIS E ESPAÇOSOS ═══ */}
      <section className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
            <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
              <BookOpen className="w-4 h-4 text-gold flex-shrink-0" />
              <span>Questões na Plataforma</span>
            </div>
            <div className="fw-extrabold mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
              {(stats?.total_questions_in_platform ?? 0).toLocaleString("pt-BR")}
            </div>
            <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
              {(stats?.official_questions_acervo ?? 0).toLocaleString("pt-BR")} oficiais no acervo
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
            <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
              <Layers className="w-4 h-4 text-emerald flex-shrink-0" />
              <span>Provas &amp; Inventário</span>
            </div>
            <div className="fw-extrabold mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
              {(stats?.total_exam_papers ?? 0).toLocaleString("pt-BR")}
            </div>
            <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
              {inventory ? `${inventory.total_unicos_selecionados.toLocaleString("pt-BR")} hashes únicos (Modo A)` : "Cadernos ingeridos"}
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
            <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
              <ShieldCheck className="w-4 h-4 text-gold flex-shrink-0" />
              <span>Fontes Oficiais</span>
            </div>
            <div className="fw-extrabold mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
              {sources.length}
            </div>
            <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
              {contests.length} certames monitorados
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="rounded-4 p-4 h-100 shadow-sm" style={surfaceCardStyle}>
            <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)", fontWeight: 600 }}>
              <ClipboardCheck className="w-4 h-4 text-emerald flex-shrink-0" />
              <span>Fila de Curadoria</span>
            </div>
            <div className="fw-extrabold mb-1" style={{ fontSize: "1.65rem", lineHeight: 1.2 }}>
              {pendingTotal}
            </div>
            <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
              {pendingTotal === 0 ? "Nenhuma pendência" : "Aguardando revisão"}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ ABAS DE NAVEGAÇÃO EM PILLS DE ALTO CONTRASTE ═══ */}
      <nav
        aria-label="Seções de gestão de bancas"
        className="rounded-4 p-2 mb-4 shadow-sm d-flex flex-wrap gap-2"
        style={surfaceCardStyle}
      >
        {[
          { id: "dna" as const, label: "DNA da Banca", icon: Cpu },
          { id: "review" as const, label: `Curadoria (${pendingTotal})`, icon: ClipboardCheck },
          { id: "sources" as const, label: `Fontes & Certames (${sources.length})`, icon: ShieldCheck },
          { id: "documents" as const, label: `Documentos (${documents.length})`, icon: FileText },
          { id: "inventory" as const, label: "Inventário Local", icon: Layers },
          { id: "taxonomy" as const, label: `Distratores (${taxonomies.length})`, icon: Target },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`btn d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3 fw-bold ${
                isActive ? "btn-navy" : ""
              }`}
              style={
                isActive
                  ? { minHeight: "44px", fontSize: "0.9375rem", color: "#DFC079" }
                  : {
                      minHeight: "44px",
                      fontSize: "0.9375rem",
                      backgroundColor: "transparent",
                      color: "var(--charcoal)",
                      border: "1px solid transparent",
                    }
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* =================================================================
          ABA 1: DNA DA BANCA (5 DIMENSÕES)
         ================================================================= */}
      {activeTab === "dna" && (
        <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
          {loadingDna ? (
            <div className="text-center py-5">
              <RefreshCw className="w-7 h-7 text-gold animate-spin mx-auto mb-2" />
              <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                Carregando perfil BancaDNA...
              </p>
            </div>
          ) : !dnaProfile ? (
            <div className="text-center py-5">
              <Cpu className="w-10 h-10 mx-auto mb-3 opacity-50" />
              <h2 className="h5 fw-bold mb-2">
                Sem perfil BancaDNA consolidado para {selectedBoard?.name || "esta banca"}
              </h2>
              <p className="mb-0 mx-auto" style={{ fontSize: "0.95rem", color: "var(--muted-text)", maxWidth: "56ch" }}>
                Selecione outra banca no topo ou realize a ingestão de provas oficiais para gerar a matriz de 5 dimensões.
              </p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-4">
              <div
                className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 pb-4"
                style={{ borderBottom: "1px solid var(--border-subtle)" }}
              >
                <div>
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <h2 className="h4 fw-extrabold mb-0">{dnaProfile.board_name}</h2>
                    <span
                      className="badge rounded-pill px-3 py-1.5 fw-bold"
                      style={{ backgroundColor: "var(--navy)", color: "#DFC079", fontSize: "0.8rem" }}
                    >
                      EvidenceGate: {dnaProfile.evidence_gate_status}
                    </span>
                  </div>
                  <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                    Amostra analisada: <strong>{dnaProfile.sample_questions_count}</strong> questões • Período:{" "}
                    <strong>{dnaProfile.sample_years_range}</strong>
                  </p>
                </div>
                <span className="badge rounded-pill px-3 py-2" style={{ ...subtleBlockStyle, fontSize: "0.825rem" }}>
                  Versão DNA: v{dnaProfile.version}
                </span>
              </div>

              {/* 4 Cartões de Dimensões (2x2 espaçoso) */}
              <div className="row g-4">
                <div className="col-12 col-md-6">
                  <div className="rounded-4 p-4 h-100" style={subtleBlockStyle}>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <span className="fw-extrabold" style={{ fontSize: "0.95rem" }}>1. Dimensão Estrutural</span>
                      <span className="badge rounded-pill bg-emerald text-white" style={{ fontSize: "0.75rem" }}>
                        {dnaProfile.dimensions?.["1_estrutura"]?.evidence_class || "Empírico"}
                      </span>
                    </div>
                    <div className="row g-3" style={{ fontSize: "0.925rem" }}>
                      <div className="col-6">
                        <div style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>Alternativas</div>
                        <div className="fw-bold mt-0.5">{dnaProfile.dimensions?.["1_estrutura"]?.padrao_alternativas || "—"}</div>
                      </div>
                      <div className="col-6">
                        <div style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>Enunciado Médio</div>
                        <div className="fw-bold mt-0.5">{dnaProfile.dimensions?.["1_estrutura"]?.comprimento_medio_enunciado_palavras ?? "—"} palavras</div>
                      </div>
                      <div className="col-6">
                        <div style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>Assertivas Romanas</div>
                        <div className="fw-bold mt-0.5">{dnaProfile.dimensions?.["1_estrutura"]?.taxa_assertivas_romanas_pct ?? 0}%</div>
                      </div>
                      <div className="col-6">
                        <div style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>Questões Negativas</div>
                        <div className="fw-bold mt-0.5">{dnaProfile.dimensions?.["1_estrutura"]?.taxa_questoes_negativas_pct ?? 0}%</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-12 col-md-6">
                  <div className="rounded-4 p-4 h-100" style={subtleBlockStyle}>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <span className="fw-extrabold" style={{ fontSize: "0.95rem" }}>2. Dimensão Linguística</span>
                      <span className="badge rounded-pill bg-emerald text-white" style={{ fontSize: "0.75rem" }}>
                        {dnaProfile.dimensions?.["2_linguagem"]?.evidence_class || "Empírico"}
                      </span>
                    </div>
                    <div className="mb-3" style={{ fontSize: "0.925rem" }}>
                      <span style={{ color: "var(--muted-text)" }}>Densidade Conceitual: </span>
                      <strong>{dnaProfile.dimensions?.["2_linguagem"]?.densidade_conceitual || "—"}</strong>
                    </div>
                    <div>
                      <div className="mb-2" style={{ fontSize: "0.8rem", color: "var(--muted-text)" }}>Modalizadores Frequentes</div>
                      <div className="d-flex flex-wrap gap-2">
                        {(dnaProfile.dimensions?.["2_linguagem"]?.modalizadores_frequentes || []).length > 0 ? (
                          dnaProfile.dimensions["2_linguagem"].modalizadores_frequentes.map((m: string) => (
                            <span
                              key={m}
                              className="badge rounded-pill px-3 py-1.5 fw-semibold"
                              style={{ ...surfaceCardStyle, fontSize: "0.825rem" }}
                            >
                              {m}
                            </span>
                          ))
                        ) : (
                          <span style={{ fontSize: "0.875rem", color: "var(--muted-text)" }}>Nenhum modalizador registrado.</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-12 col-md-6">
                  <div className="rounded-4 p-4 h-100" style={subtleBlockStyle}>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <span className="fw-extrabold" style={{ fontSize: "0.95rem" }}>3. Dimensão Cognitiva (Bloom)</span>
                      <span className="badge rounded-pill bg-emerald text-white" style={{ fontSize: "0.75rem" }}>
                        {dnaProfile.dimensions?.["3_cognicao"]?.evidence_class || "Empírico"}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mb-2" style={{ fontSize: "0.9375rem" }}>
                      <span style={{ color: "var(--muted-text)" }}>Exigência Predominante</span>
                      <strong>{dnaProfile.dimensions?.["3_cognicao"]?.exigencia_predominante || "—"}</strong>
                    </div>
                    <div className="rounded-pill overflow-hidden" style={{ height: "10px", backgroundColor: "var(--surface)" }}>
                      <div className="h-100 rounded-pill" style={{ width: "100%", backgroundColor: "var(--navy)" }} />
                    </div>
                  </div>
                </div>

                <div className="col-12 col-md-6">
                  <div className="rounded-4 p-4 h-100" style={subtleBlockStyle}>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <span className="fw-extrabold" style={{ fontSize: "0.95rem" }}>5. Dimensão Dificuldade</span>
                      <span
                        className="badge rounded-pill"
                        style={{ backgroundColor: "var(--gold)", color: "#142B45", fontSize: "0.75rem" }}
                      >
                        {dnaProfile.dimensions?.["5_dificuldade"]?.evidence_class || "Calibrado"}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center mb-2" style={{ fontSize: "0.9375rem" }}>
                      <span style={{ color: "var(--muted-text)" }}>Média Ponderada</span>
                      <strong>{dnaProfile.dimensions?.["5_dificuldade"]?.media_ponderada ?? "—"} / 5.0</strong>
                    </div>
                    <p className="mb-0" style={{ fontSize: "0.875rem", lineHeight: 1.55, color: "var(--muted-text)" }}>
                      {dnaProfile.dimensions?.["5_dificuldade"]?.nota_psicometrica || "Sem nota psicométrica adicional."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Distribuição Empírica de Distratores */}
              {Object.keys(dnaProfile.distractor_mechanisms_frequency || {}).length > 0 && (
                <div className="pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                  <h3 className="h6 fw-extrabold mb-3 d-flex align-items-center gap-2">
                    <Sparkles className="w-4 h-4 text-gold" />
                    Mecanismos de Distratores Observados na Banca
                  </h3>
                  <div className="row g-3">
                    {Object.entries(dnaProfile.distractor_mechanisms_frequency || {}).map(([key, val]: any) => (
                      <div key={key} className="col-6 col-md-4 col-lg-3">
                        <div className="rounded-3 p-3 h-100" style={subtleBlockStyle}>
                          <div className="text-capitalize mb-1" style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                            {key.replace(/_/g, " ")}
                          </div>
                          <div className="fw-extrabold" style={{ fontSize: "1.15rem" }}>
                            {val}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          ABA 2: CURADORIA DE QUESTÕES PENDENTES
         ================================================================= */}
      {activeTab === "review" && (
        <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
          <div className="mb-4 pb-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <h2 className="h5 fw-extrabold mb-1">Fila de Curadoria e Revisão de Questões</h2>
            <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
              Aprove ou rejeite questões sinalizadas para revisão psicométrica antes de irem para o acervo principal.
            </p>
          </div>

          {pendingReview.length === 0 ? (
            <div className="rounded-4 p-5 text-center" style={subtleBlockStyle}>
              <CheckCircle2 className="w-10 h-10 text-emerald mx-auto mb-3" />
              <h3 className="h6 fw-bold mb-1">Fila de curadoria zerada</h3>
              <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                Não há questões aguardando revisão manual neste momento.
              </p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {pendingReview.map((item) => (
                <div key={item.id} className="rounded-4 p-4" style={subtleBlockStyle}>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <span className="badge rounded-pill px-3 py-1.5" style={{ backgroundColor: "var(--navy)", color: "#DFC079" }}>
                      {item.board_name}
                    </span>
                    <span style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                      Gabarito: <strong>{item.correct_option}</strong>
                    </span>
                  </div>
                  <p className="mb-3" style={{ fontSize: "0.975rem", lineHeight: 1.65 }}>
                    {item.statement}
                  </p>
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={reviewingId === item.id}
                      onClick={() => handleReviewDecision(item.id, "approve")}
                      className="btn btn-sm btn-emerald px-3 py-2 d-inline-flex align-items-center gap-1.5"
                    >
                      <ThumbsUp className="w-4 h-4" />
                      Aprovar
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === item.id}
                      onClick={() => handleReviewDecision(item.id, "reject")}
                      className="btn btn-sm btn-outline-danger px-3 py-2 d-inline-flex align-items-center gap-1.5"
                    >
                      <ThumbsDown className="w-4 h-4" />
                      Rejeitar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          ABA 3: FONTES OFICIAIS & CERTAMES MONITORADOS
         ================================================================= */}
      {activeTab === "sources" && (
        <div className="d-flex flex-column gap-4">
          <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
            <div className="mb-4">
              <h2 className="h5 fw-extrabold mb-1">Fontes Oficiais Monitoradas (Modo B)</h2>
              <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                Portais oficiais acompanhados para detecção de novos editais, cadernos de prova e gabaritos.
              </p>
            </div>

            {sources.length === 0 ? (
              <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                Nenhuma fonte oficial cadastrada ainda.
              </p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0" style={{ fontSize: "0.925rem" }}>
                  <thead>
                    <tr style={{ color: "var(--muted-text)", fontSize: "0.825rem" }}>
                      <th className="py-3">Banca / Fonte</th>
                      <th className="py-3">URL Base</th>
                      <th className="py-3">Ciclo</th>
                      <th className="py-3">Última Checagem</th>
                      <th className="py-3">Status</th>
                      <th className="py-3 text-end">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sources.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 fw-bold">{s.name}</td>
                        <td className="py-3">
                          <a
                            href={s.base_url}
                            target="_blank"
                            rel="noreferrer"
                            className="d-inline-flex align-items-center gap-1.5 text-decoration-underline"
                            style={{ color: "var(--charcoal)" }}
                          >
                            <span className="text-truncate" style={{ maxWidth: "260px" }}>{s.base_url}</span>
                            <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                          </a>
                        </td>
                        <td className="py-3">{s.check_interval_hours}h</td>
                        <td className="py-3" style={{ color: "var(--muted-text)" }}>
                          {s.last_checked_at ? new Date(s.last_checked_at).toLocaleString("pt-BR") : "Pendente"}
                        </td>
                        <td className="py-3">
                          <span className="badge rounded-pill bg-emerald text-white px-2.5 py-1">
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 text-end">
                          <button
                            type="button"
                            onClick={() => handleCheckSource(s.id, s.name)}
                            disabled={checkingSourceId === s.id}
                            className="btn btn-sm btn-navy px-3 py-1.5 fw-semibold"
                            style={{ color: "#DFC079" }}
                          >
                            {checkingSourceId === s.id ? "Checando..." : "Verificar Agora"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Certames Monitorados */}
          <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
            <div className="mb-4">
              <h2 className="h5 fw-extrabold mb-1">Certames Acompanhados ({contests.length})</h2>
              <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                Concursos registrados a partir das fontes oficiais monitoradas.
              </p>
            </div>
            {contests.length === 0 ? (
              <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
                Nenhum certame monitorado cadastrado no momento.
              </p>
            ) : (
              <div className="row g-3">
                {contests.map((c) => (
                  <div key={c.id} className="col-12 col-md-6">
                    <div className="rounded-4 p-4 h-100 d-flex flex-column justify-content-between" style={subtleBlockStyle}>
                      <div>
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                          <h3 className="h6 fw-bold mb-0">{c.title}</h3>
                          <span className="badge rounded-pill" style={{ backgroundColor: "var(--navy)", color: "#DFC079" }}>
                            {c.year}
                          </span>
                        </div>
                        <p className="mb-2" style={{ fontSize: "0.875rem", color: "var(--muted-text)" }}>
                          {c.institution} • Status: <strong>{c.status}</strong>
                        </p>
                      </div>
                      <a
                        href={c.contest_url}
                        target="_blank"
                        rel="noreferrer"
                        className="fw-semibold d-inline-flex align-items-center gap-1.5"
                        style={{ fontSize: "0.875rem" }}
                      >
                        Abrir página oficial <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================
          ABA 4: BASE UNIFICADA DE DOCUMENTOS (COM BUSCA)
         ================================================================= */}
      {activeTab === "documents" && (
        <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
            <div>
              <h2 className="h5 fw-extrabold mb-1">Base Unificada de Documentos Oficiais</h2>
              <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                Arquivos indexados por hash SHA-256 com rastreabilidade de origem.
              </p>
            </div>
            <div className="input-group" style={{ maxWidth: "320px" }}>
              <span className="input-group-text">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                className="form-control"
                style={{ minHeight: "42px" }}
                placeholder="Filtrar documento..."
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
              />
            </div>
          </div>

          {filteredDocuments.length === 0 ? (
            <p className="mb-0" style={{ fontSize: "0.95rem", color: "var(--muted-text)" }}>
              Nenhum documento encontrado para o filtro atual.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0" style={{ fontSize: "0.925rem" }}>
                <thead>
                  <tr style={{ color: "var(--muted-text)", fontSize: "0.825rem" }}>
                    <th className="py-3">Título</th>
                    <th className="py-3">Tipo</th>
                    <th className="py-3">Origem</th>
                    <th className="py-3">Hash SHA-256</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDocuments.slice(0, 60).map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 fw-semibold" style={{ maxWidth: "360px" }}>{d.title}</td>
                      <td className="py-3">
                        <span className="badge rounded-pill px-2.5 py-1" style={subtleBlockStyle}>
                          {d.document_type}
                        </span>
                      </td>
                      <td className="py-3" style={{ color: "var(--muted-text)" }}>{d.origin_mode}</td>
                      <td className="py-3 font-monospace" style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>
                        {(d.file_hash_sha256 || "").slice(0, 14)}…
                      </td>
                      <td className="py-3">
                        <span className="badge rounded-pill bg-emerald text-white px-2.5 py-1">
                          {d.processing_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          ABA 5: INVENTÁRIO HISTÓRICO LOCAL (MODO A)
         ================================================================= */}
      {activeTab === "inventory" && inventory && (
        <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
          <div
            className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 pb-4 mb-4"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div>
              <h2 className="h5 fw-extrabold mb-1">Inventário da Carga Histórica Local</h2>
              <p className="mb-0 font-monospace" style={{ fontSize: "0.85rem", color: "var(--muted-text)" }}>
                {inventory.diretorio_origem}
              </p>
            </div>
            <span className="badge rounded-pill bg-emerald text-white px-3 py-2" style={{ fontSize: "0.825rem" }}>
              {inventory.modo}
            </span>
          </div>

          <div className="row g-3 mb-4">
            {[
              { label: "Diretórios Examinados", value: inventory.total_diretorios_examinados },
              { label: "Arquivos Encontrados", value: inventory.total_arquivos_encontrados },
              { label: "Selecionados ('prova')", value: inventory.total_arquivos_selecionados },
              { label: "Hashes SHA-256 Únicos", value: inventory.total_unicos_selecionados },
            ].map((stat) => (
              <div key={stat.label} className="col-6 col-md-3">
                <div className="rounded-4 p-3 h-100" style={subtleBlockStyle}>
                  <div style={{ fontSize: "0.825rem", color: "var(--muted-text)" }}>{stat.label}</div>
                  <div className="fw-extrabold mt-1" style={{ fontSize: "1.4rem" }}>
                    {stat.value.toLocaleString("pt-BR")}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <h3 className="h6 fw-extrabold mb-3">Distribuição por Subtipo de Documento</h3>
          <div className="d-flex flex-column gap-3">
            {inventory.distribuicao_subtipos.map((sub) => (
              <div key={sub.subtipo} className="rounded-3 p-3" style={subtleBlockStyle}>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-bold" style={{ fontSize: "0.95rem" }}>{sub.subtipo}</span>
                  <div className="d-flex align-items-center gap-2">
                    <span style={{ fontSize: "0.875rem", color: "var(--muted-text)" }}>
                      {sub.quantidade.toLocaleString("pt-BR")} arquivos
                    </span>
                    <span className="badge rounded-pill px-2.5 py-1" style={{ backgroundColor: "var(--navy)", color: "#DFC079" }}>
                      {sub.pct}%
                    </span>
                  </div>
                </div>
                <div className="rounded-pill overflow-hidden" style={{ height: "8px", backgroundColor: "var(--surface)" }}>
                  <div className="h-100 rounded-pill" style={{ width: `${Math.min(100, Math.max(2, sub.pct))}%`, backgroundColor: "var(--emerald)" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =================================================================
          ABA 6: TAXONOMIA DE DISTRATORES (14 MECANISMOS COM BUSCA)
         ================================================================= */}
      {activeTab === "taxonomy" && (
        <div className="rounded-4 p-4 p-md-5 shadow-sm" style={surfaceCardStyle}>
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
            <div>
              <h2 className="h5 fw-extrabold mb-1">Taxonomia dos 14 Mecanismos de Distratores</h2>
              <p className="mb-0" style={{ fontSize: "0.9375rem", color: "var(--muted-text)" }}>
                Catálogo psicométrico usado pelo BancaDNA para classificar e reproduzir pegadinhas autênticas.
              </p>
            </div>
            <div className="input-group" style={{ maxWidth: "300px" }}>
              <span className="input-group-text">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                className="form-control"
                style={{ minHeight: "42px" }}
                placeholder="Buscar mecanismo..."
                value={taxSearch}
                onChange={(e) => setTaxSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="row g-3">
            {filteredTaxonomies.map((t, idx) => (
              <div key={t.id} className="col-12 col-md-6">
                <div className="rounded-4 p-4 h-100" style={subtleBlockStyle}>
                  <div className="d-flex align-items-center gap-2.5 mb-2">
                    <span
                      className="rounded-circle fw-bold d-inline-flex align-items-center justify-content-center flex-shrink-0"
                      style={{ width: "28px", height: "28px", backgroundColor: "var(--navy)", color: "#DFC079", fontSize: "0.825rem" }}
                    >
                      {idx + 1}
                    </span>
                    <h3 className="h6 fw-bold mb-0">{t.name}</h3>
                  </div>
                  <p className="mb-0" style={{ fontSize: "0.925rem", lineHeight: 1.6, color: "var(--muted-text)" }}>
                    {t.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
