"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Menu, X } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";

export interface MoyDobra1V3HeroProps {
  /** Âncora do topo (padrão: "inicio") */
  id?: string;
}

const NAV_LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#plano-diario", label: "Plano diário" },
  { href: "#plano-diario", label: "Planos" },
  { href: "#como-funciona", label: "Perguntas frequentes" },
] as const;

/**
 * Primeira Dobra v3 (Etapa 06-C.3.4.2-R1)
 * - Direção visual orientada estritamente por 01-referencia-aprovada.png (1672x941).
 * - Fotografia oficial da primeira estudante (pasta exclusiva /brand/moy/dobra-1-v3/).
 * - Logotipo oficial reutilizado via MoyLogo header-signature.
 * - Cartão "Seu plano de hoje" e anéis integralmente removidos do DOM da primeira dobra.
 */
export function MoyDobra1V3Hero({ id = "inicio" }: MoyDobra1V3HeroProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const firstMenuLinkRef = useRef<HTMLAnchorElement>(null);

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
    <div id={id} data-moy-d1v3-wrap="true" className="moy-d1v3-root">
      {/* Máscaras SVG proporcionais (objectBoundingBox) para o recorte orgânico assimétrico */}
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        className="pointer-events-none absolute h-0 w-0 overflow-hidden"
      >
        <defs>
          {/* Desktop: passa proporcionalmente por (1040,98), (710,605) e (849,941) em 1672x941 */}
          <clipPath id="moy-d1v3-curve-desktop" clipPathUnits="objectBoundingBox">
            <path d="M 0.343,0 C 0.145,0.065 0.0,0.345 0.0,0.601 C 0.0,0.795 0.055,0.92 0.1445,1 L 1,1 L 1,0 Z" />
          </clipPath>
          {/* Mobile: curva orgânica superior suave preservando 100% do rosto, caneta e caderno */}
          <clipPath id="moy-d1v3-curve-mobile" clipPathUnits="objectBoundingBox">
            <path d="M 0,0.09 Q 0.5,-0.03 1,0.07 L 1,1 L 0,1 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* CABEÇALHO INTEGRADO AO MARFIM */}
      <header data-moy-d1v3-header="true" className="moy-d1v3-header">
        <div className="moy-d1v3-header-inner">
          <a
            href="#inicio"
            aria-label="MOY — Início"
            data-moy-d1v3-logo-link="true"
            className="moy-d1v3-logo inline-flex min-h-[44px] shrink-0 items-center"
          >
            <MoyLogo variant="header-signature" />
          </a>

          <nav
            aria-label="Navegação principal"
            data-moy-d1v3-nav="true"
            className="hidden items-center gap-[clamp(1.25rem,2.75vw,3.25rem)] lg:flex"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="moy-d1v3-heading inline-flex min-h-[44px] items-center text-[clamp(0.92rem,1.05vw,1.125rem)] font-bold text-[#082446] transition-colors hover:text-[#B54F08]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div
            data-moy-d1v3-header-actions="true"
            className="hidden items-center gap-[clamp(1rem,1.9vw,2.25rem)] lg:flex"
          >
            <a
              href="#plano-diario"
              className="moy-d1v3-heading inline-flex min-h-[44px] items-center px-2 text-[clamp(0.92rem,1.05vw,1.125rem)] font-bold text-[#082446] transition-colors hover:text-[#B54F08]"
            >
              Entrar
            </a>
            <a
              href="#plano-diario"
              data-moy-d1v3-header-cta="true"
              className="moy-d1v3-btn-dark moy-d1v3-heading inline-flex min-h-[clamp(44px,3.3vw,56px)] items-center gap-2 rounded-full bg-[#082446] px-[clamp(1.35rem,2.0vw,2.35rem)] text-[clamp(0.92rem,1.05vw,1.125rem)] font-bold text-white transition-colors hover:bg-[#0F3460]"
            >
              <span>Começar grátis</span>
              <ArrowUpRight className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
            </a>
          </div>

          {/* Botão menu mobile */}
          <button
            ref={menuBtnRef}
            type="button"
            data-moy-d1v3-menu-btn="true"
            aria-expanded={menuOpen}
            aria-controls="moy-d1v3-mobile-nav"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#082446]/15 bg-white text-[#082446] lg:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Menu Mobile acessível */}
        {menuOpen && (
          <div
            id="moy-d1v3-mobile-nav"
            data-moy-d1v3-mobile-menu="true"
            className="border-y border-[#082446]/10 bg-white px-5 py-4 shadow-lg lg:hidden"
          >
            <nav aria-label="Navegação mobile" className="flex flex-col gap-1">
              {NAV_LINKS.map((item, idx) => (
                <a
                  key={item.label}
                  ref={idx === 0 ? firstMenuLinkRef : undefined}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="moy-d1v3-heading inline-flex min-h-[44px] items-center rounded-xl px-3 text-base font-bold text-[#082446] hover:bg-[#F4F1E8]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-[#EFEAD9] pt-3">
              <a
                href="#plano-diario"
                onClick={() => setMenuOpen(false)}
                className="moy-d1v3-heading inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#082446]/20 px-4 text-sm font-bold text-[#082446]"
              >
                Entrar
              </a>
              <a
                href="#plano-diario"
                onClick={() => setMenuOpen(false)}
                className="moy-d1v3-btn-dark moy-d1v3-heading inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#082446] px-5 text-sm font-bold text-white"
              >
                <span>Começar grátis</span>
                <ArrowUpRight className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </header>

      {/* PRIMEIRA DOBRA — COMPOSIÇÃO EDITORIAL + FOTOGRAFIA COM RECORTE ORGÂNICO */}
      <section
        aria-labelledby="moy-d1v3-h1"
        data-moy-d1v3-hero="true"
        className="moy-d1v3-hero"
      >
        {/* Coluna editorial esquerda */}
        <div data-moy-d1v3-editorial="true" className="moy-d1v3-editorial">
          <div data-moy-d1v3-slogan="true" className="inline-flex items-center gap-3.5">
            <span
              aria-hidden="true"
              className="inline-block h-[3px] w-11 shrink-0 rounded-full bg-[#EA731A]"
            />
            <span className="moy-d1v3-slogan">
              SUPERE O ONTEM. CONQUISTE O AMANHÃ.
            </span>
          </div>

          <h1 id="moy-d1v3-h1" className="moy-d1v3-h1 mt-[clamp(1.25rem,2.4vw,2.6rem)]">
            <span className="lg:block">Saiba exatamente</span>{" "}
            <span className="lg:block">o que estudar para</span>{" "}
            <span className="moy-d1v3-h1-accent lg:block">o seu concurso.</span>
          </h1>

          <p
            data-moy-d1v3-lead="true"
            className="olivio-no-justify moy-d1v3-lead mt-[clamp(1.25rem,2.5vw,2.75rem)]"
          >
            Transforme seu edital em um plano de estudos personalizado. Organize sua
            rotina, pratique com inteligência e acompanhe sua evolução.
          </p>

          <div
            data-moy-d1v3-ctas="true"
            className="mt-[clamp(1.75rem,4.1vw,4.5rem)] flex flex-wrap items-center gap-x-8 gap-y-3"
          >
            <a
              href="#plano-diario"
              data-moy-d1v3-cta-primary="true"
              className="moy-d1v3-cta-primary"
            >
              <span>Começar meus estudos</span>
              <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </a>

            <a
              href="#como-funciona"
              data-moy-d1v3-cta-secondary="true"
              className="moy-d1v3-cta-secondary"
            >
              <span>Ver como funciona</span>
              <ArrowDown className="h-4 w-4 shrink-0 text-[#EA731A]" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Fotografia oficial da estudante com recorte orgânico assimétrico (encostada à direita e à base) */}
        <div
          data-moy-d1v3-photo-stage="true"
          data-moy-d1v3-curve="objectBoundingBox-0.343-0.601-0.1445"
          className="moy-d1v3-photo-stage"
        >
          <img
            src="/brand/moy/dobra-1-v3/moy-estudante-1254.webp"
            srcSet="/brand/moy/dobra-1-v3/moy-estudante-640.webp 640w, /brand/moy/dobra-1-v3/moy-estudante-960.webp 960w, /brand/moy/dobra-1-v3/moy-estudante-1254.webp 1254w"
            sizes="(max-width: 1023px) 100vw, 58vw"
            width={969}
            height={969}
            fetchPriority="high"
            loading="eager"
            decoding="async"
            alt="Estudante de cabelos cacheados concentrada escrevendo no caderno de estudos à mesa com caneca e notebook"
            data-moy-d1v3-official-photo="true"
            className="moy-d1v3-photo-img"
          />
        </div>
      </section>
    </div>
  );
}
