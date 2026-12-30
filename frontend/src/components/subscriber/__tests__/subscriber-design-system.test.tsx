import React from "react";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  SubscriberPageShell,
  MoyPanel,
  MoyButton,
  MoyBadge,
  MoyStatCard,
  MoyEmptyState,
  MoyLoadingState,
  MoyErrorState,
  MoyModal,
} from "../index";

describe("MOY Subscriber Design System 360°", () => {
  it("renders SubscriberPageShell with MOY header hierarchy", () => {
    const html = renderToStaticMarkup(
      <SubscriberPageShell
        eyebrow="MEU CONCURSO"
        title="Painel de Estudos"
        subtitle="Acompanhe seu progresso real."
        testId="test-shell"
      >
        <p>Conteúdo central</p>
      </SubscriberPageShell>
    );
    expect(html).toContain("MEU CONCURSO");
    expect(html).toContain("Painel de Estudos");
    expect(html).toContain("Acompanhe seu progresso real.");
    expect(html).toContain("data-testid=\"test-shell\"");
  });

  it("renders MoyPanel, MoyBadge, MoyButton and MoyStatCard with MOY palette", () => {
    const html = renderToStaticMarkup(
      <MoyPanel tone="default">
        <MoyBadge tone="orange">Ativo</MoyBadge>
        <MoyStatCard label="Acertos" value="84%" hint="Últimos 7 dias" />
        <MoyButton variant="primary">Iniciar estudo</MoyButton>
      </MoyPanel>
    );
    expect(html).toContain("#EA731A");
    expect(html).toContain("#082446");
    expect(html).toContain("84%");
    expect(html).toContain("Iniciar estudo");
  });

  it("renders empty, loading, error and modal states accessibly", () => {
    const html = renderToStaticMarkup(
      <>
        <MoyEmptyState title="Sem itens" description="Nenhum registro encontrado." />
        <MoyLoadingState label="Carregando..." />
        <MoyErrorState message="Falha na conexão" />
        <MoyModal open={true} onClose={() => {}} title="Configurar">
          <div>Corpo do modal</div>
        </MoyModal>
      </>
    );
    expect(html).toContain("Sem itens");
    expect(html).toContain("role=\"status\"");
    expect(html).toContain("role=\"alert\"");
    expect(html).toContain("role=\"dialog\"");
    expect(html).toContain("aria-modal=\"true\"");
  });
});
