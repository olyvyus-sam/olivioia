"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, LogIn, Menu, X } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";

export interface MoyDobra1V3HeroProps {
  /** Âncora do topo (padrão: "inicio") */
  id?: string;
}

interface DemoNoticeState {
  label: string;
  target: string;
  stage: string;
  message: string;
}

const ACTIVE_NAV_LINKS = [
  {
    href: "#como-funciona",
    label: "Como funciona",
    target: "secao-2-fluxo",
  },
  {
    href: "#plano-diario",
    label: "Plano diário",
    target: "secao-3-plano-diario",
  },
  {
    href: "#planos",
    label: "Planos",
    target: "secao-planos",
  },
  {
    href: "#faq",
    label: "Perguntas frequentes",
    target: "secao-faq",
  },
] as const;

const DEMO_NAV_ITEMS: readonly DemoNoticeState[] = [
  {
    label: "Planos",
    target: "secao-futura-planos",
    stage: "06-D",
    message:
      "A apresentação dos planos da MOY será integrada na próxima etapa de evolução desta página. Por enquanto, você pode explorar livremente como a plataforma funciona e o exemplo do plano diário logo abaixo.",
  },
  {
    label: "Perguntas frequentes",
    target: "secao-futura-faq",
    stage: "06-E",
    message:
      "A seção de perguntas frequentes será disponibilizada na etapa dedicada de conteúdo comercial. Enquanto isso, acompanhe o passo a passo da preparação nas seções abaixo.",
  },
] as const;

const DEMO_HEADER_ACTIONS: Record<"entrar" | "comecar", DemoNoticeState> = {
  entrar: {
    label: "Entrar",
    target: "rota-futura-autenticacao",
    stage: "06-G",
    message:
      "O acesso à sua conta será conectado na etapa de autenticação da experiência MOY. Neste ambiente demonstrativo, nenhum dado pessoal é solicitado.",
  },
  comecar: {
    label: "Conhecer os planos",
    target: "jornada-futura-inicio",
    stage: "06-G",
    message:
      "A jornada de cadastro gratuito será integrada na etapa de entrada da plataforma. Você pode explorar agora o funcionamento completo da MOY nas seções abaixo.",
  },
};

/**
 * Primeira Dobra v3 (Etapas 06-C.3.4.2-R1 e 06-C.3.4.2-R1.1)
 * - Composição visual aprovada definitivamente pelo proprietário e congelada.
 * - Fotografia oficial da primeira estudante (pasta exclusiva /brand/moy/dobra-1-v3/).
 * - Logotipo oficial reutilizado via MoyLogo header-signature.
 * - Cartão "Seu plano de hoje" e anéis definitivamente removidos do DOM da primeira dobra.
 * - NC-02: destinos de navegação semanticamente honestos preservando 100% da aparência aprovada.
 */
export function MoyDobra1V3Hero({ id = "inicio" }: MoyDobra1V3HeroProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [navNotice, setNavNotice] = useState<DemoNoticeState | null>(null);

  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const firstMenuLinkRef = useRef<HTMLAnchorElement>(null);
  const lastNoticeTriggerRef = useRef<HTMLButtonElement | null>(null);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    requestAnimationFrame(() => {
      menuBtnRef.current?.focus();
    });
  }, []);

  const closeNotice = useCallback(() => {
    setNavNotice(null);
    requestAnimationFrame(() => {
      lastNoticeTriggerRef.current?.focus();
    });
  }, []);

  const openNotice = useCallback(
    (item: DemoNoticeState, trigger: HTMLButtonElement | null) => {
      lastNoticeTriggerRef.current = trigger;
      setMenuOpen(false);
      setNavNotice(item);
    },
    []
  );

  useEffect(() => {
    if (!menuOpen) return;
    requestAnimationFrame(() => firstMenuLinkRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    if (!navNotice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeNotice();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navNotice, closeNotice]);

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
          <clipPath id="moy-d1v3-curve-desktop" clipPathUnits="objectBoundingBox">
            <path d="M 0.343,0 C 0.145,0.065 0.0,0.345 0.0,0.601 C 0.0,0.795 0.055,0.92 0.1445,1 L 1,1 L 1,0 Z" />
          </clipPath>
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
            {ACTIVE_NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                data-moy-nav-item={item.target}
                data-moy-nav-status="ativo"
                className="moy-d1v3-heading inline-flex min-h-[44px] items-center text-[clamp(0.92rem,1.05vw,1.125rem)] font-bold text-[#082446] transition-colors hover:text-[#B54F08]"
              >
                {item.label}
              </a>
            ))}
            {DEMO_NAV_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                data-moy-nav-item={item.target}
                data-moy-nav-status="demonstrativo"
                data-moy-nav-stage={item.stage}
                aria-expanded={navNotice?.target === item.target}
                aria-controls="moy-d1v3-nav-notice"
                onClick={(e) => openNotice(item, e.currentTarget)}
                className="moy-d1v3-heading inline-flex min-h-[44px] cursor-pointer items-center border-0 bg-transparent p-0 text-[clamp(0.92rem,1.05vw,1.125rem)] font-bold text-[#082446] transition-colors hover:text-[#B54F08]"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div
            data-moy-d1v3-header-actions="true"
            className="hidden items-center gap-[clamp(1rem,1.9vw,2.25rem)] lg:flex"
          >
            {process.env.NEXT_PUBLIC_MOY_TRIAL_ENABLED !== "false" ? (
              <>
                <a
                  href="/login"
                  data-testid="header-entrar-btn"
                  className="moy-d1v3-heading inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#082446]/20 bg-white px-4 text-[clamp(0.92rem,1.05vw,1.05rem)] font-bold text-[#082446] no-underline transition-colors hover:border-[#082446] hover:bg-[#F4F1E8]"
                >
                  <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
                  Entrar
                </a>
                <a
                  href="/register?trial=7d"
                  data-moy-d1v3-header-cta="true"
                  data-testid="header-trial-7d-btn"
                  className="moy-d1v3-heading inline-flex min-h-[clamp(44px,3.3vw,52px)] cursor-pointer items-center gap-2 rounded-full border-0 bg-[#EA731A] px-[clamp(1.25rem,1.8vw,2rem)] text-[clamp(0.92rem,1.05vw,1.05rem)] font-extrabold text-[#082446] no-underline shadow-sm transition-colors hover:bg-[#d86512]"
                >
                  <span>Testar grátis por 7 dias</span>
                  <ArrowUpRight className="h-4 w-4 text-[#082446]" aria-hidden="true" />
                </a>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-moy-nav-item={DEMO_HEADER_ACTIONS.entrar.target}
                  data-moy-nav-status="demonstrativo"
                  data-moy-nav-stage={DEMO_HEADER_ACTIONS.entrar.stage}
                  aria-expanded={navNotice?.target === DEMO_HEADER_ACTIONS.entrar.target}
                  aria-controls="moy-d1v3-nav-notice"
                  onClick={(e) => openNotice(DEMO_HEADER_ACTIONS.entrar, e.currentTarget)}
                  className="moy-d1v3-heading inline-flex min-h-[44px] cursor-pointer items-center border-0 bg-transparent px-2 text-[clamp(0.92rem,1.05vw,1.125rem)] font-bold text-[#082446] transition-colors hover:text-[#B54F08]"
                >
                  Entrar
                </button>
                <a
                  href="/register?trial=7d"
                  data-moy-d1v3-header-cta="true"
                  className="moy-d1v3-btn-dark moy-d1v3-heading inline-flex min-h-[clamp(44px,3.3vw,56px)] cursor-pointer items-center gap-2 rounded-full border-0 bg-[#082446] px-[clamp(1.35rem,2.0vw,2.35rem)] text-[clamp(0.92rem,1.05vw,1.125rem)] font-bold text-white no-underline transition-colors hover:bg-[#0F3460]"
                >
                  <span>Testar grátis por 7 dias</span>
                  <ArrowUpRight className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                </a>
              </>
            )}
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

        {/* Aviso acessível para destinos demonstrativos ainda em integração futura (NC-02) */}
        {navNotice && (
          <div
            id="moy-d1v3-nav-notice"
            role="status"
            aria-live="polite"
            data-moy-d1v3-nav-notice="true"
            data-moy-notice-target={navNotice.target}
            data-moy-notice-stage={navNotice.stage}
            className="mx-auto max-w-4xl px-5 pb-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#082446]/15 bg-white px-5 py-3.5 text-sm text-[#082446] shadow-md">
              <div className="min-w-0 flex-1">
                <p className="olivio-no-justify moy-d1v3-heading font-extrabold text-[#082446]">
                  {navNotice.label} — em preparação
                </p>
                <p className="olivio-no-justify mt-0.5 text-xs leading-relaxed text-[#2A3F59]">
                  {navNotice.message}
                </p>
              </div>
              <button
                type="button"
                data-moy-d1v3-nav-notice-close="true"
                onClick={closeNotice}
                className="moy-d1v3-heading inline-flex min-h-[36px] shrink-0 cursor-pointer items-center rounded-full border border-[#082446]/20 bg-[#F4F1E8] px-4 text-xs font-bold text-[#082446] hover:bg-[#EAE5D5]"
              >
                Entendi
              </button>
            </div>
          </div>
        )}

        {/* Menu Mobile acessível */}
        {menuOpen && (
          <div
            id="moy-d1v3-mobile-nav"
            data-moy-d1v3-mobile-menu="true"
            className="border-y border-[#082446]/10 bg-white px-5 py-4 shadow-lg lg:hidden"
          >
            <nav aria-label="Navegação mobile" className="flex flex-col gap-1">
              {ACTIVE_NAV_LINKS.map((item, idx) => (
                <a
                  key={item.label}
                  ref={idx === 0 ? firstMenuLinkRef : undefined}
                  href={item.href}
                  data-moy-nav-mobile-item={item.target}
                  data-moy-nav-status="ativo"
                  onClick={() => setMenuOpen(false)}
                  className="moy-d1v3-heading inline-flex min-h-[44px] items-center rounded-xl px-3 text-base font-bold text-[#082446] hover:bg-[#F4F1E8]"
                >
                  {item.label}
                </a>
              ))}
              {DEMO_NAV_ITEMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  data-moy-nav-mobile-item={item.target}
                  data-moy-nav-status="demonstrativo"
                  data-moy-nav-stage={item.stage}
                  onClick={() => openNotice(item, menuBtnRef.current)}
                  className="moy-d1v3-heading inline-flex min-h-[44px] w-full cursor-pointer items-center rounded-xl border-0 bg-transparent px-3 text-left text-base font-bold text-[#082446] hover:bg-[#F4F1E8]"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-[#EFEAD9] pt-3">
              {process.env.NEXT_PUBLIC_MOY_TRIAL_ENABLED !== "false" ? (
                <>
                  <a
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    data-testid="mobile-header-login-btn"
                    className="moy-d1v3-heading inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#082446]/20 bg-white px-4 text-sm font-bold text-[#082446] no-underline"
                  >
                    <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
                    Entrar
                  </a>
                  <a
                    href="/register?trial=7d"
                    onClick={() => setMenuOpen(false)}
                    data-testid="mobile-header-trial-7d-btn"
                    className="moy-d1v3-heading inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#EA731A] px-5 text-sm font-bold text-white no-underline hover:bg-[#d86512]"
                  >
                    <span>Testar grátis por 7 dias</span>
                    <ArrowUpRight className="h-4 w-4 text-white" aria-hidden="true" />
                  </a>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-moy-nav-mobile-item={DEMO_HEADER_ACTIONS.entrar.target}
                    data-moy-nav-status="demonstrativo"
                    data-moy-nav-stage={DEMO_HEADER_ACTIONS.entrar.stage}
                    onClick={() => openNotice(DEMO_HEADER_ACTIONS.entrar, menuBtnRef.current)}
                    className="moy-d1v3-heading inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#082446]/20 bg-white px-4 text-sm font-bold text-[#082446]"
                  >
                    Entrar
                  </button>
                  <a
                    href="/register?trial=7d"
                    onClick={() => setMenuOpen(false)}
                    className="moy-d1v3-btn-dark moy-d1v3-heading inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#082446] px-5 text-sm font-bold text-white no-underline"
                  >
                    <span>Testar grátis por 7 dias</span>
                    <ArrowUpRight className="h-4 w-4 text-[#EA731A]" aria-hidden="true" />
                  </a>
                </>
              )}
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
              href="/register?trial=7d"
              data-moy-d1v3-cta-primary="true"
              className="moy-d1v3-cta-primary"
            >
              <span>Começar meu teste grátis</span>
              <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </a>
            <p className="w-full -mt-1 mb-0 text-xs font-semibold text-[#082446]/75">Sem cartão de crédito. Sem cobrança automática.</p>

            <a
              href="#como-funciona"
              data-moy-d1v3-cta-secondary="true"
              className="moy-d1v3-cta-secondary"
            >
              <span>Conheça a plataforma</span>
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
