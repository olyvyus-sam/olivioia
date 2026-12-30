"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Upload,
  FileText,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Search,
  Briefcase,
  BookOpen,
  Calendar,
  Clock,
  Sparkles,
  ExternalLink,
  RotateCcw,
  XCircle,
  Plus,
  Minus,
  ShieldCheck,
  GraduationCap,
} from "lucide-react";
import { fetchApi, getCsrfHeaders, getCsrfToken } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";
import { subscriberStyles } from "@/components/subscriber";
import { OnboardingJourneyModal } from "@/components/journey/onboarding-journey-modal";
import { Globe } from "lucide-react";

type WizardStep =
  | "upload"
  | "no_notice"
  | "processing"
  | "position"
  | "syllabus"
  | "confirm"
  | "availability"
  | "review";

type DocRole = "PROGRAMA" | "QUADRO_PROVAS" | "RETIFICACAO";
type ExperienceLevel = "iniciante" | "intermediario" | "avancado";

interface DraftState {
  step: WizardStep;
  jobId: string | null;
  fileName: string | null;
  fileSizeKb: number | null;
  examId: string | null;
  positionId: string | null;
  referenceBoard: string;
  hoursPerDay: number;
  daysPerWeek: number;
  experienceLevel: ExperienceLevel;
  idempotencyKey: string;
}

const DRAFT_KEY = "moy_new_plan_journey_v1";

const DEFAULT_DRAFT: DraftState = {
  step: "upload",
  jobId: null,
  fileName: null,
  fileSizeKb: null,
  examId: null,
  positionId: null,
  referenceBoard: "",
  hoursPerDay: 2,
  daysPerWeek: 6,
  experienceLevel: "intermediario",
  idempotencyKey: "",
};

const TRAINING_BOARDS = [
  "",
  "CESPE / CEBRASPE",
  "FGV",
  "FCC",
  "VUNESP",
  "IDECAN",
  "IBFC",
  "QUADRIX",
  "AOCP",
];

const EXPERIENCE_META: Record<
  ExperienceLevel,
  { label: string; blockMinutes: number; effect: string }
> = {
  iniciante: {
    label: "Iniciante",
    blockMinutes: 45,
    effect: "Blocos de 45 min para construir base e constância sem sobrecarga.",
  },
  intermediario: {
    label: "Intermediário",
    blockMinutes: 60,
    effect: "Blocos de 60 min equilibrando teoria, questões e revisões.",
  },
  avancado: {
    label: "Avançado",
    blockMinutes: 75,
    effect: "Blocos de 75 min com foco em profundidade e resolução acelerada.",
  },
};

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `moy-plan-${crypto.randomUUID()}`;
  }
  return `moy-plan-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatHoursDisplay(hours: number): { h: number; m: string } {
  const totalMin = Math.round(hours * 60);
  const h = Math.floor(totalMin / 60);
  const m = String(totalMin % 60).padStart(2, "0");
  return { h, m };
}

function classifyExamDate(dateStr?: string | null): {
  status: "confirmed" | "window" | "pending" | "historical";
  label: string;
  helper: string;
} {
  if (!dateStr) {
    return {
      status: "pending",
      label: "Data pendente no edital",
      helper: "O plano funcionará em ciclo contínuo de 90 dias até a publicação da data oficial.",
    };
  }
  const parsed = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return {
      status: "window",
      label: dateStr,
      helper: "Janela prevista registrada conforme publicação oficial.",
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const formatted = parsed.toLocaleDateString("pt-BR");
  if (parsed < today) {
    return {
      status: "historical",
      label: `Edital histórico (${formatted})`,
      helper: `A prova ocorreu em ${formatted}. Você pode estudar com este edital como base enquanto um novo não é publicado.`,
    };
  }
  return {
    status: "confirmed",
    label: formatted,
    helper: "Data oficial confirmada. O cronograma distribui as sessões até a data da prova.",
  };
}

function NovoPlanoWizardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshContext } = useStudyContext();

  const [draft, setDraft] = useState<DraftState>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            ...DEFAULT_DRAFT,
            ...parsed,
            idempotencyKey: parsed.idempotencyKey || makeIdempotencyKey(),
          };
        }
      } catch {
        // ignore storage errors
      }
    }
    return { ...DEFAULT_DRAFT, idempotencyKey: makeIdempotencyKey() };
  });

  // Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgressPct, setUploadProgressPct] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [journeyModalTab, setJourneyModalTab] = useState<"url" | "catalog" | null>(null);

  // No-notice (catalog + official URL) state
  const [catalogExams, setCatalogExams] = useState<any[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [officialUrl, setOfficialUrl] = useState("");
  const [urlSubmitting, setUrlSubmitting] = useState(false);

  // Job polling state
  const [jobData, setJobData] = useState<any>(null);
  const [jobPollError, setJobPollError] = useState<string | null>(null);
  const [cancellingJob, setCancellingJob] = useState(false);
  const [retryingJob, setRetryingJob] = useState(false);

  // Exam + positions + syllabus + readiness state
  const [examDetail, setExamDetail] = useState<any>(null);
  const [positions, setPositions] = useState<any[]>([]);
  const [positionQuery, setPositionQuery] = useState("");
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [savingPosition, setSavingPosition] = useState(false);

  const [hubData, setHubData] = useState<any>(null);
  const [verticalizedData, setVerticalizedData] = useState<any>(null);
  const [examDocs, setExamDocs] = useState<any[]>([]);
  const [syllabusLoading, setSyllabusLoading] = useState(false);

  // Complementary document upload modal
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [compRole, setCompRole] = useState<DocRole>("PROGRAMA");
  const [compFile, setCompFile] = useState<File | null>(null);
  const [compUploading, setCompUploading] = useState(false);
  const [compFeedback, setCompFeedback] = useState<string | null>(null);

  // Finalize plan state (idempotent)
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string | null>(null);
  const finalizeLockRef = useRef(false);

  useEffect(() => {
    const qStep = searchParams.get("step") as WizardStep | null;
    const qExam = searchParams.get("exam");
    const qJob = searchParams.get("job");
    if (qStep || qExam || qJob) {
      setDraft((prev) => ({
        ...prev,
        step: qStep || prev.step,
        examId: qExam || prev.examId,
        jobId: qJob || prev.jobId,
      }));
    }
  }, [searchParams]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, [draft]);

  const updateDraft = useCallback((patch: Partial<DraftState>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const list = await fetchApi<any[]>("/catalog/exams");
      setCatalogExams(Array.isArray(list) ? list : []);
    } catch (err: any) {
      setCatalogError(err?.message || "Não foi possível carregar o catálogo de editais.");
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadExamAndPositions = useCallback(async (examId: string) => {
    setPositionsLoading(true);
    try {
      const list = await fetchApi<any[]>(`/catalog/exams?exam_id=${encodeURIComponent(examId)}`);
      const found = (list || []).find((e) => e.id === examId) || null;
      if (found) {
        setExamDetail(found);
        setPositions(Array.isArray(found.positions) ? found.positions : []);
      }
      const docs = await fetchApi<any[]>(`/catalog/exams/${examId}/documents`).catch(() => []);
      setExamDocs(Array.isArray(docs) ? docs : []);
    } catch (err) {
      console.error("Erro ao carregar cargos do concurso:", err);
    } finally {
      setPositionsLoading(false);
    }
  }, []);

  const loadSyllabusAndReadiness = useCallback(async (examId: string) => {
    setSyllabusLoading(true);
    try {
      const [hub, vert, docs] = await Promise.all([
        fetchApi<any>(`/ssot/student/hub?exam_id=${examId}`).catch(() => null),
        fetchApi<any>(`/study-plans/verticalized?exam_id=${examId}`).catch(() => null),
        fetchApi<any[]>(`/catalog/exams/${examId}/documents`).catch(() => []),
      ]);
      setHubData(hub);
      setVerticalizedData(vert);
      setExamDocs(Array.isArray(docs) ? docs : []);
    } finally {
      setSyllabusLoading(false);
    }
  }, []);

  useEffect(() => {
    if (draft.step === "no_notice") {
      loadCatalog();
    }
  }, [draft.step, loadCatalog]);

  useEffect(() => {
    if (
      draft.examId &&
      ["position", "syllabus", "confirm", "availability", "review"].includes(draft.step)
    ) {
      loadExamAndPositions(draft.examId);
    }
  }, [draft.examId, draft.step, loadExamAndPositions]);

  useEffect(() => {
    if (draft.examId && ["syllabus", "confirm", "review"].includes(draft.step)) {
      loadSyllabusAndReadiness(draft.examId);
    }
  }, [draft.examId, draft.positionId, draft.step, loadSyllabusAndReadiness]);

  useEffect(() => {
    if (draft.step !== "processing" || !draft.jobId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      try {
        const res = await fetchApi<any>(`/catalog/jobs/${draft.jobId}`);
        if (!active) return;
        setJobData(res);
        setJobPollError(null);
        const st = String(res?.status || "").toUpperCase();
        if (st === "COMPLETED") {
          let resolvedExamId = res?.exam_id || null;
          if (!resolvedExamId) {
            const my = await fetchApi<any[]>("/catalog/my-exams").catch(() => []);
            if (my && my.length > 0) {
              resolvedExamId = my[0].exam_id || my[0].id;
            }
          }
          if (resolvedExamId) {
            updateDraft({ examId: resolvedExamId, step: "position" });
            return;
          }
        }
        if (st === "FAILED" || st === "CANCELLED") {
          return;
        }
      } catch (err: any) {
        if (!active) return;
        setJobPollError(err?.message || "Erro ao consultar o andamento do processamento.");
      }
      if (active) {
        timer = setTimeout(poll, 2500);
      }
    };

    poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [draft.step, draft.jobId, updateDraft]);

  const handleUploadPrimaryPdf = async () => {
    if (!selectedFile) {
      setUploadError("Selecione o arquivo PDF do edital principal antes de enviar.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    setUploadProgressPct(0);

    try {
      const token =
        typeof window !== "undefined" ? null : null;
      const formData = new FormData();
      formData.append("file", selectedFile);

      const uploadResp: any = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/v1/catalog/upload-notice");
        xhr.withCredentials = true;
        const csrfToken = getCsrfToken();
        if (csrfToken) xhr.setRequestHeader("X-CSRF-Token", csrfToken);
        if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgressPct(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || "{}");
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed?.detail?.message || parsed?.detail || `Erro HTTP ${xhr.status}`));
            }
          } catch {
            reject(new Error(`Erro HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error("Falha de conexão ao enviar o arquivo."));
        xhr.send(formData);
      });

      const fileKb = Math.max(1, Math.round(selectedFile.size / 1024));
      if (uploadResp?.is_duplicate_reused && uploadResp?.exam_id) {
        updateDraft({
          jobId: uploadResp.job_id || null,
          examId: uploadResp.exam_id,
          fileName: selectedFile.name,
          fileSizeKb: fileKb,
          step: "position",
          positionId: null,
          idempotencyKey: makeIdempotencyKey(),
        });
      } else if (uploadResp?.job_id) {
        setJobData({ status: uploadResp.status || "QUEUED", is_duplicate_reused: false });
        updateDraft({
          jobId: uploadResp.job_id,
          examId: uploadResp.exam_id || null,
          fileName: selectedFile.name,
          fileSizeKb: fileKb,
          step: "processing",
          positionId: null,
          idempotencyKey: makeIdempotencyKey(),
        });
      } else {
        throw new Error("Resposta inesperada ao iniciar o processamento do edital.");
      }
    } catch (err: any) {
      setUploadError(err?.message || "Não foi possível enviar o edital.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitOfficialUrl = async () => {
    const clean = officialUrl.trim();
    if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
      setCatalogError("Informe um link oficial válido começando com https://");
      return;
    }
    setUrlSubmitting(true);
    setCatalogError(null);
    try {
      const res = await fetchApi<any>("/journey/ingest-url", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ url: clean }),
      });
      if (res?.exam_id) {
        updateDraft({
          examId: res.exam_id,
          step: "position",
          positionId: null,
          idempotencyKey: makeIdempotencyKey(),
        });
      } else if (res?.job_id) {
        updateDraft({
          jobId: res.job_id,
          fileName: clean,
          fileSizeKb: null,
          step: "processing",
          positionId: null,
        });
      } else {
        setCatalogError(
          "Não foi possível identificar o edital nesse link. Tente escolher no catálogo ou enviar o PDF."
        );
      }
    } catch (err: any) {
      setCatalogError(err?.message || "Não foi possível consultar o link oficial informado.");
    } finally {
      setUrlSubmitting(false);
    }
  };

  const handleCancelJob = async () => {
    if (!draft.jobId) return;
    setCancellingJob(true);
    try {
      const res = await fetchApi<any>(`/catalog/jobs/${draft.jobId}/cancel`, {
        method: "POST",
        credentials: "include",
      });
      setJobData((prev: any) => ({ ...(prev || {}), status: res?.status || "CANCELLED" }));
    } catch (err: any) {
      setJobPollError(err?.message || "Não foi possível cancelar o processamento.");
    } finally {
      setCancellingJob(false);
    }
  };

  const handleRetryJob = async () => {
    if (!draft.jobId) return;
    setRetryingJob(true);
    setJobPollError(null);
    try {
      const res = await fetchApi<any>(`/catalog/jobs/${draft.jobId}/retry`, {
        method: "POST",
        credentials: "include",
      });
      setJobData(res);
      if (res?.status === "COMPLETED" && res?.exam_id) {
        updateDraft({ examId: res.exam_id, step: "position" });
      }
    } catch (err: any) {
      setJobPollError(err?.message || "Falha ao reprocessar o edital.");
    } finally {
      setRetryingJob(false);
    }
  };

  const handleSelectPosition = async (pos: any) => {
    if (!draft.examId) return;
    setSavingPosition(true);
    try {
      await fetchApi(`/catalog/exams/${draft.examId}/join`, {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          position_id: pos.id,
          is_primary: true,
        }),
      });
      await refreshContext().catch(() => {});
      updateDraft({
        positionId: pos.id,
        step: "syllabus",
        idempotencyKey: makeIdempotencyKey(),
      });
    } catch (err) {
      console.error("Erro ao selecionar cargo:", err);
    } finally {
      setSavingPosition(false);
    }
  };

  const handleUploadComplementaryDoc = async () => {
    if (!draft.examId || !compFile) return;
    setCompUploading(true);
    setCompFeedback(null);
    try {
      const token =
        typeof window !== "undefined" ? null : null;
      const subtypeMap: Record<string, string> = {
        syllabus: "PROGRAMA_PROVA",
        exam_blueprint: "QUADRO_PROVAS",
        rectification: "RETIFICACAO",
      };
      const fd = new FormData();
      fd.append("file", compFile);
      fd.append("doc_category", "EDITAL_COMPLEMENTAR");
      fd.append("doc_subtype", subtypeMap[compRole] || "PROGRAMA_PROVA");
      fd.append("document_role", compRole);
      fd.append("extract_syllabus", "true");
      if (draft.positionId) fd.append("position_id", draft.positionId);

      const resp = await fetch(`/api/v1/catalog/exams/${draft.examId}/documents`, {
        method: "POST",
        credentials: "include",
        headers: {
          ...getCsrfHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: fd,
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody?.detail?.message || errBody?.detail || `Erro HTTP ${resp.status}`);
      }
      const resultBody = await resp.json().catch(() => ({}));
      const pagesCount = Number(resultBody?.total_pages ?? 0);
      const chunksCount = Number(resultBody?.total_chunks ?? 0);
      const discCount = Number(resultBody?.extracted_disciplines_count ?? 0);
      const topicsCount = Number(resultBody?.extracted_topics_count ?? 0);
      setCompFeedback(
        `Documento vinculado e indexado (${pagesCount} pág., ${chunksCount} trechos, ${discCount} disciplina(s), ${topicsCount} tópico(s)). Atualizando cargos e programa...`
      );
      setCompFile(null);
      await loadExamAndPositions(draft.examId);
      await loadSyllabusAndReadiness(draft.examId);
      setTimeout(() => {
        setCompModalOpen(false);
      }, 1200);
    } catch (err: any) {
      setCompFeedback(err?.message || "Erro ao enviar documento complementar.");
    } finally {
      setCompUploading(false);
    }
  };

  const handleFinalizePlan = async () => {
    if (!draft.examId || !draft.positionId) return;
    if (finalizeLockRef.current || finalizing) return;
    finalizeLockRef.current = true;
    setFinalizing(true);
    setFinalizeError(null);

    try {
      const examTitle = examDetail?.title || "Plano de Estudos MOY";
      const targetDate =
        examDetail?.test_date && classifyExamDate(examDetail.test_date).status === "confirmed"
          ? examDetail.test_date.slice(0, 10)
          : null;

      const plan = await fetchApi<any>("/study-plans/generate", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          exam_id: draft.examId,
          position_id: draft.positionId,
          title: `Plano MOY — ${examTitle}`,
          hours_per_day: draft.hoursPerDay,
          days_per_week: draft.daysPerWeek,
          target_date: targetDate,
          experience_level: draft.experienceLevel,
          idempotency_key: draft.idempotencyKey || makeIdempotencyKey(),
          preserve_completed_on_rectification: true,
        }),
      });

      const items: any[] = Array.isArray(plan?.items) ? plan.items : [];
      const firstUsable =
        items.find((it) => !it.is_completed && it.status !== "completed") || items[0];

      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      await refreshContext().catch(() => {});

      if (firstUsable?.id) {
        router.push(`/sessao/${firstUsable.id}`);
      } else {
        router.push("/cronograma");
      }
    } catch (err: any) {
      setFinalizeError(
        err?.message ||
          "Não foi possível gerar o plano agora. Seus dados continuam salvos — tente novamente."
      );
    } finally {
      finalizeLockRef.current = false;
      setFinalizing(false);
    }
  };

  const selectedPosition = useMemo(
    () => positions.find((p) => p.id === draft.positionId) || null,
    [positions, draft.positionId]
  );

  const filteredPositions = useMemo(() => {
    const q = positionQuery.trim().toLowerCase();
    if (!q) return positions;
    return positions.filter((p) =>
      `${p.title || ""} ${p.area || ""} ${p.locality || ""} ${p.code || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [positions, positionQuery]);

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return catalogExams;
    return catalogExams.filter((e) =>
      `${e.title || ""} ${e.organization || ""} ${e.board_name || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [catalogExams, catalogQuery]);

  const validatedDisciplines: any[] = useMemo(() => {
    const fromVert = verticalizedData?.disciplines || [];
    if (Array.isArray(fromVert) && fromVert.length > 0) return fromVert;
    const fromHub = hubData?.official_facts?.validated_disciplines || [];
    return Array.isArray(fromHub) ? fromHub : [];
  }, [verticalizedData, hubData]);

  const hasValidatedSyllabus = Boolean(
    verticalizedData?.has_validated_syllabus ||
      hubData?.readiness_matrix?.cronograma?.allowed
  );

  const hasOfficialWeights = useMemo(() => {
    if (validatedDisciplines.length < 2) return false;
    const weights = new Set(
      validatedDisciplines.map((d) => Number(d.weight ?? 1).toFixed(2))
    );
    return weights.size > 1;
  }, [validatedDisciplines]);

  const dateInfo = classifyExamDate(examDetail?.test_date || examDetail?.exam_date);
  const { h: dispH, m: dispM } = formatHoursDisplay(draft.hoursPerDay);
  const officialBoardName = examDetail?.board_name || "Banca não informada";

  const jobStatus = String(jobData?.status || "QUEUED").toUpperCase();
  const stageLabelMap: Record<string, string> = {
    QUEUED: "Na fila de análise",
    PENDING: "Na fila de análise",
    VALIDATING: "Verificando documento",
    EXTRACTING: "Lendo o edital",
    IDENTIFYING: "Identificando cargos e vagas",
    RESEARCHING: "Consultando informações oficiais",
    VALIDATING_OUTPUT: "Organizando resultados",
    COMPLETED: "Análise concluída",
    NEEDS_COMPLEMENTARY_DOC: "Aguardando anexo complementar",
    FAILED: "Não foi possível concluir",
    CANCELLED: "Análise cancelada",
    RETRYING: "Retomando análise",
  };
  const stageLabelPt = stageLabelMap[jobStatus] || "Em andamento";
  const jobIsTerminal = ["COMPLETED", "FAILED", "CANCELLED"].includes(jobStatus);

  const processingStages = [
    { key: "UPLOAD", label: "Envio do arquivo recebido", done: true, active: false },
    {
      key: "EXTRACTING",
      label: "Lendo o conteúdo e as informações do edital",
      done: ["IDENTIFYING", "RESEARCHING", "VALIDATING_OUTPUT", "COMPLETED"].includes(jobStatus),
      active: ["QUEUED", "VALIDATING", "EXTRACTING", "RETRYING"].includes(jobStatus),
    },
    {
      key: "IDENTIFYING",
      label: "Identificando cargos, vagas e fonte oficial",
      done: ["VALIDATING_OUTPUT", "COMPLETED"].includes(jobStatus),
      active: ["IDENTIFYING", "RESEARCHING"].includes(jobStatus),
    },
    {
      key: "VALIDATING_OUTPUT",
      label: "Organizando disciplinas e estrutura de estudo",
      done: jobStatus === "COMPLETED",
      active: ["VALIDATING_OUTPUT", "INDEXING", "BUILDING_STUDY_PLAN"].includes(jobStatus),
    },
  ];

  return (
    <div
      className={`${subscriberStyles.workspace} py-2 sm:py-4 pb-10`}
      data-testid="novo-plano-wizard"
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between text-xs text-[#082446]/70">
          <div className="flex items-center gap-2 font-medium">
            <Link href="/dashboard" className="hover:text-[#082446] hover:underline">
              Meus Concursos
            </Link>
            <span>›</span>
            <span className="font-bold text-[#082446]">Novo Plano de Estudos</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#082446]/15 font-semibold text-[#082446]">
            {draft.step === "upload" || draft.step === "no_notice"
              ? "Passo 1 de 7"
              : draft.step === "processing"
              ? "Passo 2 de 7"
              : draft.step === "position"
              ? "Passo 3 de 7"
              : draft.step === "syllabus"
              ? "Passo 4 de 7"
              : draft.step === "confirm"
              ? "Passo 5 de 7"
              : draft.step === "availability"
              ? "Passo 6 de 7"
              : "Passo 7 de 7"}
          </span>
        </div>

        {/* STEP 1: ENVIE OS DOCUMENTOS */}
        {draft.step === "upload" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-6 text-center"
            data-testid="step-upload"
          >
            <div className="space-y-2 max-w-xl mx-auto">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#082446] tracking-tight">
                Envie os documentos do concurso
              </h1>
              <p className="text-sm text-[#082446]/75 leading-relaxed">
                Comece pelo <strong>edital principal</strong>. Conteúdo programático, retificações
                e quadro de provas ou pesos podem estar em publicações separadas — a MOY busca na
                fonte oficial ou permite enviá-los na etapa seguinte.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
              <div className="rounded-2xl border-2 border-[#EA731A] bg-[#EA731A]/5 p-4 space-y-1">
                <span className="text-xs font-extrabold text-[#082446] flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#EA731A]" />
                  1. Edital principal
                </span>
                <p className="text-xs text-[#082446]/75">Envie primeiro este PDF oficial.</p>
              </div>
              <div className="rounded-2xl border border-[#082446]/15 bg-[#F4F1E8]/50 p-4 space-y-1">
                <span className="text-xs font-bold text-[#082446] flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#082446]/70" />
                  2. Conteúdo programático
                </span>
                <p className="text-xs text-[#082446]/70">
                  Buscamos na fonte oficial ou pedimos depois, se faltar.
                </p>
              </div>
              <div className="rounded-2xl border border-[#082446]/15 bg-[#F4F1E8]/50 p-4 space-y-1">
                <span className="text-xs font-bold text-[#082446] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#082446]/70" />
                  3. Provas, pesos e retificações
                </span>
                <p className="text-xs text-[#082446]/70">
                  PDFs separados vinculados após a análise inicial.
                </p>
              </div>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f && f.name.toLowerCase().endsWith(".pdf")) {
                  setSelectedFile(f);
                  setUploadError(null);
                } else {
                  setUploadError("Envie um arquivo em formato PDF.");
                }
              }}
              className="cursor-pointer rounded-3xl border-2 border-dashed border-[#082446]/20 hover:border-[#EA731A] bg-[#F4F1E8]/40 py-10 px-6 flex flex-col items-center justify-center gap-3 transition"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                data-testid="pdf-file-input"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                  setUploadError(null);
                }}
              />
              <div className="w-16 h-16 rounded-full bg-[#EA731A] text-[#082446] flex items-center justify-center shadow-md">
                <Upload className="w-7 h-7 stroke-[2.2]" />
              </div>
              {selectedFile ? (
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#082446]">{selectedFile.name}</p>
                  <p className="text-xs text-[#082446]/65">
                    {Math.max(1, Math.round(selectedFile.size / 1024))} KB · Pronto para envio
                  </p>
                </div>
              ) : (
                <p className="text-sm font-semibold text-[#082446]/80">
                  Arraste o PDF do edital aqui ou clique no ícone
                </p>
              )}
            </div>

            {uploading && (
              <div className="space-y-1.5 max-w-md mx-auto text-left">
                <div className="flex justify-between text-xs font-semibold text-[#082446]">
                  <span>Enviando arquivo para a MOY...</span>
                  <span className="tabular-nums">{uploadProgressPct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#F4F1E8] overflow-hidden">
                  <div
                    className="h-2 rounded-full bg-[#EA731A] transition-all"
                    style={{ width: `${uploadProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            {uploadError && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-800 flex items-center gap-2 text-left">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <div className="space-y-2.5 max-w-md mx-auto">
              <button
                type="button"
                onClick={handleUploadPrimaryPdf}
                disabled={uploading}
                data-testid="enviar-edital-btn"
                className="w-full py-3.5 px-6 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm shadow-sm transition disabled:opacity-60"
              >
                {uploading ? "Enviando edital..." : "Enviar edital"}
              </button>

              <button
                type="button"
                onClick={() => updateDraft({ step: "no_notice" })}
                data-testid="nao-tenho-edital-btn"
                className="w-full py-3 px-6 rounded-xl border border-[#082446]/20 bg-white hover:bg-[#F4F1E8] text-[#082446] font-semibold text-sm transition"
              >
                Não tenho o edital
              </button>

              <Link
                href="/dashboard"
                className="inline-block pt-1 text-xs font-semibold text-[#082446]/70 hover:text-[#082446]"
              >
                Voltar
              </Link>
            </div>

            {/* Outras formas de começar (unificado do antigo botão Escolher meu concurso) */}
            <div className="pt-5 border-t border-[#082446]/10 text-left space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#082446]/60 text-center">
                Ou comece de outra forma
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setJourneyModalTab("url")}
                  data-testid="step1-option-url"
                  className="group rounded-2xl border border-[#082446]/15 hover:border-[#EA731A] bg-[#FAF8F3] hover:bg-white p-4 text-left transition flex items-start gap-3 min-h-[44px]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#EA731A]/12 text-[#EA731A] flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-extrabold text-[#082446] group-hover:text-[#EA731A] transition">
                      Informar o link do edital
                    </div>
                    <p className="text-xs text-[#082446]/70 m-0 leading-snug">
                      Cole o link oficial publicado pela banca.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setJourneyModalTab("catalog")}
                  data-testid="step1-option-catalog"
                  className="group rounded-2xl border border-[#082446]/15 hover:border-[#EA731A] bg-[#FAF8F3] hover:bg-white p-4 text-left transition flex items-start gap-3 min-h-[44px]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#082446]/8 text-[#082446] flex items-center justify-center shrink-0">
                    <Search className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-sm font-extrabold text-[#082446] group-hover:text-[#EA731A] transition">
                      Escolher um concurso disponível
                    </div>
                    <p className="text-xs text-[#082446]/70 m-0 leading-snug">
                      Concursos já organizados na plataforma.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        <OnboardingJourneyModal
          isOpen={journeyModalTab !== null}
          initialTab={journeyModalTab ?? "catalog"}
          onClose={() => setJourneyModalTab(null)}
          onCompleted={() => {
            setJourneyModalTab(null);
            void refreshContext();
            router.push("/dashboard");
          }}
        />

        {/* STEP 1B: NÃO TENHO O EDITAL */}
        {draft.step === "no_notice" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-6"
            data-testid="step-no-notice"
          >
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-[#082446]">
                Escolha no catálogo ou informe o link oficial
              </h1>
              <p className="text-sm text-[#082446]/75">
                Selecione um concurso já verificado no catálogo da MOY ou cole o endereço da página
                oficial do certame.
              </p>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#082446]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder="Buscar por órgão, edital ou banca..."
                  className="w-full rounded-xl border border-[#082446]/20 bg-[#F4F1E8]/30 pl-10 pr-4 py-2.5 text-sm text-[#082446] focus:border-[#EA731A] focus:outline-none"
                />
              </div>

              {catalogLoading ? (
                <div className="py-6 text-center text-xs text-[#082446]/70 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#EA731A]" />
                  Consultando catálogo oficial...
                </div>
              ) : filteredCatalog.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
                  {filteredCatalog.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() =>
                        updateDraft({
                          examId: ex.id,
                          positionId: null,
                          step: "position",
                          idempotencyKey: makeIdempotencyKey(),
                        })
                      }
                      className="text-left rounded-2xl border border-[#082446]/15 hover:border-[#EA731A] bg-white hover:bg-[#F4F1E8]/40 p-4 space-y-1 transition"
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-[#EA731A]">
                        {ex.organization || "Órgão oficial"}
                      </p>
                      <p className="text-sm font-bold text-[#082446] line-clamp-2">{ex.title}</p>
                      <p className="text-xs text-[#082446]/65">
                        {ex.board_name || "Banca não informada"} ·{" "}
                        {Array.isArray(ex.positions) ? ex.positions.length : 0} cargo(s)
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#082446]/70 py-3">
                  Nenhum edital encontrado com esse filtro. Informe o link oficial abaixo ou volte
                  para enviar o PDF.
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-[#F4F1E8]/60 border border-[#082446]/12 p-4 space-y-3">
              <label className="block text-xs font-bold text-[#082446]">
                Ou informe o link oficial do concurso / edital
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  placeholder="https://portal.orgao.gov.br/concursos/..."
                  className="flex-1 rounded-xl border border-[#082446]/20 bg-white px-3.5 py-2.5 text-sm text-[#082446]"
                />
                <button
                  type="button"
                  onClick={handleSubmitOfficialUrl}
                  disabled={urlSubmitting || !officialUrl.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#082446] hover:bg-[#0d3566] text-white font-bold text-xs transition disabled:opacity-50"
                >
                  {urlSubmitting ? "Buscando..." : "Consultar fonte oficial"}
                </button>
              </div>
            </div>

            {catalogError && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                {catalogError}
              </div>
            )}

            <button
              type="button"
              onClick={() => updateDraft({ step: "upload" })}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#082446]/80 hover:text-[#082446]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao envio de PDF
            </button>
          </div>
        )}

        {/* STEP 2: PROCESSANDO SEU EDITAL */}
        {draft.step === "processing" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-6"
            data-testid="step-processing"
          >
            <div className="rounded-2xl bg-[#F4F1E8]/70 border border-[#082446]/12 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#082446] truncate">
                  {draft.fileName || "Edital enviado"}
                </p>
                <p className="text-xs text-[#082446]/65">
                  {draft.fileSizeKb ? `${draft.fileSizeKb} KB · ` : ""}
                  Documento em análise
                </p>
              </div>
              <FileText className="w-6 h-6 text-[#EA731A] shrink-0" />
            </div>

            <div className="rounded-2xl border border-[#082446]/12 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-base font-extrabold text-[#082446]">
                  Processando seu edital
                </h1>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#082446]/8 text-[#082446]">
                  {stageLabelPt}
                </span>
              </div>

              {jobData?.current_stage_message && (
                <p className="text-xs text-[#082446]/75">
                  {jobData.current_stage_message
                    .replace(/\bcom IA\b/gi, "")
                    .replace(/\bIA\b/g, "a MOY")
                    .replace(/\bmetadados\b/gi, "informações")
                    .replace(/\s{2,}/g, " ")
                    .trim()}
                </p>
              )}

              <div className="space-y-3">
                {processingStages.map((st) => (
                  <div key={st.key} className="flex items-center gap-3 text-sm">
                    {st.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : st.active && !jobIsTerminal ? (
                      <Loader2 className="w-4 h-4 text-[#EA731A] animate-spin shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-[#082446]/20 shrink-0" />
                    )}
                    <span
                      className={
                        st.done
                          ? "text-emerald-800 font-semibold"
                          : st.active
                          ? "text-[#082446] font-bold"
                          : "text-[#082446]/50"
                      }
                    >
                      {st.label}
                    </span>
                  </div>
                ))}
              </div>

              {!jobIsTerminal && (
                <p className="text-xs text-[#082446]/65 pt-2">
                  Você pode recarregar esta página a qualquer momento — a MOY retoma exatamente de
                  onde parou.
                </p>
              )}
            </div>

            {(jobStatus === "FAILED" || jobStatus === "CANCELLED" || jobPollError) && (
              <div className="rounded-2xl bg-red-50 border border-red-200 p-4 space-y-3">
                <div className="flex items-start gap-2 text-xs text-red-900 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {jobStatus === "CANCELLED"
                      ? "Processamento cancelado. Você pode tentar novamente ou enviar outro edital."
                      : jobData?.error_message ||
                        jobPollError ||
                        "O processamento encontrou uma falha temporária."}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleRetryJob}
                    disabled={retryingJob}
                    data-testid="retry-job-btn"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-[#082446] font-bold text-xs transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {retryingJob ? "Reprocessando..." : "Tentar novamente"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft({ step: "upload", jobId: null, examId: null, positionId: null })
                    }
                    className="px-4 py-2 rounded-xl border border-[#082446]/20 bg-white text-[#082446] font-semibold text-xs"
                  >
                    Enviar outro edital
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link
                href="/dashboard"
                data-testid="processing-voltar-btn"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#082446]/80 hover:text-[#082446]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar (continuar em segundo plano)
              </Link>

              {!jobIsTerminal && (
                <button
                  type="button"
                  onClick={handleCancelJob}
                  disabled={cancellingJob}
                  data-testid="cancel-job-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 font-bold text-xs transition"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  {cancellingJob ? "Cancelando..." : "Cancelar processamento"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* STEP 3: SELECIONE O CARGO */}
        {draft.step === "position" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-6"
            data-testid="step-position"
          >
            <div className="space-y-1.5 text-center">
              <h1 className="text-2xl font-extrabold text-[#082446]">Selecione o cargo</h1>
              <p className="text-sm text-[#082446]/75">
                Escolha o cargo desejado para personalizar seu plano de estudos.
              </p>
              <div className="pt-1">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#082446] text-white text-xs font-bold"
                  data-testid="wizard-positions-count-badge"
                >
                  <Briefcase className="w-3.5 h-3.5 text-[#EA731A]" />
                  {positions.length} opção(ões) elegível(is) no edital vigente
                </span>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#082446]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={positionQuery}
                onChange={(e) => setPositionQuery(e.target.value)}
                placeholder="Filtrar por cargo, área ou unidade..."
                data-testid="wizard-position-search"
                className="w-full rounded-xl border border-[#082446]/20 bg-[#F4F1E8]/30 pl-10 pr-4 py-2.5 text-sm text-[#082446] focus:border-[#EA731A] focus:outline-none"
              />
            </div>

            {positionsLoading ? (
              <div className="py-10 text-center text-xs text-[#082446]/70 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#EA731A]" />
                Carregando opções verificadas do edital...
              </div>
            ) : filteredPositions.length > 0 ? (
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1"
                data-testid="wizard-positions-grid"
              >
                {filteredPositions.map((pos) => {
                  const isSel = pos.id === draft.positionId;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      disabled={savingPosition}
                      onClick={() => handleSelectPosition(pos)}
                      data-testid="wizard-position-card"
                      className={`text-left rounded-2xl border p-4 space-y-2 transition ${
                        isSel
                          ? "border-[#EA731A] bg-[#EA731A]/8 ring-2 ring-[#EA731A]/20"
                          : "border-[#082446]/15 bg-white hover:border-[#EA731A] hover:bg-[#F4F1E8]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#082446]/60">
                          CARGO
                        </span>
                        {pos.vacancies_direct !== null && pos.vacancies_direct !== undefined && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F4F1E8] text-[#082446]">
                            {pos.vacancies_direct > 0
                              ? `${pos.vacancies_direct} vaga(s)`
                              : pos.vacancies_cr
                              ? "Cadastro de reserva"
                              : "0 vagas diretas"}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#082446] leading-snug">
                        {pos.title || pos.role_title}
                      </p>
                      {pos.area && (
                        <p className="text-xs font-semibold text-[#EA731A]">{pos.area}</p>
                      )}
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#082446]/70 pt-1">
                        {pos.code && <span>Código {pos.code}</span>}
                        {pos.locality && <span>{pos.locality}</span>}
                        {pos.workload && <span>{pos.workload}</span>}
                        {pos.education_level && pos.education_level !== "não informado" && (
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="w-3 h-3" />
                            {pos.education_level}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
                Nenhuma opção corresponde ao filtro informado.
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCompModalOpen(true)}
                data-testid="open-complementary-doc-btn"
                className="w-full py-3 rounded-xl border border-[#082446]/20 bg-white hover:bg-[#F4F1E8] text-[#082446] font-semibold text-sm transition"
              >
                Enviar documento complementar (programa, provas/pesos ou retificação)
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDraft({ step: "upload", examId: null, positionId: null, jobId: null })
                }
                className="w-full py-2.5 rounded-xl border border-[#082446]/15 bg-[#F4F1E8]/40 hover:bg-[#F4F1E8] text-[#082446]/80 font-semibold text-xs transition"
              >
                Enviar outro edital
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: PROGRAMA E PRONTIDÃO */}
        {draft.step === "syllabus" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-6"
            data-testid="step-syllabus"
          >
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-[#EA731A]/15 text-[#EA731A] flex items-center justify-center mx-auto">
                {syllabusLoading ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : (
                  <BookOpen className="w-7 h-7" />
                )}
              </div>
              <h1 className="text-2xl font-extrabold text-[#082446]">
                {syllabusLoading
                  ? "Verificando conteúdo programático"
                  : hasValidatedSyllabus
                  ? "Conteúdo programático validado"
                  : "Cargo salvo — programa oficial pendente"}
              </h1>
              <p className="text-sm text-[#082446]/75">
                Cargo selecionado:{" "}
                <strong className="text-[#082446]">
                  {selectedPosition?.title || "Cargo confirmado"}
                </strong>
              </p>
            </div>

            {!syllabusLoading && (
              <div className="space-y-4">
                {hasValidatedSyllabus ? (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
                    <p className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {validatedDisciplines.length} disciplina(s) oficial(is) validada(s) para este
                      cargo
                    </p>
                    <p className="text-xs text-emerald-800">
                      Todas as ferramentas do plano (Cronograma, Edital Verticalizado, Resumos e
                      Sessão de Estudo) estão liberadas para esta versão do edital.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
                    <p className="text-sm font-bold text-amber-950 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      Programa oficial deste cargo ainda não foi validado
                    </p>
                    <p className="text-xs text-amber-900 leading-relaxed">
                      Sua escolha de cargo foi salva com segurança. Para liberar o cronograma e os
                      estudos contextualizados, envie o anexo de conteúdo programático abaixo ou
                      continue para revisar as informações já comprovadas.
                    </p>
                  </div>
                )}

                <div className="rounded-2xl bg-[#F4F1E8]/60 border border-[#082446]/12 p-4 space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#082446]/70">
                    Fontes e documentos vinculados ({examDocs.length})
                  </p>
                  <div className="flex flex-wrap gap-4">
                    {selectedPosition?.source_url && (
                      <a
                        href={selectedPosition.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#082446] hover:text-[#EA731A] underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Fonte oficial do cargo no portal
                      </a>
                    )}
                    {selectedPosition?.syllabus_url && (
                      <a
                        href={selectedPosition.syllabus_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#082446] hover:text-[#EA731A] underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Link do programa oficial
                      </a>
                    )}
                  </div>
                  {examDocs.length > 0 && (
                    <ul className="space-y-1 pt-1">
                      {examDocs.slice(0, 5).map((doc: any) => (
                        <li key={doc.id} className="text-xs text-[#082446]/80 flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-[#EA731A] shrink-0" />
                          <span className="truncate">{doc.title || doc.file_name}</span>
                          {doc.document_role && (
                            <span className="px-1.5 py-0.5 rounded bg-white border border-[#082446]/15 text-[10px] font-bold">
                              {doc.document_role}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCompModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl border border-[#082446]/20 bg-white hover:bg-[#F4F1E8] text-[#082446] font-bold text-xs transition"
                  >
                    Enviar programa / anexo faltante
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateDraft({ step: "position" })}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#082446]/80 hover:text-[#082446]"
                    >
                      Voltar
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDraft({ step: "confirm" })}
                      data-testid="syllabus-continuar-btn"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm shadow-sm transition"
                    >
                      <span>Continuar</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 5: SEU CONCURSO */}
        {draft.step === "confirm" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-6"
            data-testid="step-confirm"
          >
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-extrabold text-[#082446]">Seu concurso</h1>
              <p className="text-sm text-[#082446]/75">
                Confirme as informações extraídas do edital oficial.
              </p>
            </div>

            <div className="rounded-2xl border border-[#082446]/15 bg-[#F4F1E8]/40 p-5 space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#082446]/60">
                CONCURSO · VERSÃO {examDetail?.notice_version || 1}
              </span>
              <h2 className="text-base font-extrabold text-[#082446]">
                {examDetail?.title || "Concurso selecionado"}
              </h2>
              <p className="text-xs text-[#082446]/75">
                Órgão: <strong>{examDetail?.organization || "Não informado"}</strong>
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#082446]/80 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#EA731A]" />
                  Banca oficial: <strong>{officialBoardName}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#EA731A]" />
                  <strong>{dateInfo.label}</strong>
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#082446]/15 bg-white p-4 text-xs text-[#082446]/80 flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-[#EA731A] shrink-0 mt-0.5" />
              <span>{dateInfo.helper}</span>
            </div>

            <div className="rounded-2xl border border-[#082446]/15 bg-white p-5 space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#082446]/60">
                CARGO SELECIONADO
              </span>
              <p className="text-sm font-bold text-[#082446]">
                {selectedPosition?.title || "Cargo selecionado"}
              </p>
              {selectedPosition?.area && (
                <p className="text-xs font-semibold text-[#EA731A]">{selectedPosition.area}</p>
              )}
              <button
                type="button"
                onClick={() => updateDraft({ step: "position" })}
                data-testid="alterar-cargo-btn"
                className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-[#082446] hover:text-[#EA731A]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Alterar cargo
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#082446]">
                Banca de referência para treino (opcional)
              </label>
              <select
                value={draft.referenceBoard}
                onChange={(e) => updateDraft({ referenceBoard: e.target.value })}
                data-testid="reference-board-select"
                className="w-full rounded-xl border border-[#082446]/20 bg-white px-4 py-3 text-sm text-[#082446]"
              >
                <option value="">Usar banca oficial ({officialBoardName})</option>
                {TRAINING_BOARDS.filter(Boolean).map((b) => (
                  <option key={b} value={b}>
                    Referência de treino: {b}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#082446]/65">
                A banca de referência ajusta apenas o estilo dos treinos e não substitui a banca
                oficial do edital.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => updateDraft({ step: "availability" })}
                data-testid="confirm-continuar-btn"
                className="w-full py-3.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm shadow-sm transition"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={() => updateDraft({ step: "syllabus" })}
                className="w-full py-2 text-xs font-bold text-[#082446]/70 hover:text-[#082446]"
              >
                Voltar
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: DISPONIBILIDADE */}
        {draft.step === "availability" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-7 text-center"
            data-testid="step-availability"
          >
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-[#082446]">Disponibilidade</h1>
              <p className="text-sm text-[#082446]/75">
                Quantas horas por dia você consegue dedicar aos estudos?
              </p>
            </div>

            <div className="flex items-center justify-center gap-6 py-2">
              <button
                type="button"
                aria-label="Diminuir 30 minutos"
                onClick={() =>
                  updateDraft({
                    hoursPerDay: Math.max(0.5, Number((draft.hoursPerDay - 0.5).toFixed(1))),
                  })
                }
                className="w-11 h-11 rounded-full border border-[#082446]/20 bg-white hover:bg-[#F4F1E8] text-[#082446] flex items-center justify-center transition"
              >
                <Minus className="w-5 h-5" />
              </button>

              <div className="tabular-nums">
                <span className="text-5xl font-black text-[#082446]">{dispH}</span>
                <span className="text-xl font-bold text-[#082446]/60 mx-1">h</span>
                <span className="text-5xl font-black text-[#082446]">{dispM}</span>
                <span className="text-xl font-bold text-[#082446]/60 ml-1">min</span>
                <p className="text-xs text-[#082446]/65 mt-1">por dia</p>
              </div>

              <button
                type="button"
                aria-label="Aumentar 30 minutos"
                onClick={() =>
                  updateDraft({
                    hoursPerDay: Math.min(12, Number((draft.hoursPerDay + 0.5).toFixed(1))),
                  })
                }
                className="w-11 h-11 rounded-full border border-[#082446]/20 bg-white hover:bg-[#F4F1E8] text-[#082446] flex items-center justify-center transition"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {[1, 2, 3, 5, 7].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => updateDraft({ hoursPerDay: h })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                    draft.hoursPerDay === h
                      ? "bg-[#082446] text-white border-[#082446]"
                      : "bg-white text-[#082446] border-[#082446]/20 hover:border-[#EA731A]"
                  }`}
                >
                  {h}h/dia
                </button>
              ))}
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <p className="text-xs font-bold text-[#082446]">Dias de estudo por semana</p>
              <div className="grid grid-cols-3 gap-2">
                {[5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => updateDraft({ daysPerWeek: d })}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      draft.daysPerWeek === d
                        ? "bg-[#082446] text-white border-[#082446]"
                        : "bg-[#F4F1E8]/50 text-[#082446] border-[#082446]/15 hover:border-[#EA731A]"
                    }`}
                  >
                    {d} dias/sem
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 max-w-lg mx-auto text-left pt-2">
              <p className="text-xs font-bold text-[#082446]">
                Sua experiência atual (calibra a duração de cada bloco do plano)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(["iniciante", "intermediario", "avancado"] as ExperienceLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateDraft({ experienceLevel: lvl })}
                    className={`rounded-xl border p-3 text-left transition ${
                      draft.experienceLevel === lvl
                        ? "border-[#EA731A] bg-[#EA731A]/10"
                        : "border-[#082446]/15 bg-white hover:bg-[#F4F1E8]/40"
                    }`}
                  >
                    <p className="text-xs font-extrabold text-[#082446]">
                      {EXPERIENCE_META[lvl].label}
                    </p>
                    <p className="text-[11px] text-[#082446]/70 mt-0.5">
                      Blocos de {EXPERIENCE_META[lvl].blockMinutes} min
                    </p>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#082446]/65">
                {EXPERIENCE_META[draft.experienceLevel].effect}
              </p>
            </div>

            <div className="space-y-2.5 max-w-md mx-auto pt-2">
              <button
                type="button"
                onClick={() => updateDraft({ step: "review" })}
                data-testid="availability-continuar-btn"
                className="w-full py-3.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm shadow-sm transition"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={() => updateDraft({ step: "confirm" })}
                className="w-full py-2 text-xs font-bold text-[#082446]/70 hover:text-[#082446]"
              >
                Voltar
              </button>
            </div>
          </div>
        )}

        {/* STEP 7: TUDO PRONTO! */}
        {draft.step === "review" && (
          <div
            className="rounded-3xl bg-white border border-[#082446]/12 p-6 sm:p-8 shadow-sm space-y-6"
            data-testid="step-review"
          >
            <div className="text-center space-y-1">
              <h1 className="text-2xl font-extrabold text-[#082446]">
                {hasValidatedSyllabus ? "Tudo pronto!" : "Quase pronto!"}
              </h1>
              <p className="text-sm text-[#082446]/75">
                {hasValidatedSyllabus
                  ? "Confira o resumo e finalize para gerar seu plano de estudos personalizado."
                  : "Seu cargo e sua disponibilidade já foram salvos. Envie o conteúdo programático oficial para liberar a geração do plano."}
              </p>
            </div>

            <div className="rounded-2xl border border-[#082446]/15 bg-[#F4F1E8]/40 p-4 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#082446]/60">
                CONCURSO · VERSÃO {examDetail?.notice_version || 1}
              </span>
              <p className="text-sm font-extrabold text-[#082446]">
                {examDetail?.title || "Concurso selecionado"}
              </p>
              <p className="text-xs text-[#082446]/75">
                Banca oficial: <strong>{officialBoardName}</strong>
                {draft.referenceBoard ? ` · Treino: ${draft.referenceBoard}` : ""}
              </p>
              <p className="text-xs text-[#082446]/75">
                Situação da data: <strong>{dateInfo.label}</strong>
              </p>
            </div>

            <div className="rounded-2xl border border-[#082446]/15 bg-white p-4 space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#082446]/60">
                CARGO
              </span>
              <p className="text-sm font-bold text-[#082446]">
                {selectedPosition?.title || "Cargo selecionado"}
              </p>
              {selectedPosition?.area && (
                <p className="text-xs font-semibold text-[#EA731A]">{selectedPosition.area}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#082446]/15 bg-white p-4 space-y-1">
                <span className="text-xs font-semibold text-[#082446]/65 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#EA731A]" />
                  Disponibilidade
                </span>
                <p className="text-base font-extrabold text-[#082446]">
                  {dispH}h{dispM !== "00" ? `${dispM}` : ""}/dia · {draft.daysPerWeek} dias/sem
                </p>
                <p className="text-[11px] text-[#082446]/65">
                  Total: {(draft.hoursPerDay * draft.daysPerWeek).toFixed(1)}h/semana
                </p>
              </div>

              <div className="rounded-2xl border border-[#082446]/15 bg-white p-4 space-y-1">
                <span className="text-xs font-semibold text-[#082446]/65 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#EA731A]" />
                  Experiência
                </span>
                <p className="text-base font-extrabold text-[#082446]">
                  {EXPERIENCE_META[draft.experienceLevel].label}
                </p>
                <p className="text-[11px] text-[#082446]/65">
                  Influencia o plano: blocos de{" "}
                  {EXPERIENCE_META[draft.experienceLevel].blockMinutes} min.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F4F1E8]/70 border border-[#082446]/12 p-4 text-xs text-[#082446]/85 space-y-1">
              <p className="font-bold text-[#082446]">
                Critério de distribuição:{" "}
                {hasOfficialWeights
                  ? "Pesos oficiais comprovados no edital"
                  : "Critério equilibrado da MOY (pesos oficiais não informados no edital)"}
              </p>
              <p>
                {dateInfo.status === "confirmed"
                  ? `Planejamento calibrado até a data oficial (${dateInfo.label}).`
                  : "Sem data oficial futura confirmada: o plano opera em ciclo contínuo de 90 dias."}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#082446]">
                  Disciplinas validadas ({validatedDisciplines.length})
                </span>
                <span className="text-[#082446]/65">
                  {validatedDisciplines.reduce(
                    (acc, d) => acc + (Array.isArray(d.topics) ? d.topics.length : 0),
                    0
                  )}{" "}
                  tópico(s)
                </span>
              </div>

              {hasValidatedSyllabus && validatedDisciplines.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {validatedDisciplines.map((disc: any) => (
                    <div
                      key={disc.id || disc.name}
                      className="rounded-xl border border-[#082446]/12 bg-white p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-bold text-[#082446]">{disc.name}</span>
                      <span className="text-[#082446]/65 shrink-0">
                        {Array.isArray(disc.topics) ? disc.topics.length : 0} tópico(s)
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 space-y-2">
                  <p className="font-bold">
                    Programa oficial ainda pendente para este cargo — geração de plano bloqueada.
                  </p>
                  <p>
                    Sua seleção de cargo e disponibilidade foram preservadas. Envie o conteúdo
                    programático oficial para gerar o cronograma e iniciar sua primeira sessão.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCompModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#082446] text-white font-bold text-xs"
                  >
                    Enviar conteúdo programático
                  </button>
                </div>
              )}
            </div>

            {finalizeError && (
              <div
                className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800 font-medium"
                data-testid="finalize-error-banner"
              >
                {finalizeError}
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              {hasValidatedSyllabus ? (
                <button
                  type="button"
                  onClick={handleFinalizePlan}
                  disabled={finalizing}
                  data-testid="finalizar-plano-btn"
                  className="w-full py-3.5 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {finalizing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Gerando plano e abrindo primeira sessão...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Finalizar
                    </>
                  )}
                </button>
              ) : (
                <Link
                  href="/dashboard"
                  className="w-full py-3.5 rounded-xl bg-[#082446] text-white font-bold text-sm flex items-center justify-center transition"
                >
                  Continuar minha preparação
                </Link>
              )}

              <button
                type="button"
                onClick={() => updateDraft({ step: "availability" })}
                className="w-full py-2 text-xs font-bold text-[#082446]/70 hover:text-[#082446]"
              >
                Voltar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Documento Complementar */}
      {compModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#082446]/50 flex items-center justify-center p-4"
          data-testid="complementary-doc-modal"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#082446]/15 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#082446]">
                Enviar documento complementar
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCompModalOpen(false);
                  setCompFeedback(null);
                }}
                className="text-xs font-bold text-[#082446]/60 hover:text-[#082446]"
              >
                Fechar
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#082446]">Tipo do documento</label>
              <select
                value={compRole}
                onChange={(e) => setCompRole(e.target.value as DocRole)}
                className="w-full rounded-xl border border-[#082446]/20 bg-white px-3.5 py-2.5 text-sm text-[#082446]"
              >
                <option value="PROGRAMA">Conteúdo programático (Anexo do cargo)</option>
                <option value="QUADRO_PROVAS">Quadro de provas e pesos</option>
                <option value="RETIFICACAO">Retificação oficial</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#082446]">Arquivo PDF</label>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setCompFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-[#082446]"
              />
            </div>

            {compFeedback && (
              <p className="text-xs font-semibold text-[#082446] bg-[#F4F1E8] rounded-xl p-3">
                {compFeedback}
              </p>
            )}

            <button
              type="button"
              onClick={handleUploadComplementaryDoc}
              disabled={compUploading || !compFile}
              className="w-full py-3 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm transition disabled:opacity-50"
            >
              {compUploading ? "Enviando..." : "Vincular documento ao edital"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NovoPlanoDeEstudosPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F1E8]/40 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#EA731A]" />
        </div>
      }
    >
      <NovoPlanoWizardInner />
    </Suspense>
  );
}
