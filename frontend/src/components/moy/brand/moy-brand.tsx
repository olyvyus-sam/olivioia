"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * MOY — Componentes Oficiais de Marca (Grupo A — Identidade, NC-01)
 *
 * Regras rigorosas:
 * - Utiliza exclusivamente os ativos raster oficiais aprovados em /brand/moy/
 *   (zero redesenho, zero vetorização automática, zero SVG improvisado).
 * - Não apresenta PNG com fundo branco (#FEFEFE) como transparente.
 * - Não cria versão monocromática sem ativo oficial aprovado.
 * - Preparado para troca futura para SVG vetorial oficial sem refatoração dos consumidores.
 */

export type MoyBrandVariant =
  | "header-signature"
  | "lockup-official"
  | "app-icon"
  | "favicon"
  | "wordmark-text";
export type MoyBrandSize = "sm" | "md" | "lg";

export const MOY_BRAND_MIN_SIZES = [
  { application: "Assinatura horizontal moy.ia transparente (WebP lossless + fallback PNG)", minWidthPx: 120, minHeightPx: 37, note: "Aplicar diretamente sobre Marfim MOY (#F4F1E8), sem caixa, borda ou sombra (963x299 otimizado)" },
  { application: "Assinatura horizontal com slogan (PNG oficial)", minWidthPx: 140, minHeightPx: 46, note: "Aplicar exclusivamente em superfície clara até entrega de PNG transparente/SVG" },
  { application: "Ícone de aplicativo / Monograma (JPEG oficial)", minWidthPx: 32, minHeightPx: 32, note: "Proporção 1:1 com recorte arredondado uniforme (22%)" },
  { application: "Favicon (derivado do App Icon oficial)", minWidthPx: 16, minHeightPx: 16, note: "16x16 e 32x32 em abas de navegador" },
  { application: "Wordmark textual provisório (superfície escura/clara)", minWidthPx: 68, minHeightPx: 24, note: "Usado sobre fundos escuros até fornecimento de SVG negativo oficial" },
] as const;

export interface MoyLogoProps {
  variant?: MoyBrandVariant;
  size?: MoyBrandSize;
  showClearSpace?: boolean;
  onDarkSurface?: boolean;
  className?: string;
}

const LOCKUP_HEIGHT: Record<MoyBrandSize, string> = {
  sm: "h-12", // >= 48px (> 46px mínimo)
  md: "h-14",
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

  if (variant === "header-signature") {
    return (
      <span className={cn("inline-flex items-center", clearSpaceClasses, className)}>
        <picture className="inline-flex items-center">
          <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
          <img
            src="/brand/moy/moy-header.png"
            alt="MOY — Página inicial"
            width={963}
            height={299}
            decoding="async"
            className="block h-auto w-[132px] select-none sm:w-[156px] lg:w-[176px]"
          />
        </picture>
      </span>
    );
  }

  if (variant === "favicon") {
    return (
      <span className={cn("inline-flex items-center gap-2", clearSpaceClasses, className)}>
        <img
          src="/brand/moy/moy-app-icon-official.jpg"
          alt="MOY — Favicon 32x32"
          width={32}
          height={32}
          className="h-8 w-8 rounded-[20%] object-cover select-none"
        />
        <img
          src="/brand/moy/moy-app-icon-official.jpg"
          alt="MOY — Favicon 16x16"
          width={16}
          height={16}
          className="h-4 w-4 rounded-[20%] object-cover select-none"
        />
      </span>
    );
  }

  if (variant === "app-icon") {
    return (
      <span className={cn("inline-flex items-center justify-center", clearSpaceClasses, className)}>
        <img
          src="/brand/moy/moy-app-icon-official.jpg"
          alt="MOY — Monograma e ícone oficial do aplicativo"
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
        className={cn(LOCKUP_HEIGHT[size], "min-w-[140px] w-auto object-contain select-none")}
      />
    </span>
  );
}

export function MoyBrandSafeZone({
  children,
  label = "Área de proteção mínima (x = altura do ponto laranja; largura mínima do lockup: 140px)",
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
