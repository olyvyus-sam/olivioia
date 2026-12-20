"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, CheckCircle2, ShieldCheck } from "lucide-react";
import {
  MOY_COLOR_TOKENS,
  MOY_DS_VERSION,
  MOY_HOMOLOGATED_MODULES,
  MOY_LAYOUT_TOKENS,
  MOY_QUARANTINE_ROUTES,
  MOY_TYPOGRAPHY_TOKENS,
} from "./moy-ds-1.0-tokens";
import "./moy-ds-1.0-portal.css";

type CategoryFilter = "todos" | "comercial" | "assinante" | "catalogo";

export function MoyDesignSystem10Portal() {
  const [filter, setFilter] = useState<CategoryFilter>("todos");
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);

  useEffect(() => {
    const checkZoom = () => {
      const rootPx = parseFloat(
        window.getComputedStyle(document.documentElement).fontSize || "16"
      );
      setTextZoomHigh(rootPx >= 22);
    };
    checkZoom();
    window.addEventListener("resize", checkZoom);
    const mo = new MutationObserver(checkZoom);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    return () => {
      window.removeEventListener("resize", checkZoom);
      mo.disconnect();
    };
  }, []);

  const visibleModules =
    filter === "todos"
      ? MOY_HOMOLOGATED_MODULES
      : MOY_HOMOLOGATED_MODULES.filter((m) => m.category === filter);

  return (
    <div
      className="moy-ds10-root"
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      <header className="moy-ds10-header">
        <div className="moy-ds10-wrap moy-ds10-header-row">
          <picture>
            <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
            <img
              src="/brand/moy/moy-header.png"
              alt="MOY — Design System 1.0"
              className="moy-ds10-brand"
              width={164}
              height={51}
            />
          </picture>

          <span className="moy-ds10-version-pill" data-testid="ds10-version-pill">
            Design System MOY {MOY_DS_VERSION} · Etapa 06-C.8
          </span>
        </div>
      </header>

      <main className="moy-ds10-wrap moy-ds10-main">
        {/* Hero consolidado */}
        <section className="moy-ds10-hero" aria-labelledby="ds10-h1">
          <p className="moy-ds10-eyebrow">
            Consolidação Oficial · Etapa 06-C.8 (Laboratório)
          </p>
          <h1 id="ds10-h1" className="moy-ds10-h1">
            Design System MOY 1.0 — Tokens, Padrões e Catálogo Homologado
          </h1>
          <p className="moy-ds10-hero-desc">
            Base unificada e versionada que consolida a identidade visual, os
            tokens canônicos, a grade editorial comum e todas as interfaces
            homologadas de 06-C.3 a 06-C.7, preparando o terreno estável para
            06-D (Arquitetura de Informação e Navegação).
          </p>
        </section>

        {/* 1. Paleta institucional canônica */}
        <section className="moy-ds10-section" aria-labelledby="ds10-colors-h2">
          <p className="moy-ds10-eyebrow">1. Tokens Cromáticos Canônicos</p>
          <h2 id="ds10-colors-h2" className="moy-ds10-h2">
            Paleta institucional inegociável (4 cores oficiais)
          </h2>
          <div className="moy-ds10-grid-4">
            {MOY_COLOR_TOKENS.map((c) => (
              <article
                key={c.token}
                className="moy-ds10-card"
                data-testid={`ds10-color-${c.token}`}
              >
                <div
                  className="moy-ds10-swatch"
                  style={{ backgroundColor: c.hex }}
                  aria-hidden="true"
                />
                <h3 className="moy-ds10-card-title">{c.name}</h3>
                <code className="moy-ds10-code">
                  {c.token}: {c.hex}
                </code>
                <p className="moy-ds10-prose">{c.usage}</p>
                <p className="moy-ds10-prose">
                  <strong>Contraste:</strong> {c.contrastNote}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 2. Tipografia e grade editorial */}
        <section className="moy-ds10-section" aria-labelledby="ds10-typo-h2">
          <p className="moy-ds10-eyebrow">
            2. Tipografia, Grade Editorial e Acessibilidade WCAG 2.2 AA
          </p>
          <h2 id="ds10-typo-h2" className="moy-ds10-h2">
            Regras estruturais de leitura, foco e reflow a 200%
          </h2>
          <div className="moy-ds10-grid-2">
            <article className="moy-ds10-card">
              <h3 className="moy-ds10-card-title">Famílias Tipográficas</h3>
              {MOY_TYPOGRAPHY_TOKENS.map((t) => (
                <div key={t.token}>
                  <code className="moy-ds10-code">
                    {t.token} · {t.family} ({t.weights})
                  </code>
                  <p className="moy-ds10-prose" style={{ marginTop: 6 }}>
                    {t.usage}
                  </p>
                </div>
              ))}
            </article>

            <article className="moy-ds10-card moy-ds10-card--ivory">
              <h3 className="moy-ds10-card-title">
                Critérios de Grade, Foco e Reflow
              </h3>
              <ul className="moy-ds10-list">
                {MOY_LAYOUT_TOKENS.map((l) => (
                  <li key={l.token} className="moy-ds10-prose">
                    <strong>{l.token}</strong> ({l.value}): {l.rule}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>

        {/* 3. Catálogo consolidado das interfaces homologadas */}
        <section className="moy-ds10-section" aria-labelledby="ds10-cat-h2">
          <p className="moy-ds10-eyebrow">
            3. Catálogo Homologado MOY 1.0 ({MOY_HOMOLOGATED_MODULES.length}{" "}
            referências congeladas)
          </p>
          <h2 id="ds10-cat-h2" className="moy-ds10-h2">
            Interfaces aprovadas em 06-C.3 a 06-C.7 (preservadas intactas)
          </h2>

          <div
            className="moy-ds10-filter-row"
            role="group"
            aria-label="Filtrar módulos homologados por categoria"
          >
            {(
              [
                ["todos", "Todos (9)"],
                ["comercial", "Dobras Comerciais (4)"],
                ["assinante", "Área do Assinante (4)"],
                ["catalogo", "Biblioteca Visual (1)"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="moy-ds10-filter-btn"
                data-testid={`ds10-filter-${key}`}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="moy-ds10-grid-2" data-testid="ds10-modules-grid">
            {visibleModules.map((mod) => (
              <article
                key={mod.id}
                className="moy-ds10-card"
                data-testid={`ds10-mod-${mod.id}`}
              >
                <p className="moy-ds10-eyebrow">
                  {mod.stage} · SHA {mod.commitApp}
                </p>
                <h3 className="moy-ds10-card-title">{mod.title}</h3>
                <p className="moy-ds10-prose">{mod.summary}</p>
                <p className="moy-ds10-prose">
                  <ShieldCheck
                    size={15}
                    aria-hidden="true"
                    style={{ display: "inline", verticalAlign: "text-bottom", marginRight: 6 }}
                  />
                  <strong>Referências congeladas:</strong> {mod.frozenRefs}
                </p>
                <Link href={mod.route} className="moy-ds10-link-btn">
                  <span>Abrir referência homologada</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Ativos da marca (PND-01) e Quarentena controlada */}
        <section className="moy-ds10-section" aria-labelledby="ds10-gov-h2">
          <p className="moy-ds10-eyebrow">
            4. Ativos da Marca, Lacunas Oficiais e Quarentena
          </p>
          <h2 id="ds10-gov-h2" className="moy-ds10-h2">
            Transparência documental antes do encerramento da 06-C
          </h2>
          <div className="moy-ds10-grid-2">
            <article
              className="moy-ds10-card moy-ds10-card--pnd"
              data-testid="ds10-pnd01-card"
            >
              <h3 className="moy-ds10-card-title">
                <AlertTriangle
                  size={17}
                  aria-hidden="true"
                  style={{ display: "inline", verticalAlign: "text-bottom", marginRight: 6 }}
                />
                Pendência PND-01 (Ativos de Marca — Responsabilidade do Proprietário)
              </h3>
              <p className="moy-ds10-prose">
                <CheckCircle2
                  size={15}
                  aria-hidden="true"
                  style={{ display: "inline", verticalAlign: "text-bottom", marginRight: 6 }}
                />
                <strong>Já homologados:</strong> assinatura horizontal{" "}
                <code>moy-header.png</code> / <code>moy-header.webp</code>{" "}
                (963×299 transparente) e ícone oficial do aplicativo.
              </p>
              <p className="moy-ds10-prose">
                <strong>Lacuna oficial pendente:</strong> fornecimento pelo
                proprietário do <strong>SVG vetorial nativo</strong> e da{" "}
                <strong>versão monocromática oficial</strong>. Nenhum SVG
                sintético foi fabricado neste portal.
              </p>
            </article>

            <article className="moy-ds10-card moy-ds10-card--ivory">
              <h3 className="moy-ds10-card-title">
                Rotas em Quarentena / Histórico (não reutilizar)
              </h3>
              <p className="moy-ds10-prose">
                Preservadas no repositório apenas para rastreabilidade, auditoria
                e rollback — substituídas pelas referências MOY 1.0 acima:
              </p>
              <ul className="moy-ds10-list">
                {MOY_QUARANTINE_ROUTES.map((q, idx) => (
                  <li key={idx} className="moy-ds10-prose">
                    {q}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      </main>

      <footer className="moy-ds10-wrap moy-ds10-footer">
        <span>
          MOY 06-C.8 — Consolidação do Design System 1.0 · Portal de laboratório
          isolado
        </span>
        <span>
          PND-01 (SVG nativo/monocromático) e PND-07 (reconciliação Etapa 02)
          mantidas abertas até decisão expressa do proprietário.
        </span>
      </footer>
    </div>
  );
}
