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

describe("Sessão de Estudos — Redesign Premium da Área Central", () => {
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

  it("implementa os 5 níveis de arquitetura, paleta MOY, estados obrigatórios e acessibilidade", () => {
    const content = fs.readFileSync(SESSION_PAGE_PATH, "utf-8");

    // Paleta oficial MOY
    expect(content).toContain("#082446");
    expect(content).toContain("#EA731A");
    expect(content).toContain("#F4F1E8");

    // Nível 1 — Navegação contextual
    expect(content).toContain("Voltar ao cronograma");
    expect(content).toContain("Pular sessão");

    // Nível 2 — Cabeçalho e estados reais da sessão
    expect(content).toContain("Iniciar estudo");
    expect(content).toContain("Continuar estudo");
    expect(content).toContain("Concluir estudo");
    expect(content).toContain("Pausar");
    expect(content).toContain("Duração planejada");
    expect(content).toContain("tabular-nums");

    // Nível 3 — Tópicos
    expect(content).toContain("Tópico desta sessão");

    // Nível 4 — Guia de Estudo (vazio, carregando, erro recuperável, conteúdo)
    expect(content).toContain("Seu guia de estudo");
    expect(content).toContain("Gerar guia de estudo");
    expect(content).toContain("Não foi possível carregar o guia");
    expect(content).toContain("Tentar novamente");
    expect(content).toContain("max-w-[72ch]");

    // Progresso, Prática, Anotações e Ferramentas
    expect(content).toContain("Seu progresso");
    expect(content).toContain("Pratique o que aprendeu");
    expect(content).toContain("Iniciar treino personalizado");
    expect(content).toContain("Minhas anotações");
    expect(content).toContain("Ferramentas de estudo");
    expect(content).toContain("Criar Flashcards");
    expect(content).toContain("Iniciar Simulado");
    expect(content).toContain("Perguntar ao Tutor");

    // Acessibilidade e prefers-reduced-motion
    expect(content).toContain('role="progressbar"');
    expect(content).toContain('role="alert"');
    expect(content).toContain('role="status"');
    expect(content).toContain("focus-visible:ring-2");
    expect(content).toContain("motion-reduce:transition-none");
    expect(content).toContain("min-h-[44px]");
  });
});

it("preserva títulos semelhantes, extensos e pontuação literal", () => {
  const title = "C++: " + "Árvore ".repeat(100).trim();
  expect(formatCleanTopicTitle("C++", title)).toBe(title.slice(5));
  expect(formatCleanTopicTitle("Direito", "Direitos humanos")).toBe("Direitos humanos");
  expect(formatCleanTopicTitle(" ", "Tema")).toBe("Tema");
  expect(formatCleanTopicTitle("", "")).toBe("Tópico da sessão");
});

it("mantém minutos e percentuais finitos", () => {
  expect(formatPlannedDuration(95)).toBe("95 min");
  expect(formatPlannedDuration(Infinity)).toBe("0 min");
  expect(computeSafePercentage(Infinity, 20)).toBe(0);
  expect(computeSafePercentage(Infinity, Infinity)).toBe(0);
  expect(computeSafePercentage(-1, 20)).toBe(0);
});
