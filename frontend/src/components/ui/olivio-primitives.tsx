"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Info,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./brand-logo";
import { Button } from "./button";

/* ── SELECT ── */
export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, hasError = false, children, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={hasError || undefined}
      className={cn(
        "form-select rounded-3 bg-white text-charcoal border-navy",
        hasError && "is-invalid border-danger",
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = "Select";

/* ── CHECKBOX & TOGGLE ── */
export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}
export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, id, ...props }, ref) => {
    const autoId = React.useId();
    const inputId = id || autoId;
    return (
      <div className={cn("form-check d-inline-flex align-items-center gap-2", className)}>
        <input ref={ref} id={inputId} type="checkbox" className="form-check-input mt-0" {...props} />
        {label && (
          <label htmlFor={inputId} className="form-check-label small fw-medium text-charcoal">
            {label}
          </label>
        )}
      </div>
    );
  }
);
Checkbox.displayName = "Checkbox";

export interface ToggleProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
}
export const Toggle = React.forwardRef<HTMLInputElement, ToggleProps>(
  ({ className, label, id, ...props }, ref) => {
    const autoId = React.useId();
    const inputId = id || autoId;
    return (
      <div className={cn("form-check form-switch d-inline-flex align-items-center gap-2", className)}>
        <input ref={ref} id={inputId} type="checkbox" role="switch" className="form-check-input mt-0" {...props} />
        {label && (
          <label htmlFor={inputId} className="form-check-label small fw-medium text-charcoal">
            {label}
          </label>
        )}
      </div>
    );
  }
);
Toggle.displayName = "Toggle";

/* ── SEARCH INPUT ── */
export interface SearchInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  onClear?: () => void;
}
export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onClear, ...props }, ref) => (
    <div className={cn("position-relative", className)}>
      <Search
        size={16}
        strokeWidth={1.8}
        className="position-absolute top-50 translate-middle-y text-secondary"
        style={{ left: "12px", pointerEvents: "none" }}
        aria-hidden="true"
      />
      <input
        ref={ref}
        type="search"
        value={value}
        className="form-control rounded-3 bg-white text-charcoal border-navy"
        style={{ paddingLeft: "38px", paddingRight: value && onClear ? "36px" : "12px" }}
        {...props}
      />
      {value && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Limpar busca"
          className="btn btn-link p-1 position-absolute top-50 translate-middle-y text-secondary"
          style={{ right: "6px" }}
        >
          <X size={14} />
        </button>
      )}
    </div>
  )
);
SearchInput.displayName = "SearchInput";

/* ── ALERT ── */
export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "info" | "success" | "warning" | "error";
  title?: string;
}
export function Alert({ variant = "info", title, children, className, ...props }: AlertProps) {
  const styles: Record<string, { bg: string; border: string; color: string; Icon: React.ElementType }> = {
    info: { bg: "var(--status-info-bg)", border: "rgba(29,78,216,0.28)", color: "var(--text-primary)", Icon: Info },
    success: { bg: "var(--status-success-bg)", border: "rgba(28,164,93,0.34)", color: "var(--text-primary)", Icon: CheckCircle2 },
    warning: { bg: "var(--status-warning-bg)", border: "rgba(214,180,106,0.5)", color: "var(--text-primary)", Icon: AlertTriangle },
    error: { bg: "var(--status-error-bg)", border: "rgba(201,59,59,0.36)", color: "var(--status-error)", Icon: AlertCircle },
  };
  const s = styles[variant] || styles.info;
  const Icon = s.Icon;

  return (
    <div
      role="alert"
      className={cn("d-flex align-items-start gap-3 p-3 rounded-3", className)}
      style={{ backgroundColor: s.bg, border: `1px solid ${s.border}`, color: s.color }}
      {...props}
    >
      <Icon size={18} strokeWidth={1.9} className="flex-shrink-0 mt-1" aria-hidden="true" />
      <div className="small lh-base">
        {title && <div className="fw-bold mb-1">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
}

/* ── SKELETON ── */
export function Skeleton({
  className,
  height = "16px",
  width = "100%",
}: {
  className?: string;
  height?: string;
  width?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("olivio-skeleton", className)}
      style={{ height, width }}
    />
  );
}

/* ── PROGRESS BAR ── */
export function ProgressBar({
  value,
  max = 100,
  tone = "emerald",
  label,
  className,
}: {
  value: number;
  max?: number;
  tone?: "navy" | "forest" | "emerald" | "gold";
  label?: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  const toneClass =
    tone === "gold"
      ? "bg-gold"
      : tone === "navy"
      ? "bg-navy"
      : tone === "forest"
      ? "bg-forest"
      : "bg-emerald";

  return (
    <div className={cn("w-100", className)}>
      {label && (
        <div className="d-flex justify-content-between align-items-center mb-1 small">
          <span className="fw-semibold text-charcoal">{label}</span>
          <span className="fw-bold text-navy tabular-nums">{Math.round(pct)}%</span>
        </div>
      )}
      <div
        className="progress rounded-pill"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{ height: "8px", backgroundColor: "rgba(20, 43, 69, 0.1)" }}
      >
        <div className={cn("progress-bar rounded-pill", toneClass)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ── STAT CARD ── */
export function StatCard({
  label,
  value,
  hint,
  icon,
  highlight = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "card card-premium p-4 h-100",
        highlight ? "bg-navy text-cream border-gold" : "bg-white text-charcoal",
        className
      )}
    >
      <div className="d-flex align-items-start justify-content-between gap-3">
        <div>
          <div
            className={cn("small fw-semibold mb-1", highlight ? "text-gold-light" : "text-secondary")}
          >
            {label}
          </div>
          <div
            className={cn("h3 fw-extrabold mb-0 tabular-nums", highlight ? "text-cream" : "text-navy")}
          >
            {value}
          </div>
          {hint && (
            <div
              className={cn("mt-2", highlight ? "text-cream opacity-75" : "text-secondary")}
              style={{ fontSize: "12.5px" }}
            >
              {hint}
            </div>
          )}
        </div>
        {icon && <div className="flex-shrink-0">{icon}</div>}
      </div>
    </div>
  );
}

/* ── EMPTY & ERROR STATES ── */
export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card card-premium bg-white p-5 text-center d-flex flex-column align-items-center justify-content-center">
      <div
        className="d-inline-flex align-items-center justify-content-center rounded-4 mb-3"
        style={{
          width: "56px",
          height: "56px",
          backgroundColor: "var(--brand-accent-soft)",
          color: "#142B45",
        }}
      >
        {icon || <Inbox size={26} strokeWidth={1.75} />}
      </div>
      <h4 className="h5 fw-bold text-navy mb-2">{title}</h4>
      <p className="text-secondary small mb-4 prose-measure">{description}</p>
      {actionLabel && onAction && (
        <Button variant="default" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Não foi possível carregar este conteúdo",
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div className="card card-premium bg-white p-5 text-center d-flex flex-column align-items-center justify-content-center">
      <div
        className="d-inline-flex align-items-center justify-content-center rounded-4 mb-3"
        style={{
          width: "56px",
          height: "56px",
          backgroundColor: "var(--status-error-bg)",
          color: "var(--status-error)",
        }}
      >
        <AlertCircle size={26} strokeWidth={1.8} />
      </div>
      <h4 className="h5 fw-bold text-navy mb-2">{title}</h4>
      <p className="text-secondary small mb-4 prose-measure">{description}</p>
      {onRetry && (
        <Button variant="default" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}

/* ── LOADING SCREEN ── */
export function LoadingScreen({ message = "Carregando ambiente OLIVIO AI..." }: { message?: string }) {
  return (
    <div
      className="min-vh-100 d-flex flex-column align-items-center justify-content-center bg-cream text-center p-4"
      role="status"
      aria-live="polite"
    >
      <BrandLogo variant="vertical" theme="light" size={56} showTagline />
      <div className="mt-4 d-flex align-items-center gap-2 text-secondary small fw-medium">
        <span className="spinner-border spinner-border-sm text-navy" aria-hidden="true" />
        <span>{message}</span>
      </div>
    </div>
  );
}

/* ── TABS ── */
export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
}
export function Tabs({
  items,
  activeId,
  onChange,
  className,
}: {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("d-inline-flex flex-wrap gap-1 p-1 rounded-3 bg-surface-subtle border border-navy", className)}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "btn btn-sm px-3 py-1.5 rounded-2 fw-semibold d-inline-flex align-items-center gap-2",
              active ? "bg-navy text-cream shadow-sm" : "btn-link text-charcoal text-decoration-none"
            )}
          >
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={cn(
                  "badge rounded-pill",
                  active ? "bg-gold text-navy" : "bg-surface text-secondary border border-navy"
                )}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ── BREADCRUMB ── */
export function Breadcrumb({
  items,
  className,
}: {
  items: { label: string; href?: string }[];
  className?: string;
}) {
  return (
    <nav aria-label="Navegação estrutural" className={className}>
      <ol className="breadcrumb small mb-0">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li
              key={`${item.label}-${idx}`}
              className={cn("breadcrumb-item", isLast && "active fw-semibold text-navy")}
              aria-current={isLast ? "page" : undefined}
            >
              {item.href && !isLast ? (
                <a href={item.href} className="text-secondary">
                  {item.label}
                </a>
              ) : (
                item.label
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ── PAGINATION ── */
export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Paginação" className="d-flex align-items-center justify-content-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label="Página anterior"
      >
        <ChevronLeft size={16} />
        Anterior
      </Button>
      <span className="small fw-semibold text-secondary px-2 tabular-nums">
        Página {page} de {totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        aria-label="Próxima página"
      >
        Próxima
        <ChevronRight size={16} />
      </Button>
    </nav>
  );
}

/* ── MODAL ── */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
      style={{ backgroundColor: "rgba(15, 33, 54, 0.65)", backdropFilter: "blur(4px)", zIndex: 1080 }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="bg-white text-charcoal shadow-lg w-100 overflow-hidden"
        style={{ maxWidth: "560px", borderRadius: "20px", border: "1px solid var(--border-default)" }}
      >
        <div className="d-flex align-items-center justify-content-between px-4 py-3 border-bottom border-navy">
          <h3 className="h5 fw-bold text-navy mb-0">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="btn btn-sm btn-link text-secondary p-1"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-4">{children}</div>
        {footer && (
          <div className="px-4 py-3 border-top border-navy bg-surface-subtle d-flex justify-content-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
