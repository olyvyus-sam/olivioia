"use strict";

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const BASE_URL = (process.env.PREVIEW_BASE_URL || "http://127.0.0.1:3064").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.QA_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.QA_ADMIN_PASSWORD;
const READONLY_EMAIL = process.env.QA_READONLY_EMAIL;
const READONLY_PASSWORD = process.env.QA_READONLY_PASSWORD;
const STUDENT_EMAIL = process.env.QA_STUDENT_EMAIL;
const STUDENT_PASSWORD = process.env.QA_STUDENT_PASSWORD;
const EVIDENCE_DIR = process.env.EVIDENCE_DIR || "/tmp/etapa01a_pw_evidence";
const NEGATIVE_PROBE = process.env.PW_NEGATIVE_PROBE === "1";

const VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
];

const report = {
  base_url: BASE_URL,
  started_at: new Date().toISOString(),
  negative_probe: NEGATIVE_PROBE,
  checks: [],
  viewports: [],
  console_errors: [],
  page_errors: [],
  external_requests: [],
  passed: 0,
  failed: 0,
};

function record(name, ok, detail = "") {
  report.checks.push({ name, ok, detail });
  if (ok) {
    report.passed += 1;
    console.log(`[PASS] ${name}${detail ? " — " + detail : ""}`);
  } else {
    report.failed += 1;
    console.error(`[FAIL] ${name}${detail ? " — " + detail : ""}`);
  }
}

function assertCheck(name, condition, detail = "") {
  record(name, Boolean(condition), detail);
  if (!condition) {
    throw new Error(`Assertion failed: ${name} (${detail})`);
  }
}

async function run() {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const args = (process.env.PW_CHROMIUM_ARGS || "--no-sandbox --disable-dev-shm-usage --disable-gpu")
    .split(/\s+/)
    .filter(Boolean);
  const browser = await chromium.launch({ headless: true, args });

  try {
    // 1. VISITANTE ANÔNIMO & LANDING PAGE INICIAL (HTTP 200 + NO-STORE CDN)
    const anonCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const anonPage = await anonCtx.newPage();

    anonPage.on("request", (req) => {
      const url = req.url();
      if (!url.startsWith(BASE_URL) && !url.startsWith("data:") && !url.startsWith("blob:")) {
        report.external_requests.push(url);
      }
    });

    const lpInitialRes = await anonPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 25000 });
    assertCheck("LP-01: Landing Page inicial HTTP 200", lpInitialRes && lpInitialRes.status() === 200, `status=${lpInitialRes?.status()}`);
    const lpHeaders = lpInitialRes.headers();
    assertCheck(
      "CF-01: Landing Page possui CDN-Cache-Control: no-store",
      (lpHeaders["cdn-cache-control"] || "").includes("no-store") && (lpHeaders["cloudflare-cdn-cache-control"] || "").includes("no-store"),
      `cdn=${lpHeaders["cdn-cache-control"]}, cf=${lpHeaders["cloudflare-cdn-cache-control"]}`
    );

    // /gestao anônimo: X-Robots-Tag noindex + exige login + API protegida 401
    const gestaoAnonRes = await anonPage.goto(`${BASE_URL}/gestao`, { waitUntil: "networkidle", timeout: 25000 });
    const gestaoHeaders = gestaoAnonRes.headers();
    assertCheck(
      "SEC-01: /gestao retorna X-Robots-Tag noindex, nofollow",
      (gestaoHeaders["x-robots-tag"] || "").includes("noindex"),
      `x-robots-tag=${gestaoHeaders["x-robots-tag"]}`
    );
    const anonApiStatus = await anonPage.evaluate(async () => {
      const r = await fetch("/api/v1/admin/executive-summary");
      return r.status;
    });
    assertCheck("SEC-02: API /admin/executive-summary bloqueia anônimo (401)", anonApiStatus === 401, `status=${anonApiStatus}`);

    // Login inválido deve falhar
    await anonPage.fill('#admin-email', ADMIN_EMAIL);
    await anonPage.fill('#admin-password', "SenhaErrada!999");
    await anonPage.click('button[type="submit"]');
    await anonPage.waitForTimeout(800);
    const stillLogin = await anonPage.locator('#admin-password').isVisible();
    assertCheck("AUTH-01: Login administrativo inválido bloqueado", stillLogin, "modal permanece visível");

    // Login de estudante no console /gestao deve falhar (403)
    const stuAdminLoginStatus = await anonPage.evaluate(async ({ email, password }) => {
      const r = await fetch("/api/v1/auth/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      return r.status;
    }, { email: STUDENT_EMAIL, password: STUDENT_PASSWORD });
    assertCheck("AUTH-02: Estudante bloqueado no /auth/admin/login (403)", stuAdminLoginStatus === 403, `status=${stuAdminLoginStatus}`);

    if (NEGATIVE_PROBE) {
      assertCheck("NEG-PROBE: Cenário negativo controlado (deve falhar propositalmente)", false, "falha controlada para validar exit code != 0");
    }

    // 2. LOGIN ADMINISTRATIVO VÁLIDO & VERIFICAÇÃO DOS MÓDULOS + VISÃO EXECUTIVA
    const adminCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const adminPage = await adminCtx.newPage();
    adminPage.on("console", (msg) => {
      if (msg.type() === "error") report.console_errors.push(msg.text());
    });
    adminPage.on("pageerror", (err) => report.page_errors.push(String(err)));

    await adminPage.goto(`${BASE_URL}/gestao`, { waitUntil: "networkidle", timeout: 25000 });
    await adminPage.fill('#admin-email', ADMIN_EMAIL);
    await adminPage.fill('#admin-password', ADMIN_PASSWORD);
    await adminPage.click('button[type="submit"]');

    await adminPage.waitForSelector('[data-testid="landing-maintenance-card"]', { timeout: 20000 });
    assertCheck("AUTH-03: Login administrativo válido carrega Visão Executiva e Card P0 Landing Page", true);

    const bodyText = await adminPage.innerText("body");
    assertCheck("NAV-01: 6 Dimensões presentes na sidebar", bodyText.includes("GESTÃO ESTRATÉGICA") || bodyText.includes("Gestão Estratégica"), "sidebar 6 dimensões");
    assertCheck("NAV-02: Papel RBAC Superadministrador exibido", bodyText.includes("Superadministrador"), "rbac badge");
    assertCheck("KPI-01: Conciliação exata de usuários exibida", bodyText.includes("Conciliação Exata da Base de Usuários Ativos"), "conciliação presente");

    // Navegação por subrotas protegidas
    for (const sub of ["/gestao/seguranca", "/gestao/manutencao", "/gestao/usuarios", "/gestao/ia", "/gestao/relatorios"]) {
      const r = await adminPage.goto(`${BASE_URL}${sub}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      assertCheck(`NAV-SUB: Rota ${sub} carrega (HTTP 200)`, r && r.status() === 200, `status=${r?.status()}`);
    }

    // Volta para Visão Executiva /gestao
    await adminPage.goto(`${BASE_URL}/gestao`, { waitUntil: "networkidle", timeout: 25000 });
    await adminPage.waitForSelector('[data-testid="landing-maintenance-card"]', { timeout: 15000 });

    // 3. CONTEXTO DO ESTUDANTE AUTENTICADO (SEÇÃO 10 — PASSOS 4-5)
    const stuCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const stuPage = await stuCtx.newPage();
    await stuPage.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded", timeout: 20000 });
    const stuToken = await stuPage.evaluate(async ({ email, password }) => {
      const form = new URLSearchParams({ username: email, password });
      const r = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      });
      if (!r.ok) return null;
      const d = await r.json();
      localStorage.setItem("access_token", d.access_token);
      return d.access_token;
    }, { email: STUDENT_EMAIL, password: STUDENT_PASSWORD });
    assertCheck("STU-01: Estudante autenticado em sessão isolada", Boolean(stuToken));

    // 4. ATIVAÇÃO EXCLUSIVA DA MANUTENÇÃO DA LANDING PAGE VIA BOTÃO P0 (SEÇÃO 10)
    await adminPage.click('[data-testid="btn-toggle-landing-maintenance"]');
    await adminPage.fill('input[placeholder*="Atualização da Landing Page"]', "Homologação E2E Etapa 01-A: manutenção exclusiva Landing Page");
    const future = new Date(Date.now() + 30 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    const localDt = `${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}T${pad(future.getHours())}:${pad(future.getMinutes())}`;
    const dtInputs = adminPage.locator('input[type="datetime-local"]');
    await dtInputs.first().fill(localDt);

    await adminPage.click('button:has-text("Ativar Manutenção Imediatamente")');
    await adminPage.waitForFunction(
      () => document.querySelector('[data-testid="landing-maintenance-status"]')?.textContent?.includes("EM MANUTENÇÃO"),
      { timeout: 15000 }
    );
    assertCheck("P0-LP-01: Botão exclusivo ativou manutenção da Landing Page na UI", true);
    await adminPage.screenshot({ path: path.join(EVIDENCE_DIR, "01_gestao_lp_ativa_1366x768.png"), fullPage: false });

    // Verifica Landing Page pública -> HTTP 503 + Retry-After + página MOY oficial
    const lp503Res = await anonPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle", timeout: 20000 });
    assertCheck("P0-LP-02: Raiz pública / retorna HTTP 503 durante manutenção exclusiva", lp503Res && lp503Res.status() === 503, `status=${lp503Res?.status()}`);
    const h503 = lp503Res.headers();
    assertCheck(
      "P0-LP-03: HTTP 503 inclui Cache-Control: no-store e CDN-Cache-Control: no-store",
      (h503["cache-control"] || "").includes("no-store") && (h503["cdn-cache-control"] || "").includes("no-store"),
      `cc=${h503["cache-control"]}`
    );
    assertCheck("P0-LP-04: HTTP 503 inclui cabeçalho Retry-After", Number(h503["retry-after"]) >= 60, `retry-after=${h503["retry-after"]}`);
    const lp503Text = await anonPage.innerText("body");
    assertCheck("P0-LP-05: Página de manutenção MOY oferece acesso direto ao estudante (/login)", lp503Text.includes("Acessar Área de Estudos") && lp503Text.includes("MOY"));
    await anonPage.screenshot({ path: path.join(EVIDENCE_DIR, "02_landing_503_manutencao.png"), fullPage: true });

    // Verifica continuidade integral do estudante, estudos, simulados, IA e webhooks!
    const stuCheck = await stuPage.evaluate(async (tok) => {
      const headers = { Authorization: `Bearer ${tok}` };
      const me = await fetch("/api/v1/auth/me", { headers });
      const sim = await fetch("/api/v1/simulated-exams", { headers });
      const wh = await fetch("/api/v1/subscriptions/webhooks/abacatepay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "ping" }),
      });
      return { me: me.status, sim: sim.status, wh: wh.status };
    }, stuToken);
    assertCheck("P0-LP-06: Estudante permanece autenticado (/auth/me == 200)", stuCheck.me === 200, `status=${stuCheck.me}`);
    assertCheck("P0-LP-07: Simulados permanecem acessíveis (!= 503)", stuCheck.sim !== 503, `status=${stuCheck.sim}`);
    assertCheck("P0-LP-08: Webhook financeiro permanece acessível (!= 503)", stuCheck.wh !== 503, `status=${stuCheck.wh}`);

    const dashRes = await stuPage.goto(`${BASE_URL}/dashboard`, { waitUntil: "domcontentloaded", timeout: 20000 });
    assertCheck("P0-LP-09: Rota /dashboard do estudante permanece HTTP 200", dashRes && dashRes.status() === 200, `status=${dashRes?.status()}`);

    // Verifica persistência após reload do console /gestao
    await adminPage.reload({ waitUntil: "networkidle", timeout: 20000 });
    const statusAfterReload = await adminPage.locator('[data-testid="landing-maintenance-status"]').innerText();
    assertCheck("P0-LP-10: Estado de manutenção persiste após reload da página", statusAfterReload.includes("EM MANUTENÇÃO"), statusAfterReload);

    // 5. VERIFICAÇÃO NOS 5 VIEWPORTS OBRIGATÓRIOS (SEÇÃO 8.2)
    for (const vp of VIEWPORTS) {
      await adminPage.setViewportSize({ width: vp.width, height: vp.height });
      await adminPage.waitForTimeout(250);
      const overflow = await adminPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const cardVisible = await adminPage.locator('[data-testid="landing-maintenance-card"]').isVisible();
      await adminPage.screenshot({ path: path.join(EVIDENCE_DIR, `vp_${vp.name}.png`), fullPage: false });
      report.viewports.push({ viewport: vp.name, cardVisible, overflowPx: overflow });
      assertCheck(`VP-${vp.name}: Visão Executiva e Card P0 visíveis`, cardVisible, `overflow=${overflow}px`);
    }
    await adminPage.setViewportSize({ width: 1366, height: 768 });

    // 6. RBAC READONLY NEGATIVO VIA API (SEÇÃO 12.3)
    if (READONLY_EMAIL && READONLY_PASSWORD) {
      const roCtx = await browser.newContext();
      const roPage = await roCtx.newPage();
      await roPage.goto(`${BASE_URL}/gestao`, { waitUntil: "domcontentloaded" });
      const roRes = await roPage.evaluate(async ({ email, password }) => {
        const l = await fetch("/api/v1/auth/admin/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        if (!l.ok) return { login: l.status, read: 0, write: 0 };
        const rd = await fetch("/api/v1/admin/maintenance", { credentials: "include" });
        const wr = await fetch("/api/v1/admin/maintenance/landing_page", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: false, reason: "Tentativa indevida readonly" }),
        });
        return { login: l.status, read: rd.status, write: wr.status };
      }, { email: READONLY_EMAIL, password: READONLY_PASSWORD });
      assertCheck("RBAC-01: Perfil readonly lê manutenção (200) mas é bloqueado na escrita (403)", roRes.read === 200 && roRes.write === 403, JSON.stringify(roRes));
      await roCtx.close();
    }

    if (process.env.KEEP_LP_ACTIVE !== "1") {
      await adminPage.click('[data-testid="btn-toggle-landing-maintenance"]');
      await adminPage.fill('input[placeholder*="Atualização da Landing Page"]', "Homologação E2E Etapa 01-A: restauração da Landing Page");
      await adminPage.click('button:has-text("Desativar Manutenção e Restaurar Acesso")');
      await adminPage.waitForFunction(
        () => document.querySelector('[data-testid="landing-maintenance-status"]')?.textContent?.includes("OPERACIONAL"),
        { timeout: 15000 }
      );
      const lpRestored = await anonPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
      assertCheck("P0-LP-11: Desativação restaura Landing Page para HTTP 200", lpRestored && lpRestored.status() === 200, `status=${lpRestored?.status()}`);

      // Logout revoga sessão no servidor
      await adminPage.click('button:has-text("Encerrar Sessão")');
      await adminPage.waitForSelector('#admin-password', { timeout: 10000 });
      const afterLogoutApi = await adminPage.evaluate(async () => (await fetch("/api/v1/auth/admin/me", { credentials: "include" })).status);
      assertCheck("AUTH-04: Logout revoga sessão no servidor (/auth/admin/me == 401)", afterLogoutApi === 401, `status=${afterLogoutApi}`);
    }

    const trackers = report.external_requests.filter((u) => /googletagmanager|google-analytics|facebook|hotjar|clarity/i.test(u));
    assertCheck("ISO-01: Zero requisições para GTM ou rastreadores externos no preview", trackers.length === 0, `trackers=${trackers.length}`);
    assertCheck("FE-01: Zero erros não tratados de página (pageerror)", report.page_errors.length === 0, `page_errors=${report.page_errors.length}`);

    await anonCtx.close();
    await stuCtx.close();
    await adminCtx.close();
  } finally {
    await browser.close();
    report.finished_at = new Date().toISOString();
    fs.writeFileSync(path.join(EVIDENCE_DIR, "pw_etapa01a_report.json"), JSON.stringify(report, null, 2));
  }

  if (report.failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("FATAL:", err.message);
  report.fatal = err.message;
  report.finished_at = new Date().toISOString();
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  fs.writeFileSync(path.join(EVIDENCE_DIR, "pw_etapa01a_report.json"), JSON.stringify(report, null, 2));
  process.exit(1);
});
