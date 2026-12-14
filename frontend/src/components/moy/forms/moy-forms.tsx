"use client";

import React, { useId, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Search,
  UploadCloud,
  FileText,
  X,
  Check,
  ChevronDown,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * MOY — Componentes de Formulário (Grupo C)
 * Todos os campos possuem labels associados, mensagens de erro acessíveis (aria-invalid,
 * aria-describedby), texto auxiliar e alvos >= 44px.
 */

export interface MoyFieldBaseProps {
  label: string;
  helperText?: string;
  error?: string;
  required?: boolean;
  id?: string;
  className?: string;
}

export interface MoyInputProps
  extends MoyFieldBaseProps,
    Omit<React.InputHTMLAttributes<HTMLInputElement>, "id" | "className"> {}

export function MoyInput({
  label,
  helperText,
  error,
  required,
  id,
  type = "text",
  className,
  readOnly,
  disabled,
  ...rest
}: MoyInputProps) {
  const autoId = useId();
  const inputId = id || autoId;
  const helperId = `${inputId}-help`;
  const errorId = `${inputId}-error`;
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === "password";
  const isSearch = type === "search";
  const resolvedType = isPassword && showPassword ? "text" : type;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={inputId}
        className="text-sm font-semibold text-[var(--color-text-primary)]"
      >
        {label}
        {required && (
          <span className="ml-1 text-[var(--color-danger)]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="relative flex items-center">
        {isSearch && (
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
        )}
        <input
          id={inputId}
          type={resolvedType}
          required={required}
          readOnly={readOnly}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={
            [error ? errorId : null, helperText ? helperId : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={cn(
            "min-h-[44px] w-full rounded-[var(--radius-sm)] border bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] transition-colors",
            isSearch && "pl-10",
            isPassword && "pr-12",
            error
              ? "border-[var(--color-danger)] bg-[var(--color-danger-bg)]/40"
              : "border-[var(--color-border-strong)] hover:border-[var(--moy-navy)]",
            readOnly && "bg-[var(--moy-ivory-100)] text-[var(--color-text-secondary)]",
            disabled && "cursor-not-allowed opacity-60"
          )}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-[var(--radius-xs)] text-[var(--color-text-secondary)] hover:bg-[var(--moy-navy-50)]"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-danger)]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {helperText && !error && (
        <p id={helperId} className="text-xs text-[var(--color-text-muted)]">
          {helperText}
        </p>
      )}
    </div>
  );
}

export interface MoyTextareaProps
  extends MoyFieldBaseProps,
    Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className"> {}

export function MoyTextarea({
  label,
  helperText,
  error,
  required,
  id,
  className,
  rows = 3,
  ...rest
}: MoyTextareaProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  const errorId = `${fieldId}-error`;
  const helperId = `${fieldId}-help`;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={fieldId} className="text-sm font-semibold text-[var(--color-text-primary)]">
        {label}
        {required && <span className="ml-1 text-[var(--color-danger)]" aria-hidden="true">*</span>}
      </label>
      <textarea
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : helperText ? helperId : undefined}
        className={cn(
          "w-full rounded-[var(--radius-sm)] border bg-[var(--color-surface)] p-3 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)]",
          error ? "border-[var(--color-danger)]" : "border-[var(--color-border-strong)]"
        )}
        {...rest}
      />
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p id={helperId} className="text-xs text-[var(--color-text-muted)]">
          {helperText}
        </p>
      )}
    </div>
  );
}

export interface MoySelectOption {
  value: string;
  label: string;
}

export interface MoySelectProps
  extends MoyFieldBaseProps,
    Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "id" | "className"> {
  options: MoySelectOption[];
}

export function MoySelect({
  label,
  helperText,
  error,
  required,
  id,
  options,
  className,
  ...rest
}: MoySelectProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={fieldId} className="text-sm font-semibold text-[var(--color-text-primary)]">
        {label}
      </label>
      <div className="relative">
        <select
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            "min-h-[44px] w-full appearance-none rounded-[var(--radius-sm)] border bg-[var(--color-surface)] px-3.5 pr-10 text-sm text-[var(--color-text-primary)]",
            error ? "border-[var(--color-danger)]" : "border-[var(--color-border-strong)]"
          )}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
          aria-hidden="true"
        />
      </div>
      {error && <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">{error}</p>}
      {helperText && !error && <p className="text-xs text-[var(--color-text-muted)]">{helperText}</p>}
    </div>
  );
}

export function MoyCombobox({
  label,
  options,
  value,
  onChange,
  placeholder = "Pesquisar opção...",
  helperText,
}: {
  label: string;
  options: MoySelectOption[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  helperText?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const selectedLabel = options.find((o) => o.value === value)?.label || "";
  const filtered = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-[var(--color-text-primary)]">
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        value={open ? query : selectedLabel}
        placeholder={placeholder}
        onFocus={() => {
          setOpen(true);
          setQuery("");
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        className="min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-text-primary)]"
      />
      {open && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute top-[74px] z-[var(--z-dropdown)] max-h-52 w-full overflow-auto rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-[var(--shadow-md)]"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-xs text-[var(--color-text-muted)]">
              Nenhuma opção encontrada.
            </li>
          ) : (
            filtered.map((opt) => (
              <li key={opt.value} role="option" aria-selected={opt.value === value}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex min-h-[40px] w-full items-center justify-between rounded-[var(--radius-xs)] px-3 text-left text-sm hover:bg-[var(--moy-navy-50)]",
                    opt.value === value && "bg-[var(--moy-navy-50)] font-semibold"
                  )}
                >
                  <span>{opt.label}</span>
                  {opt.value === value && <Check className="h-4 w-4 text-[var(--moy-orange-700)]" />}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
      {helperText && <p className="text-xs text-[var(--color-text-muted)]">{helperText}</p>}
    </div>
  );
}

export function MoyCheckbox({
  label,
  checked,
  indeterminate = false,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-[var(--color-text-primary)] select-none",
        disabled && "cursor-not-allowed opacity-55"
      )}
    >
      <input
        ref={ref}
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 rounded border-[var(--color-border-strong)] accent-[var(--moy-navy)]"
      />
      <span>{label}</span>
    </label>
  );
}

export function MoyRadioGroup({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: MoySelectOption[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-semibold text-[var(--color-text-primary)]">
        {legend}
      </legend>
      {options.map((opt) => (
        <label
          key={opt.value}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-[var(--color-text-primary)]"
        >
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
            className="h-5 w-5 accent-[var(--moy-navy)]"
          />
          <span>{opt.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function MoySwitch({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="inline-flex min-h-[44px] items-center gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-[var(--motion-micro)]",
          checked ? "bg-[var(--moy-navy)]" : "bg-[var(--color-border-strong)]",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <span
          className={cn(
            "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-[var(--motion-micro)]",
            checked ? "translate-x-5" : "translate-x-0.5"
          )}
        />
      </button>
      <label htmlFor={id} className="cursor-pointer text-sm font-medium text-[var(--color-text-primary)]">
        {label}
      </label>
    </div>
  );
}

export function MoyFileUpload({
  label = "Enviar documento oficial (PDF)",
  helperText = "Arraste o arquivo aqui ou use o botão para selecionar pelo teclado (somente simulação local nesta galeria).",
  accept = ".pdf",
  selectedFileName,
  error,
  onSelectFile,
  onClear,
}: {
  label?: string;
  helperText?: string;
  accept?: string;
  selectedFileName?: string | null;
  error?: string;
  onSelectFile: (fileName: string) => void;
  onClear?: () => void;
}) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-[var(--color-text-primary)]">{label}</span>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onSelectFile(file.name);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border-2 border-dashed p-6 text-center transition-colors",
          dragging
            ? "border-[var(--moy-orange)] bg-[var(--moy-orange-50)]"
            : error
            ? "border-[var(--color-danger)] bg-[var(--color-danger-bg)]/40"
            : "border-[var(--color-border-strong)] bg-[var(--moy-ivory-50)]"
        )}
      >
        <UploadCloud className="h-8 w-8 text-[var(--moy-navy)]" aria-hidden="true" />
        <p className="max-w-md text-sm text-[var(--color-text-secondary)]">{helperText}</p>
        <label
          htmlFor={inputId}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-sm)] bg-[var(--moy-navy)] px-4 text-sm font-semibold text-[var(--moy-ivory)] hover:bg-[var(--moy-navy-700)]"
        >
          Selecionar arquivo PDF
          <input
            id={inputId}
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onSelectFile(file.name);
            }}
          />
        </label>
      </div>
      {selectedFileName && (
        <div className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">
          <span className="flex items-center gap-2 font-medium break-all">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            {selectedFileName}
          </span>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Remover arquivo selecionado"
              className="flex h-9 w-9 items-center justify-center rounded hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
