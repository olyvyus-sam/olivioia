"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Coins,
  FileCheck2,
  FileText,
  GitCompare,
  GraduationCap,
  Layers,
  Plus,
  RefreshCw,
  Sparkles,
  UploadCloud,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { fetchApi, getCsrfHeaders } from "@/lib/api";
import { formatDateBR, slugifyExamTitle } from "@/lib/utils";
import { subscriberStyles } from "@/components/subscriber";

interface ExamDetail {
  id: string;
  title: string;
  organization: string;
  year: number;
  state: string;
  notices: Array<{
    id: string;
    notice_number: string;
    version_sequence: number;
    is_rectification: boolean;
    test_date?: string;
    parsed_metadata: any;
    positions: Array<{
      id: string;
      title: string;
      education_level: string;
      requirements: string;
      salary_raw: string;
      vacancies_direct: number;
      vacancies_cr: boolean;
      stages: string[];
    }>;
    disciplines: Array<{
      id: string;
      name: string;
      weight: number;
      topics: Array<{
        id: string;
        title: string;
      }>;
    }>;
  }>;
}

interface DiffResult {
  has_changes: boolean;
  total_changes: number;
  changes: Array<{
    field: string;
    category: string;
    old_value: string;
    new_value: string;
    description: string;
  }>;
  original_version: string;
  rectification_version: string;
}

export default function ExamDetailPage() {
  const params = useParams();
  const examId = params?.id as string;

  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"cargos" | "verticalizado" | "retificacoes">("verticalizado");
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);
  const [expandedDisciplines, setExpandedDisciplines] = useState<Record<string, boolean>>({});
  const [checkedTopics, setCheckedTopics] = useState<Record<string, boolean>>({});

  // Upload de Edital / Retificação
  const [uploadNoticeOpen, setUploadNoticeOpen] = useState(false);
  const [noticeNumber, setNoticeNumber] = useState("");
  const [isRectification, setIsRectification] = useState(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const loadExamDetail = async () => {
    try {
      setLoading(true);
      const data = await fetchApi<ExamDetail>(`/exams/${encodeURIComponent(examId)}`);
      setExam(data);
      const friendlySlug = slugifyExamTitle(data.title, data.id);
      if (typeof window !== "undefined" && friendlySlug && examId !== friendlySlug) {
        window.history.replaceState(null, "", `/concursos/${friendlySlug}`);
      }
      const hasNotices = Array.isArray(data.notices) && data.notices.length > 0;
      if (!hasNotices) {
        setUploadNoticeOpen(true);
        setIsRectification(false);
        setNoticeNumber(`01/${data.year || new Date().getFullYear()}`);
      } else {
        setIsRectification(true);
        setNoticeNumber(`Retificação ${data.notices.length}/${data.year || new Date().getFullYear()}`);
      }
      // Expande todas as disciplinas por padrão
      const expMap: Record<string, boolean> = {};
      const latestNotice = data.notices[data.notices.length - 1];
      latestNotice?.disciplines.forEach((d) => {
        expMap[d.id] = true;
      });
      setExpandedDisciplines(expMap);
    } catch {
      // Mock de demonstração pedagógica se o ID for demo ou backend offline
      setExam({
        id: examId,
        title: "TJ-SP — Escrevente Técnico Judiciário",
        organization: "Tribunal de Justiça do Estado de São Paulo",
        year: 2026,
        state: "SP",
        notices: [
          {
            id: "notice-v1",
            notice_number: "Edital 01/2026",
            version_sequence: 1,
            is_rectification: false,
            test_date: "15/09/2026",
            parsed_metadata: {
              registration_start: "10/06/2026",
              registration_end: "12/07/2026",
              test_date: "15/09/2026",
              exam_board: "VUNESP",
            },
            positions: [
              {
                id: "pos-1",
                title: "Escrevente Técnico Judiciário",
                education_level: "Ensino Médio Completo",
                requirements: "Certificado de conclusão de Ensino Médio ou equivalente reconhecido pelo MEC.",
                salary_raw: "R$ 6.043,54 + Benefícios",
                vacancies_direct: 300,
                vacancies_cr: true,
                stages: ["Prova Objetiva", "Prova Prática de Formatação e Digitação"],
              },
            ],
            disciplines: [
              {
                id: "disc-1",
                name: "Língua Portuguesa",
                weight: 2.0,
                topics: [
                  { id: "t-1", title: "Compreensão e interpretação de texto" },
                  { id: "t-2", title: "Ortografia oficial e acentuação" },
                  { id: "t-3", title: "Crase e regência verbal/nominal" },
                  { id: "t-4", title: "Concordância verbal e nominal" },
                ],
              },
              {
                id: "disc-2",
                name: "Direito Constitucional",
                weight: 2.0,
                topics: [
                  { id: "t-5", title: "Art. 5º — Direitos e Deveres Individuais e Coletivos" },
                  { id: "t-6", title: "Art. 37 a 41 — Princípios da Administração Pública" },
                  { id: "t-7", title: "Poder Judiciário e Disposições Gerais" },
                ],
              },
              {
                id: "disc-3",
                name: "Direito Processual Civil",
                weight: 1.5,
                topics: [
                  { id: "t-8", title: "Dos Atos Processuais e dos Prazos" },
                  { id: "t-9", title: "Da Citação e da Intimação" },
                ],
              },
            ],
          },
          {
            id: "notice-v2",
            notice_number: "Retificação 01/2026",
            version_sequence: 2,
            is_rectification: true,
            test_date: "22/09/2026",
            parsed_metadata: {
              registration_start: "10/06/2026",
              registration_end: "19/07/2026",
              test_date: "22/09/2026",
              exam_board: "VUNESP",
            },
            positions: [
              {
                id: "pos-1",
                title: "Escrevente Técnico Judiciário",
                education_level: "Ensino Médio Completo",
                requirements: "Certificado de conclusão de Ensino Médio ou equivalente reconhecido pelo MEC.",
                salary_raw: "R$ 6.043,54 + Benefícios",
                vacancies_direct: 350,
                vacancies_cr: true,
                stages: ["Prova Objetiva", "Prova Prática de Formatação e Digitação"],
              },
            ],
            disciplines: [
              {
                id: "disc-1",
                name: "Língua Portuguesa",
                weight: 2.0,
                topics: [
                  { id: "t-1", title: "Compreensão e interpretação de texto" },
                  { id: "t-2", title: "Ortografia oficial e acentuação" },
                  { id: "t-3", title: "Crase e regência verbal/nominal" },
                  { id: "t-4", title: "Concordância verbal e nominal" },
                ],
              },
              {
                id: "disc-2",
                name: "Direito Constitucional",
                weight: 2.0,
                topics: [
                  { id: "t-5", title: "Art. 5º — Direitos e Deveres Individuais e Coletivos" },
                  { id: "t-6", title: "Art. 37 a 41 — Princípios da Administração Pública" },
                  { id: "t-7", title: "Poder Judiciário e Disposições Gerais" },
                ],
              },
              {
                id: "disc-4",
                name: "Direito Digital e Proteção de Dados (LGPD)",
                weight: 1.0,
                topics: [
                  { id: "t-10", title: "Lei 13.709/2018 — Princípios e Tratamento de Dados" },
                ],
              },
            ],
          },
        ],
      });
      setExpandedDisciplines({ "disc-1": true, "disc-2": true, "disc-3": true, "disc-4": true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExamDetail();
  }, [examId]);

  const toggleDiscipline = (discId: string) => {
    setExpandedDisciplines((prev) => ({ ...prev, [discId]: !prev[discId] }));
  };

  const toggleTopicCheck = (topicId: string) => {
    setCheckedTopics((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  };

  const handleCompareVersions = async (noticeId: string, otherNoticeId: string) => {
    setDiffLoading(true);
    try {
      const targetExamId = exam?.id || examId;
      const diff = await fetchApi<DiffResult>(
        `/exams/${targetExamId}/notices/${noticeId}/diff/${otherNoticeId}`
      );
      setDiffResult(diff);
      setActiveTab("retificacoes");
    } catch {
      // Mock diff pedagógico caso offline
      setDiffResult({
        has_changes: true,
        total_changes: 3,
        original_version: "Edital 01/2026",
        rectification_version: "Retificação 01/2026",
        changes: [
          {
            field: "Data da Prova",
            category: "CRÍTICO",
            old_value: "15/09/2026",
            new_value: "22/09/2026",
            description: "A data da prova foi adiada em 7 dias.",
          },
          {
            field: "Término das Inscrições",
            category: "IMPORTANTE",
            old_value: "12/07/2026",
            new_value: "19/07/2026",
            description: "Prazo de pagamento e inscrição prorrogado por 1 semana.",
          },
          {
            field: "Disciplina Adicionada: Direito Digital e Proteção de Dados (LGPD)",
            category: "CONTEÚDO",
            old_value: "Não constava",
            new_value: "Peso 1.0",
            description: "Inclusão da Lei 13.709/2018 no conteúdo programático das provas.",
          },
        ],
      });
      setActiveTab("retificacoes");
    } finally {
      setDiffLoading(false);
    }
  };

  const handleUploadNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToUpload) {
      setUploadError("Selecione o arquivo PDF do edital antes de enviar.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const formData = new FormData();
      formData.append("file", fileToUpload);
      formData.append("notice_number", noticeNumber.trim() || `01/${exam?.year || new Date().getFullYear()}`);
      formData.append("is_rectification", String(isRectification));

      const token =
        typeof window !== "undefined" ? null : null;
      const targetExamId = exam?.id || examId;
      const resp = await fetch(`/api/v1/exams/${targetExamId}/notices/upload`, {
        method: "POST",
        credentials: "include",
        headers: {
          ...getCsrfHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });

      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        throw new Error(
          data?.detail || "Não foi possível importar o edital. Verifique o arquivo e tente novamente."
        );
      }

      setUploadSuccess("Edital importado e analisado com sucesso! As disciplinas e tópicos foram organizados abaixo.");
      setFileToUpload(null);
      setUploadNoticeOpen(false);
      await loadExamDetail();
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : "Não foi possível importar o edital. Tente novamente."
      );
    } finally {
      setUploading(false);
    }
  };

  if (loading || !exam) {
    return <div className="py-20 text-center text-[#082446]/75">Carregando dados do concurso...</div>;
  }

  const hasNotices = exam.notices.length > 0;
  const latestNotice = hasNotices ? exam.notices[exam.notices.length - 1] : undefined;
  const totalTopics = latestNotice?.disciplines.reduce((acc, d) => acc + d.topics.length, 0) || 0;
  const completedTopicsCount = Object.values(checkedTopics).filter(Boolean).length;
  const progressPercent = totalTopics > 0 ? Math.round((completedTopicsCount / totalTopics) * 100) : 0;

  return (
    <div className={`${subscriberStyles.workspace} space-y-6 max-w-[1440px] mx-auto pb-10`}>
      {/* Botão Voltar */}
      <Link href="/concursos/disponiveis" className="inline-flex items-center gap-2 text-xs font-semibold text-[#082446]/75 hover:text-[#082446] transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Voltar para Concursos Disponíveis
      </Link>

      {/* Banner Principal do Concurso — Padrão Moy IA (Navy & Gold) */}
      <div className="bg-white text-[#082446] border border-[#082446]/10 rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(8,36,70,0.04)] space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-[#EA731A] border-[#EA731A]/25 bg-[#EA731A]/10">
                {exam.organization}
              </Badge>
              {latestNotice?.parsed_metadata?.exam_board && (
                <Badge variant="secondary" className="bg-white/10 text-[#082446] border border-white/15">
                  Banca: {latestNotice.parsed_metadata.exam_board}
                </Badge>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#082446]">{exam.title}</h1>
            <p className="text-[#082446]/68 text-xs">
              {latestNotice
                ? `Última versão ativa: ${latestNotice.notice_number} • Data da Prova: ${latestNotice.test_date ? formatDateBR(latestNotice.test_date) : "A definir"}`
                : "Nenhum edital PDF importado ainda — envie o PDF abaixo para extrair disciplinas, cargos e tópicos automaticamente."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                setUploadNoticeOpen((prev) => !prev);
              }}
              className="btn btn-gold text-navy fw-bold d-inline-flex align-items-center gap-2 px-4 py-2 rounded-3 shadow-sm"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{hasNotices ? "Enviar Retificação / Novo Edital" : "Importar Edital PDF"}</span>
            </button>
            <Link
              href="/tutor"
              className="btn btn-forest text-cream border border-[#EA731A]/25 d-inline-flex align-items-center gap-2 px-3.5 py-2 rounded-3 small fw-semibold"
            >
              <Sparkles className="w-4 h-4 text-[#EA731A]" />
              <span>Estudar com Tutor IA</span>
            </Link>
          </div>
        </div>

        {/* Barra de Progresso do Conteúdo Programático */}
        <div className="bg-navy-deep rounded-xl p-4 border border-[#EA731A]/30 space-y-2">
          <div className="flex justify-between text-xs font-medium text-white/90">
            <span>Progresso no Edital Verticalizado</span>
            <span className="text-[#EA731A] font-bold">{completedTopicsCount} de {totalTopics} tópicos concluídos ({progressPercent}%)</span>
          </div>
          <div className="w-full bg-white/15 h-2.5 rounded-full overflow-hidden">
            <div className="bg-[#1CA45D] h-full rounded-full transition-all duration-300" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      </div>

      {/* Feedback de sucesso */}
      {uploadSuccess && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-[#1CA45D]/40 text-[#082446] text-sm font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#1CA45D] shrink-0" />
            <span>{uploadSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadSuccess(null)}
            className="text-xs font-bold underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Card Funcional de Importação de Edital PDF */}
      {uploadNoticeOpen && (
        <Card className="border-2 border-[#EA731A] bg-[#F4F1E8]/50 dark:bg-slate-900 shadow-md rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-[#082446] dark:text-[#082446] flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-[#A9853F]" />
              {hasNotices ? "Enviar Nova Versão ou Retificação do Edital" : "Importar Edital PDF deste Concurso"}
            </CardTitle>
            <CardDescription className="text-slate-600 dark:text-slate-300">
              Envie o arquivo PDF oficial do edital para extrair automaticamente os cargos, disciplinas, pesos e o conteúdo programático verticalizado.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUploadNotice} className="space-y-4">
              {uploadError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-[#082446] dark:text-slate-200">
                    Número / Identificação do Edital
                  </label>
                  <Input
                    type="text"
                    required
                    value={noticeNumber}
                    onChange={(e) => setNoticeNumber(e.target.value)}
                    placeholder={`Ex: 01/${exam.year || 2026}`}
                    className="bg-white border-slate-300"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-[#082446] dark:text-slate-200">
                    Arquivo do Edital (PDF ou TXT)
                  </label>
                  <Input
                    type="file"
                    required
                    accept=".pdf,.txt"
                    onChange={(e) => setFileToUpload(e.target.files?.[0] || null)}
                    className="bg-white border-slate-300"
                  />
                </div>
              </div>

              {hasNotices && (
                <label className="inline-flex items-center gap-2 text-sm text-[#082446] dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRectification}
                    onChange={(e) => setIsRectification(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 accent-[#082446]"
                  />
                  <span>Este arquivo é uma retificação de um edital anterior</span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={uploading || !fileToUpload}
                  className="btn btn-navy text-[#EA731A] fw-bold d-inline-flex align-items-center gap-2 px-4 py-2 rounded-3 shadow-sm disabled:opacity-50"
                >
                  {uploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Analisando edital...</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" />
                      <span>Enviar e Analisar Edital</span>
                    </>
                  )}
                </button>

                {hasNotices && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setUploadNoticeOpen(false)}
                    disabled={uploading}
                  >
                    Cancelar
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Navegação por Abas */}
      <div className="flex flex-wrap border-b border-slate-200 dark:border-slate-800 gap-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab("verticalizado")}
          className={`pb-3 transition-colors flex items-center gap-2 ${
            activeTab === "verticalizado"
              ? "border-b-2 border-[#EA731A] text-[#082446] dark:text-[#EA731A] font-bold"
              : "text-[#082446]/75 hover:text-[#082446]"
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          Conteúdo Programático Verticalizado
        </button>

        <button
          onClick={() => setActiveTab("cargos")}
          className={`pb-3 transition-colors flex items-center gap-2 ${
            activeTab === "cargos"
              ? "border-b-2 border-[#EA731A] text-[#082446] dark:text-[#EA731A] font-bold"
              : "text-[#082446]/75 hover:text-[#082446]"
          }`}
        >
          <Users className="w-4 h-4" />
          Cargos, Vagas e Requisitos ({latestNotice?.positions.length || 0})
        </button>

        <button
          onClick={() => setActiveTab("retificacoes")}
          className={`pb-3 transition-colors flex items-center gap-2 ${
            activeTab === "retificacoes"
              ? "border-b-2 border-[#EA731A] text-[#082446] dark:text-[#EA731A] font-bold"
              : "text-[#082446]/75 hover:text-[#082446]"
          }`}
        >
          <GitCompare className="w-4 h-4" />
          Histórico de Editais & Retificações ({exam.notices.length})
        </button>
      </div>

      {/* ABA 1: CONTEÚDO VERTICALIZADO */}
      {activeTab === "verticalizado" && (
        <div className="space-y-6">
          {!latestNotice || latestNotice.disciplines.length === 0 ? (
            <Card className="p-8 text-center space-y-3 border-dashed border-[#EA731A]">
              <FileText className="w-10 h-10 text-[#A9853F] mx-auto" />
              <h3 className="text-base font-bold text-[#082446] dark:text-slate-200">
                Nenhum conteúdo programático importado ainda
              </h3>
              <p className="text-sm text-[#082446]/75 max-w-md mx-auto">
                Envie o PDF do edital no formulário acima para gerar automaticamente a lista de disciplinas e tópicos deste concurso.
              </p>
              {!uploadNoticeOpen && (
                <button
                  type="button"
                  onClick={() => setUploadNoticeOpen(true)}
                  className="btn btn-gold text-navy fw-bold d-inline-flex align-items-center gap-2 px-4 py-2 rounded-3"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>Importar Edital PDF</span>
                </button>
              )}
            </Card>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-[#082446]/75">
                  Assinale os tópicos conforme for avançando nas leituras e resolução de questões.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const allExp = Object.values(expandedDisciplines).every(Boolean);
                    const nextState: Record<string, boolean> = {};
                    latestNotice?.disciplines.forEach((d) => (nextState[d.id] = !allExp));
                    setExpandedDisciplines(nextState);
                  }}
                >
                  Expandir / Recolher Todas
                </Button>
              </div>

              <div className="space-y-4">
                {latestNotice.disciplines.map((disc) => (
                  <Card key={disc.id} className="border-slate-200 dark:border-slate-800">
                    <div
                      onClick={() => toggleDiscipline(disc.id)}
                      className="p-5 flex items-center justify-between cursor-pointer select-none hover:bg-[#F4F1E8]/40 dark:hover:bg-slate-950/50 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {expandedDisciplines[disc.id] ? (
                          <ChevronDown className="w-5 h-5 text-[#A9853F]" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-slate-400" />
                        )}
                        <div>
                          <h3 className="font-bold text-base text-[#082446] dark:text-slate-100">
                            {disc.name}
                          </h3>
                          <p className="text-xs text-[#082446]/75 mt-0.5">
                            Peso: {disc.weight} • {disc.topics.length} Tópicos
                          </p>
                        </div>
                      </div>

                      <Badge variant="secondary" className="bg-[#F4F1E8] text-[#082446] border border-[#EA731A]/50">
                        {disc.topics.filter((t) => checkedTopics[t.id]).length} / {disc.topics.length} dominados
                      </Badge>
                    </div>

                    {expandedDisciplines[disc.id] && (
                      <CardContent className="pt-0 pb-5 px-6 border-t border-slate-100 dark:border-slate-800/60 divide-y divide-slate-100 dark:divide-slate-800/40">
                        {disc.topics.map((t) => {
                          const isDone = !!checkedTopics[t.id];
                          return (
                            <div key={t.id} className="py-2.5 flex items-center justify-between gap-4">
                              <label className="flex items-center gap-3 cursor-pointer text-sm">
                                <input
                                  type="checkbox"
                                  checked={isDone}
                                  onChange={() => toggleTopicCheck(t.id)}
                                  className="w-4 h-4 rounded accent-[#082446] border-slate-300"
                                />
                                <span className={isDone ? "line-through text-slate-400" : "text-slate-700 dark:text-slate-300"}>
                                  {t.title}
                                </span>
                              </label>

                              <Link href={`/tutor`}>
                                <Button variant="ghost" size="sm" className="h-7 text-xs text-[#082446] hover:text-[#082446] gap-1">
                                  <Sparkles className="w-3 h-3 text-[#A9853F]" />
                                  Estudar
                                </Button>
                              </Link>
                            </div>
                          );
                        })}
                      </CardContent>
                    )}
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ABA 2: CARGOS E REQUISITOS */}
      {activeTab === "cargos" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {latestNotice?.positions.map((pos) => (
            <Card key={pos.id} className="space-y-4">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg font-bold">{pos.title}</CardTitle>
                  <Badge variant="success">
                    {pos.vacancies_direct} Vagas {pos.vacancies_cr ? "+ CR" : ""}
                  </Badge>
                </div>
                <CardDescription>Escolaridade: {pos.education_level}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs leading-relaxed">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Remuneração:</span>
                  <p className="text-sm font-bold text-emerald-600">{pos.salary_raw}</p>
                </div>

                <div className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Requisitos do Cargo:</span>
                  <p className="text-slate-700 dark:text-slate-300">{pos.requirements}</p>
                </div>

                <div className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Etapas do Concurso:</span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-700 dark:text-slate-300">
                    {pos.stages.map((st, i) => (
                      <li key={i}>{st}</li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ABA 3: HISTÓRICO DE EDITAIS & RETIFICAÇÕES (DIFF VIEWER) */}
      {activeTab === "retificacoes" && (
        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <GitCompare className="w-5 h-5 text-[#A9853F]" />
                Histórico de Versões do Edital
              </CardTitle>
              <CardDescription>
                Compare as alterações entre versões para saber o que mudou em datas, conteúdo ou vagas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {exam.notices.map((n, idx) => (
                  <div key={n.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                        {n.notice_number} (Versão {n.version_sequence})
                      </p>
                      <p className="text-xs text-[#082446]/75">
                        {n.is_rectification ? "Edital Retificador" : "Edital de Abertura Original"}
                      </p>
                    </div>

                    {idx > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCompareVersions(exam.notices[idx - 1].id, n.id)}
                        disabled={diffLoading}
                        className="gap-1.5 text-xs"
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        Comparar com Versão Anterior
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Exibição do Diff Estruturado de Retificação */}
          {diffResult && (
            <Card className="border-amber-200 dark:border-amber-900/50 bg-amber-50/20 dark:bg-amber-950/10">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                    <CardTitle className="text-base font-bold text-amber-900 dark:text-amber-200">
                      Alterações Detectadas: {diffResult.rectification_version}
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="border-amber-300 text-amber-800 dark:text-amber-300">
                    {diffResult.total_changes} Modificações
                  </Badge>
                </div>
                <CardDescription>
                  Comparativo automatizado em relação ao {diffResult.original_version}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {diffResult.changes.map((ch, i) => (
                  <div key={i} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {ch.field}
                      </span>
                      <Badge
                        variant={ch.category === "CRÍTICO" ? "default" : "secondary"}
                        className={ch.category === "CRÍTICO" ? "bg-red-600 text-white" : ""}
                      >
                        {ch.category}
                      </Badge>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                      {ch.description}
                    </p>

                    <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                      <div className="p-2.5 rounded bg-red-50 text-red-700 border border-red-100">
                        <span className="font-semibold block text-[10px] uppercase">Antes:</span>
                        {ch.old_value}
                      </div>
                      <div className="p-2.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                        <span className="font-semibold block text-[10px] uppercase">Retificado:</span>
                        {ch.new_value}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
