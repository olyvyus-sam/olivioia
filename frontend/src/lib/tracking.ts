"use client";

export interface AttributionParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  gclid?: string;
  landing_path?: string;
  initial_referrer?: string;
  ai_referrer?: string;
}

const ATTRIBUTION_KEY = "olivio_attribution_v1";
const FIRED_VIEWS = new Set<string>();

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  }
}

function classifyAiReferrer(referrer: string): string | undefined {
  if (!referrer) return undefined;
  const r = referrer.toLowerCase();
  if (r.includes("chatgpt.com") || r.includes("chat.openai.com")) return "chatgpt";
  if (r.includes("perplexity.ai")) return "perplexity";
  if (r.includes("gemini.google.com") || r.includes("bard.google.com")) return "gemini";
  if (r.includes("claude.ai")) return "claude";
  if (r.includes("copilot.microsoft.com")) return "copilot";
  return undefined;
}

/**
 * Captura e preserva UTMs, GCLID e origem de IA (referrer) na sessão sem enviar dados pessoais (PII).
 */
export function captureAttribution(): AttributionParams {
  if (typeof window === "undefined") return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const incoming: AttributionParams = {};
    const keys: Array<keyof AttributionParams> = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "gclid",
    ];
    let hasIncoming = false;
    for (const key of keys) {
      const val = params.get(key);
      if (val) {
        incoming[key] = val.slice(0, 120);
        hasIncoming = true;
      }
    }

    const existingRaw = sessionStorage.getItem(ATTRIBUTION_KEY);
    const existing: AttributionParams = existingRaw ? JSON.parse(existingRaw) : {};

    const docRef = document.referrer || "";
    const isExternalRef = docRef && !docRef.includes("olivio.com.br");
    const refHost = isExternalRef ? docRef.slice(0, 160) : undefined;
    const aiRef = isExternalRef ? classifyAiReferrer(docRef) : undefined;

    if (hasIncoming || !existing.landing_path || (!existing.initial_referrer && refHost)) {
      const merged: AttributionParams = {
        ...existing,
        ...incoming,
        landing_path: existing.landing_path || window.location.pathname,
        ...(existing.initial_referrer || !refHost ? {} : { initial_referrer: refHost }),
        ...(existing.ai_referrer || !aiRef ? {} : { ai_referrer: aiRef }),
      };
      sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(merged));
      return merged;
    }
    return existing;
  } catch {
    return {};
  }
}

export function getAttribution(): AttributionParams {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(ATTRIBUTION_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Emite evento padronizado no dataLayer (GTM-NBLQRKXJ) evitando disparos duplicados de visualização.
 */
export function trackMarketingEvent(
  eventName:
    | "landing_page_view"
    | "cta_click"
    | "view_plans"
    | "begin_signup"
    | "begin_checkout"
    | "purchase",
  payload: Record<string, string | number | boolean> = {}
): void {
  if (typeof window === "undefined") return;
  try {
    const attribution = captureAttribution();
    if (eventName === "landing_page_view") {
      const viewKey = `${window.location.pathname}`;
      if (FIRED_VIEWS.has(viewKey)) return;
      FIRED_VIEWS.add(viewKey);
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: eventName,
      page_path: window.location.pathname,
      ...attribution,
      ...payload,
    });
  } catch {
    /* noop */
  }
}
