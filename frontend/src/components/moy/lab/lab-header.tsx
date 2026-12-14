"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MOY_LAB_NAV_ITEMS, getLabNavFeedback } from "./lab-shared";
import { cn } from "@/lib/utils";

/**
 * Cabeçalho adaptável das três propostas do Laboratório (Seção 11)
 *
 * - "editorial": integrado ao Marfim MOY #F4F1E8 com filete editorial sutil (Proposta D).
 * - "floating": barra flutuante discreta com elevação suave ao rolar (Proposta E).
 * - "immersive-top": barra limpa em Marfim MOY preservando 100% a legibilidade do logotipo
 *   moy.ia antes da transição atmosférica para o Azul-marinho MOY (Proposta F).
 *
 * Em todos os modos:
 * - Usa exclusivamente MoyLogo variant="header-signature" (moy-header.webp + fallback PNG).
 * - "Planos" sempre visível no desktop e acessível no menu mobile.
 * - Zero links quebrados, zero preços inventados, zero direcionamento para produção.
 */

export type LabHeaderVariant = "editorial" | "floating" | "immersive-top";

export function MoyLabHeader({
  variant,
  onNotice,
  onPrimaryAction,
}: {
  variant: LabHeaderVariant;
  onNotice: (message: string) => void;
  onPrimaryAction: () => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const handleItem = (id: string, label: string) => {
    setMobileOpen(false);
    onNotice(getLabNavFeedback(id, label));
  };

  const isFloating = variant === "floating";

  return (
    <header
      data-surface="light"
      data-moy-lab-header={variant}
      className={cn(
        "sticky top-0 z-30 w-full transition-all duration-200",
        variant === "editorial" &&
          (scrolled
            ? "border-b border-[#D7CFC0] bg-[#F4F1E8]/95 backdrop-blur-md"
            : "border-b border-[#E3DDD0] bg-[#F4F1E8]"),
        variant === "floating" && "px-3 pt-3 sm:px-6",
        variant === "immersive-top" &&
          "border-b border-[#D9D2C2] bg-[#F4F1E8]/98 backdrop-blur-md"
      )}
    >
      <div
        className={cn(
          "mx-auto flex items-center justify-between gap-3 transition-all duration-200",
          isFloating
            ? cn(
                "h-[66px] max-w-[1220px] rounded-2xl border px-4 sm:h-[74px] sm:px-6",
                scrolled
                  ? "border-[#D5CDBB] bg-[#FAF8F2]/95 shadow-[0_12px_32px_rgba(8,36,70,0.09)] backdrop-blur-md"
                  : "border-[#E1DACB] bg-[#FAF8F2]/90 shadow-[0_4px_16px_rgba(8,36,70,0.04)] backdrop-blur-sm"
              )
            : "h-[68px] max-w-[1280px] px-4 sm:h-[78px] sm:px-6 lg:h-[84px] lg:px-8"
        )}
      >
        {/* Logotipo oficial moy.ia diretamente sobre Marfim MOY — sem caixa, sombra ou borda */}
        <a
          href="#lab-hero-heading"
          onClick={(e) => {
            e.preventDefault();
            onNotice("Você está na apresentação inicial da MOY.");
          }}
          aria-label="MOY — Página inicial"
          className="inline-flex min-h-[44px] shrink-0 items-center py-1 no-underline"
        >
          <MoyLogo variant="header-signature" />
        </a>

        {/* Navegação Desktop */}
        <nav aria-label="Navegação principal" className="hidden items-center gap-1 lg:flex">
          {MOY_LAB_NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleItem(item.id, item.label)}
              className={cn(
                "min-h-[44px] rounded-lg px-3.5 text-sm font-medium text-[#2A3F59] transition-colors hover:bg-[#082446]/6 hover:text-[#082446]",
                item.id === "planos" && "font-semibold text-[#082446]"
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Ações Desktop */}
        <div className="hidden items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={() =>
              onNotice("O acesso à sua conta ficará disponível na versão completa da plataforma.")
            }
            className="min-h-[44px] rounded-lg px-4 text-sm font-semibold text-[#082446] transition-colors hover:bg-[#082446]/6"
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={onPrimaryAction}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 text-sm font-bold transition-all duration-150",
              variant === "editorial"
                ? "bg-[#082446] text-[#F4F1E8] hover:bg-[#0E3361]"
                : "bg-[#EA731A] text-[#082446] shadow-[0_2px_10px_rgba(234,115,26,0.28)] hover:brightness-105"
            )}
          >
            Começar grátis
          </button>
        </div>

        {/* Mobile: botão compacto quando houver largura + menu 44x44 */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="hidden min-h-[44px] items-center rounded-xl bg-[#EA731A] px-3.5 text-xs font-extrabold text-[#082446] min-[400px]:inline-flex"
          >
            Começar grátis
          </button>
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={mobileOpen}
            aria-controls={menuId}
            aria-label={mobileOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#C9C0AD] text-[#082446] transition-colors hover:bg-[#082446]/6"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Menu Mobile acessível */}
      {mobileOpen && (
        <div
          id={menuId}
          data-mobile-nav-panel="true"
          className={cn(
            "border-t border-[#DCD5C5] bg-[#FAF8F2] px-4 pb-5 pt-3 text-[#082446] lg:hidden",
            isFloating && "mx-auto mt-2 max-w-[1220px] rounded-2xl border shadow-lg"
          )}
        >
          <nav aria-label="Menu de navegação móvel" className="flex flex-col gap-1">
            {MOY_LAB_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItem(item.id, item.label)}
                className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 text-left text-sm font-semibold hover:bg-[#082446]/6"
              >
                <span>{item.label}</span>
                {item.id === "planos" && (
                  <span className="rounded-full bg-[#F4F1E8] px-2 py-0.5 text-[11px] font-bold text-[#082446]">
                    Em breve
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-[#DCD5C5] pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNotice("O acesso à sua conta ficará disponível na versão completa da plataforma.");
              }}
              className="min-h-[44px] w-full rounded-xl border border-[#082446] px-4 text-sm font-semibold text-[#082446]"
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onPrimaryAction();
              }}
              className="min-h-[44px] w-full rounded-xl bg-[#EA731A] px-4 text-sm font-extrabold text-[#082446]"
            >
              Começar grátis
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
