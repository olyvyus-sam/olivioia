export type AllowedPlanCode = "trimestral" | "semestral" | "anual";

const STORAGE_KEY = "moy_pending_plan";
const TTL_MS = 2 * 60 * 60 * 1000; // 2 horas
const ALLOWED_PLANS: readonly AllowedPlanCode[] = ["trimestral", "semestral", "anual"];

export function normalizeAllowedPlan(raw: string | null | undefined): AllowedPlanCode | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  return (ALLOWED_PLANS as readonly string[]).includes(val) ? (val as AllowedPlanCode) : null;
}

export function savePendingPlan(raw: string | null | undefined): AllowedPlanCode | null {
  const normalized = normalizeAllowedPlan(raw);
  if (!normalized || typeof window === "undefined") return null;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ plan: normalized, expiresAt: Date.now() + TTL_MS })
    );
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function readPendingPlan(): AllowedPlanCode | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    if (raw.startsWith("{")) {
      const parsed = JSON.parse(raw) as { plan?: string; expiresAt?: number };
      const normalized = normalizeAllowedPlan(parsed.plan);
      if (!normalized || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
        window.localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return normalized;
    }
    const legacy = normalizeAllowedPlan(raw);
    if (!legacy) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return legacy;
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

export function clearPendingPlan(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
