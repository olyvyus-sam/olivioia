import { describe, expect, it } from "vitest";
import { auditHumanLanguage } from "@/components/moy/directions/human-language-guard";
import {
  buildRoutineDistribution,
  canUnlockPlanInDocumentaryDemo,
  DOCUMENTARY_COMPLEMENT_TYPES,
  formatMinutesHuman,
  getSmartFlowRole,
  SMART_FLOW_DURATIONS,
  SMART_FLOW_ROLES,
  SMART_FLOW_STEPS,
  validatePlanDurationSum,
  type DocumentaryScenarioState,
} from "@/components/moy/lab/smart-flow-data";

describe("MOY 06-C.3.3 — Fluxo Inteligente MOY (Domínio, Linguagem Humana e 3 Testes Negativos)", () => {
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

  it("T13 & T14: Isolamento estrito de conteúdos por cargo (sem vazamento entre cargos)", () => {
    const adm = getSmartFlowRole("analista-adm");
    const jud = getSmartFlowRole("tecnico-jud");
    const fis = getSmartFlowRole("auditor-fiscal");

    const admIds = new Set(adm.subjects.map((s) => s.id));
    const judIds = new Set(jud.subjects.map((s) => s.id));
    const fisIds = new Set(fis.subjects.map((s) => s.id));

    for (const id of Array.from(admIds)) {
      expect(judIds.has(id)).toBe(false);
      expect(fisIds.has(id)).toBe(false);
    }
    for (const id of Array.from(judIds)) {
      expect(fisIds.has(id)).toBe(false);
    }
  });

  it("T15, T16 & T17: Soma matemática exata das atividades para todas as 4 durações e 3 cargos", () => {
    expect(SMART_FLOW_DURATIONS.map((d) => d.minutes)).toEqual([30, 60, 120, 180]);

    for (const role of SMART_FLOW_ROLES) {
      for (const dur of SMART_FLOW_DURATIONS) {
        const plan = buildRoutineDistribution(role.id, dur.minutes);
        const check = validatePlanDurationSum(plan, dur.minutes);
        expect(check.valid).toBe(true);
        expect(check.actualSum).toBe(dur.minutes);
        // Em 30 min (Hoje tenho menos tempo), prioriza 2 atividades focadas
        if (dur.minutes === 30) {
          expect(plan.length).toBe(2);
        } else {
          expect(plan.length).toBe(3);
        }
        // Todas as disciplinas do plano pertencem exclusivamente ao cargo escolhido
        const roleSubjectIds = new Set(role.subjects.map((s) => s.id));
        for (const act of plan) {
          expect(roleSubjectIds.has(act.subjectId)).toBe(true);
        }
      }
    }
    expect(formatMinutesHuman(30)).toBe("30 min");
    expect(formatMinutesHuman(60)).toBe("1 hora");
    expect(formatMinutesHuman(120)).toBe("2 horas");
    expect(formatMinutesHuman(180)).toBe("3 horas");
  });

  it("T19, T20 & T21: Guard documental bloqueia plano sem conferência explícita do exemplo coerente", () => {
    const blockedStates: DocumentaryScenarioState[] = [
      "complement_needed",
      "locate_document",
      "pending_conference",
      "unconfirmed_blocked",
    ];
    for (const st of blockedStates) {
      expect(canUnlockPlanInDocumentaryDemo(st, false)).toBe(false);
      expect(canUnlockPlanInDocumentaryDemo(st, true)).toBe(false);
    }
    expect(canUnlockPlanInDocumentaryDemo("confirmed_example", false)).toBe(false);
    expect(canUnlockPlanInDocumentaryDemo("confirmed_example", true)).toBe(true);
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
  // 3 TESTES NEGATIVOS CONTROLADOS (Seção 17 do Prompt Integral)
  // =========================================================================

  it("TESTE NEGATIVO 1: Inconsistência proposital na soma de minutos deve ser reprovada", () => {
    const validPlan = buildRoutineDistribution("analista-adm", 60);
    const corruptedPlan = validPlan.map((a, idx) =>
      idx === 0 ? { ...a, minutes: a.minutes - 5 } : a
    );
    const check = validatePlanDurationSum(corruptedPlan, 60);
    expect(check.valid).toBe(false);
    expect(check.actualSum).toBe(55);
  });

  it("TESTE NEGATIVO 2: Introdução de termo técnico proibido deve ser reprovada pelo guard", () => {
    const corruptedCopy =
      "Envie seu edital para o nosso pipeline de ingestão RAG com dados sintéticos e backend.";
    const audit = auditHumanLanguage(corruptedCopy);
    expect(audit.passed).toBe(false);
    expect(audit.violations.length).toBeGreaterThanOrEqual(3);
  });

  it("TESTE NEGATIVO 3: Tentativa de liberar plano sem confirmação documental deve ser bloqueada", () => {
    // Selecionar arquivo (pending_conference) jamais pode desbloquear o plano
    expect(canUnlockPlanInDocumentaryDemo("pending_conference", false)).toBe(false);
    // Mesmo no estado confirmed_example, sem confirmação explícita do pacote coerente, bloqueia
    expect(canUnlockPlanInDocumentaryDemo("confirmed_example", false)).toBe(false);
  });
});
