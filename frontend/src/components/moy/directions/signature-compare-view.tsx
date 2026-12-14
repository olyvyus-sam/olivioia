"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Columns2, Eye } from "lucide-react";
import { MoySignatureConsolidated } from "./signature-consolidated";
import { MoyProposalCSignature } from "./proposal-c-signature";

/**
 * Controlador de visualização da Etapa 06-C.3:
 * - Modo padrão (limpo): apresenta exclusivamente a MOY Signature Consolidada,
 *   sem controles administrativos interferindo na aparência final.
 * - Modo comparativo (?compare=c): apresenta lado a lado C Original × MOY Signature Consolidada
 *   via renderização direta em React (sem iframe, preservando X-Frame-Options: DENY).
 */

export function MoySignatureView({ compareMode }: { compareMode: boolean }) {
  if (!compareMode) {
    return <MoySignatureConsolidated />;
  }

  return (
    <div
      data-moy-signature-compare="true"
      className="min-h-screen w-full bg-[var(--moy-ivory)] text-[var(--moy-navy)]"
    >
      <div className="border-b border-[var(--color-border)] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/design-system/direcoes"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] px-3 text-xs font-semibold text-[var(--moy-navy)] hover:bg-[var(--moy-ivory)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Comparador geral</span>
            </Link>
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--moy-navy)]">
              <Columns2 className="h-4 w-4 text-[var(--moy-orange-700)]" aria-hidden="true" />
              <span>Comparação: Proposta C Original × MOY Signature Consolidada</span>
            </div>
          </div>

          <Link
            href="/design-system/direcoes/signature"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--moy-navy)] px-4 text-xs font-bold text-[var(--moy-ivory)] hover:opacity-95"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Abrir modo limpo</span>
          </Link>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-6 p-4 xl:grid-cols-2">
        <section
          aria-label="Proposta C Original (Etapa 06-C.2)"
          className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-white shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--moy-ivory)] px-4 py-2.5 text-xs font-bold">
            <span>ANTES — Proposta C Original (Etapa 06-C.2)</span>
            <Link href="/design-system/direcoes/c" className="underline">
              Abrir isolada
            </Link>
          </div>
          <div className="max-h-[820px] overflow-y-auto">
            <MoyProposalCSignature />
          </div>
        </section>

        <section
          aria-label="MOY Signature Consolidada (Etapa 06-C.3)"
          className="overflow-hidden rounded-[var(--radius-lg)] border-2 border-[var(--moy-orange)] bg-white shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--moy-navy)] px-4 py-2.5 text-xs font-bold text-[var(--moy-ivory)]">
            <span>DEPOIS — MOY Signature Consolidada (Etapa 06-C.3 · nova marca moy.ia)</span>
            <Link href="/design-system/direcoes/signature" className="text-[var(--moy-orange)] underline">
              Modo limpo
            </Link>
          </div>
          <div className="max-h-[820px] overflow-y-auto">
            <MoySignatureConsolidated compact />
          </div>
        </section>
      </div>
    </div>
  );
}
