"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * MOY — Componentes Oficiais de Marca (Grupo A — Identidade)
 *
 * Regras rigorosas (Etapa 06-C, Seção 05):
 * - Utiliza exclusivamente os ativos raster oficiais aprovados pelo proprietário
 *   em /brand/moy/ (zero redesenho, zero vetorização automática, zero SVG improvisado).
 * - Preparado para troca futura para SVG vetorial oficial sem refatoração dos consumidores.
 */

export type MoyBrandVariant = "lockup-official" | "app-icon" | "wordmark-text";
export type MoyBrandSize = "sm" | "md" | "lg";

export interface MoyLogoProps {
  variant?: MoyBrandVariant;
  size?: MoyBrandSize;
  showClearSpace?: boolean;
  onDarkSurface?: boolean;
  className?: string;
}

const LOCKUP_HEIGHT: Record<MoyBrandSize, string> = {
  sm: "h-9",
  md: "h-12",
  lg: "h-16",
};

const ICON_SIZE: Record<MoyBrandSize, string> = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-16 w-16",
};

export function MoyLogo({
  variant = "lockup-official",
  size = "md",
  showClearSpace = false,
  onDarkSurface = false,
  className,
}: MoyLogoProps) {
  const clearSpaceClasses = showClearSpace
    ? "p-3 border border-dashed border-[var(--color-border-strong)] rounded-[var(--radius-md)]"
    : "";

  if (variant === "app-icon") {
    return (
      <span className={cn("inline-flex items-center justify-center", clearSpaceClasses, className)}>
        <img
          src="/brand/moy/moy-app-icon-official.jpg"
          alt="MOY — Ícone oficial do aplicativo"
          width={1024}
          height={1024}
          className={cn(
            ICON_SIZE[size],
            "rounded-[22%] object-cover select-none shadow-[var(--shadow-sm)]"
          )}
        />
      </span>
    );
  }

  if (variant === "wordmark-text") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-2 font-bold tracking-[0.12em] select-none moy-font-display",
          size === "sm" ? "text-lg" : size === "lg" ? "text-3xl" : "text-2xl",
          onDarkSurface ? "text-[var(--moy-ivory)]" : "text-[var(--moy-navy)]",
          clearSpaceClasses,
          className
        )}
        aria-label="MOY — Mind Over Yesterday"
      >
        <span
          className="inline-block h-6 w-1.5 rounded-full bg-[var(--moy-orange)]"
          aria-hidden="true"
        />
        <span>MOY</span>
      </span>
    );
  }

  // Lockup oficial (1024x341 PNG com fundo #FEFEFE incorporado — aplicado em superfície branca controlada)
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-white px-2.5 py-1.5",
        clearSpaceClasses,
        className
      )}
    >
      <img
        src="/brand/moy/moy-lockup-official.png"
        alt="MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã."
        width={1024}
        height={341}
        className={cn(LOCKUP_HEIGHT[size], "w-auto object-contain select-none")}
      />
    </span>
  );
}

export function MoyBrandSafeZone({
  children,
  label = "Área de proteção mínima (x = altura do ponto laranja)",
  className,
}: {
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <figure className={cn("inline-flex flex-col items-start gap-2", className)}>
      <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--moy-orange-700)] bg-[var(--moy-ivory-50)] p-5">
        {children}
      </div>
      <figcaption className="text-xs font-medium text-[var(--color-text-muted)]">
        {label}
      </figcaption>
    </figure>
  );
}
