/** @type {import('next').NextConfig} */
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: data:",
  "connect-src 'self' https://olivio.com.br https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://googleads.g.doubleclick.net https://www.google.com https://cloudflareinsights.com",
  "frame-src 'self' https://www.googletagmanager.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const GLOBAL_SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
];

const PRIVATE_NOINDEX_HEADERS = [
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
];

const PRIVATE_PATHS = [
  "/dashboard/:path*",
  "/questoes/:path*",
  "/simulados/:path*",
  "/caderno-erros/:path*",
  "/flashcards/:path*",
  "/vade-mecum/:path*",
  "/resumos/:path*",
  "/redacao/:path*",
  "/tutor/:path*",
  "/inteligencia-banca/:path*",
  "/estudar-banca/:path*",
  "/desempenho/:path*",
  "/assinatura/:path*",
  "/perfil/:path*",
  "/tutoriais/:path*",
  "/sessao/:path*",
  "/cronograma/:path*",
  "/edital-verticalizado/:path*",
  "/biblioteca/:path*",
  "/concursos/disponiveis/:path*",
  "/agentes/:path*",
  "/gestao/:path*",
  "/admin/:path*",
  "/design-system/:path*",
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "standalone",
  experimental: { cpus: 1 },
  async redirects() {
    if (process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL === "true") {
      return [
        {
          source: "/politica-de-privacidade",
          destination: "/politica-de-privacidade-moy",
          permanent: true,
        },
      ];
    }
    return [];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: GLOBAL_SECURITY_HEADERS,
      },
      ...PRIVATE_PATHS.map((source) => ({
        source,
        headers: PRIVATE_NOINDEX_HEADERS,
      })),
    ];
  },
};

module.exports = nextConfig;
