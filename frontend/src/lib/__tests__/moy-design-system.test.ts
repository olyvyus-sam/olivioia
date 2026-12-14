import { describe, it, expect } from "vitest";
import { isDesignSystemGalleryEnabled } from "../design-system/gallery-guard";
import {
  MOY_BRAND_COLORS,
  MOY_CONTRAST_MATRIX,
  MOY_ICON_CATALOG,
  MOY_MOTION_TOKENS,
  MOY_SPACING_SCALE,
  MOY_TOKEN_COUNT,
  MOY_TYPOGRAPHY_SCALE,
  contrastRatio,
} from "../design-system/tokens";
import {
  FORBIDDEN_USER_JARGON,
  MOY_DOCUMENTARY_STATES,
} from "../design-system/document-states";
import {
  MOY_MAX_DOC_SIZE_BYTES,
  validateDocumentFileCandidate,
} from "@/components/moy/forms/moy-forms";

describe("MOY Design System — Guarda da Galeria (Seção 24)", () => {
  it("bloqueia /design-system em produção sem flag explícita", () => {
    expect(isDesignSystemGalleryEnabled({ NODE_ENV: "production" })).toBe(false);
  });

  it("bloqueia /design-system quando flag é explicitamente false mesmo em development", () => {
    expect(
      isDesignSystemGalleryEnabled({
        NODE_ENV: "development",
        MOY_ENABLE_DESIGN_SYSTEM_GALLERY: "false",
      })
    ).toBe(false);
  });

  it("libera /design-system apenas em preview autorizado (flag=true) ou development", () => {
    expect(
      isDesignSystemGalleryEnabled({
        NODE_ENV: "production",
        MOY_ENABLE_DESIGN_SYSTEM_GALLERY: "true",
      })
    ).toBe(true);
    expect(isDesignSystemGalleryEnabled({ NODE_ENV: "development" })).toBe(true);
  });
});

describe("MOY Design System — Identidade, Tokens e Contraste WCAG 2.2 AA", () => {
  it("preserva rigorosamente as três cores institucionais oficiais", () => {
    expect(MOY_BRAND_COLORS.orange.hex).toBe("#EA731A");
    expect(MOY_BRAND_COLORS.navy.hex).toBe("#082446");
    expect(MOY_BRAND_COLORS.ivory.hex).toBe("#F4F1E8");
    expect(MOY_TOKEN_COUNT).toBeGreaterThanOrEqual(90);
  });

  it("valida contrastes reais críticos (marinho/marfim AAA, marinho/laranja AA, laranja/marfim bloqueado)", () => {
    expect(contrastRatio("#082446", "#F4F1E8")).toBeGreaterThanOrEqual(13.5);
    expect(contrastRatio("#082446", "#EA731A")).toBeGreaterThanOrEqual(5.0);
    expect(contrastRatio("#B44D00", "#F4F1E8")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#EA731A", "#F4F1E8")).toBeLessThan(3.0);

    const orangeOnIvory = MOY_CONTRAST_MATRIX.find((c) => c.id === "CTR-06");
    expect(orangeOnIvory?.wcagNormal).toBe("FAIL");
    expect(orangeOnIvory?.recommendation).toContain("#B44D00");
  });

  it("mantém escala tipográfica, espaçamento 4/8px, motion e 21 ícones completos", () => {
    expect(MOY_TYPOGRAPHY_SCALE.length).toBeGreaterThanOrEqual(14);
    expect(MOY_SPACING_SCALE.every((s) => s.px % 4 === 0)).toBe(true);
    expect(MOY_MOTION_TOKENS.length).toBe(4);
    expect(MOY_ICON_CATALOG.length).toBe(21);
  });
});

describe("MOY Design System — Estados Documentais e Integridade SSOT (ACH-006)", () => {
  it("mapeia os 22 estados documentais reais incluindo SYLLABUS_PENDING_VALIDATION", () => {
    expect(MOY_DOCUMENTARY_STATES.length).toBe(22);
    const codes = new Set(MOY_DOCUMENTARY_STATES.map((s) => s.code));
    expect(codes.has("SYLLABUS_PENDING_VALIDATION")).toBe(true);
    expect(codes.has("DOCUMENT_VERSION_PENDING")).toBe(true);
    expect(codes.has("AWAITING_COMPLEMENTATION")).toBe(true);
    expect(codes.has("VALIDATED")).toBe(true);
    expect(codes.has("CONFLICTING")).toBe(true);
  });

  it("não expõe termos técnicos proibidos em nenhuma mensagem destinada ao estudante", () => {
    for (const st of MOY_DOCUMENTARY_STATES) {
      const combined = `${st.userTitle} ${st.userMessage} ${st.recommendedAction}`.toLowerCase();
      for (const jargon of FORBIDDEN_USER_JARGON) {
        expect(combined, `Termo proibido '${jargon}' em ${st.code}`).not.toContain(jargon);
      }
    }
  });

  it("preserva comportamento fail-closed nos estados de bloqueio reconciliados (NC-05)", () => {
    const byCode = (c: string) => MOY_DOCUMENTARY_STATES.find((s) => s.code === c);
    expect(byCode("SYLLABUS_PENDING_VALIDATION")?.blocksGeneration).toBe(true);
    expect(byCode("AWAITING_COMPLEMENTATION")?.blocksGeneration).toBe(true);
    expect(byCode("PARTIALLY_VALIDATED")?.blocksGeneration).toBe(true);
    expect(byCode("OUTDATED")?.blocksGeneration).toBe(true);
    expect(byCode("SUPERSEDED")?.blocksGeneration).toBe(true);
    expect(byCode("LEGACY_UNVERIFIED")?.blocksGeneration).toBe(true);
    expect(byCode("VALIDATED")?.blocksGeneration).toBe(false);
    expect(byCode("NOT_APPLICABLE")?.blocksGeneration).toBe(false);
  });

  it("valida formato e tamanho de arquivo no upload sem depender apenas de accept (NC-02)", () => {
    expect(validateDocumentFileCandidate({ name: "edital.pdf", size: 1024 }).ok).toBe(true);
    expect(validateDocumentFileCandidate({ name: "programa.docx", size: 2048 }).ok).toBe(true);
    expect(validateDocumentFileCandidate({ name: "virus.exe", size: 1024 }).ok).toBe(false);
    expect(validateDocumentFileCandidate({ name: "vazio.pdf", size: 0 }).ok).toBe(false);
    expect(
      validateDocumentFileCandidate({ name: "enorme.pdf", size: MOY_MAX_DOC_SIZE_BYTES + 1 }).ok
    ).toBe(false);
  });
});
