"use client";

import { useStudyContext } from "@/contexts/study-context";
import { useEntitlements } from "@/contexts/entitlements-context";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  FileText,
  Filter,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  MapPin,
  PlusCircle,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

interface PositionItem {
  id: string | null;
  title: string;
  education_level: string;
  vacancies_direct: number;
  salary_raw: string;
}

interface DisciplineItem {
  id: string;
  name: string;
  weight: number;
  topics_count: number;
  topics: string[];
}

interface CatalogExam {
  id: string;
  title: string;
  organization: string;
  board_name: string;
  notice_number: string;
  notice_version: number;
  year: number;
  state: string;
  positions: PositionItem[];
  primary_position: string;
  education_level: string;
  processing_status: string;
  questions_count: number;
  disciplines_count: number;
  topics_count: number;
  has_study_plan: boolean;
  updated_at: string;
  is_in_user_exams: boolean;
  disciplines: DisciplineItem[];
}

interface MyExamItem {
  user_exam_id: string;
  exam_id: string;
  title: string;
  organization: string;
  board_name: string;
  year: number;
  position_title: string;
  study_plan_id: string | null;
  questions_answered_by_user: number;
  questions_correct_by_user: number;
  joined_at: string | null;
}

interface JobEventItem {
  id: string;
  stage: string;
  message: string;
  duration_ms: number;
  created_at: string | null;
}

interface ProcessingJobItem {
  id: string;
  exam_id: string | null;
  status: string;
  current_stage_message: string;
  completed_steps: number;
  total_steps: number;
  progress_percent: number;
  estimated_minutes: number | null;
  estimated_message: string | null;
  is_duplicate_reused: boolean;
  dedup_resolution: string | null;
  retry_count: number;
  error_message: string | null;
  created_at: string | null;
  completed_at: string | null;
  events: JobEventItem[];
}

interface UploadNoticeResponse {
  job_id: string;
  status: string;
  is_duplicate_reused: boolean;
  dedup_resolution: string;
  exam_id: string | null;
  title: string;
  message: string;
  estimated_minutes: number | null;
  estimated_message: string | null;
}

export default function ConcursosCatalogPage() {
  const { openSelectorModal, activeContext } = useStudyContext();
  const { entitlements, refreshEntitlements, openUpgradeModal } = useEntitlements();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"catalog" | "my_exams" | "jobs">("catalog");
  const [exams, setExams] = useState<CatalogExam[]>([]);
  const [myExams, setMyExams] = useState<MyExamItem[]>([]);
  const [jobs, setJobs] = useState<ProcessingJobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Filtros do Catálogo Centralizado
  const [search, setSearch] = useState("");
  const [filterBoard, setFilterBoard] = useState("");
  const [filterOrg, setFilterOrg] = useState("");
  const [filterPosition, setFilterPosition] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterState, setFilterState] = useState("");

  // Expansão de Conteúdo Programático por concurso
  const [expandedExamId, setExpandedExamId] = useState<string | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  // Upload de Novo Edital + Card Não-Intrusivo de Processamento Assíncrono
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [positionTitle, setPositionTitle] = useState("");
  const [isRectification, setIsRectification] = useState(false);
  const [isSharedCatalog, setIsSharedCatalog] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [latestUploadReceipt, setLatestUploadReceipt] = useState<UploadNoticeResponse | null>(null);

  // Limites por plano de pagamento (Trimestral = 1, Semestral = 3, Anual = Ilimitados)
  const planCode = (entitlements?.plan_code || "TRIMESTRAL").toUpperCase();
  const planLabel = entitlements?.plan_label || "Plano Trimestral";
  const maxActiveExams = entitlements?.quotas?.max_active_exams ?? (planCode === "ANUAL" ? 999 : planCode === "SEMESTRAL" ? 3 : 1);
  const isUnlimitedPlan = planCode === "ANUAL" || maxActiveExams >= 99 || maxActiveExams < 0;
  const activeExamsCount = Math.max(myExams.length, entitlements?.usage?.active_exams ?? 0);
  const hasReachedPlanLimit = !isUnlimitedPlan && activeExamsCount >= maxActiveExams;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get("importar") === "1") {
        setShowUploadForm(true);
      }
    }
  }, []);

  const loadAllData = async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (filterBoard.trim()) params.set("board", filterBoard.trim());
      if (filterOrg.trim()) params.set("organization", filterOrg.trim());
      if (filterPosition.trim()) params.set("position", filterPosition.trim());
      if (filterYear.trim()) params.set("year", filterYear.trim());
      if (filterState.trim()) params.set("state", filterState.trim());

      const [catalogRes, myRes, jobsRes] = await Promise.all([
        fetchApi<CatalogExam[]>(`/catalog/exams?${params.toString()}`),
        fetchApi<MyExamItem[]>("/catalog/my-exams"),
        fetchApi<ProcessingJobItem[]>("/catalog/jobs"),
      ]);

      setExams(Array.isArray(catalogRes) ? catalogRes : []);
      setMyExams(Array.isArray(myRes) ? myRes : []);
      setJobs(Array.isArray(jobsRes) ? jobsRes : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao carregar o catálogo de concursos.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, [search, filterBoard, filterOrg, filterPosition, filterYear, filterState]);

  // Atualiza automaticamente se houver jobs em execução
  useEffect(() => {
    const hasRunning = jobs.some(
      (j) => j.status !== "COMPLETED" && j.status !== "FAILED"
    );
    if (!hasRunning) return;
    const interval = setInterval(() => {
      loadAllData();
    }, 3000);
    return () => clearInterval(interval);
  }, [jobs]);

  const handleJoinExam = async (examId: string, alreadyJoined: boolean = false) => {
    if (!alreadyJoined && hasReachedPlanLimit) {
      const nextPlan = planCode === "TRIMESTRAL" ? "SEMESTRAL" : "ANUAL";
      const nextLimitText = nextPlan === "SEMESTRAL" ? "até 3 concursos simultâneos" : "concursos ilimitados";
      openUpgradeModal({
        required_plan: nextPlan,
        current_plan: planCode,
        title: "Limite de concursos do seu plano atingido",
        message: `Seu ${planLabel} permite até ${maxActiveExams} ${maxActiveExams === 1 ? "concurso ativo" : "concursos ativos"} por vez. Faça upgrade para o Plano ${nextPlan === "SEMESTRAL" ? "Semestral" : "Anual"} para estudar ${nextLimitText}, ou remova um concurso em "Meus Concursos".`,
      });
      return;
    }

    setJoiningId(examId);
    setErrorMsg(null);
    setSuccessBanner(null);
    try {
      const res = await fetchApi<{ message: string; exam_title: string }>(
        `/catalog/exams/${examId}/join`,
        {
          method: "POST",
          body: JSON.stringify({}),
        }
      );
      setSuccessBanner(
        res.message ||
          "Concurso adicionado aos seus estudos pessoais! Seu plano de estudos já está disponível."
      );
      await Promise.all([loadAllData(), refreshEntitlements()]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível adicionar o concurso."
      );
    } finally {
      setJoiningId(null);
    }
  };

  const handleRemoveMyExam = async (examId: string) => {
    try {
      await fetchApi(`/catalog/my-exams/${examId}`, { method: "DELETE" });
      setSuccessBanner(
        "Concurso removido da sua lista pessoal. Você já liberou uma vaga no seu plano."
      );
      await Promise.all([loadAllData(), refreshEntitlements()]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível remover o concurso."
      );
    }
  };

  const handleUploadNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg("Selecione o arquivo PDF ou TXT do edital antes de enviar.");
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    setSuccessBanner(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (positionTitle.trim()) {
        formData.append("position_title", positionTitle.trim());
      }
      formData.append("is_rectification", String(isRectification));
      formData.append("is_shared_catalog", String(isSharedCatalog));

      const token =
        typeof window !== "undefined" ? localStorage.getItem("concurso_token") : null;
      const resp = await fetch("/api/v1/catalog/upload-notice", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      const data = await resp.json();
      if (!resp.ok) {
        const detail =
          typeof data?.detail === "object"
            ? data.detail.message
            : data?.detail || "Falha ao enviar edital.";
        throw new Error(detail);
      }

      setLatestUploadReceipt(data as UploadNoticeResponse);
      setSelectedFile(null);
      setPositionTitle("");
      setShowUploadForm(false);
      await loadAllData();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro durante o envio do edital."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await fetchApi(`/catalog/jobs/${jobId}/retry`, { method: "POST" });
      await loadAllData();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao tentar reprocessar a tarefa."
      );
    }
  };

  const renderStatusBadge = (status: string) => {
    if (status === "COMPLETED") {
      return (
        <span className="badge rounded-pill bg-emerald text-white d-inline-flex align-items-center gap-1 px-2 py-1">
          <CheckCircle2 className="w-3 h-3" />
          Concluído e Validado
        </span>
      );
    }
    if (status === "FAILED") {
      return (
        <span className="badge rounded-pill bg-danger text-white px-2 py-1">
          Falha no Processamento
        </span>
      );
    }
    return (
      <span className="badge rounded-pill bg-gold text-navy d-inline-flex align-items-center gap-1 px-2 py-1">
        <Loader2 className="w-3 h-3 animate-spin" />
        Em Processamento ({status})
      </span>
    );
  };

  const activeTrackedJob = latestUploadReceipt
    ? jobs.find((j) => j.id === latestUploadReceipt.job_id)
    : jobs.find((j) => j.status !== "COMPLETED" && j.status !== "FAILED");

  return (
    <div className="container-fluid py-3 px-2 px-md-4">
      {/* Cabeçalho Principal */}
      <div className="card border-navy bg-navy text-white rounded-4 shadow-sm mb-4">
        <div className="card-body p-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 badge bg-gold text-navy fw-bold px-3 py-1 rounded-pill mb-2">
              <Award className="w-3.5 h-3.5" />
              BASE DE CONHECIMENTO COMPARTILHADA & CUMULATIVA
            </div>
            <h1 className="h3 fw-bold text-gold mb-1">CONCURSOS DISPONÍVEIS</h1>
            <p className="text-cream opacity-75 mb-0 small">
              Consulte todos os concursos públicos cadastrados e validados no catálogo da plataforma,
              adicione um certame existente aos seus estudos ou envie um novo edital para processamento autônomo.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowUploadForm((prev) => !prev)}
              className="btn btn-gold text-navy fw-bold d-inline-flex align-items-center gap-2 px-4 py-2 rounded-3 shadow-sm"
            >
              <Upload className="w-4 h-4" />
              Enviar Edital Não Cadastrado
            </button>
          </div>
        </div>
      </div>

      {/* Faixa de Limite de Concursos por Plano (Trimestral, Semestral, Anual) */}
      <div className="card border border-gold bg-cream rounded-4 shadow-sm mb-4">
        <div className="card-body p-3 p-md-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div className="d-flex align-items-start gap-3">
            <div
              className="rounded-3 bg-navy text-gold d-flex align-items-center justify-content-center shrink-0"
              style={{ width: "42px", height: "42px" }}
            >
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                <span className="fw-extrabold text-navy small">{planLabel}</span>
                <span
                  className={`badge rounded-pill px-2.5 py-1 ${
                    hasReachedPlanLimit
                      ? "bg-warning text-navy fw-bold"
                      : "bg-forest text-gold fw-bold"
                  }`}
                >
                  {isUnlimitedPlan
                    ? `${activeExamsCount} ${activeExamsCount === 1 ? "concurso ativo" : "concursos ativos"} • Ilimitados`
                    : `${activeExamsCount} de ${maxActiveExams} ${maxActiveExams === 1 ? "concurso ativo" : "concursos ativos"}`}
                </span>
              </div>
              <div className="d-flex flex-wrap gap-2 small text-secondary">
                <span className={planCode === "TRIMESTRAL" ? "fw-bold text-navy" : ""}>
                  Trimestral: <strong>1 concurso</strong>
                </span>
                <span>•</span>
                <span className={planCode === "SEMESTRAL" ? "fw-bold text-navy" : ""}>
                  Semestral: <strong>até 3 concursos</strong>
                </span>
                <span>•</span>
                <span className={planCode === "ANUAL" ? "fw-bold text-navy" : ""}>
                  Anual: <strong>ilimitados</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 shrink-0">
            {!isUnlimitedPlan && (
              <Link
                href="/assinatura"
                className="btn btn-sm btn-navy text-gold fw-bold px-3 py-2 rounded-3 d-inline-flex align-items-center gap-1.5"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Liberar mais concursos</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Card Não-Intrusivo de Recebimento e Progresso Assíncrono (Seções 10 e 11) */}
      {(latestUploadReceipt || activeTrackedJob) && (
        <div className="card border-gold bg-cream rounded-4 shadow-sm mb-4">
          <div className="card-body p-4">
            {activeTrackedJob?.status === "COMPLETED" ||
            latestUploadReceipt?.status === "COMPLETED" ? (
              <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <CheckCircle2 className="w-5 h-5 text-emerald" />
                    <h2 className="h5 fw-bold text-navy mb-0">
                      Seu plano de estudos está pronto!
                    </h2>
                  </div>
                  <p className="text-charcoal small mb-0">
                    Concluímos a análise do edital e organizamos os conteúdos necessários para sua preparação.
                    Seu plano de estudos já está disponível.
                  </p>
                </div>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    onClick={() => router.push("/cronograma")}
                    className="btn btn-navy text-gold fw-bold px-4 py-2 rounded-3"
                  >
                    ACESSAR MEU PLANO DE ESTUDOS
                  </button>
                  <button
                    type="button"
                    onClick={() => setLatestUploadReceipt(null)}
                    className="btn btn-outline-secondary btn-sm rounded-3"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <h2 className="h5 fw-bold text-navy mb-0 d-flex align-items-center gap-2">
                    <Sparkles className="w-5 h-5 text-gold" />
                    {latestUploadReceipt?.title || "Seu edital foi recebido!"}
                  </h2>
                  <span className="badge bg-navy text-gold rounded-pill px-3 py-1">
                    Etapa {activeTrackedJob?.completed_steps ?? 1} de{" "}
                    {activeTrackedJob?.total_steps ?? 8} (
                    {activeTrackedJob?.progress_percent ?? 12}%)
                  </span>
                </div>
                <p className="text-charcoal small mb-2">
                  Nossa Inteligência Artificial está analisando o documento, identificando as disciplinas,
                  organizando os conteúdos e preparando seu plano de estudos. Você pode continuar utilizando
                  outras áreas da plataforma enquanto o processamento acontece.
                </p>
                <div className="progress mb-2" style={{ height: "10px" }}>
                  <div
                    className="progress-bar bg-navy"
                    role="progressbar"
                    style={{ width: `${activeTrackedJob?.progress_percent ?? 15}%` }}
                  />
                </div>
                <div className="d-flex flex-wrap align-items-center justify-content-between small text-secondary">
                  <span className="fw-semibold text-navy">
                    Status atual:{" "}
                    {activeTrackedJob?.current_stage_message ||
                      "Extraindo informações do edital."}
                  </span>
                  <span>
                    <Clock className="w-3.5 h-3.5 me-1 d-inline" />
                    {activeTrackedJob?.estimated_message ||
                      latestUploadReceipt?.estimated_message ||
                      "Estamos calculando o tempo necessário para processar seu edital."}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Formulário de Envio de Novo Edital / Retificação / Novo Cargo */}
      {showUploadForm && (
        <div className="card border-navy rounded-4 shadow-sm mb-4 bg-white">
          <div className="card-header bg-navy text-gold fw-bold py-3 px-4 d-flex align-items-center justify-content-between">
            <span>Enviar Novo Edital ou Retificação para o Catálogo</span>
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="btn btn-sm btn-outline-light py-0 px-2"
            >
              Fechar
            </button>
          </div>
          <div className="card-body p-4">
            <form onSubmit={handleUploadNotice} className="row g-3">
              <div className="col-12 col-md-6">
                <label className="form-label fw-bold text-navy small">
                  Arquivo do Edital (PDF ou TXT) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.txt,.md"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="form-control border-navy"
                  required
                />
                <div className="form-text small">
                  O sistema calcula automaticamente o hash SHA-256 e verifica duplicidades antes de acionar a IA.
                </div>
              </div>

              <div className="col-12 col-md-6">
                <label className="form-label fw-bold text-navy small">
                  Cargo ou Especialidade Específica (Opcional)
                </label>
                <input
                  type="text"
                  value={positionTitle}
                  onChange={(e) => setPositionTitle(e.target.value)}
                  placeholder="Ex: Professor de Matemática, Analista Judiciário..."
                  className="form-control border-navy"
                />
                <div className="form-text small">
                  Se o edital possuir vários cargos, informe o cargo desejado para vincular o conteúdo específico.
                </div>
              </div>

              <div className="col-12 col-md-6 d-flex align-items-center gap-4">
                <div className="form-check">
                  <input
                    id="chkRectification"
                    type="checkbox"
                    checked={isRectification}
                    onChange={(e) => setIsRectification(e.target.checked)}
                    className="form-check-input"
                  />
                  <label htmlFor="chkRectification" className="form-check-label small fw-semibold text-navy">
                    Este documento é uma Retificação de edital já existente
                  </label>
                </div>

                <div className="form-check">
                  <input
                    id="chkShared"
                    type="checkbox"
                    checked={isSharedCatalog}
                    onChange={(e) => setIsSharedCatalog(e.target.checked)}
                    className="form-check-input"
                  />
                  <label htmlFor="chkShared" className="form-check-label small fw-semibold text-navy">
                    Publicar no Catálogo Compartilhado após validação
                  </label>
                </div>
              </div>

              <div className="col-12 col-md-6 d-flex justify-content-md-end align-items-center gap-2">
                <button
                  type="submit"
                  disabled={uploading}
                  className="btn btn-navy text-gold fw-bold px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verificando SHA-256 e Enfileirando...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Iniciar Processamento Inteligente
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Alertas de Feedback */}
      {errorMsg && (
        <div className="alert alert-danger rounded-3 d-flex align-items-center justify-content-between mb-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            className="btn-close"
            onClick={() => setErrorMsg(null)}
          />
        </div>
      )}
      {successBanner && (
        <div className="alert alert-success rounded-3 d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{successBanner}</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/cronograma")}
              className="btn btn-sm btn-navy text-gold fw-bold"
            >
              Ver Plano de Estudos
            </button>
            <button
              type="button"
              className="btn-close"
              onClick={() => setSuccessBanner(null)}
            />
          </div>
        </div>
      )}

      {/* Abas de Navegação */}
      <ul className="nav nav-pills gap-2 mb-4">
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={`nav-link fw-bold rounded-3 px-4 py-2 ${
              activeTab === "catalog"
                ? "bg-navy text-gold shadow-sm"
                : "bg-white text-navy border"
            }`}
          >
            Concursos Disponíveis ({exams.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("my_exams")}
            className={`nav-link fw-bold rounded-3 px-4 py-2 ${
              activeTab === "my_exams"
                ? "bg-navy text-gold shadow-sm"
                : "bg-white text-navy border"
            }`}
          >
            Meus Estudos Pessoais ({myExams.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            onClick={() => setActiveTab("jobs")}
            className={`nav-link fw-bold rounded-3 px-4 py-2 ${
              activeTab === "jobs"
                ? "bg-navy text-gold shadow-sm"
                : "bg-white text-navy border"
            }`}
          >
            Fila de Processamento IA ({jobs.length})
          </button>
        </li>
      </ul>

      {/* ABA 1: CONCURSOS DISPONÍVEIS (CATÁLOGO CENTRALIZADO) */}
      {activeTab === "catalog" && (
        <>
          {/* Barra de Pesquisa e 6 Filtros Combinados */}
          <div className="card border-0 shadow-sm rounded-4 mb-4 bg-white">
            <div className="card-body p-3 p-md-4">
              <div className="d-flex align-items-center gap-2 mb-3 text-navy fw-bold small">
                <Filter className="w-4 h-4 text-gold" />
                PESQUISAR E FILTRAR CONCURSOS NO CATÁLOGO
              </div>
              <div className="row g-2">
                <div className="col-12 col-md-4">
                  <div className="input-group input-group-sm">
                    <span className="input-group-text bg-cream border-end-0">
                      <Search className="w-4 h-4 text-navy" />
                    </span>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Pesquisar pelo nome do concurso..."
                      className="form-control border-start-0"
                    />
                  </div>
                </div>
                <div className="col-6 col-md-2">
                  <input
                    type="text"
                    value={filterBoard}
                    onChange={(e) => setFilterBoard(e.target.value)}
                    placeholder="Filtrar Banca (ex: LEGALLE)"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-6 col-md-2">
                  <input
                    type="text"
                    value={filterOrg}
                    onChange={(e) => setFilterOrg(e.target.value)}
                    placeholder="Filtrar Órgão..."
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-6 col-md-2">
                  <input
                    type="text"
                    value={filterPosition}
                    onChange={(e) => setFilterPosition(e.target.value)}
                    placeholder="Filtrar Cargo..."
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-3 col-md-1">
                  <input
                    type="number"
                    value={filterYear}
                    onChange={(e) => setFilterYear(e.target.value)}
                    placeholder="Ano"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-3 col-md-1">
                  <input
                    type="text"
                    value={filterState}
                    onChange={(e) => setFilterState(e.target.value)}
                    placeholder="UF (RS, BR)"
                    maxLength={2}
                    className="form-control form-control-sm text-uppercase"
                  />
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <Loader2 className="w-8 h-8 text-navy animate-spin mx-auto mb-2" />
              <p className="text-secondary small">Consultando catálogo de concursos...</p>
            </div>
          ) : exams.length === 0 ? (
            <div className="card border-0 shadow-sm rounded-4 p-5 text-center bg-white">
              <p className="text-secondary mb-3">
                Nenhum concurso encontrado para os filtros selecionados.
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => setShowUploadForm(true)}
                  className="btn btn-navy text-gold fw-bold px-4 py-2 rounded-3"
                >
                  Enviar Novo Edital para o Catálogo
                </button>
              </div>
            </div>
          ) : (
            <div className="row g-4">
              {exams.map((ex) => {
                const isExpanded = expandedExamId === ex.id;
                return (
                  <div key={ex.id} className="col-12">
                    <div className="card border-navy rounded-4 shadow-sm bg-white overflow-hidden">
                      <div className="card-body p-4">
                        <div className="d-flex flex-column flex-lg-row align-items-lg-start justify-content-between gap-3">
                          <div className="flex-grow-1">
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                              <span className="badge bg-navy text-gold fw-bold px-3 py-1 rounded-pill">
                                Banca: {ex.board_name}
                              </span>
                              <span className="badge bg-cream text-navy border border-navy px-2.5 py-1 rounded-pill">
                                Edital Nº {ex.notice_number} (v{ex.notice_version})
                              </span>
                              <span className="badge bg-cream text-navy border px-2.5 py-1 rounded-pill">
                                <Calendar className="w-3 h-3 me-1 d-inline" />
                                Ano: {ex.year}
                              </span>
                              <span className="badge bg-cream text-navy border px-2.5 py-1 rounded-pill">
                                <MapPin className="w-3 h-3 me-1 d-inline" />
                                UF: {ex.state}
                              </span>
                              {renderStatusBadge(ex.processing_status)}
                            </div>

                            <h2 className="h5 fw-bold text-navy mb-2">{ex.title}</h2>

                            <div className="row g-2 small text-charcoal mb-3">
                              <div className="col-12 col-sm-6 col-md-4 d-flex align-items-center gap-1.5">
                                <Building2 className="w-4 h-4 text-gold flex-shrink-0" />
                                <span>
                                  <strong>Órgão:</strong> {ex.organization}
                                </span>
                              </div>
                              <div className="col-12 col-sm-6 col-md-4 d-flex align-items-center gap-1.5">
                                <GraduationCap className="w-4 h-4 text-gold flex-shrink-0" />
                                <span>
                                  <strong>Cargo / Escolaridade:</strong> {ex.primary_position} ({ex.education_level})
                                </span>
                              </div>
                              <div className="col-12 col-sm-6 col-md-4 d-flex align-items-center gap-1.5">
                                <Clock className="w-4 h-4 text-gold flex-shrink-0" />
                                <span>
                                  <strong>Última atualização:</strong>{" "}
                                  {new Date(ex.updated_at).toLocaleDateString("pt-BR")}
                                </span>
                              </div>
                            </div>

                            {/* Estatísticas Reais do Banco de Dados */}
                            <div className="d-flex flex-wrap gap-2">
                              <span className="badge bg-light text-navy border px-3 py-2 rounded-3">
                                <BookOpen className="w-3.5 h-3.5 me-1 text-gold d-inline" />
                                <strong>{ex.disciplines_count}</strong> Disciplinas ({ex.topics_count} tópicos)
                              </span>
                              <span className="badge bg-light text-navy border px-3 py-2 rounded-3">
                                <Layers className="w-3.5 h-3.5 me-1 text-gold d-inline" />
                                <strong>{ex.questions_count}</strong> Questões na Base Permanente
                              </span>
                              <span className="badge bg-light text-navy border px-3 py-2 rounded-3">
                                <FileText className="w-3.5 h-3.5 me-1 text-emerald d-inline" />
                                Plano de Estudos:{" "}
                                <strong>{ex.has_study_plan ? "Disponível" : "Em estruturação"}</strong>
                              </span>
                            </div>
                          </div>

                          {/* Botões de Ação do Concurso */}
                          <div className="d-flex flex-column gap-2" style={{ minWidth: "240px" }}>
                            {ex.is_in_user_exams ? (
                              <div className="d-flex flex-column gap-1.5 w-100">
                                <button
                                  type="button"
                                  onClick={() => router.push("/cronograma")}
                                  className="btn btn-emerald text-white fw-bold d-flex align-items-center justify-content-center gap-2 py-2 px-3 rounded-3"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  Já nos Meus Estudos (Abrir Plano)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleJoinExam(ex.id, true)}
                                  className="btn btn-outline-light border-gold text-gold hover:bg-gold hover:text-navy fw-semibold small py-1 px-2 rounded-3"
                                >
                                  Alterar Cargo Deste Edital
                                </button>
                              </div>
                            ) : hasReachedPlanLimit ? (
                              <button
                                type="button"
                                onClick={() => handleJoinExam(ex.id, false)}
                                className="btn btn-gold text-navy fw-bold d-flex align-items-center justify-content-center gap-2 py-2 px-3 rounded-3"
                              >
                                <Lock className="w-4 h-4" />
                                <span>Limite do plano • Fazer upgrade</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={joiningId === ex.id || ex.processing_status !== "COMPLETED"}
                                onClick={() => handleJoinExam(ex.id, false)}
                                className="btn btn-navy text-gold fw-bold d-flex align-items-center justify-content-center gap-2 py-2 px-3 rounded-3"
                              >
                                {joiningId === ex.id ? (
                                  <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Vinculando...
                                  </>
                                ) : (
                                  <>
                                    <PlusCircle className="w-4 h-4" />
                                    Adicionar aos Meus Estudos
                                  </>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedExamId(isExpanded ? null : ex.id)
                              }
                              className="btn btn-outline-secondary btn-sm d-flex align-items-center justify-content-center gap-1 py-2 rounded-3 text-navy fw-semibold"
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="w-4 h-4" />
                                  Ocultar Conteúdo Programático
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-4 h-4" />
                                  Consultar Conteúdo e Cargos
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Gaveta de Conteúdo Programático e Cargos */}
                        {isExpanded && (
                          <div className="mt-4 pt-3 border-top">
                            <div className="row g-3">
                              <div className="col-12 col-md-4">
                                <h3 className="h6 fw-bold text-navy mb-2">
                                  Cargos Vinculados ao Concurso ({ex.positions.length})
                                </h3>
                                <div className="list-group list-group-flush border rounded-3">
                                  {ex.positions.map((p, idx) => (
                                    <div key={idx} className="list-group-item small">
                                      <div className="fw-bold text-navy">{p.title}</div>
                                      <div className="text-secondary" style={{ fontSize: "12px" }}>
                                        Escolaridade: {p.education_level} • Vagas: {p.vacancies_direct}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="col-12 col-md-8">
                                <div className="d-flex align-items-center justify-content-between mb-2">
                                  <h3 className="h6 fw-bold text-navy mb-0">
                                    Disciplinas e Conteúdo Programático Verticalizado
                                  </h3>
                                  <button
                                    type="button"
                                    onClick={() => router.push("/questoes")}
                                    className="btn btn-sm btn-gold text-navy fw-bold"
                                  >
                                    Praticar Questões deste Concurso
                                  </button>
                                </div>
                                <div className="row g-2">
                                  {ex.disciplines.map((d) => (
                                    <div key={d.id} className="col-12 col-sm-6">
                                      <div className="p-3 border rounded-3 bg-cream h-100">
                                        <div className="d-flex align-items-center justify-content-between mb-1">
                                          <span className="fw-bold text-navy small">{d.name}</span>
                                          <span className="badge bg-navy text-gold" style={{ fontSize: "10px" }}>
                                            Peso {d.weight}
                                          </span>
                                        </div>
                                        <div className="text-secondary" style={{ fontSize: "12px" }}>
                                          {d.topics.slice(0, 5).map((t, i) => (
                                            <div key={i} className="text-truncate">
                                              • {t}
                                            </div>
                                          ))}
                                          {d.topics_count > 5 && (
                                            <div className="fst-italic mt-1">
                                              + {d.topics_count - 5} tópicos no plano de estudos
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ABA 2: MEUS ESTUDOS PESSOAIS */}
      {activeTab === "my_exams" && (
        <div className="row g-3">
          {myExams.length === 0 ? (
            <div className="col-12">
              <div className="card border-0 shadow-sm rounded-4 p-5 text-center bg-white">
                <p className="text-secondary mb-3">
                  Você ainda não vinculou nenhum concurso aos seus estudos pessoais.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("catalog")}
                    className="btn btn-navy text-gold fw-bold px-4 py-2 rounded-3"
                  >
                    Explorar Concursos Disponíveis
                  </button>
                </div>
              </div>
            </div>
          ) : (
            myExams.map((item) => (
              <div key={item.user_exam_id} className="col-12 col-md-6">
                <div className="card border-navy rounded-4 shadow-sm bg-white h-100">
                  <div className="card-body p-4 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-2">
                        <span className="badge bg-navy text-gold rounded-pill px-3 py-1">
                          {item.board_name} • {item.year}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveMyExam(item.exam_id)}
                          className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                          title="Remover apenas da minha lista pessoal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remover dos Meus Estudos
                        </button>
                      </div>
                      <h3 className="h5 fw-bold text-navy mb-1">{item.title}</h3>
                      <p className="text-secondary small mb-3">
                        Órgão: {item.organization} • Cargo: {item.position_title}
                      </p>
                      <div className="d-flex gap-2 mb-3">
                        <span className="badge bg-cream text-navy border px-3 py-2">
                          Questões Respondidas por Você:{" "}
                          <strong>{item.questions_answered_by_user}</strong>
                        </span>
                        <span className="badge bg-cream text-emerald border px-3 py-2">
                          Acertos Individuais:{" "}
                          <strong>{item.questions_correct_by_user}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        onClick={() => router.push("/cronograma")}
                        className="btn btn-navy text-gold fw-bold flex-grow-1"
                      >
                        ACESSAR MEU PLANO DE ESTUDOS
                      </button>
                      <button
                        type="button"
                        onClick={() => router.push("/questoes")}
                        className="btn btn-outline-secondary text-navy fw-bold"
                      >
                        Iniciar Simulado
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ABA 3: FILA DE PROCESSAMENTO EM SEGUNDO PLANO (8 ETAPAS VERIFICÁVEIS) */}
      {activeTab === "jobs" && (
        <div className="row g-3">
          {jobs.length === 0 ? (
            <div className="col-12">
              <div className="card border-0 shadow-sm rounded-4 p-5 text-center bg-white">
                <p className="text-secondary mb-0">
                  Nenhuma tarefa de processamento registrada até o momento.
                </p>
              </div>
            </div>
          ) : (
            jobs.map((job) => (
              <div key={job.id} className="col-12">
                <div className="card border-navy rounded-4 shadow-sm bg-white">
                  <div className="card-body p-4">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                      <div className="d-flex align-items-center gap-2">
                        {renderStatusBadge(job.status)}
                        {job.is_duplicate_reused && (
                          <span className="badge bg-navy text-gold rounded-pill px-3 py-1">
                            Duplicidade Detectada: Reutilizado sem Reprocessar IA ({job.dedup_resolution})
                          </span>
                        )}
                      </div>
                      <span className="text-secondary small">
                        SHA-256: <code>{job.id.slice(0, 8)}</code> • Etapas:{" "}
                        <strong>
                          {job.completed_steps}/{job.total_steps} ({job.progress_percent}%)
                        </strong>
                      </span>
                    </div>

                    <p className="fw-bold text-navy mb-2">{job.current_stage_message}</p>

                    <div className="progress mb-3" style={{ height: "8px" }}>
                      <div
                        className={`progress-bar ${
                          job.status === "COMPLETED"
                            ? "bg-success"
                            : job.status === "FAILED"
                            ? "bg-danger"
                            : "bg-navy"
                        }`}
                        style={{ width: `${job.progress_percent}%` }}
                      />
                    </div>

                    {job.events && job.events.length > 0 && (
                      <div className="bg-cream p-3 rounded-3 border small">
                        <div className="fw-bold text-navy mb-1">
                          Histórico Auditável de Etapas no Banco:
                        </div>
                        {job.events.map((ev) => (
                          <div key={ev.id} className="text-charcoal d-flex justify-content-between py-0.5">
                            <span>
                              • <strong>[{ev.stage}]</strong> {ev.message}
                            </span>
                            {ev.duration_ms > 0 && (
                              <span className="text-secondary">{ev.duration_ms} ms</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 d-flex justify-content-end gap-2">
                      {job.status === "FAILED" && (
                        <button
                          type="button"
                          onClick={() => handleRetryJob(job.id)}
                          className="btn btn-sm btn-warning fw-bold d-inline-flex align-items-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Reprocessar Tarefa
                        </button>
                      )}
                      {job.status === "COMPLETED" && (
                        <button
                          type="button"
                          onClick={() => router.push("/cronograma")}
                          className="btn btn-sm btn-navy text-gold fw-bold"
                        >
                          ACESSAR MEU PLANO DE ESTUDOS
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
