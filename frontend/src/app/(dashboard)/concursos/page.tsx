"use client";

import { useStudyContext } from "@/contexts/study-context";
import { useEntitlements } from "@/contexts/entitlements-context";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { fetchApi, getCsrfHeaders } from "@/lib/api";
import { EditalToSessionWizard } from "@/components/concursos/edital-to-session-wizard";
import { AlignmentBadge } from "@/components/ui/alignment-badge";
import { subscriberStyles } from "@/components/subscriber";

interface PositionItem {
  id: string | null;
  title: string;
  education_level: string;
  vacancies_direct: number;
  vacancies_cr?: boolean;
  salary_raw: string;
}

interface DisciplineItem {
  id: string;
  name: string;
  weight: number;
  topics_count: number;
  topics: string[];
}

interface ExamDocumentItem {
  id: string;
  title: string;
  original_filename: string;
  doc_category: "EDITAL_PRINCIPAL" | "EDITAL_COMPLEMENTAR" | "MATERIAL_ESTUDO";
  doc_subtype: string;
  position_id?: string | null;
  position_title?: string | null;
  total_pages: number;
  total_chunks: number;
  file_size_bytes: number;
  status: string;
  is_shared_catalog: boolean;
  can_delete: boolean;
  extracted_disciplines_count: number;
  extracted_topics_count: number;
  created_at?: string | null;
}

interface CatalogExam {
  id: string;
  title: string;
  organization: string;
  board_name: string;
  notice_number: string;
  notice_id?: string | null;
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
  has_validated_syllabus?: boolean;
  ssot_state?: string;
  updated_at: string;
  is_in_user_exams: boolean;
  user_position_id?: string | null;
  user_position_title?: string | null;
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
  const catalogReqSeqRef = useRef<number>(0);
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
  const [positionModalExam, setPositionModalExam] = useState<CatalogExam | null>(null);
  const [positionSearch, setPositionSearch] = useState("");
  const [selectedPositionId, setSelectedPositionId] = useState<string>("");
  const [reanalyzingId, setReanalyzingId] = useState<string | null>(null);
  const [confirmRemoveExam, setConfirmRemoveExam] = useState<CatalogExam | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [docsModalExam, setDocsModalExam] = useState<CatalogExam | null>(null);
  const [docsModalTab, setDocsModalTab] = useState<"EDITAL_COMPLEMENTAR" | "MATERIAL_ESTUDO">("EDITAL_COMPLEMENTAR");
  const [examDocs, setExamDocs] = useState<ExamDocumentItem[]>([]);
  const [loadingExamDocs, setLoadingExamDocs] = useState(false);
  const [docUploadFile, setDocUploadFile] = useState<File | null>(null);
  const [docUploadTitle, setDocUploadTitle] = useState("");
  const [docUploadSubtype, setDocUploadSubtype] = useState("PROGRAMA_PROVA");
  const [docUploadPosId, setDocUploadPosId] = useState("");
  const [docExtractSyllabus, setDocExtractSyllabus] = useState(true);
  const [docShareCatalog, setDocShareCatalog] = useState(true);
  const [uploadingExamDoc, setUploadingExamDoc] = useState(false);
  const [officialResearchUrl, setOfficialResearchUrl] = useState("");
  const [investigatingOfficial, setInvestigatingOfficial] = useState(false);
  const [docModalFeedback, setDocModalFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Upload de Novo Edital + Card Não-Intrusivo de Processamento Assíncrono
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [positionTitle, setPositionTitle] = useState("");
  const [isRectification, setIsRectification] = useState(false);
  const [isSharedCatalog, setIsSharedCatalog] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [latestUploadReceipt, setLatestUploadReceipt] = useState<UploadNoticeResponse | null>(null);
  const [wizardState, setWizardState] = useState<{
    open: boolean;
    jobId: string | null;
    examId: string | null;
    title: string | null;
  }>({ open: false, jobId: null, examId: null, title: null });
  const [documentQueryHandled, setDocumentQueryHandled] = useState(false);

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

  const hasActiveFilters = Boolean(
    search.trim() ||
    filterBoard.trim() ||
    filterOrg.trim() ||
    filterPosition.trim() ||
    filterYear.trim() ||
    filterState.trim()
  );

  const clearCatalogFilters = () => {
    setSearch("");
    setFilterBoard("");
    setFilterOrg("");
    setFilterPosition("");
    setFilterYear("");
    setFilterState("");
  };

  const loadAllData = async () => {
    const seq = ++catalogReqSeqRef.current;
    setLoading(true);
    setErrorMsg(null);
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
      if (seq !== catalogReqSeqRef.current) return;

      setExams(Array.isArray(catalogRes) ? catalogRes : []);
      setMyExams(Array.isArray(myRes) ? myRes : []);
      setJobs(Array.isArray(jobsRes) ? jobsRes : []);
    } catch (err: unknown) {
      if (seq !== catalogReqSeqRef.current) return;
      const msg = err instanceof Error ? err.message : "Não foi possível carregar o catálogo de concursos.";
      setExams([]);
      setErrorMsg(msg);
    } finally {
      if (seq === catalogReqSeqRef.current) {
        setLoading(false);
      }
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

  const handleJoinExam = async (
    examId: string,
    alreadyJoined: boolean = false,
    positionId?: string | null
  ) => {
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
      const res = await fetchApi<{ message: string; exam_title: string; position_title?: string | null }>(
        `/catalog/exams/${examId}/join`,
        {
          method: "POST",
        credentials: "include",
          body: JSON.stringify(positionId ? { position_id: positionId } : {}),
        }
      );
      setPositionModalExam(null);
      setSuccessBanner(
        res.message ||
          "Concurso atualizado nos seus estudos pessoais! Seu plano de estudos já está disponível."
      );
      await Promise.all([loadAllData(), refreshEntitlements()]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível atualizar o concurso."
      );
    } finally {
      setJoiningId(null);
    }
  };

  const openPositionModal = (exam: CatalogExam) => {
    if (!exam.is_in_user_exams && hasReachedPlanLimit) {
      handleJoinExam(exam.id, false);
      return;
    }
    setPositionSearch("");
    setSelectedPositionId(exam.user_position_id || "");
    setPositionModalExam(exam);
  };

  const handleReanalyzeExam = async (examId: string) => {
    setReanalyzingId(examId);
    setErrorMsg(null);
    try {
      const res = await fetchApi<{ message: string; positions_total: number }>(
        `/catalog/exams/${examId}/reanalyze`,
        { method: "POST" }
      );
      setSuccessBanner(res.message || "Edital reanalisado com IA com sucesso!");
      const refreshed = await fetchApi<CatalogExam[]>("/catalog/exams");
      await loadAllData();
      const updatedExam = refreshed.find((item) => item.id === examId) || null;
      if (updatedExam && positionModalExam?.id === examId) {
        setPositionModalExam(updatedExam);
        setSelectedPositionId(updatedExam.user_position_id || "");
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível reanalisar o edital com IA."
      );
    } finally {
      setReanalyzingId(null);
    }
  };

  const handleConfirmRemoveExam = async () => {
    if (!confirmRemoveExam) return;
    setRemovingId(confirmRemoveExam.id);
    setErrorMsg(null);
    try {
      await handleRemoveMyExam(confirmRemoveExam.id);
      setConfirmRemoveExam(null);
    } finally {
      setRemovingId(null);
    }
  };

  const loadExamDocuments = useCallback(async (examId: string) => {
    setLoadingExamDocs(true);
    try {
      const list = await fetchApi<ExamDocumentItem[]>(`/catalog/exams/${examId}/documents`);
      setExamDocs(list);
    } catch {
      setExamDocs([]);
    } finally {
      setLoadingExamDocs(false);
    }
  }, []);

  const openDocsModal = useCallback((exam: CatalogExam, initialTab: "EDITAL_COMPLEMENTAR" | "MATERIAL_ESTUDO" = "EDITAL_COMPLEMENTAR") => {
    setDocsModalExam(exam);
    setDocsModalTab(initialTab);
    setDocUploadFile(null);
    setDocUploadTitle("");
    setDocUploadSubtype(initialTab === "MATERIAL_ESTUDO" ? "LIVRO_PDF" : "PROGRAMA_PROVA");
    setDocUploadPosId(exam.user_position_id || "");
    setDocExtractSyllabus(initialTab === "EDITAL_COMPLEMENTAR");
    setDocShareCatalog(true);
    setDocModalFeedback(null);
    loadExamDocuments(exam.id);
  }, [loadExamDocuments]);

  useEffect(() => {
    if (documentQueryHandled || exams.length === 0) return;
    const qs = new URLSearchParams(window.location.search);
    const examId = qs.get("documento");
    if (!examId) return;
    const exam = exams.find((item) => item.id === examId);
    if (!exam) return;
    openDocsModal(exam, "EDITAL_COMPLEMENTAR");
    const requestedPosition = qs.get("position_id");
    if (requestedPosition && exam.positions.some((item) => item.id === requestedPosition)) {
      setDocUploadPosId(requestedPosition);
    }
    setDocumentQueryHandled(true);
  }, [documentQueryHandled, exams, openDocsModal]);

  const handleUploadExamDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docsModalExam || !docUploadFile) {
      setDocModalFeedback({ type: "error", text: "Selecione um arquivo PDF, DOCX, TXT ou MD antes de enviar." });
      return;
    }
    setUploadingExamDoc(true);
    setDocModalFeedback(null);
    try {
      const token = typeof window !== "undefined" ? null : null;
      const formData = new FormData();
      formData.append("file", docUploadFile);
      formData.append("doc_category", docsModalTab);
      formData.append("doc_subtype", docUploadSubtype);
      if (docUploadTitle.trim()) formData.append("title", docUploadTitle.trim());
      if (docUploadPosId) formData.append("position_id", docUploadPosId);
      if (docsModalExam.notice_id) formData.append("notice_id", docsModalExam.notice_id);
      formData.append("extract_syllabus", String(docsModalTab === "EDITAL_COMPLEMENTAR" && docExtractSyllabus));
      formData.append("is_shared_catalog", String(docShareCatalog));

      const resp = await fetch(`/api/v1/catalog/exams/${docsModalExam.id}/documents`, {
        method: "POST",
        credentials: "include",
        headers: {
          ...getCsrfHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.detail || "Não foi possível processar o documento.");
      }
      setDocModalFeedback({
        type: "success",
        text: data.message || "Documento ingerido com sucesso!",
      });
      setDocUploadFile(null);
      setDocUploadTitle("");
      await Promise.all([loadExamDocuments(docsModalExam.id), loadAllData()]);
      window.dispatchEvent(new Event("olivio:refresh-study-context"));
    } catch (err: unknown) {
      setDocModalFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao enviar o documento.",
      });
    } finally {
      setUploadingExamDoc(false);
    }
  };


  const handleInvestigateOfficialSources = async () => {
    if (!docsModalExam) return;
    setInvestigatingOfficial(true);
    setDocModalFeedback(null);
    try {
      const res = await fetchApi<{
        dependencies_resolved: number;
        urls_inspected: Array<{ url: string; status: string }>;
        ssot?: { friendly_title?: string; friendly_message?: string };
      }>(`/ssot/exams/${docsModalExam.id}/investigate`, {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          position_id: docUploadPosId || null,
          official_url: officialResearchUrl.trim() || null,
        }),
      });
      const resolved = res.dependencies_resolved || 0;
      setDocModalFeedback({
        type: resolved > 0 ? "success" : "error",
        text:
          resolved > 0
            ? `Encontramos e incorporamos automaticamente ${resolved} documento(s) oficial(is)! Seu plano foi atualizado.`
            : res.ssot?.friendly_message ||
              `Consultamos ${res.urls_inspected?.length || 0} endereço(s) oficial(is), mas o programa da prova ainda não foi localizado automaticamente. Você pode enviar o PDF abaixo.`,
      });
      setOfficialResearchUrl("");
      await Promise.all([loadExamDocuments(docsModalExam.id), loadAllData()]);
    } catch (err: unknown) {
      setDocModalFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Não foi possível investigar as fontes oficiais agora.",
      });
    } finally {
      setInvestigatingOfficial(false);
    }
  };

  const handleDeleteExamDocument = async (docId: string) => {
    if (!docsModalExam) return;
    try {
      await fetchApi(`/catalog/exams/${docsModalExam.id}/documents/${docId}`, { method: "DELETE" });
      setDocModalFeedback({ type: "success", text: "Documento removido com sucesso." });
      await loadExamDocuments(docsModalExam.id);
    } catch (err: unknown) {
      setDocModalFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Não foi possível remover o documento.",
      });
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
        typeof window !== "undefined" ? null : null;
      const resp = await fetch("/api/v1/catalog/upload-notice", {
        method: "POST",
        credentials: "include",
        headers: {
          ...getCsrfHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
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
      setWizardState({
        open: true,
        jobId: data.job_id || null,
        examId: data.exam_id || null,
        title: data.title || null,
      });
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
        <span className="badge rounded-pill bg-navy text-white d-inline-flex align-items-center gap-1 px-2 py-1">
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
      <span className="badge rounded-pill bg-navy text-cream border border-white border-opacity-25 d-inline-flex align-items-center gap-1 px-2 py-1">
        <Loader2 className="w-3 h-3 animate-spin" />
        Em Processamento ({status})
      </span>
    );
  };

  const activeTrackedJob = latestUploadReceipt
    ? jobs.find((j) => j.id === latestUploadReceipt.job_id)
    : jobs.find((j) => j.status !== "COMPLETED" && j.status !== "FAILED");

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full pb-10 container-fluid py-3 px-2 px-md-4`}>
      {/* Cabeçalho Principal */}
      <div className="rounded-2xl bg-white text-[#082446] border border-[#082446]/10 shadow-[0_1px_2px_rgba(8,36,70,0.04)] mb-4">
        <div className="card-body p-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-[#EA731A] mb-1.5">
              <Award className="w-3.5 h-3.5" />
              BASE DE CONHECIMENTO COMPARTILHADA & CUMULATIVA
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-[#082446] leading-tight tracking-tight mb-1">Concursos Disponíveis</h1>
            <p className="text-xs sm:text-sm text-[#082446]/68 mb-0 max-w-3xl leading-relaxed">
              Consulte todos os concursos públicos cadastrados e validados no catálogo da plataforma,
              adicione um certame existente aos seus estudos ou envie um novo edital para processamento autônomo.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowUploadForm((prev) => !prev)}
              className="btn btn-primary d-inline-flex align-items-center gap-2 px-4 py-2.5 rounded-3 shadow-sm text-nowrap min-h-[44px]"
            >
              <Upload className="w-4 h-4" />
              Enviar edital
            </button>
          </div>
        </div>
      </div>

      {/* Faixa de Limite de Concursos por Plano (Trimestral, Semestral, Anual) */}
      <div className="card border border-navy bg-cream rounded-4 shadow-sm mb-4">
        <div className="card-body p-3 p-md-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div className="d-flex align-items-start gap-3">
            <div
              className="rounded-3 bg-navy text-cream d-flex align-items-center justify-content-center shrink-0"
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
                      ? "moy-surface-subtle fw-bold"
                      : "bg-[#082446] text-cream fw-bold"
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
                className="btn btn-sm btn-navy text-cream fw-bold px-3 py-2 rounded-3 d-inline-flex align-items-center gap-1.5"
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
        <div className="card border-navy bg-cream rounded-4 shadow-sm mb-4">
          <div className="card-body p-4">
            {activeTrackedJob?.status === "COMPLETED" ||
            latestUploadReceipt?.status === "COMPLETED" ? (
              <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <CheckCircle2 className="w-5 h-5 text-navy" />
                    <h2 className="h5 fw-bold text-navy mb-0">
                      Seu plano de estudos está pronto!
                    </h2>
                  </div>
                  <p className="text-charcoal small mb-0">
                    Concluímos a análise do edital e organizamos os conteúdos necessários para sua preparação.
                    Seu plano de estudos já está disponível.
                  </p>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="open-edital-wizard-banner"
                    onClick={() =>
                      setWizardState({
                        open: true,
                        jobId: activeTrackedJob?.id || latestUploadReceipt?.job_id || null,
                        examId: activeTrackedJob?.exam_id || latestUploadReceipt?.exam_id || null,
                        title: latestUploadReceipt?.title || "Configurar Edital",
                      })
                    }
                    className="btn moy-btn-accent fw-extrabold px-4 py-2 rounded-3"
                  >
                    Configurar Cargo e Primeira Sessão →
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/cronograma")}
                    className="btn btn-outline-secondary fw-semibold px-3 py-2 rounded-3"
                  >
                    Ver Cronograma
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
                    <Sparkles className="w-5 h-5 text-cream" />
                    {latestUploadReceipt?.title || "Seu edital foi recebido!"}
                  </h2>
                  <span className="badge bg-navy text-cream rounded-pill px-3 py-1">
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
          <div className="card-header bg-navy text-cream fw-bold py-3 px-4 d-flex align-items-center justify-content-between">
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
                  className="btn btn-navy text-cream fw-bold px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2"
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
              className="btn btn-sm btn-navy text-cream fw-bold"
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
                ? "bg-navy text-cream shadow-sm"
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
                ? "bg-navy text-cream shadow-sm"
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
                ? "bg-navy text-cream shadow-sm"
                : "bg-white text-navy border"
            }`}
          >
            Documentos em análise ({jobs.length})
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
                <Filter className="w-4 h-4 text-[#EA731A]" />
                PESQUISAR E FILTRAR CONCURSOS NO CATÁLOGO
              </div>
              <div className="row g-2">
                <div className="col-12 col-md-6 col-xl-4">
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
                <div className="col-12 col-sm-6 col-md-3 col-xl-2">
                  <input
                    type="text"
                    value={filterBoard}
                    onChange={(e) => setFilterBoard(e.target.value)}
                    placeholder="Filtrar Banca (ex: LEGALLE)"
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-12 col-sm-6 col-md-3 col-xl-2">
                  <input
                    type="text"
                    value={filterOrg}
                    onChange={(e) => setFilterOrg(e.target.value)}
                    placeholder="Filtrar Órgão..."
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-12 col-sm-6 col-md-3 col-xl-2">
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
          ) : errorMsg ? (
            <div
              className="card border shadow-sm rounded-4 p-5 text-center"
              style={{ backgroundColor: "#FEF2E6", borderColor: "#F5C69A" }}
              data-testid="catalog-error-state"
            >
              <p className="fw-bold mb-1" style={{ color: "#9A4306" }}>
                Não foi possível carregar o catálogo de concursos
              </p>
              <p className="small mb-3" style={{ color: "#4A5A6E" }}>
                {errorMsg}
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => void loadAllData()}
                  className="btn fw-bold px-4 py-2 rounded-3"
                  style={{ backgroundColor: "#EA731A", color: "#FFFFFF", border: "none" }}
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          ) : exams.length === 0 && hasActiveFilters ? (
            <div
              className="card border shadow-sm rounded-4 p-5 text-center bg-white"
              data-testid="catalog-filter-empty-state"
            >
              <p className="fw-bold mb-1" style={{ color: "#082446" }}>
                Nenhum concurso corresponde aos filtros aplicados
              </p>
              <p className="small text-secondary mb-3">
                Ajuste ou limpe os filtros para voltar a visualizar os concursos disponíveis.
              </p>
              <div className="d-flex justify-content-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={clearCatalogFilters}
                  className="btn fw-bold px-4 py-2 rounded-3"
                  style={{ backgroundColor: "#082446", color: "#FFFFFF", border: "none" }}
                >
                  Limpar filtros
                </button>
              </div>
            </div>
          ) : exams.length === 0 ? (
            <div
              className="card border shadow-sm rounded-4 p-5 text-center bg-white"
              data-testid="catalog-empty-state"
            >
              <p className="fw-bold mb-1" style={{ color: "#082446" }}>
                Nenhum concurso disponível no catálogo no momento
              </p>
              <p className="small text-secondary mb-3">
                Envie o PDF oficial do seu edital para adicioná-lo e iniciar sua preparação.
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => setShowUploadForm(true)}
                  className="btn fw-bold px-4 py-2 rounded-3"
                  style={{ backgroundColor: "#EA731A", color: "#FFFFFF", border: "none" }}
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
                              <span className="badge bg-navy text-cream fw-bold px-3 py-1 rounded-pill">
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
                                <Building2 className="w-4 h-4 text-cream flex-shrink-0" />
                                <span>
                                  <strong>Órgão:</strong> {ex.organization}
                                </span>
                              </div>
                              <div className="col-12 col-sm-6 col-md-4 d-flex align-items-center gap-1.5">
                                <GraduationCap className="w-4 h-4 text-cream flex-shrink-0" />
                                <span>
                                  <strong>{ex.is_in_user_exams ? "Seu Cargo:" : "Cargos:"}</strong>{" "}
                                  {ex.is_in_user_exams
                                    ? ex.user_position_title || `Selecione entre ${ex.positions.length} cargo(s)`
                                    : ex.positions.length > 1
                                      ? `${ex.positions.length} cargos (${ex.education_level})`
                                      : `${ex.primary_position} (${ex.education_level})`}
                                </span>
                              </div>
                              <div className="col-12 col-sm-6 col-md-4 d-flex align-items-center gap-1.5">
                                <Clock className="w-4 h-4 text-cream flex-shrink-0" />
                                <span>
                                  <strong>Última atualização:</strong>{" "}
                                  {new Date(ex.updated_at).toLocaleDateString("pt-BR")}
                                </span>
                              </div>
                            </div>

                            {/* Estatísticas Reais do Banco de Dados */}
                            <div className="d-flex flex-wrap gap-2">
                              <span className="badge bg-light text-navy border px-3 py-2 rounded-3">
                                <BookOpen className="w-3.5 h-3.5 me-1 text-cream d-inline" />
                                <strong>{ex.disciplines_count}</strong> Disciplinas ({ex.topics_count} tópicos)
                              </span>
                              <span className="badge bg-light text-navy border px-3 py-2 rounded-3">
                                <Layers className="w-3.5 h-3.5 me-1 text-cream d-inline" />
                                <strong>{ex.questions_count}</strong> Questões na Base Permanente
                              </span>
                              <span className="badge bg-light text-navy border px-3 py-2 rounded-3">
                                <FileText className="w-3.5 h-3.5 me-1 text-navy d-inline" />
                                Situação Documental:{" "}
                                <strong>
                                  {ex.has_validated_syllabus === false || !ex.has_study_plan
                                    ? "Aguardando Programa da Prova"
                                    : "Edital Validado"}
                                </strong>
                              </span>
                            </div>
                          </div>

                          {/* Botões de Ação do Concurso */}
                          <div className="d-flex flex-column gap-2" style={{ minWidth: "250px" }}>
                            {ex.is_in_user_exams ? (
                              <div className="d-flex flex-column gap-2 w-100">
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
                                  onClick={() => openPositionModal(ex)}
                                  className="btn btn-outline-warning border-navy text-navy fw-bold small py-2 px-3 rounded-3 d-flex align-items-center justify-content-center gap-1"
                                  style={{ backgroundColor: "#FBF6E9" }}
                                >
                                  <GraduationCap className="w-4 h-4 text-cream" />
                                  {ex.user_position_title ? "Alterar Cargo Deste Edital" : "Escolher Cargo Deste Edital"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveExam(ex)}
                                  className="btn btn-outline-danger btn-sm fw-semibold py-1.5 px-2 rounded-3 d-flex align-items-center justify-content-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Remover dos Meus Estudos
                                </button>
                              </div>
                            ) : hasReachedPlanLimit ? (
                              <button
                                type="button"
                                onClick={() => handleJoinExam(ex.id, false)}
                                className="btn moy-btn-accent fw-bold d-flex align-items-center justify-content-center gap-2 py-2 px-3 rounded-3"
                              >
                                <Lock className="w-4 h-4" />
                                <span>Limite do plano • Fazer upgrade</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={joiningId === ex.id || ex.processing_status !== "COMPLETED"}
                                onClick={() => {
                                  if (ex.positions && ex.positions.some((p) => Boolean(p.id))) {
                                    openPositionModal(ex);
                                  } else {
                                    handleJoinExam(ex.id, false);
                                  }
                                }}
                                className="btn btn-navy text-cream fw-bold d-flex align-items-center justify-content-center gap-2 py-2 px-3 rounded-3"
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
                              onClick={() => openDocsModal(ex, "EDITAL_COMPLEMENTAR")}
                              className="btn btn-outline-navy btn-sm d-flex align-items-center justify-content-center gap-1 py-2 rounded-3 fw-semibold"
                            >
                              <Upload className="w-4 h-4" />
                              Documentos e Livros (PDF)
                            </button>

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
                              <div className="col-12 col-md-6 col-xl-4">
                                <h3 className="h6 fw-bold text-navy mb-2">
                                  Cargos Vinculados ao Concurso ({ex.positions.length})
                                </h3>
                                <div className="list-group list-group-flush border rounded-3" style={{ maxHeight: "340px", overflowY: "auto" }}>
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
                                    className="btn btn-sm moy-btn-accent fw-bold"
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
                                          <span className="badge bg-navy text-cream" style={{ fontSize: "10px" }}>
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
                    className="btn btn-navy text-cream fw-bold px-4 py-2 rounded-3"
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
                        <span className="badge bg-navy text-cream rounded-pill px-3 py-1">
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
                        <span className="badge bg-cream text-navy border px-3 py-2">
                          Acertos Individuais:{" "}
                          <strong>{item.questions_correct_by_user}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        onClick={() => router.push("/cronograma")}
                        className="btn btn-navy text-cream fw-bold flex-grow-1"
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
                          <span className="badge bg-navy text-cream rounded-pill px-3 py-1">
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
                        <>
                          <button
                            type="button"
                            data-testid={`open-edital-wizard-job-${job.id}`}
                            onClick={() =>
                              setWizardState({
                                open: true,
                                jobId: job.id,
                                examId: job.exam_id || null,
                                title: null,
                              })
                            }
                            className="btn btn-sm moy-btn-accent fw-extrabold"
                          >
                            Configurar Cargo e Primeira Sessão →
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push("/cronograma")}
                            className="btn btn-sm btn-outline-secondary fw-semibold"
                          >
                            Plano de Estudos
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal de Seleção / Alteração de Cargo */}
      {positionModalExam && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ backgroundColor: "rgba(11, 27, 43, 0.72)", zIndex: 1060 }}
          onClick={() => setPositionModalExam(null)}
        >
          <div
            className="bg-white rounded-4 shadow-lg border w-100 overflow-hidden"
            style={{ maxWidth: "700px", maxHeight: "90vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-navy text-white d-flex justify-content-between align-items-start gap-3">
              <div>
                <div className="small text-cream fw-bold text-uppercase mb-1">
                  Seleção de Cargo do Edital
                </div>
                <h2 className="h5 fw-bold mb-1">{positionModalExam.title}</h2>
                <div className="small opacity-75">
                  {positionModalExam.organization} • Banca: {positionModalExam.board_name} • {positionModalExam.positions.length} cargo(s)
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPositionModalExam(null)}
                className="btn btn-sm btn-outline-light rounded-circle"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <div className="p-4 overflow-y-auto" style={{ flex: 1 }}>
              {positionModalExam.positions.length > 5 && (
                <div className="mb-3 position-relative">
                  <Search className="w-4 h-4 text-secondary position-absolute top-50 start-0 translate-middle-y ms-3" />
                  <input
                    type="text"
                    className="form-control ps-5 rounded-3"
                    placeholder="Filtrar cargo, área de conhecimento ou departamento..."
                    value={positionSearch}
                    onChange={(e) => setPositionSearch(e.target.value)}
                  />
                </div>
              )}

              {(() => {
                const validPositions = (positionModalExam.positions || []).filter((p) => Boolean(p.id));
                const isOnlyGeneric =
                  validPositions.length <= 1 &&
                  (validPositions.length === 0 ||
                    validPositions[0].title.toLowerCase().includes("cargo geral"));
                const filtered = validPositions.filter((p) =>
                  !positionSearch.trim()
                    ? true
                    : p.title.toLowerCase().includes(positionSearch.trim().toLowerCase()) ||
                      (p.education_level || "").toLowerCase().includes(positionSearch.trim().toLowerCase())
                );

                return (
                  <>
                    {isOnlyGeneric && (
                      <div className="alert alert-warning d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3">
                        <div className="small">
                          <strong>Edital sem cargos detalhados:</strong> clique para reexecutar a leitura profunda por IA e extrair todos os cargos oficiais do PDF.
                        </div>
                        <button
                          type="button"
                          disabled={reanalyzingId === positionModalExam.id}
                          onClick={() => handleReanalyzeExam(positionModalExam.id)}
                          className="btn btn-sm btn-navy text-cream fw-bold flex-shrink-0 d-inline-flex align-items-center gap-1"
                        >
                          {reanalyzingId === positionModalExam.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Reanalisando...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              Reanalisar Edital com IA
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {filtered.length === 0 ? (
                      <div className="text-center text-secondary py-4 small">
                        Nenhum cargo encontrado para &ldquo;{positionSearch}&rdquo;.
                      </div>
                    ) : (
                      <div className="d-flex flex-column gap-2">
                        {filtered.map((pos) => {
                          const pid = pos.id as string;
                          const isSelected = selectedPositionId === pid;
                          return (
                            <label
                              key={pid}
                              className="p-3 rounded-3 border d-flex align-items-start gap-3"
                              style={{
                                cursor: "pointer",
                                borderColor: isSelected ? "#0B1B2B" : "#E5DEC9",
                                borderWidth: isSelected ? "2px" : "1px",
                                backgroundColor: isSelected ? "#FBF7EC" : "#FFFFFF",
                              }}
                            >
                              <input
                                type="radio"
                                name="catalog-position-choice"
                                className="form-check-input mt-1 flex-shrink-0"
                                checked={isSelected}
                                onChange={() => setSelectedPositionId(pid)}
                              />
                              <div className="flex-grow-1">
                                <div className="fw-bold text-navy small">{pos.title}</div>
                                <div className="text-secondary mt-1" style={{ fontSize: "12px" }}>
                                  <span>Escolaridade: <strong>{pos.education_level || "Conforme edital"}</strong></span>
                                  {" • "}
                                  <span>
                                    Vagas:{" "}
                                    <strong>
                                      {pos.vacancies_direct > 0
                                        ? `${pos.vacancies_direct}${pos.vacancies_cr ? " + CR" : ""}`
                                        : "CR"}
                                    </strong>
                                  </span>
                                  {pos.salary_raw && pos.salary_raw.toLowerCase() !== "não informado" && (
                                    <>
                                      {" • "}
                                      <span>Remuneração: <strong>{pos.salary_raw}</strong></span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="p-3 border-top bg-light d-flex justify-content-between align-items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={reanalyzingId === positionModalExam.id}
                onClick={() => handleReanalyzeExam(positionModalExam.id)}
                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                title="Reexecutar leitura profunda por IA no PDF original"
              >
                {reanalyzingId === positionModalExam.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Reanalisar PDF com IA
              </button>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={() => setPositionModalExam(null)}
                  className="btn btn-outline-secondary btn-sm px-3"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!selectedPositionId || joiningId === positionModalExam.id}
                  onClick={() =>
                    handleJoinExam(
                      positionModalExam.id,
                      positionModalExam.is_in_user_exams,
                      selectedPositionId
                    )
                  }
                  className="btn btn-navy text-cream fw-bold btn-sm px-4 d-inline-flex align-items-center gap-2"
                >
                  {joiningId === positionModalExam.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Confirmar Cargo
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Documentos Complementares do Edital e Livros/Materiais de Estudo (PDF) */}
      {docsModalExam && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ backgroundColor: "rgba(11, 27, 43, 0.72)", zIndex: 1060 }}
          onClick={() => setDocsModalExam(null)}
        >
          <div
            className="bg-white rounded-4 shadow-lg border w-100 overflow-hidden"
            style={{ maxWidth: "780px", maxHeight: "92vh", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-navy text-white d-flex justify-content-between align-items-start gap-3">
              <div>
                <div className="small text-cream fw-bold text-uppercase mb-1">
                  Documentos do Meu Concurso
                </div>
                <h2 className="h5 fw-bold mb-1">{docsModalExam.title}</h2>
                <div className="small opacity-75">
                  Envie documentos complementares do edital (programas, retificações, anexos) ou livros/apostilas em PDF para ingestão RAG.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDocsModalExam(null)}
                className="btn btn-sm btn-outline-light rounded-circle"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            {/* Abas: Documentos do Edital vs Livros / Materiais */}
            <div className="px-4 pt-3 bg-light border-bottom d-flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setDocsModalTab("EDITAL_COMPLEMENTAR");
                  setDocUploadSubtype("PROGRAMA_PROVA");
                  setDocExtractSyllabus(true);
                  setDocModalFeedback(null);
                }}
                className={`btn btn-sm fw-bold rounded-top-3 border-bottom-0 px-3 py-2 d-inline-flex align-items-center gap-2 ${
                  docsModalTab === "EDITAL_COMPLEMENTAR"
                    ? "btn-navy text-cream"
                    : "btn-outline-secondary bg-white text-navy"
                }`}
              >
                <FileText className="w-4 h-4" />
                Documentos do Edital (Programa / Anexos)
              </button>
              <button
                type="button"
                onClick={() => {
                  setDocsModalTab("MATERIAL_ESTUDO");
                  setDocUploadSubtype("LIVRO_PDF");
                  setDocExtractSyllabus(false);
                  setDocModalFeedback(null);
                }}
                className={`btn btn-sm fw-bold rounded-top-3 border-bottom-0 px-3 py-2 d-inline-flex align-items-center gap-2 ${
                  docsModalTab === "MATERIAL_ESTUDO"
                    ? "btn-navy text-cream"
                    : "btn-outline-secondary bg-white text-navy"
                }`}
              >
                <BookOpen className="w-4 h-4" />
                Livros em PDF e Materiais de Estudo
              </button>
            </div>

            <div className="p-4 overflow-y-auto" style={{ flex: 1 }}>
              {docModalFeedback && (
                <div
                  className={`alert ${
                    docModalFeedback.type === "success" ? "alert-success" : "alert-danger"
                  } py-2 small mb-3`}
                >
                  {docModalFeedback.text}
                </div>
              )}

              {docsModalTab === "EDITAL_COMPLEMENTAR" && (
                <div className="p-3 rounded-3 border mb-3" style={{ backgroundColor: "#F4F7FA", borderColor: "#D6E0EB" }}>
                  <div className="small fw-bold text-navy mb-1 d-flex align-items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-cream" />
                    Buscar automaticamente nas fontes oficiais do concurso
                  </div>
                  <p className="text-secondary mb-2" style={{ fontSize: "12px" }}>
                    Nossa inteligência verifica os links oficiais citados no edital (ou o endereço que você informar abaixo) para localizar programas de prova, anexos e retificações.
                  </p>
                  <div className="d-flex flex-column flex-sm-row gap-2">
                    <input
                      type="url"
                      className="form-control form-control-sm"
                      placeholder="Link oficial opcional (ex.: página do concurso ou PDF do programa)"
                      value={officialResearchUrl}
                      onChange={(e) => setOfficialResearchUrl(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={investigatingOfficial}
                      onClick={handleInvestigateOfficialSources}
                      className="btn btn-sm btn-navy text-cream fw-bold flex-shrink-0 d-inline-flex align-items-center justify-content-center gap-1.5 px-3"
                    >
                      {investigatingOfficial ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Investigando...
                        </>
                      ) : (
                        <>
                          <Search className="w-3.5 h-3.5" />
                          Investigar Fontes Oficiais
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleUploadExamDocument} className="p-3 rounded-3 border bg-cream mb-4">
                <div className="small fw-bold text-navy mb-2">
                  {docsModalTab === "EDITAL_COMPLEMENTAR"
                    ? "Subir novo documento relativo ao edital (Programa da Prova, Retificação, Anexo ou Bibliografia)"
                    : "Subir livro em PDF, apostila, legislação ou material de estudo para ingestão IA"}
                </div>
                <p className="text-secondary mb-3" style={{ fontSize: "12.5px" }}>
                  {docsModalTab === "EDITAL_COMPLEMENTAR"
                    ? "Ideal quando o conteúdo programático ou os pontos da prova são publicados em documento separado do edital principal (como departamentos universitários, retificações ou anexos)."
                    : "O livro ou material em PDF (até 45 MB) é fatiado e indexado na base de conhecimento deste concurso para enriquecer o Tutor IA, Resumos, Flashcards e Questões — sem alterar o edital oficial."}
                </p>

                <div className="row g-2 mb-2">
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold text-navy mb-1">Arquivo (PDF, DOCX, TXT, MD ou Imagem/OCR)</label>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,image/*"
                      className="form-control form-control-sm"
                      onChange={(e) => setDocUploadFile(e.target.files?.[0] || null)}
                      required
                    />
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold text-navy mb-1">Tipo de Documento</label>
                    <select
                      className="form-select form-select-sm"
                      value={docUploadSubtype}
                      onChange={(e) => setDocUploadSubtype(e.target.value)}
                    >
                      {docsModalTab === "EDITAL_COMPLEMENTAR" ? (
                        <>
                          <option value="PROGRAMA_PROVA">Programa da Prova / Conteúdo Programático</option>
                          <option value="RETIFICACAO">Retificação do Edital</option>
                          <option value="ANEXO">Anexo Complementar</option>
                          <option value="BIBLIOGRAFIA">Bibliografia / Pontos da Prova</option>
                        </>
                      ) : (
                        <>
                          <option value="LIVRO_PDF">Livro em PDF</option>
                          <option value="APOSTILA">Apostila / Caderno de Estudos</option>
                          <option value="LEGISLACAO">Legislação / Normas Comentadas</option>
                          <option value="RESUMO_SLIDES">Resumo / Artigo / Slides</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold text-navy mb-1">Título (opcional)</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder={
                        docsModalTab === "EDITAL_COMPLEMENTAR"
                          ? "Ex.: Programa da Prova — Departamento de Medicina"
                          : "Ex.: Livro de Fisiologia Médica — Guyton"
                      }
                      value={docUploadTitle}
                      onChange={(e) => setDocUploadTitle(e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-semibold text-navy mb-1">Vincular a um Cargo Específico (opcional)</label>
                    <select
                      className="form-select form-select-sm"
                      value={docUploadPosId}
                      onChange={(e) => setDocUploadPosId(e.target.value)}
                    >
                      <option value="">Todo o edital (geral)</option>
                      {(docsModalExam.positions || [])
                        .filter((p) => Boolean(p.id))
                        .map((p) => (
                          <option key={p.id as string} value={p.id as string}>
                            {p.title.slice(0, 95)}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="d-flex flex-column gap-2 mb-3">
                  {docsModalTab === "EDITAL_COMPLEMENTAR" && (
                    <label className="form-check d-flex align-items-center gap-2 mb-0 small text-navy" style={{ cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        className="form-check-input mt-0"
                        checked={docExtractSyllabus}
                        onChange={(e) => setDocExtractSyllabus(e.target.checked)}
                      />
                      <span>Extrair automaticamente disciplinas e tópicos com IA para o plano de estudos</span>
                    </label>
                  )}
                  <label className="form-check d-flex align-items-center gap-2 mb-0 small text-navy" style={{ cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      className="form-check-input mt-0"
                      checked={docShareCatalog}
                      onChange={(e) => setDocShareCatalog(e.target.checked)}
                    />
                    <span>Disponibilizar na base compartilhada deste concurso (ou desmarque para manter apenas nos seus estudos)</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={uploadingExamDoc || !docUploadFile}
                  className="btn btn-navy text-cream fw-bold btn-sm px-4 d-inline-flex align-items-center gap-2"
                >
                  {uploadingExamDoc ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Ingerindo e indexando...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      {docsModalTab === "EDITAL_COMPLEMENTAR"
                        ? "Enviar Documento do Edital"
                        : "Adicionar Livro / Material aos Meus Estudos"}
                    </>
                  )}
                </button>
              </form>

              {/* Lista de Documentos já ingeridos nesta categoria */}
              <div>
                <h3 className="h6 fw-bold text-navy mb-2">
                  {docsModalTab === "EDITAL_COMPLEMENTAR"
                    ? "Documentos do Edital e Complementares Vinculados"
                    : "Livros em PDF e Materiais de Estudo Ingeridos"}
                </h3>
                {loadingExamDocs ? (
                  <div className="text-secondary small py-3 d-flex align-items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Carregando documentos...
                  </div>
                ) : (() => {
                  const list = examDocs.filter((d) =>
                    docsModalTab === "EDITAL_COMPLEMENTAR"
                      ? d.doc_category === "EDITAL_COMPLEMENTAR" || d.doc_category === "EDITAL_PRINCIPAL"
                      : d.doc_category === "MATERIAL_ESTUDO"
                  );
                  if (list.length === 0) {
                    return (
                      <div className="p-3 rounded-3 border text-secondary small text-center">
                        {docsModalTab === "EDITAL_COMPLEMENTAR"
                          ? "Nenhum documento complementar enviado ainda."
                          : "Nenhum livro ou material de estudo ingerido para este concurso ainda."}
                      </div>
                    );
                  }
                  return (
                    <div className="d-flex flex-column gap-2">
                      {list.map((doc) => (
                        <div
                          key={doc.id}
                          className="p-3 rounded-3 border bg-white d-flex justify-content-between align-items-start gap-2"
                        >
                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <span className="fw-bold text-navy small">{doc.title}</span>
                              <AlignmentBadge variant={doc.doc_category === "MATERIAL_ESTUDO" ? "complementary" : "official"} />
                            </div>
                            <div className="text-secondary" style={{ fontSize: "12px" }}>
                              {doc.total_pages} pág. • {doc.total_chunks} trechos preparados para estudo
                              {doc.position_title ? ` • Cargo: ${doc.position_title.slice(0, 65)}` : ""}
                              {doc.extracted_disciplines_count > 0
                                ? ` • +${doc.extracted_disciplines_count} disc. / +${doc.extracted_topics_count} tópicos`
                                : ""}
                            </div>
                          </div>
                          {doc.can_delete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteExamDocument(doc.id)}
                              className="btn btn-sm btn-outline-danger py-1 px-2"
                              title="Remover documento"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação para Remover dos Meus Estudos (preservando catálogo) */}
      {confirmRemoveExam && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ backgroundColor: "rgba(11, 27, 43, 0.72)", zIndex: 1060 }}
          onClick={() => setConfirmRemoveExam(null)}
        >
          <div
            className="bg-white rounded-4 shadow-lg border w-100 overflow-hidden"
            style={{ maxWidth: "520px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-navy text-white d-flex justify-content-between align-items-center">
              <h2 className="h6 fw-bold mb-0">Remover Certame dos Meus Estudos</h2>
              <button
                type="button"
                onClick={() => setConfirmRemoveExam(null)}
                className="btn btn-sm btn-outline-light rounded-circle"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>
            <div className="p-4">
              <p className="small text-navy mb-3">
                Deseja remover <strong>{confirmRemoveExam.title}</strong> da sua lista pessoal de estudos?
              </p>
              <div className="p-3 rounded-3 small" style={{ backgroundColor: "#EAF4EF", border: "1px solid #B7DEC9", color: "#1E4D3B" }}>
                <strong>Nada será perdido no catálogo:</strong> o edital ingerido, os cargos extraídos, as disciplinas e todas as questões criadas permanecem 100% preservados na plataforma para aproveitamento futuro (por você ou por outros assinantes).
              </div>
            </div>
            <div className="p-3 border-top bg-light d-flex justify-content-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveExam(null)}
                className="btn btn-outline-secondary btn-sm px-3"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={removingId === confirmRemoveExam.id}
                onClick={handleConfirmRemoveExam}
                className="btn btn-danger btn-sm fw-bold px-3 d-inline-flex align-items-center gap-1"
              >
                {removingId === confirmRemoveExam.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Removendo...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Confirmar Remoção Pessoal
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      <EditalToSessionWizard
        isOpen={wizardState.open}
        initialJobId={wizardState.jobId}
        initialExamId={wizardState.examId}
        initialExamTitle={wizardState.title}
        onClose={() => setWizardState((prev) => ({ ...prev, open: false }))}
        onRefreshParent={loadAllData}
      />
    </div>
  );
}
