import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { resolveInternalBackendOrigin } from "@/lib/internal-api";

// Controle exclusivo P0: Landing Page Institucional (https://moy.ia.br/)
const LANDING_PAGE_EXACT = new Set(["/"]);

const STUDENT_AREA_PREFIXES = [
  "/dashboard",
  "/agentes",
  "/assinatura",
  "/biblioteca",
  "/caderno-erros",
  "/concursos",
  "/concurso/",
  "/cronograma",
  "/desempenho",
  "/edital-verticalizado",
  "/estudar-banca",
  "/flashcards",
  "/inteligencia-banca",
  "/perfil",
  "/prova-didatica",
  "/questoes",
  "/radar",
  "/redacao",
  "/resumos",
  "/simulados",
  "/tutoriais",
  "/tutor",
  "/vade-mecum",
];

const FEATURE_ROUTE_PREFIXES: Array<{ scope: string; prefixes: string[] }> = [
  { scope: "feature_tutor", prefixes: ["/tutor", "/agentes"] },
  { scope: "feature_simulated_exams", prefixes: ["/simulados"] },
];

function matchesAnyPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (p) =>
      pathname === p ||
      pathname.startsWith(p + "/") ||
      (p.endsWith("/") && pathname.startsWith(p))
  );
}

function isStaticOrInternal(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/manutencao") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    /\.(svg|png|jpg|jpeg|webp|ico|css|js|woff2|woff|ttf)$/i.test(pathname)
  );
}

function applyDynamicNoStoreHeaders(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.headers.set("CDN-Cache-Control", "no-store");
  res.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
  res.headers.set("Pragma", "no-cache");
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Console administrativo: NUNCA bloqueado por manutenção + X-Robots-Tag noindex
  if (pathname === "/gestao" || pathname.startsWith("/gestao/")) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return applyDynamicNoStoreHeaders(res);
  }

  if (isStaticOrInternal(pathname)) {
    return NextResponse.next();
  }

  const backendOrigin = resolveInternalBackendOrigin();

  let snapshot: {
    active_scopes?: string[];
    scopes?: Record<string, { retry_after_seconds?: number | null }>;
  } | null = null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${backendOrigin}/api/v1/health/maintenance`, {
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      snapshot = await res.json();
    }
  } catch {
    // Fail-open em erro transitório de rede para não derrubar estudantes,
    // mas mantendo bypass de cache na landing page para não cristalizar HTML antigo.
    const fallbackRes = NextResponse.next();
    if (LANDING_PAGE_EXACT.has(pathname)) {
      return applyDynamicNoStoreHeaders(fallbackRes);
    }
    return fallbackRes;
  }

  const active = new Set(snapshot?.active_scopes || []);
  if (active.size === 0) {
    const passRes = NextResponse.next();
    if (LANDING_PAGE_EXACT.has(pathname)) {
      return applyDynamicNoStoreHeaders(passRes);
    }
    return passRes;
  }

  let matchedScope: string | null = null;

  if (active.has("global_system")) {
    matchedScope = "global_system";
  } else if (
    active.has("new_signups") &&
    (pathname === "/register" || pathname.startsWith("/register/") || pathname === "/cadastro")
  ) {
    matchedScope = "new_signups";
  } else if (active.has("student_area") && matchesAnyPrefix(pathname, STUDENT_AREA_PREFIXES)) {
    matchedScope = "student_area";
  } else {
    for (const rule of FEATURE_ROUTE_PREFIXES) {
      if (active.has(rule.scope) && matchesAnyPrefix(pathname, rule.prefixes)) {
        matchedScope = rule.scope;
        break;
      }
    }
    if (!matchedScope && active.has("landing_page") && LANDING_PAGE_EXACT.has(pathname)) {
      // Manutenção EXCLUSIVA da Landing Page: /login e área do estudante permanecem 100% livres!
      matchedScope = "landing_page";
    }
  }

  if (!matchedScope) {
    const passRes = NextResponse.next();
    if (LANDING_PAGE_EXACT.has(pathname)) {
      return applyDynamicNoStoreHeaders(passRes);
    }
    return passRes;
  }

  const targetUrl = request.nextUrl.clone();
  targetUrl.pathname = "/manutencao";
  targetUrl.searchParams.set("scope", matchedScope);

  const response = NextResponse.rewrite(targetUrl, { status: 503 });
  applyDynamicNoStoreHeaders(response);
  const retryAfter = snapshot?.scopes?.[matchedScope]?.retry_after_seconds;
  if (typeof retryAfter === "number" && retryAfter > 0) {
    response.headers.set("Retry-After", String(retryAfter));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
