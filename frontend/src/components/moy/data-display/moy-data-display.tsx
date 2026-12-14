"use client";

import React, { useState } from "react";
import { ChevronDown, Info } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * MOY — Componentes de Informação (Grupo D)
 * Card, Badge, Chip, Indicador Numérico, Lista, Tabela (com scroll isolado),
 * Barra de Progresso, Progresso Circular, Linha do Tempo, Accordion, Tabs, Tooltip e Popover.
 */

export function MoyCard({
  elevated = false,
  interactive = false,
  className,
  children,
}: {
  elevated?: boolean;
  interactive?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5",
        elevated && "shadow-[var(--shadow-md)]",
        interactive &&
          "transition-all duration-[var(--motion-base)] ease-[var(--ease-progressive)] hover:border-[var(--moy-navy)] hover:shadow-[var(--shadow-md)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export type MoyBadgeTone = "neutral" | "navy" | "accent" | "success" | "warning" | "danger" | "info";

const BADGE_TONES: Record<MoyBadgeTone, string> = {
  neutral: "bg-[var(--moy-ivory-200)] text-[var(--moy-navy)] border-[var(--color-border)]",
  navy: "bg-[var(--moy-navy)] text-[var(--moy-ivory)] border-[var(--moy-navy)]",
  accent: "bg-[var(--moy-orange)] text-[var(--moy-navy)] border-[var(--moy-orange)]",
  success: "bg-[var(--color-success-bg)] text-[var(--color-success)] border-[var(--color-success-border)]",
  warning: "bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-[var(--color-warning-border)]",
  danger: "bg-[var(--color-danger-bg)] text-[var(--color-danger)] border-[var(--color-danger-border)]",
  info: "bg-[var(--color-information-bg)] text-[var(--color-information)] border-[var(--color-information-border)]",
};

export function MoyBadge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: MoyBadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function MoyChip({
  label,
  selected = false,
  onClick,
}: {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
        selected
          ? "border-[var(--moy-navy)] bg-[var(--moy-navy)] text-[var(--moy-ivory)]"
          : "border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--moy-navy)] hover:bg-[var(--moy-ivory-200)]"
      )}
    >
      {label}
    </button>
  );
}

export function MoyStatMetric({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--moy-ivory-100)] p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 text-2xl font-extrabold tabular-nums moy-font-display",
          accent ? "text-[var(--moy-orange-700)]" : "text-[var(--moy-navy)]"
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-[var(--color-text-secondary)]">{hint}</div>}
    </div>
  );
}

export function MoyList({
  items,
}: {
  items: Array<{ id: string; title: string; subtitle?: string; meta?: string }>;
}) {
  return (
    <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <div className="text-sm font-semibold text-[var(--moy-navy)]">{item.title}</div>
            {item.subtitle && (
              <div className="text-xs text-[var(--color-text-secondary)]">{item.subtitle}</div>
            )}
          </div>
          {item.meta && (
            <span className="text-xs font-semibold tabular-nums text-[var(--color-text-muted)]">
              {item.meta}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function MoyTable({
  caption,
  headers,
  rows,
}: {
  caption?: string;
  headers: string[];
  rows: Array<Array<React.ReactNode>>;
}) {
  return (
    <div className="w-full overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table className="w-full border-collapse text-left text-sm">
        {caption && (
          <caption className="px-4 py-2 text-left text-xs font-semibold text-[var(--color-text-muted)]">
            {caption}
          </caption>
        )}
        <thead className="bg-[var(--moy-ivory-200)] text-[var(--moy-navy)]">
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {rows.map((row, idx) => (
            <tr key={idx} className="hover:bg-[var(--moy-ivory-50)]">
              {row.map((cell, cIdx) => (
                <td key={cIdx} className="px-4 py-3 align-top text-[var(--color-text-primary)]">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MoyProgressBar({
  label,
  value,
  max = 100,
  accent = false,
}: {
  label: string;
  value: number;
  max?: number;
  accent?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-sm font-semibold text-[var(--moy-navy)]">
        <span>{label}</span>
        <span className="tabular-nums">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-3 w-full overflow-hidden rounded-full bg-[var(--moy-ivory-300)]"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-[var(--motion-context)] ease-[var(--ease-progressive)]",
            accent ? "bg-[var(--moy-orange)]" : "bg-[var(--moy-navy)]"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function MoyCircularProgress({
  value,
  label,
  size = 84,
}: {
  value: number;
  label: string;
  size?: number;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--moy-ivory-300)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--moy-orange)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute text-sm font-extrabold tabular-nums text-[var(--moy-navy)]">
          {pct}%
        </span>
      </div>
      <span className="text-xs font-medium text-[var(--color-text-secondary)]">{label}</span>
    </div>
  );
}

export function MoyTimeline({
  items,
}: {
  items: Array<{ id: string; date: string; title: string; description: string; done?: boolean }>;
}) {
  return (
    <ol className="relative ml-3 space-y-4 border-l-2 border-[var(--color-border-strong)] pl-5">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            aria-hidden="true"
            className={cn(
              "absolute -left-[27px] top-1.5 h-3.5 w-3.5 rounded-full border-2",
              item.done
                ? "border-[var(--moy-orange)] bg-[var(--moy-navy)]"
                : "border-[var(--color-border-strong)] bg-[var(--moy-ivory)]"
            )}
          />
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">{item.date}</div>
          <div className="text-sm font-bold text-[var(--moy-navy)]">{item.title}</div>
          <p className="text-sm text-[var(--color-text-secondary)]">{item.description}</p>
        </li>
      ))}
    </ol>
  );
}

export function MoyAccordion({
  items,
}: {
  items: Array<{ id: string; title: string; content: React.ReactNode }>;
}) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);
  return (
    <div className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-[var(--moy-navy)] hover:bg-[var(--moy-ivory-100)]"
            >
              <span>{item.title}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-[var(--motion-base)]",
                  isOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div className="px-4 pb-4 text-sm text-[var(--color-text-secondary)]">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function MoyTabs({
  tabs,
}: {
  tabs: Array<{ id: string; label: string; content: React.ReactNode }>;
}) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  return (
    <div className="flex flex-col gap-3">
      <div
        role="tablist"
        className="flex flex-wrap gap-1 border-b border-[var(--color-border)] pb-2"
      >
        {tabs.map((tab, idx) => {
          const isSelected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActive(tab.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") setActive(tabs[(idx + 1) % tabs.length].id);
                if (e.key === "ArrowLeft") setActive(tabs[(idx - 1 + tabs.length) % tabs.length].id);
              }}
              className={cn(
                "min-h-[44px] rounded-[var(--radius-sm)] px-4 text-sm font-semibold transition-colors",
                isSelected
                  ? "bg-[var(--moy-navy)] text-[var(--moy-ivory)]"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--moy-ivory-200)]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="rounded-[var(--radius-sm)] bg-[var(--moy-ivory-50)] p-4 text-sm">
        {tabs.find((t) => t.id === active)?.content}
      </div>
    </div>
  );
}

export function MoyTooltip({
  label,
  content,
}: {
  label: string;
  content: string;
}) {
  const [open, setOpen] = useState(false);
  const tipId = React.useId();
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-describedby={open ? tipId : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--moy-navy)]"
      >
        <Info className="h-4 w-4 text-[var(--moy-orange-700)]" aria-hidden="true" />
        <span>{label}</span>
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-[var(--z-tooltip)] mb-2 w-56 -translate-x-1/2 rounded-[var(--radius-sm)] bg-[var(--moy-navy)] px-3 py-2 text-xs text-[var(--moy-ivory)] shadow-[var(--shadow-md)]"
        >
          {content}
        </span>
      )}
    </span>
  );
}

export function MoyPopover({
  triggerLabel,
  title,
  body,
}: {
  triggerLabel: string;
  title: string;
  body: string;
}) {
  const [open, setOpen] = useState(false);
  const popId = React.useId();
  return (
    <div className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={popId}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] border border-[var(--moy-navy)] bg-[var(--color-surface)] px-3.5 text-sm font-semibold text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
      >
        {triggerLabel}
      </button>
      {open && (
        <div
          id={popId}
          role="region"
          aria-label={title}
          className="absolute left-0 top-full z-[var(--z-dropdown)] mt-2 w-72 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-lg)]"
        >
          <div className="text-sm font-bold text-[var(--moy-navy)]">{title}</div>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{body}</p>
        </div>
      )}
    </div>
  );
}
