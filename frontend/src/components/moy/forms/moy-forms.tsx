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

export const MOY_ALLOWED_DOC_EXTENSIONS = [
  ".pdf",
  ".txt",
  ".md",
  ".docx",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
] as const;

export const MOY_MAX_DOC_SIZE_BYTES = 45 * 1024 * 1024; // 45 MB (catalog_pipeline.py:1828)

export function validateDocumentFileCandidate(file: {
  name: string;
  size: number;
  type?: string;
}): { ok: boolean; error?: string } {
  const dotIdx = file.name.lastIndexOf(".");
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
  if (!MOY_ALLOWED_DOC_EXTENSIONS.includes(ext as (typeof MOY_ALLOWED_DOC_EXTENSIONS)[number])) {
    return {
      ok: false,
      error: `Formato "${ext || "desconhecido"}" não suportado. Envie PDF, DOCX, TXT, MD ou imagem oficial (PNG/JPG/WEBP).`,
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: "O arquivo selecionado está vazio. Escolha um documento oficial legível.",
    };
  }
  if (file.size > MOY_MAX_DOC_SIZE_BYTES) {
    return {
      ok: false,
      error: "O arquivo excede o limite máximo permitido de 45 MB.",
    };
  }
  return { ok: true };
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
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedLabel = options.find((o) => o.value === value)?.label || "";
  const filtered = options.filter((o) =>
    o.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  const activeOption = filtered[activeIndex];

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-[var(--color-text-primary)]">
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        aria-activedescendant={open && activeOption ? `${id}-opt-${activeOption.value}` : undefined}
        value={open ? query : selectedLabel}
        placeholder={placeholder}
        onFocus={() => {
          setOpen(true);
          setQuery("");
          setActiveIndex(0);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) setOpen(true);
            else if (filtered.length > 0) setActiveIndex((i) => (i + 1) % filtered.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (filtered.length > 0) setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length);
          } else if (e.key === "Enter" && open && activeOption) {
            e.preventDefault();
            onChange(activeOption.value);
            setOpen(false);
          }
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
            <li role="status" className="px-3 py-2 text-xs text-[var(--color-text-muted)]">
              Nenhuma opção encontrada.
            </li>
          ) : (
            filtered.map((opt, idx) => (
              <li
                key={opt.value}
                id={`${id}-opt-${opt.value}`}
                role="option"
                aria-selected={opt.value === value}
              >
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex min-h-[44px] w-full items-center justify-between rounded-[var(--radius-xs)] px-3 text-left text-sm hover:bg-[var(--moy-navy-50)]",
                    (opt.value === value || idx === activeIndex) && "bg-[var(--moy-navy-50)] font-semibold"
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
  label = "Enviar documento oficial (PDF, DOCX, TXT, MD ou imagem — máx. 45 MB)",
  helperText = "Arraste o arquivo aqui ou use o botão para selecionar pelo teclado (validação de formato/tamanho local; nenhum arquivo é enviado a serviços externos).",
  accept = ".pdf,.txt,.md,.docx,.png,.jpg,.jpeg,.webp",
  selectedFileName,
  error,
  onSelectFile,
  onValidationError,
  onClear,
}: {
  label?: string;
  helperText?: string;
  accept?: string;
  selectedFileName?: string | null;
  error?: string;
  onSelectFile: (fileName: string) => void;
  onValidationError?: (message: string) => void;
  onClear?: () => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [internalError, setInternalError] = useState<string | null>(null);

  const handleCandidate = (file: File | undefined | null) => {
    if (!file) return;
    const check = validateDocumentFileCandidate({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!check.ok) {
      const msg = check.error || "Arquivo incompatível.";
      setInternalError(msg);
      onValidationError?.(msg);
      return;
    }
    setInternalError(null);
    onSelectFile(file.name);
  };

  const displayError = error || internalError;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-[var(--color-text-primary)]">{label}</span>
      <div
        data-moy-dropzone="true"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleCandidate(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border-2 border-dashed p-6 text-center transition-colors",
          dragging
            ? "border-[var(--moy-orange)] bg-[var(--moy-orange-50)]"
            : displayError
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
          Selecionar arquivo
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => {
              handleCandidate(e.target.files?.[0]);
              if (inputRef.current) inputRef.current.value = "";
            }}
          />
        </label>
      </div>
      {selectedFileName && (
        <div className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--moy-ivory-100)] px-3.5 py-2 text-sm text-[var(--moy-navy)]">
          <span className="flex items-center gap-2 font-medium break-all">
            <FileText className="h-4 w-4 shrink-0 text-[var(--moy-navy)]" aria-hidden="true" />
            {selectedFileName}
          </span>
          {onClear && (
            <button
              type="button"
              onClick={() => {
                setInternalError(null);
                onClear();
              }}
              aria-label="Remover arquivo selecionado"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--radius-xs)] text-[var(--moy-navy)] hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
      {displayError && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-danger)]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{displayError}</span>
        </p>
      )}
    </div>
  );
}
