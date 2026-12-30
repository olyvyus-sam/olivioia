"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  FileUp,
  Globe,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { fetchApi, getCsrfHeaders } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";

interface PositionOption {
  id: string;
  title: string;
  education_level?: string;
  salary_raw?: string;
  vacancies_direct?: number;
  vacancies_cr?: boolean;
  requirements?: string;
}

interface AvailableExam {
  id: string;
  title: string;
  organization: string;
  board_name: string;
  year: number;
  state: string;
  positions: PositionOption[];
}

interface IngestResult {
  deduplicated?: boolean;
  page_count?: number;
  warnings?: string[];
  exam: {
    id: string;
    title: string;
    organization: string;
    board_name: string;
    year: number;
    state?: string;
  };
  positions: PositionOption[];
}

interface OnboardingJourneyModalProps {
  isOpen: boolean;
  onClose: (dismissed: boolean) => void;
  onCompleted: () => void;
  initialTab?: "pdf" | "url" | "catalog";
}

type ModalStep = "choose_source" | "select_position" | "diagnostic" | "preparing";

const PROGRESS_LABELS: Array<{ key: string; label: string }> = [
  { key: "edital_recebido", label: "Edital recebido" },
  { key: "cargos_identificados", label: "Cargos identificados" },
  { key: "conteudo_organizado", label: "Conteúdo programático organizado" },
  { key: "provas_analisadas", label: "Analisando provas anteriores" },
  { key: "estilo_banca", label: "Conhecendo o estilo da banca" },
  { key: "materiais_selecionados", label: "Selecionando seus materiais" },
  { key: "estrategia_preparada", label: "Preparando sua estratégia de estudos" },
  { key: "ambiente_organizado", label: "Organizando seu ambiente" },
];

export function OnboardingJourneyModal({
  isOpen,
  onClose,
  onCompleted,
  initialTab = "pdf",
}: OnboardingJourneyModalProps) {
  const [step, setStep] = useState<ModalStep>("choose_source");
  const [activeTab, setActiveTab] = useState<"pdf" | "url" | "catalog">(initialTab);

  useEffect(() => {
    if (isOpen) {
      setStep("choose_source");
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  // Opção 2 — URL
  const [noticeUrl, setNoticeUrl] = useState("");

  // Opção 3 — Catálogo
  const [catalogSearch, setCatalogSearch] = useState("");
  const [availableExams, setAvailableExams] = useState<AvailableExam[]>([]);
  const { refreshContext } = useStudyContext();
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSourceUnavailable, setCatalogSourceUnavailable] = useState(false);
  const catalogReqSeqRef = useRef<number>(0);

  // Etapa 2 — Seleção de Cargo
  const [selectedExam, setSelectedExam] = useState<IngestResult["exam"] | null>(null);
  const [positions, setPositions] = useState<PositionOption[]>([]);
  const [positionQuery, setPositionQuery] = useState("");
  const [selectedPositionId, setSelectedPositionId] = useState<string>("");

  // Etapa 3 — Diagnóstico rápido opcional
  const [hoursPerDay, setHoursPerDay] = useState<number>(2);
  const [availableDays, setAvailableDays] = useState<string[]>(["Seg", "Ter", "Qua", "Qui", "Sex"]);
  const [perceivedLevel, setPerceivedLevel] = useState<string>("intermediario");

  // Etapa 4 — Preparação real
  const [stepsProgress, setStepsProgress] = useState<Record<string, string>>({});
  const [envReady, setEnvReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (activeTab === "catalog" && availableExams.length === 0) {
      loadCatalog("");
    }
  }, [isOpen, activeTab]);

  // Polling leve e real apenas durante a tela de preparação
  useEffect(() => {
    if (!isOpen || step !== "preparing") return;
    let active = true;
    const poll = async () => {
      try {
        const st = await fetchApi<{
          dna_status?: string;
          steps_progress?: Record<string, string>;
        }>("/journey/state");
        if (!active) return;
        const sp = st.steps_progress || {};
        setStepsProgress(sp);
        if (st.dna_status === "ready" || sp.ambiente_pronto === "completed" || sp.ambiente_organizado === "completed") {
          setEnvReady(true);
        }
      } catch {
        // silencioso
      }
    };
    poll();
    const timer = setInterval(poll, 2200);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isOpen, step]);

  const filteredPositions = useMemo(() => {
    const q = positionQuery.trim().toLowerCase();
    if (!q) return positions;
    return positions.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.education_level || "").toLowerCase().includes(q)
    );
  }, [positions, positionQuery]);

  if (!isOpen) return null;

  const loadCatalog = async (q: string) => {
    const seq = ++catalogReqSeqRef.current;
    setLoadingCatalog(true);
    setCatalogError(null);
    setCatalogSourceUnavailable(false);
    try {
      const qs = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : "";
      const res = await fetchApi<{ exams: AvailableExam[]; source_unavailable?: boolean; code?: string }>(
        `/journey/available-exams${qs}`
      );
      if (seq !== catalogReqSeqRef.current) return;
      if (res?.source_unavailable === true || res?.code === "OFFICIAL_SOURCE_UNAVAILABLE") {
        setCatalogSourceUnavailable(true);
        setAvailableExams([]);
      } else {
        setAvailableExams(res.exams || []);
      }
    } catch (err: any) {
      if (seq !== catalogReqSeqRef.current) return;
      const detailCode = String(err?.code || err?.detail?.code || "");
      const isOfficialDown =
        err?.source_unavailable === true ||
        err?.detail?.source_unavailable === true ||
        detailCode === "OFFICIAL_SOURCE_UNAVAILABLE";
      setAvailableExams([]);
      if (isOfficialDown) {
        setCatalogSourceUnavailable(true);
        setCatalogError(null);
      } else {
        setCatalogError("Não foi possível carregar o catálogo agora. Verifique sua conexão ou sessão e tente novamente.");
      }
    } finally {
      if (seq === catalogReqSeqRef.current) {
        setLoadingCatalog(false);
      }
    }
  };

  const handleUploadPdf = async (file: File) => {
    setBusy(true);
    setError(null);
    setWarnings([]);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const token = typeof window !== "undefined" ? null : null;
      const res = await fetch("/api/v1/journey/ingest-pdf", {
        method: "POST",
        credentials: "include",
        headers: {
          ...getCsrfHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.detail || "Não foi possível ler o arquivo PDF.");
      }
      setSelectedExam(data.exam);
      setPositions(data.positions || []);
      setWarnings(data.warnings || []);
      setSelectedPositionId("");
      setStep("select_position");
    } catch (err: any) {
      setError(err?.message || "Erro ao enviar o edital em PDF.");
    } finally {
      setBusy(false);
    }
  };

  const handleIngestUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeUrl.trim()) return;
    setBusy(true);
    setError(null);
    setWarnings([]);
    try {
      const data = await fetchApi<IngestResult>("/journey/ingest-url", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ url: noticeUrl.trim() }),
      });
      setSelectedExam(data.exam);
      setPositions(data.positions || []);
      setWarnings(data.warnings || []);
      setSelectedPositionId("");
      setStep("select_position");
    } catch (err: any) {
      setError(err?.message || "Não foi possível importar o edital a partir deste link.");
    } finally {
      setBusy(false);
    }
  };

  const handleSelectCatalogExam = (ex: AvailableExam) => {
    setSelectedExam({
      id: ex.id,
      title: ex.title,
      organization: ex.organization,
      board_name: ex.board_name,
      year: ex.year,
      state: ex.state,
    });
    setPositions(ex.positions || []);
    setSelectedPositionId("");
    setWarnings([]);
    setError(null);
    setStep("select_position");
  };

  const handleConfirmPosition = async () => {
    if (!selectedExam || !selectedPositionId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetchApi<{ status: string; reused_collective_dna: boolean }>(
        "/journey/select-position",
        {
          method: "POST",
        credentials: "include",
          body: JSON.stringify({
            exam_id: selectedExam.id,
            position_id: selectedPositionId,
          }),
        }
      );
      await refreshContext();
      if (res.status === "ready") {
        setEnvReady(true);
      }
      setStep("diagnostic");
    } catch (err: any) {
      setError(err?.message || "Não foi possível confirmar o cargo selecionado.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDiagnostic = async (skip = false) => {
    setBusy(true);
    try {
      if (!skip) {
        await fetchApi("/journey/diagnostic", {
          method: "POST",
        credentials: "include",
          body: JSON.stringify({
            hours_per_day: hoursPerDay,
            available_days: availableDays,
            perceived_level: perceivedLevel,
          }),
        });
      }
      setStep("preparing");
    } catch {
      setStep("preparing");
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = async () => {
    try {
      await fetchApi("/journey/dismiss-modal", { method: "POST" });
    } catch {
      // silencioso
    }
    onClose(true);
  };

  const toggleDay = (d: string) => {
    setAvailableDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-2 p-md-3"
      style={{ background: "rgba(11, 27, 43, 0.78)", zIndex: 1070 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-journey-title"
    >
      <div
        className="bg-white rounded-4 border border-[#082446]/12 shadow-lg w-100 d-flex flex-column"
        style={{ maxWidth: "780px", maxHeight: "92vh" }}
      >
        {/* Cabeçalho */}
        <div className="p-3 p-md-4 bg-navy text-cream rounded-top-4 d-flex align-items-start justify-content-between gap-3">
          <div>
            <div className="small text-[#EA731A] fw-bold text-uppercase d-inline-flex align-items-center gap-1 mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Assistente de Preparação MOY</span>
            </div>
            <h2 id="onboarding-journey-title" className="h4 fw-extrabold mb-1 text-cream">
              {step === "preparing"
                ? "Estamos preparando seu caminho até a aprovação!"
                : "Vamos preparar sua aprovação?"}
            </h2>
            <p className="small mb-0 text-cream opacity-75">
              {step === "preparing"
                ? "Acompanhe em tempo real a organização do seu ambiente de estudos."
                : "Informe o concurso que você deseja prestar e deixe a MOY organizar sua preparação."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="btn btn-sm btn-outline-light"
            aria-label="Fechar assistente"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-3 p-md-4 overflow-auto d-flex flex-column gap-3" style={{ flex: 1 }}>
          {error && <div className="alert alert-danger py-2 px-3 small mb-0">{error}</div>}

          {/* ETAPA 1 — ESCOLHA DA FONTE */}
          {step === "choose_source" && (
            <>
              <div className="row g-2">
                <div className="col-12 col-md-4">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("pdf");
                      setError(null);
                    }}
                    className={`w-100 p-3 rounded-3 border text-start h-100 ${
                      activeTab === "pdf"
                        ? "bg-cream border-2 border-[#082446]/12 text-navy"
                        : "bg-white text-secondary"
                    }`}
                  >
                    <div className="d-flex align-items-center justify-content-between mb-1">
                      <FileUp className="w-5 h-5 text-[#EA731A]" />
                      <span className="badge bg-[#EA731A] text-navy" style={{ fontSize: "10px" }}>
                        Recomendado
                      </span>
                    </div>
                    <div className="fw-bold small text-navy">1. Enviar meu edital</div>
                    <div style={{ fontSize: "0.75rem" }}>Envie o PDF oficial do seu concurso.</div>
                  </button>
                </div>

                <div className="col-12 col-md-4">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("url");
                      setError(null);
                    }}
                    className={`w-100 p-3 rounded-3 border text-start h-100 ${
                      activeTab === "url"
                        ? "bg-cream border-2 border-[#082446]/12 text-navy"
                        : "bg-white text-secondary"
                    }`}
                  >
                    <Globe className="w-5 h-5 text-[#EA731A] mb-1" />
                    <div className="fw-bold small text-navy">2. Informar o link do edital</div>
                    <div style={{ fontSize: "0.75rem" }}>Cole o link oficial publicado pela banca.</div>
                  </button>
                </div>

                <div className="col-12 col-md-4">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("catalog");
                      setError(null);
                      loadCatalog(catalogSearch);
                    }}
                    className={`w-100 p-3 rounded-3 border text-start h-100 ${
                      activeTab === "catalog"
                        ? "bg-cream border-2 border-[#082446]/12 text-navy"
                        : "bg-white text-secondary"
                    }`}
                  >
                    <Search className="w-5 h-5 text-[#EA731A] mb-1" />
                    <div className="fw-bold small text-navy">3. Escolher um concurso disponível</div>
                    <div style={{ fontSize: "0.75rem" }}>Concursos já organizados na plataforma.</div>
                  </button>
                </div>
              </div>

              {activeTab === "pdf" && (
                <div className="p-4 rounded-4 bg-cream border border-[#082446]/12 text-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="d-none"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPdf(f);
                    }}
                  />
                  <FileUp className="w-10 h-10 text-[#EA731A] mx-auto mb-2" />
                  <h3 className="h6 fw-bold text-navy mb-1">Envie o edital oficial em PDF</h3>
                  <p className="small text-secondary mb-3">
                    Lemos o edital completo, identificamos os cargos, disciplinas e organizamos todo o seu plano automaticamente.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-primary text-white fw-extrabold px-4"
                  >
                    {busy ? (
                      <span className="d-inline-flex align-items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analisando edital completo...
                      </span>
                    ) : (
                      "Selecionar PDF do Edital"
                    )}
                  </button>
                </div>
              )}

              {activeTab === "url" && (
                <form onSubmit={handleIngestUrl} className="p-4 rounded-4 bg-cream border border-[#082446]/12">
                  <label className="form-label small fw-bold text-navy">
                    Endereço oficial do edital (PDF publicado pela banca ou órgão):
                  </label>
                  <div className="input-group mb-2">
                    <input
                      type="url"
                      required
                      value={noticeUrl}
                      onChange={(e) => setNoticeUrl(e.target.value)}
                      placeholder="https://www.banca.org.br/editais/edital-oficial.pdf"
                      className="form-control"
                    />
                    <button type="submit" disabled={busy} className="btn btn-navy text-cream fw-bold">
                      {busy ? "Importando..." : "Importar Edital"}
                    </button>
                  </div>
                  <div className="small text-secondary">
                    Verificamos a segurança do link automaticamente antes de analisar o documento.
                  </div>
                </form>
              )}

              {activeTab === "catalog" && (
                <div className="d-flex flex-column gap-2">
                  <div className="input-group input-group-sm">
                    <span className="input-group-text bg-white">
                      <Search className="w-4 h-4 text-secondary" />
                    </span>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Pesquisar por órgão, concurso ou cargo..."
                      value={catalogSearch}
                      onChange={(e) => {
                        setCatalogSearch(e.target.value);
                        loadCatalog(e.target.value);
                      }}
                    />
                  </div>
                  <div style={{ maxHeight: "260px", overflowY: "auto" }} className="d-flex flex-column gap-2">
                    {loadingCatalog ? (
                      <div className="small text-secondary text-center py-4">Buscando concursos disponíveis...</div>
                    ) : catalogSourceUnavailable ? (
                      <div className="p-3 rounded-3 text-center small" style={{ backgroundColor: "#FEF2E6", border: "1px solid #F5C69A", color: "#9A4306" }}>
                        <div className="fw-bold mb-1">A fonte oficial está indisponível</div>
                        <div className="mb-2">O servidor confirmou indisponibilidade temporária da fonte oficial.</div>
                        <button type="button" onClick={() => loadCatalog(catalogSearch)} className="btn btn-sm fw-bold rounded-3 px-3" style={{ backgroundColor: "#082446", color: "#FFFFFF" }}>
                          Tentar novamente
                        </button>
                      </div>
                    ) : catalogError ? (
                      <div className="p-3 rounded-3 text-center small" style={{ backgroundColor: "#FEF2E6", border: "1px solid #F5C69A", color: "#9A4306" }}>
                        <div className="fw-bold mb-1">Não foi possível carregar os concursos</div>
                        <div className="mb-2" style={{ color: "#4A5A6E" }}>{catalogError}</div>
                        <button type="button" onClick={() => loadCatalog(catalogSearch)} className="btn btn-sm fw-bold rounded-3 px-3" style={{ backgroundColor: "#EA731A", color: "#FFFFFF", border: "none" }}>
                          Tentar novamente
                        </button>
                      </div>
                    ) : availableExams.length === 0 ? (
                      <div className="small text-secondary text-center py-4">
                        {catalogSearch.trim() ? (
                          <>
                            <div className="fw-bold text-navy mb-1">Nenhum concurso corresponde à busca &ldquo;{catalogSearch.trim()}&rdquo;.</div>
                            <button type="button" onClick={() => { setCatalogSearch(""); loadCatalog(""); }} className="btn btn-sm btn-outline-secondary mt-1">
                              Limpar busca
                            </button>
                          </>
                        ) : (
                          <div>Nenhum concurso disponível no catálogo no momento. Você pode enviar o PDF ou informar o link oficial acima.</div>
                        )}
                      </div>
                    ) : (
                      availableExams.map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => handleSelectCatalogExam(ex)}
                          className="p-3 rounded-3 border bg-white text-start d-flex justify-content-between align-items-center gap-2"
                        >
                          <div>
                            <div className="fw-bold small text-navy">{ex.title}</div>
                            <div className="text-secondary" style={{ fontSize: "0.76rem" }}>
                              {ex.organization} • Banca: {ex.board_name} • {ex.positions.length} cargo(s)
                            </div>
                          </div>
                          <span className="badge bg-cream text-navy border border-[#082446]/12">Selecionar →</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ETAPA 2 — SELEÇÃO PESQUISÁVEL DE CARGO */}
          {step === "select_position" && selectedExam && (
            <div className="d-flex flex-column gap-3">
              <div className="p-3 rounded-3 bg-cream border border-[#082446]/12 small">
                <div className="fw-bold text-navy">{selectedExam.title}</div>
                <div className="text-secondary">
                  {selectedExam.organization} • Banca: <strong>{selectedExam.board_name}</strong>
                </div>
              </div>

              {warnings.length > 0 && (
                <div className="alert alert-warning py-2 px-3 small mb-0">
                  {warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
              )}

              <div>
                <label className="form-label small fw-bold text-navy">
                  Escolha exatamente o cargo que você vai disputar ({positions.length} encontrado(s) no edital):
                </label>
                <div className="input-group input-group-sm mb-2">
                  <span className="input-group-text bg-white">
                    <Search className="w-4 h-4 text-secondary" />
                  </span>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Filtrar cargo por nome ou escolaridade..."
                    value={positionQuery}
                    onChange={(e) => setPositionQuery(e.target.value)}
                  />
                </div>
                <div
                  className="d-flex flex-column gap-2 p-2 rounded-3 border bg-light"
                  style={{ maxHeight: "250px", overflowY: "auto" }}
                >
                  {filteredPositions.map((p) => {
                    const active = selectedPositionId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPositionId(p.id)}
                        className={`p-3 rounded-3 border text-start ${
                          active ? "bg-navy text-cream border-[#082446]/12" : "bg-white text-navy"
                        }`}
                      >
                        <div className="fw-bold small">{p.title}</div>
                        <div style={{ fontSize: "0.75rem", opacity: 0.85 }}>
                          Escolaridade: {p.education_level || "Conforme edital"} • Remuneração:{" "}
                          {p.salary_raw || "Conforme edital"}
                          {typeof p.vacancies_direct === "number" && p.vacancies_direct > 0
                            ? ` • ${p.vacancies_direct} vaga(s)`
                            : ""}
                          {p.vacancies_cr ? " + CR" : ""}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="d-flex justify-content-between">
                <button
                  type="button"
                  onClick={() => setStep("choose_source")}
                  className="btn btn-sm btn-outline-secondary"
                >
                  ← Voltar
                </button>
                <button
                  type="button"
                  disabled={!selectedPositionId || busy}
                  onClick={handleConfirmPosition}
                  className="btn btn-primary text-white fw-extrabold px-4"
                >
                  {busy ? "Configurando cargo..." : "Confirmar Cargo e Continuar →"}
                </button>
              </div>
            </div>
          )}

          {/* ETAPA 3 — DIAGNÓSTICO RÁPIDO OPCIONAL */}
          {step === "diagnostic" && (
            <div className="d-flex flex-column gap-3">
              <div className="small text-secondary">
                Para adaptar seu plano de estudos à sua rotina, responda rapidamente (você pode pular e ajustar depois):
              </div>

              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label className="form-label small fw-bold text-navy">
                    Quantas horas você pode estudar por dia? ({hoursPerDay}h/dia)
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    value={hoursPerDay}
                    onChange={(e) => setHoursPerDay(parseFloat(e.target.value))}
                    className="form-range"
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label small fw-bold text-navy">
                    Seu nível atual de preparação:
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={perceivedLevel}
                    onChange={(e) => setPerceivedLevel(e.target.value)}
                  >
                    <option value="iniciante">Iniciante (começando agora)</option>
                    <option value="intermediario">Intermediário (já estudei algumas matérias)</option>
                    <option value="avancado">Avançado (foco em revisão e questões)</option>
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label small fw-bold text-navy">Dias disponíveis na semana:</label>
                  <div className="d-flex flex-wrap gap-2">
                    {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => {
                      const on = availableDays.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDay(d)}
                          className={`btn btn-sm ${on ? "btn-navy text-cream" : "btn-outline-secondary"}`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="d-flex flex-wrap justify-content-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveDiagnostic(true)}
                  className="btn btn-sm btn-outline-secondary"
                >
                  Pular por enquanto
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveDiagnostic(false)}
                  className="btn btn-primary text-white fw-extrabold px-4"
                >
                  Salvar e Preparar Meu Ambiente →
                </button>
              </div>
            </div>
          )}

          {/* ETAPA 4 — PREPARAÇÃO EM TEMPO REAL */}
          {step === "preparing" && (
            <div className="d-flex flex-column gap-3">
              <div className="d-flex flex-column gap-2">
                {PROGRESS_LABELS.map((item) => {
                  const st = stepsProgress[item.key] || "pending";
                  const isDone = st === "completed";
                  const isRunning = st === "running";
                  return (
                    <div
                      key={item.key}
                      className={`p-2 px-3 rounded-3 border d-flex align-items-center justify-content-between small ${
                        isDone ? "bg-cream border-[#082446]/12 text-navy fw-semibold" : "bg-white text-secondary"
                      }`}
                    >
                      <span className="d-inline-flex align-items-center gap-2">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-success" />
                        ) : isRunning ? (
                          <Loader2 className="w-4 h-4 text-[#EA731A] animate-spin" />
                        ) : (
                          <Circle className="w-4 h-4 text-secondary opacity-50" />
                        )}
                        <span>{item.label}</span>
                      </span>
                      <span style={{ fontSize: "0.72rem" }}>
                        {isDone ? "Concluído" : isRunning ? "Em andamento" : "Na fila"}
                      </span>
                    </div>
                  );
                })}
              </div>

              {envReady && (
                <div className="p-3 rounded-4 bg-[#082446] text-white border border-[#082446]/12">
                  <div className="fw-extrabold text-[#EA731A] mb-1">
                    Seu ambiente de estudos já está disponível.
                  </div>
                  <p className="small mb-3 opacity-90">
                    Você pode começar agora. Continuaremos aprimorando sua preparação com novas análises e materiais.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onCompleted();
                      onClose(false);
                    }}
                    className="btn btn-primary text-white fw-extrabold"
                  >
                    Começar meus estudos agora →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
