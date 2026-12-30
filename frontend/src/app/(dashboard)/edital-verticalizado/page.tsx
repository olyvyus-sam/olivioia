"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileCheck2,
  Layers,
  ListChecks,
  Target,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useStudyContext } from "@/contexts/study-context";
import { subscriberStyles } from "@/components/subscriber";

interface TopicRow {
  id: string;
  name: string;
  is_scheduled: boolean;
  is_completed: boolean;
  mastery_score: number;
  questions_attempted: number;
  questions_correct: number;
  status: "mastered" | "attention" | "in_progress" | "unstudied";
}

interface DisciplineGroup {
  id: string;
  name: string;
  weight: number;
  total_topics: number;
  completed_topics: number;
  topics: TopicRow[];
}

interface VerticalizedResponse {
  exam: { id: string; title: string; organization?: string; year?: number; board_name?: string } | null;
  position?: { id: string; title: string; area?: string | null; syllabus_pending?: boolean } | null;
  position_invalidated?: boolean;
  has_validated_syllabus?: boolean;
  syllabus_message?: string | null;
  summary: {
    total_topics: number;
    scheduled_topics: number;
    completed_topics: number;
    mastered_topics: number;
    coverage_pct: number;
  };
  disciplines: DisciplineGroup[];
}

export default function EditalVerticalizadoPage() {
  const { activeContext, loading: contextLoading, openSelectorModal } = useStudyContext();
  const [data, setData] = useState<VerticalizedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unstudied" | "attention" | "mastered">("all");
  const [openDiscs, setOpenDiscs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (contextLoading) return;
    if (!activeContext?.has_active_context || !activeContext.exam?.id) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchApi<VerticalizedResponse>(`/study-plans/verticalized?exam_id=${encodeURIComponent(activeContext.exam.id)}`)
      .then((res) => {
        setData(res);
        const init: Record<string, boolean> = {};
        (res.disciplines || []).slice(0, 3).forEach((d) => {
          init[d.id] = true;
        });
        setOpenDiscs(init);
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [contextLoading, activeContext?.has_active_context, activeContext?.exam?.id, activeContext?.position?.id]);

  const statusBadge = (st: TopicRow["status"], score: number) => {
    if (st === "mastered")
      return <span className="badge bg-success">Dominado ({score}%)</span>;
    if (st === "attention")
      return <span className="badge bg-danger">Atenção ({score}%)</span>;
    if (st === "in_progress")
      return <span className="badge bg-navy text-navy">Em andamento ({score}%)</span>;
    return <span className="badge bg-secondary bg-opacity-50 text-charcoal">Pendente</span>;
  };

  if (!contextLoading && (!activeContext?.has_active_context || !activeContext.exam?.id)) {
    return (
      <div className="card bg-white border rounded-4 p-5 text-center shadow-sm" data-verticalized-state="no_exam">
        <ListChecks className="w-10 h-10 mx-auto mb-3" style={{ color: "#082446" }} />
        <h1 className="h5 fw-extrabold mb-2" style={{ color: "#082446" }}>
          Nenhum concurso ativo selecionado
        </h1>
        <p className="small text-secondary mx-auto mb-4" style={{ maxWidth: "52ch" }}>
          Escolha seu concurso e seu cargo no painel inicial para acompanhar o Edital Verticalizado com os tópicos validados.
        </p>
        <div>
          <Link href="/dashboard" className="btn fw-bold px-4 py-2 rounded-3" style={{ backgroundColor: "#EA731A", color: "#FFFFFF" }}>
            Escolher meu concurso
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full pb-10 d-flex flex-column gap-4`}
      data-verticalized-state={data?.has_validated_syllabus ? "validated" : "pending"}
      data-active-exam-id={activeContext?.exam?.id || ""}
      data-active-position-id={activeContext?.position?.id || ""}
    >
      <div className="rounded-2xl bg-white text-[#082446] border border-[#082446]/10 p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)]">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-white bg-opacity-10 text-[#082446] border border-white border-opacity-25 px-3 py-1 mb-2">
              <ListChecks className="w-3.5 h-3.5" />
              <span>EDITAL VERTICALIZADO VIVO</span>
            </div>
            <h1 className="h4 fw-extrabold text-[#082446] mb-1">
              {data?.exam?.title || activeContext?.exam?.title || "Mapa Item a Item do Seu Edital"}
            </h1>
            {(data?.position?.title || activeContext?.position?.title) && (
              <div className="small fw-semibold mb-1" style={{ color: "#F4F1E8" }}>
                Cargo selecionado: {data?.position?.title || activeContext?.position?.title}
              </div>
            )}
            {data && !data.has_validated_syllabus && data.syllabus_message && (
              <div
                className="mt-2 rounded-3 p-2.5 small fw-semibold d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2"
                style={{ backgroundColor: "#FEF2E6", color: "#9A4306", border: "1px solid #F5C69A" }}
                data-position-invalidated={data.position_invalidated ? "true" : "false"}
              >
                <span>{data.syllabus_message}</span>
                {data.position_invalidated && (
                  <button
                    type="button"
                    onClick={() => openSelectorModal(activeContext?.exam?.id, activeContext?.exam?.title)}
                    className="btn btn-sm fw-bold rounded-3 px-3 flex-shrink-0"
                    style={{ backgroundColor: "#EA731A", color: "#FFFFFF", border: "none" }}
                  >
                    Selecionar cargo novamente
                  </button>
                )}
              </div>
            )}
            <p className="small text-[#082446]/68 mb-0">
              Acompanhe a cobertura real de cada tópico do conteúdo programático cruzada com seu domínio em questões e cronograma.
            </p>
          </div>
          <Link href="/cronograma" className="btn btn-sm btn-primary text-white text-nowrap fw-extrabold px-3">
            Abrir Meu Cronograma →
          </Link>
        </div>

        {/* Barra de Cobertura */}
        {data?.summary && (
          <div className="mt-3 pt-3 border-top border-[#082446]/10">
            <div className="d-flex justify-content-between small fw-bold mb-1">
              <span className="text-[#082446]/70">Cobertura no Cronograma</span>
              <span className="text-[#082446]">
                {data.summary.scheduled_topics} de {data.summary.total_topics} tópicos ({data.summary.coverage_pct}%)
              </span>
            </div>
            <div className="progress bg-[#F4F1E8]" style={{ height: "8px" }}>
              <div
                className="progress-bar btn-primary text-white text-nowrap"
                style={{ width: `${data.summary.coverage_pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="row g-3">
        <div className="col-6 col-lg-3">
          <div className="card bg-white border border-[#082446]/10 rounded-4 p-3 shadow-sm h-100">
            <div className="small text-secondary fw-bold">TOTAL DE TÓPICOS</div>
            <div className="h3 fw-extrabold text-navy mb-0">{data?.summary.total_topics ?? 0}</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card bg-white border border-[#082446]/10 rounded-4 p-3 shadow-sm h-100">
            <div className="small text-secondary fw-bold">NO CRONOGRAMA</div>
            <div className="h3 fw-extrabold text-navy mb-0">{data?.summary.scheduled_topics ?? 0}</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card bg-white border border-[#082446]/10 rounded-4 p-3 shadow-sm h-100">
            <div className="small text-secondary fw-bold">CONCLUÍDOS</div>
            <div className="h3 fw-extrabold text-[#1CA45D] mb-0">{data?.summary.completed_topics ?? 0}</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card bg-white border border-[#082446]/10 rounded-4 p-3 shadow-sm h-100">
            <div className="small text-secondary fw-bold">DOMINADOS (≥80%)</div>
            <div className="h3 fw-extrabold text-navy mb-0">{data?.summary.mastered_topics ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="d-flex flex-wrap gap-2">
        {[
          { key: "all", label: "Todos os itens" },
          { key: "unstudied", label: "Ainda sem estudo" },
          { key: "attention", label: "Atenção (< 60%)" },
          { key: "mastered", label: "Dominados (≥ 80%)" },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key as any)}
            className={`btn btn-sm rounded-pill px-3 fw-bold ${
              filter === f.key ? "btn-dark bg-[#082446] text-white border-[#082446] text-[#082446]" : "btn-outline-secondary"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card bg-white border border-[#082446]/10 rounded-4 p-5 text-center text-secondary">
          Carregando edital verticalizado...
        </div>
      ) : !data || data.disciplines.length === 0 ? (
        <div className="card bg-white border border-[#082446]/10 rounded-4 p-5 text-center shadow-sm">
          <FileCheck2 className="w-10 h-10 text-navy mx-auto mb-3" />
          <h2 className="h5 fw-extrabold text-navy mb-2">Nenhum edital ativo encontrado</h2>
          <p className="small text-secondary mb-3">
            Escolha um concurso no catálogo ou envie seu edital em PDF para desbloquear o mapeamento item a item.
          </p>
          <div>
            <Link href="/concursos" className="btn btn-primary text-white text-nowrap fw-bold">
              Explorar Concursos Disponíveis →
            </Link>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {data.disciplines.map((disc) => {
            const visibleTopics = disc.topics.filter(
              (t) => filter === "all" || t.status === filter
            );
            if (visibleTopics.length === 0) return null;
            const isOpen = openDiscs[disc.id] ?? false;
            return (
              <div key={disc.id} className="card bg-white border border-[#082446]/10 rounded-4 overflow-hidden shadow-sm">
                <button
                  type="button"
                  onClick={() =>
                    setOpenDiscs((prev) => ({ ...prev, [disc.id]: !isOpen }))
                  }
                  className="w-100 text-start px-4 py-3 bg-navy text-[#082446] border-0 d-flex align-items-center justify-content-between gap-2"
                >
                  <div className="d-flex align-items-center gap-2">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-navy" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-navy" />
                    )}
                    <span className="fw-extrabold">{disc.name}</span>
                    <span className="badge bg-white bg-opacity-10 text-[#082446] border border-white border-opacity-25">
                      Peso {disc.weight}
                    </span>
                  </div>
                  <span className="small text-[#082446]/70 fw-bold">
                    {disc.completed_topics}/{disc.total_topics} concluídos
                  </span>
                </button>

                {isOpen && (
                  <div className="list-group list-group-flush">
                    {visibleTopics.map((t) => (
                      <div
                        key={t.id}
                        className="list-group-item px-4 py-3 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2"
                      >
                        <div className="d-flex align-items-start gap-2">
                          {t.is_completed ? (
                            <CheckCircle2 className="w-4 h-4 text-navy flex-shrink-0 mt-1" />
                          ) : t.status === "attention" ? (
                            <AlertTriangle className="w-4 h-4 text-danger flex-shrink-0 mt-1" />
                          ) : (
                            <Target className="w-4 h-4 text-navy flex-shrink-0 mt-1" />
                          )}
                          <div>
                            <div className="small fw-bold text-navy">{t.name}</div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                              {statusBadge(t.status, t.mastery_score)}
                              {t.questions_attempted > 0 && (
                                <small className="text-secondary">
                                  {t.questions_correct}/{t.questions_attempted} questões certas
                                </small>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="d-flex flex-wrap gap-1.5 flex-shrink-0">
                          <Link
                            href={`/tutor?q=${encodeURIComponent(
                              `Explique o tópico "${t.name}" da disciplina ${disc.name} com foco em prova e pegadinhas de banca.`
                            )}`}
                            className="btn btn-sm btn-dark bg-[#082446] text-white border-[#082446] text-[#082446] fw-bold d-inline-flex align-items-center gap-1"
                            style={{ fontSize: "11px" }}
                          >
                            <Bot className="w-3.5 h-3.5" />
                            <span>Estudar tópico</span>
                          </Link>
                          <Link
                            href="/questoes"
                            className="btn btn-sm btn-outline-secondary fw-semibold"
                            style={{ fontSize: "11px" }}
                          >
                            Questões
                          </Link>
                          <Link
                            href="/flashcards"
                            className="btn btn-sm btn-outline-secondary fw-semibold d-inline-flex align-items-center gap-1"
                            style={{ fontSize: "11px" }}
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span>Flashcards</span>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
