import { describe, expect, it } from "vitest";
import { auditHumanLanguage } from "@/components/moy/directions/human-language-guard";
import {
  buildRoutineDistribution,
  canUnlockPlanInDocumentaryDemo,
  DOCUMENTARY_COMPLEMENT_TYPES,
  formatMinutesHuman,
  getSmartFlowRole,
  isDocumentaryBlockingNavigation,
  SMART_FLOW_DURATIONS,
  SMART_FLOW_ROLES,
  SMART_FLOW_STEPS,
  validatePlanDurationSum,
  type DocumentaryScenarioState,
  type SmartFlowPlanActivity,
  type SmartFlowRoleId,
} from "@/components/moy/lab/smart-flow-data";

/**
 * Verificador estrito de isolamento por cargo (NC-04):
 * Garante que todas as disciplinas do plano e referências documentais pertencem exclusivamente
 * ao cargo ativo e nenhuma disciplina exclusiva de outro cargo vazou.
 */
function validateRoleIsolation(
  activeRoleId: SmartFlowRoleId,
  activities: readonly SmartFlowPlanActivity[],
  evidenceDocumentExcerpts: readonly string[]
): { valid: boolean; reason?: string } {
  const activeRole = getSmartFlowRole(activeRoleId);
  const allowedSubjectIds = new Set(activeRole.subjects.map((s) => s.id));
  const allowedExcerpts = new Set(activeRole.subjects.map((s) => s.evidence.excerpt));

  for (const act of activities) {
    if (!allowedSubjectIds.has(act.subjectId)) {
      return { valid: false, reason: `Disciplina incompatível com ${activeRole.title}: ${act.subjectName}` };
    }
  }
  for (const ex of evidenceDocumentExcerpts) {
    if (!allowedExcerpts.has(ex)) {
      return { valid: false, reason: `Referência documental incompatível com ${activeRole.title}` };
    }
  }
  return { valid: true };
}

describe("MOY 06-C.3.3.1 — Fluxo Inteligente MOY (NC-02, NC-04, Linguagem Humana e Testes Negativos)", () => {
  it("T04: Contém exatamente as 6 etapas principais com títulos oficiais", () => {
    expect(SMART_FLOW_STEPS).toHaveLength(6);
    expect(SMART_FLOW_STEPS.map((s) => s.title)).toEqual([
      "Envie seu edital",
      "Escolha seu cargo",
      "Descubra o que estudar",
      "Organize sua rotina",
      "Receba seu plano",
      "Acompanhe sua evolução",
    ]);
  });

  it("NC-04 (T13/T14): Isolamento bidirecional completo A->B->A e B->A->B sem vazamento de disciplinas ou referências", () => {
    const sequences: readonly (readonly SmartFlowRoleId[])[] = [
      ["analista-adm", "tecnico-jud", "analista-adm"],
      ["tecnico-jud", "analista-adm", "tecnico-jud"],
      ["analista-adm", "auditor-fiscal", "analista-adm"],
    ];

    for (const seq of sequences) {
      for (const roleId of seq) {
        const role = getSmartFlowRole(roleId);
        const plan = buildRoutineDistribution(roleId, 60);
        const excerpts = role.subjects.map((s) => s.evidence.excerpt);
        const iso = validateRoleIsolation(roleId, plan, excerpts);
        expect(iso.valid).toBe(true);
      }
    }
  });

  it("NC-04 (T15/T16/T17): Matriz completa 3 cargos x 4 durações (12 combinações) com soma exata", () => {
    expect(SMART_FLOW_DURATIONS.map((d) => d.minutes)).toEqual([30, 60, 120, 180]);

    let checked = 0;
    for (const role of SMART_FLOW_ROLES) {
      for (const dur of SMART_FLOW_DURATIONS) {
        const plan = buildRoutineDistribution(role.id, dur.minutes);
        const sumCheck = validatePlanDurationSum(plan, dur.minutes);
        const isoCheck = validateRoleIsolation(
          role.id,
          plan,
          role.subjects.map((s) => s.evidence.excerpt)
        );
        expect(sumCheck.valid).toBe(true);
        expect(sumCheck.actualSum).toBe(dur.minutes);
        expect(isoCheck.valid).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBe(12);
    expect(formatMinutesHuman(30)).toBe("30 min");
    expect(formatMinutesHuman(60)).toBe("1 hora");
    expect(formatMinutesHuman(120)).toBe("2 horas");
    expect(formatMinutesHuman(180)).toBe("3 horas");
  });

  it("NC-02 (T19/T20/T21): Guard documental bloqueia plano E bloqueia navegação lateral enquanto não confirmado", () => {
    const blockedStates: DocumentaryScenarioState[] = [
      "complement_needed",
      "locate_document",
      "pending_conference",
      "unconfirmed_blocked",
    ];
    for (const st of blockedStates) {
      expect(canUnlockPlanInDocumentaryDemo(st, false)).toBe(false);
      expect(canUnlockPlanInDocumentaryDemo(st, true)).toBe(false);
      expect(isDocumentaryBlockingNavigation(true, st, false)).toBe(true);
      expect(isDocumentaryBlockingNavigation(true, st, true)).toBe(true);
    }
    expect(canUnlockPlanInDocumentaryDemo("confirmed_example", false)).toBe(false);
    expect(isDocumentaryBlockingNavigation(true, "confirmed_example", false)).toBe(true);
    // Somente libera quando confirmed_example + confirmação explícita = true
    expect(canUnlockPlanInDocumentaryDemo("confirmed_example", true)).toBe(true);
    expect(isDocumentaryBlockingNavigation(true, "confirmed_example", true)).toBe(false);
    // Fechado (após 'Voltar ao exemplo principal') não bloqueia
    expect(isDocumentaryBlockingNavigation(false, "complement_needed", false)).toBe(false);
  });

  it("T23: Política Permanente de Linguagem Humana — zero jargões técnicos proibidos em todos os dados", () => {
    const allTexts: string[] = [
      ...SMART_FLOW_STEPS.flatMap((s) => [s.title, s.shortTitle, s.description]),
      ...SMART_FLOW_DURATIONS.flatMap((d) => [d.label, d.shortLabel]),
      ...DOCUMENTARY_COMPLEMENT_TYPES,
      ...SMART_FLOW_ROLES.flatMap((r) => [
        r.title,
        r.area,
        r.level,
        r.exampleNotice,
        r.evolutionSummary.nextGoal,
        r.evolutionSummary.focusRecommendation,
        ...r.subjects.flatMap((sub) => [
          sub.name,
          sub.whyStudy,
          ...sub.topics,
          sub.evidence.documentName,
          sub.evidence.page,
          sub.evidence.section,
          sub.evidence.excerpt,
        ]),
      ]),
    ];

    const audit = auditHumanLanguage(allTexts.join(" | "));
    expect(audit.passed).toBe(true);
    expect(audit.violations).toEqual([]);
  });

  // =========================================================================
  // TESTES NEGATIVOS CONTROLADOS (NC-02, NC-04 e Linguagem Humana)
  // =========================================================================

  it("NEG-NC04-1: Injeção de disciplina exclusiva de outro cargo deve ser reprovada", () => {
    const admPlan = buildRoutineDistribution("analista-adm", 60);
    const fiscalPlan = buildRoutineDistribution("auditor-fiscal", 60);
    const leakedPlan = [admPlan[0], fiscalPlan[0], admPlan[2]];
    const check = validateRoleIsolation("analista-adm", leakedPlan, []);
    expect(check.valid).toBe(false);
  });

  it("NEG-NC04-2: Injeção de referência documental incompatível com o cargo deve ser reprovada", () => {
    const admPlan = buildRoutineDistribution("analista-adm", 60);
    const fiscalExcerpt = getSmartFlowRole("auditor-fiscal").subjects[0].evidence.excerpt;
    const check = validateRoleIsolation("analista-adm", admPlan, [fiscalExcerpt]);
    expect(check.valid).toBe(false);
  });

  it("NEG-NC04-3: Soma incorreta de minutos deve ser reprovada", () => {
    const validPlan = buildRoutineDistribution("analista-adm", 60);
    const corruptedPlan = validPlan.map((a, idx) =>
      idx === 0 ? { ...a, minutes: a.minutes - 5 } : a
    );
    const check = validatePlanDurationSum(corruptedPlan, 60);
    expect(check.valid).toBe(false);
    expect(check.actualSum).toBe(55);
  });

  it("NEG-NC04-4: Plano desatualizado mantido após troca de cargo deve ser reprovado", () => {
    const stalePlanFromAdm = buildRoutineDistribution("analista-adm", 120);
    // Usuário trocou para tecnico-jud mas o plano ainda contém atividades de analista-adm
    const check = validateRoleIsolation("tecnico-jud", stalePlanFromAdm, []);
    expect(check.valid).toBe(false);
  });

  it("NEG-LANG: Introdução de termo técnico proibido deve ser reprovada pelo guard", () => {
    const corruptedCopy =
      "Envie seu edital para o nosso pipeline de ingestão RAG com dados sintéticos e backend.";
    const audit = auditHumanLanguage(corruptedCopy);
    expect(audit.passed).toBe(false);
    expect(audit.violations.length).toBeGreaterThanOrEqual(3);
  });

  it("NEG-DOC: Tentativa de liberar plano sem confirmação documental deve ser bloqueada", () => {
    expect(canUnlockPlanInDocumentaryDemo("pending_conference", false)).toBe(false);
    expect(isDocumentaryBlockingNavigation(true, "pending_conference", false)).toBe(true);
    expect(canUnlockPlanInDocumentaryDemo("confirmed_example", false)).toBe(false);
  });
});
