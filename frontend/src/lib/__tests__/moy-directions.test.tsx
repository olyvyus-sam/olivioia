import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { MOY_DIRECTION_COPY } from "@/components/moy/directions/shared";
import { MoyProposalAEditorial } from "@/components/moy/directions/proposal-a-editorial";
import { MoyProposalBIntelligence } from "@/components/moy/directions/proposal-b-intelligence";
import { MoyProposalCSignature } from "@/components/moy/directions/proposal-c-signature";
import {
  EVALUATION_CRITERIA,
  buildEvaluationMarkdown,
} from "@/components/moy/directions/evaluation-sheet";

describe("MOY Etapa 06-C.2 — Três Direções Visuais e Ficha de Avaliação", () => {
  it("renderiza exatamente o mesmo conteúdo principal nas propostas A, B e C", () => {
    const htmlA = renderToStaticMarkup(<MoyProposalAEditorial />);
    const htmlB = renderToStaticMarkup(<MoyProposalBIntelligence />);
    const htmlC = renderToStaticMarkup(<MoyProposalCSignature />);

    for (const html of [htmlA, htmlB, htmlC]) {
      expect(html).toContain(MOY_DIRECTION_COPY.headline);
      expect(html).toContain(MOY_DIRECTION_COPY.subheadline);
      expect(html).toContain(MOY_DIRECTION_COPY.primaryCta);
      expect(html).toContain(MOY_DIRECTION_COPY.secondaryCta);
      expect(html).toContain("Como funciona");
      expect(html).toContain("Recursos");
      expect(html).toContain("Planos");
      expect(html).toContain("Entrar");
      expect(html).toContain("Começar grátis");
    }

    // Garante diferenciação real de estrutura e protagonista entre A, B e C
    expect(htmlA).toContain('data-proposal="a"');
    expect(htmlB).toContain('data-proposal="b"');
    expect(htmlC).toContain('data-proposal="c"');
    expect(htmlA).toContain("Trecho de edital demonstrativo");
    expect(htmlB).toContain("Fluxo inteligente MOY");
    expect(htmlC).toContain("Sistema Gráfico MOY");
  });

  it("gera exportação Markdown completa dos 10 critérios de avaliação", () => {
    expect(EVALUATION_CRITERIA.length).toBe(10);
    const md = buildEvaluationMarkdown({
      scores: {
        a: Object.fromEntries(EVALUATION_CRITERIA.map((c) => [c.id, 9])),
        b: Object.fromEntries(EVALUATION_CRITERIA.map((c) => [c.id, 8])),
        c: Object.fromEntries(EVALUATION_CRITERIA.map((c) => [c.id, 10])),
      },
      notes: { a: "Elegante", b: "Interativo", c: "Autoral" },
      preferences: {
        header: "Proposta B (Intelligence)",
        composition: "Proposta C (Signature)",
        typography: "Proposta A (Editorial)",
        protagonist: "Proposta C (Signature)",
      },
    });
    expect(md).toContain("**90**");
    expect(md).toContain("**80**");
    expect(md).toContain("**100**");
    expect(md).toContain("Proposta B (Intelligence)");
    expect(md).toContain("Nenhuma pontuação automática implica homologação");
  });
});
