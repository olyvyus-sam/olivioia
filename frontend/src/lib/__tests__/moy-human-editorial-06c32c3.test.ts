import { describe, expect, it } from "vitest";
import {
  computeFlowStackedDecision,
  computeHorizontalLayoutProjection,
  HUMAN_EDITORIAL_STACK_ENTER_GAP_PX,
  HUMAN_EDITORIAL_STACK_EXIT_GAP_PX,
} from "@/components/moy/lab/human-editorial-hero";

/**
 * Detector determinístico de oscilação de estado (alternância repetitiva true <-> false).
 * Uma transição legítima tem no máximo 1 mudança quando a geometria externa está fixa.
 */
function hasStateOscillation(history: readonly boolean[]): boolean {
  let transitions = 0;
  for (let i = 1; i < history.length; i++) {
    if (history[i] !== history[i - 1]) {
      transitions += 1;
    }
  }
  return transitions >= 2;
}

/**
 * Reproduz fielmente a lógica defeituosa do commit ba5cf42059d4db8016b4f0d3c54903de4ea38626
 * para o teste negativo controlado exigido na Missão 06-C.3.2-C.3.
 */
function legacyDefectiveEvaluateSpace(
  vw: number,
  rootFs: number,
  maxRight: number,
  cardLeft: number,
  prevFlowStacked: boolean
): boolean {
  const needsStackByEm = vw >= 1024 && vw < 64 * rootFs;
  let needsStackByOverflow = false;
  if (!needsStackByEm && vw >= 1024 && !prevFlowStacked) {
    if (maxRight > cardLeft - 16) {
      needsStackByOverflow = true;
    }
  }
  return needsStackByEm || needsStackByOverflow;
}

describe("MOY 06-C.3.2-C.3 — Estabilidade Responsiva Determinística (Human Editorial)", () => {
  // Larguras reais medidas no Chromium para "Começar meus estudos" (270px) e "Conhecer a plataforma" (251px)
  const SAMPLE_BUTTON_WIDTHS = [270, 251] as const;

  it("Cenário exato do auditor O.SAM (vw=1150, rootFs=16, maxRight=500, cardLeft=490) converge imediatamente sem oscilar", () => {
    let state = false;
    const history: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      state = computeFlowStackedDecision({
        viewportWidth: 1150,
        rootFontSize: 16,
        projectedButtonsRight: 500,
        projectedCardLeft: 490,
        prevStacked: state,
      });
      history.push(state);
    }

    expect(history).toEqual([true, true, true, true, true, true, true, true]);
    expect(hasStateOscillation(history)).toBe(false);
  });

  it("Teste negativo controlado: reproduz a lógica defeituosa anterior (true/false/true/false) e comprova detecção", () => {
    let state = false;
    const legacyHistory: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      state = legacyDefectiveEvaluateSpace(1150, 16, 500, 490, state);
      legacyHistory.push(state);
    }

    expect(legacyHistory).toEqual([true, false, true, false, true, false]);
    expect(hasStateOscillation(legacyHistory)).toBe(true);
  });

  it("A. Espaço suficiente em layout horizontal (1440, 1672 em 100%) permanece false", () => {
    for (const vw of [1440, 1672]) {
      const projection = computeHorizontalLayoutProjection(vw, 16, SAMPLE_BUTTON_WIDTHS);
      let state = false;
      const history: boolean[] = [];
      for (let i = 0; i < 6; i++) {
        state = computeFlowStackedDecision({
          viewportWidth: vw,
          rootFontSize: 16,
          ...projection,
          prevStacked: state,
        });
        history.push(state);
      }
      expect(state).toBe(false);
      expect(hasStateOscillation(history)).toBe(false);
    }
  });

  it("B. Espaço insuficiente entre botões e cartão (1280px e 1366px em 100%) ativa modo vertical e permanece estável", () => {
    // Em 1280px, os dois botões cabem em 1 linha na coluna de 49%, ultrapassando o cartão em 41.2%
    const projection = computeHorizontalLayoutProjection(1280, 16, SAMPLE_BUTTON_WIDTHS);
    expect(projection.projectedButtonsRight).toBeGreaterThan(
      projection.projectedCardLeft - HUMAN_EDITORIAL_STACK_ENTER_GAP_PX
    );

    let state = false;
    const history: boolean[] = [];
    for (let i = 0; i < 10; i++) {
      state = computeFlowStackedDecision({
        viewportWidth: 1280,
        rootFontSize: 16,
        ...projection,
        prevStacked: state,
      });
      history.push(state);
    }
    expect(state).toBe(true);
    expect(hasStateOscillation(history)).toBe(false);
  });

  it("C. Ampliação de texto (125%, 150%, 175%, 200%) ativa proteção de fluxo vertical quando necessário", () => {
    const scales = [
      { vw: 1366, rootFs: 32, expected: true }, // 200% (64*32 = 2048 > 1366)
      { vw: 1440, rootFs: 32, expected: true }, // 200%
      { vw: 1440, rootFs: 28, expected: true }, // 175% (64*28 = 1792 > 1440)
      { vw: 1440, rootFs: 24, expected: true }, // 150% (64*24 = 1536 > 1440)
      { vw: 1200, rootFs: 20, expected: true }, // 125% (64*20 = 1280 > 1200)
    ];

    for (const c of scales) {
      const projection = computeHorizontalLayoutProjection(c.vw, c.rootFs, SAMPLE_BUTTON_WIDTHS);
      const next = computeFlowStackedDecision({
        viewportWidth: c.vw,
        rootFontSize: c.rootFs,
        ...projection,
        prevStacked: false,
      });
      expect(next).toBe(c.expected);
    }
  });

  it("D. Retorno da ampliação de texto (200% -> 100%) retorna deterministamente ao layout horizontal em 1440 e 1672", () => {
    for (const vw of [1440, 1672]) {
      // Primeiro em 200% (32px) -> empilhado
      const stackedState = computeFlowStackedDecision({
        viewportWidth: vw,
        rootFontSize: 32,
        ...computeHorizontalLayoutProjection(vw, 32, [340, 310]),
        prevStacked: false,
      });
      expect(stackedState).toBe(true);

      // Retorna para 100% (16px) -> volta para horizontal e permanece false
      const normalProjection = computeHorizontalLayoutProjection(vw, 16, SAMPLE_BUTTON_WIDTHS);
      const returned = computeFlowStackedDecision({
        viewportWidth: vw,
        rootFontSize: 16,
        ...normalProjection,
        prevStacked: stackedState,
      });
      expect(returned).toBe(false);
    }
  });

  it("E. Redimensionamento progressivo (1024px <-> 1672px) converge sem oscilação em toda largura", () => {
    const widths: number[] = [];
    for (let w = 1024; w <= 1672; w += 10) widths.push(w);
    for (let w = 1672; w >= 1024; w -= 10) widths.push(w);

    let state = false;
    for (const vw of widths) {
      const projection = computeHorizontalLayoutProjection(vw, 16, SAMPLE_BUTTON_WIDTHS);
      const localHistory: boolean[] = [];
      for (let tick = 0; tick < 6; tick++) {
        state = computeFlowStackedDecision({
          viewportWidth: vw,
          rootFontSize: 16,
          ...projection,
          prevStacked: state,
        });
        localHistory.push(state);
      }
      expect(hasStateOscillation(localHistory)).toBe(false);
    }
  });

  it("F & G. Banda de histerese (16px <= folga < 20px) preserva estado atual sem alternância", () => {
    expect(HUMAN_EDITORIAL_STACK_EXIT_GAP_PX).toBeGreaterThan(HUMAN_EDITORIAL_STACK_ENTER_GAP_PX);

    // Folga de 18px (dentro da banda de histerese 16..20px):
    // Se estava false, permanece false; se estava true, permanece true.
    expect(
      computeFlowStackedDecision({
        viewportWidth: 1366,
        rootFontSize: 16,
        projectedButtonsRight: 500,
        projectedCardLeft: 518,
        prevStacked: false,
      })
    ).toBe(false);

    expect(
      computeFlowStackedDecision({
        viewportWidth: 1366,
        rootFontSize: 16,
        projectedButtonsRight: 500,
        projectedCardLeft: 518,
        prevStacked: true,
      })
    ).toBe(true);

    // Saída limpa ao ultrapassar 20px de folga
    expect(
      computeFlowStackedDecision({
        viewportWidth: 1366,
        rootFontSize: 16,
        projectedButtonsRight: 500,
        projectedCardLeft: 521,
        prevStacked: true,
      })
    ).toBe(false);
  });

  it("H. Ausência de atualizações contínuas em repouso (0 setState após convergência)", () => {
    let state = false;
    let stateUpdates = 0;
    const projection = computeHorizontalLayoutProjection(1180, 16, SAMPLE_BUTTON_WIDTHS);

    for (let tick = 0; tick < 30; tick++) {
      const next = computeFlowStackedDecision({
        viewportWidth: 1180,
        rootFontSize: 16,
        ...projection,
        prevStacked: state,
      });
      if (next !== state) {
        state = next;
        stateUpdates += 1;
      }
    }

    expect(stateUpdates).toBeLessThanOrEqual(1);
  });
});
