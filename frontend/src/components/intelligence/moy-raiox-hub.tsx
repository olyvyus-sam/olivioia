"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { intelligenceApi, IntelligenceProfileResponse } from "@/lib/intelligence-api";
import { useEntitlements } from "@/contexts/entitlements-context";
import {
  Compass,
  BookOpen,
  AlertTriangle,
  Award,
  Sparkles,
  CheckCircle2,
  Calendar,
  RotateCcw,
  ShieldCheck,
  ExternalLink,
  Cpu,
  Send,
  GraduationCap,
} from "lucide-react";

type TabId = "overview" | "historical" | "transposition" | "bibliography" | "tutor" | "errors" | "gaps";

export function MoyRaioXHub() {
  const { hasFeature, loading: entitlementsLoading, openUpgradeModal } = useEntitlements();
  const canAccessRaioX = hasFeature("banca_dna_full");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<IntelligenceProfileResponse | null>(null);
  const [contestsList, setContestsList] = useState<any[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const [aiMatrix, setAiMatrix] = useState<any | null>(null);
  const [metrics, setMetrics] = useState<any | null>(null);
  const [errorEntries, setErrorEntries] = useState<any[]>([]);
  const [tab, setTab] = useState<TabId>("overview");
  const [paperFilter, setPaperFilter] = useState<string>("ALL");
  const [importing, setImporting] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [sessionMinutes, setSessionMinutes] = useState(120);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Tutor grounded state
  const [tutorInput, setTutorInput] = useState("");
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorResult, setTutorResult] = useState<any | null>(null);

  // Error reason editing
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});

  const loadAll = async (targetExamId?: string) => {
    if (entitlementsLoading || !canAccessRaioX) return;
    setLoading(true);
    try {
      const [prof, matrix, cList] = await Promise.all([
        intelligenceApi.getProfile(targetExamId),
        intelligenceApi.getAiMatrix().catch(() => null),
        intelligenceApi.listContests().catch(() => ({ contests: [] })),
      ]);
      setContestsList(cList.contests || []);
      if (prof.exam_id) setSelectedExamId(prof.exam_id);
      setData(prof);
      setAiMatrix(matrix);
      if (prof.exam_id) {
        const [m, errs] = await Promise.all([
          intelligenceApi.getDashboardMetrics(prof.exam_id).catch(() => null),
          intelligenceApi.listErrorNotebook(prof.exam_id).catch(() => ({ entries: [] })),
        ]);
        setMetrics(m);
        setErrorEntries(errs.entries || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (entitlementsLoading) return;
    if (!canAccessRaioX) {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitlementsLoading, canAccessRaioX]);

  const handleImportUfrn = async () => {
    setImporting(true);
    setBannerMsg(null);
    try {
      const res = await intelligenceApi.importUfrn();
      setBannerMsg(
        `Concurso UFRN 151/2026 sincronizado (idempotente): ${res.counts.questions_total} questões inéditas, ${res.counts.historical_analyses_total} análises históricas, ${res.counts.bibliography_sources_total} referências, ${res.counts.didactic_themes_total} temas didáticos.`
      );
      await loadAll();
    } catch (e: any) {
      setBannerMsg(e?.message || "Erro ao sincronizar concurso UFRN.");
    } finally {
      setImporting(false);
    }
  };

  const handleCreateFourCyclePlan = async () => {
    if (!data?.exam_id) return;
    setPlanBusy(true);
    try {
      const res = await intelligenceApi.createFourCyclePlan({
        exam_id: data.exam_id,
        session_minutes: sessionMinutes,
        days_per_week: 5,
      });
      setBannerMsg(
        `Plano de 4 ciclos criado (${res.items_created} sessões de ${res.session_minutes} min com revisões 24h/72h/7d). Acesse Plano de Estudos para acompanhar.`
      );
    } catch (e: any) {
      setBannerMsg(e?.message || "Erro ao gerar plano de 4 ciclos.");
    } finally {
      setPlanBusy(false);
    }
  };

  const handleTutorQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutorInput.trim() || !data?.exam_id) return;
    setTutorLoading(true);
    try {
      const res = await intelligenceApi.queryTutor({
        exam_id: data.exam_id,
        query: tutorInput.trim(),
      });
      setTutorResult(res);
    } catch (err: any) {
      setTutorResult({ answer: err?.message || "Erro ao consultar Tutor Virtual.", gap_detected: false });
    } finally {
      setTutorLoading(false);
    }
  };

  const handleUpdateError = async (entryId: string, advanceStage: boolean) => {
    await intelligenceApi.updateErrorNotebookEntry(entryId, {
      user_error_reason: reasonDrafts[entryId],
      advance_review_stage: advanceStage,
    });
    await loadAll();
  };

  if (entitlementsLoading) {
    return <div className="p-8 text-[#082446]">Carregando Raio-X da Banca...</div>;
  }

  if (!canAccessRaioX) {
    return (
      <div className="bg-[#082446] text-white rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#EA731A]">
            <Compass className="w-4 h-4" /> Raio-X da Banca • MOY Intelligence Engine
          </div>
          <h2 className="text-xl font-bold mt-1">Raio-X completo disponível a partir do Plano Semestral</h2>
          <p className="text-sm text-slate-200 mt-1">
            Seu plano mantém questões oficiais e treino da banca. O dossiê completo e a estratégia personalizada são liberados no Plano Semestral.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openUpgradeModal({ feature: "banca_dna_full" })}
          className="px-4 py-2.5 rounded-xl bg-[#EA731A] text-white text-sm font-bold hover:opacity-90"
          style={{ minHeight: "44px" }}
        >
          Conhecer Plano Semestral
        </button>
      </div>
    );
  }

  if (loading) {
    return <div className="p-8 text-[#082446]">Carregando Raio-X da Banca...</div>;
  }

  const profile = data?.profile;
  const historical = (data?.historical_analyses || []).filter(
    (h) => paperFilter === "ALL" || h.paper_code === paperFilter
  );

  return (
    <div className="space-y-6">
      {/* Banner Institucional MOY */}
      <div className="bg-[#082446] text-white rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#EA731A]">
              <Compass className="w-4 h-4" /> Raio-X da Banca • MOY Intelligence Engine (Protocolo v1.0)
            </div>
            <h1 className="text-2xl font-bold mt-1">
              {profile ? `${profile.institution} — ${profile.cargo}` : "Inteligência Estratégica de Concursos"}
            </h1>
            {profile && (
              <p className="text-sm text-slate-200 mt-1">
                Edital {profile.edital_number} • {profile.area} • {profile.vagas_info}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {contestsList.length > 0 && (
              <select
                aria-label="Selecionar concurso no Raio-X da Banca"
                value={selectedExamId || ""}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedExamId(nextId);
                  loadAll(nextId);
                }}
                className="px-3 py-2.5 rounded-xl bg-white/15 text-white text-xs font-bold border border-white/25 max-w-[280px]"
              >
                {contestsList.map((c: any) => (
                  <option key={c.exam_id} value={c.exam_id} className="text-[#082446]">
                    {c.institution} — {c.edital_number}
                  </option>
                ))}
              </select>
            )}
            <Link
              href="/simulados/combinatorio"
              className="px-4 py-2.5 rounded-xl bg-white text-[#082446] text-sm font-bold hover:bg-[#F4F1E8] flex items-center gap-1.5"
            >
              <Award className="w-4 h-4 text-[#EA731A]" /> Simulado 30 Questões
            </Link>
            {profile?.requires_didactic_exam && (
              <Link
                href="/prova-didatica"
                className="px-4 py-2.5 rounded-xl bg-white/15 text-white text-sm font-bold hover:bg-white/25 flex items-center gap-1.5"
              >
                <GraduationCap className="w-4 h-4 text-[#EA731A]" /> Prova Didática (6 Temas)
              </Link>
            )}
          </div>
        </div>

        {/* Alerta honesto quando prova discursiva não é exigida */}
        {profile && profile.requires_discursive_exam === false && (
          <div className="bg-white/10 rounded-xl px-4 py-2.5 text-xs text-slate-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#EA731A] shrink-0" />
            <span>
              <strong>Fases oficiais:</strong> Prova Escrita condicional (&gt;12 inscritos, até 4h, corte 70% arredondado para cima, barreira 5) • Prova Didática (60% com escrita / 90% sem escrita) • Títulos (10%). <strong>Prova discursiva não exigida neste edital.</strong>
            </span>
          </div>
        )}
      </div>

      {bannerMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
          {bannerMsg}
        </div>
      )}

      {profile && (
        <>
          {/* KPIs Reais (nunca simulados) */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div className="bg-white rounded-xl p-4 border border-slate-200">
              <div className="text-xs text-slate-500">Análises Históricas</div>
              <div className="text-2xl font-bold text-[#082446]">{data?.historical_analyses?.length || 0}</div>
              <div className="text-[11px] text-slate-500">DCS 12 + FACISA 20</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200">
              <div className="text-xs text-slate-500">Eixos Oficiais</div>
              <div className="text-2xl font-bold text-[#082446]">{data?.axes?.length || 0}</div>
              <div className="text-[11px] text-slate-500">Trilhas estruturadas</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200">
              <div className="text-xs text-slate-500">Bibliografia</div>
              <div className="text-2xl font-bold text-[#082446]">{data?.bibliography?.length || 0} obras</div>
              <div className="text-[11px] text-[#EA731A] font-semibold">Com ressalvas ativas</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200">
              <div className="text-xs text-slate-500">Temas Didáticos</div>
              <div className="text-2xl font-bold text-[#082446]">{data?.didactic_themes?.length || 0}</div>
              <div className="text-[11px] text-slate-500">Ensaio alvo 50 min</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200">
              <div className="text-xs text-slate-500">Desempenho Real</div>
              <div className="text-2xl font-bold text-[#082446]">
                {metrics?.has_data && metrics.overall_accuracy_pct !== null ? `${metrics.overall_accuracy_pct}%` : "—"}
              </div>
              <div className="text-[11px] text-slate-500">
                {metrics?.total_question_attempts ? `${metrics.total_question_attempts} tentativas` : "Sem tentativas ainda"}
              </div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-amber-300 bg-amber-50/40">
              <div className="text-xs text-amber-800 font-semibold">Lacunas Documentais</div>
              <div className="text-2xl font-bold text-amber-900">{data?.documentary_gaps?.length || 0}</div>
              <div className="text-[11px] text-amber-800">Rastreadas abertamente</div>
            </div>
          </div>

          {/* Navegação por abas */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
            {(
              [
                ["overview", "Visão Geral, DNA & Plano 4 Ciclos"],
                ["historical", `32 Análises Históricas (${data?.historical_analyses?.length || 0})`],
                ["transposition", "Transposição, Armadilhas & Prioridades"],
                ["bibliography", `Biblioteca & Ressalvas (${data?.bibliography?.length || 0})`],
                ["tutor", "Tutor Virtual Fundamentado"],
                ["errors", `Caderno de Erros (${errorEntries.length})`],
                ["gaps", `Lacunas & Matriz IA (${data?.documentary_gaps?.length || 0})`],
              ] as Array<[TabId, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  tab === id
                    ? "bg-[#082446] text-white"
                    : "bg-white text-[#082446] border border-slate-200 hover:border-[#EA731A]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* ABA 1: Visão Geral, Estatísticas Separadas, DNA e Plano 4 Ciclos */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Evidência / Inferência / Hipótese */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl p-5 border-l-4 border-[#082446]">
                  <div className="text-xs font-bold uppercase text-[#082446]">EVIDÊNCIA (Documentada)</div>
                  <p className="text-sm text-slate-700 mt-2">{profile.executive_synthesis?.evidencia}</p>
                </div>
                <div className="bg-white rounded-2xl p-5 border-l-4 border-[#EA731A]">
                  <div className="text-xs font-bold uppercase text-[#EA731A]">INFERÊNCIA (Analítica)</div>
                  <p className="text-sm text-slate-700 mt-2">{profile.executive_synthesis?.inferencia}</p>
                </div>
                <div className="bg-white rounded-2xl p-5 border-l-4 border-slate-400">
                  <div className="text-xs font-bold uppercase text-slate-600">HIPÓTESE (Treino)</div>
                  <p className="text-sm text-slate-700 mt-2">{profile.executive_synthesis?.hipotese}</p>
                </div>
              </div>

              {/* Estatísticas Separadas (DCS vs FACISA — NUNCA agregadas!) */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#082446]">Estatísticas das Provas Anteriores (Amostras Separadas)</h2>
                  <span className="text-xs px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-semibold">
                    Frequências históricas ≠ Probabilidade futura
                  </span>
                </div>
                <p className="text-xs text-slate-600">{profile.historical_stats?.warning}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(profile.historical_stats?.papers || []).map((paper: any) => (
                    <div key={paper.paper_code} className="p-4 rounded-xl bg-[#F4F1E8] space-y-2 text-sm">
                      <div className="font-bold text-[#082446]">{paper.label}</div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="bg-white p-2 rounded">Aplicadas: <strong>{paper.aplicadas}</strong></div>
                        <div className="bg-white p-2 rounded">Válidas: <strong>{paper.validas} ({paper.validas_pct}%)</strong></div>
                        <div className="bg-white p-2 rounded">Anuladas: <strong>{paper.anuladas} ({(paper.anuladas_itens || []).join(", ")})</strong></div>
                      </div>
                      <div className="text-xs text-slate-700">
                        Combinatórias: <strong>{paper.combinatorias_total}</strong> • 4/16: <strong>{paper.formato_4_16}</strong> • 3/8: <strong>{paper.formato_3_8}</strong> • 4 A-D: <strong>{paper.formato_4_ad}</strong>
                      </div>
                      <div className="text-xs text-slate-700">
                        <strong>Autores (não exclusivos):</strong>{" "}
                        {(paper.authors_non_exclusive || []).map((a: any) => `${a.author} (${a.total})`).join(", ")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Plano 4 Ciclos + Sessão 120 min */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#082446] flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-[#EA731A]" /> Plano Estratégico de 4 Ciclos Semanais
                    </h2>
                    <p className="text-xs text-slate-600">
                      Sessão padrão 120 min (45m leitura analítica • 30m contrastes • 30m questões • 15m caderno de erros) + revisões 24h / 72h / 7 dias.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={60}
                      max={240}
                      step={15}
                      value={sessionMinutes}
                      onChange={(e) => setSessionMinutes(Number(e.target.value))}
                      className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-sm text-[#082446]"
                    />
                    <span className="text-xs text-slate-500">min/dia</span>
                    <button
                      disabled={planBusy}
                      onClick={handleCreateFourCyclePlan}
                      className="px-4 py-2 rounded-xl bg-[#EA731A] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                    >
                      {planBusy ? "Gerando..." : "Aplicar Plano no Cronograma"}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  {(profile.study_plan_template?.cycles || []).map((c: any) => (
                    <div key={c.week} className="p-4 rounded-xl bg-[#F4F1E8] text-xs space-y-1.5">
                      <div className="font-bold text-[#EA731A]">Semana {c.week}</div>
                      <div><strong>Escrita:</strong> {c.written_focus}</div>
                      <div><strong>Didática:</strong> {c.didactic_product}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 6 Trilhas / Eixos */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
                <h2 className="text-lg font-bold text-[#082446]">Trilhas de Aprendizagem — 6 Eixos Oficiais</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(data?.axes || []).map((ax) => (
                    <div key={ax.id} className="p-4 rounded-xl bg-[#F4F1E8] space-y-2">
                      <div className="font-bold text-sm text-[#082446]">{ax.name}</div>
                      <ul className="text-xs text-slate-700 list-disc pl-4 space-y-1">
                        {ax.topics.map((t) => (
                          <li key={t.id}>{t.title}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ABA 2: 32 Análises Históricas */}
          {tab === "historical" && (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#082446]">Auditoria Individual das 32 Questões Históricas</h2>
                  <p className="text-xs text-amber-800">
                    Atenção: são análises autorais de provas anteriores (não enunciados oficiais inventados). Questões anuladas (DCS Q8/Q12, FACISA Q2) não recebem gabarito inventado.
                  </p>
                </div>
                <div className="flex gap-2">
                  {[
                    ["ALL", "Todas (32)"],
                    ["DCS_027_2023", "DCS 027/2023 (12)"],
                    ["FACISA_020_2019", "FACISA 020/2019 (20)"],
                  ].map(([code, lbl]) => (
                    <button
                      key={code}
                      onClick={() => setPaperFilter(code)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        paperFilter === code ? "bg-[#082446] text-white" : "bg-[#F4F1E8] text-[#082446]"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                {historical.map((h) => (
                  <div key={h.id} className="p-4 rounded-xl bg-[#F4F1E8] text-sm space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-[#082446]">
                        [{h.paper_code}] Q{h.question_number} — {h.title}
                      </div>
                      <div className="flex gap-1.5 text-xs">
                        <span className="px-2 py-0.5 rounded bg-white text-[#082446] font-semibold">{h.question_format}</span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            h.is_annulled ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {h.is_annulled ? "ANULADA (sem chave)" : `Gabarito: ${h.official_key}`}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700">{h.assertions_analysis}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA 3: Matriz de Transposição, Armadilhas e Prioridades */}
          {tab === "transposition" && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
                <h2 className="text-lg font-bold text-[#082446]">Prioridades de Estudo (Recomendação Pedagógica, não Probabilidade)</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(data?.study_priorities || []).map((p) => (
                    <div key={p.entry_order} className="p-4 rounded-xl bg-[#F4F1E8] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-[#082446] text-white font-bold">{p.priority_level}</span>
                        <span className="font-semibold text-[#EA731A]">{(p.axes || []).join(", ")}</span>
                      </div>
                      <div className="font-bold text-[#082446] text-sm">{p.contents}</div>
                      <p className="text-slate-700">{p.justification}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
                <h2 className="text-lg font-bold text-[#082446]">Mapa de Armadilhas ({data?.trap_map?.length || 0} Contrastes)</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(data?.trap_map || []).map((tr) => (
                    <div key={tr.entry_order} className="p-3.5 rounded-xl bg-[#F4F1E8] text-xs space-y-1">
                      <div className="font-bold text-[#082446]">{tr.distinction_title}</div>
                      <div className="text-slate-700">{tr.correction_rule}</div>
                      <div className="text-[11px] text-[#EA731A] font-semibold">{tr.axis_code} • {tr.source_reference}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ABA 4: Biblioteca Inteligente & Ressalvas */}
          {tab === "bibliography" && (
            <div className="space-y-4">
              {(data?.bibliography || []).map((b) => (
                <div key={b.id} className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-[#082446]">
                        {b.author} ({b.author_role}) — <em>{b.title}</em>
                      </h3>
                      <div className="text-xs text-slate-600 mt-0.5">
                        <strong>Exigida:</strong> {b.required_edition} | <strong>Consultada:</strong> {b.consulted_edition}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        b.coverage_status === "parcial_critica"
                          ? "bg-red-100 text-red-800"
                          : b.coverage_status === "integral"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      Cobertura: {b.coverage_status}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
                    <strong>Ressalva documental:</strong> {b.edition_caveat}
                  </div>
                  <p className="text-sm text-slate-700"><strong>Tese:</strong> {b.thesis}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-50">
                      <strong className="text-emerald-900">Capítulos/Lições Cobertos:</strong>
                      <ul className="list-disc pl-4 mt-1 text-emerald-900">
                        {(b.covered_chapters || []).map((c: string, i: number) => <li key={i}>{c}</li>)}
                      </ul>
                    </div>
                    <div className="p-3 rounded-xl bg-red-50">
                      <strong className="text-red-900">Capítulos/Itens NÃO Consultados (Bloqueados):</strong>
                      {(b.missing_chapters || []).length === 0 ? (
                        <p className="mt-1 text-emerald-800">Cobertura completa da edição consultada.</p>
                      ) : (
                        <ul className="list-disc pl-4 mt-1 text-red-900">
                          {b.missing_chapters.map((c: string, i: number) => <li key={i}>{c}</li>)}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ABA 5: Tutor Virtual Fundamentado */}
          {tab === "tutor" && (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#082446] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#EA731A]" /> Tutor Virtual Ancorado na Base Documental
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Explica conceitos, compara autores e aponta armadilhas. Quando o conteúdo pedido não consta nas fontes consultadas (ex.: Paugam caps. 4–20), comunica a lacuna explicitamente.
                </p>
              </div>
              <form onSubmit={handleTutorQuery} className="flex gap-2">
                <input
                  value={tutorInput}
                  onChange={(e) => setTutorInput(e.target.value)}
                  placeholder="Ex.: Compare classe, status e partido em Weber segundo Collins — ou teste: Explique o capítulo 12 de Paugam"
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-[#082446]"
                />
                <button
                  disabled={tutorLoading}
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#EA731A] text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" /> {tutorLoading ? "Consultando..." : "Perguntar"}
                </button>
              </form>
              {tutorResult && (
                <div
                  className={`p-5 rounded-xl border space-y-2 text-sm ${
                    tutorResult.gap_detected
                      ? "bg-amber-50 border-amber-300 text-amber-950"
                      : "bg-[#F4F1E8] border-slate-200 text-[#082446]"
                  }`}
                >
                  {tutorResult.gap_detected && (
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4" /> Lacuna Documental Detectada ({tutorResult.gap?.gap_code})
                    </div>
                  )}
                  <div className="whitespace-pre-wrap leading-relaxed">{tutorResult.answer}</div>
                  {tutorResult.provider_telemetry && (
                    <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-300/60">
                      Telemetria: {tutorResult.provider_telemetry.provider || tutorResult.provider_telemetry.mode} • Fallback: {String(tutorResult.provider_telemetry.fallback_used)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ABA 6: Caderno de Erros Enriquecido */}
          {tab === "errors" && (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
              <h2 className="text-lg font-bold text-[#082446] flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-[#EA731A]" /> Caderno de Erros & Revisões Espaçadas (24h / 72h / 7d)
              </h2>
              {errorEntries.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Nenhum erro registrado ainda. Ao responder questões ou finalizar o simulado de 30 questões, os erros serão cadastrados automaticamente aqui.
                </p>
              ) : (
                <div className="space-y-3">
                  {errorEntries.map((e) => (
                    <div key={e.id} className="p-4 rounded-xl bg-[#F4F1E8] space-y-2 text-xs">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div className="font-bold text-[#082446] text-sm">
                          {e.axis_code} • {e.concept_name} ({e.author_name})
                        </div>
                        <div className="flex gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">
                            Marcada: {e.selected_option} | Correta: {e.correct_option}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#082446] text-white font-bold">
                            Tipo: {e.error_type}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#EA731A] text-white font-bold">
                            Revisão: {e.review_stage}
                          </span>
                        </div>
                      </div>
                      {e.missed_assertions?.length > 0 && (
                        <div><strong>Assertivas erradas:</strong> {e.missed_assertions.join(", ")}</div>
                      )}
                      {e.falsifier_predicate && <div><strong>Predicado falsificador:</strong> {e.falsifier_predicate}</div>}
                      {e.reformulated_assertion && <div><strong>Atividade de recuperação:</strong> {e.reformulated_assertion}</div>}
                      <div className="flex flex-wrap gap-2 items-center pt-1">
                        <input
                          value={reasonDrafts[e.id] ?? e.user_error_reason ?? ""}
                          onChange={(ev) => setReasonDrafts((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                          placeholder="Registre o motivo pelo qual você errou..."
                          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#082446]"
                        />
                        <button
                          onClick={() => handleUpdateError(e.id, false)}
                          className="px-3 py-1.5 rounded-lg bg-[#082446] text-white font-semibold"
                        >
                          Salvar Motivo
                        </button>
                        <button
                          onClick={() => handleUpdateError(e.id, true)}
                          className="px-3 py-1.5 rounded-lg bg-[#EA731A] text-white font-semibold"
                        >
                          Avançar Revisão ({e.review_stage})
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABA 7: Lacunas Documentais, Links Oficiais e Matriz de IA */}
          {tab === "gaps" && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
                <h2 className="text-lg font-bold text-[#082446] flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#EA731A]" /> Lacunas Documentais & Limitações (Transparência Total)
                </h2>
                <div className="space-y-3">
                  {(data?.documentary_gaps || []).map((g) => (
                    <div key={g.id} className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                      <div className="font-bold text-amber-950 text-sm">{g.title} ({g.gap_code})</div>
                      <p className="text-amber-900">{g.description}</p>
                      <p className="text-slate-700"><strong>Ação recomendada:</strong> {g.recommended_action}</p>
                    </div>
                  ))}
                </div>
                <div className="pt-2">
                  <div className="text-xs font-bold uppercase text-[#082446] mb-2">Links Oficiais de Rastreabilidade (SIGRH)</div>
                  <div className="flex flex-wrap gap-2">
                    {(profile.official_links || []).map((lk: any, idx: number) => (
                      <a
                        key={idx}
                        href={lk.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#F4F1E8] text-xs font-semibold text-[#082446] hover:text-[#EA731A] flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> {lk.label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              {aiMatrix && (
                <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
                  <h2 className="text-lg font-bold text-[#082446] flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-[#EA731A]" /> Matriz de Responsabilidades das IAs (Verificada)
                  </h2>
                  <p className="text-xs text-slate-600">{aiMatrix.evidence_rule}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(aiMatrix.providers || []).map((p: any) => (
                      <div key={p.id} className="p-4 rounded-xl bg-[#F4F1E8] text-xs space-y-1">
                        <div className="flex justify-between items-center">
                          <strong className="text-sm text-[#082446]">{p.name}</strong>
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              p.configured ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {p.configured ? "Configurado" : "Não configurado"}
                          </span>
                        </div>
                        <div className="text-slate-700">{p.role}</div>
                        <div className="text-slate-500"><strong>Limitações:</strong> {p.limitations}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
