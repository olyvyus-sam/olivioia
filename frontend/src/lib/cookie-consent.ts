"use client";

export interface CookiePreferences {
  essential: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
  sessionId: string;
  version: string;
}

const COOKIE_STORAGE_KEY = "olivio_cookie_prefs_v1";

export interface CookieAuditItem {
  name: string;
  provider: string;
  category: "Essenciais" | "Funcionalidade" | "Análise e desempenho" | "Marketing e publicidade";
  purpose: string;
  retention: string;
  activation: string;
}

export const COOKIE_AUDIT_INVENTORY: CookieAuditItem[] = [
  {
    name: "access_token / refresh_token",
    provider: "Moy IA (próprio)",
    category: "Essenciais",
    purpose: "Autenticação segura e manutenção da sessão logada do estudante.",
    retention: "Sessão / até 30 dias",
    activation: "Sempre ativo (estritamente necessário)",
  },
  {
    name: "olivio_cookie_prefs_v1",
    provider: "Moy IA (próprio)",
    category: "Essenciais",
    purpose: "Armazena as preferências de privacidade e cookies escolhidas pelo visitante.",
    retention: "12 meses",
    activation: "Sempre ativo após escolha",
  },
  {
    name: "olivio-theme / contexto de estudo",
    provider: "Moy IA (próprio)",
    category: "Funcionalidade",
    purpose: "Lembra preferência de tema claro/escuro e concurso ativo na interface.",
    retention: "Persistente no navegador",
    activation: "Mediante preferência de funcionalidade",
  },
  {
    name: "_ga / GTM-54Q4D3PR (analytics)",
    provider: "Google LLC (Tag Manager / Analytics)",
    category: "Análise e desempenho",
    purpose: "Métricas agregadas de navegação, desempenho de páginas e melhoria da plataforma.",
    retention: "Até 14 meses",
    activation: "Bloqueado até consentimento explícito",
  },
  {
    name: "_gcl_aw / AW-18613931323",
    provider: "Google Ads (Google LLC)",
    category: "Marketing e publicidade",
    purpose: "Atribuição de campanhas de pesquisa e medição de conversões de teste gratuito.",
    retention: "90 dias",
    activation: "Bloqueado até consentimento explícito",
  },
];

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = localStorage.getItem("olivio_cookie_sid");
    if (existing) return existing;
    const generated = `sid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("olivio_cookie_sid", generated);
    return generated;
  } catch {
    return `sid_${Date.now().toString(36)}`;
  }
}

export function getSavedCookiePreferences(): CookiePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(COOKIE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CookiePreferences;
  } catch {
    return null;
  }
}

export function applyConsentToGoogle(prefs: CookiePreferences): void {
  if (typeof window === "undefined") return;
  const w = window as unknown as {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: Array<Record<string, unknown>>;
  };
  const consentState = {
    ad_storage: prefs.marketing ? "granted" : "denied",
    ad_user_data: prefs.marketing ? "granted" : "denied",
    ad_personalization: prefs.marketing ? "granted" : "denied",
    analytics_storage: prefs.analytics ? "granted" : "denied",
    functionality_storage: prefs.functional ? "granted" : "denied",
    security_storage: "granted",
  };
  if (typeof w.gtag === "function") {
    w.gtag("consent", "update", consentState);
  }
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({
    event: "olivio_consent_updated",
    ...consentState,
  });
}

export async function saveCookiePreferences(
  choices: { functional: boolean; analytics: boolean; marketing: boolean },
  method: "accept_all" | "essential_only" | "custom"
): Promise<CookiePreferences> {
  const prefs: CookiePreferences = {
    essential: true,
    functional: choices.functional,
    analytics: choices.analytics,
    marketing: choices.marketing,
    updatedAt: new Date().toISOString(),
    sessionId: getOrCreateSessionId(),
    version: "1.0",
  };

  try {
    localStorage.setItem(COOKIE_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* noop */
  }

  applyConsentToGoogle(prefs);

  try {
    await fetch("/api/v1/privacy/cookies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: prefs.sessionId,
        functional: prefs.functional,
        analytics: prefs.analytics,
        marketing: prefs.marketing,
        choice_method: method,
      }),
    });
  } catch {
    /* não bloqueia UX se offline */
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("olivio:cookie-consent-changed", { detail: prefs }));
  }

  return prefs;
}

export function trialAttribution(): Record<string,string> {
  try {
    const id = getSavedCookiePreferences()?.analytics && sessionStorage.getItem("moy.journey");
    if (id) return {"X-Moy-Trial-Session": id};
  } catch { /* cadastro também funciona sem armazenamento */ }
  return {};
}

export function recordJourney(event: "visit" | "cta" | "register" | "modal" | "plan", plan?: string) {
  try {
    if (!getSavedCookiePreferences()?.analytics) return;
    const key = "moy.journey";
    const session = sessionStorage.getItem(key) || crypto.randomUUID();
    sessionStorage.setItem(key, session);
    const csrf = document.cookie.match(/(?:^|; )moy_csrf_token=([^;]+)/)?.[1];
    void fetch("/api/v1/subscriptions/journey", {
      method: "POST", keepalive: true, credentials: "same-origin",
      headers: {"Content-Type":"application/json", "X-CSRF-Token": decodeURIComponent(csrf || "")},
      body: JSON.stringify({event, session, plan, consent:true}),
    }).catch(() => {});
  } catch { /* A navegação independe de telemetria. */ }
}
