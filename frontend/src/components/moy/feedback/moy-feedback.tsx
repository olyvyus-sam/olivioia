"use client";

import React from "react";
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  Loader2,
  Inbox,
  WifiOff,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MoyButton } from "@/components/moy/ui/moy-actions";

/**
 * MOY — Componentes de Feedback (Grupo E)
 * Alert, Toast, Banner, Skeleton, Spinner, StateView (empty/error/success/processing/unavailable)
 * e Confirmação de ação.
 */

export type MoyFeedbackTone = "info" | "success" | "warning" | "danger";

const FEEDBACK_STYLES: Record<MoyFeedbackTone, { box: string; icon: React.ReactNode }> = {
  info: {
    box: "border-[var(--color-information-border)] bg-[var(--color-information-bg)] text-[var(--color-information)]",
    icon: <Info className="h-5 w-5 shrink-0" aria-hidden="true" />,
  },
  success: {
    box: "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success)]",
    icon: <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />,
  },
  warning: {
    box: "border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]",
    icon: <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />,
  },
  danger: {
    box: "border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] text-[var(--color-danger)]",
    icon: <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />,
  },
};

export function MoyAlert({
  tone = "info",
  title,
  description,
  action,
  className,
}: {
  tone?: MoyFeedbackTone;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const cfg = FEEDBACK_STYLES[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border p-4",
        cfg.box,
        className
      )}
    >
      <div className="flex items-start gap-3">
        {cfg.icon}
        <div className="space-y-1">
          <div className="text-sm font-bold">{title}</div>
          <p className="text-sm opacity-95">{description}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function MoyToast({
  tone = "success",
  message,
  onClose,
}: {
  tone?: MoyFeedbackTone;
  message: string;
  onClose: () => void;
}) {
  const cfg = FEEDBACK_STYLES[tone];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed bottom-5 right-5 z-[var(--z-toast)] flex max-w-sm items-center gap-3 rounded-[var(--radius-md)] border px-4 py-3 shadow-[var(--shadow-lg)]",
        cfg.box
      )}
    >
      {cfg.icon}
      <span className="text-sm font-semibold">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar notificação"
        className="ml-auto flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded hover:bg-black/5"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function MoyBanner({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      role="region"
      aria-label={title}
      className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border-l-4 border-[var(--moy-orange)] bg-[var(--moy-navy)] px-5 py-4 text-[var(--moy-ivory)]"
    >
      <div>
        <div className="text-sm font-bold text-white">{title}</div>
        <p className="mt-0.5 text-sm text-[var(--moy-ivory-200)]">{description}</p>
      </div>
      {actionLabel && onAction && (
        <MoyButton variant="accent" size="sm" onClick={onAction}>
          {actionLabel}
        </MoyButton>
      )}
    </div>
  );
}

export function MoySkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("moy-shimmer rounded-[var(--radius-sm)] bg-[var(--moy-ivory-200)]", className)}
    />
  );
}

export function MoySpinner({ label = "Carregando..." }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm font-medium text-[var(--moy-navy)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--moy-orange-700)]" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export type MoyStateKind = "empty" | "error" | "success" | "processing" | "unavailable";

export function MoyStateView({
  kind,
  title,
  description,
  actionLabel,
  onAction,
}: {
  kind: MoyStateKind;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const iconMap: Record<MoyStateKind, React.ReactNode> = {
    empty: <Inbox className="h-8 w-8 text-[var(--moy-navy)]" aria-hidden="true" />,
    error: <AlertCircle className="h-8 w-8 text-[var(--color-danger)]" aria-hidden="true" />,
    success: <CheckCircle2 className="h-8 w-8 text-[var(--color-success)]" aria-hidden="true" />,
    processing: <Loader2 className="h-8 w-8 animate-spin text-[var(--moy-orange-700)]" aria-hidden="true" />,
    unavailable: <WifiOff className="h-8 w-8 text-[var(--color-warning)]" aria-hidden="true" />,
  };

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--moy-ivory-50)] p-6 text-center"
    >
      {iconMap[kind]}
      <h4 className="text-base font-bold text-[var(--moy-navy)]">{title}</h4>
      <p className="max-w-md text-sm text-[var(--color-text-secondary)]">{description}</p>
      {actionLabel && onAction && (
        <MoyButton variant="secondary" size="sm" onClick={onAction}>
          {actionLabel}
        </MoyButton>
      )}
    </div>
  );
}
