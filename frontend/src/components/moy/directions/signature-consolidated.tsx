"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileSearch,
  FileText,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Search,
  Upload,
} from "lucide-react";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MoySignatureHeader } from "./signature-header";

/**
 * MOY Signature Consolidada — Etapa 06-C.3
 *
 * Experiência contínua em três momentos:
 * - Momento 1: Identidade e impacto MOY Signature (Proposta C) + novo cabeçalho moy.ia
 * - Momento 2: Fluxo Inteligente MOY (adaptado da Proposta B) + Diferencial Documental
 * - Momento 3: Plano Diário (reutilizado da Proposta A) com soma verificada e origem do assunto
 *
 * Linguagem 100% humana (zero jargões técnicos na experiência destinada ao estudante).
 */

interface TrajectoryStage {
  id: "ontem" | "hoje" | "amanha";
  label: string;
  heading: string;
  description: string;
  highlightX: number;
  highlightY: number;
}

const SIGNATURE_STAGES: readonly TrajectoryStage[] = [
  {
    id: "ontem",
    label: "Ontem",
    heading: "Ontem",
    description: "Muito conteúdo e dúvidas sobre por onde começar.",
    highlightX: 84,
    highlightY: 222,
  },
  {
    id: "hoje",
    label: "Hoje",
    heading: "Hoje",
    description: "Você sabe o que estudar e como aproveitar seu tempo.",
    highlightX: 258,
    highlightY: 148,
  },
  {
    id: "amanha",
    label: "Amanhã",
    heading: "Amanhã",
    description: "Você acompanha sua evolução e se aproxima do seu objetivo.",
    highlightX: 432,
    highlightY: 64,
  },
];

interface SmartFlowStep {
  id: number;
  code: string;
  title: string;
  description: string;
}

const SMART_FLOW_STEPS: readonly SmartFlowStep[] = [
  {
    id: 1,
    code: "ETAPA 01",
    title: "Você envia seu edital.",
    description:
      "A MOY lê o documento e identifica as informações importantes para sua preparação.",
  },
  {
    id: 2,
    code: "ETAPA 02",
    title: "Identificamos os cargos.",
    description: "Conheça os cargos disponíveis no concurso.",
  },
  {
    id: 3,
    code: "ETAPA 03",
    title: "Você escolhe seu cargo.",
    description:
      "Organizamos sua preparação de acordo com o cargo que deseja conquistar.",
  },
  {
    id: 4,
    code: "ETAPA 04",
    title: "Conferimos o conteúdo da prova.",
    description:
      "Identificamos as disciplinas e os assuntos previstos nos documentos oficiais.",
  },
  {
    id: 5,
    code: "ETAPA 05",
    title: "Preparamos seu plano.",
    description:
      "Distribuímos suas atividades de acordo com sua rotina e o conteúdo do concurso.",
  },
  {
    id: 6,
    code: "ETAPA 06",
    title: "Você começa a estudar.",
    description: "Seu próximo passo está organizado. Agora é hora de avançar.",
  },
];

export interface DailyPlanItem {
  id: string;
  discipline: string;
  topic: string;
  activity: string;
  durationMinutes: number;
  nextAction: string;
  originTitle: string;
  originReference: string;
  originExcerpt: string;
}

export const MOY_DAILY_PLAN_ITEMS: readonly DailyPlanItem[] = [
  {
    id: "adm",
    discipline: "Direito Administrativo",
    topic: "Princípios da Administração Pública e poderes administrativos",
    activity: "Leitura guiada + 10 questões comentadas",
    durationMinutes: 35,
    nextAction: "Iniciar bloco de estudo",
    originTitle: "Edital de exemplo — Conhecimentos Específicos",
    originReference: "Item 2.1 · Bloco de Direito Administrativo (página 14)",
    originExcerpt:
      "2.1 Princípios expressos e implícitos da Administração Pública; poderes vinculado, discricionário, hierárquico, disciplinar, regulamentar e de polícia.",
  },
  {
    id: "por",
    discipline: "Língua Portuguesa",
    topic: "Compreensão de textos, coesão e concordância verbal",
    activity: "Revisão orientada + 12 questões aplicadas",
    durationMinutes: 40,
    nextAction: "Praticar questões",
    originTitle: "Edital de exemplo — Conhecimentos Básicos",
    originReference: "Item 1.3 · Língua Portuguesa (página 9)",
    originExcerpt:
      "1.3 Compreensão e interpretação de textos de gêneros variados; mecanismos de coesão textual; concordância verbal e nominal.",
  },
  {
    id: "rlm",
    discipline: "Raciocínio Lógico",
    topic: "Proposições compostas e equivalências lógicas",
    activity: "Exercícios rápidos de fixação",
    durationMinutes: 25,
    nextAction: "Fazer revisão rápida",
    originTitle: "Edital de exemplo — Conhecimentos Básicos",
    originReference: "Item 3.2 · Raciocínio Lógico-Matemático (página 11)",
    originExcerpt:
      "3.2 Estruturas lógicas; lógica de argumentação; equivalências, negações e tabelas-verdade.",
  },
];

export function formatMinutesAsDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}min`;
}

export function getTotalDailyPlanMinutes(items: readonly DailyPlanItem[] = MOY_DAILY_PLAN_ITEMS): number {
  return items.reduce((sum, item) => sum + item.durationMinutes, 0);
}

type ComplementaryDocState =
  | "idle"
  | "searching"
  | "awaiting_file"
  | "received_pending_check";

export function MoySignatureConsolidated({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [stageIdx, setStageIdx] = useState<number>(1);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  // Diferencial documental (Seção 15) — máquina de estados local controlada
  const [showMissingDocPanel, setShowMissingDocPanel] = useState<boolean>(false);
  const [missingDocState, setMissingDocState] = useState<ComplementaryDocState>("idle");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Plano Diário (Seção 16)
  const [selectedOriginId, setSelectedOriginId] = useState<string>(MOY_DAILY_PLAN_ITEMS[0].id);
  const [originVisible, setOriginVisible] = useState<boolean>(false);

  const [notice, setNotice] = useState<string | null>(null);
  const fileInputId = useId();

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setIsPlaying(false);
    };
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    if (!isPlaying || reducedMotion || showMissingDocPanel) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % SMART_FLOW_STEPS.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [isPlaying, reducedMotion, showMissingDocPanel]);

  const navigateToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    }
  };

  const activeStage = SIGNATURE_STAGES[stageIdx];
  const activeStep = SMART_FLOW_STEPS[stepIdx];
  const progressPct = Math.round(((stepIdx + 1) / SMART_FLOW_STEPS.length) * 100);
  const totalMinutes = getTotalDailyPlanMinutes(MOY_DAILY_PLAN_ITEMS);
  const selectedOriginItem =
    MOY_DAILY_PLAN_ITEMS.find((it) => it.id === selectedOriginId) ?? MOY_DAILY_PLAN_ITEMS[0];

  const handleComplementaryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setNotice("Escolha um arquivo em formato PDF para continuar a demonstração.");
      e.target.value = "";
      return;
    }
    // Regra de integridade: receber arquivo NUNCA o valida automaticamente
    setSelectedFileName(file.name);
    setMissingDocState("received_pending_check");
    e.target.value = "";
  };

  return (
    <div
      data-moy-proposal="signature-consolidated"
      data-surface="light"
      className="min-h-screen w-full bg-[var(--moy-ivory)] text-[var(--moy-navy)]"
    >
      <MoySignatureHeader
        onNavigateSection={navigateToSection}
        onNotice={(msg) => setNotice(msg)}
      />

      <main>
        {/* ============================================================
            MOMENTO 1 — IDENTIDADE E IMPACTO MOY SIGNATURE
           ============================================================ */}
        <section
          id="signature-hero"
          aria-labelledby="signature-hero-heading"
          className={`mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 ${
            compact ? "py-6" : "py-10 sm:py-14 lg:py-16"
          }`}
        >
          <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--moy-ivory-50)] shadow-[var(--shadow-sm)] lg:grid-cols-12">
            {/* Metade Editorial em Marfim (7 colunas) */}
            <div className="flex flex-col justify-between gap-7 p-6 sm:p-10 lg:col-span-7 lg:p-12">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--moy-navy)]">
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--moy-orange)]"
                    aria-hidden="true"
                  />
                  <span className="text-[var(--moy-orange-700)]">
                    Supere o ontem. Conquiste o amanhã.
                  </span>
                </div>

                <h1
                  id="signature-hero-heading"
                  className="text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-[var(--moy-navy)] moy-font-display sm:text-5xl"
                >
                  Saiba exatamente o que estudar para o seu concurso.
                </h1>

                <p className="max-w-[48ch] text-base leading-[1.7] text-[var(--color-text-secondary)] sm:text-lg">
                  Transforme seu edital em um plano de estudos personalizado. Organize sua rotina,
                  pratique com inteligência e acompanhe sua evolução.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <MoyButton
                    variant="accent"
                    size="lg"
                    data-surface="orange"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                    onClick={() => navigateToSection("fluxo-inteligente")}
                  >
                    Começar meus estudos
                  </MoyButton>
                  <MoyButton
                    variant="secondary"
                    size="lg"
                    rightIcon={<ArrowDown className="h-4 w-4" />}
                    onClick={() => navigateToSection("fluxo-inteligente")}
                  >
                    Conhecer a plataforma
                  </MoyButton>
                </div>
              </div>

              <div className="border-t border-[var(--color-border)] pt-5 text-xs font-semibold text-[var(--color-text-muted)]">
                <span className="text-[var(--moy-navy)]">A inteligência da sua aprovação.</span>
                {" · "}
                <span>Seu sonho merece um futuro.</span>
              </div>
            </div>

            {/* Metade Assinatura Visual Proprietária em Azul-marinho (5 colunas) */}
            <aside
              data-surface="dark"
              aria-label="Trajetória visual da MOY de Ontem para Amanhã"
              className="flex flex-col justify-between gap-6 bg-[var(--moy-navy)] p-6 text-[var(--moy-ivory)] sm:p-8 lg:col-span-5"
            >
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-[#C7D5E6]">
                <span>Evolução contínua</span>
                <span className="text-[var(--moy-orange)]">Ontem · Hoje · Amanhã</span>
              </div>

              {/* Curvas progressivas proprietárias da MOY Signature */}
              <div className="relative w-full">
                <svg
                  viewBox="0 0 512 288"
                  className="h-auto w-full"
                  role="img"
                  aria-label="Curvas progressivas que mostram a evolução nos estudos de Ontem até Amanhã"
                >
                  <line
                    x1="40"
                    y1="244"
                    x2="472"
                    y2="244"
                    stroke="#F4F1E8"
                    strokeOpacity="0.16"
                    strokeWidth="1"
                  />
                  <line
                    x1="84"
                    y1="36"
                    x2="84"
                    y2="244"
                    stroke="#F4F1E8"
                    strokeOpacity="0.12"
                    strokeDasharray="4 6"
                  />
                  <line
                    x1="258"
                    y1="36"
                    x2="258"
                    y2="244"
                    stroke="#F4F1E8"
                    strokeOpacity="0.12"
                    strokeDasharray="4 6"
                  />
                  <line
                    x1="432"
                    y1="36"
                    x2="432"
                    y2="244"
                    stroke="#F4F1E8"
                    strokeOpacity="0.12"
                    strokeDasharray="4 6"
                  />

                  <path
                    d="M 42 252 C 120 250, 170 212, 258 176 C 330 146, 382 118, 466 96"
                    fill="none"
                    stroke="#F4F1E8"
                    strokeOpacity="0.28"
                    strokeWidth="2"
                  />
                  <path
                    d="M 42 192 C 118 228, 178 184, 258 148 C 336 112, 386 90, 466 64"
                    fill="none"
                    stroke="#F4F1E8"
                    strokeOpacity="0.48"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M 42 238 C 122 234, 176 186, 258 148 C 336 112, 378 82, 432 64"
                    fill="none"
                    stroke="#EA731A"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />

                  {SIGNATURE_STAGES.map((st, idx) => {
                    const isCurrent = idx === stageIdx;
                    return (
                      <g key={st.id}>
                        {isCurrent && (
                          <circle
                            cx={st.highlightX}
                            cy={st.highlightY}
                            r="16"
                            fill="#EA731A"
                            fillOpacity="0.24"
                          />
                        )}
                        <circle
                          cx={st.highlightX}
                          cy={st.highlightY}
                          r={isCurrent ? "8" : "5.5"}
                          fill={isCurrent ? "#EA731A" : "#F4F1E8"}
                          stroke="#082446"
                          strokeWidth="2"
                        />
                        <text
                          x={st.highlightX}
                          y="268"
                          textAnchor="middle"
                          fill={isCurrent ? "#EA731A" : "#C7D5E6"}
                          fontSize="13"
                          fontWeight={isCurrent ? "700" : "500"}
                          fontFamily="Inter, system-ui, sans-serif"
                        >
                          {st.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="space-y-3 border-t border-white/15 pt-4">
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Alternar marcos da trajetória de estudos"
                >
                  {SIGNATURE_STAGES.map((st, idx) => (
                    <button
                      key={st.id}
                      type="button"
                      aria-pressed={idx === stageIdx}
                      onClick={() => setStageIdx(idx)}
                      className={
                        idx === stageIdx
                          ? "min-h-[44px] rounded-full bg-[var(--moy-orange)] px-4 text-xs font-extrabold text-[var(--moy-navy)]"
                          : "min-h-[44px] rounded-full border border-white/25 px-4 text-xs font-semibold text-[var(--moy-ivory)] hover:bg-white/10"
                      }
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div>
                  <div className="text-sm font-bold text-white">{activeStage.heading}</div>
                  <p className="mt-1 text-sm leading-relaxed text-[#D8E2EE]">
                    {activeStage.description}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* ============================================================
            MOMENTO 2 — FLUXO INTELIGENTE MOY (PROPOSTA B ADAPTADA À C)
           ============================================================ */}
        <section
          id="fluxo-inteligente"
          data-surface="dark"
          aria-labelledby="fluxo-inteligente-heading"
          className="scroll-mt-20 bg-[var(--moy-navy)] py-14 text-[var(--moy-ivory)] sm:py-18 lg:py-20"
        >
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
              {/* Coluna narrativa esquerda (5 colunas) */}
              <div className="space-y-5 lg:col-span-5">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--moy-orange)]">
                  <FileSearch className="h-4 w-4" aria-hidden="true" />
                  <span>Fluxo Inteligente MOY</span>
                </div>

                <h2
                  id="fluxo-inteligente-heading"
                  className="text-3xl font-extrabold leading-[1.12] tracking-[-0.025em] text-white moy-font-display sm:text-4xl"
                >
                  Como a MOY prepara seus estudos
                </h2>

                <p className="max-w-[44ch] text-base leading-[1.7] text-[#D8E2EE]">
                  Do edital à sua primeira atividade, veja como a MOY organiza sua preparação.
                </p>

                <p className="inline-block rounded-full border border-white/20 px-3.5 py-1 text-xs font-medium text-[#C7D5E6]">
                  Veja um exemplo.
                </p>

                {/* Controles da demonstração */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMissingDocPanel(false);
                      setIsPlaying((p) => !p);
                    }}
                    aria-label={isPlaying ? "Pausar exemplo" : "Continuar exemplo"}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border border-white/25 bg-white/5 px-4 text-xs font-semibold text-[var(--moy-ivory)] transition-colors hover:bg-white/10"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? "Pausar" : "Continuar"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMissingDocPanel(false);
                      setStepIdx(0);
                      setIsPlaying(!reducedMotion);
                    }}
                    aria-label="Recomeçar exemplo desde a primeira etapa"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border border-white/25 bg-white/5 px-4 text-xs font-semibold text-[var(--moy-ivory)] transition-colors hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Recomeçar</span>
                  </button>
                </div>

                {/* Acionador do Diferencial Documental (Seção 15) */}
                <div className="border-t border-white/15 pt-5">
                  <button
                    type="button"
                    aria-expanded={showMissingDocPanel}
                    onClick={() => {
                      setShowMissingDocPanel((prev) => {
                        const next = !prev;
                        if (next) {
                          setIsPlaying(false);
                          setMissingDocState("idle");
                          setSelectedFileName(null);
                        }
                        return next;
                      });
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-sm)] border border-[var(--moy-orange)]/60 bg-[var(--moy-orange)]/10 px-4 py-2.5 text-left text-sm font-semibold text-[var(--moy-ivory)] transition-colors hover:bg-[var(--moy-orange)]/20"
                  >
                    <HelpCircle
                      className="h-4 w-4 shrink-0 text-[var(--moy-orange)]"
                      aria-hidden="true"
                    />
                    <span>E se o edital não trouxer tudo que preciso estudar?</span>
                  </button>
                </div>
              </div>

              {/* Coluna interativa direita (7 colunas) */}
              <div className="rounded-[var(--radius-lg)] border border-white/15 bg-[#0B2C54] p-5 sm:p-7 lg:col-span-7">
                {showMissingDocPanel ? (
                  /* Painel do Diferencial Documental (Seção 15) */
                  <div
                    data-missing-doc-panel="true"
                    className="space-y-5"
                    role="region"
                    aria-label="Orientação quando o conteúdo da prova está em outro documento"
                  >
                    <div className="inline-flex items-center gap-2 rounded-full bg-[var(--moy-orange)]/20 px-3 py-1 text-xs font-bold text-[var(--moy-orange)]">
                      <span>Atenção ao conteúdo da prova</span>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-xl font-bold text-white moy-font-display">
                        Encontramos seu cargo, mas o conteúdo da prova está em outro documento.
                      </h3>
                      <p className="text-sm leading-relaxed text-[#D8E2EE]">
                        A MOY pode ajudar você a localizar esse documento. Se já estiver com ele,
                        você também poderá enviá-lo.
                      </p>
                    </div>

                    {/* Estado controlado da demonstração local */}
                    {missingDocState === "searching" && (
                      <div
                        role="status"
                        className="rounded-[var(--radius-md)] border border-white/15 bg-[#082446] p-4 text-sm text-[#D8E2EE]"
                      >
                        <p className="font-semibold text-white">
                          Busca orientada pelo documento oficial do concurso
                        </p>
                        <p className="mt-1">
                          Na versão completa da plataforma, a MOY indica exatamente onde baixar o
                          anexo oficial de conteúdos da banca antes de montar seu plano.
                        </p>
                      </div>
                    )}

                    {missingDocState === "received_pending_check" && selectedFileName && (
                      <div
                        role="status"
                        className="rounded-[var(--radius-md)] border border-[var(--moy-orange)]/60 bg-[#082446] p-4 text-sm text-[#D8E2EE]"
                      >
                        <p className="font-semibold text-white">
                          Arquivo recebido para conferência: {selectedFileName}
                        </p>
                        <p className="mt-1">
                          Este arquivo ainda não foi confirmado automaticamente. Antes de gerar seu
                          plano, a MOY confere se o documento corresponde ao cargo escolhido.
                        </p>
                      </div>
                    )}

                    <input
                      id={fileInputId}
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      className="sr-only"
                      onChange={handleComplementaryFileChange}
                    />

                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <MoyButton
                        variant="accent"
                        size="sm"
                        data-surface="orange"
                        leftIcon={<Search className="h-4 w-4" />}
                        onClick={() => setMissingDocState("searching")}
                      >
                        Procurar documento oficial
                      </MoyButton>

                      <button
                        type="button"
                        onClick={() => {
                          setMissingDocState("awaiting_file");
                          fileInputRef.current?.click();
                        }}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border border-white/25 bg-white/5 px-4 text-sm font-semibold text-[var(--moy-ivory)] transition-colors hover:bg-white/10"
                      >
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>Enviar documento</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowMissingDocPanel(false);
                          setMissingDocState("idle");
                        }}
                        className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[#C7D5E6] underline hover:text-white"
                      >
                        Voltar ao exemplo
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Lista interativa das 6 etapas do Fluxo Inteligente MOY */
                  <div>
                    <div className="mb-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs text-[#C7D5E6]">
                        <span className="font-semibold text-white">
                          {activeStep.code} — {activeStep.title}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--moy-orange)]">
                          {progressPct}%
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label="Andamento das etapas de preparação"
                        aria-valuenow={progressPct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-2 w-full overflow-hidden rounded-full bg-white/10"
                      >
                        <div
                          className="h-full rounded-full bg-[var(--moy-orange)] transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    <ol className="space-y-2">
                      {SMART_FLOW_STEPS.map((st, idx) => {
                        const isDone = idx < stepIdx;
                        const isCurrent = idx === stepIdx;
                        return (
                          <li key={st.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setIsPlaying(false);
                                setStepIdx(idx);
                              }}
                              aria-current={isCurrent ? "step" : undefined}
                              className={
                                isCurrent
                                  ? "flex min-h-[48px] w-full items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--moy-orange)] bg-white/10 px-4 py-3 text-left"
                                  : "flex min-h-[44px] w-full items-start gap-3 rounded-[var(--radius-sm)] border border-transparent px-4 py-2.5 text-left transition-colors hover:bg-white/5"
                              }
                            >
                              <span
                                className={
                                  isCurrent
                                    ? "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--moy-orange)] text-xs font-extrabold text-[var(--moy-navy)]"
                                    : isDone
                                    ? "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1F7A4C] text-white"
                                    : "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/25 text-xs text-[#9FB4CE]"
                                }
                                aria-hidden="true"
                              >
                                {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : st.id}
                              </span>
                              <span className="flex-1">
                                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9FB4CE]">
                                  {st.code}
                                </span>
                                <span className="block text-sm font-bold text-white">
                                  {st.title}
                                </span>
                                {isCurrent && (
                                  <span className="mt-1 block text-xs leading-relaxed text-[#D8E2EE]">
                                    {st.description}
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                      <span className="text-xs text-[#C7D5E6]">
                        Veja como isso vira a sua rotina diária de estudos.
                      </span>
                      <button
                        type="button"
                        onClick={() => navigateToSection("plano-diario")}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-[var(--moy-orange)] hover:underline"
                      >
                        <span>Ver exemplo do plano de hoje</span>
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            MOMENTO 3 — PLANO DIÁRIO (REUTILIZADO DA PROPOSTA A)
           ============================================================ */}
        <section
          id="plano-diario"
          data-surface="light"
          aria-labelledby="plano-diario-heading"
          className="scroll-mt-20 mx-auto max-w-[1280px] px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--moy-orange-700)]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Rotina organizada</span>
              </div>
              <h2
                id="plano-diario-heading"
                className="text-3xl font-extrabold tracking-[-0.025em] text-[var(--moy-navy)] moy-font-display sm:text-4xl"
              >
                Seu plano de hoje
              </h2>
              <p className="max-w-[56ch] text-base leading-[1.65] text-[var(--color-text-secondary)]">
                Veja como sua rotina pode ser organizada de acordo com seu concurso e seu tempo
                disponível.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-[var(--color-border-strong)] bg-[var(--moy-ivory-50)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
                Exemplo de plano de estudos.
              </span>
              <div
                data-total-planned-minutes={totalMinutes}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--moy-navy)] px-4 py-1.5 text-xs font-bold text-[var(--moy-ivory)]"
              >
                <Clock className="h-3.5 w-3.5 text-[var(--moy-orange)]" aria-hidden="true" />
                <span>Tempo total planejado: {formatMinutesAsDuration(totalMinutes)}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Lista editorial de atividades do dia (7 colunas) */}
            <div className="space-y-4 lg:col-span-7">
              {MOY_DAILY_PLAN_ITEMS.map((item) => {
                const isSelected = originVisible && selectedOriginId === item.id;
                return (
                  <article
                    key={item.id}
                    data-plan-item={item.id}
                    data-duration-minutes={item.durationMinutes}
                    className={
                      isSelected
                        ? "rounded-[var(--radius-lg)] border-2 border-[var(--moy-navy)] bg-white p-5 shadow-[var(--shadow-sm)] transition-colors"
                        : "rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white p-5 transition-colors hover:border-[var(--color-border-strong)]"
                    }
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--moy-orange-700)]">
                          {item.discipline}
                        </span>
                        <h3 className="mt-1 text-base font-bold text-[var(--moy-navy)] moy-font-display">
                          {item.topic}
                        </h3>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--moy-ivory)] px-3 py-1 text-xs font-bold text-[var(--moy-navy)]">
                        <Clock className="h-3.5 w-3.5 text-[var(--moy-orange-700)]" aria-hidden="true" />
                        {item.durationMinutes} min
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                      {item.activity}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOriginId(item.id);
                          setOriginVisible(true);
                        }}
                        aria-expanded={isSelected}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[var(--moy-navy)] underline decoration-[var(--moy-orange)] underline-offset-4 hover:text-[var(--moy-orange-700)]"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Veja de onde veio este assunto.</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setNotice(
                            `Próxima ação selecionada: ${item.nextAction} em ${item.discipline} (${item.durationMinutes} min).`
                          )
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--moy-ivory)] px-3.5 text-xs font-bold text-[var(--moy-navy)] transition-colors hover:bg-[var(--moy-ivory-200)]"
                      >
                        <span>{item.nextAction}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Painel editorial de origem do assunto (5 colunas) */}
            <aside
              data-origin-panel="true"
              aria-label="Origem do assunto no edital"
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--moy-ivory-50)] p-6 lg:sticky lg:top-24 lg:col-span-5"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--moy-orange-700)]">
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Origem da informação</span>
              </div>

              {originVisible ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <div className="text-base font-bold text-[var(--moy-navy)] moy-font-display">
                      {selectedOriginItem.discipline}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[var(--color-text-muted)]">
                      {selectedOriginItem.originTitle} · {selectedOriginItem.originReference}
                    </p>
                  </div>

                  <blockquote className="border-l-2 border-[var(--moy-orange)] bg-white p-4 text-sm leading-relaxed text-[var(--moy-navy)]">
                    “{selectedOriginItem.originExcerpt}”
                  </blockquote>

                  <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
                    Cada atividade do seu plano diário é ligada diretamente ao trecho do edital do
                    concurso para que você estude apenas o que importa.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-sm font-semibold text-[var(--moy-navy)]">
                    Quer confirmar por que um assunto apareceu no seu dia?
                  </p>
                  <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    Clique em “Veja de onde veio este assunto.” em qualquer atividade ao lado para
                    consultar o trecho correspondente do edital de exemplo.
                  </p>
                </div>
              )}
            </aside>
          </div>
        </section>

        {/* Aviso discreto local (status acessível) */}
        {notice && (
          <div className="mx-auto max-w-[1280px] px-4 pb-10 sm:px-6 lg:px-8">
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border-l-4 border-[var(--moy-orange)] bg-white px-4 py-3 text-sm text-[var(--moy-navy)] shadow-[var(--shadow-sm)]"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="min-h-[44px] px-2 text-xs font-bold underline"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
