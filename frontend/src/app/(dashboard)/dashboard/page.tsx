"use client";
import { RankingWidget } from "@/components/dashboard/ranking-widget";
import { StudyTimerWidget } from "@/components/dashboard/study-timer-widget";
import { ContestDnaPanel } from "@/components/journey/contest-dna-panel";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookMarked,
  BookOpen,
  Bot,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck2,
  Flame,
  Layers,
  Play,
  Plus,
  Sparkles,
  Star,
  Target,
  Timer,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { StudyCopilotCard } from "@/components/dashboard/study-copilot-card";
import { StudentPedagogicalHub } from "@/components/dashboard/student-pedagogical-hub";
import { useStudyContext } from "@/contexts/study-context";
import { OnboardingJourneyModal } from "@/components/journey/onboarding-journey-modal";
import { DashboardPlansHub } from "@/components/journey/dashboard-plans-hub";
import { subscriberStyles } from "@/components/subscriber";

interface TopicItem {
  id: string;
  title: string;
  order_index: number;
}

interface DisciplineItem {
  id: string;
  name: string;
  weight: number;
  order_index: number;
  topics?: TopicItem[];
}

interface PositionItem {
  id: string;
  title: string;
  education_level: string;
  salary_raw: string;
  vacancies_direct: number;
  vacancies_cr: boolean;
}

interface NoticeItem {
  id: string;
  notice_number: string;
  version_sequence: number;
  is_rectification: boolean;
  test_date?: string;
  disciplines?: DisciplineItem[];
  positions?: PositionItem[];
}

interface ExamItem {
  id: string;
  title: string;
  organization: string;
  year: number;
  state?: string;
  is_active: boolean;
  notices?: NoticeItem[];
  created_at: string;
}

interface RealTopicStat {
  id: string;
  title: string;
  order_index: number;
  status: "studied" | "in_progress" | "not_started";
}

interface RealDisciplineStat {
  id: string;
  name: string;
  weight: number;
  is_priority: boolean;
  topics_count: number;
  questions_count: number;
  attempts_count: number;
  correct_count: number;
  accuracy_percent: number;
  topics: RealTopicStat[];
}

interface NextRecommendation {
  discipline_name: string;
  discipline_id?: string;
  action: "iniciar" | "reforcar" | "manter";
  message: string;
  questions_count: number;
}

interface RealDashboardStats {
  exam_id: string | null;
  exam_metadata: {
    board_name: string | null;
    position_title: string | null;
    salary_raw: string | null;
    vacancies_display: string | null;
  };
  exam_countdown: {
    has_test_date: boolean;
    test_date_display: string | null;
    test_date_iso: string | null;
    registration_period: string | null;
    cronograma_source: string | null;
    is_future_exam: boolean;
    total_seconds_remaining: number;
    days_remaining: number;
    hours_remaining: number;
    minutes_remaining: number;
    seconds_remaining: number;
  };
  daily_goal: {
    studied_hours_today: number;
    studied_minutes_today: number;
    target_hours_per_day: number;
    percent_today: number;
    studied_hours_all_time: number;
    completed_plan_items_count: number;
    total_plan_items_count: number;
  };
  questions: {
    total_in_bank: number;
    exam_questions_count: number;
    total_platform_questions_count: number;
    user_attempts_count: number;
    user_correct_count: number;
    user_accuracy_percent: number;
  };
  flashcards: {
    total_cards: number;
    reviewed_cards: number;
    due_cards: number;
    total_reviews_logged: number;
  };
  disciplines: RealDisciplineStat[];
  next_recommendation?: NextRecommendation;
}

// Helper: cor e label do status do tópico
function topicStatusStyle(status: RealTopicStat["status"]) {
  switch (status) {
    case "studied":
      return { bg: "#d1fae5", color: "#065f46", icon: "✅" };
    case "in_progress":
      return { bg: "#fef3c7", color: "#92400e", icon: "⚠️" };
    default:
      return { bg: "#f3f4f6", color: "#6b7280", icon: "🔴" };
  }
}

export default function DashboardPage() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [realStats, setRealStats] = useState<RealDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  // Estado em tempo real do Contador Regressivo (atualizado a cada 1 segundo)
  const [countdown, setCountdown] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    totalSeconds: number;
  } | null>(null);

  // Edição de Data da Prova (caso edital retifique ou usuário adicione novo certame)
  const [editingDate, setEditingDate] = useState(false);
  const [customDateInput, setCustomDateInput] = useState("");
  const [savingDate, setSavingDate] = useState(false);

  // Modal de Adicionar Novo Concurso
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newOrg, setNewOrg] = useState("");
  const [newYear, setNewYear] = useState(2026);
  const [newState, setNewState] = useState("RS");
  const [newBoard, setNewBoard] = useState("");
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedDisciplines, setExpandedDisciplines] = useState<Record<string, boolean>>({});
  const { activeContext, loading: contextLoading, refreshContext } = useStudyContext();
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const examsReqSeqRef = useRef<number>(0);
  const statsReqSeqRef = useRef<number>(0);
  const examsAbortRef = useRef<AbortController | null>(null);
  const statsAbortRef = useRef<AbortController | null>(null);

  const loadRealStats = async (examId?: string) => {
    const seq = ++statsReqSeqRef.current;
    statsAbortRef.current?.abort();
    const controller = new AbortController();
    statsAbortRef.current = controller;
    try {
      const q = examId ? `?exam_id=${encodeURIComponent(examId)}` : "";
      const st = await fetchApi<RealDashboardStats>(`/catalog/dashboard-stats${q}`, {
        signal: controller.signal,
      });
      if (seq !== statsReqSeqRef.current) return;
      setRealStats(st);
    } catch {
      // Descarta silenciosamente falhas tardias ou abortadas de requisições obsoletas
      if (seq !== statsReqSeqRef.current) return;
    }
  };

  const loadAllExams = async (selectIdAfter?: string) => {
    const seq = ++examsReqSeqRef.current;
    examsAbortRef.current?.abort();
    const controller = new AbortController();
    examsAbortRef.current = controller;
    try {
      setLoading(true);
      const data = await fetchApi<ExamItem[]>("/exams", { signal: controller.signal });
      if (seq !== examsReqSeqRef.current) return;
      const list = Array.isArray(data) ? data : [];
      setExams(list);
      const targetId = selectIdAfter || activeContext?.exam?.id || null;
      if (targetId) {
        setSelectedExamId(targetId);
        await loadRealStats(targetId);
      } else {
        setSelectedExamId("");
        setRealStats(null);
      }
    } catch {
      if (seq !== examsReqSeqRef.current) return;
      setExams([]);
    } finally {
      if (seq === examsReqSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (contextLoading) return;
    if (activeContext?.has_active_context && activeContext.exam?.id) {
      setSelectedExamId(activeContext.exam.id);
      void loadAllExams(activeContext.exam.id);
    } else {
      examsReqSeqRef.current += 1;
      statsReqSeqRef.current += 1;
      examsAbortRef.current?.abort();
      statsAbortRef.current?.abort();
      setSelectedExamId("");
      setRealStats(null);
      setLoading(false);
    }
  }, [contextLoading, activeContext?.has_active_context, activeContext?.exam?.id, activeContext?.position?.id]);

  useEffect(() => {
    if (selectedExamId) {
      void loadRealStats(selectedExamId);
    } else {
      statsReqSeqRef.current += 1;
      statsAbortRef.current?.abort();
      setRealStats(null);
    }
  }, [selectedExamId]);

  useEffect(() => {
    return () => {
      examsAbortRef.current?.abort();
      statsAbortRef.current?.abort();
    };
  }, []);

  // Contador regressivo real em tempo real (tick de 1 segundo até a data oficial da prova)
  useEffect(() => {
    const iso = realStats?.exam_countdown?.test_date_iso;
    if (!iso) {
      setCountdown(null);
      return;
    }

    const targetMs = new Date(iso).getTime();
    if (isNaN(targetMs)) {
      setCountdown(null);
      return;
    }

    const updateTimer = () => {
      const nowMs = Date.now();
      const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
      const days = Math.floor(diffSec / 86400);
      const rem1 = diffSec % 86400;
      const hours = Math.floor(rem1 / 3600);
      const rem2 = rem1 % 3600;
      const minutes = Math.floor(rem2 / 60);
      const seconds = rem2 % 60;
      setCountdown({ days, hours, minutes, seconds, totalSeconds: diffSec });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [realStats?.exam_countdown?.test_date_iso]);

  const handleSaveTestDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId || !customDateInput.trim()) return;
    setSavingDate(true);
    try {
      await fetchApi(`/catalog/exams/${selectedExamId}/test-date`, {
        method: "PUT",
        body: JSON.stringify({ test_date: customDateInput.trim() }),
      });
      setEditingDate(false);
      await loadRealStats(selectedExamId);
    } catch {
      // silencioso
    } finally {
      setSavingDate(false);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newOrg.trim()) return;
    setCreating(true);
    setErrorMsg(null);

    try {
      const created = await fetchApi<ExamItem>("/exams", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle.trim(),
          organization: newOrg.trim(),
          year: newYear,
          state: newState.trim().toUpperCase(),
          board_name: newBoard.trim().toUpperCase(),
        }),
      });
      setShowAddModal(false);
      setNewTitle("");
      setNewOrg("");
      await loadAllExams(created.id);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao cadastrar o novo concurso."
      );
    } finally {
      setCreating(false);
    }
  };

  const hasActiveExam = Boolean(activeContext?.has_active_context && activeContext?.exam?.id);
  const effectiveExamId = selectedExamId || activeContext?.exam?.id || "";
  const selectedExam = hasActiveExam
    ? (exams.find((x) => x.id === effectiveExamId) ||
        (activeContext?.exam
          ? {
              id: activeContext.exam.id,
              title: activeContext.exam.title,
              organization: activeContext.exam.organization,
              year: activeContext.exam.year,
              state: activeContext.exam.state,
              is_active: true,
              notices: [],
              created_at: "",
            }
          : undefined))
    : undefined;
  const latestNotice =
    selectedExam?.notices && selectedExam.notices.length > 0
      ? selectedExam.notices[selectedExam.notices.length - 1]
      : null;
  const mainPosition =
    latestNotice?.positions && latestNotice.positions.length > 0
      ? latestNotice.positions[0]
      : null;

  const effectiveSalary =
    mainPosition?.salary_raw || realStats?.exam_metadata?.salary_raw || null;
  const effectivePositionTitle =
    activeContext?.position?.title || realStats?.exam_metadata?.position_title || null;

  // Usar dados do realStats como fonte principal para disciplinas (tem topics + is_priority)
  const disciplinesForDisplay: Array<{
    id: string;
    name: string;
    weight: number;
    topics?: TopicItem[];
    realDisc?: RealDisciplineStat;
  }> = (() => {
    if (realStats?.disciplines && realStats.disciplines.length > 0) {
      return realStats.disciplines.map((rd) => ({
        id: rd.id,
        name: rd.name,
        weight: rd.weight,
        topics: rd.topics,
        realDisc: rd,
      }));
    }
    // fallback: edital
    if (latestNotice?.disciplines) {
      return latestNotice.disciplines.map((d) => ({
        id: d.id,
        name: d.name,
        weight: d.weight,
        topics: d.topics,
        realDisc: realStats?.disciplines.find((rd) => rd.id === d.id || rd.name === d.name),
      }));
    }
    return [];
  })();

  const rec = realStats?.next_recommendation;

  if (!contextLoading && !hasActiveExam) {
    return (
      <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full px-0 pb-8 space-y-6`} data-dashboard-state="no_exam">
        <section
          aria-label="Escolha do seu concurso"
          className="card moy-surface-notice rounded-4 overflow-hidden mb-4 shadow-sm"
          style={{ borderTop: "4px solid #EA731A" }}
        >
          <div className="p-4 p-lg-5">
            <div className="row align-items-center g-4">
              <div className="col-12 col-lg-8">
                <span
                  className="d-inline-flex align-items-center gap-1.5 badge rounded-pill px-3 py-1.5 mb-3 fw-bold"
                  style={{ backgroundColor: "#082446", color: "#FFFFFF", fontSize: "11.5px", letterSpacing: "0.04em" }}
                >
                  <Sparkles className="w-3.5 h-3.5" style={{ color: "#EA731A" }} />
                  MOY • Início da sua preparação
                </span>
                <h1 className="h3 fw-extrabold text-navy mb-2">
                  Escolha seu concurso para começar a estudar com foco
                </h1>
                <p className="text-secondary mb-4" style={{ maxWidth: "60ch", lineHeight: 1.55 }}>
                  Você ainda não tem um concurso ativo. No assistente da MOY, você pode selecionar um edital já disponível no catálogo, enviar o PDF oficial ou informar o link da publicação para organizar seu cargo, edital verticalizado, cronograma e tutor no mesmo contexto.
                </p>
                <div className="d-flex flex-wrap align-items-center gap-3">
                  <Link
                    href="/plano-de-estudos/novo"
                    className="btn btn-lg fw-bold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-3 rounded-3"
                    style={{ backgroundColor: "#EA731A", color: "#082446", border: "none" }}
                    data-testid="novo-plano-de-estudos-btn"
                  >
                    <Plus className="w-5 h-5" />
                    <span>Novo Plano de Estudos</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOnboardingModalOpen(true)}
                    className="btn btn-lg fw-semibold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-3 rounded-3 btn-outline-secondary"
                    data-testid="dashboard-primary-choose-exam"
                  >
                    <span>Escolher meu concurso</span>
                  </button>
                </div>
              </div>
              <div className="col-12 col-lg-4">
                <div className="moy-surface-subtle rounded-4 p-4">
                  <div className="small fw-extrabold text-uppercase text-navy mb-2" style={{ letterSpacing: "0.05em" }}>
                    Como você pode entrar
                  </div>
                  <ul className="list-unstyled small text-secondary mb-0 d-flex flex-column gap-2">
                    <li>• Escolher um concurso no catálogo</li>
                    <li>• Enviar o PDF oficial do edital</li>
                    <li>• Informar o link oficial do concurso</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <OnboardingJourneyModal
          isOpen={onboardingModalOpen}
          onClose={() => setOnboardingModalOpen(false)}
          onCompleted={() => {
            setOnboardingModalOpen(false);
            void refreshContext();
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full px-0 pb-8 space-y-6`}
      data-dashboard-state="active_exam"
      data-active-exam-id={activeContext?.exam?.id || ""}
      data-active-position-id={activeContext?.position?.id || ""}
      data-selected-exam-id={selectedExam?.id || ""}
      data-stats-exam-id={realStats?.exam_id || ""}
    >
      <div className="mb-4">
        <DashboardPlansHub
          onSelectExamContext={async (examId) => {
            try {
              await fetchApi("/context/select", {
                method: "POST",
                body: JSON.stringify({ exam_id: examId }),
              });
              await refreshContext();
            } catch (e) {
              console.error("Erro ao alternar concurso ativo:", e);
            }
          }}
        />
      </div>
      <ContestDnaPanel
        onContextUpdated={() => {
          void refreshContext();
        }}
      />
      {/* SEÇÃO 1: SELETOR DE CONCURSOS (CAIXAS CLICÁVEIS + BOTÃO ADICIONAR NOVO CONCURSO) */}
      <div className="mb-4">
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3">
          <div>
            <span
              className="text-navy fw-extrabold text-uppercase"
              style={{ fontSize: "11px", letterSpacing: "0.14em" }}
            >
              MOY • Painel Estratégico de Preparação
            </span>
            <h1 className="h4 fw-extrabold text-navy mb-0">
              Meus Concursos
            </h1>
            <p className="text-secondary small mb-0">
              Selecione um concurso para acompanhar sua preparação ou adicione um novo.
            </p>
          </div>

          <Link
            href="/concursos/disponiveis"
            className="btn btn-primary d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3 shadow-sm align-self-start align-self-sm-auto text-decoration-none"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar Concurso</span>
          </Link>
        </div>

        {/* Grid Bootstrap de Caixas de Concursos */}
        <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
          {exams.map((exam) => {
            const isSelected = selectedExam && exam.id === selectedExam.id;
            const examNotice =
              exam.notices && exam.notices.length > 0
                ? exam.notices[exam.notices.length - 1]
                : null;
            const discCount = examNotice?.disciplines?.length || 0;

            return (
              <div className="col" key={exam.id}>
                <div
                  onClick={() => setSelectedExamId(exam.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedExamId(exam.id)}
                  className={`card h-100 rounded-4 p-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? "bg-navy text-cream border-2 border-white border-opacity-10 shadow-sm"
                      : "bg-white text-charcoal border border-secondary-subtle shadow-sm card-premium"
                  }`}
                  style={{ cursor: "pointer" }}
                >
                  <div className="card-body p-2 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                        <span
                          className={`badge rounded-pill ${
                            isSelected
                              ? "moy-btn-accent fw-extrabold"
                              : "bg-navy text-cream"
                          }`}
                        >
                          {isSelected ? "● Painel Aberto" : "Selecionar Painel"}
                        </span>
                        <span
                          className={`small fw-bold ${
                            isSelected ? "text-white" : "text-secondary"
                          }`}
                        >
                          {exam.state || "BR"} • {exam.year}
                        </span>
                      </div>

                      <h2
                        className={`h6 fw-extrabold mb-1 ${
                          isSelected ? "text-cream" : "text-navy"
                        }`}
                      >
                        {exam.title}
                      </h2>

                      <p
                        className={`small mb-3 d-flex align-items-center gap-1.5 ${
                          isSelected ? "text-cream opacity-75" : "text-secondary"
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="text-truncate">{exam.organization}</span>
                      </p>
                    </div>

                    <div
                      className={`pt-2 border-top d-flex align-items-center justify-content-between small ${
                        isSelected
                          ? "border-secondary border-opacity-25 text-white"
                          : "border-light text-success"
                      }`}
                    >
                      <span className="fw-semibold">
                        {examNotice
                          ? `Edital ${examNotice.notice_number} (${discCount} disciplinas)`
                          : "Pronto para importar edital"}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Caixa Clicável "+ Adicionar Novo Concurso" */}
          <div className="col">
            <Link
              href="/concursos/disponiveis"
              className="card h-100 rounded-4 p-3.5 bg-white border-2 border-dashed border-secondary border-opacity-25 d-flex align-items-center justify-content-center text-center card-premium text-decoration-none"
              style={{ cursor: "pointer", minHeight: "155px" }}
            >
              <div className="p-2">
                <div
                  className="rounded-circle bg-navy text-white d-flex align-items-center justify-content-center mx-auto mb-2 shadow-sm"
                  style={{ width: "42px", height: "42px" }}
                >
                  <Plus className="w-5 h-5" />
                </div>
                <div className="fw-extrabold text-navy small">
                  Explorar ou Adicionar Concurso
                </div>
                <div className="text-secondary" style={{ fontSize: "12px" }}>
                  Escolha do catálogo ou envie um novo edital PDF conforme seu plano
                </div>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* BLOCO PRINCIPAL: MEU ORIENTADOR DE ESTUDOS (COPILOTO + SSOT) */}
      <div className="fw-extrabold mb-2" style={{ fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: "#EA731A" }}>2 · PRÓXIMO PASSO</div>
      <StudyCopilotCard examId={selectedExam?.id || null} />
      <div className="fw-extrabold mb-2" style={{ fontSize: "11px", letterSpacing: "0.12em", textTransform: "uppercase", color: "#EA731A" }}>3 · ESTUDO E EVOLUÇÃO</div>
      <StudentPedagogicalHub examId={selectedExam?.id || null} />

      {/* SEÇÃO 2: CONTEÚDO DETALHADO DO CONCURSO SELECIONADO */}
      {selectedExam && (
        <div className="space-y-4">
          {/* Banner Hero do Concurso Selecionado + CONTADOR REGRESSIVO OFICIAL ATÉ A DATA DA PROVA */}
          <div className="card bg-navy text-cream border border-secondary border-opacity-25 rounded-4 shadow-lg p-4 p-lg-5 mb-4">
            <div className="row align-items-center g-4">
              <div className="col-12 col-lg-7">
                <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                  <span className="badge rounded-pill bg-white bg-opacity-10 text-cream border border-white border-opacity-25 px-3 py-1.5">
                    Concurso Selecionado •{" "}
                    {latestNotice
                      ? `Edital ${latestNotice.notice_number}`
                      : `Ano ${selectedExam.year}`}
                  </span>
                  <span className="badge rounded-pill bg-navy-deep text-white border border-secondary border-opacity-25 px-3 py-1.5">
                    {selectedExam.state || "BR"} • {selectedExam.year}
                  </span>
                  {effectiveSalary && (
                    <span className="badge rounded-pill moy-btn-accent fw-extrabold px-3 py-1.5">
                      Remuneração no Edital: {effectiveSalary}
                    </span>
                  )}
                </div>

                <h2 className="display-6 fw-extrabold text-cream mb-2">
                  {selectedExam.title}
                </h2>

                <p className="text-cream opacity-85 small mb-3 lh-base">
                  Órgão: <strong>{selectedExam.organization}</strong>
                  {effectivePositionTitle && (
                    <>
                      {" "}
                      • Cargo: <strong>{effectivePositionTitle}</strong>
                    </>
                  )}
                  {" "}
                  • Banca: <strong>{realStats?.exam_metadata?.board_name || "Banca não informada"}</strong>
                </p>

                <div className="d-flex flex-wrap gap-2">
                  <Link
                    href="/cronograma"
                    className="btn btn-primary fw-bold d-inline-flex align-items-center justify-content-center gap-2 rounded-3 shadow-sm px-4 py-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Começar Estudo de Hoje</span>
                  </Link>
                  <Link
                    href="/tutor"
                    className="btn btn-outline-light d-inline-flex align-items-center justify-content-center gap-1.5 rounded-3 px-3 py-2 small"
                  >
                    <Sparkles className="w-4 h-4 text-white" />
                    <span>Tutor Virtual</span>
                  </Link>
                  <Link
                    href="/concursos/disponiveis"
                    className="btn btn-outline-light border-secondary border-opacity-25 text-cream d-inline-flex align-items-center justify-content-center gap-1.5 rounded-3 px-3 py-2 small"
                  >
                    <BookOpen className="w-4 h-4 text-white" />
                    <span>Concursos Disponíveis</span>
                  </Link>
                </div>
              </div>

              {/* CONTADOR REGRESSIVO EM TEMPO REAL ATÉ A DATA DO CONCURSO SELECIONADO */}
              <div className="col-12 col-lg-5">
                <div className="p-3 p-md-4 rounded-4 bg-navy-deep border border-secondary border-opacity-25 shadow-sm">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="small fw-extrabold text-white d-flex align-items-center gap-1.5 text-uppercase">
                      <Timer className="w-4 h-4 text-white" />
                      Contagem Regressiva para a Prova
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomDateInput(
                          realStats?.exam_countdown?.test_date_display || ""
                        );
                        setEditingDate((prev) => !prev);
                      }}
                      className="btn btn-sm btn-link text-cream opacity-75 p-0 text-decoration-underline"
                      style={{ fontSize: "11px" }}
                    >
                      {editingDate ? "Cancelar" : "Ajustar data"}
                    </button>
                  </div>

                  {editingDate && (
                    <form onSubmit={handleSaveTestDate} className="d-flex gap-2 mb-3">
                      <input
                        type="text"
                        value={customDateInput}
                        onChange={(e) => setCustomDateInput(e.target.value)}
                        placeholder="DD/MM/AAAA (ex: 07/03/2027)"
                        className="form-control form-control-sm bg-white text-navy fw-bold"
                        required
                      />
                      <button
                        type="submit"
                        disabled={savingDate}
                        className="btn btn-sm btn-primary fw-bold"
                      >
                        Salvar
                      </button>
                    </form>
                  )}

                  {countdown && countdown.totalSeconds > 0 ? (
                    <>
                      <div className="row g-2 text-center my-2">
                        <div className="col-3">
                          <div className="p-2 rounded-3 bg-navy border border-secondary border-opacity-25">
                            <div className="h3 fw-extrabold text-white mb-0 font-monospace">
                              {countdown.days}
                            </div>
                            <div className="text-cream opacity-75" style={{ fontSize: "10px" }}>
                              DIAS
                            </div>
                          </div>
                        </div>
                        <div className="col-3">
                          <div className="p-2 rounded-3 bg-navy border border-secondary border-opacity-25">
                            <div className="h3 fw-extrabold text-cream mb-0 font-monospace">
                              {String(countdown.hours).padStart(2, "0")}
                            </div>
                            <div className="text-cream opacity-75" style={{ fontSize: "10px" }}>
                              HORAS
                            </div>
                          </div>
                        </div>
                        <div className="col-3">
                          <div className="p-2 rounded-3 bg-navy border border-secondary border-opacity-25">
                            <div className="h3 fw-extrabold text-cream mb-0 font-monospace">
                              {String(countdown.minutes).padStart(2, "0")}
                            </div>
                            <div className="text-cream opacity-75" style={{ fontSize: "10px" }}>
                              MIN
                            </div>
                          </div>
                        </div>
                        <div className="col-3">
                          <div className="p-2 rounded-3 bg-navy border border-secondary border-opacity-25">
                            <div className="h3 fw-extrabold text-navy mb-0 font-monospace">
                              {String(countdown.seconds).padStart(2, "0")}
                            </div>
                            <div className="text-cream opacity-75" style={{ fontSize: "10px" }}>
                              SEG
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-top border-secondary border-opacity-25 small">
                        <div className="d-flex align-items-center justify-content-between text-cream">
                          <span>
                            <Calendar className="w-3.5 h-3.5 text-white me-1 d-inline" />
                            Data Oficial da Prova:
                          </span>
                          <strong className="text-white">
                            {realStats?.exam_countdown?.test_date_display}
                          </strong>
                        </div>
                        {realStats?.exam_countdown?.registration_period && (
                          <div
                            className="d-flex align-items-center justify-content-between text-cream opacity-75 mt-1"
                            style={{ fontSize: "11px" }}
                          >
                            <span>Inscrições:</span>
                            <span>{realStats.exam_countdown.registration_period}</span>
                          </div>
                        )}
                        {realStats?.exam_countdown?.cronograma_source && (
                          <div
                            className="text-cream opacity-60 mt-1 text-truncate"
                            style={{ fontSize: "10px" }}
                            title={realStats.exam_countdown.cronograma_source}
                          >
                            Fonte: {realStats.exam_countdown.cronograma_source}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="py-3 text-center">
                      <p className="small text-cream opacity-80 mb-2">
                        Nenhuma data futura de prova definida para este concurso.
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingDate(true)}
                        className="btn btn-sm btn-primary fw-bold"
                      >
                        Definir Data da Prova para Contagem Regressiva
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Grid Bootstrap de 4 Métricas 100% Reais do Banco de Dados */}
          <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3 mb-4">
            <div className="col">
              <div className="card card-premium h-100 bg-white p-3.5">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-bold text-secondary">Meta Diária Focada</span>
                  <Clock className="w-4 h-4 text-navy" />
                </div>
                <div className="h3 fw-extrabold text-navy mb-1">
                  {realStats
                    ? `${realStats.daily_goal.studied_hours_today.toFixed(1)} / ${realStats.daily_goal.target_hours_per_day.toFixed(1)}h`
                    : "0.0 / 3.0h"}
                </div>
                <div className="small text-navy fw-semibold">
                  {realStats
                    ? `${realStats.daily_goal.percent_today}% da meta cumprida hoje (${realStats.daily_goal.studied_hours_all_time.toFixed(1)}h acumuladas)`
                    : "Calculando tempo real..."}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="card card-premium h-100 bg-white p-3.5">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-bold text-secondary">Questões no Acervo</span>
                  <CheckCircle2 className="w-4 h-4 text-navy" />
                </div>
                <div className="h3 fw-extrabold text-navy mb-1">
                  {realStats ? realStats.questions.total_in_bank : 0}
                </div>
                <div className="small text-success fw-semibold">
                  {realStats
                    ? realStats.questions.user_attempts_count > 0
                      ? `Taxa de acerto: ${realStats.questions.user_accuracy_percent}% (${realStats.questions.user_correct_count}/${realStats.questions.user_attempts_count})`
                      : "Nenhuma questão respondida ainda"
                    : "Carregando..."}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="card card-premium h-100 bg-white p-3.5">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-bold text-secondary">Flashcards</span>
                  <Layers className="w-4 h-4 text-navy" />
                </div>
                <div className="h3 fw-extrabold text-navy mb-1">
                  {realStats ? `${realStats.flashcards.total_cards}` : 0}
                </div>
                <div className="small text-navy fw-semibold">
                  {realStats
                    ? `${realStats.flashcards.due_cards} para revisar hoje • ${realStats.flashcards.reviewed_cards} revisados`
                    : "Carregando..."}
                </div>
              </div>
            </div>

            <div className="col">
              <div className="card card-premium h-100 bg-white p-3.5">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <span className="small fw-bold text-secondary">Disciplinas Mapeadas</span>
                  <Flame className="w-4 h-4 text-navy" />
                </div>
                <div className="h3 fw-extrabold text-navy mb-1">
                  {latestNotice?.disciplines?.length || realStats?.disciplines?.length || 0} Matérias
                </div>
                <div className="small text-secondary fw-semibold">
                  {realStats
                    ? `${realStats.daily_goal.completed_plan_items_count}/${realStats.daily_goal.total_plan_items_count} tarefas do plano concluídas`
                    : latestNotice
                    ? `Edital ${latestNotice.notice_number} verticalizado`
                    : "Envie o PDF do edital"}
                </div>
              </div>
            </div>
          </div>

          {/* Linha Principal: Estrutura da Prova (Esquerda) + Atalhos de Aprendizagem (Direita) */}
          <div className="row g-4">
            {/* Coluna Esquerda: Disciplinas e Pesos do Concurso Selecionado */}
            <div className="col-12 col-lg-7">
              <div className="card card-premium h-100 bg-white p-4">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 pb-3 mb-3 border-bottom">
                  <div>
                    <h3 className="h5 fw-extrabold text-navy d-flex align-items-center gap-2 mb-1">
                      <Target className="w-5 h-5 text-navy" />
                      <span>Estrutura da Prova &amp; Desempenho Real por Matéria</span>
                    </h3>
                    <p className="text-secondary small mb-0">
                      Disciplinas oficiais, questões na base permanente e taxa de acerto real em{" "}
                      <strong>{selectedExam.title}</strong>
                    </p>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    <Link
                      href="/edital-verticalizado"
                      className="btn btn-sm btn-navy text-white rounded-3 small fw-bold"
                    >
                      Edital Verticalizado
                    </Link>
                    <Link
                      href="/concursos/disponiveis"
                      className="btn btn-sm btn-outline-secondary rounded-3 small fw-bold flex-shrink-0 text-nowrap"
                    >
                      Gerenciar Concursos
                    </Link>
                  </div>
                </div>

                {/* Próximo passo por disciplina (honesto quando 0 questões no acervo) */}
                {(() => {
                  if (!rec) return null;
                  const isZeroQuestionsRec =
                    /0\s+quest/i.test(rec.message || "") ||
                    (disciplinesForDisplay.length > 0 &&
                      disciplinesForDisplay.every((d) => (d.realDisc?.questions_count ?? 0) === 0));
                  return (
                    <div
                      className="moy-surface-subtle rounded-4 p-3 mb-4 d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3"
                      style={{ borderLeft: "3px solid #EA731A" }}
                    >
                      <div className="d-flex align-items-start gap-2.5">
                        <div
                          className="rounded-3 d-flex align-items-center justify-content-center shrink-0"
                          style={{ width: "36px", height: "36px", backgroundColor: "rgba(234, 115, 26, 0.14)" }}
                        >
                          <Sparkles className="w-4 h-4" style={{ color: "#EA731A" }} aria-hidden="true" />
                        </div>
                        <div>
                          <div
                            className="fw-extrabold text-navy"
                            style={{ fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.08em" }}
                          >
                            {isZeroQuestionsRec ? "Acervo de questões em preparação" : "Próxima disciplina recomendada"}
                          </div>
                          <div className="fw-semibold text-charcoal small mt-0.5">
                            {isZeroQuestionsRec
                              ? "Ainda não há questões cadastradas na base para as disciplinas deste edital. Você pode avançar pelo Edital Verticalizado ou pelo Plano de Estudos."
                              : rec.message}
                          </div>
                        </div>
                      </div>
                      <Link
                        href={isZeroQuestionsRec ? "/edital-verticalizado" : "/questoes"}
                        className="btn btn-sm btn-navy rounded-3 d-inline-flex align-items-center justify-content-center gap-1.5 shrink-0 px-3 py-2 fw-semibold"
                        style={{ fontSize: "12px" }}
                      >
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isZeroQuestionsRec ? "Abrir Edital Verticalizado" : "Praticar agora"}</span>
                      </Link>
                    </div>
                  );
                })()}

                {disciplinesForDisplay.length > 0 ? (
                  <div className="d-flex flex-column gap-4">
                    {disciplinesForDisplay.map((disc, idx) => {
                      const rd = disc.realDisc;
                      const pct = rd ? rd.accuracy_percent : 0;
                      const isPriority = rd?.is_priority ?? false;
                      const attCount = rd?.attempts_count ?? 0;
                      const qCount = rd?.questions_count ?? 0;
                      const corrCount = rd?.correct_count ?? 0;
                      const topics = (rd?.topics ?? disc.topics ?? []) as RealTopicStat[];

                      const barColor = "bg-navy";

                      return (
                        <div
                          key={disc.id}
                          className="moy-surface-notice p-3 p-md-4 rounded-4 shadow-sm"
                          style={isPriority ? { borderLeft: "3px solid #EA731A" } : undefined}
                        >
                          {/* Header: nome + metadados discretos */}
                          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                            <div className="d-flex align-items-center gap-2 flex-wrap">
                              <Award className="w-4 h-4 shrink-0" style={{ color: isPriority ? "#EA731A" : "currentColor" }} aria-hidden="true" />
                              <span className="fw-bold text-navy">
                                {disc.name}
                              </span>
                              {isPriority && (
                                <span
                                  className="badge moy-surface-subtle rounded-pill d-inline-flex align-items-center gap-1"
                                  style={{ fontSize: "10.5px" }}
                                >
                                  <Star className="w-3 h-3" style={{ color: "#EA731A" }} aria-hidden="true" />
                                  Prioritária
                                </span>
                              )}
                            </div>
                            <div className="d-flex align-items-center gap-1.5 flex-wrap">
                              {rd && (
                                <span className="badge moy-surface-subtle rounded-pill" style={{ fontSize: "11px" }}>
                                  {qCount === 0
                                    ? "0 questões no acervo"
                                    : `${qCount} ${qCount === 1 ? "questão" : "questões"} no acervo`}
                                </span>
                              )}
                              {disc.weight > 0 && (
                                <span className="badge bg-navy text-cream rounded-pill fw-semibold" style={{ fontSize: "11px" }}>
                                  Peso {disc.weight}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Desempenho: mostra percentual e barra SOMENTE quando houver tentativas */}
                          {attCount > 0 ? (
                            <>
                              <div className="d-flex justify-content-between align-items-center small mb-1">
                                <span className="text-secondary" style={{ fontSize: "12px" }}>
                                  Aproveitamento real: {corrCount}/{attCount} acertos ({attCount} de {qCount} questões tentadas)
                                </span>
                                <span className="fw-bold text-navy" style={{ fontSize: "12px" }}>
                                  {pct}%
                                </span>
                              </div>
                              <div className="position-relative mb-3 mt-3" style={{ height: "8px" }}>
                                <div className="progress moy-surface-subtle w-100 h-100 rounded-pill border-0" style={{ height: "8px" }}>
                                  <div
                                    className={`progress-bar ${barColor}`}
                                    style={{ width: `${pct}%`, transition: "width 0.6s ease" }}
                                  />
                                </div>
                                <div
                                  title="Referência: 60%"
                                  style={{
                                    position: "absolute",
                                    left: "60%",
                                    top: "-3px",
                                    bottom: "-3px",
                                    width: "2px",
                                    backgroundColor: "#EA731A",
                                    borderRadius: "2px",
                                    zIndex: 2,
                                  }}
                                />
                                <div
                                  className="text-secondary"
                                  style={{
                                    position: "absolute",
                                    left: "60%",
                                    top: "-17px",
                                    transform: "translateX(-50%)",
                                    fontSize: "9.5px",
                                    fontWeight: 600,
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  meta 60%
                                </div>
                              </div>
                            </>
                          ) : (
                            <p className="small text-secondary mb-3">
                              {qCount === 0
                                ? "Sem questões cadastradas no acervo para esta disciplina no momento."
                                : `Nenhuma tentativa registrada ainda (${qCount} ${qCount === 1 ? "questão disponível" : "questões disponíveis"} para iniciar).`}
                            </p>
                          )}

                          {/* Tópicos com expansão */}
                          {topics.length > 0 && (() => {
                            const isExpanded = Boolean(expandedDisciplines[disc.id]);
                            const visibleTopics = isExpanded ? topics : topics.slice(0, 4);
                            return (
                              <div className="mb-3">
                                <div className="d-flex justify-content-between align-items-center mb-1.5">
                                  <span className="text-secondary fw-semibold text-uppercase" style={{ fontSize: "10.5px", letterSpacing: "0.05em" }}>
                                    {topics.length} {topics.length === 1 ? "tópico no edital" : "tópicos no edital"}
                                  </span>
                                  {topics.length > 4 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedDisciplines((prev) => ({
                                          ...prev,
                                          [disc.id]: !prev[disc.id],
                                        }))
                                      }
                                      className="btn btn-link btn-sm p-0 text-navy fw-semibold text-decoration-none"
                                      style={{ fontSize: "11.5px" }}
                                    >
                                      {isExpanded ? "Mostrar menos" : `Ver todos (${topics.length})`}
                                    </button>
                                  )}
                                </div>
                                <div className="d-flex flex-wrap gap-1.5">
                                  {visibleTopics.map((t, tIdx) => {
                                    const tLabel = (t as any).title || (t as any).name || "Tópico";
                                    return (
                                      <span
                                        key={(t as any).id || tIdx}
                                        className="badge moy-surface-subtle rounded-pill fw-normal text-wrap text-start px-2.5 py-1"
                                        style={{ fontSize: "11px" }}
                                        title={tLabel}
                                      >
                                        {isExpanded || tLabel.length <= 42 ? tLabel : `${tLabel.slice(0, 40)}…`}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Ação honesta conforme disponibilidade real do acervo */}
                          {qCount === 0 ? (
                            <div
                              data-testid="discipline-empty-questions-state"
                              className="rounded-3 p-2.5 border"
                              style={{
                                backgroundColor: "var(--moy-surface-subtle, rgba(8, 36, 70, 0.04))",
                                borderColor: "var(--moy-border, rgba(8, 36, 70, 0.14))",
                              }}
                            >
                              <p className="mb-2 small fw-semibold text-secondary" style={{ fontSize: "12px" }}>
                                Acervo de questões ainda vazio para {disc.name} (0 questões disponíveis). Use as ferramentas prontas enquanto o acervo é populado:
                              </p>
                              <div className="d-flex gap-2 flex-wrap">
                                <Link
                                  href="/resumos"
                                  className="btn btn-sm btn-navy d-inline-flex align-items-center gap-1.5 rounded-3 fw-bold"
                                >
                                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                  Resumos e Mapas
                                </Link>
                                <Link
                                  href="/flashcards"
                                  className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1.5 rounded-3 fw-semibold"
                                >
                                  <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                                  Flashcards
                                </Link>
                                <Link
                                  href="/edital-verticalizado"
                                  className="btn btn-sm btn-outline-navy d-inline-flex align-items-center gap-1.5 rounded-3 fw-semibold"
                                >
                                  <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  Ver Edital Verticalizado
                                </Link>
                              </div>
                            </div>
                          ) : (
                            <div className="d-flex gap-2 flex-wrap">
                              <Link
                                href="/questoes"
                                className="btn btn-sm btn-navy d-inline-flex align-items-center gap-1.5 rounded-3 fw-semibold"
                              >
                                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                                {attCount === 0 ? `Praticar (${qCount} questões)` : "Praticar questões"}
                              </Link>
                              <Link
                                href="/flashcards"
                                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1.5 rounded-3 fw-semibold"
                              >
                                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                                Ver flashcards
                              </Link>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-5 px-3 bg-cream rounded-4 border border-dashed border-secondary border-opacity-25">
                    <FileCheck2 className="w-8 h-8 text-navy mx-auto mb-2" />
                    <h4 className="h6 fw-extrabold text-navy mb-1">
                      Nenhum edital PDF importado para este concurso ainda
                    </h4>
                    <p className="small text-secondary mb-3">
                      Envie o PDF oficial do edital para extrair automaticamente os cargos, pesos e disciplinas verticalizadas.
                    </p>
                    <Link
                      href="/concursos/disponiveis?importar=1"
                      className="btn btn-navy btn-sm px-4 py-2 rounded-3"
                    >
                      Importar Edital PDF Agora
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Coluna Direita: Atalhos de Aprendizagem do Concurso Selecionado */}
            <div className="col-12 col-lg-5">
              <div className="card card-premium h-100 bg-white p-4">
                <div className="pb-3 mb-3 border-bottom">
                  <h3 className="h5 fw-extrabold text-navy d-flex align-items-center gap-2 mb-1">
                    <Sparkles className="w-5 h-5 text-navy" />
                    <span>Ferramentas de Estudo deste Concurso</span>
                  </h3>
                  <p className="text-secondary small mb-0">
                    Acesso rápido aos materiais, exercícios comentados e revisões
                  </p>
                </div>

                <div className="d-flex flex-column gap-3">
                  <Link
                    href="/tutor?aba=guiado"
                    className="p-3 rounded-3 border border-navy bg-cream hover:bg-white d-flex align-items-center justify-content-between text-decoration-none transition-all"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-3 bg-navy text-white d-flex align-items-center justify-content-center shrink-0"
                        style={{ width: "40px", height: "40px" }}
                      >
                        <Bot className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="fw-extrabold text-navy small">
                          Tutor Virtual e Estudo Guiado
                        </div>
                        <div
                          className="text-secondary"
                          style={{ fontSize: "12px" }}
                        >
                          Tire dúvidas ou gere resumos, questões e flashcards por tópico
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-navy" />
                  </Link>

                  <Link
                    href="/questoes"
                    className="p-3 rounded-3 border border-navy bg-cream hover:bg-white d-flex align-items-center justify-content-between text-decoration-none transition-all"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-3 bg-navy text-cream d-flex align-items-center justify-content-center shrink-0"
                        style={{ width: "40px", height: "40px" }}
                      >
                        <CheckCircle2 className="w-5 h-5 text-navy" />
                      </div>
                      <div>
                        <div className="fw-extrabold text-navy small">
                          Caderno de Questões &amp; Simulados
                        </div>
                        <div
                          className="text-secondary"
                          style={{ fontSize: "12px" }}
                        >
                          Baterias comentadas no estilo da banca examinadora
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-navy" />
                  </Link>

                  <Link
                    href="/cronograma"
                    className="p-3 rounded-3 border border-navy bg-cream hover:bg-white d-flex align-items-center justify-content-between text-decoration-none transition-all"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-3 bg-navy text-white d-flex align-items-center justify-content-center shrink-0"
                        style={{ width: "40px", height: "40px" }}
                      >
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="fw-extrabold text-navy small">
                          Cronograma Interativo com Teoria
                        </div>
                        <div
                          className="text-secondary"
                          style={{ fontSize: "12px" }}
                        >
                          Clique em qualquer bloco de teoria para abrir a aula
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-navy" />
                  </Link>

                  <Link
                    href="/resumos"
                    className="p-3 rounded-3 border border-navy bg-cream hover:bg-white d-flex align-items-center justify-content-between text-decoration-none transition-all"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-3 bg-navy text-white d-flex align-items-center justify-content-center shrink-0"
                        style={{ width: "40px", height: "40px" }}
                      >
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="fw-extrabold text-navy small">
                          Resumos Pedagógicos &amp; Exportação PDF
                        </div>
                        <div
                          className="text-secondary"
                          style={{ fontSize: "12px" }}
                        >
                          Sínteses em tópicos, quadros comparativos e mapas
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-navy" />
                  </Link>

                  <Link
                    href="/flashcards"
                    className="p-3 rounded-3 border border-navy bg-cream hover:bg-white d-flex align-items-center justify-content-between text-decoration-none transition-all"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-3 bg-navy text-navy d-flex align-items-center justify-content-center shrink-0"
                        style={{ width: "40px", height: "40px" }}
                      >
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="fw-extrabold text-navy small">
                          Desafio Diário de 10 Cartões de Memorização
                        </div>
                        <div
                          className="text-secondary"
                          style={{ fontSize: "12px" }}
                        >
                          Fixe na memória os pontos mais cobrados nas provas
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-navy" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BOOTSTRAP DE ADICIONAR NOVO CONCURSO */}
      {(!hasActiveExam || !activeContext?.position?.id) ? (
        <details className="mt-3 rounded-4 border border-secondary border-opacity-25 bg-white p-3 shadow-sm">
          <summary className="fw-bold text-navy small" style={{ cursor: "pointer" }}>
            Ferramentas complementares (Ranking e Cronômetro) — disponíveis após configurar seu concurso
          </summary>
          <div className="row g-4 mt-2">
            <div className="col-12 col-lg-7"><RankingWidget /></div>
            <div className="col-12 col-lg-5"><StudyTimerWidget /></div>
          </div>
        </details>
      ) : (
        <div className="row g-4 mt-2">
          <div className="col-12 col-lg-7"><RankingWidget /></div>
          <div className="col-12 col-lg-5"><StudyTimerWidget /></div>
        </div>
      )}

      {showAddModal && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          style={{ backgroundColor: "rgba(20, 43, 69, 0.75)", zIndex: 1055 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-white text-navy border rounded-4 shadow">
              <div className="modal-header border-bottom border-navy px-4 pt-4 pb-3">
                <div>
                  <h5 className="modal-title fw-extrabold text-navy mb-0">
                    Adicionar Novo Concurso ao Dashboard
                  </h5>
                  <small className="text-secondary">
                    Crie uma nova caixa de concurso para organizar edital, matérias e cronograma
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn btn-sm btn-link text-navy p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateExam}>
                <div className="modal-body p-4">
                  {errorMsg && (
                    <div className="alert alert-danger py-2 px-3 small d-flex align-items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="mb-3">
                    <label className="form-label small fw-bold text-navy mb-1">
                      Nome do Concurso / Cargo
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Secretaria Estadual de Educação RS — Professor"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="form-control bg-white"
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-bold text-navy mb-1">
                      Órgão / Instituição
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Governo do Estado do Rio Grande do Sul"
                      value={newOrg}
                      onChange={(e) => setNewOrg(e.target.value)}
                      className="form-control bg-white"
                    />
                  </div>

                  <div className="row g-3">
                    <div className="col-4">
                      <label className="form-label small fw-bold text-navy mb-1">
                        Ano
                      </label>
                      <input
                        type="number"
                        required
                        value={newYear}
                        onChange={(e) => setNewYear(Number(e.target.value))}
                        className="form-control bg-white"
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-bold text-navy mb-1">
                        UF / Âmbito
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={2}
                        placeholder="RS"
                        value={newState}
                        onChange={(e) => setNewState(e.target.value.toUpperCase())}
                        className="form-control bg-white text-uppercase"
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-bold text-navy mb-1">
                        Banca
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="LEGALLE"
                        value={newBoard}
                        onChange={(e) => setNewBoard(e.target.value.toUpperCase())}
                        className="form-control bg-white text-uppercase"
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-top border-navy px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="btn btn-outline-secondary rounded-3"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="btn btn-primary rounded-3 px-4"
                  >
                    {creating ? "Criando..." : "Salvar e Abrir Caixa"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
