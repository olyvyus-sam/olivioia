"use client";

import React from "react";
import { Loader2, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * MOY — Componentes de Ação (Grupo B — Botões e Links de Ação)
 * Conformidade WCAG 2.2 AA:
 * - Alvo mínimo de toque: 44x44px (min-h-[44px])
 * - Botão laranja de destaque utiliza texto azul-marinho (#082446 sobre #EA731A = 5.16:1 AA)
 */

export type MoyButtonVariant =
  | "primary"
  | "accent"
  | "secondary"
  | "tertiary"
  | "destructive"
  | "icon";

export type MoyButtonSize = "sm" | "md" | "lg";

export interface MoyButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MoyButtonVariant;
  size?: MoyButtonSize;
  loading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_STYLES: Record<MoyButtonVariant, string> = {
  primary:
    "bg-[var(--moy-navy)] text-[var(--moy-ivory)] border border-[var(--moy-navy)] hover:bg-[var(--moy-navy-700)] active:bg-[var(--moy-navy-900)]",
  accent:
    "bg-[var(--moy-orange)] text-[var(--moy-navy)] border border-[var(--moy-orange)] hover:bg-[var(--moy-orange-600)] hover:text-[var(--moy-navy-950)] font-bold",
  secondary:
    "bg-[var(--color-surface)] text-[var(--moy-navy)] border border-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]",
  tertiary:
    "bg-transparent text-[var(--moy-navy)] border border-transparent hover:bg-[var(--moy-ivory-300)]",
  destructive:
    "bg-[var(--color-danger)] text-white border border-[var(--color-danger)] hover:bg-[#912018]",
  icon:
    "bg-[var(--color-surface)] text-[var(--moy-navy)] border border-[var(--color-border)] hover:bg-[var(--moy-navy-50)] p-0 w-11 h-11 min-w-[44px]",
};

const SIZE_STYLES: Record<MoyButtonSize, string> = {
  sm: "min-h-[44px] px-3.5 text-sm gap-1.5",
  md: "min-h-[44px] px-5 text-[15px] gap-2",
  lg: "min-h-[48px] px-6 text-base gap-2.5",
};

export const MoyButton = React.forwardRef<HTMLButtonElement, MoyButtonProps>(
  function MoyButton(
    {
      variant = "primary",
      size = "md",
      loading = false,
      loadingText,
      leftIcon,
      rightIcon,
      disabled,
      className,
      children,
      type = "button",
      ...rest
    },
    ref
  ) {
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center rounded-[var(--radius-sm)] font-semibold transition-all duration-[var(--motion-micro)] ease-[var(--ease-progressive)] cursor-pointer select-none",
          "disabled:opacity-55 disabled:cursor-not-allowed",
          VARIANT_STYLES[variant],
          variant !== "icon" && SIZE_STYLES[size],
          className
        )}
        {...rest}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>{loadingText || children}</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="shrink-0" aria-hidden="true">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="shrink-0" aria-hidden="true">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

export interface MoyActionLinkProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  external?: boolean;
}

export function MoyActionLink({
  external = false,
  className,
  children,
  ...rest
}: MoyActionLinkProps) {
  return (
    <a
      className={cn(
        "inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[var(--moy-orange-700)] underline decoration-[var(--moy-orange-700)]/40 underline-offset-4 transition-colors hover:text-[var(--moy-navy)] hover:decoration-[var(--moy-navy)]",
        className
      )}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...rest}
    >
      <span>{children}</span>
      {external && <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
    </a>
  );
}
