"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { fetchApi, getCsrfHeaders } from "@/lib/api";

export interface WizardJobEvent {
  id: string;
  stage: string;
  message: string;
  created_at?: string | null;
}

export interface WizardJobState {
  id: string;
  exam_id?: string | null;
  status: string;
  current_stage_message?: string;
  completed_steps?: number;
  total_steps?: number;
  progress_percent?: number;
  error_message?: string | null;
  events?: WizardJobEvent[];
}

export interface WizardPositionOption {
  id: string;
  title: string;
  area?: string | null;
  workplace?: string | null;
  workload_hours?: string | null;
  vacancies?: number | null;
}

interface WizardSsotResponse {
  exam_id: string;
  notice_id?: string | null;
  position_id?: string | null;
  state?: string;
  has_validated_syllabus?: boolean;
  friendly_title?: string;
  friendly_message?: string;
  missing_items?: string[];
  open_dependencies?: Array<{
    code?: string;
    label?: string;
    title?: string;
    status?: string;
    reason?: string;
    description?: string;
  }>;
  pending_dependencies?: Array<{
    code?: string;
    label?: string;
    title?: string;
    status?: string;
    reason?: string;
  }>;
  readiness_matrix?: Record<
    string,
    {
      allowed?: boolean;
      mode?: string;
      reason?: string;
      availability_state?: string;
    }
  >;
  official_facts?: {
    validated_disciplines?: Array<{
      id?: string;
      name?: string;
      topics?: unknown[];
    }>;
  };
  disciplines_count?: number;
  topics_count?: number;
}

interface GeneratedPlanItem {
  id: string;
  discipline_name?: string;
  topic_title?: string;
  item_type?: string;
  target_date?: string;
  planned_minutes?: number;
  status?: string;
}

interface GeneratedPlanResponse {
  id: string;
  title: string;
  items?: GeneratedPlanItem[];
}

type WizardStep =
  | "job"
  | "position"
  | "syllabus"
  | "confirm"
  | "availability"
  | "review"
  | "finish";

const STEP_ORDER: Array<{ key: WizardStep; label: string }> = [
  { key: "job", label: "1. Análise" },
  { key: "position", label: "2. Cargo" },
  { key: "syllabus", label: "3. Programa" },
  { key: "confirm", label: "4. Confirmar" },
  { key: "availability", label: "5. Rotina" },
  { key: "review", label: "6. Revisar" },
  { key: "finish", label: "7. Sessão" },
];

const WEEK_DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

interface EditalToSessionWizardProps {
  isOpen: boolean;
  initialJobId: string | null;
  initialExamId?: string | null;
  initialExamTitle?: string | null;
  onClose: () => void;
  onRefreshParent?: () => Promise<void> | void;
}

export function EditalToSessionWizard({
  isOpen,
  initialJobId,
  initialExamId = null,
  initialExamTitle = null,
  onClose,
  onRefreshParent,
}: EditalToSessionWizardProps) {
  const router = useRouter();

  const [step, setStep] = useState<WizardStep>("job");
  const [job, setJob] = useState<WizardJobState | null>(null);
  const [examId, setExamId] = useState<string | null>(initialExamId);
  const [examTitle, setExamTitle] = useState<string>(initialExamTitle || "Concurso do Edital");

  const [positions, setPositions] = useState<WizardPositionOption[]>([]);
  const [positionQuery, setPositionQuery] = useState("");
  const [selectedPositionId, setSelectedPositionId] = useState<string>("");

  const [ssot, setSsot] = useState<WizardSsotResponse | null>(null);
  const [syllabusCount, setSyllabusCount] = useState<{ disciplines: number; topics: number }>({
    disciplines: 0,
    topics: 0,
  });
  const [recoveryFile, setRecoveryFile] = useState<File | null>(null);
  const [recoveryFeedback, setRecoveryFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [recovering, setRecovering] = useState(false);

  const [hoursPerDay, setHoursPerDay] = useState<number>(3);
  const [availableDays, setAvailableDays] = useState<string[]>(["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]);
  const [perceivedLevel, setPerceivedLevel] = useState<string>("intermediario");
  const [targetDate, setTargetDate] = useState<string>("");

  const [generatedPlan, setGeneratedPlan] = useState<GeneratedPlanResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset when opened with a new job/exam
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setRecoveryFeedback(null);
    setGeneratedPlan(null);
    setSelectedPositionId("");
    setPositions([]);
    setSsot(null);
    setExamId(initialExamId || null);
    setExamTitle(initialExamTitle || "Concurso do Edital");
    setStep(initialJobId ? "job" : "position");
  }, [isOpen, initialJobId, initialExamId, initialExamTitle]);

  // Step 1: Poll job status until COMPLETED or FAILED
  useEffect(() => {
    if (!isOpen || !initialJobId || step !== "job") return;
    let cancelled = false;

    const poll = async () => {
      try {
        const data = await fetchApi<WizardJobState>(`/catalog/jobs/${initialJobId}`);
        if (cancelled) return;
        setJob(data);
        if (data.exam_id) {
          setExamId(data.exam_id);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erro ao acompanhar o processamento do edital.");
        }
      }
    };

    poll();
    const timer = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOpen, initialJobId, step]);

  // Load exam positions whenever we enter step === "position"
  const loadExamPositions = async (targetExamId: string) => {
    setBusy(true);
    setError(null);
    try {
      const [myExams, catalogExams] = await Promise.all([
        fetchApi<any[]>("/catalog/my-exams").catch(() => []),
        fetchApi<any[]>(`/catalog/exams?exam_id=${encodeURIComponent(targetExamId)}`).catch(() => []),
      ]);
      const found =
        (Array.isArray(myExams) ? myExams.find((e) => e.id === targetExamId) : null) ||
        (Array.isArray(catalogExams) ? catalogExams.find((e) => e.id === targetExamId) : null);

      if (found) {
        setExamTitle(found.title || examTitle);
        const posList: WizardPositionOption[] = Array.isArray(found.positions)
          ? found.positions.map((p: any) => ({
              id: p.id,
              title: p.title || p.name || "Cargo Oficial",
              area: p.area || p.specialty || null,
              workplace: p.workplace || p.unit || null,
              workload_hours: p.workload_hours || null,
              vacancies: typeof p.vacancies === "number" ? p.vacancies : null,
            }))
          : [];
        setPositions(posList);
        if (posList.length === 1) {
          setSelectedPositionId(posList[0].id);
        }
      } else {
        const ex = await fetchApi<any>(`/exams/${targetExamId}`).catch(() => null);
        if (ex?.title) setExamTitle(ex.title);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao carregar cargos do edital.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (isOpen && step === "position" && examId) {
      loadExamPositions(examId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, step, examId]);

  const filteredPositions = useMemo(() => {
    const q = positionQuery.trim().toLowerCase();
    if (!q) return positions;
    return positions.filter((p) =>
      `${p.title} ${p.area || ""} ${p.workplace || ""}`.toLowerCase().includes(q)
    );
  }, [positions, positionQuery]);

  const selectedPosition = useMemo(
    () => positions.find((p) => p.id === selectedPositionId) || null,
    [positions, selectedPositionId]
  );

  // Step 3: Load SSOT & syllabus for exam + position
  const loadSyllabusAndSsot = async (targetExamId: string, targetPosId: string) => {
    setBusy(true);
    setError(null);
    try {
      const qs = targetPosId ? `?position_id=${encodeURIComponent(targetPosId)}` : "";
      const [ssotRes, sylRes] = await Promise.all([
        fetchApi<WizardSsotResponse>(`/ssot/exams/${targetExamId}${qs}`),
        fetchApi<Array<{ topics?: unknown[] }>>(`/exams/${targetExamId}/syllabus`).catch(() => []),
      ]);
      setSsot(ssotRes);
      const discCount = Array.isArray(sylRes) ? sylRes.length : 0;
      const topCount = Array.isArray(sylRes)
        ? sylRes.reduce((acc, d) => acc + (Array.isArray(d.topics) ? d.topics.length : 0), 0)
        : 0;
      const valDiscs = ssotRes.official_facts?.validated_disciplines || [];
      const valTopCount = valDiscs.reduce((acc, d) => acc + (Array.isArray(d.topics) ? d.topics.length : 0), 0);
      setSyllabusCount({
        disciplines: valDiscs.length > 0 ? valDiscs.length : (ssotRes.disciplines_count ?? discCount),
        topics: valTopCount > 0 ? valTopCount : (ssotRes.topics_count ?? topCount),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao consultar programa e pendências.");
    } finally {
      setBusy(false);
    }
  };

  const cronogramaReady = useMemo(() => {
    if (!ssot) return false;
    if (typeof ssot.has_validated_syllabus === "boolean") {
      const mod = ssot.readiness_matrix?.cronograma;
      return ssot.has_validated_syllabus && (mod ? Boolean(mod.allowed) : true);
    }
    const mod = ssot.readiness_matrix?.cronograma;
    if (mod && typeof mod.allowed === "boolean") return mod.allowed;
    return false;
  }, [ssot]);

  // Real recovery action 1: Upload supplementary syllabus PDF
  const handleUploadRecoverySyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examId || !recoveryFile) {
      setRecoveryFeedback({ type: "error", text: "Selecione o arquivo PDF do programa para enviar." });
      return;
    }
    setRecovering(true);
    setRecoveryFeedback(null);
    try {
      const token =
        typeof window !== "undefined"
          ? null
          : null;
      const formData = new FormData();
      formData.append("file", recoveryFile);
      formData.append("doc_category", "EDITAL_COMPLEMENTAR");
      formData.append("doc_subtype", "PROGRAMA_PROVA");
      formData.append("title", "Anexo complementar de programa (recuperação)");
      if (selectedPositionId) formData.append("position_id", selectedPositionId);
      if (ssot?.notice_id) formData.append("notice_id", ssot.notice_id);
      formData.append("extract_syllabus", "true");
      formData.append("is_shared_catalog", "false");

      const resp = await fetch(`/api/v1/catalog/exams/${examId}/documents`, {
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
        throw new Error(data.detail || "Não foi possível ingerir o programa complementar.");
      }
      setRecoveryFile(null);
      const pagesCnt = Number(data?.total_pages ?? 0);
      const chunksCnt = Number(data?.total_chunks ?? 0);
      setRecoveryFeedback({
        type: "success",
        text:
          data.message ||
          `Documento extra vinculado e indexado (${pagesCnt} pág., ${chunksCnt} trechos). Atualizando cargos...`,
      });
      await loadExamPositions(examId);
      if (selectedPositionId) {
        await loadSyllabusAndSsot(examId, selectedPositionId);
      }
      if (onRefreshParent) await onRefreshParent();
    } catch (err: unknown) {
      setRecoveryFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao enviar programa complementar.",
      });
    } finally {
      setRecovering(false);
    }
  };

  // Real recovery action 2: Official source investigation
  const handleInvestigateOfficial = async () => {
    if (!examId) return;
    setRecovering(true);
    setRecoveryFeedback(null);
    try {
      const res = await fetchApi<{
        dependencies_resolved?: number;
        urls_inspected?: unknown[];
        ssot?: { friendly_message?: string };
      }>(`/ssot/exams/${examId}/investigate`, {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ position_id: selectedPositionId || null }),
      });
      const resolved = res.dependencies_resolved || 0;
      setRecoveryFeedback({
        type: resolved > 0 ? "success" : "error",
        text:
          resolved > 0
            ? `Encontramos e incorporamos ${resolved} documento(s) oficial(is).`
            : res.ssot?.friendly_message ||
              "Nenhuma nova publicação oficial localizada automaticamente. Você pode enviar o PDF do programa abaixo.",
      });
      await loadSyllabusAndSsot(examId, selectedPositionId);
    } catch (err: unknown) {
      setRecoveryFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Falha ao consultar fonte oficial.",
      });
    } finally {
      setRecovering(false);
    }
  };

  // Step 4 -> 5: Confirm exam & position in active StudyContext
  const handleConfirmExamAndPosition = async () => {
    if (!examId || !selectedPositionId) return;
    setBusy(true);
    setError(null);
    try {
      await fetchApi("/context/select", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          exam_id: examId,
          position_id: selectedPositionId,
        }),
      });
      window.dispatchEvent(new Event("olivio:refresh-study-context"));
      if (onRefreshParent) await onRefreshParent();
      setStep("availability");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Não foi possível confirmar o concurso e o cargo.");
    } finally {
      setBusy(false);
    }
  };

  // Step 5 -> 6: Save availability diagnostic
  const handleSaveAvailability = async () => {
    setBusy(true);
    setError(null);
    try {
      await fetchApi("/journey/diagnostic", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          hours_per_day: hoursPerDay,
          available_days: availableDays,
          perceived_level: perceivedLevel,
        }),
      });
      setStep("review");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao salvar sua disponibilidade.");
    } finally {
      setBusy(false);
    }
  };

  // Step 6 -> 7: Finalize and generate study plan + first session
  const handleFinalizeAndGeneratePlan = async () => {
    if (!examId) return;
    setBusy(true);
    setError(null);
    try {
      const plan = await fetchApi<GeneratedPlanResponse>("/study-plans/generate", {
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          exam_id: examId,
          position_id: selectedPositionId || null,
          notice_id: ssot?.notice_id || null,
          title: `Plano de Estudos — ${examTitle}`,
          hours_per_day: hoursPerDay,
          days_per_week: Math.max(1, availableDays.length),
          target_date: targetDate || null,
        }),
      });
      setGeneratedPlan(plan);
      setStep("finish");
      if (onRefreshParent) await onRefreshParent();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível gerar o plano de estudos. Verifique se o programa do cargo está validado."
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleDay = (d: string) => {
    setAvailableDays((prev) =>
      prev.includes(d) ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d]
    );
  };

  if (!isOpen) return null;

  const firstSession = generatedPlan?.items?.[0] || null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edital-wizard-title"
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-2 p-md-3"
      style={{ backgroundColor: "rgba(8, 36, 70, 0.78)", zIndex: 1120 }}
    >
      <div
        className="card border-0 rounded-4 shadow-lg w-100 overflow-hidden"
        style={{ maxWidth: "780px", maxHeight: "92vh", backgroundColor: "#F4F1E8" }}
      >
        {/* Header MOY */}
        <div
          className="p-3 p-md-4 d-flex align-items-center justify-content-between gap-2"
          style={{ backgroundColor: "#082446", color: "#F4F1E8" }}
        >
          <div>
            <div className="small fw-bold text-uppercase opacity-75" style={{ letterSpacing: "0.06em" }}>
              Jornada Guiada • Edital → Primeira Sessão
            </div>
            <h2 id="edital-wizard-title" className="h5 fw-extrabold mb-0 text-cream">
              {examTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar assistente de preparação"
            className="btn btn-sm btn-outline-light border-[#082446]/12 text-cream d-inline-flex align-items-center gap-1"
          >
            <X className="w-4 h-4" />
            <span>Fechar</span>
          </button>
        </div>

        {/* Stepper */}
        <div className="px-3 px-md-4 py-2 bg-white border-bottom d-flex flex-wrap gap-1.5 align-items-center">
          {STEP_ORDER.map((s, idx) => {
            const currentIdx = STEP_ORDER.findIndex((x) => x.key === step);
            const active = s.key === step;
            const done = idx < currentIdx;
            return (
              <span
                key={s.key}
                className={`badge rounded-pill px-2.5 py-1 ${
                  active
                    ? "moy-btn-accent"
                    : done
                    ? "bg-navy text-cream"
                    : "bg-light text-secondary border"
                }`}
                style={{ fontSize: "0.72rem" }}
              >
                {s.label}
              </span>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-3 p-md-4 overflow-y-auto" style={{ maxHeight: "68vh" }}>
          {error && (
            <div className="alert alert-danger py-2 px-3 small d-flex align-items-start gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: JOB TRACKING */}
          {step === "job" && (
            <div className="d-flex flex-column gap-3">
              <div className="card bg-white border rounded-4 p-3 shadow-sm">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <span className="fw-bold text-navy d-inline-flex align-items-center gap-2">
                    {job?.status === "COMPLETED" ? (
                      <CheckCircle2 className="w-5 h-5 text-navy" />
                    ) : (
                      <Loader2 className="w-5 h-5 text-navy animate-spin" />
                    )}
                    <span>
                      {job?.status === "COMPLETED"
                        ? "Processamento do edital concluído"
                        : job?.status === "FAILED"
                        ? "Falha no processamento do edital"
                        : "Processando seu edital em segundo plano..."}
                    </span>
                  </span>
                  <span className={`badge rounded-pill ${job?.status === "FAILED" ? "bg-danger text-white" : "bg-navy text-cream"}`}>
                    {job?.status === "COMPLETED"
                      ? "Concluído"
                      : job?.status === "FAILED"
                      ? "Não concluído"
                      : "Em andamento"}{" "}
                    • {job?.progress_percent ?? 15}%
                  </span>
                </div>

                <div className="progress mb-2" style={{ height: "10px" }}>
                  <div
                    className="progress-bar bg-navy"
                    style={{ width: `${job?.progress_percent ?? 15}%` }}
                  />
                </div>
                <p className="small text-secondary mb-2">
                  {job?.current_stage_message || "Lendo documento, identificando cargos e estrutura programática..."}
                </p>

                {job?.events && job.events.length > 0 && (
                  <div className="border-top pt-2 mt-1">
                    <div className="small fw-bold text-navy mb-1">Etapas da análise do edital:</div>
                    <ul className="list-unstyled mb-0 small text-secondary d-flex flex-column gap-1">
                      {job.events.slice(-5).map((ev) => (
                        <li key={ev.id} className="d-flex align-items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-navy shrink-0" />
                          <span>{ev.message}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="d-flex justify-content-end gap-2">
                {job?.status === "FAILED" && initialJobId && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetchApi(`/catalog/jobs/${initialJobId}/retry`, { method: "POST" });
                      setError(null);
                    }}
                    className="btn btn-outline-secondary fw-bold d-inline-flex align-items-center gap-1"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Tentar novamente</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={job?.status !== "COMPLETED" || !examId}
                  onClick={() => setStep("position")}
                  data-testid="wizard-next-position"
                  className="btn moy-btn-accent fw-extrabold d-inline-flex align-items-center gap-2 px-4"
                >
                  <span>Selecionar Cargo e Área</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: SELECT POSITION & AREA */}
          {step === "position" && (
            <div className="d-flex flex-column gap-3">
              <div className="small text-navy fw-semibold">
                Selecione o cargo e a área que você vai disputar ({positions.length} opção(ões) encontrada(s)):
              </div>
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white">
                  <Search className="w-4 h-4 text-navy" />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Filtrar por cargo, área ou unidade..."
                  value={positionQuery}
                  onChange={(e) => setPositionQuery(e.target.value)}
                />
              </div>

              {busy ? (
                <div className="p-4 text-center small text-secondary">
                  <Loader2 className="w-5 h-5 animate-spin d-inline me-2" />
                  Carregando cargos oficiais...
                </div>
              ) : filteredPositions.length === 0 ? (
                <div className="alert alert-warning small mb-0">
                  Nenhum cargo encontrado para este filtro. Limpe a busca ou verifique o edital enviado.
                </div>
              ) : (
                <div className="d-flex flex-column gap-2" style={{ maxHeight: "260px", overflowY: "auto" }}>
                  {filteredPositions.map((pos) => {
                    const selected = pos.id === selectedPositionId;
                    return (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => setSelectedPositionId(pos.id)}
                        data-testid={`wizard-position-${pos.id}`}
                        className={`text-start p-3 rounded-3 border transition ${
                          selected
                            ? "border-2 border-navy bg-white shadow-sm"
                            : "bg-white border-secondary border-opacity-25"
                        }`}
                      >
                        <div className="d-flex align-items-center justify-content-between gap-2">
                          <span className="fw-bold text-navy">{pos.title}</span>
                          {selected && <CheckCircle2 className="w-4 h-4 text-navy shrink-0" />}
                        </div>
                        <div className="small text-secondary mt-1 d-flex flex-wrap gap-2">
                          {pos.area && <span>Área: {pos.area}</span>}
                          {pos.workplace && <span>• Unidade: {pos.workplace}</span>}
                          {pos.workload_hours && <span>• Carga: {pos.workload_hours}</span>}
                          {typeof pos.vacancies === "number" && <span>• {pos.vacancies} vaga(s)</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="p-3 rounded-3 border bg-white d-flex flex-column gap-2">
                <div className="small fw-bold text-navy">
                  Faltam cargos, anexo de vagas ou conteúdo programático? Carregue um documento extra (PDF)
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setRecoveryFile(e.target.files?.[0] || null)}
                    className="form-control form-control-sm"
                    style={{ maxWidth: "340px" }}
                  />
                  <button
                    type="button"
                    disabled={!recoveryFile || recovering || !examId}
                    onClick={handleUploadRecoverySyllabus}
                    className="btn btn-sm btn-outline-primary fw-bold"
                  >
                    {recovering ? "Enviando..." : "Carregar documento extra"}
                  </button>
                </div>
                {recoveryFeedback && (
                  <div
                    className={`small fw-semibold ${
                      recoveryFeedback.type === "error" ? "text-danger" : "text-success"
                    }`}
                  >
                    {recoveryFeedback.text}
                  </div>
                )}
              </div>

              <div className="d-flex justify-content-between gap-2 pt-1">
                {initialJobId ? (
                  <button
                    type="button"
                    onClick={() => setStep("job")}
                    className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar à Análise</span>
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={!selectedPositionId || !examId || busy}
                  onClick={async () => {
                    if (examId && selectedPositionId) {
                      setStep("syllabus");
                      await loadSyllabusAndSsot(examId, selectedPositionId);
                    }
                  }}
                  data-testid="wizard-next-syllabus"
                  className="btn moy-btn-accent fw-extrabold d-inline-flex align-items-center gap-2 px-4"
                >
                  <span>Consultar Programa e Pendências</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: SYLLABUS & PENDENCIES (WITH REAL RECOVERY ACTION) */}
          {step === "syllabus" && (
            <div className="d-flex flex-column gap-3">
              {busy ? (
                <div className="p-4 text-center small text-secondary">
                  <Loader2 className="w-5 h-5 animate-spin d-inline me-2" />
                  Consultando programa oficial e pendências documentais...
                </div>
              ) : (
                <>
                  <div className="card bg-white border rounded-4 p-3 shadow-sm">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                      <div className="fw-bold text-navy d-inline-flex align-items-center gap-2">
                        <FileText className="w-4 h-4" />
                        <span>Situação do Programa — {selectedPosition?.title}</span>
                      </div>
                      <span
                        className={`badge rounded-pill px-3 py-1 ${
                          cronogramaReady ? "bg-navy text-cream" : "bg-warning text-dark"
                        }`}
                      >
                        {cronogramaReady ? "Programa Validado" : "Programa Pendente / Ausente"}
                      </span>
                    </div>
                    <p className="small text-secondary mb-2">
                      {ssot?.friendly_message ||
                        (cronogramaReady
                          ? `Identificamos ${syllabusCount.disciplines} disciplina(s) e ${syllabusCount.topics} tópico(s) validados para este cargo.`
                          : "O programa deste cargo ainda não foi localizado no documento principal. Envie o anexo complementar em PDF ou consulte a fonte oficial abaixo.")}
                    </p>
                    <div className="d-flex flex-wrap gap-2 small">
                      <span className="badge bg-light text-navy border">
                        Disciplinas: {syllabusCount.disciplines}
                      </span>
                      <span className="badge bg-light text-navy border">
                        Tópicos: {syllabusCount.topics}
                      </span>
                    </div>

                    {((ssot?.open_dependencies && ssot.open_dependencies.length > 0) ||
                      (ssot?.pending_dependencies && ssot.pending_dependencies.length > 0)) && (
                      <div className="mt-3 pt-2 border-top">
                        <div className="small fw-bold text-navy mb-1">Pendências registradas:</div>
                        <ul className="small text-secondary mb-0 ps-3">
                          {(ssot.open_dependencies || ssot.pending_dependencies || []).map((dep: any, i: number) => (
                            <li key={i}>
                              <strong>{dep.title || dep.label || dep.code}:</strong>{" "}
                              {dep.description || dep.reason || dep.status || "Aguardando evidência oficial"}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Ação real de recuperação quando programa ausente / pendente */}
                  {!cronogramaReady && (
                    <div className="card bg-white border border-warning rounded-4 p-3 shadow-sm">
                      <div className="fw-bold text-navy small mb-2 d-inline-flex align-items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-warning" />
                        <span>Ação de Recuperação: Anexar Programa Ausente</span>
                      </div>
                      {recoveryFeedback && (
                        <div
                          className={`alert py-2 px-3 small mb-2 ${
                            recoveryFeedback.type === "success" ? "alert-success" : "alert-warning"
                          }`}
                        >
                          {recoveryFeedback.text}
                        </div>
                      )}
                      <form onSubmit={handleUploadRecoverySyllabus} className="d-flex flex-column gap-2">
                        <input
                          type="file"
                          accept=".pdf,.txt,.md,.docx"
                          data-testid="wizard-recovery-file"
                          onChange={(e) => setRecoveryFile(e.target.files?.[0] || null)}
                          className="form-control form-control-sm"
                        />
                        <div className="d-flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={recovering || !recoveryFile}
                            data-testid="wizard-recovery-upload-btn"
                            className="btn btn-sm moy-btn-accent fw-bold d-inline-flex align-items-center gap-1.5"
                          >
                            {recovering ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>Enviar PDF do Programa</span>
                          </button>
                          <button
                            type="button"
                            disabled={recovering}
                            onClick={handleInvestigateOfficial}
                            data-testid="wizard-recovery-investigate-btn"
                            className="btn btn-sm btn-outline-secondary fw-semibold d-inline-flex align-items-center gap-1.5"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Investigar Fonte Oficial</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </>
              )}

              <div className="d-flex justify-content-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep("position")}
                  className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Trocar Cargo</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep("confirm")}
                  data-testid="wizard-next-confirm"
                  className="btn moy-btn-accent fw-extrabold d-inline-flex align-items-center gap-2 px-4"
                >
                  <span>Avançar para Confirmação</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: CONFIRM EXAM & POSITION */}
          {step === "confirm" && (
            <div className="d-flex flex-column gap-3">
              <div className="card bg-white border rounded-4 p-3 shadow-sm">
                <div className="fw-bold text-navy mb-2 d-inline-flex align-items-center gap-2">
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Confirme seu concurso e cargo ativo</span>
                </div>
                <dl className="row small mb-0">
                  <dt className="col-sm-4 text-secondary">Concurso</dt>
                  <dd className="col-sm-8 fw-bold text-navy">{examTitle}</dd>
                  <dt className="col-sm-4 text-secondary">Cargo / Área</dt>
                  <dd className="col-sm-8 fw-bold text-navy">
                    {selectedPosition?.title}
                    {selectedPosition?.area &&
                    !(selectedPosition?.title || "").toUpperCase().includes(selectedPosition.area.toUpperCase())
                      ? ` — ${selectedPosition.area}`
                      : ""}
                  </dd>
                  <dt className="col-sm-4 text-secondary">Situação do Programa</dt>
                  <dd className="col-sm-8">
                    {cronogramaReady
                      ? `Validado (${syllabusCount.disciplines} disciplina(s), ${syllabusCount.topics} tópico(s))`
                      : "Pendente — você poderá salvar o cargo e complementar o programa depois"}
                  </dd>
                </dl>
              </div>

              <div className="d-flex justify-content-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep("syllabus")}
                  className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Voltar</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmExamAndPosition}
                  data-testid="wizard-confirm-exam"
                  className="btn moy-btn-accent fw-extrabold d-inline-flex align-items-center gap-2 px-4"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Confirmar Concurso e Cargo</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: AVAILABILITY */}
          {step === "availability" && (
            <div className="d-flex flex-column gap-3">
              <div className="card bg-white border rounded-4 p-3 shadow-sm">
                <div className="fw-bold text-navy mb-3 d-inline-flex align-items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>Informe sua disponibilidade de estudo</span>
                </div>

                <div className="row g-3">
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-bold text-navy">
                      Horas por dia ({hoursPerDay}h/dia)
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
                    <label className="form-label small fw-bold text-navy">Nível atual</label>
                    <select
                      className="form-select form-select-sm"
                      value={perceivedLevel}
                      onChange={(e) => setPerceivedLevel(e.target.value)}
                    >
                      <option value="iniciante">Iniciante</option>
                      <option value="intermediario">Intermediário</option>
                      <option value="avancado">Avançado</option>
                    </select>
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-bold text-navy">
                      Dias da semana ({availableDays.length} dia(s)/semana)
                    </label>
                    <div className="d-flex flex-wrap gap-2">
                      {WEEK_DAYS.map((d) => {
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
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-bold text-navy">
                      Data alvo (opcional — pode operar sem data oficial)
                    </label>
                    <input
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="form-control form-control-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="d-flex justify-content-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep("confirm")}
                  className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Voltar</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveAvailability}
                  data-testid="wizard-next-review"
                  className="btn moy-btn-accent fw-extrabold d-inline-flex align-items-center gap-2 px-4"
                >
                  <span>Avançar para Revisão</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 6: REVIEW */}
          {step === "review" && (
            <div className="d-flex flex-column gap-3">
              <div className="card bg-white border rounded-4 p-3 shadow-sm">
                <div className="fw-bold text-navy mb-2 d-inline-flex align-items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Revisar configuração antes de finalizar</span>
                </div>
                <dl className="row small mb-0">
                  <dt className="col-sm-4 text-secondary">Concurso</dt>
                  <dd className="col-sm-8 fw-bold text-navy">{examTitle}</dd>
                  <dt className="col-sm-4 text-secondary">Cargo</dt>
                  <dd className="col-sm-8 fw-bold text-navy">{selectedPosition?.title}</dd>
                  <dt className="col-sm-4 text-secondary">Programa</dt>
                  <dd className="col-sm-8">
                    {cronogramaReady
                      ? `Validado (${syllabusCount.disciplines} disciplina(s), ${syllabusCount.topics} tópico(s))`
                      : "Pendente (cronograma exige programa validado)"}
                  </dd>
                  <dt className="col-sm-4 text-secondary">Disponibilidade</dt>
                  <dd className="col-sm-8">
                    {hoursPerDay}h/dia • {availableDays.join(", ")} ({availableDays.length} dias/semana) • Nível{" "}
                    {perceivedLevel}
                  </dd>
                </dl>
              </div>

              <div className="d-flex justify-content-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep("availability")}
                  className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Ajustar Rotina</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFinalizeAndGeneratePlan}
                  data-testid="wizard-finalize-plan"
                  className="btn moy-btn-accent fw-extrabold d-inline-flex align-items-center gap-2 px-4"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Finalizar e Gerar Plano de Estudos</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 7: FINISH -> OPEN FIRST SESSION */}
          {step === "finish" && generatedPlan && (
            <div className="d-flex flex-column gap-3">
              <div className="card bg-white border border-navy rounded-4 p-4 shadow-sm">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <CheckCircle2 className="w-5 h-5 text-navy" />
                  <h3 className="h6 fw-extrabold text-navy mb-0">
                    Plano de Estudos gerado com sucesso!
                  </h3>
                </div>
                <p className="small text-secondary mb-3">
                  Seu plano foi criado com{" "}
                  <strong>{generatedPlan.items?.length || 0} sessão(ões)</strong> organizadas conforme sua
                  disponibilidade.
                </p>

                {firstSession ? (
                  <div className="p-3 rounded-3 mb-3" style={{ backgroundColor: "#F4F1E8" }}>
                    <div className="small fw-bold text-uppercase text-navy opacity-75">Primeira Sessão</div>
                    <div className="fw-extrabold text-navy">{firstSession.topic_title || "Sessão Inicial"}</div>
                    <div className="small text-secondary">
                      {[
                        firstSession.discipline_name,
                        ({
                          theory: "Estudo teórico",
                          practice: "Prática com questões",
                          questions: "Prática com questões",
                          review: "Revisão",
                          revision: "Revisão",
                          mock: "Simulado",
                          simulado: "Simulado",
                          reading: "Leitura guiada",
                        }[String(firstSession.item_type || "theory").toLowerCase()] || "Estudo orientado"),
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </div>
                  </div>
                ) : null}

                <div className="d-flex flex-wrap gap-2">
                  {firstSession && (
                    <button
                      type="button"
                      data-testid="wizard-open-first-session"
                      onClick={() => {
                        onClose();
                        router.push(`/sessao/${firstSession.id}`);
                      }}
                      className="btn moy-btn-accent fw-extrabold d-inline-flex align-items-center gap-2 px-4"
                    >
                      <Play className="w-4 h-4" />
                      <span>Abrir Primeira Sessão</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push("/cronograma");
                    }}
                    className="btn btn-outline-secondary fw-semibold"
                  >
                    Ver Plano Completo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
