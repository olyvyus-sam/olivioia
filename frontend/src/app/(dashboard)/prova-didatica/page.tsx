"use client";
import { subscriberStyles } from "@/components/subscriber";

import React, { useEffect, useState } from "react";
import { intelligenceApi } from "@/lib/intelligence-api";
import {
  Clock,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  MessageSquare,
  Award,
  Save,
} from "lucide-react";

export default function ProvaDidaticaPage() {
  const [loading, setLoading] = useState(true);
  const [themes, setThemes] = useState<any[]>([]);
  const [rehearsals, setRehearsals] = useState<any[]>([]);
  const [selectedTheme, setSelectedTheme] = useState<any | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [lessonNotes, setLessonNotes] = useState("");
  const [arguicaoAnswers, setArguicaoAnswers] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [lastEstimate, setLastEstimate] = useState<any | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await intelligenceApi.listDidacticThemes();
      setThemes(data.themes || []);
      setRehearsals(data.rehearsals || []);
      if (data.themes?.length && !selectedTheme) {
        setSelectedTheme(data.themes[0]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!selectedTheme?.id) return;
    const saved = typeof window !== "undefined" ? localStorage.getItem(`moy_didactic_timer_${selectedTheme.id}`) : null;
    if (saved) setSeconds(Number(saved) || 0);
  }, [selectedTheme?.id]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        if (selectedTheme?.id && typeof window !== "undefined") {
          localStorage.setItem(`moy_didactic_timer_${selectedTheme.id}`, String(next));
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running, selectedTheme?.id]);

  const formatTime = (s: number) => {
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  };

  const handleSaveRehearsal = async (requestAi: boolean) => {
    if (!selectedTheme) return;
    setSaving(true);
    setFeedbackMsg(null);
    try {
      const argList = (selectedTheme.arguicao_questions || []).map((q: string, idx: number) => ({
        question: q,
        answer: arguicaoAnswers[idx] || "",
      }));
      const res = await intelligenceApi.saveDidacticRehearsal({
        didactic_theme_id: selectedTheme.id,
        duration_seconds: seconds,
        target_minutes: 50,
        lesson_plan_notes: lessonNotes,
        arguicao_responses: argList,
        request_ai_estimate: requestAi,
      });
      setRunning(false);
      setLastEstimate(res.ai_estimated_feedback);
      setFeedbackMsg("Ensaio salvo com sucesso no histórico de preparação didática.");
      await loadData();
    } catch (err: any) {
      setFeedbackMsg(err?.message || "Erro ao salvar ensaio didático.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-[#082446]">Carregando ambiente de Prova Didática...</div>
    );
  }

  return (
    <div className={`${subscriberStyles.workspace} max-w-[1440px] mx-auto w-full pb-10 space-y-5`}>
      <div className="bg-[#082446] text-white rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#EA731A]">
            Concursos Docentes • Prova Didática
          </span>
          <h1 className="text-2xl font-bold mt-1">Preparação para Prova Didática & Arguição</h1>
          <p className="text-sm text-slate-200 mt-1">
            Ensaios cronometrados de 50 minutos (faixa oficial 45–60 min), planos de aula, roteiros e arguição.
          </p>
        </div>
        <div className="bg-white/10 rounded-xl p-4 text-xs space-y-1 min-w-[240px]">
          <div className="font-semibold text-[#EA731A] flex items-center gap-1.5">
            <Award className="w-4 h-4" /> Rubrica Oficial Documentada (Mín. 7,0)
          </div>
          <div>Plano de aula: <strong>1,0 ponto</strong></div>
          <div>Aspectos didático-metodológicos: <strong>6,0 pontos</strong></div>
          <div>Recursos didáticos: <strong>1,0 ponto</strong></div>
          <div>Arguição: <strong>2,0 pontos</strong></div>
        </div>
      </div>

      {themes.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 text-[#082446]">
          <p className="font-semibold">Nenhum tema didático cadastrado para o concurso ativo.</p>
          <p className="text-sm text-slate-600 mt-1">
            Este módulo é ativado para concursos docentes que preveem prova didática (como a UFRN 151/2026).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Lista dos 6 temas */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#082446]">
              Temas Oficiais ({themes.length})
            </h2>
            {themes.map((t) => {
              const active = selectedTheme?.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setSelectedTheme(t);
                    setArguicaoAnswers({});
                    setLastEstimate(null);
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition ${
                    active
                      ? "bg-[#082446] text-white border-[#082446] shadow"
                      : "bg-white text-[#082446] border-slate-200 hover:border-[#EA731A]"
                  }`}
                >
                  <div className={`text-xs font-bold ${active ? "text-[#EA731A]" : "text-[#EA731A]"}`}>
                    Tema {t.theme_number}
                  </div>
                  <div className="font-semibold text-sm mt-0.5">{t.title}</div>
                </button>
              );
            })}

            {/* Histórico de ensaios */}
            <div className="bg-white rounded-xl p-4 border border-slate-200 mt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#082446] mb-2">
                Meus Ensaios Registrados ({rehearsals.length})
              </h3>
              {rehearsals.length === 0 ? (
                <p className="text-xs text-slate-500">Nenhum ensaio concluído ainda.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {rehearsals.slice(0, 5).map((r) => (
                    <li key={r.id} className="p-2 rounded bg-[#F4F1E8] flex justify-between">
                      <span>Duração: {formatTime(r.duration_seconds)}</span>
                      <span className="font-semibold text-[#082446]">{r.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Detalhe + Ensaio Cronometrado */}
          {selectedTheme && (
            <div className="lg:col-span-8 space-y-5">
              {/* Cronômetro 50 min */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-[#EA731A]/10 text-[#EA731A]">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs uppercase font-bold text-slate-500">Ensaio Cronometrado (Meta: 50:00)</div>
                    <div className="text-3xl font-mono font-bold text-[#082446]">{formatTime(seconds)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setRunning((r) => !r)}
                    className="px-4 py-2 rounded-lg bg-[#EA731A] text-white font-semibold text-sm flex items-center gap-1.5 hover:opacity-90"
                  >
                    {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {running ? "Pausar" : "Iniciar Ensaio"}
                  </button>
                  <button
                    onClick={() => {
                      setRunning(false);
                      setSeconds(0);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-[#082446] text-sm flex items-center gap-1"
                  >
                    <RotateCcw className="w-4 h-4" /> Zerar
                  </button>
                </div>
              </div>

              {/* Estrutura do Tema */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
                <h2 className="text-xl font-bold text-[#082446]">
                  Tema {selectedTheme.theme_number}: {selectedTheme.title}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-xl bg-[#F4F1E8]">
                    <div className="font-bold text-[#082446] mb-1">Núcleo Reaproveitável da Escrita</div>
                    <p className="text-slate-700">{selectedTheme.reusable_written_core}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F4F1E8]">
                    <div className="font-bold text-[#082446] mb-1">Complemento Específico da Didática</div>
                    <p className="text-slate-700">{selectedTheme.specific_complement}</p>
                  </div>
                </div>

                {/* Plano de Aula & Roteiro */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <h3 className="font-bold text-[#082446] flex items-center gap-1.5 mb-2">
                      <BookOpen className="w-4 h-4 text-[#EA731A]" /> Cronograma Sugerido (50 min)
                    </h3>
                    <ul className="space-y-1 text-slate-700 list-disc pl-5">
                      {(selectedTheme.lesson_plan_template?.cronograma_50min || []).map((step: string, i: number) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="font-bold text-[#082446] mb-2">Roteiro e Materiais de Apoio</h3>
                    <ul className="space-y-1 text-slate-700 list-disc pl-5">
                      {(selectedTheme.support_materials || []).map((m: string, i: number) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Anotações do Plano de Aula */}
                <div>
                  <label className="block text-sm font-bold text-[#082446] mb-1">
                    Seu Plano de Aula / Notas de Ensaio
                  </label>
                  <textarea
                    value={lessonNotes}
                    onChange={(e) => setLessonNotes(e.target.value)}
                    rows={4}
                    placeholder="Estruture objetivos verificáveis, comparação conceitual, caso empírico e fechamento..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm text-[#082446] focus:outline-none focus:border-[#EA731A]"
                  />
                </div>

                {/* Exercícios de Arguição */}
                <div className="space-y-3">
                  <h3 className="font-bold text-[#082446] flex items-center gap-1.5 text-sm">
                    <MessageSquare className="w-4 h-4 text-[#EA731A]" /> Simulação de Arguição (2,0 pontos)
                  </h3>
                  {(selectedTheme.arguicao_questions || []).map((q: string, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl bg-[#F4F1E8] space-y-2">
                      <div className="text-sm font-semibold text-[#082446]">{idx + 1}. {q}</div>
                      <textarea
                        rows={2}
                        value={arguicaoAnswers[idx] || ""}
                        onChange={(e) => setArguicaoAnswers((prev) => ({ ...prev, [idx]: e.target.value }))}
                        placeholder="Escreva sua resposta estratégica à banca..."
                        className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-[#082446]"
                      />
                    </div>
                  ))}
                </div>

                {/* Ações */}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    disabled={saving}
                    onClick={() => handleSaveRehearsal(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#082446] text-white font-semibold text-sm flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" /> Salvar Ensaio
                  </button>
                  <button
                    disabled={saving}
                    onClick={() => handleSaveRehearsal(true)}
                    className="px-4 py-2.5 rounded-xl bg-[#EA731A] text-white font-semibold text-sm flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Salvar + Estimativa Pedagógica IA
                  </button>
                </div>

                {feedbackMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                    {feedbackMsg}
                  </div>
                )}

                {lastEstimate && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2 text-sm">
                    <div className="flex items-center gap-2 font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4" />
                      ESTIMATIVA PEDAGÓGICA (NÃO É NOTA OFICIAL)
                    </div>
                    <p className="text-xs text-amber-800">{lastEstimate.disclaimer} Evidências observadas: apenas plano de aula escrito, duração registrada e respostas textuais de arguição (não avalia desempenho oral não observado).</p>
                    {lastEstimate.feedback_text && (
                      <div className="text-slate-800 whitespace-pre-wrap pt-1">{lastEstimate.feedback_text}</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
