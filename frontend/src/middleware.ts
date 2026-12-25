import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const LANDING_PAGE_EXACT = new Set([
  "/",
  "/planos",
  "/sobre",
  "/contato",
  "/teste-gratis",
  "/bancas",
  "/guias",
  "/analise-de-edital",
  "/flashcards-para-concursos",
  "/inteligencia-artificial",
  "/plano-de-estudos",
  "/questoes-de-concursos",
  "/redacao-para-concursos",
  "/simulados-inteligentes",
]);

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
  "/questoes",
  "/redacao",
  "/resumos",
  "/simulados",
  "/tutoriais",
  "/tutor",
  "/vade-mecum",
];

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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Console administrativo: NUNCA bloqueado por manutenção + X-Robots-Tag noindex
  if (pathname === "/gestao" || pathname.startsWith("/gestao/")) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    return res;
  }

  if (isStaticOrInternal(pathname)) {
    return NextResponse.next();
  }

  // Consulta estado real de manutenção no backend (server-side, sem cache)
  const internalApi =
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";

  let snapshot: {
    active_scopes?: string[];
    scopes?: Record<string, { retry_after_seconds?: number | null }>;
  } | null = null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${internalApi.replace(/\/$/, "")}/api/v1/health/maintenance`, {
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      snapshot = await res.json();
    }
  } catch {
    // Fail-open em erro transitório de rede para não derrubar estudantes
    return NextResponse.next();
  }

  const active = new Set(snapshot?.active_scopes || []);
  if (active.size === 0) {
    const passRes = NextResponse.next();
    if (LANDING_PAGE_EXACT.has(pathname)) {
      passRes.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
      passRes.headers.set("CDN-Cache-Control", "no-store");
      passRes.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
    }
    return passRes;
  }

  let matchedScope: string | null = null;

  if (active.has("global_system")) {
    matchedScope = "global_system";
  } else if (active.has("new_signups") && (pathname === "/register" || pathname.startsWith("/register/"))) {
    matchedScope = "new_signups";
  } else if (active.has("student_area") && STUDENT_AREA_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/") || (p.endsWith("/") && pathname.startsWith(p)))) {
    matchedScope = "student_area";
  } else if (active.has("landing_page") && LANDING_PAGE_EXACT.has(pathname)) {
    // Manutenção EXCLUSIVA da Landing Page: /login e área do estudante permanecem 100% livres!
    matchedScope = "landing_page";
  }

  if (!matchedScope) {
    const passRes = NextResponse.next();
    if (LANDING_PAGE_EXACT.has(pathname)) {
      passRes.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
      passRes.headers.set("CDN-Cache-Control", "no-store");
      passRes.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
    }
    return passRes;
  }

  const targetUrl = request.nextUrl.clone();
  targetUrl.pathname = "/manutencao";
  targetUrl.searchParams.set("scope", matchedScope);

  const response = NextResponse.rewrite(targetUrl, { status: 503 });
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  response.headers.set("CDN-Cache-Control", "no-store");
  response.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
  response.headers.set("Pragma", "no-cache");
  const retryAfter = snapshot?.scopes?.[matchedScope]?.retry_after_seconds;
  if (typeof retryAfter === "number" && retryAfter > 0) {
    response.headers.set("Retry-After", String(retryAfter));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
