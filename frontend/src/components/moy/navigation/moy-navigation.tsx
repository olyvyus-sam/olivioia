"use client";

import React from "react";
import { ChevronRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * MOY — Componentes de Navegação (Grupo G)
 * Breadcrumb, Paginação, Item de menu, Item lateral, Item móvel, Stepper e Cabeçalho de seção.
 */

export function MoyBreadcrumb({
  items,
}: {
  items: Array<{ label: string; href?: string }>;
}) {
  return (
    <nav aria-label="Caminho de navegação">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={item.label} className="inline-flex items-center gap-1.5">
              {item.href && !isLast ? (
                <a
                  href={item.href}
                  className="font-medium text-[var(--color-text-secondary)] underline-offset-4 hover:text-[var(--moy-navy)] hover:underline"
                >
                  {item.label}
                </a>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className="font-semibold text-[var(--moy-navy)]"
                >
                  {item.label}
                </span>
              )}
              {!isLast && (
                <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function MoyPagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (nextPage: number) => void;
}) {
  return (
    <nav aria-label="Paginação" className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="min-h-[44px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 text-sm font-semibold text-[var(--moy-navy)] disabled:opacity-45"
      >
        Anterior
      </button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <button
          key={p}
          type="button"
          aria-current={p === page ? "page" : undefined}
          onClick={() => onChange(p)}
          className={cn(
            "min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] border text-sm font-semibold",
            p === page
              ? "border-[var(--moy-navy)] bg-[var(--moy-navy)] text-[var(--moy-ivory)]"
              : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
          )}
        >
          {p}
        </button>
      ))}
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="min-h-[44px] rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 text-sm font-semibold text-[var(--moy-navy)] disabled:opacity-45"
      >
        Próxima
      </button>
    </nav>
  );
}

export function MoyNavItem({
  label,
  icon,
  active = false,
  variant = "sidebar",
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  variant?: "menu" | "sidebar" | "mobile";
  onClick?: () => void;
}) {
  if (variant === "mobile") {
    return (
      <button
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={onClick}
        className={cn(
          "flex min-h-[52px] min-w-[64px] flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-semibold",
          active
            ? "bg-[var(--moy-navy)] text-[var(--moy-ivory)]"
            : "text-[var(--color-text-secondary)] hover:bg-[var(--moy-ivory-200)]"
        )}
      >
        <span aria-hidden="true">{icon}</span>
        <span>{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "flex min-h-[44px] w-full items-center gap-3 rounded-[var(--radius-sm)] px-3.5 text-left text-sm font-semibold transition-colors",
        active
          ? "bg-[var(--moy-navy)] text-[var(--moy-ivory)]"
          : "text-[var(--moy-navy)] hover:bg-[var(--moy-ivory-200)]"
      )}
    >
      <span
        aria-hidden="true"
        className={active ? "text-[var(--moy-orange)]" : "text-[var(--color-text-secondary)]"}
      >
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}

export function MoyStepper({
  steps,
  currentIndex,
}: {
  steps: string[];
  currentIndex: number;
}) {
  return (
    <ol className="flex flex-wrap items-center gap-3" aria-label="Etapas do fluxo">
      {steps.map((step, idx) => {
        const done = idx < currentIndex;
        const current = idx === currentIndex;
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold",
                done
                  ? "bg-[var(--moy-navy)] text-[var(--moy-ivory)]"
                  : current
                  ? "bg-[var(--moy-orange)] text-[var(--moy-navy)]"
                  : "border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text-muted)]"
              )}
              aria-hidden="true"
            >
              {done ? <Check className="h-4 w-4" /> : idx + 1}
            </span>
            <span
              aria-current={current ? "step" : undefined}
              className={cn(
                "text-sm",
                current ? "font-bold text-[var(--moy-navy)]" : "text-[var(--color-text-secondary)]"
              )}
            >
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function MoySectionHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-4">
      <div className="space-y-1">
        {eyebrow && (
          <div className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--moy-orange-700)]">
            {eyebrow}
          </div>
        )}
        <h2 className="text-xl font-bold text-[var(--moy-navy)] moy-font-display sm:text-2xl">
          {title}
        </h2>
        {description && (
          <p className="max-w-2xl text-sm text-[var(--color-text-secondary)]">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
