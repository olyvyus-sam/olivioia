import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  computeSafePercentage,
  formatCleanTopicTitle,
  formatPlannedDuration,
} from "../session-formatters";

const SESSION_PAGE_PATH = path.resolve(
  __dirname,
  "../../../app/(dashboard)/sessao/[id]/page.tsx"
);
const SESSION_CSS_PATH = path.resolve(__dirname, "../session-workspace.module.css");
const MODALS = [
  "../SessionCompleteModal.tsx",
  "../SessionFlashcardsModal.tsx",
  "../SessionSimuladoModal.tsx",
  "../SessionTutorDrawer.tsx",
];

describe("Sessão de Estudos — Arquitetura V4 (5 Faixas Horizontais + Aditivo Integral)", () => {
  it("remove prefixo redundante da disciplina no tópico sem alterar dados originais", () => {
    expect(
      formatCleanTopicTitle("Ciências Sociais", "Ciências Sociais: Tradição microinteracionista")
    ).toBe("Tradição microinteracionista");
    expect(
      formatCleanTopicTitle("Direito Constitucional", "Direito Constitucional — Controle de Constitucionalidade")
    ).toBe("Controle de Constitucionalidade");
    expect(formatCleanTopicTitle("Ciências Sociais", "Tradição do conflito")).toBe(
      "Tradição do conflito"
    );
    expect(formatCleanTopicTitle("Ciências Sociais", "")).toBe("Tópico da sessão");
  });

  it("formata duração planejada em linguagem natural (sem 60m 0s)", () => {
    expect(formatPlannedDuration(60)).toBe("60 min");
    expect(formatPlannedDuration(45)).toBe("45 min");
    expect(formatPlannedDuration(0)).toBe("0 min");
    expect(formatPlannedDuration(-10)).toBe("0 min");
  });

  it("calcula percentuais com segurança sem divisão por zero ou NaN", () => {
    expect(computeSafePercentage(30, 60)).toBe(50);
    expect(computeSafePercentage(90, 60)).toBe(100);
    expect(computeSafePercentage(10, 0)).toBe(0);
    expect(computeSafePercentage(0, -5)).toBe(0);
  });

  it("neutraliza text-align: justify localmente sem alterar CSS global", () => {
    const css = fs.readFileSync(SESSION_CSS_PATH, "utf-8");
    expect(css).toContain("text-align: left !important;");
    expect(css).toContain("word-spacing: normal !important;");
    expect(css).toContain("hyphens: none !important;");
  });

  it("implementa as 5 faixas horizontais sem coluna auxiliar vertical sticky", () => {
    const content = fs.readFileSync(SESSION_PAGE_PATH, "utf-8");

    // Abandono da coluna auxiliar sticky
    expect(content).not.toContain("lg:col-span-4 lg:sticky");
    expect(content).not.toContain("lg:col-span-8");

    // Paleta oficial MOY e módulo CSS local
    expect(content).toContain("#082446");
    expect(content).toContain("#EA731A");
    expect(content).toContain("#F4F1E8");
    expect(content).toContain("session-workspace.module.css");

    // Faixa 1 — Cabeçalho + Progresso horizontal
    expect(content).toContain("Voltar ao cronograma");
    expect(content).toContain("Iniciar estudo");
    expect(content).toContain("Continuar estudo");
    expect(content).toContain("Concluir estudo");
    expect(content).toContain("Tempo estudado");
    expect(content).toContain("Sessões hoje");
    expect(content).toContain("Tópicos concluídos");

    // Faixa 2 — Guia de Estudo horizontal
    expect(content).toContain("Seu guia de estudo");
    expect(content).toContain("Gerar guia");
    expect(content).toContain("Não foi possível carregar o guia");
    expect(content).toContain("Tentar novamente");

    // Faixa 3 — 4 Ferramentas em grade horizontal (lg:grid-cols-4)
    expect(content).toContain("Ferramentas de aprendizagem");
    expect(content).toContain("lg:grid-cols-4");
    expect(content).toContain("Treino");
    expect(content).toContain("Flashcards");
    expect(content).toContain("Simulado");
    expect(content).toContain("Tutor Virtual");

    // Faixa 4 — Anotações + Faixa 5 — Próxima sessão
    expect(content).toContain("Minhas anotações");
    expect(content).toContain("Próxima sessão programada");

    // Acessibilidade
    expect(content).toContain('role="progressbar"');
    expect(content).toContain('role="alert"');
    expect(content).toContain('role="status"');
    expect(content).toContain("focus-visible:ring-2");
    expect(content).toContain("min-h-[44px]");
  });

  it("alinha todos os 4 modais e drawer da sessão à paleta oficial MOY sem cores legadas", () => {
    for (const rel of MODALS) {
      const content = fs.readFileSync(path.resolve(__dirname, rel), "utf-8");
      expect(content).toContain("session-workspace.module.css");
      expect(content).not.toMatch(/#142B45|#A9853F|#D6B46A|#174D3A|#0F2136|#c5a155/i);
    }
  });
});
