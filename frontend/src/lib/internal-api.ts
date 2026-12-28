/**
 * Resolve a origem interna (server-side) do backend FastAPI sem duplicar `/api/v1`.
 * Prioriza variáveis de runtime Docker (`BACKEND_INTERNAL_URL`, `INTERNAL_API_URL`, `API_INTERNAL_URL`).
 */
export function resolveInternalBackendOrigin(): string {
  const candidates = [
    process.env.BACKEND_INTERNAL_URL,
    process.env.INTERNAL_API_URL,
    process.env.API_INTERNAL_URL,
    process.env.NEXT_PUBLIC_API_URL?.startsWith("http")
      ? process.env.NEXT_PUBLIC_API_URL
      : undefined,
  ];

  for (const raw of candidates) {
    const trimmed = (raw || "").trim();
    if (!trimmed || !/^https?:\/\//i.test(trimmed)) continue;
    return trimmed
      .replace(/\/+$/, "")
      .replace(/\/api\/v1$/i, "")
      .replace(/\/api$/i, "");
  }

  return "http://127.0.0.1:8000";
}
