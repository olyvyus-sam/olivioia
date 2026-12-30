"use client";

import React from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";

type PanelTone = "default" | "warm" | "navy" | "accent";

interface MoyPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: PanelTone;
  padded?: "none" | "sm" | "md" | "lg";
}

const PANEL_TONES: Record<PanelTone, string> = {
  default: "bg-white border border-[#082446]/10 text-[#082446] shadow-[0_1px_2px_rgba(8,36,70,0.04)]",
  warm: "bg-[#FAF8F3] border border-[#082446]/10 text-[#082446]",
  navy: "bg-[#082446] border border-[#082446] text-[#F4F1E8] shadow-[0_6px_20px_rgba(8,36,70,0.14)]",
  accent: "bg-[#FEF5EC] border border-[#EA731A]/25 text-[#082446]",
};

const PANEL_PADDING: Record<NonNullable<MoyPanelProps["padded"]>, string> = {
  none: "",
  sm: "p-3.5 sm:p-4",
  md: "p-4 sm:p-5 lg:p-6",
  lg: "p-5 sm:p-6 lg:p-7",
};

export function MoyPanel({
  tone = "default",
  padded = "md",
  className = "",
  children,
  ...rest
}: MoyPanelProps) {
  return (
    <div
      className={`rounded-2xl ${PANEL_TONES[tone]} ${PANEL_PADDING[padded]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

type BadgeTone = "navy" | "orange" | "success" | "warning" | "error" | "neutral";

const BADGE_TONES: Record<BadgeTone, string> = {
  navy: "bg-[#082446]/8 text-[#082446] border border-[#082446]/12",
  orange: "bg-[#EA731A]/12 text-[#B8540D] border border-[#EA731A]/25",
  success: "bg-[#1CA45D]/12 text-[#127340] border border-[#1CA45D]/25",
  warning: "bg-[#D97706]/12 text-[#92400E] border border-[#D97706]/25",
  error: "bg-[#C93B3B]/10 text-[#991B1B] border border-[#C93B3B]/25",
  neutral: "bg-[#F4F1E8] text-[#082446]/75 border border-[#082446]/10",
};

export function MoyBadge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide leading-none whitespace-nowrap ${BADGE_TONES[tone]} ${className}`.trim()}
    >
      {children}
    </span>
  );
}

type ButtonVariant = "primary" | "navy" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[#EA731A] hover:bg-[#d86512] active:scale-[0.99] text-white font-bold shadow-sm focus-visible:ring-[#082446]",
  navy:
    "bg-[#082446] hover:bg-[#0d3361] active:scale-[0.99] text-white font-semibold shadow-sm focus-visible:ring-[#EA731A]",
  outline:
    "bg-white hover:bg-[#F4F1E8] text-[#082446] border border-[#082446]/15 font-semibold focus-visible:ring-[#EA731A]",
  ghost:
    "bg-transparent hover:bg-[#082446]/6 text-[#082446]/80 hover:text-[#082446] font-semibold focus-visible:ring-[#EA731A]",
  danger:
    "bg-[#C93B3B] hover:bg-[#a82e2e] text-white font-semibold shadow-sm focus-visible:ring-[#082446]",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-2 text-xs min-h-[38px] sm:min-h-[36px] rounded-xl",
  md: "px-4 py-2.5 text-sm min-h-[44px] rounded-xl",
  lg: "px-5 py-3 text-sm sm:text-base min-h-[46px] rounded-xl",
};

interface MoyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function MoyButton({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}: MoyButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

export function MoySectionHeader({
  eyebrow,
  title,
  description,
  icon,
  action,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 ${className}`.trim()}>
      <div className="min-w-0 space-y-1">
        {eyebrow && (
          <div className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#EA731A]">
            {eyebrow}
          </div>
        )}
        <div className="flex items-center gap-2">
          {icon && <span className="text-[#EA731A] shrink-0">{icon}</span>}
          <h2 className="text-base sm:text-lg font-extrabold text-[#082446] tracking-tight m-0 leading-snug">
            {title}
          </h2>
        </div>
        {description && (
          <p className="text-xs sm:text-sm text-[#082446]/65 m-0 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function MoyStatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "default" | "orange" | "success" | "navy";
}) {
  const accentMap = {
    default: "text-[#082446] bg-[#082446]/6",
    orange: "text-[#EA731A] bg-[#EA731A]/12",
    success: "text-[#1CA45D] bg-[#1CA45D]/12",
    navy: "text-white bg-[#082446]",
  };
  return (
    <div className="rounded-2xl bg-white border border-[#082446]/10 p-4 flex items-start justify-between gap-3 shadow-[0_1px_2px_rgba(8,36,70,0.04)]">
      <div className="min-w-0 space-y-1">
        <div className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#082446]/55 truncate">
          {label}
        </div>
        <div className="text-xl sm:text-2xl font-extrabold text-[#082446] tabular-nums leading-tight">
          {value}
        </div>
        {hint && (
          <div className="text-xs text-[#082446]/60 leading-snug">{hint}</div>
        )}
      </div>
      {icon && (
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${accentMap[tone]}`}>
          {icon}
        </div>
      )}
    </div>
  );
}

export function MoyEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#082446]/18 bg-[#FAF8F3] px-5 py-10 text-center flex flex-col items-center justify-center gap-3">
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-white border border-[#082446]/10 flex items-center justify-center text-[#EA731A] shadow-sm">
          {icon}
        </div>
      )}
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-bold text-[#082446] m-0">{title}</h3>
        <p className="text-sm text-[#082446]/65 m-0 leading-relaxed text-center">{description}</p>
      </div>
      {action && <div className="pt-1 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}

export function MoyLoadingState({ label = "Carregando informações..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-[#082446]/10 bg-white p-8 flex flex-col items-center justify-center gap-3"
    >
      <div className="w-9 h-9 rounded-full border-[3px] border-[#082446]/12 border-t-[#EA731A] animate-spin motion-reduce:animate-none" />
      <p className="text-sm font-medium text-[#082446]/65 m-0 text-center">{label}</p>
    </div>
  );
}

export function MoyErrorState({
  title = "Não foi possível carregar os dados",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[#C93B3B]/25 bg-[#FEF2F2] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#C93B3B] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <div className="text-sm font-bold text-[#991B1B]">{title}</div>
          <p className="text-xs sm:text-sm text-[#991B1B]/85 m-0">{message}</p>
        </div>
      </div>
      {onRetry && (
        <MoyButton variant="outline" size="sm" onClick={onRetry} className="shrink-0">
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Tentar novamente
        </MoyButton>
      )}
    </div>
  );
}

export function MoyModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[1060] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#082446]/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[92vh] sm:max-h-[88vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl border border-[#082446]/12 shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#082446]/10 bg-[#FAF8F3] shrink-0">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-[#082446] m-0 leading-snug">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs sm:text-sm text-[#082446]/65 m-0 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#082446]/65 hover:text-[#082446] hover:bg-[#082446]/8 transition shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[#082446]/10 bg-[#FAF8F3] flex flex-wrap items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
