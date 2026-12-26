import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import {
  MoySignatureConsolidated,
  MOY_DAILY_PLAN_ITEMS,
  getTotalDailyPlanMinutes,
  formatMinutesAsDuration,
} from "@/components/moy/directions/signature-consolidated";
import { auditHumanLanguage } from "@/components/moy/directions/human-language-guard";

function stripHtmlTagsKeepAttrs(html: string): string {
  const textOnly = html.replace(/<[^>]+>/g, " ");
  const attrMatches = Array.from(
    html.matchAll(/(?:aria-label|title|alt)="([^"]+)"/g),
    (m) => m[1]
  ).join(" ");
  return `${textOnly} ${attrMatches}`;
}

describe("MOY Etapa 06-C.3 — Nova Assinatura moy.ia e MOY Signature Consolidada", () => {
  it("renderiza a nova assinatura moy.ia em <picture> com WebP preferencial, fallback PNG e dimensões intrínsecas 963x299", () => {
    const html = renderToStaticMarkup(<MoyLogo variant="header-signature" />);
    expect(html).toContain("<picture");
    expect(html).toContain('srcSet="/brand/moy/moy-header.webp"');
    expect(html).toContain('type="image/webp"');
    expect(html).toContain('src="/brand/moy/moy-header.png"');
    expect(html).toContain('width="963"');
    expect(html).toContain('height="299"');
    expect(html).toContain('alt="MOY — Página inicial"');
  });

  it("elimina 100% dos jargões técnicos proibidos do texto e atributos acessíveis da MOY Signature Consolidada", () => {
    const html = renderToStaticMarkup(<MoySignatureConsolidated />);
    const auditText = auditHumanLanguage(stripHtmlTagsKeepAttrs(html));
    expect(auditText.violations).toEqual([]);
    expect(auditText.passed).toBe(true);
  });

  it("rejeita corretamente textos com jargões técnicos na guarda editorial", () => {
    const bad = auditHumanLanguage(
      "Usamos RAG com dados sintéticos e proveniência documental via pipeline OCR."
    );
    expect(bad.passed).toBe(false);
    expect(bad.violations.length).toBeGreaterThanOrEqual(4);
  });

  it("soma matematicamente o tempo planejado das atividades do Plano Diário", () => {
    const total = getTotalDailyPlanMinutes(MOY_DAILY_PLAN_ITEMS);
    expect(total).toBe(100);
    expect(formatMinutesAsDuration(total)).toBe("1h 40min");

    const html = renderToStaticMarkup(<MoySignatureConsolidated />);
    expect(html).toContain("Tempo total planejado: 1h 40min");
    expect(html).toContain("Veja de onde veio este assunto.");
    expect(html).toContain("Exemplo de plano de estudos.");
  });

  it("integra os três momentos contínuos: Signature Hero, Fluxo Inteligente MOY (6 etapas + diferencial) e Plano Diário", () => {
    const html = renderToStaticMarkup(<MoySignatureConsolidated />);
    expect(html).toContain("Saiba exatamente o que estudar para o seu concurso.");
    expect(html).toContain("Supere o ontem. Conquiste o amanhã.");
    expect(html).toContain("Como a MOY prepara seus estudos");
    expect(html).toContain("Fluxo Inteligente MOY");
    expect(html).toContain("Você envia seu edital.");
    expect(html).toContain("Você começa a estudar.");
    expect(html).toContain("E se o edital não trouxer tudo que preciso estudar?");
    expect(html).toContain("Seu plano de hoje");
  });
});
