"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  History,
  Lock,
  RefreshCw,
} from "lucide-react";
import "./moy-documental-experience.css";

interface SourceReference {
  id: string;
  documentName: string;
  versionLabel: string;
  versionStatus: "vigente" | "superada";
  page: string;
  sectionRef: string;
  excerpt: string;
  versionNote: string;
  alternateSourceId?: string;
  alternateLabel?: string;
}

interface LinkedDocument {
  id: string;
  name: string;
  state: "available" | "missing" | "rectification" | "superseded";
  stateLabel: string;
  meta: string;
}

interface SyllabusItem {
  id: string;
  discipline: string;
  title: string;
  summary: string;
  state: "available" | "unavailable" | "rectified";
  badgeLabel: string;
  sourceId?: string;
  previousSourceId?: string;
  blockedReason?: string;
}

interface CargoCase {
  id: "caso-1" | "caso-2" | "caso-3";
  caseTag: string;
  cargoTitle: string;
  organSubtitle: string;
  statusPill: string;
  summaryDescription: string;
  banner?: {
    title: string;
    text: string;
    blockedActionLabel?: string;
    sourceId?: string;
    sourceBtnLabel?: string;
    previousSourceId?: string;
    previousBtnLabel?: string;
  };
  documents: LinkedDocument[];
  syllabus: SyllabusItem[];
  sources: Record<string, SourceReference>;
}

const CARGO_CASES: CargoCase[] = [
  {
    id: "caso-1",
    caseTag: "Caso 1 · Edital e anexo disponíveis",
    cargoTitle: "Analista Judiciário — Área Administrativa",
    organSubtitle: "TRF · Edital ilustrativo nº 01/2026 + Anexo II",
    statusPill: "Documentação completa · 2 documentos vinculados",
    summaryDescription:
      "O edital de abertura e o Anexo II de conteúdo programático estão vinculados a este cargo. Cada tópico aponta para o documento, a página e o trecho ilustrativo correspondente.",
    documents: [
      {
        id: "doc-c1-edital",
        name: "Edital de Abertura nº 01/2026 (ilustrativo)",
        state: "available",
        stateLabel: "Disponível · Vigente",
        meta: "Regras gerais, estrutura das provas e critérios de avaliação · 24 páginas.",
      },
      {
        id: "doc-c1-anexo2",
        name: "Anexo II — Conteúdo Programático por Cargo (ilustrativo)",
        state: "available",
        stateLabel: "Disponível · Vigente",
        meta: "Detalhamento de disciplinas e tópicos para Analista Judiciário · Páginas 25 a 38.",
      },
    ],
    syllabus: [
      {
        id: "c1-port",
        discipline: "Língua Portuguesa",
        title: "Compreensão, interpretação e coesão textual",
        summary:
          "Distinção entre tema e tese, inferência apoiada no texto, mecanismos de coesão referencial e sequencial e reescrita de períodos.",
        state: "available",
        badgeLabel: "Anexo II · p. 26",
        sourceId: "src-c1-port",
      },
      {
        id: "c1-adm",
        discipline: "Direito Administrativo",
        title: "Atos administrativos: requisitos, atributos e extinção",
        summary:
          "Elementos de validade do ato administrativo, presunção de legitimidade, autoexecutoriedade, anulação e revogação.",
        state: "available",
        badgeLabel: "Anexo II · p. 29",
        sourceId: "src-c1-adm",
      },
      {
        id: "c1-rlm",
        discipline: "Raciocínio Lógico",
        title: "Estruturas lógicas e equivalências proposicionais",
        summary:
          "Proposições simples e compostas, tabelas-verdade, negação de proposições compostas e argumentação dedutiva.",
        state: "available",
        badgeLabel: "Anexo II · p. 31",
        sourceId: "src-c1-rlm",
      },
    ],
    sources: {
      "src-c1-port": {
        id: "src-c1-port",
        documentName: "Anexo II — Conteúdo Programático (Edital nº 01/2026)",
        versionLabel: "Versão vigente (publicação original)",
        versionStatus: "vigente",
        page: "Página 26",
        sectionRef: "Item 1.1 — Conhecimentos Gerais · Língua Portuguesa",
        excerpt:
          "\"1. Compreensão e interpretação de textos de gêneros variados. 2. Reconhecimento de tipos e gêneros textuais. 3. Domínio dos mecanismos de coesão textual: emprego de elementos de referenciação, substituição e repetição, de conectores e de outros elementos de sequenciação textual.\"",
        versionNote:
          "Trecho ilustrativo vinculado diretamente ao Anexo II vigente para o cargo Analista Judiciário — Área Administrativa.",
      },
      "src-c1-adm": {
        id: "src-c1-adm",
        documentName: "Anexo II — Conteúdo Programático (Edital nº 01/2026)",
        versionLabel: "Versão vigente (publicação original)",
        versionStatus: "vigente",
        page: "Página 29",
        sectionRef: "Item 2.2 — Conhecimentos Específicos · Direito Administrativo",
        excerpt:
          "\"4. Ato administrativo: conceito, requisitos, atributos, classificação e espécies. 4.1 Extinção do ato administrativo: cassação, anulação, revogação e convalidação.\"",
        versionNote:
          "Trecho ilustrativo vinculado diretamente ao Anexo II vigente para o cargo Analista Judiciário — Área Administrativa.",
      },
      "src-c1-rlm": {
        id: "src-c1-rlm",
        documentName: "Anexo II — Conteúdo Programático (Edital nº 01/2026)",
        versionLabel: "Versão vigente (publicação original)",
        versionStatus: "vigente",
        page: "Página 31",
        sectionRef: "Item 1.3 — Conhecimentos Gerais · Raciocínio Lógico",
        excerpt:
          "\"1. Estruturas lógicas. 2. Lógica de argumentação: analogias, inferências, deduções e conclusões. 3. Lógica sentencial (proposicional): proposições simples e compostas, tabelas-verdade e equivalências.\"",
        versionNote:
          "Trecho ilustrativo vinculado diretamente ao Anexo II vigente para o cargo Analista Judiciário — Área Administrativa.",
      },
    },
  },
  {
    id: "caso-2",
    caseTag: "Caso 2 · Anexo obrigatório ausente",
    cargoTitle: "Técnico Judiciário — Área Administrativa",
    organSubtitle: "TRT · Edital ilustrativo nº 02/2026 (Anexo III ausente)",
    statusPill: "Bloqueio parcial · Falta Anexo III obrigatório",
    summaryDescription:
      "O edital de abertura está disponível para consulta das regras gerais, mas o Anexo III (Conteúdo Programático Detalhado) ainda não foi vinculado. Ações que dependem dos tópicos detalhados permanecem bloqueadas.",
    banner: {
      title: "Anexo obrigatório ausente: Anexo III — Conteúdo Programático",
      text: "Você já pode consultar as regras gerais e a distribuição das provas no Edital nº 02/2026. O detalhamento por disciplina e a geração do plano completo permanecem bloqueados até a vinculação do Anexo III.",
      blockedActionLabel:
        "Montar plano detalhado por tópico (bloqueado — falta Anexo III)",
      sourceId: "src-c2-edital-regras",
      sourceBtnLabel: "Consultar trecho disponível no Edital (p. 7)",
    },
    documents: [
      {
        id: "doc-c2-edital",
        name: "Edital de Abertura nº 02/2026 (ilustrativo)",
        state: "available",
        stateLabel: "Disponível · Consulta liberada",
        meta: "Cronograma, etapas, número de questões e critérios de aprovação · 18 páginas.",
      },
      {
        id: "doc-c2-anexo3",
        name: "Anexo III — Conteúdo Programático Detalhado (obrigatório)",
        state: "missing",
        stateLabel: "Ausente · Bloqueia detalhamento",
        meta: "Documento obrigatório ainda não anexado. Sem ele, a MOY não inventa tópicos nem libera o plano detalhado.",
      },
    ],
    syllabus: [
      {
        id: "c2-regras",
        discipline: "Estrutura da Prova (já disponível)",
        title: "Composição objetiva: 60 questões (20 Gerais + 40 Específicas)",
        summary:
          "Informação confirmada no corpo do Edital de Abertura nº 02/2026. Disponível para consulta imediata na fonte.",
        state: "available",
        badgeLabel: "Edital nº 02/2026 · p. 7",
        sourceId: "src-c2-edital-regras",
      },
      {
        id: "c2-disciplinas",
        discipline: "Conteúdo Programático por Disciplina",
        title: "Lista detalhada de tópicos — Indisponível sem o Anexo III",
        summary:
          "Os assuntos específicos de cada disciplina dependem do Anexo III obrigatório, que ainda não consta na pasta documental deste cargo.",
        state: "unavailable",
        badgeLabel: "Indisponível · Aguarda Anexo III",
        blockedReason: "Abrir tópicos por disciplina (indisponível — falta Anexo III)",
      },
    ],
    sources: {
      "src-c2-edital-regras": {
        id: "src-c2-edital-regras",
        documentName: "Edital de Abertura nº 02/2026 (ilustrativo)",
        versionLabel: "Versão vigente · Regras gerais",
        versionStatus: "vigente",
        page: "Página 7",
        sectionRef: "Item 6.1 — Da Prova Objetiva e Remissão ao Anexo III",
        excerpt:
          "\"6.1 A prova objetiva será composta por 60 questões de múltipla escolha, sendo 20 de Conhecimentos Gerais e 40 de Conhecimentos Específicos. 6.2 O detalhamento integral dos conteúdos programáticos constará do Anexo III deste Edital.\"",
        versionNote:
          "Este trecho já está disponível para consulta. Como o Anexo III ainda está ausente, nenhuma disciplina ou tópico detalhado é presumido.",
      },
    },
  },
  {
    id: "caso-3",
    caseTag: "Caso 3 · Retificação ilustrativa",
    cargoTitle: "Analista do MPU — Especialidade Direito",
    organSubtitle: "MPU · Edital nº 03/2026 + Retificação nº 01/2026 vigente",
    statusPill: "Versão vigente: Retificação nº 01/2026",
    summaryDescription:
      "A Retificação nº 01/2026 alterou o conteúdo de Direito Administrativo e ajustou o peso de Direito Constitucional. A versão vigente prevalece na visualização, preservando o acesso explícito à versão anterior superada.",
    banner: {
      title: "Retificação nº 01/2026 em vigor sobre o Edital nº 03/2026",
      text: "Trecho alterado: inclusão expressa da Lei de Improbidade Administrativa atualizada no tópico de Direito Administrativo. A versão original permanece acessível para conferência com marcação de estado superado.",
      sourceId: "src-c3-retif-vigente",
      sourceBtnLabel: "Abrir fonte da retificação vigente (p. 2)",
      previousSourceId: "src-c3-edital-anterior",
      previousBtnLabel: "Consultar versão anterior (superada)",
    },
    documents: [
      {
        id: "doc-c3-retif",
        name: "Retificação nº 01/2026 (ilustrativa)",
        state: "rectification",
        stateLabel: "Vigente · Altera Edital nº 03/2026",
        meta: "Atualiza o item 3.4 de Direito Administrativo e o quadro de pesos · 3 páginas.",
      },
      {
        id: "doc-c3-original",
        name: "Edital nº 03/2026 — Publicação original (ilustrativa)",
        state: "superseded",
        stateLabel: "Versão anterior · Superada no item 3.4",
        meta: "Preservada para rastreabilidade e comparação histórica · 30 páginas.",
      },
    ],
    syllabus: [
      {
        id: "c3-adm-retif",
        discipline: "Direito Administrativo",
        title: "Improbidade Administrativa (atualizada pela Retificação nº 01/2026)",
        summary:
          "Trecho alterado na versão vigente: passa a exigir expressamente a Lei nº 8.429/1992 com as alterações da Lei nº 14.230/2021 e jurisprudência correlata.",
        state: "rectified",
        badgeLabel: "Alterado · Retificação nº 01/2026 (vigente)",
        sourceId: "src-c3-retif-vigente",
        previousSourceId: "src-c3-edital-anterior",
      },
      {
        id: "c3-const",
        discipline: "Direito Constitucional",
        title: "Funções essenciais à Justiça e Ministério Público",
        summary:
          "Texto programático mantido do Edital nº 03/2026, com peso da disciplina atualizado na Retificação nº 01/2026.",
        state: "available",
        badgeLabel: "Edital nº 03/2026 · p. 19 (vigente)",
        sourceId: "src-c3-const",
      },
    ],
    sources: {
      "src-c3-retif-vigente": {
        id: "src-c3-retif-vigente",
        documentName: "Retificação nº 01/2026 ao Edital nº 03/2026 (ilustrativa)",
        versionLabel: "VERSÃO VIGENTE — Retificação nº 01/2026",
        versionStatus: "vigente",
        page: "Página 2",
        sectionRef: "Art. 1º · Nova redação do Item 3.4 (Direito Administrativo)",
        excerpt:
          "\"Onde se lia: '3.4 Agentes públicos e responsabilidade civil do Estado', leia-se: '3.4 Agentes públicos, responsabilidade civil do Estado e Improbidade Administrativa (Lei nº 8.429/1992 com a redação dada pela Lei nº 14.230/2021)'.\"",
        versionNote:
          "Esta é a versão vigente que rege o conteúdo programático atual. A redação original foi preservada para conferência.",
        alternateSourceId: "src-c3-edital-anterior",
        alternateLabel: "Ver versão anterior (superada)",
      },
      "src-c3-edital-anterior": {
        id: "src-c3-edital-anterior",
        documentName: "Edital nº 03/2026 — Publicação original (ilustrativa)",
        versionLabel: "VERSÃO ANTERIOR — SUPERADA pela Retificação nº 01/2026",
        versionStatus: "superada",
        page: "Página 21",
        sectionRef: "Item 3.4 original (substituído pela Retificação nº 01/2026)",
        excerpt:
          "\"3.4 Agentes públicos e responsabilidade civil do Estado.\" (Redação original anterior à inclusão expressa de Improbidade Administrativa.)",
        versionNote:
          "Atenção: esta versão foi SUPERADA pela Retificação nº 01/2026 e permanece disponível apenas para rastreabilidade histórica.",
        alternateSourceId: "src-c3-retif-vigente",
        alternateLabel: "Voltar para a versão vigente (Retificação nº 01/2026)",
      },
      "src-c3-const": {
        id: "src-c3-const",
        documentName: "Edital nº 03/2026 — Conteúdo Programático (ilustrativo)",
        versionLabel: "Versão vigente (texto não alterado na retificação)",
        versionStatus: "vigente",
        page: "Página 19",
        sectionRef: "Item 3.1 — Direito Constitucional",
        excerpt:
          "\"3.1 Organização dos Poderes e Funções Essenciais à Justiça: Ministério Público — princípios institucionais, garantias, vedações e atribuições constitucionais.\"",
        versionNote:
          "Trecho vigente do Edital nº 03/2026, sem alteração de conteúdo na Retificação nº 01/2026.",
      },
    },
  },
];

export function MoyDocumentalExperience() {
  const [selectedCaseId, setSelectedCaseId] = useState<CargoCase["id"]>("caso-1");
  const [openSourceId, setOpenSourceId] = useState<string | null>(null);
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);

  const cargoHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const sourceHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const sourcePanelRef = useRef<HTMLElement | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const currentCase =
    CARGO_CASES.find((c) => c.id === selectedCaseId) ?? CARGO_CASES[0];
  const currentSource = openSourceId
    ? currentCase.sources[openSourceId] ?? null
    : null;

  // Detecta ampliação textual >= 150-200% para reflow seguro sem overflow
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

  // Fechar fonte documental com Escape devolvendo o foco ao ponto de origem
  useEffect(() => {
    if (!openSourceId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleReturnToOrigin();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSourceId]);

  const handleSelectCase = (caseId: CargoCase["id"]) => {
    setSelectedCaseId(caseId);
    setOpenSourceId(null);
    lastTriggerRef.current = null;
    window.requestAnimationFrame(() => {
      cargoHeadingRef.current?.focus();
    });
  };

  const handleOpenSource = (
    sourceId: string,
    triggerEl?: HTMLButtonElement | null
  ) => {
    if (triggerEl) {
      lastTriggerRef.current = triggerEl;
    }
    setOpenSourceId(sourceId);
    window.requestAnimationFrame(() => {
      sourcePanelRef.current?.scrollIntoView({
        behavior: "auto",
        block: "nearest",
      });
      sourceHeadingRef.current?.focus();
    });
  };

  const handleReturnToOrigin = () => {
    setOpenSourceId(null);
    window.requestAnimationFrame(() => {
      if (lastTriggerRef.current && document.body.contains(lastTriggerRef.current)) {
        lastTriggerRef.current.scrollIntoView({
          behavior: "auto",
          block: "center",
        });
        lastTriggerRef.current.focus();
      } else {
        cargoHeadingRef.current?.focus();
      }
    });
  };

  return (
    <div
      className="moy-d6-root"
      data-case={selectedCaseId}
      data-source-open={currentSource ? "true" : "false"}
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      {/* Cabeçalho oficial MOY */}
      <header className="moy-d6-header">
        <div className="moy-d6-wrap moy-d6-header-row">
          <picture>
            <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
            <img
              src="/brand/moy/moy-header.png"
              alt="MOY — Experiência Documental Inteligente"
              className="moy-d6-brand"
              width={164}
              height={51}
            />
          </picture>

          <span className="moy-d6-demo-tag">
            Protótipo 06-C.6 · Dados ilustrativos
          </span>
        </div>
      </header>

      <main className="moy-d6-wrap moy-d6-main">
        {/* Introdução concisa */}
        <section className="moy-d6-intro" aria-label="Apresentação da experiência documental">
          <p className="moy-d6-eyebrow">Experiência Documental Inteligente</p>
          <h1 className="moy-d6-h1">
            Escolha o cargo e confira a fonte de cada informação
          </h1>
          <p className="moy-d6-lead">
            Veja quais documentos sustentam o conteúdo programático, identifique
            eventuais anexos ausentes e compare versões retificadas sem sair do
            seu ponto de leitura.
          </p>
        </section>

        {/* Seletor de cargos (3 casos demonstrativos) */}
        <section aria-label="Seleção de cargo demonstrativo">
          <div className="moy-d6-cargo-bar" role="group" aria-label="Cargos disponíveis para demonstração">
            {CARGO_CASES.map((c) => {
              const active = c.id === selectedCaseId;
              return (
                <button
                  key={c.id}
                  type="button"
                  className="moy-d6-cargo-btn"
                  data-testid={`d6-select-${c.id}`}
                  aria-pressed={active}
                  onClick={() => handleSelectCase(c.id)}
                >
                  <span className="moy-d6-cargo-case">{c.caseTag}</span>
                  <span className="moy-d6-cargo-title">{c.cargoTitle}</span>
                  <span className="moy-d6-cargo-sub">{c.organSubtitle}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Ato 1 — Resumo documental do cargo selecionado (Azul-Marinho MOY) */}
        <section
          className="moy-d6-summary"
          aria-labelledby="d6-cargo-heading"
          data-testid="d6-cargo-summary"
        >
          <div className="moy-d6-summary-top">
            <div className="moy-d6-summary-title-col">
              <p className="moy-d6-summary-eyebrow">{currentCase.caseTag}</p>
              <h2
                id="d6-cargo-heading"
                ref={cargoHeadingRef}
                tabIndex={-1}
                className="moy-d6-summary-h2"
              >
                {currentCase.cargoTitle}
              </h2>
              <p className="moy-d6-summary-desc">
                {currentCase.summaryDescription}
              </p>
            </div>

            <span className="moy-d6-status-pill" data-testid="d6-status-pill">
              {currentCase.id === "caso-1" && (
                <CheckCircle2 size={16} aria-hidden="true" />
              )}
              {currentCase.id === "caso-2" && (
                <AlertTriangle size={16} aria-hidden="true" />
              )}
              {currentCase.id === "caso-3" && (
                <RefreshCw size={16} aria-hidden="true" />
              )}
              <span>{currentCase.statusPill}</span>
            </span>
          </div>

          <div className="moy-d6-docs-grid" aria-label="Documentos vinculados ao cargo">
            {currentCase.documents.map((doc) => (
              <article
                key={doc.id}
                className="moy-d6-doc-item"
                data-doc-state={doc.state}
                data-testid={`d6-doc-${doc.id}`}
              >
                <div className="moy-d6-doc-head">
                  <h3 className="moy-d6-doc-name">{doc.name}</h3>
                  <span className="moy-d6-doc-state">
                    {doc.state === "missing" ? (
                      <Lock size={13} aria-hidden="true" />
                    ) : (
                      <FileText size={13} aria-hidden="true" />
                    )}
                    <span>{doc.stateLabel}</span>
                  </span>
                </div>
                <p className="moy-d6-doc-meta">{doc.meta}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Faixa específica para Caso 2 (Anexo ausente) ou Caso 3 (Retificação) */}
        {currentCase.banner && (
          <section
            className="moy-d6-banner"
            aria-label={currentCase.banner.title}
            data-testid="d6-case-banner"
          >
            <h3 className="moy-d6-banner-title">
              {currentCase.id === "caso-2" ? (
                <AlertTriangle size={18} aria-hidden="true" />
              ) : (
                <History size={18} aria-hidden="true" />
              )}
              <span>{currentCase.banner.title}</span>
            </h3>
            <p className="moy-d6-banner-text">{currentCase.banner.text}</p>

            <div className="moy-d6-banner-actions">
              {currentCase.banner.sourceId && (
                <button
                  type="button"
                  className="moy-d6-btn-primary"
                  data-testid="d6-banner-open-source"
                  onClick={(e) =>
                    handleOpenSource(
                      currentCase.banner!.sourceId!,
                      e.currentTarget
                    )
                  }
                >
                  <BookOpen size={16} aria-hidden="true" />
                  <span>{currentCase.banner.sourceBtnLabel}</span>
                </button>
              )}

              {currentCase.banner.previousSourceId && (
                <button
                  type="button"
                  className="moy-d6-btn-secondary"
                  data-testid="d6-banner-open-previous"
                  onClick={(e) =>
                    handleOpenSource(
                      currentCase.banner!.previousSourceId!,
                      e.currentTarget
                    )
                  }
                >
                  <History size={16} aria-hidden="true" />
                  <span>{currentCase.banner.previousBtnLabel}</span>
                </button>
              )}

              {currentCase.banner.blockedActionLabel && (
                <button
                  type="button"
                  className="moy-d6-btn-blocked"
                  data-testid="d6-blocked-plan-btn"
                  disabled
                  aria-disabled="true"
                >
                  <Lock size={15} aria-hidden="true" />
                  <span>{currentCase.banner.blockedActionLabel}</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Ato 2 — Conteúdo programático + Visualizador de Fonte Documental */}
        <div
          className="moy-d6-workspace"
          data-has-source={currentSource ? "true" : "false"}
        >
          <section
            className="moy-d6-syllabus"
            aria-labelledby="d6-syllabus-heading"
          >
            <h3 id="d6-syllabus-heading" className="moy-d6-section-heading">
              Conteúdo programático e rastreabilidade
            </h3>

            <ul className="moy-d6-topic-list">
              {currentCase.syllabus.map((item) => {
                const isSourceActive =
                  currentSource &&
                  (currentSource.id === item.sourceId ||
                    currentSource.id === item.previousSourceId);
                return (
                  <li
                    key={item.id}
                    className="moy-d6-topic-card"
                    data-topic-state={item.state}
                    data-active-source={isSourceActive ? "true" : "false"}
                    data-testid={`d6-topic-${item.id}`}
                  >
                    <div className="moy-d6-topic-head">
                      <span className="moy-d6-topic-disc">
                        {item.discipline}
                      </span>
                      <span
                        className="moy-d6-topic-badge"
                        data-badge={item.state}
                      >
                        {item.badgeLabel}
                      </span>
                    </div>

                    <h4 className="moy-d6-topic-title">{item.title}</h4>
                    <p className="moy-d6-topic-desc">{item.summary}</p>

                    <div className="moy-d6-topic-actions">
                      {item.sourceId && (
                        <button
                          type="button"
                          className="moy-d6-btn-primary"
                          data-testid={`d6-open-source-${item.id}`}
                          onClick={(e) =>
                            handleOpenSource(item.sourceId!, e.currentTarget)
                          }
                        >
                          <BookOpen size={16} aria-hidden="true" />
                          <span>
                            {item.state === "rectified"
                              ? "Abrir fonte vigente (retificação)"
                              : "Abrir fonte"}
                          </span>
                        </button>
                      )}

                      {item.previousSourceId && (
                        <button
                          type="button"
                          className="moy-d6-btn-secondary"
                          data-testid={`d6-open-prev-${item.id}`}
                          onClick={(e) =>
                            handleOpenSource(
                              item.previousSourceId!,
                              e.currentTarget
                            )
                          }
                        >
                          <History size={16} aria-hidden="true" />
                          <span>Versão anterior (superada)</span>
                        </button>
                      )}

                      {item.blockedReason && (
                        <button
                          type="button"
                          className="moy-d6-btn-blocked"
                          data-testid={`d6-blocked-topic-${item.id}`}
                          disabled
                          aria-disabled="true"
                        >
                          <Lock size={15} aria-hidden="true" />
                          <span>{item.blockedReason}</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Painel de Fonte Documental (aberto sob demanda, com retorno ao ponto de origem) */}
          {currentSource && (
            <aside
              ref={sourcePanelRef}
              className="moy-d6-source-panel"
              role="region"
              aria-labelledby="d6-source-heading"
              data-testid="d6-source-panel"
              data-version-status={currentSource.versionStatus}
            >
              <div className="moy-d6-source-top">
                <p className="moy-d6-eyebrow">Fonte documental</p>
                <span className="moy-d6-topic-badge" data-badge={currentSource.versionStatus === "vigente" ? "rectified" : "normal"}>
                  {currentSource.versionStatus === "vigente"
                    ? "Versão vigente"
                    : "Versão anterior (superada)"}
                </span>
              </div>

              <h3
                id="d6-source-heading"
                ref={sourceHeadingRef}
                tabIndex={-1}
                className="moy-d6-source-h3"
                data-testid="d6-source-title"
              >
                {currentSource.documentName}
              </h3>

              <div className="moy-d6-source-sheet">
                <div className="moy-d6-source-meta">
                  <span data-testid="d6-source-page">{currentSource.page}</span>
                  <span>·</span>
                  <span>{currentSource.sectionRef}</span>
                </div>

                <blockquote
                  className="moy-d6-source-excerpt"
                  data-testid="d6-source-excerpt"
                >
                  {currentSource.excerpt}
                </blockquote>

                <p
                  className="moy-d6-source-version-note"
                  data-version-status={currentSource.versionStatus}
                  data-testid="d6-source-version-note"
                >
                  <strong>{currentSource.versionLabel}:</strong>{" "}
                  {currentSource.versionNote}
                </p>
              </div>

              <div className="moy-d6-source-footer">
                <button
                  type="button"
                  className="moy-d6-btn-primary"
                  data-testid="d6-return-origin-btn"
                  onClick={handleReturnToOrigin}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  <span>Voltar ao ponto de origem</span>
                </button>

                {currentSource.alternateSourceId && (
                  <button
                    type="button"
                    className="moy-d6-btn-secondary"
                    data-testid="d6-toggle-version-btn"
                    onClick={() =>
                      handleOpenSource(currentSource.alternateSourceId!)
                    }
                  >
                    <History size={16} aria-hidden="true" />
                    <span>{currentSource.alternateLabel}</span>
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      </main>

      <footer className="moy-d6-wrap moy-d6-footer">
        <span>
          MOY 06-C.6 — Experiência Documental Inteligente · Protótipo frontend
          isolado (dados ilustrativos)
        </span>
        <span>
          Sem conexão com RADAR MOY, backend ou IA de produção nesta etapa.
        </span>
      </footer>
    </div>
  );
}
