"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { MoyLabHeader } from "./lab-header";
import { MOY_LAB_COPY } from "./lab-shared";
import "./lab-styles.css";

/**
 * PROPOSTA E — MOY SIGNATURE MOTION (Seção 13)
 *
 * Referências conceituais: Linear, Framer e Vercel.
 * - Demonstração visual interativa em 5 momentos orientados ao produto:
 *   1. O estudante apresenta seu edital.
 *   2. A MOY identifica o cargo.
 *   3. O conteúdo da prova é organizado.
 *   4. O plano diário é apresentado.
 *   5. O estudante começa a estudar.
 * - Cabeçalho flutuante discreto em Marfim MOY.
 * - Camadas com profundidade controlada e micro-resposta sutil ao ponteiro
 *   (desativada automaticamente sob prefers-reduced-motion).
 * - Pausa automática quando a aba sai de foco (visibilitychange) ou reduced-motion está ativo.
 * - Zero campos de envio de arquivo ou coleta de dados pessoais (NC-06C3-02).
 */

interface MotionMoment {
  step: number;
  label: string;
  headline: string;
  summary: string;
  previewBadge: string;
  previewTitle: string;
  previewLines: readonly string[];
  icon: "file" | "compass" | "book" | "calendar" | "sparkles";
}

const MOTION_MOMENTS: readonly MotionMoment[] = [
  {
    step: 1,
    label: "Edital",
    headline: "O estudante apresenta seu edital.",
    summary: "A MOY lê o documento do seu concurso e separa o que realmente importa para a prova.",
    previewBadge: "Passo 1 de 5",
    previewTitle: "Leitura organizada do edital",
    previewLines: [
      "Identificação da banca e estrutura das provas",
      "Separação dos conhecimentos básicos e específicos",
    ],
    icon: "file",
  },
  {
    step: 2,
    label: "Cargo",
    headline: "A MOY identifica o cargo.",
    summary: "Você escolhe o cargo que deseja conquistar e todo o estudo passa a seguir esse objetivo.",
    previewBadge: "Passo 2 de 5",
    previewTitle: "Escolha do seu cargo",
    previewLines: [
      "Lista clara dos cargos previstos no concurso",
      "Seleção direta sem precisar filtrar páginas manualmente",
    ],
    icon: "compass",
  },
  {
    step: 3,
    label: "Conteúdo",
    headline: "O conteúdo da prova é organizado.",
    summary: "Disciplinas e assuntos aparecem em ordem clara, ligados ao que o concurso cobra.",
    previewBadge: "Passo 3 de 5",
    previewTitle: "Disciplinas e assuntos em ordem",
    previewLines: [
      "Direito Administrativo · Princípios e poderes",
      "Língua Portuguesa · Interpretação e concordância",
    ],
    icon: "book",
  },
  {
    step: 4,
    label: "Plano diário",
    headline: "O plano diário é apresentado.",
    summary: "Sua rotina é distribuída conforme o tempo que você realmente tem disponível no dia.",
    previewBadge: "Passo 4 de 5",
    previewTitle: "Seu roteiro de hoje",
    previewLines: [
      "Bloco 1 · Leitura guiada e questões comentadas",
      "Bloco 2 · Revisão orientada de fixação",
    ],
    icon: "calendar",
  },
  {
    step: 5,
    label: "Estudo",
    headline: "O estudante começa a estudar.",
    summary: "Você avança com clareza, pratica com foco e acompanha sua evolução a cada dia.",
    previewBadge: "Passo 5 de 5",
    previewTitle: "Evolução contínua",
    previewLines: [
      "Próxima atividade sempre pronta para começar",
      "Acompanhamento visual do seu progresso",
    ],
    icon: "sparkles",
  },
];

function MomentIcon({ icon }: { icon: MotionMoment["icon"] }) {
  const cls = "h-5 w-5 text-[#082446]";
  if (icon === "file") return <FileText className={cls} aria-hidden="true" />;
  if (icon === "compass") return <Compass className={cls} aria-hidden="true" />;
  if (icon === "book") return <BookOpen className={cls} aria-hidden="true" />;
  if (icon === "calendar") return <CalendarCheck2 className={cls} aria-hidden="true" />;
  return <Sparkles className={cls} aria-hidden="true" />;
}

export function MoyProposalEMotion() {
  const [idx, setIdx] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setIsPlaying(false);
        setTilt({ x: 0, y: 0 });
      }
    };
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    if (!isPlaying || reducedMotion) return;
    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      setIdx((prev) => (prev + 1) % MOTION_MOMENTS.length);
    };
    const timer = window.setInterval(tick, 3200);
    return () => window.clearInterval(timer);
  }, [isPlaying, reducedMotion]);

  const current = MOTION_MOMENTS[idx];
  const progressPct = Math.round(((idx + 1) / MOTION_MOMENTS.length) * 100);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * -6;
    setTilt({ x: nx, y: ny });
  };

  return (
    <div
      data-moy-lab-proposal="e"
      data-surface="light"
      className="moy-lab-root min-h-[min(100svh,960px)] w-full bg-[#F4F1E8] text-[#082446]"
    >
      <MoyLabHeader
        variant="floating"
        onNotice={setNotice}
        onPrimaryAction={() =>
          setNotice("Começar grátis — em breve você poderá experimentar a MOY por 7 dias.")
        }
      />

      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8 lg:pt-14">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Coluna narrativa concisa (5 colunas) */}
          <div className="moy-lab-rise space-y-6 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D7CFC0] bg-[#FAF8F2] px-3.5 py-1.5 text-xs font-bold text-[#082446]">
              <span className="h-2 w-2 rounded-full bg-[#EA731A]" aria-hidden="true" />
              <span>{MOY_LAB_COPY.signature}</span>
            </div>

            <h1
              id="lab-hero-heading"
              className="moy-lab-title-motion moy-lab-balance font-extrabold text-[#082446] moy-font-display"
            >
              {MOY_LAB_COPY.headline}
            </h1>

            <p className="moy-lab-pretty text-base leading-[1.68] text-[#354962]">
              {MOY_LAB_COPY.description}
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() =>
                  setNotice("Começar meus estudos — ação principal preparada para a versão completa.")
                }
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#EA731A] px-6 text-sm font-extrabold text-[#082446] shadow-[0_6px_20px_rgba(234,115,26,0.28)] transition-transform duration-150 hover:translate-y-[-1px]"
              >
                <span>{MOY_LAB_COPY.primaryCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setIdx(0);
                  setNotice("Entenda como a MOY organiza seus estudos acompanhando os 5 momentos ao lado.");
                }}
                className="inline-flex min-h-[50px] items-center justify-center rounded-xl border border-[#082446]/25 bg-[#FAF8F2] px-5 text-sm font-semibold text-[#082446] transition-colors hover:border-[#082446]"
              >
                {MOY_LAB_COPY.secondaryCta}
              </button>
            </div>

            <p className="text-xs font-semibold text-[#43556B]">
              {MOY_LAB_COPY.verifiedTrialNote} · Veja como funciona em 5 passos.
            </p>
          </div>

          {/* Palco Interativo de Produto com profundidade em camadas (7 colunas) */}
          <section
            aria-label="Demonstração visual interativa da jornada MOY em 5 momentos"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setTilt({ x: 0, y: 0 })}
            className="lg:col-span-7"
          >
            <div
              data-surface="dark"
              className="relative overflow-hidden rounded-3xl border border-[#082446]/15 bg-[#082446] p-5 text-[#F4F1E8] shadow-[0_24px_60px_rgba(8,36,70,0.18)] sm:p-7"
              style={{
                transform: reducedMotion
                  ? undefined
                  : `perspective(1200px) rotateX(${tilt.y.toFixed(2)}deg) rotateY(${tilt.x.toFixed(2)}deg)`,
                transition: "transform 220ms ease-out",
              }}
            >
              {/* Barra superior do palco */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#C7D5E6]">
                  <span className="h-2 w-2 rounded-full bg-[#EA731A]" aria-hidden="true" />
                  <span>Veja um exemplo</span>
                </div>

                {/* Controles consistentes com prefers-reduced-motion (NC-06C3-01) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Etapa anterior"
                    onClick={() => {
                      setIsPlaying(false);
                      setIdx((p) => (p - 1 + MOTION_MOMENTS.length) % MOTION_MOMENTS.length);
                    }}
                    className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/20 text-[#F4F1E8] hover:bg-white/10"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Próxima etapa"
                    onClick={() => {
                      setIsPlaying(false);
                      setIdx((p) => (p + 1) % MOTION_MOMENTS.length);
                    }}
                    className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/20 text-[#F4F1E8] hover:bg-white/10"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={reducedMotion}
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={
                      reducedMotion
                        ? "Reprodução automática pausada por preferência de movimento reduzido"
                        : isPlaying
                        ? "Pausar demonstração"
                        : "Continuar demonstração"
                    }
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-[#F4F1E8] hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isPlaying && !reducedMotion ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{isPlaying && !reducedMotion ? "Pausar" : "Continuar"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIdx(0);
                      setIsPlaying(!reducedMotion);
                    }}
                    aria-label="Recomeçar demonstração"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-[#F4F1E8] hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Recomeçar</span>
                  </button>
                </div>
              </div>

              {/* Trajetória MOY progressiva em curva fina */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-xs text-[#C7D5E6]">
                  <span className="font-semibold text-white">{current.previewBadge}</span>
                  <span className="font-mono tabular-nums text-[#EA731A]">{progressPct}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Progresso da demonstração visual"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-white/12"
                >
                  <div
                    className="h-full rounded-full bg-[#EA731A] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Camada de destaque do momento ativo */}
              <div
                key={current.step}
                className="moy-lab-rise mt-5 rounded-2xl border border-white/12 bg-[#0E315E] p-5 sm:p-6"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EA731A]">
                    <MomentIcon icon={current.icon} />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-extrabold text-white moy-font-display sm:text-xl">
                      {current.headline}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#D8E2EE]">{current.summary}</p>
                  </div>
                </div>

                {/* Camada interna em Marfim MOY simulando a clareza da plataforma */}
                <div className="mt-5 rounded-xl bg-[#FAF8F2] p-4 text-[#082446]">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A24605]">
                    {current.previewTitle}
                  </div>
                  <ul className="mt-2.5 space-y-2">
                    {current.previewLines.map((line) => (
                      <li key={line} className="flex items-center gap-2 text-sm font-medium">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[#EA731A]"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Pílulas de seleção direta dos 5 momentos */}
              <div
                className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5"
                role="tablist"
                aria-label="Selecionar momento da demonstração"
              >
                {MOTION_MOMENTS.map((m, i) => {
                  const active = i === idx;
                  return (
                    <button
                      key={m.step}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setIsPlaying(false);
                        setIdx(i);
                      }}
                      className={
                        active
                          ? "min-h-[44px] rounded-xl bg-[#EA731A] px-2.5 text-xs font-extrabold text-[#082446] transition-colors"
                          : "min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-[#D8E2EE] transition-colors hover:bg-white/10"
                      }
                    >
                      {m.step}. {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-8 flex items-center justify-between gap-3 rounded-xl border-l-4 border-[#EA731A] bg-[#FAF8F2] px-4 py-3 text-sm text-[#082446] shadow-sm"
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
        )}
      </main>
    </div>
  );
}
