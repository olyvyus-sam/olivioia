/**
 * B1.3 — Autenticação administrativa 100% via cookie HttpOnly (`moy_admin_session`) + CSRF double-submit (`X-CSRF-Token`).
 * Zero armazenamento de tokens em localStorage ou sessionStorage.
 */
export const ADMIN_CSRF_COOKIE = "moy_csrf_token";

export interface AdminMeProfile {
  id: string;
  full_name: string;
  email: string;
  rbac_role: string;
  rbac_role_label: string;
  permissions: string[];
  session_id?: string | null;
  expires_at?: string | null;
  active_sessions_count?: number;
  mfa_verified?: boolean;
  mfa_enabled?: boolean;
}

export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)moy_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function getAdminToken(): string | null {
  // B1.3: credencial de sessão trafega exclusivamente em cookie HttpOnly.
  return null;
}

export function setAdminToken(_token: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("olivio:admin-session-changed"));
}

export function clearAdminToken(silent = false): void {
  if (typeof window === "undefined") return;
  // Limpa eventuais resíduos legados sem jamais ler ou gravar novos tokens
  try {
    window.localStorage.removeItem("olivio_admin_token");
  } catch {
    // ignore
  }
  if (!silent) {
    window.dispatchEvent(new CustomEvent("olivio:admin-session-changed"));
  }
}

export async function adminLogin(email: string, password: string): Promise<string> {
  const res = await fetch("/api/v1/auth/admin/login", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    let msg = "Falha na autenticação administrativa.";
    try {
      const errData = await res.json();
      msg = errData.detail || errData.message || msg;
    } catch {
      // ignore parse error
    }
    throw new Error(msg);
  }

  const data = await res.json();
  if (!data?.access_token) {
    throw new Error("Token administrativo não recebido.");
  }
  // Sessão principal agora trafega via cookie HttpOnly; mantemos fallback em storage apenas para clientes legados
  setAdminToken(data.access_token);
  return data.access_token;
}

export async function adminLogout(): Promise<void> {
  const token = getAdminToken();
  const headers: Record<string, string> = {};
  const csrf = getCsrfTokenFromCookie();
  if (csrf) {
    headers["X-CSRF-Token"] = csrf;
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  try {
    await fetch("/api/v1/auth/admin/logout", {
      method: "POST",
      credentials: "include",
      headers,
    });
  } catch {
    // Mesmo em erro de rede, limpa o estado local
  } finally {
    clearAdminToken();
  }
}

export async function fetchAdminMe(): Promise<AdminMeProfile> {
  return fetchAdminApi<AdminMeProfile>("/auth/admin/me");
}

export async function fetchAdminApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const method = (options.method || "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !headers["X-CSRF-Token"]) {
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      headers["X-CSRF-Token"] = csrfToken;
    }
  }
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`/api/v1${endpoint}`, {
    ...options,
    credentials: "include",
    headers,
  });

  if (response.status === 401 || response.status === 403) {
    if (response.status === 401) {
      clearAdminToken(true);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("olivio:admin-auth-required"));
      }
    }
    let detail =
      response.status === 403
        ? "Permissão insuficiente para esta operação administrativa."
        : "Sessão administrativa inválida ou expirada.";
    try {
      const errData = await response.json();
      detail = errData.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  if (!response.ok) {
    let errorMessage = `Erro na API gerencial (${response.status})`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorData.message || errorMessage;
    } catch {
      // ignore
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return {} as T;
  }
  return response.json();
}
