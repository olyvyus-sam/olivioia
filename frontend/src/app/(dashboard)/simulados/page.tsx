"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchApi } from "@/lib/api";

interface QuestionData {
  id: string;
  statement: string;
  options: Array<{ letter: string; text: string }>;
  difficulty_level: number;
  discipline: string;
}

interface BoardSimuladoConfig {
  title: string;
  boardName: string;
  badge: string;
  description: string;
  durationMinutes: number;
  questions: QuestionData[];
  correctMap: Record<string, string>;
  feedbackSuccess: string;
  feedbackReview: string;
}

const SIMULADOS_BY_BOARD: Record<string, BoardSimuladoConfig> = {
  LEGALLE: {
    title: "Simulado Geral — Fundação Liberato (Prof. de Sociologia)",
    boardName: "LEGALLE CONCURSOS",
    badge: "Banca Oficial do Certame",
    description: "Ambiente de prova real no padrão Legalle Concursos: assertivas romanas (I, II, III), comandos de veracidade em caixa alta, questões de Sociologia da Educação e Legislação Oficial.",
    durationMinutes: 60,
    questions: [
      {
        id: "q-legalle-1",
        statement: "Analise as assertivas a seguir sobre a teoria da reprodução social e a violência simbólica na perspectiva de Pierre Bourdieu:\n\nI. O sistema de ensino não é neutro; ele atua consagrando o capital cultural das classes dominantes, legitimando as desigualdades sociais de origem sob a aparência de meritocracia individual.\nII. A violência simbólica é uma forma de poder invisível e sutil, que conta com a cumplicidade involuntária e o consentimento tácito dos próprios dominados que a sofrem.\nIII. O habitus consiste em estruturas mentais inatas e biológicas, desprovidas de qualquer relação com a trajetória social ou com a classe de pertencimento do indivíduo.\n\nEstá(ão) CORRETA(S):",
        options: [
          { letter: "A", text: "Apenas I." },
          { letter: "B", text: "Apenas II." },
          { letter: "C", text: "Apenas I e II." },
          { letter: "D", text: "Apenas II e III." },
          { letter: "E", text: "I, II e III." },
        ],
        difficulty_level: 4,
        discipline: "Conhecimentos Específicos: Sociologia",
      },
      {
        id: "q-legalle-2",
        statement: "Considere as assertivas abaixo acerca dos fundamentos da sociologia compreensiva de Max Weber e de sua tipologia das formas de dominação legítima:\n\nI. A ação social é compreendida como toda conduta humana cujo sentido subjetivo visado pelo agente se refere ao comportamento de outros, orientando-se por ele em seu curso.\nII. A dominação legal-racional baseia-se na crença na legalidade das ordens estatuídas e no direito de mando conferido aos detentores da autoridade formal segundo regulamentos escritos.\nIII. A dominação carismática caracteriza-se pela estabilidade institucional e pela transmissão hereditária formal do carisma por meio de ritos burocráticos imutáveis.\n\nEstá(ão) CORRETA(S):",
        options: [
          { letter: "A", text: "Apenas I e II." },
          { letter: "B", text: "Apenas I." },
          { letter: "C", text: "Apenas II e III." },
          { letter: "D", text: "Apenas III." },
          { letter: "E", text: "I, II e III." },
        ],
        difficulty_level: 3,
        discipline: "Conhecimentos Específicos: Sociologia",
      },
      {
        id: "q-legalle-3",
        statement: "Em conformidade com a Constituição Federal de 1988 (Art. 37) e as normas de regência da Fundação Liberato, analise as proposições a seguir e assinale a alternativa CORRETA:",
        options: [
          { letter: "A", text: "A investidura em cargo ou emprego público é dispensada de concurso para funções técnicas no âmbito das fundações estaduais de direito público." },
          { letter: "B", text: "A investidura em cargo ou emprego público depende de aprovação prévia em concurso público de provas ou de provas e títulos, de acordo com a natureza e a complexidade do cargo ou emprego." },
          { letter: "C", text: "A publicidade dos atos administrativos das entidades educacionais públicas pode ser mitigada discricionariamente pelo dirigente para preservar sigilo orçamentário." },
          { letter: "D", text: "A educação pública é facultativa ao Estado no nível médio técnico, dependendo da disponibilidade superavitária de recursos anuais." },
          { letter: "E", text: "O regime jurídico da Consolidação das Leis do Trabalho é expressamente vedado para entidades da administração pública indireta." },
        ],
        difficulty_level: 2,
        discipline: "Legislação e CF/88",
      },
    ],
    correctMap: {
      "q-legalle-1": "C",
      "q-legalle-2": "A",
      "q-legalle-3": "B",
    },
    feedbackSuccess: "Desempenho excelente no perfil LEGALLE CONCURSOS! Seu domínio das assertivas de Sociologia (Bourdieu e Weber) e da literalidade da CF/88 garante alto rendimento no certame da Fundação Liberato.",
    feedbackReview: "Atenção ao padrão Legalle de assertivas romanas: desconfie de generalizações biológicas no conceito de habitus e revise a literalidade do Art. 37 da CF/88.",
  },
  VUNESP: {
    title: "Simulado Geral — Padrão VUNESP",
    boardName: "VUNESP",
    badge: "Literalidade & Prazos",
    description: "Ambiente focado em enunciados objetivos, com apego rigoroso à literalidade da lei, situações hipotéticas e distratores que trocam palavras da norma.",
    durationMinutes: 60,
    questions: [
      {
        id: "q-vunesp-1",
        statement: "Quanto aos atos administrativos, assinale a opção que indica o ato que NÃO admite convalidação pela Administração Pública:",
        options: [
          { letter: "A", text: "Ato praticado com vício de competência relativa não exclusiva." },
          { letter: "B", text: "Ato praticado com vício de forma quando esta não for expressamente exigida por lei como essencial." },
          { letter: "C", text: "Ato praticado com desvio de finalidade ou com motivo juridicamente inexistente." },
          { letter: "D", text: "Ato de autorização expedido sem a juntada temporária de certidão negativa sanada a posteriori." },
          { letter: "E", text: "Ato com mera irregularidade formal que não acarretou prejuízo a terceiros nem ao interesse público." },
        ],
        difficulty_level: 3,
        discipline: "Direito Administrativo",
      },
      {
        id: "q-vunesp-2",
        statement: "O princípio da moralidade administrativa, consagrado no Art. 37 da Constituição da República, impõe que:",
        options: [
          { letter: "A", text: "A conduta do agente público seja pautada na distinção estrita e única entre o que é lícito e ilícito, desconsiderando juízos éticos." },
          { letter: "B", text: "O administrador paute sua atuação na probidade, lealdade e boa-fé, sendo a moralidade requisito de validade de todo ato administrativo." },
          { letter: "C", text: "A publicidade de todos os atos seja suspensa sempre que houver menção à conduta moral de servidores públicos." },
          { letter: "D", text: "Apenas atos que causem dano financeiro direto e mensurável ao erário possam ser invalidados por quebra de moralidade." },
          { letter: "E", text: "A ação popular seja descabida para anular ato lesivo à moralidade administrativa desprovido de dano patrimonial." },
        ],
        difficulty_level: 2,
        discipline: "Direito Constitucional",
      },
      {
        id: "q-vunesp-3",
        statement: "Segundo a disciplina constitucional da estabilidade no serviço público, o servidor público estável só perderá o cargo:",
        options: [
          { letter: "A", text: "Em virtude de sentença judicial transitada em julgado, processo administrativo com ampla defesa ou procedimento de avaliação periódica de desempenho." },
          { letter: "B", text: "Exclusivamente por decisão unânime do Tribunal de Contas respectivo." },
          { letter: "C", text: "Por simples portaria de exoneração da chefia imediata baseada em conveniência e oportunidade." },
          { letter: "D", text: "Em caso de alteração no plano de cargos e salários promovida por decreto regulamentar do Chefe do Executivo." },
          { letter: "E", text: "Apenas se for condenado criminalmente em regime fechado por prazo superior a 4 anos." },
        ],
        difficulty_level: 2,
        discipline: "Direito Constitucional",
      },
    ],
    correctMap: {
      "q-vunesp-1": "C",
      "q-vunesp-2": "B",
      "q-vunesp-3": "A",
    },
    feedbackSuccess: "Parabéns! Seu aproveitamento demonstra excelente fixação da literalidade da lei e dos institutos jurídicos da VUNESP.",
    feedbackReview: "Recomendamos reforçar a revisão em Atos Administrativos e hipóteses de convalidação da VUNESP.",
  },
  CEBRASPE: {
    title: "Simulado Geral — Padrão CEBRASPE",
    boardName: "CEBRASPE",
    badge: "Itens Críticos & Doutrina",
    description: "Itens com análise de assertivas conceituais, pegadinhas sobre termos restritivos ('sempre', 'nunca') e jurisprudência vinculante.",
    durationMinutes: 60,
    questions: [
      {
        id: "q-ceb-1",
        statement: "Em matéria de atos administrativos, o vício de competência pode ser objeto de convalidação quando o ato for praticado por autoridade incompetente, desde que a competência não seja outorgada com exclusividade pela lei e que a decisão não acarrete lesão ao interesse público nem prejuízo a terceiros.",
        options: [
          { letter: "A", text: "Certo" },
          { letter: "B", text: "Errado" },
          { letter: "C", text: "Inaplicável ao Direito Administrativo" },
          { letter: "D", text: "Dependente de autorização judicial" },
          { letter: "E", text: "Exclusivo de atos normativos" },
        ],
        difficulty_level: 4,
        discipline: "Direito Administrativo",
      },
      {
        id: "q-ceb-2",
        statement: "O princípio da moralidade administrativa possui densidade jurídica autônoma, autorizando a invalidação do ato administrativo desprovido de lealdade e boa-fé, ainda que inexista dano financeiro imediato ao erário.",
        options: [
          { letter: "A", text: "Certo" },
          { letter: "B", text: "Errado" },
          { letter: "C", text: "Correto apenas em sede de Ação Direta de Inconstitucionalidade" },
          { letter: "D", text: "Inadmitido pelo STF" },
          { letter: "E", text: "Válido somente na esfera disciplinar" },
        ],
        difficulty_level: 3,
        discipline: "Direito Constitucional",
      },
    ],
    correctMap: {
      "q-ceb-1": "A",
      "q-ceb-2": "A",
    },
    feedbackSuccess: "Excelente discernimento das sutilezas e jurisprudência do Cebraspe!",
    feedbackReview: "Revise os critérios de convalidação e a jurisprudência autônoma da moralidade administrativa.",
  },
};

export default function SimuladosPage() {
  const [selectedBoard, setSelectedBoard] = useState("LEGALLE");
  const [examStarted, setExamStarted] = useState(false);
  const [examFinished, setExamFinished] = useState(false);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(3600);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any | null>(null);

  const activeConfig = SIMULADOS_BY_BOARD[selectedBoard] || SIMULADOS_BY_BOARD.LEGALLE;
  const currentQuestions = activeConfig.questions;

  // Timer regressivo
  useEffect(() => {
    if (!examStarted || examFinished) return;
    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleFinishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [examStarted, examFinished]);

  const handleSelectOption = (questionId: string, letter: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: letter }));
  };

  const handleFinishExam = () => {
    const correctMap = activeConfig.correctMap;
    let correct = 0;
    const breakdown: Record<string, { correct: number; total: number }> = {};

    currentQuestions.forEach((q) => {
      const isRight = answers[q.id] === correctMap[q.id];
      if (isRight) correct++;

      const disc = q.discipline || "Conhecimentos Gerais";
      if (!breakdown[disc]) {
        breakdown[disc] = { correct: 0, total: 0 };
      }
      breakdown[disc].total++;
      if (isRight) breakdown[disc].correct++;
    });

    const total = currentQuestions.length;
    const score = Math.round((correct / total) * 100);

    setResult({
      total_score: score,
      correct_count: correct,
      incorrect_count: total - correct,
      total_questions: total,
      time_spent_seconds: (activeConfig.durationMinutes * 60) - timeLeftSeconds,
      breakdown,
      feedback: score >= 60 ? activeConfig.feedbackSuccess : activeConfig.feedbackReview,
    });

    setExamFinished(true);
  };

  const currentQ = currentQuestions[currentIdx];
  const minutes = Math.floor(timeLeftSeconds / 60);
  const seconds = timeLeftSeconds % 60;
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Tela 1: Apresentação do Simulado e Seleção de Banca */}
      {!examStarted && !examFinished && (
        <Card className="text-center p-8 space-y-6 shadow-md">
          <div className="w-16 h-16 rounded-2xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 flex items-center justify-center mx-auto">
            <Timer className="w-8 h-8" />
          </div>

          <div className="space-y-2 max-w-xl mx-auto">
            <Badge variant="outline" className="text-blue-600 border-blue-300">
              {activeConfig.badge}
            </Badge>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              {activeConfig.title}
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-sm">
              {activeConfig.description}
            </p>
          </div>

          {/* Seletor Nativo de Banca Examinadora */}
          <div className="max-w-md mx-auto p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-blue-600" />
              Selecione a Banca Examinadora do Simulado:
            </label>
            <select
              value={selectedBoard}
              onChange={(e) => {
                setSelectedBoard(e.target.value);
                setAnswers({});
                setCurrentIdx(0);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="LEGALLE">LEGALLE CONCURSOS (Fundação Liberato — Prof. de Sociologia)</option>
              <option value="VUNESP">VUNESP (Literalidade da Lei)</option>
              <option value="CEBRASPE">CEBRASPE (Itens de Análise Crítica e Doutrina)</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-4 max-w-md mx-auto text-center pt-2">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-medium">Questões</span>
              <p className="text-xl font-bold">{currentQuestions.length}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-medium">Tempo Limite</span>
              <p className="text-xl font-bold">{activeConfig.durationMinutes} min</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-medium">Banca</span>
              <p className="text-sm font-bold truncate text-blue-600 dark:text-blue-400">{activeConfig.boardName}</p>
            </div>
          </div>

          <Button size="lg" onClick={() => setExamStarted(true)} className="gap-2 text-base px-8">
            <Play className="w-5 h-5 fill-current" />
            Iniciar Simulado Agora
          </Button>
        </Card>
      )}

      {/* Tela 2: Sessão de Prova Cronometrada */}
      {examStarted && !examFinished && (
        <div className="space-y-6">
          {/* Header com Cronômetro e Progresso */}
          <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm sticky top-20 z-10">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Respondidas:</span>
              <span className="text-sm font-bold text-blue-600">
                {answeredCount} / {currentQuestions.length}
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-base font-extrabold text-slate-800 dark:text-slate-200 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-900 px-4 py-1.5 rounded-lg">
              <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
              <span>
                {minutes.toString().padStart(2, "0")}:{seconds.toString().padStart(2, "0")}
              </span>
            </div>

            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (confirm("Deseja realmente entregar e finalizar seu simulado?")) {
                  handleFinishExam();
                }
              }}
              className="text-xs"
            >
              Entregar Simulado
            </Button>
          </div>

          {/* Grade de Navegação Rápida entre Questões */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {currentQuestions.map((q, idx) => {
              const isAnswered = !!answers[q.id];
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIdx(idx)}
                  className={`w-9 h-9 rounded-lg font-bold text-xs shrink-0 transition-all ${
                    isCurrent
                      ? "bg-blue-600 text-white ring-2 ring-blue-400"
                      : isAnswered
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Card da Questão Atual */}
          <Card className="shadow-md border-slate-200 dark:border-slate-800">
            <CardHeader className="space-y-3 pb-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Questão {currentIdx + 1} de {currentQuestions.length}</span>
                <Badge variant="outline">Nível {currentQ.difficulty_level}</Badge>
              </div>

              <p className="text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                {currentQ.statement}
              </p>
            </CardHeader>

            <CardContent className="space-y-3 pt-2">
              {currentQ.options.map((opt) => {
                const isSelected = answers[currentQ.id] === opt.letter;
                return (
                  <div
                    key={opt.letter}
                    onClick={() => handleSelectOption(currentQ.id, opt.letter)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all flex items-start gap-3 select-none ${
                      isSelected
                        ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 ring-1 ring-blue-500"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                        isSelected
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {opt.letter}
                    </div>
                    <div className="flex-1 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {opt.text}
                    </div>
                  </div>
                );
              })}

              {/* Botões de Navegação Anterior / Próxima */}
              <div className="flex justify-between items-center pt-6 border-t border-slate-100 dark:border-slate-800">
                <Button
                  variant="outline"
                  onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                  disabled={currentIdx === 0}
                  className="gap-1.5 text-xs"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </Button>

                {currentIdx + 1 < currentQuestions.length ? (
                  <Button
                    onClick={() => setCurrentIdx((prev) => Math.min(currentQuestions.length - 1, prev + 1))}
                    className="gap-1.5 text-xs"
                  >
                    Próxima
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button
                    variant="default"
                    onClick={() => {
                      if (confirm("Todas as questões foram visitadas. Deseja finalizar o simulado?")) {
                        handleFinishExam();
                      }
                    }}
                    className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700"
                  >
                    Finalizar Simulado
                    <CheckCircle2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tela 3: Relatório Diagnóstico de Desempenho */}
      {examFinished && result && (
        <Card className="shadow-lg border-slate-200 dark:border-slate-800 p-8 space-y-8">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <Award className="w-8 h-8" />
            </div>
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              Resultado do Simulado
            </h2>
            <p className="text-sm text-slate-500">
              Avaliação de assertividade diagnóstica e tempo de prova
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-medium">Aproveitamento Geral</span>
              <p className="text-3xl font-extrabold text-blue-600 mt-1">{result.total_score}%</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-medium">Acertos / Erros</span>
              <p className="text-2xl font-extrabold text-slate-800 dark:text-slate-200 mt-1">
                <span className="text-emerald-600">{result.correct_count}</span> / <span className="text-red-500">{result.incorrect_count}</span>
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-medium">Tempo Total</span>
              <p className="text-2xl font-extrabold text-slate-800 dark:text-slate-200 mt-1">
                {Math.floor(result.time_spent_seconds / 60)}m {result.time_spent_seconds % 60}s
              </p>
            </div>
          </div>

          {/* Desempenho por Disciplina */}
          <div className="space-y-4">
            <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-600" />
              Desempenho por Disciplina:
            </h3>

            <div className="space-y-3">
              {Object.entries(result.breakdown).map(([disc, stats]: [string, any]) => {
                const pct = Math.round((stats.correct / stats.total) * 100);
                return (
                  <div key={disc} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{disc}</span>
                      <span>{stats.correct} de {stats.total} acertos ({pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${pct >= 70 ? "bg-emerald-500" : "bg-amber-500"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recomendação Pedagógica */}
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs space-y-1">
            <span className="font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-blue-600" />
              Recomendação Adaptativa da IA:
            </span>
            <p className="text-blue-800 dark:text-blue-200 leading-relaxed font-medium">
              {result.feedback}
            </p>
          </div>

          <div className="flex justify-center gap-4 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setExamStarted(false);
                setExamFinished(false);
                setAnswers({});
                setTimeLeftSeconds(3600);
                setCurrentIdx(0);
              }}
              className="gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Refazer Simulado
            </Button>

            <Link href="/questoes">
              <Button className="gap-2">
                Ir para o Caderno de Questões
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
