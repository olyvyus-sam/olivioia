"use client";

import { captureAttribution } from "@/lib/tracking";

export type ConversionEventName =
  | "homepage_view"
  | "hero_cta_click"
  | "signup_started"
  | "signup_completed"
  | "pricing_section_view"
  | "catalog_search"
  | "catalog_item_click"
  | "faq_interaction"
  | "trial_started";

export interface ConversionEventPayload {
  event: ConversionEventName;
  timestamp: string;
  path: string;
  metadata?: Record<string, string | number | boolean | null>;
}

/**
 * Instrumentação de eventos de conversão unificada com UTMs e referrers de IA, sem PII.
 */
export function trackConversionEvent(
  event: ConversionEventName,
  metadata?: Record<string, string | number | boolean | null>
): void {
  if (typeof window === "undefined") return;

  const attribution = captureAttribution();
  const payload: ConversionEventPayload = {
    event,
    timestamp: new Date().toISOString(),
    path: window.location.pathname,
    metadata,
  };

  try {
    const w = window as unknown as {
      dataLayer?: Array<Record<string, unknown>>;
      __olivioEvents?: ConversionEventPayload[];
    };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({
      event,
      page_path: window.location.pathname,
      ...attribution,
      ...(metadata || {}),
    });

    w.__olivioEvents = w.__olivioEvents || [];
    w.__olivioEvents.push(payload);

    window.dispatchEvent(new CustomEvent("olivio:conversion", { detail: payload }));
  } catch {
    // Falha silenciosa para nunca bloquear a experiência do usuário
  }
}
