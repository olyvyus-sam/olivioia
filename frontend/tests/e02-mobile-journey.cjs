const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");

const baseUrl = process.env.E02_BASE_URL || "http://127.0.0.1:3000";
const baseOrigin = new URL(baseUrl).origin;
const examId = "e02-mobile-exam";
const noticeId = "e02-mobile-notice";
const positionId = "e02-mobile-position";
const pendingFields = [
  { label: "Conteúdo programático", status: "Aguardando validação", effects: ["Cronograma", "Questões"], why: "O programa oficial ainda não foi localizado.", action: "Envie o anexo oficial." },
  { label: "Data da prova", status: "Não identificada", effects: ["Planejamento por data"], why: "A data não consta na versão disponível.", action: "Acompanhe a publicação oficial." },
  { label: "Remuneração", status: "Pendente", effects: ["Comparação de cargos"], why: "O valor precisa ser confirmado.", action: "Envie a retificação se houver." },
  { label: "Critério de aprovação", status: "Pendente", effects: ["Simulados de corte"], why: "A regra não está comprovada.", action: "Consulte o edital completo." },
  { label: "Pesos", status: "Pendente", effects: ["Pontuação estimada"], why: "Os pesos ainda não foram localizados.", action: "Envie o quadro de provas." },
  { label: "Escolaridade", status: "Pendente", effects: ["Elegibilidade"], why: "A escolaridade precisa de validação.", action: "Envie o anexo do cargo." },
  { label: "Vagas", status: "Pendente", effects: ["Comparação de cargos"], why: "A quantidade não está comprovada.", action: "Acompanhe retificações." },
];
const position = {
  id: positionId,
  title: "Analista de Homologação",
  education_level: "Superior",
  vacancies_direct: 2,
  salary_raw: "Não informado",
};
const exam = {
  id: examId,
  title: "Concurso sintético 2026",
  organization: "Órgão de Homologação",
  board_name: "FGV",
  notice_number: "114/2025",
  notice_id: noticeId,
  notice_version: 1,
  year: 2026,
  positions: [position],
  user_position_id: positionId,
  is_in_user_exams: true,
  has_validated_syllabus: false,
  disciplines: [],
};

let uploadMode = "success";
let uploadSeen = false;
let servedReadyContext = false;
let contextReads = 0;
const errors = [];
const pendingStatus = {
  status: "pending",
  message: "O programa oficial ainda precisa ser confirmado.",
  pending_fields: pendingFields,
  pending_fields_total: pendingFields.length,
  tools: [
    { label: "Cronograma", available: false },
    { label: "Questões do edital", available: false },
    { label: "Leitura de material", available: true },
  ],
};
const readyStatus = {
  status: "complete",
  message: "Conteúdo programático validado no escopo dos documentos disponíveis.",
  pending_fields: [],
  pending_fields_total: 0,
  tools: [
    { label: "Cronograma", available: true },
    { label: "Questões do edital", available: true },
    { label: "Leitura de material", available: true },
  ],
};

function currentContext() {
  const documentStatus = uploadSeen && uploadMode === "success" ? readyStatus : pendingStatus;
  if (documentStatus === readyStatus) servedReadyContext = true;
  return {
    has_active_context: true,
    exam: {
      id: examId,
      title: exam.title,
      organization: exam.organization,
      year: exam.year,
      board_name: exam.board_name,
      notice_number: exam.notice_number,
    },
    position,
    available_positions: [position],
    disciplines: [],
    document_status: documentStatus,
  };
}

async function fulfillJson(route, body, status = 200) {
  return route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

async function runJourney(page, viewport, mode) {
  uploadMode = mode;
  uploadSeen = false;
  servedReadyContext = false;
  contextReads = 0;
  errors.length = 0;
  await page.setViewportSize(viewport);
  await page.goto(`${baseUrl}/concursos?documento=${examId}&position_id=${positionId}`, { waitUntil: "networkidle" });
  const status = page.getByRole("status", { name: "Situação da validação do edital" });
  await status.waitFor({ timeout: 15000 });

  // The query parameter intentionally opens the complement modal. Close it
  // briefly to inspect the pending state, then reopen it through the context link.
  const closeModal = page.getByRole("button", { name: "Fechar" });
  if (await closeModal.count()) await closeModal.first().click();
  await status.getByText(`Informações do edital ainda em confirmação (${pendingFields.length})`).click();
  for (const field of pendingFields) {
    await status.getByText(field.label, { exact: false }).first().waitFor();
    await status.getByText(field.why, { exact: true }).waitFor();
    for (const effect of field.effects) await status.getByText(effect, { exact: false }).first().waitFor();
    await status.getByText(field.action, { exact: true }).waitFor();
  }
  await status.getByText("Ferramentas que dependem do conteúdo ainda não validado permanecem indisponíveis; as demais continuam acessíveis.", { exact: true }).waitFor();
  await status.getByRole("link", { name: "Enviar documento complementar do concurso" }).click();
  await page.getByText("Subir novo documento relativo ao edital", { exact: false }).waitFor();

  const selectors = page.locator("select");
  const positionSelect = selectors.nth(1);
  const selectedPosition = await positionSelect.inputValue();
  assert.equal(selectedPosition, positionId, "The active cargo must survive the complement-upload link.");
  const file = page.locator('input[type="file"]');
  await file.setInputFiles({
    name: "complemento-sintetico.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 synthetic fixture"),
  });

  const submit = page.getByRole("button", { name: "Enviar Documento do Edital" });
  const click = submit.click();
  if (mode === "success") {
    await page.getByText("Ingerindo e indexando...", { exact: true }).waitFor();
    await click;
    await page.getByText(/Documento recebido e validado/).waitFor();
    await status.getByText(/Conteúdo programático validado/).waitFor();
    assert.equal(servedReadyContext, true, "The context refresh must return the validated state.");
    assert.ok(contextReads >= 2, "The context endpoint must be refreshed after ingestion.");
  } else {
    await click;
    await page.getByText(/Não foi possível validar o documento enviado/).waitFor();
    assert.equal(servedReadyContext, false, "An upload failure must not authorize a ready context.");
    await status.getByText(`Informações do edital ainda em confirmação (${pendingFields.length})`).waitFor();
  }

  const dimensions = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  assert.ok(dimensions.documentWidth <= viewport.width, `Horizontal document overflow: ${JSON.stringify(dimensions)}`);
  assert.ok(dimensions.bodyWidth <= viewport.width, `Horizontal body overflow: ${JSON.stringify(dimensions)}`);
  assert.deepEqual(errors, [], "The browser must not report uncaught page errors.");
  console.log(JSON.stringify({
    viewport,
    outcome: mode === "success" ? "validated-after-upload" : "failure-remains-pending",
    pendingFields: pendingFields.length,
    selectedPosition,
    contextReads,
    dimensions,
  }));
}

async function main() {
  let browser;
  try {
    const args = (process.env.PW_CHROMIUM_ARGS || "").split(/\s+/).filter(Boolean);
    if (process.env.PW_CHROMIUM_ARGS) assert.ok(args.includes("--renderer-process-limit=1"));
    browser = await chromium.launch({ headless: true, args });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(() => localStorage.setItem("concurso_token", "synthetic-token"));
    page.on("pageerror", error => errors.push(error.message));

    // Keep the browser offline except for the local app and its synthetic API.
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseOrigin) return route.abort();
      if (!url.pathname.startsWith("/api/v1/")) return route.continue();
      const path = url.pathname;
      if (path.endsWith("/context/current")) {
        contextReads += 1;
        return fulfillJson(route, currentContext());
      }
      if (path.endsWith("/subscriptions/access-status")) return fulfillJson(route, { has_access: true, active: true, plan_code: "ANUAL", status: "active" });
      if (path.endsWith("/subscriptions/my-entitlements")) return fulfillJson(route, { has_access: true, plan_code: "ANUAL", plan_label: "Plano Anual", quotas: { max_active_exams: 999 }, usage: { active_exams: 1 } });
      if (path.endsWith("/subscriptions/public/plans")) return fulfillJson(route, []);
      if (path.endsWith("/auth/me")) return fulfillJson(route, { id: "synthetic-user", name: "Estudante sintético", email: "student@example.invalid", role: "STUDENT" });
      if (path.endsWith("/catalog/exams")) return fulfillJson(route, [exam]);
      if (path.endsWith("/catalog/my-exams") || path.endsWith("/catalog/jobs") || path.endsWith("/catalog/notifications") || path.endsWith("/privacy/me/overview")) return fulfillJson(route, []);
      if (path.endsWith(`/catalog/exams/${examId}/documents`) && request.method() === "POST") {
        const form = request.postDataBuffer()?.toString("binary") || "";
        uploadSeen = true;
        await new Promise(resolve => setTimeout(resolve, 300));
        assert.ok(form.includes(positionId), "The upload must preserve the selected cargo.");
        assert.ok(form.includes(noticeId), "The upload must preserve the selected notice version.");
        if (uploadMode === "failure") return fulfillJson(route, { detail: "Não foi possível validar o documento enviado." }, 422);
        return fulfillJson(route, { message: "Documento recebido e validado para Analista de Homologação." }, 201);
      }
      if (path.endsWith(`/catalog/exams/${examId}/documents`)) return fulfillJson(route, []);
      return fulfillJson(route, []);
    });

    for (const viewport of [
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1366, height: 768 },
    ]) await runJourney(page, viewport, "success");
    await runJourney(page, { width: 390, height: 844 }, "failure");
  } finally {
    if (browser) await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
