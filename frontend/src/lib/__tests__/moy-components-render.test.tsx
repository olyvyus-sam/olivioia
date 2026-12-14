import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  MoyButton,
  MoyInput,
  MoyFileUpload,
  MoyModal,
  MoyStartStudiesCard,
  MoyEvolutionCard,
  MoyDocumentPendingCard,
  MoyDocumentTrustCard,
  MoyDistractionFreeReader,
  MoyLogo,
} from "@/components/moy";

describe("MOY Components — Renderização, Estados e Acessibilidade", () => {
  it("renderiza variantes de MoyButton, estado disabled e loading (aria-busy)", () => {
    const primary = renderToStaticMarkup(<MoyButton variant="primary">Entrar</MoyButton>);
    const accent = renderToStaticMarkup(<MoyButton variant="accent">Começar</MoyButton>);
    const disabled = renderToStaticMarkup(<MoyButton disabled>Bloqueado</MoyButton>);
    const loading = renderToStaticMarkup(
      <MoyButton loading loadingText="Salvando...">Enviar</MoyButton>
    );
    expect(primary).toContain("Entrar");
    expect(primary).toContain("min-h-[44px]");
    expect(accent).toContain("var(--moy-orange)");
    expect(disabled).toContain("disabled");
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Salvando...");
  });

  it("renderiza MoyInput com erro acessível (role=alert e aria-invalid) e MoyFileUpload", () => {
    const html = renderToStaticMarkup(
      <MoyInput label="E-mail" type="email" error="E-mail inválido." required />
    );
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('role="alert"');
    expect(html).toContain("E-mail inválido.");

    const upload = renderToStaticMarkup(
      <MoyFileUpload selectedFileName="edital_oficial.pdf" onSelectFile={() => {}} />
    );
    expect(upload).toContain("edital_oficial.pdf");
    expect(upload).toContain("Selecionar arquivo PDF");
  });

  it("renderiza MoyModal com role=dialog e aria-modal=true quando aberto", () => {
    const closed = renderToStaticMarkup(
      <MoyModal open={false} title="Teste" onClose={() => {}}>Corpo</MoyModal>
    );
    expect(closed).toBe("");
    const opened = renderToStaticMarkup(
      <MoyModal open={true} title="Modal MOY" onClose={() => {}}>Conteúdo acessível</MoyModal>
    );
    expect(opened).toContain('role="dialog"');
    expect(opened).toContain('aria-modal="true"');
    expect(opened).toContain("Modal MOY");
  });

  it("renderiza os componentes exclusivos MOY e ativos oficiais da marca", () => {
    const logo = renderToStaticMarkup(<MoyLogo variant="lockup-official" />);
    expect(logo).toContain("/brand/moy/moy-lockup-official.png");

    const start = renderToStaticMarkup(
      <MoyStartStudiesCard
        discipline="Direito Administrativo"
        activityTitle="Atos Administrativos"
        estimatedMinutes={30}
        goal="Revisar atributos"
        onStart={() => {}}
      />
    );
    expect(start).toContain("Começar meus estudos");

    const evo = renderToStaticMarkup(
      <MoyEvolutionCard
        weeklyPercent={70}
        streakDays={5}
        completedTopics={7}
        totalTopics={10}
        goalLabel="Meta semanal"
      />
    );
    expect(evo).toContain("70%");

    const pending = renderToStaticMarkup(
      <MoyDocumentPendingCard
        foundSummary="Cargo encontrado"
        missingSummary="Conteúdo programático ausente"
        whyNeeded="Segurança documental"
        lockedTools={["Flashcards"]}
        howToResolve="Envie o PDF complementar"
        onUploadClick={() => {}}
      />
    );
    expect(pending).toContain("Ferramentas temporariamente bloqueadas");

    const trust = renderToStaticMarkup(
      <MoyDocumentTrustCard
        documentName="Edital 01/2026"
        sourceInstitution="Banca Exemplo"
        versionLabel="v1"
        updatedAt="13/12/2026"
        roleName="Analista"
        confirmedItems={["Cargo validado"]}
        pendingItems={[]}
      />
    );
    expect(trust).toContain("Conferido");

    const reader = renderToStaticMarkup(
      <MoyDistractionFreeReader
        discipline="Direito"
        title="Leitura"
        paragraphs={["Parágrafo de exemplo."]}
      />
    );
    expect(reader).toContain("Modo leitura sem distrações");
  });

  it("declara suporte explícito a prefers-reduced-motion nos tokens e fundações CSS", () => {
    const tokensCss = fs.readFileSync(
      path.resolve(__dirname, "../../styles/tokens/moy-tokens.css"),
      "utf-8"
    );
    const foundCss = fs.readFileSync(
      path.resolve(__dirname, "../../styles/foundations/moy-foundations.css"),
      "utf-8"
    );
    expect(tokensCss).toContain("prefers-reduced-motion: reduce");
    expect(foundCss).toContain("prefers-reduced-motion: reduce");
  });
});
