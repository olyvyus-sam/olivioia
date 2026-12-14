import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  MoyHumanEditorialHero,
  HUMAN_EDITORIAL_PLAN_ITEMS,
  computePlanTotalMinutes,
  formatStudyTotal,
} from "@/components/moy/lab/human-editorial-hero";
import { auditHumanLanguage } from "@/components/moy/directions/human-language-guard";

function extractAllText(html: string): string {
  const visible = html.replace(/<[^>]+>/g, " ");
  const attrs = Array.from(
    html.matchAll(/(?:aria-label|title|alt)="([^"]+)"/g),
    (m) => m[1]
  ).join(" ");
  return `${visible} ${attrs}`;
}

describe("MOY Etapa 06-C.3.2-C — Primeira Dobra Human Editorial", () => {
  it("calcula exatamente 100 minutos (1h40 de estudos) a partir da lista de disciplinas", () => {
    const total = computePlanTotalMinutes(HUMAN_EDITORIAL_PLAN_ITEMS);
    expect(total).toBe(100);
    expect(formatStudyTotal(total)).toBe("1h40 de estudos");
  });

  it("renderiza os três anéis SVG reutilizáveis com pathLength=100, valores ilustrativos independentes (35%, 70%, 25%), atrasos 300/600/900ms e estado final visível sem JS", () => {
    const html = renderToStaticMarkup(<MoyHumanEditorialHero />);
    expect(html).toContain('pathLength="100"');
    expect(html).toContain('data-ring-progress="35"');
    expect(html).toContain('data-ring-delay="300"');
    expect(html).toContain('stroke-dashoffset="65"');
    expect(html).toContain('data-ring-progress="70"');
    expect(html).toContain('data-ring-delay="600"');
    expect(html).toContain('stroke-dashoffset="30"');
    expect(html).toContain('data-ring-progress="25"');
    expect(html).toContain('data-ring-delay="900"');
    expect(html).toContain('stroke-dashoffset="75"');
    expect(html).toContain("Progresso ilustrativo de 35% em Português");
    expect(html).toContain("Progresso ilustrativo de 70% em Direito Administrativo");
    expect(html).toContain("Progresso ilustrativo de 25% em Raciocínio Lógico");
  });

  it("reutiliza a assinatura oficial moy.ia, a fotografia WebP responsiva e a máscara orgânica independente sem jargões nem preços inventados", () => {
    const html = renderToStaticMarkup(<MoyHumanEditorialHero />);
    expect(html).toContain("moy-header.webp");
    expect(html).toContain("moy-header.png");
    expect(html).toContain("moy-estudante-640.webp");
    expect(html).toContain("moy-estudante-960.webp");
    expect(html).toContain("moy-estudante-1254.webp");
    expect(html).toContain('id="moy-he-organic-clip"');
    expect(html).toContain("Saiba exatamente o");
    expect(html).toContain("Começar meus estudos");
    expect(html).toContain("Conhecer a plataforma");
    expect(html).toContain("Planos");
    expect(html).toContain("Seu plano de hoje");
    expect(html).toContain("1h40 de estudos");
    expect(html).not.toMatch(/R\$\s*\d+/);
    expect(html).not.toContain('type="file"');

    const audit = auditHumanLanguage(extractAllText(html));
    expect(audit.violations).toEqual([]);
    expect(audit.passed).toBe(true);
  });
});
