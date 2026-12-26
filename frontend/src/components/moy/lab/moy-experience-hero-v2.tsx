"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, CalendarDays, Menu, X } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MoyProgressRing } from "./moy-progress-ring";
import { HUMAN_EDITORIAL_PLAN_ITEMS } from "./human-editorial-hero";

export interface MoyExperienceHeroV2Props {
  /** Âncora do topo (padrão: "inicio") */
  id?: string;
}

const NAV_LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#plano-diario", label: "Plano diário" },
  { href: "#plano-diario", label: "Planos" },
  { href: "#como-funciona", label: "Perguntas frequentes" },
] as const;

export function MoyExperienceHeroV2({ id = "inicio" }: MoyExperienceHeroV2Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [ringsTriggered, setRingsTriggered] = useState(false);

  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const firstMenuLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setRingsTriggered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    requestAnimationFrame(() => {
      menuBtnRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    requestAnimationFrame(() => firstMenuLinkRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, closeMenu]);

  return (
    <div id={id} data-moy-exp2-hero-wrap="true" className="bg-[#F4F1E8]">
      {/* CABEÇALHO INTEGRADO, MODERNO E COMPACTO */}
      <header
        data-moy-exp2-header="true"
        className="sticky top-0 z-40 border-b border-[#082446]/10 bg-[#F4F1E8]/95 backdrop-blur-md"
      >
        <div className="moy-exp2-container flex h-16 items-center justify-between gap-4 lg:h-[74px]">
          <a
            href="#inicio"
            aria-label="MOY — Início"
            className="inline-flex min-h-[44px] shrink-0 items-center"
          >
            <MoyLogo variant="header-signature" />
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-7 lg:flex"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#082446] transition-colors hover:text-[#9A4304]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <a
              href="#plano-diario"
              className="inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-bold text-[#082446] transition-colors hover:bg-[#082446]/5"
            >
              Entrar
            </a>
            <a
              href="#plano-diario"
              className="moy-exp2-btn-dark inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#082446] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0F3460]"
            >
              <span>Começar grátis</span>
              <ArrowUpRight className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
            </a>
          </div>

          <button
            ref={menuBtnRef}
            type="button"
            data-moy-exp2-menu-btn="true"
            aria-label={menuOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
            aria-expanded={menuOpen}
            aria-controls="moy-exp2-mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#D9D2BE] bg-white text-[#082446] lg:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Menu Mobile Contemporâneo */}
        {menuOpen && (
          <div
            id="moy-exp2-mobile-menu"
            data-moy-exp2-mobile-menu="true"
            role="region"
            aria-label="Menu de navegação móvel"
            className="border-t border-[#E4DEC9] bg-white px-5 pb-5 pt-3 shadow-lg lg:hidden"
          >
            <nav aria-label="Links do menu móvel" className="flex flex-col gap-1">
              {NAV_LINKS.map((item, idx) => (
                <a
                  key={item.label}
                  ref={idx === 0 ? firstMenuLinkRef : undefined}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-base font-semibold text-[#082446] hover:bg-[#F4F1E8]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-[#EFEAD9] pt-3">
              <a
                href="#plano-diario"
                onClick={() => setMenuOpen(false)}
                className="moy-exp2-btn-dark inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#082446] px-5 text-sm font-bold text-white"
              >
                <span>Começar meus estudos</span>
                <ArrowUpRight className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </header>

      {/* PRIMEIRA SEÇÃO — HERO PRODUCT EXPERIENCE (45% EDITORIAL / 55% FOTO + PRODUTO) */}
      <section
        aria-labelledby="moy-exp2-h1"
        data-moy-exp2-hero="true"
        className="relative py-8 sm:py-10 lg:py-10"
      >
        <div className="moy-exp2-container">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            {/* COLUNA EDITORIAL (45% — 5/12) */}
            <div className="min-w-0 lg:col-span-5">
              <div className="inline-flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-[2.5px] w-7 rounded-full bg-[#EA731A]"
                />
                <span className="moy-exp2-heading text-xs font-extrabold uppercase tracking-[0.18em] text-[#9A4304]">
                  SUPERE O ONTEM. CONQUISTE O AMANHÃ.
                </span>
              </div>

              <h1
                id="moy-exp2-h1"
                className="moy-exp2-heading moy-exp2-h1 mt-4 font-extrabold text-[#082446]"
              >
                Saiba exatamente o que estudar para o{" "}
                <span className="italic text-[#9A4304] sm:text-[#B54F08]">
                  seu concurso.
                </span>
              </h1>

              <p className="moy-exp2-lead mt-4 max-w-[44ch] text-[#2A3F59]">
                Transforme seu edital em um plano de estudos personalizado. Organize sua
                rotina, pratique com inteligência e acompanhe sua evolução.
              </p>

              {/* CTAs */}
              <div
                data-moy-exp2-hero-ctas="true"
                className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8"
              >
                <a
                  href="#plano-diario"
                  data-moy-exp2-cta-primary="true"
                  className="moy-exp2-btn-orange moy-exp2-heading inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-[#EA731A] px-7 py-3 text-sm font-extrabold text-[#082446] shadow-sm transition-colors hover:bg-[#DC6610] sm:text-base"
                >
                  <span>Começar meus estudos</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>

                <a
                  href="#como-funciona"
                  data-moy-exp2-cta-secondary="true"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-[#082446]/20 bg-white px-6 py-3 text-sm font-bold text-[#082446] transition-colors hover:border-[#082446] hover:bg-[#FAF8F2] sm:text-base"
                >
                  <span>Ver como funciona</span>
                  <ArrowDown className="h-4 w-4 shrink-0 text-[#9A4304]" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* COLUNA FOTOGRÁFICA + CARTÃO DO PRODUTO (55% — 7/12) */}
            <div className="min-w-0 lg:col-span-7">
              <div className="relative">
                {/* Curva proprietária laranja sutil integrando fotografia ao canvas marfim */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 640 80"
                  fill="none"
                  className="pointer-events-none absolute -top-4 left-6 z-0 hidden h-12 w-3/4 lg:block"
                >
                  <path
                    d="M 4 72 C 160 8, 420 6, 636 32"
                    stroke="#EA731A"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>

                {/* Moldura fotográfica ampla preservando 100% da identidade facial oficial */}
                <div className="moy-exp2-photo-frame relative z-10 aspect-[4/3] w-full sm:aspect-[16/11] lg:aspect-[16/11]">
                  <img
                    src="/brand/moy/moy-estudante-1254.webp"
                    srcSet="/brand/moy/moy-estudante-640.webp 640w, /brand/moy/moy-estudante-960.webp 960w, /brand/moy/moy-estudante-1254.webp 1254w"
                    sizes="(max-width: 1024px) 100vw, 55vw"
                    alt="Estudante sorrindo à mesa de estudos com caderno, anotações e notebook organizando sua rotina na MOY"
                    data-moy-official-photo="true"
                    className="h-full w-full object-cover object-[62%_18%]"
                  />
                </div>

                {/* Cartão flutuante "Seu plano de hoje" redesenhado — nunca cobre rosto nem CTAs */}
                <div
                  data-moy-hero-floating-card="true"
                  className="moy-exp2-hero-card relative z-20 mt-4 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAD9] pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#082446] text-white">
                        <CalendarDays className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="moy-exp2-heading text-sm font-extrabold text-[#082446]">
                          Seu plano de hoje
                        </p>
                        <p className="text-xs font-medium text-[#3B4F68]">
                          1h40 de estudos · Exemplo ilustrativo
                        </p>
                      </div>
                    </div>
                  </div>

                  <ul className="mt-3 space-y-2.5" aria-label="Resumo ilustrativo do plano de hoje">
                    {HUMAN_EDITORIAL_PLAN_ITEMS.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <MoyProgressRing
                            progress={item.progress}
                            label={`Progresso ilustrativo em ${item.subject}`}
                            delayMs={item.delayMs}
                            trigger={ringsTriggered}
                            reducedMotion={reducedMotion}
                            size={34}
                          />
                          <span className="truncate text-sm font-bold text-[#082446]">
                            {item.subject}
                          </span>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#F4F1E8] px-2.5 py-0.5 text-xs font-bold text-[#082446]">
                          {item.minutes} min
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
