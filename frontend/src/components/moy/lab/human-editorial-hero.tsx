"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Calendar, Menu, X } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MoyProgressRing } from "./moy-progress-ring";
import "./human-editorial.css";

/**
 * MOY — Primeira Dobra Human Editorial (Etapa 06-C.3.2-C)
 *
 * Composição selecionada pelo proprietário:
 * - Cabeçalho editorial com logotipo oficial moy.ia (~174px desktop), menu central
 *   (Como funciona, Recursos, Planos, Perguntas frequentes), Entrar e pílula Começar grátis.
 * - Coluna esquerda: slogan com traço laranja, H1 único em 3 linhas no desktop,
 *   parágrafo explicativo e dois botões (Laranja MOY com texto Azul + Contornado).
 * - Fotografia independente (02-estudante.png -> WebP responsivo 640/960/1254w) com recorte
 *   orgânico assimétrico e curva decorativa fina em Laranja MOY independente da máscara.
 * - Cartão flutuante "Seu plano de hoje" com soma calculada (1h40 = 100 min) e 3 indicadores
 *   circulares progressivos animados (35%, 70%, 25% — atrasos 300/600/900 ms, 1400 ms).
 */

export interface HumanEditorialPlanItem {
  id: string;
  subject: string;
  minutes: number;
  /** Progresso ilustrativo independente da duração */
  progress: number;
  delayMs: number;
}

export const HUMAN_EDITORIAL_PLAN_ITEMS: readonly HumanEditorialPlanItem[] = [
  { id: "portugues", subject: "Português", minutes: 35, progress: 35, delayMs: 300 },
  {
    id: "direito-adm",
    subject: "Direito Administrativo",
    minutes: 40,
    progress: 70,
    delayMs: 600,
  },
  {
    id: "raciocinio-logico",
    subject: "Raciocínio Lógico",
    minutes: 25,
    progress: 25,
    delayMs: 900,
  },
];

export function computePlanTotalMinutes(
  items: readonly HumanEditorialPlanItem[] = HUMAN_EDITORIAL_PLAN_ITEMS
): number {
  return items.reduce((acc, item) => acc + item.minutes, 0);
}

export function formatStudyTotal(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min de estudos`;
  if (m === 0) return `${h}h de estudos`;
  return `${h}h${String(m).padStart(2, "0")} de estudos`;
}

const HEADER_NAV = [
  { id: "como-funciona", label: "Como funciona" },
  { id: "recursos", label: "Recursos" },
  { id: "planos", label: "Planos" },
  { id: "perguntas-frequentes", label: "Perguntas frequentes" },
] as const;

export function MoyHumanEditorialHero() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [cardInView, setCardInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const totalMinutes = computePlanTotalMinutes(HUMAN_EDITORIAL_PLAN_ITEMS);
  const formattedTotal = formatStudyTotal(totalMinutes);

  // Detecta preferência de movimento reduzido (inicial e alterações em tempo real)
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // Dispara os 3 anéis UMA ÚNICA VEZ quando o cartão entra em vista
  useEffect(() => {
    const el = cardRef.current;
    if (!el || cardInView) return;
    if (typeof IntersectionObserver === "undefined") {
      setCardInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setCardInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [cardInView]);

  // Escape fecha o menu mobile e devolve o foco ao botão acionador
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const handleNavFeedback = (id: string, label: string) => {
    setMobileOpen(false);
    if (id === "planos") {
      setNotice(
        "Os planos da MOY serão apresentados na versão completa da página inicial, sem compromisso neste preview."
      );
      return;
    }
    setNotice(
      `A seção "${label}" estará conectada na versão completa da página inicial da MOY.`
    );
  };

  return (
    <div
      data-moy-human-editorial="true"
      data-surface="light"
      className="moy-he-root min-h-[100svh] w-full overflow-x-clip"
    >
      {/* Definições SVG das máscaras orgânicas assimétricas (desktop e mobile) */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        className="pointer-events-none absolute"
      >
        <defs>
          <clipPath id="moy-he-organic-clip" clipPathUnits="objectBoundingBox">
            <path d="M 1,0 C 0.88,0.055 0.68,0.065 0.46,0.095 C 0.25,0.125 0.14,0.28 0.085,0.47 C 0.03,0.66 -0.01,0.84 0.02,1 L 1,1 Z" />
          </clipPath>
          <clipPath id="moy-he-organic-clip-mobile" clipPathUnits="objectBoundingBox">
            <path d="M 0,0.07 C 0.26,0.01 0.68,0.00 1,0.05 L 1,1 L 0,1 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* =====================================================================
          CABEÇALHO EDITORIAL (~94px desktop, margens 4%–5%, filete discreto)
         ===================================================================== */}
      <header
        data-moy-he-header="true"
        className="relative z-30 w-full bg-[#F4F1E8]"
      >
        <div className="mx-auto max-w-[1672px] px-4 sm:px-6 lg:px-[4.4%]">
          <div className="flex h-[70px] items-center justify-between gap-4 border-b border-[#DFD9CA] sm:h-[82px] lg:h-[94px]">
            {/* Logotipo oficial moy.ia (~174px no desktop) */}
            <a
              href="#human-editorial-h1"
              onClick={(e) => {
                e.preventDefault();
                setNotice("Você está na apresentação da primeira dobra da MOY.");
              }}
              aria-label="MOY — Página inicial"
              className="inline-flex min-h-[44px] shrink-0 items-center py-1 no-underline"
            >
              <MoyLogo variant="header-signature" />
            </a>

            {/* Navegação Central Desktop */}
            <nav
              aria-label="Navegação principal"
              className="hidden items-center gap-2 lg:flex xl:gap-6"
            >
              {HEADER_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavFeedback(item.id, item.label)}
                  className="min-h-[44px] rounded-lg px-3 text-[15px] font-medium text-[#082446] transition-colors hover:bg-[#082446]/6 xl:text-[16px]"
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Ações Direita Desktop: Entrar + Pílula Azul Começar grátis */}
            <div className="hidden items-center gap-3 lg:flex xl:gap-5">
              <button
                type="button"
                onClick={() =>
                  setNotice(
                    "O acesso à sua conta será conectado na etapa de entrada do estudante."
                  )
                }
                className="min-h-[44px] rounded-lg px-3 text-[15px] font-semibold text-[#082446] transition-colors hover:bg-[#082446]/6 xl:text-[16px]"
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() =>
                  setNotice(
                    "Começar grátis — o período gratuito de 7 dias estará disponível na versão completa."
                  )
                }
                className="inline-flex min-h-[50px] items-center justify-center rounded-full bg-[#082446] px-7 text-[15px] font-bold text-[#F4F1E8] transition-colors hover:bg-[#0F3566] xl:px-8 xl:text-[16px]"
              >
                Começar grátis
              </button>
            </div>

            {/* Botão Menu Mobile (>= 44x44px) */}
            <button
              ref={menuBtnRef}
              type="button"
              aria-expanded={mobileOpen}
              aria-controls={menuId}
              aria-label={
                mobileOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"
              }
              onClick={() => setMobileOpen((v) => !v)}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#C9C1B0] text-[#082446] transition-colors hover:bg-[#082446]/6 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Menu Mobile acessível preservando acesso a Planos */}
        {mobileOpen && (
          <div
            id={menuId}
            data-mobile-nav-panel="true"
            className="border-b border-[#DFD9CA] bg-[#FAF9F6] px-4 pb-5 pt-3 shadow-sm lg:hidden"
          >
            <nav aria-label="Menu de navegação móvel" className="flex flex-col gap-1">
              {HEADER_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavFeedback(item.id, item.label)}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 text-left text-sm font-semibold text-[#082446] hover:bg-[#082446]/6"
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-[#E6E0D3] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setNotice(
                    "O acesso à sua conta será conectado na etapa de entrada do estudante."
                  );
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#082446] px-4 text-sm font-semibold text-[#082446]"
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setNotice(
                    "Começar grátis — o período gratuito de 7 dias estará disponível na versão completa."
                  );
                }}
                className="min-h-[44px] w-full rounded-full bg-[#082446] px-4 text-sm font-bold text-[#F4F1E8]"
              >
                Começar grátis
              </button>
            </div>
          </div>
        )}
      </header>

      {/* =====================================================================
          PRIMEIRA DOBRA (HERO) — COMPOSIÇÃO EDITORIAL COM FOTOGRAFIA E CARTÃO
         ===================================================================== */}
      <main className="relative mx-auto max-w-[1672px]">
        <section
          aria-labelledby="human-editorial-h1"
          className="relative flex flex-col lg:min-h-[calc(min(100svh,941px)-94px)] lg:flex-row lg:items-center"
        >
          {/* -----------------------------------------------------------------
              COLUNA EDITORIAL ESQUERDA (Slogan, H1, Parágrafo, Botões)
             ----------------------------------------------------------------- */}
          <div className="relative z-20 w-full px-4 pb-8 pt-7 sm:px-6 sm:pt-10 lg:w-[49%] lg:py-12 lg:pl-[4.4%] lg:pr-6">
            {/* Slogan com pequeno traço laranja e contraste >= 5.2:1 */}
            <div className="inline-flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.13em] text-[#A24605] sm:text-[13.5px]">
              <span
                className="inline-block h-[3px] w-8 rounded-full bg-[#EA731A]"
                aria-hidden="true"
              />
              <span>Supere o ontem. Conquiste o amanhã.</span>
            </div>

            {/* H1 único buscando 3 linhas no desktop com quebras após "o" e "o" */}
            <h1
              id="human-editorial-h1"
              className="moy-he-h1 mt-4 font-extrabold text-[#082446] moy-font-display sm:mt-6"
            >
              Saiba exatamente o
              <br className="hidden xl:inline" /> que estudar para o
              <br className="hidden xl:inline" /> seu concurso.
            </h1>

            {/* Parágrafo de proposta de valor */}
            <p className="moy-he-lead mt-4 max-w-[39ch] text-[#1A3352] sm:mt-6">
              Transforme seu edital em um plano de estudos personalizado. Organize sua rotina,
              pratique com inteligência e acompanhe sua evolução.
            </p>

            {/* Ações principais com espaçamento >= 16px garantido frente ao cartão */}
            <div
              data-moy-he-actions="true"
              className="mt-6 flex w-full flex-col gap-3 sm:mt-8 sm:w-fit sm:flex-row sm:flex-wrap sm:items-center sm:gap-4"
            >
              <button
                type="button"
                onClick={() =>
                  setNotice(
                    "Começar meus estudos — você poderá montar seu plano personalizado na versão completa da plataforma."
                  )
                }
                className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl bg-[#EA731A] px-7 text-[15px] font-extrabold text-[#082446] transition-colors hover:brightness-105 sm:min-h-[58px] sm:text-[16px]"
              >
                <span>Começar meus estudos</span>
                <ArrowUpRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setNotice(
                    "Conheça a plataforma — veja ao lado um exemplo de como a MOY organiza o seu plano diário."
                  )
                }
                className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl border border-[#C8C1B2] bg-[#FAF9F6]/70 px-6 text-[15px] font-semibold text-[#082446] transition-colors hover:border-[#082446] hover:bg-[#FAF9F6] sm:min-h-[58px] sm:text-[16px]"
              >
                <span>Conhecer a plataforma</span>
                <ArrowDown className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              </button>
            </div>

            {notice && (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 flex max-w-[540px] items-center justify-between gap-3 rounded-xl border-l-4 border-[#EA731A] bg-[#FAF9F6] px-4 py-3 text-sm text-[#082446] shadow-sm"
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
          </div>

          {/* -----------------------------------------------------------------
              BLOCO DA FOTOGRAFIA ORGÂNICA + CURVA LARANJA INDEPENDENTE + CARTÃO
             ----------------------------------------------------------------- */}
          <div className="relative w-full lg:pointer-events-none lg:absolute lg:inset-y-0 lg:right-0 lg:w-[58.5%]">
            {/* Curva decorativa fina em Laranja MOY independente da máscara (desktop) */}
            <svg
              viewBox="0 0 980 847"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full lg:block"
            >
              <path
                d="M 650 0 C 460 28, 250 112, 138 300 C 82 394, 42 505, 8 608"
                fill="none"
                stroke="#EA731A"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>

            {/* Fotografia real independente (02-estudante.png -> WebP responsivo) */}
            <div className="moy-he-photo-clipped relative aspect-[4/3] w-full overflow-hidden bg-[#E5DEC9] sm:aspect-[16/10] lg:aspect-auto lg:h-full">
              <img
                src="/brand/moy/moy-estudante-1254.webp"
                srcSet="/brand/moy/moy-estudante-640.webp 640w, /brand/moy/moy-estudante-960.webp 960w, /brand/moy/moy-estudante-1254.webp 1254w"
                sizes="(min-width: 1024px) 59vw, 100vw"
                width={1254}
                height={1254}
                decoding="async"
                {...({ fetchpriority: "high" } as Record<string, string>)}
                alt="Estudante escrevendo em seu caderno de estudos ao lado do computador em ambiente iluminado"
                className="h-full w-full object-cover object-[56%_22%] sm:object-[58%_24%] lg:object-[64%_22%]"
              />
            </div>
          </div>

          {/* -----------------------------------------------------------------
              CARTÃO FLUTUANTE DO PLANO DIÁRIO ("Seu plano de hoje")
              - Desktop: ancorado na transição Marfim -> Fotografia (aprox. x=687, y=563 em 1672x941),
                mantendo >= 16px de distância dos botões e sem encobrir olhos, mão, caneta ou texto.
              - Mobile: entra no fluxo limpo na base da fotografia sem corte ou sobreposição de texto.
             ----------------------------------------------------------------- */}
          <div
            ref={cardRef}
            data-moy-daily-card="true"
            className="relative z-20 mx-4 -mt-8 mb-8 sm:mx-6 sm:-mt-12 lg:pointer-events-auto lg:absolute lg:bottom-[10.2%] lg:left-[41.2%] lg:mx-0 lg:mb-0 lg:mt-0 lg:w-[clamp(330px,24.6vw,412px)]"
          >
            <article
              aria-label="Exemplo de plano de estudos de hoje"
              className="moy-he-card p-5"
            >
              {/* Cabeçalho do cartão */}
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EFECE3] text-[#082446]"
                  aria-hidden="true"
                >
                  <Calendar className="h-6 w-6 stroke-[2]" />
                </div>
                <div className="min-w-0">
                  <h2 className="whitespace-nowrap text-[20px] font-extrabold leading-tight text-[#082446] moy-font-display sm:text-[22px]">
                    Seu plano de hoje
                  </h2>
                  <p
                    data-total-study-minutes={totalMinutes}
                    className="mt-0.5 text-[14px] font-medium text-[#2A3F59]"
                  >
                    {formattedTotal}
                    <span className="mx-1.5 text-[#7A8899]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[12px] font-normal text-[#43556B]">
                      Exemplo ilustrativo
                    </span>
                  </p>
                </div>
              </div>

              {/* Lista das 3 disciplinas com separadores leves e anéis animados */}
              <ul className="mt-3.5 divide-y divide-[#E7E3DA] border-t border-[#E7E3DA]">
                {HUMAN_EDITORIAL_PLAN_ITEMS.map((item) => (
                  <li
                    key={item.id}
                    data-plan-row={item.id}
                    data-plan-minutes={item.minutes}
                    className="flex items-center gap-3.5 py-2 first:pt-2.5 last:pb-0"
                  >
                    <MoyProgressRing
                      progress={item.progress}
                      label={item.subject}
                      delayMs={item.delayMs}
                      trigger={cardInView}
                      reducedMotion={reducedMotion}
                    />
                    <div className="text-[15px] leading-snug text-[#082446]">
                      <strong className="font-bold">{item.subject}</strong>
                      <span className="mx-1.5 text-[#66778B]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-normal text-[#2A3F59]">{item.minutes} min</span>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      </main>
    </div>
  );
}
