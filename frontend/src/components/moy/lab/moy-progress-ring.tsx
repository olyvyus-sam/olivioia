"use client";

import React, { useEffect, useRef } from "react";

/**
 * MOY — Indicador Circular Progressivo Reutilizável (Etapa 06-C.3.2-C, Seção 3)
 *
 * - Diâmetro padrão 38px, traço arredondado, base cinza clara (#DEDDDA),
 *   arco Laranja MOY (#EA731A) partindo das 12 horas em sentido horário.
 * - Utiliza pathLength=100 e stroke-dashoffset via Web Animations API (WAAPI).
 * - Reproduz UMA ÚNICA VEZ quando `trigger` torna-se true (delay 300/600/900 ms,
 *   duração 1400 ms, cubic-bezier(0.2, 0.65, 0.3, 1)).
 * - Sem repetição automática, sem reinício ao rolar, sem mudança de layout.
 * - Com prefers-reduced-motion (inclusive mudança dinâmica durante a reprodução),
 *   exibe imediatamente o estado final sem animar.
 * - Sem JS (SSR), renderiza o valor final visível desde o HTML inicial.
 */

export interface MoyProgressRingProps {
  /** Percentual ilustrativo independente (0 a 100) — nunca derivado da duração em minutos */
  progress: number;
  /** Nome da disciplina para texto acessível associado */
  label: string;
  /** Atraso em ms antes do início da animação (ex.: 300, 600, 900) */
  delayMs: number;
  /** Duração da animação em ms (padrão 1400) */
  durationMs?: number;
  /** Dispara a reprodução única quando o cartão entra em vista */
  trigger: boolean;
  /** Respeito à preferência de movimento reduzido */
  reducedMotion: boolean;
  /** Diâmetro em px (padrão 38) */
  size?: number;
}

export function MoyProgressRing({
  progress,
  label,
  delayMs,
  durationMs = 1400,
  trigger,
  reducedMotion,
  size = 38,
}: MoyProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, progress));
  const finalOffset = 100 - clamped;
  const arcRef = useRef<SVGCircleElement>(null);
  const animRef = useRef<Animation | null>(null);
  const hasPlayedRef = useRef<boolean>(false);

  // Se o usuário ativar redução de movimento durante a reprodução, finaliza imediatamente sem animar
  useEffect(() => {
    if (reducedMotion && animRef.current) {
      animRef.current.cancel();
      animRef.current = null;
      if (arcRef.current) {
        arcRef.current.style.strokeDashoffset = String(finalOffset);
      }
      hasPlayedRef.current = true;
    }
  }, [reducedMotion, finalOffset]);

  // Reproduz exatamente uma vez quando `trigger` torna-se true
  useEffect(() => {
    const el = arcRef.current;
    if (!el || !trigger || hasPlayedRef.current) return;
    hasPlayedRef.current = true;

    if (reducedMotion || typeof el.animate !== "function") {
      el.style.strokeDashoffset = String(finalOffset);
      return;
    }

    const anim = el.animate(
      [{ strokeDashoffset: 100 }, { strokeDashoffset: finalOffset }],
      {
        duration: durationMs,
        delay: delayMs,
        easing: "cubic-bezier(0.2, 0.65, 0.3, 1)",
        fill: "both",
      }
    );
    animRef.current = anim;

    anim.onfinish = () => {
      el.style.strokeDashoffset = String(finalOffset);
      animRef.current = null;
    };

    return () => {
      if (animRef.current) {
        animRef.current.cancel();
        animRef.current = null;
      }
    };
  }, [trigger, reducedMotion, finalOffset, delayMs, durationMs]);

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      data-moy-progress-ring="true"
      data-ring-progress={clamped}
      data-ring-delay={delayMs}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 38 38"
        aria-hidden="true"
        className="block overflow-visible"
      >
        {/* Base cinza clara */}
        <circle
          cx="19"
          cy="19"
          r="15"
          fill="none"
          stroke="#DEDDDA"
          strokeWidth="5.2"
        />
        {/* Arco Laranja MOY partindo das 12h em sentido horário */}
        <circle
          ref={arcRef}
          cx="19"
          cy="19"
          r="15"
          fill="none"
          stroke="#EA731A"
          strokeWidth="5.2"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100 100"
          strokeDashoffset={finalOffset}
          transform="rotate(-90 19 19)"
          data-moy-ring-arc="true"
        />
      </svg>
      <span className="sr-only">
        Progresso ilustrativo de {clamped}% em {label}
      </span>
    </span>
  );
}
