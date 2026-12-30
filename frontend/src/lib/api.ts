const API_BASE_URL = "/api/v1";

interface RequestOptions extends RequestInit {
  token?: string;
}

export function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)moy_csrf_token=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export function getCsrfHeaders(): Record<string, string> {
  const csrf = getCsrfToken();
  return csrf ? { "X-CSRF-Token": csrf } : {};
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { token, headers = {}, ...rest } = options;

  const authHeaders: Record<string, string> = {};
  if (token) {
    authHeaders["Authorization"] = `Bearer ${token}`;
  }
  if (typeof document !== "undefined") {
    const method = (rest.method || "GET").toUpperCase();
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      const m = document.cookie.match(/(?:^|;\s*)moy_csrf_token=([^;]+)/);
      if (m) authHeaders["X-CSRF-Token"] = decodeURIComponent(m[1]);
    }
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...headers,
    },
    ...rest,
  });

  if (!response.ok) {
    let errorMessage = "Não foi possível concluir esta ação. Tente novamente.";
    let errorCode: string | null = null;
    let errorDetailObj: Record<string, any> | null = null;

    try {
      const errorData = await response.json();
      if (errorData?.detail && typeof errorData.detail === "object") {
        errorDetailObj = errorData.detail;
        errorCode = errorData.detail.code || null;
        errorMessage = errorData.detail.message || errorMessage;
      } else {
        errorMessage = errorData.detail || errorData.message || errorMessage;
      }
    } catch {
      try {
        const text = await response.text();
        if (text && text.length < 300) {
          errorMessage = text;
        }
      } catch {
        // Ignora
      }
    }

    if (
      response.status === 401 ||
      (typeof errorMessage === "string" && errorMessage.trim().toLowerCase() === "not authenticated")
    ) {
      errorMessage = "Não foi possível confirmar seu acesso. Entre novamente ou tente outra vez.";
    }

    if (response.status === 403 && errorCode === "ACCESS_EXPIRED") {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("olivio:access-expired"));
      }
    }

    if (
      response.status === 403 &&
      (errorCode === "PLAN_UPGRADE_REQUIRED" ||
        errorCode === "PLAN_QUOTA_EXCEEDED" ||
        errorCode === "SUBSCRIPTION_PAUSED")
    ) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("olivio:plan-upgrade-required", {
            detail: errorDetailObj || { code: errorCode, message: errorMessage },
          })
        );
      }
    }

    const err: any = new Error(errorMessage);
    err.status = response.status;
    err.code = errorCode;
    throw err;
  }

  if (response.status === 204) {
    return {} as T;
  }

  const text = await response.text();
  if (!text) {
    return {} as T;
  }
  return JSON.parse(text) as T;
}
