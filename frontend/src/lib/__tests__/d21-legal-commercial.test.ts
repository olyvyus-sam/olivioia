import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MOY_CANCELLATION_REFUND_DRAFT_DOC,
  MOY_LEGAL_DOCUMENT_REGISTRY,
  MOY_PRIVACY_POLICY_DOC,
  MOY_TERMS_OF_USE_DOC,
} from "@/lib/legal-documents-moy";
import { PLAN_COMPARISON_ROWS, PLAN_OFFERS } from "@/lib/plan-offers";

describe("D2.1 — governança documental e regras comerciais MOY", () => {
  it("mantém documentos institucionais identificados e rascunhos não publicados", () => {
    expect(MOY_TERMS_OF_USE_DOC.identifier).toBe("MOY-TERMOS-USO-INSTITUCIONAL");
    expect(MOY_PRIVACY_POLICY_DOC.identifier).toBe("MOY-POLITICA-PRIVACIDADE-INSTITUCIONAL");
    expect(MOY_CANCELLATION_REFUND_DRAFT_DOC.status).toBe("draft");
    expect(MOY_CANCELLATION_REFUND_DRAFT_DOC.version).toBe("1.0-MOY-DRAFT");
    expect(MOY_CANCELLATION_REFUND_DRAFT_DOC.banner).toContain("RASCUNHO NÃO PUBLICADO");
    expect(MOY_CANCELLATION_REFUND_DRAFT_DOC.sections.length).toBeGreaterThanOrEqual(6);

    const drafts = MOY_LEGAL_DOCUMENT_REGISTRY.filter((doc) => doc.status === "draft");
    expect(drafts).toHaveLength(3);
    expect(drafts.map((doc) => doc.docType).sort()).toEqual([
      "cancellation_refund",
      "privacy_policy",
      "terms_of_use",
    ]);
  });

  it("não publica e-mail ou WhatsApp não homologado nos documentos MOY", () => {
    const serialized = JSON.stringify([
      MOY_TERMS_OF_USE_DOC,
      MOY_PRIVACY_POLICY_DOC,
      MOY_CANCELLATION_REFUND_DRAFT_DOC,
    ]);
    expect(serialized).not.toContain("suporte@moy.ia.br");
    expect(serialized).not.toContain("privacidade@moy.ia.br");
    expect(serialized).not.toContain("6888-8202");
    expect(serialized).not.toContain("wa.me/");
  });

  it("alinha ofertas Anual ao uso justo sem prometer correções ilimitadas", () => {
    const anualBenefits = PLAN_OFFERS.ANUAL.included.map((item) => item.text.toLowerCase());
    expect(anualBenefits.some((text) => text.includes("até 60 correções"))).toBe(true);
    expect(anualBenefits.some((text) => text.includes("até 150 questões"))).toBe(true);
    expect(anualBenefits.join(" ")).not.toContain("correções de redação e discursivas ilimitada");
    const anualRow = PLAN_COMPARISON_ROWS.find((row) => row.feature.includes("Correção"));
    expect(anualRow?.anual).toContain("60");
  });

  it("mantém rotas canônicas apontando para documentos MOY (não legado Olívio)", () => {
    const root = process.cwd();
    for (const route of ["termos-de-uso", "politica-de-privacidade"]) {
      const source = readFileSync(
        path.join(root, "src", "app", "(public)", route, "page.tsx"),
        "utf8"
      );
      expect(source).toContain("legal-documents-moy");
      expect(source).not.toContain("legal-documents\"");
    }
    const cancelSource = readFileSync(
      path.join(root, "src", "app", "(public)", "politica-de-cancelamento-e-reembolso", "page.tsx"),
      "utf8"
    );
    expect(cancelSource).toContain("MOY_CANCELLATION_REFUND_DRAFT_DOC");
    expect(cancelSource).toContain("index: false");
  });

  it("elimina referências públicas obsoletas de olivio.com.br e Moy IA em SEO/rotas públicas", () => {
    const root = process.cwd();
    const files = [
      "src/app/concurso/[id]/page.tsx",
      "src/lib/landing-seo.ts",
      "src/lib/landing-types.ts",
      "src/app/sitemap.ts",
      "src/app/robots.ts",
      "src/lib/tracking.ts",
    ];
    for (const rel of files) {
      const content = readFileSync(path.join(root, rel), "utf8");
      expect(content, rel).not.toContain("olivio.com.br");
      expect(content, rel).not.toContain("Moy IA");
    }
    const robots = readFileSync(path.join(root, "src/app/robots.ts"), "utf8");
    expect(robots).toContain("/politica-de-cancelamento-e-reembolso");
  });
});
