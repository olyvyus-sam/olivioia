import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MoyProposalDEditorial } from "@/components/moy/lab/proposal-d-editorial";
import { MoyProposalEMotion } from "@/components/moy/lab/proposal-e-motion";
import { MoyProposalFImmersive } from "@/components/moy/lab/proposal-f-immersive";
import { MOY_LAB_COPY } from "@/components/moy/lab/lab-shared";
import {
  LAB_EVAL_QUESTIONS,
  createEmptyEvaluation,
  buildLabEvaluationMarkdown,
} from "@/components/moy/lab/lab-evaluation-sheet";
import { auditHumanLanguage } from "@/components/moy/directions/human-language-guard";

function extractVisibleAndAccessibleText(html: string): string {
  const textOnly = html.replace(/<[^>]+>/g, " ");
  const attrs = Array.from(
    html.matchAll(/(?:aria-label|title|alt)="([^"]+)"/g),
    (m) => m[1]
  ).join(" ");
  return `${textOnly} ${attrs}`;
}

describe("MOY Etapa 06-C.3.1 — Laboratório de Inovação Visual (Propostas D, E e F)", () => {
  it("renderiza o mesmo conteúdo comercial essencial, assinatura moy.ia e opção Planos nas propostas D, E e F", () => {
    const htmlD = renderToStaticMarkup(<MoyProposalDEditorial />);
    const htmlE = renderToStaticMarkup(<MoyProposalEMotion />);
    const htmlF = renderToStaticMarkup(<MoyProposalFImmersive />);

    for (const html of [htmlD, htmlE, htmlF]) {
      expect(html).toContain(MOY_LAB_COPY.signature);
      expect(html).toContain(MOY_LAB_COPY.headline);
      expect(html).toContain(MOY_LAB_COPY.description);
      expect(html).toContain(MOY_LAB_COPY.primaryCta);
      expect(html).toContain(MOY_LAB_COPY.secondaryCta);
      expect(html).toContain("moy-header.webp");
      expect(html).toContain("moy-header.png");
      expect(html).toContain("Planos");
      expect(html).toContain("Entrar");
      expect(html).toContain("Começar grátis");
      // NC-06C3-03: sem sobrecarga de slogans na primeira dobra
      expect(html).not.toContain("A inteligência da sua aprovação.");
      expect(html).not.toContain("Seu sonho merece um futuro.");
      // NC-06C3-02 e Seção 10: sem input de upload nem preços inventados
      expect(html).not.toContain('type="file"');
      expect(html).not.toMatch(/R\$\s*\d+/);
    }

    // Garante diferenciação estrutural real entre D, E e F
    expect(htmlD).toContain('data-moy-lab-proposal="d"');
    expect(htmlE).toContain('data-moy-lab-proposal="e"');
    expect(htmlF).toContain('data-moy-lab-proposal="f"');
    expect(htmlD).toContain('data-moy-lab-header="editorial"');
    expect(htmlE).toContain('data-moy-lab-header="floating"');
    expect(htmlF).toContain('data-moy-lab-header="immersive-top"');
  });

  it("cumpre 100% a Política Permanente de Linguagem Humana em D, E e F", () => {
    const proposals = [
      renderToStaticMarkup(<MoyProposalDEditorial />),
      renderToStaticMarkup(<MoyProposalEMotion />),
      renderToStaticMarkup(<MoyProposalFImmersive />),
    ];
    for (const html of proposals) {
      const audit = auditHumanLanguage(extractVisibleAndAccessibleText(html));
      expect(audit.violations).toEqual([]);
      expect(audit.passed).toBe(true);
    }
  });

  it("disponibiliza os 12 critérios obrigatórios na ficha de avaliação e exporta Markdown válido sem vencedor pré-selecionado", () => {
    expect(LAB_EVAL_QUESTIONS.length).toBe(12);
    const empty = createEmptyEvaluation();
    expect(Object.keys(empty.scores.c).length).toBe(0);
    expect(Object.keys(empty.scores.d).length).toBe(0);
    expect(Object.keys(empty.scores.e).length).toBe(0);
    expect(Object.keys(empty.scores.f).length).toBe(0);

    const md = buildLabEvaluationMarkdown(empty);
    expect(md).toContain("1. Qual proposta considero mais bonita?");
    expect(md).toContain("12. Qual eu gostaria de utilizar diariamente?");
    expect(md).toContain("Elementos que devem ser descartados");
  });
});
