"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MoyButton } from "@/components/moy/ui/moy-actions";

/**
 * Cabeçalho Oficial Consolidado — MOY Signature (Seções 09 e 10)
 *
 * - Superfície marfim #F4F1E8 integrada à composição principal.
 * - Assinatura horizontal transparente `moy.ia` aplicada diretamente
 *   sobre o fundo marfim (sem cartão, sombra, borda ou retângulo branco).
 * - Altura: desktop 80px (76–88px), mobile 68px (64–76px).
 * - Navegação enxuta e hierarquia clara entre Entrar e Começar grátis.
 */

export interface MoySignatureHeaderProps {
  onNavigateSection: (sectionId: string) => void;
  onNotice: (message: string) => void;
}

const NAV_LINKS = [
  { id: "como-funciona", label: "Como funciona", targetId: "fluxo-inteligente" },
  { id: "recursos", label: "Recursos", targetId: "plano-diario" },
  { id: "planos", label: "Planos", targetId: null },
] as const;

export function MoySignatureHeader({
  onNavigateSection,
  onNotice,
}: MoySignatureHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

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

  const handleNavClick = (label: string, targetId: string | null) => {
    setMobileOpen(false);
    if (targetId) {
      onNavigateSection(targetId);
      return;
    }
    onNotice(`A seção "${label}" estará disponível na próxima etapa de apresentação da MOY.`);
  };

  return (
    <header
      data-surface="light"
      data-moy-signature-header="true"
      className="sticky top-0 z-30 w-full border-b border-[var(--color-border)] bg-[var(--moy-ivory)]/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex h-[68px] max-w-[1280px] items-center justify-between gap-3 px-4 sm:h-[76px] sm:px-6 lg:h-[80px] lg:px-8">
        {/* Nova assinatura oficial moy.ia diretamente sobre o Marfim MOY */}
        <a
          href="#signature-hero"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection("signature-hero");
          }}
          aria-label="MOY — Página inicial"
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-[var(--radius-xs)] py-1 no-underline focus-visible:outline-none"
        >
          <MoyLogo variant="header-signature" />
        </a>

        {/* Navegação Desktop */}
        <nav aria-label="Navegação principal" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.label, item.targetId)}
              className="min-h-[44px] rounded-[var(--radius-sm)] px-4 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--moy-ivory-200)] hover:text-[var(--moy-navy)]"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Ações Desktop: clara distinção entre Entrar (assinante) e Começar grátis (novo estudante) */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={() =>
              onNotice("O acesso à sua conta será conectado na etapa de entrada do estudante.")
            }
            className="min-h-[44px] rounded-[var(--radius-sm)] px-4 text-sm font-semibold text-[var(--moy-navy)] transition-colors hover:bg-[var(--moy-navy-50)]"
          >
            Entrar
          </button>
          <MoyButton
            variant="accent"
            size="sm"
            data-surface="orange"
            onClick={() => onNavigateSection("fluxo-inteligente")}
          >
            Começar grátis
          </MoyButton>
        </div>

        {/* Mobile: ação principal quando houver espaço + botão de menu acessível (>= 44x44px) */}
        <div className="flex items-center gap-2 lg:hidden">
          <MoyButton
            variant="accent"
            size="sm"
            data-surface="orange"
            className="hidden min-[400px]:inline-flex"
            onClick={() => onNavigateSection("fluxo-inteligente")}
          >
            Começar grátis
          </MoyButton>
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={mobileOpen}
            aria-controls={menuId}
            aria-label={mobileOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] text-[var(--moy-navy)] transition-colors hover:bg-[var(--moy-ivory-200)]"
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
          className="border-t border-[var(--color-border)] bg-[var(--moy-ivory)] px-4 pb-5 pt-3 text-[var(--moy-navy)] lg:hidden"
        >
          <nav aria-label="Menu de navegação móvel" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.label, item.targetId)}
                className="flex min-h-[44px] w-full items-center rounded-[var(--radius-sm)] px-3 text-left text-sm font-semibold hover:bg-[var(--moy-ivory-200)]"
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNotice("O acesso à sua conta será conectado na etapa de entrada do estudante.");
              }}
              className="min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--moy-navy)] px-4 text-sm font-semibold text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
            >
              Entrar
            </button>
            <MoyButton
              variant="accent"
              data-surface="orange"
              className="w-full"
              onClick={() => {
                setMobileOpen(false);
                onNavigateSection("fluxo-inteligente");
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
