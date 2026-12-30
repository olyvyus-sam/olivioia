"use client";
import { subscriberStyles } from "@/components/subscriber";

import React, { useEffect, useState } from "react";
import { intelligenceApi } from "@/lib/intelligence-api";
import {
  Clock,
  Play,
  Pause,
  Save,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  BookOpen,
  RotateCcw,
} from "lucide-react";

export default function SimuladoCombinatorioPage() {
  const [loading, setLoading] = useState(true);
  const [simulations, setSimulations] = useState<any[]>([]);
  const [activeExamId, setActiveExamId] = useState<string | undefined>(undefined);
  const [selectedSimId, setSelectedSimId] = useState<string | null>(null);
  const [simData, setSimData] = useState<any | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [judgments, setJudgments] = useState<Record<string, Record<string, boolean>>>({});
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<any | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genCount, setGenCount] = useState(6);

  const loadList = async () => {
    setLoading(true);
    try {
      const prof = await intelligenceApi.getProfile();
      setActiveExamId(prof.exam_id);
      const sims = prof.simulations || [];
      setSimulations(sims);
      if (sims.length > 0 && !selectedSimId) {
        await openSimulation(sims[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openSimulation = async (id: string) => {
    setSelectedSimId(id);
    setSubmitResult(null);
    setStatusMsg(null);
    const data = await intelligenceApi.getSimulation(id);
    setSimData(data);
    setAnswers(data.answers_draft || {});
    setJudgments(data.assertion_judgments_draft || {});
    setElapsed(data.elapsed_seconds || 0);
    setCurrentIndex(0);
    setRunning(data.status === "in_progress");
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const formatTime = (s: number) => {
    const hh = String(Math.floor(s / 3600)).padStart(2, "0");
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  };

  const handleSaveDraft = async (nextStatus: "in_progress" | "paused") => {
    if (!selectedSimId) return;
    try {
      await intelligenceApi.saveSimulationDraft(selectedSimId, {
        answers_draft: answers,
        assertion_judgments_draft: judgments,
        elapsed_seconds: elapsed,
        status: nextStatus,
      });
      setRunning(nextStatus === "in_progress");
      setStatusMsg(
        nextStatus === "paused"
          ? "Simulado pausado e salvo com segurança. Você pode recarregar a página e retomar exatamente de onde parou."
          : "Progresso salvo no servidor."
      );
    } catch (e: any) {
      setStatusMsg(e?.message || "Erro ao salvar rascunho.");
    }
  };

  const handleSubmit = async () => {
    if (!selectedSimId) return;
    setRunning(false);
    try {
      const res = await intelligenceApi.submitSimulation(selectedSimId, {
        answers,
        assertion_judgments: judgments,
        elapsed_seconds: elapsed,
      });
      setSubmitResult(res);
      setStatusMsg("Simulado finalizado e corrigido. Gabarito, resoluções e Caderno de Erros atualizados.");
      const updated = await intelligenceApi.getSimulation(selectedSimId);
      setSimData(updated);
    } catch (e: any) {
      setStatusMsg(e?.message || "Erro ao finalizar simulado.");
    }
  };

  const handleGenerateNew = async () => {
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await intelligenceApi.generateSimulation({
        exam_id: activeExamId,
        question_count: genCount,
        duration_minutes: Math.max(30, genCount * 8),
      });
      await loadList();
      if (res.simulated_exam_id) {
        await openSimulation(res.simulated_exam_id);
      }
      setStatusMsg(`Novo simulado fundamentado criado (${res.total_questions} questões validadas adversarialmente).`);
    } catch (e: any) {
      setStatusMsg(e?.message || "Não foi possível gerar novo simulado.");
    } finally {
      setGenerating(false);
    }
  };

  const setAssertionJudgment = (qId: string, label: string, val: boolean) => {
    setJudgments((prev) => ({
      ...prev,
      [qId]: { ...(prev[qId] || {}), [label]: val },
    }));
  };

  if (loading) {
    return <div className="p-8 text-[#082446]">Carregando Simulados Inteligentes...</div>;
  }

  const questions = simData?.questions || [];
  const currentQ = questions[currentIndex];
  const isCompleted = simData?.status === "completed" || Boolean(submitResult);

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full pb-10 space-y-5`}>
      {/* Header */}
      <div className="bg-[#082446] text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#EA731A]">
            MOY Intelligence Engine • Simulados Combinatórios (4, 5, 8 e 16 Alternativas)
          </span>
          <h1 className="text-2xl font-bold mt-1">{simData?.title || "Simulados Inteligentes"}</h1>
          <p className="text-xs text-slate-200 mt-1">
            Material autoral inédito de treino (não oficial). Gabaritos permanecem protegidos no servidor até a submissão final.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white/10 px-4 py-2 rounded-xl flex items-center gap-2 font-mono text-lg font-bold">
            <Clock className="w-5 h-5 text-[#EA731A]" />
            {formatTime(elapsed)}
          </div>
          {!isCompleted && selectedSimId && (
            <>
              <button
                onClick={() => handleSaveDraft(running ? "paused" : "in_progress")}
                className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-semibold flex items-center gap-1.5"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running ? "Pausar e Salvar" : "Iniciar / Retomar"}
              </button>
              <button
                onClick={() => handleSaveDraft("in_progress")}
                className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-semibold flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> Salvar Rascunho
              </button>
              <button
                onClick={handleSubmit}
                className="px-4 py-2 rounded-xl bg-[#EA731A] hover:opacity-90 text-white text-sm font-bold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> Finalizar e Corrigir
              </button>
            </>
          )}
        </div>
      </div>

      {/* Seletor de simulados + Gerador de novo simulado fundamentado */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase text-[#082446]">Simulados Disponíveis:</span>
          {simulations.map((s) => (
            <button
              key={s.id}
              onClick={() => openSimulation(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                selectedSimId === s.id
                  ? "bg-[#082446] text-white border-[#082446]"
                  : "bg-[#F4F1E8] text-[#082446] border-slate-300 hover:border-[#EA731A]"
              }`}
            >
              {s.title} ({s.answered_count}/{s.total_questions})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select aria-label="Selecionar opção"
            value={genCount}
            onChange={(e) => setGenCount(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-[#082446]"
          >
            <option value={6}>6 questões</option>
            <option value={12}>12 questões</option>
            <option value={30}>30 questões</option>
          </select>
          <button
            disabled={generating}
            onClick={handleGenerateNew}
            className="px-3 py-1.5 rounded-lg bg-[#EA731A] text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generating ? "Gerando..." : "Gerar Novo Simulado Fundamentado"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
          {statusMsg}
        </div>
      )}

      {/* Resultado da Correção (somente pós-submissão) */}
      {submitResult && (
        <div className="bg-white rounded-2xl p-6 border-2 border-[#082446] space-y-4">
          <h2 className="text-xl font-bold text-[#082446]">Diagnóstico Oficial da Tentativa</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
            <div className="p-3 rounded-xl bg-[#F4F1E8]">
              <div className="text-xs text-slate-500">Nota (0–10)</div>
              <div className="text-2xl font-bold text-[#082446]">{submitResult.score_0_10}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50">
              <div className="text-xs text-emerald-700">Acertos</div>
              <div className="text-2xl font-bold text-emerald-800">
                {submitResult.correct_count}/{submitResult.total_questions}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-red-50">
              <div className="text-xs text-red-700">Erros Conceituais</div>
              <div className="text-2xl font-bold text-red-800">{submitResult.error_diagnosis?.erro_conceitual ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50">
              <div className="text-xs text-amber-700">Erros Combinatórios</div>
              <div className="text-2xl font-bold text-amber-800">{submitResult.error_diagnosis?.erro_combinatorio ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-100">
              <div className="text-xs text-slate-600">Assertivas Certas</div>
              <div className="text-2xl font-bold text-[#082446]">
                {submitResult.error_diagnosis?.assertions_correct ?? 0}/{submitResult.error_diagnosis?.assertions_evaluated ?? 0}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
            {(submitResult.breakdown_by_axis || []).map((ax: any) => (
              <div key={ax.axis_code} className="p-2.5 rounded-xl bg-[#F4F1E8] text-xs">
                <div className="font-bold text-[#082446]">{ax.axis_code}</div>
                <div className="truncate text-slate-600">{ax.axis_name}</div>
                <div className="font-bold text-[#EA731A] mt-1">{ax.correct}/{ax.total}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navegador de Questões + Área de Resolução */}
      {currentQ ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Grade de navegação */}
          <div className="lg:col-span-3 bg-white rounded-2xl p-4 border border-slate-200 h-fit">
            <div className="text-xs font-bold uppercase text-[#082446] mb-3">
              Questões ({Object.keys(answers).length}/{questions.length} respondidas)
            </div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q: any, idx: number) => {
                const answered = Boolean(answers[q.id]);
                const active = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-lg text-xs font-bold border transition ${
                      active
                        ? "bg-[#EA731A] text-white border-[#EA731A]"
                        : answered
                        ? "bg-[#082446] text-white border-[#082446]"
                        : "bg-[#F4F1E8] text-[#082446] border-slate-300"
                    }`}
                  >
                    {q.number || idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Questão atual */}
          <div className="lg:col-span-9 bg-white rounded-2xl p-6 border border-slate-200 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#082446] text-white text-xs font-bold">
                  Questão {currentQ.number || currentIndex + 1}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#EA731A]/15 text-[#EA731A] text-xs font-bold">
                  {currentQ.axis_code} • {currentQ.axis_name}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                  {currentQ.options?.length} alternativas • Inédita Autoral
                </span>
              </div>
              <span className="text-xs text-slate-500">{currentQ.topic_title}</span>
            </div>

            <p className="text-base font-medium text-[#082446] leading-relaxed">{currentQ.statement}</p>

            {/* Assertivas com julgamento individual V/F */}
            {currentQ.assertions?.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Passo 1 — Julgue cada assertiva individualmente (diferencia erro conceitual de erro combinatório):
                </div>
                {currentQ.assertions.map((a: any) => {
                  const jVal = judgments[currentQ.id]?.[a.label];
                  return (
                    <div key={a.label} className="p-4 rounded-xl bg-[#F4F1E8] flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="text-sm text-[#082446]">
                        <strong className="text-[#EA731A] mr-1.5">{a.label}.</strong>
                        {a.text}
                        {isCompleted && a.justification && (
                          <div className={`mt-2 text-xs font-medium ${a.is_true ? "text-emerald-800" : "text-red-800"}`}>
                            [{a.is_true ? "VERDADEIRA" : "FALSA"}] {a.justification}
                          </div>
                        )}
                      </div>
                      {!isCompleted && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAssertionJudgment(currentQ.id, a.label, true)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                              jVal === true
                                ? "bg-emerald-700 text-white border-emerald-700"
                                : "bg-white text-slate-700 border-slate-300"
                            }`}
                          >
                            V
                          </button>
                          <button
                            type="button"
                            onClick={() => setAssertionJudgment(currentQ.id, a.label, false)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                              jVal === false
                                ? "bg-red-700 text-white border-red-700"
                                : "bg-white text-slate-700 border-slate-300"
                            }`}
                          >
                            F
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Alternativas (suporta 4, 5, 8 e 16 em grade responsiva) */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Passo 2 — {currentQ.command}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(currentQ.options || []).map((opt: any) => {
                  const chosen = answers[currentQ.id] === opt.key;
                  const isCorrectOpt = isCompleted && currentQ.correct_option === opt.key;
                  const isWrongChosen = isCompleted && chosen && currentQ.correct_option !== opt.key;
                  return (
                    <button
                      key={opt.key}
                      disabled={isCompleted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: opt.key }))}
                      className={`p-3 rounded-xl border text-left text-sm flex items-center gap-3 transition ${
                        isCorrectOpt
                          ? "bg-emerald-50 border-emerald-600 text-emerald-950 font-bold"
                          : isWrongChosen
                          ? "bg-red-50 border-red-500 text-red-950"
                          : chosen
                          ? "bg-[#082446] text-white border-[#082446] font-semibold"
                          : "bg-white text-[#082446] border-slate-300 hover:border-[#EA731A]"
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                          chosen ? "bg-[#EA731A] text-white" : "bg-[#F4F1E8] text-[#082446]"
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span>{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resolução comentada (apenas pós-submissão) */}
            {isCompleted && currentQ.justification && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-sm">
                <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  Gabarito Oficial do Simulado: {currentQ.correct_option} ({currentQ.correct_subset_label})
                </div>
                <p className="text-slate-800">{currentQ.justification}</p>
                <div className="text-xs text-slate-600">
                  <strong>Referência:</strong> {currentQ.source_reference}
                </div>
              </div>
            )}

            {/* Navegação Anterior / Próxima */}
            <div className="flex items-center justify-between pt-3 border-t">
              <button
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-[#082446] disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="text-xs text-slate-500">
                {currentIndex + 1} de {questions.length}
              </span>
              <button
                disabled={currentIndex >= questions.length - 1}
                onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="px-4 py-2 rounded-xl bg-[#082446] text-white text-sm font-semibold disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 text-sm text-[#082446]">
          Nenhum simulado carregado ainda. Acesse o Raio-X da Banca para ativar o concurso UFRN ou gerar um simulado fundamentado.
        </div>
      )}
    </div>
  );
}
