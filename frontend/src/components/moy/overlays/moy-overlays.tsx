"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { MoyButton } from "@/components/moy/ui/moy-actions";

/**
 * MOY — Componentes de Sobreposição (Grupo F)
 * Modal (com fechamento por Escape e retorno automático de foco),
 * Dialog de confirmação, Drawer, Bottom sheet móvel e Menu suspenso.
 */

export function MoyModal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-[var(--moy-navy-950)]/60 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="moy-modal-title"
        className="moy-progressive-enter w-full max-w-lg rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-overlay)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="moy-modal-title" className="text-lg font-bold text-[var(--moy-navy)]">
              {title}
            </h3>
            {description && (
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{description}</p>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 text-sm text-[var(--color-text-primary)]">{children}</div>
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function MoyConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <MoyModal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <MoyButton variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </MoyButton>
          <MoyButton variant={destructive ? "destructive" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </MoyButton>
        </>
      }
    >
      <p>{message}</p>
    </MoyModal>
  );
}

export function MoyDrawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    prevFocus.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prevFocus.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-drawer)] flex justify-end bg-[var(--moy-navy-950)]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex h-full w-full max-w-md flex-col bg-[var(--color-surface)] p-6 shadow-[var(--shadow-overlay)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
          <h3 className="text-lg font-bold text-[var(--moy-navy)]">{title}</h3>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar painel lateral"
            className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 flex-1 overflow-y-auto text-sm">{children}</div>
      </aside>
    </div>
  );
}

export function MoyBottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[var(--z-drawer)] flex items-end justify-center bg-[var(--moy-navy-950)]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-xl rounded-t-[var(--radius-xl)] border-t border-[var(--color-border)] bg-[var(--color-surface)] p-5 pb-8 shadow-[var(--shadow-overlay)]"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[var(--color-border-strong)]" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[var(--moy-navy)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar folha inferior"
            className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-[var(--moy-navy)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-3 text-sm">{children}</div>
      </div>
    </div>
  );
}

export function MoyDropdownMenu({
  label,
  items,
}: {
  label: string;
  items: Array<{ id: string; label: string; onSelect: () => void }>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-sm font-semibold text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
      >
        <span>{label}</span>
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute left-0 top-full z-[var(--z-dropdown)] mt-1.5 min-w-[200px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-[var(--shadow-md)]"
        >
          {items.map((item) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  item.onSelect();
                  setOpen(false);
                }}
                className="flex min-h-[40px] w-full items-center rounded-[var(--radius-xs)] px-3 text-left text-sm text-[var(--moy-navy)] hover:bg-[var(--moy-navy-50)]"
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
