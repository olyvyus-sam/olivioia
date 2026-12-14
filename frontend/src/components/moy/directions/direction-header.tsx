"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MOY_EXPERIMENTAL_NAV_ITEMS } from "./shared";
import { cn } from "@/lib/utils";

/**
 * Cabeçalho Experimental Compartilhado (Seção 09)
 * Itens obrigatórios: Logotipo oficial, Como funciona, Recursos, Planos, Entrar, Começar grátis.
 * Interações 100% locais (nunca direciona para produção, autenticação ou pagamento real).
 * Três integrações arquitetônicas de marca (sem "retângulo branco colado" sobre fundo escuro).
 */

export type HeaderTheme = "editorial" | "intelligence" | "signature";

export function MoyExperimentalHeader({
  theme,
  onDemoAction,
}: {
  theme: HeaderTheme;
  onDemoAction: (message: string) => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const isDark = theme === "intelligence";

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

  return (
    <header
      data-surface={isDark ? "dark" : "light"}
      className={cn(
        "w-full border-b transition-colors",
        theme === "editorial" && "border-[var(--color-border)] bg-white",
        theme === "intelligence" && "border-white/10 bg-[#061C38]",
        theme === "signature" && "border-[var(--color-border)] bg-white"
      )}
    >
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Marca integrada arquitetonicamente sem retângulo colado */}
        <a
          href="#hero-heading"
          onClick={(e) => {
            e.preventDefault();
            onDemoAction("Marca MOY — demonstração local do cabeçalho experimental.");
          }}
          className="inline-flex min-h-[44px] items-center gap-2.5 no-underline"
          aria-label="MOY — Ir para o início da proposta"
        >
          {isDark ? (
            <span className="inline-flex items-center gap-2.5">
              <MoyLogo variant="app-icon" size="sm" />
              <span className="text-xl font-extrabold tracking-[0.14em] text-[var(--moy-ivory)] moy-font-display">
                MOY
              </span>
            </span>
          ) : (
            <MoyLogo variant="lockup-official" size="sm" className="px-0 py-0" />
          )}
        </a>

        {/* Navegação Desktop */}
        <nav aria-label="Navegação principal experimental" className="hidden items-center gap-1 lg:flex">
          {MOY_EXPERIMENTAL_NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onDemoAction(`Item demonstrativo "${item.label}" — destino será implementado nas etapas futuras.`)
              }
              className={cn(
                "min-h-[44px] rounded-[var(--radius-sm)] px-4 text-sm font-medium transition-colors",
                isDark
                  ? "text-[var(--moy-ivory-200)] hover:bg-white/10 hover:text-white"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--moy-ivory-200)] hover:text-[var(--moy-navy)]"
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Ações Desktop: clara hierarquia entre Entrar e Começar grátis */}
        <div className="hidden items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={() => onDemoAction("Ação demonstrativa: Entrar (fluxo real na Etapa 06-G).")}
            className={cn(
              "min-h-[44px] rounded-[var(--radius-sm)] px-4 text-sm font-semibold transition-colors",
              isDark
                ? "text-[var(--moy-ivory)] hover:bg-white/10"
                : "text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
            )}
          >
            Entrar
          </button>
          <MoyButton
            variant={isDark ? "accent" : "primary"}
            size="sm"
            data-surface={isDark ? "orange" : undefined}
            onClick={() => onDemoAction("Ação demonstrativa: Começar grátis (somente preview local).")}
          >
            Começar grátis
          </MoyButton>
        </div>

        {/* Botão Menu Mobile (>= 44x44px) */}
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={mobileOpen}
          aria-controls={menuId}
          aria-label={mobileOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
          onClick={() => setMobileOpen((v) => !v)}
          className={cn(
            "flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] border lg:hidden",
            isDark
              ? "border-white/20 text-[var(--moy-ivory)] hover:bg-white/10"
              : "border-[var(--color-border-strong)] text-[var(--moy-navy)] hover:bg-[var(--moy-ivory-200)]"
          )}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Menu Mobile expansível acessível */}
      {mobileOpen && (
        <div
          id={menuId}
          data-mobile-nav-panel="true"
          className={cn(
            "border-t px-4 pb-5 pt-3 lg:hidden",
            isDark
              ? "border-white/10 bg-[#061C38] text-[var(--moy-ivory)]"
              : "border-[var(--color-border)] bg-white text-[var(--moy-navy)]"
          )}
        >
          <nav aria-label="Menu móvel experimental" className="flex flex-col gap-1">
            {MOY_EXPERIMENTAL_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onDemoAction(`Item móvel "${item.label}" selecionado (demonstração local).`);
                }}
                className={cn(
                  "flex min-h-[44px] w-full items-center rounded-[var(--radius-sm)] px-3 text-left text-sm font-semibold",
                  isDark ? "hover:bg-white/10" : "hover:bg-[var(--moy-ivory-200)]"
                )}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-current/10 pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onDemoAction("Ação demonstrativa: Entrar (preview local).");
              }}
              className={cn(
                "min-h-[44px] w-full rounded-[var(--radius-sm)] border px-4 text-sm font-semibold",
                isDark
                  ? "border-white/25 text-[var(--moy-ivory)]"
                  : "border-[var(--moy-navy)] text-[var(--moy-navy)]"
              )}
            >
              Entrar
            </button>
            <MoyButton
              variant={isDark ? "accent" : "primary"}
              className="w-full"
              onClick={() => {
                setMobileOpen(false);
                onDemoAction("Ação demonstrativa: Começar grátis (preview local).");
              }}
            >
              Começar grátis
            </MoyButton>
          </div>
        </div>
      )}
    </header>
  );
}
