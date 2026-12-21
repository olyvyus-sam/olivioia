"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Compass,
  FileText,
  Menu,
  Sparkles,
  User,
  X,
} from "lucide-react";
import "./moy-information-architecture.css";

type ShellMode = "publico" | "autenticado";

interface NavDest {
  id: string;
  label: string;
  eyebrow: string;
  title: string;
  summary: string;
  hierarchyNote: string;
  refRoute: string;
  refLabel: string;
}

const PUBLIC_DESTS: NavDest[] = [
  {
    id: "pub-apresentacao",
    label: "Apresentação",
    eyebrow: "Navegação Pública · 1ª Dobra (Congelada)",
    title: "Entrada comercial e promessa editorial MOY",
    summary:
      "Conduz o visitante pela proposta de valor sem poluição visual, preservando integralmente a Primeira Dobra v3 congelada.",
    hierarchyNote:
      "Nível 1: Cabeçalho enxuto em marfim · Nível 2: 4 dobras comerciais congeladas · Nível 3: Rodapé institucional e páginas legais (06-F).",
    refRoute: "/design-system/laboratorio/human-editorial/dobra-1-v3",
    refLabel: "Abrir 1ª Dobra congelada",
  },
  {
    id: "pub-como-funciona",
    label: "Como funciona",
    eyebrow: "Navegação Pública · 2ª Dobra (Congelada)",
    title: "Percurso interativo de 5 etapas (Guided Experience v2.3)",
    summary:
      "Ancoragem direta para a segunda dobra homologada, mantendo estabilidade geométrica e clareza do método.",
    hierarchyNote:
      "A próxima dobra comercial (FAQ / fechamento) permanece reservada exclusivamente à Etapa 06-E.",
    refRoute: "/design-system/laboratorio/human-editorial/guided-experience-v23",
    refLabel: "Abrir 2ª Dobra congelada",
  },
  {
    id: "pub-plano",
    label: "Plano diário",
    eyebrow: "Navegação Pública · 3ª Dobra (Congelada)",
    title: "Demonstração de rotina adaptada ao tempo real",
    summary:
      "Liga a navegação pública diretamente ao Plano Diário MOY v2 congelado em azul-marinho.",
    hierarchyNote:
      "Transição cromática institucional preservada: Marfim -> Azul-Marinho -> Branco.",
    refRoute: "/design-system/laboratorio/human-editorial/plano-diario-refinado",
    refLabel: "Abrir 3ª Dobra congelada",
  },
  {
    id: "pub-personalizacao",
    label: "Personalização",
    eyebrow: "Navegação Pública · 4ª Dobra (Congelada)",
    title: "Personalização Inteligente e Modo Concentração",
    summary:
      "Quarta dobra comercial congelada demonstrando adaptação real do estudo antes da entrada na área do assinante.",
    hierarchyNote:
      "Ação principal no cabeçalho ('Começar agora') direciona para o fluxo de autenticação a ser construído na 06-G.",
    refRoute: "/design-system/laboratorio/human-editorial/personalizacao-inteligente",
    refLabel: "Abrir 4ª Dobra congelada",
  },
];

const AUTH_DESTS: NavDest[] = [
  {
    id: "auth-hoje",
    label: "Hoje",
    eyebrow: "Área do Assinante · Destino Primário 01",
    title: "Central de Estudos — O que estudar agora",
    summary:
      "Ponto de entrada diário do estudante (padrão Proposta B): destaca uma única atividade prioritária, duração e ação imediata.",
    hierarchyNote:
      "Nível 1: Contexto fixo (concurso/cargo) na barra lateral · Nível 2: Atividade atual em destaque · Nível 3: Sequência seguinte do dia.",
    refRoute: "/design-system/laboratorio/assinante/central-de-estudos-clean-slate-b",
    refLabel: "Abrir Central B homologada (06-C.4)",
  },
  {
    id: "auth-leitura",
    label: "Sessão de leitura",
    eyebrow: "Área do Assinante · Destino Primário 02",
    title: "Leitura guiada e Modo concentração",
    summary:
      "Folha de leitura confortável (66ch) com preservação da âncora do parágrafo visível e marcador manual de retomada.",
    hierarchyNote:
      "Ao ativar o Modo concentração, a barra lateral e o cabeçalho secundário recolhem automaticamente mantendo saída acessível.",
    refRoute: "/design-system/laboratorio/leitura/concentracao",
    refLabel: "Abrir Leitura e Concentração (06-C.5)",
  },
  {
    id: "auth-edital",
    label: "Meu edital",
    eyebrow: "Área do Assinante · Destino Primário 03",
    title: "Experiência Documental Inteligente",
    summary:
      "Consulta de documentos vinculados ao cargo, abertura da fonte com retorno à origem, bloqueios por anexo ausente e retificações.",
    hierarchyNote:
      "Isolamento rigoroso por concurso, cargo e versão documental preservado na navegação autenticada.",
    refRoute: "/design-system/laboratorio/documental/experiencia-documental",
    refLabel: "Abrir Experiência Documental (06-C.6)",
  },
  {
    id: "auth-diferenciais",
    label: "Diferenciais e plano",
    eyebrow: "Área do Assinante · Destino Primário 04",
    title: "Jornada integrada dos diferenciais proprietários",
    summary:
      "Conecta fundamento no edital (MOY-DIF-04), justificativa (MOY-DIF-03/06) e adaptação de tempo/retomada (MOY-DIF-02/07/08).",
    hierarchyNote:
      "Mantém o mesmo concurso e cargo entre telas sem duplicar menus administrativos.",
    refRoute: "/design-system/laboratorio/assinante/diferenciais-proprietarios",
    refLabel: "Abrir Diferenciais Proprietários (06-C.7)",
  },
  {
    id: "auth-conta",
    label: "Minha conta",
    eyebrow: "Área do Assinante · Destino Primário 05",
    title: "Preferências, concurso ativo e privacidade (estrutura 06-G/06-H)",
    summary:
      "Espaço reservado na arquitetura para troca segura de concurso/cargo, preferências de acessibilidade e dados cadastrais.",
    hierarchyNote:
      "Sem simulação de autenticação real ou pagamentos nesta etapa; integração prevista para 06-G e 06-H.",
    refRoute: "/design-system/laboratorio/ds-1-0",
    refLabel: "Abrir Design System MOY 1.0 (06-C.8)",
  },
];

export function MoyInformationArchitecture() {
  const [mode, setMode] = useState<ShellMode>("autenticado");
  const [publicDestId, setPublicDestId] = useState<string>(PUBLIC_DESTS[0].id);
  const [authDestId, setAuthDestId] = useState<string>(AUTH_DESTS[0].id);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);

  const mainHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const menuToggleRef = useRef<HTMLButtonElement | null>(null);

  const currentDest =
    mode === "publico"
      ? PUBLIC_DESTS.find((d) => d.id === publicDestId) ?? PUBLIC_DESTS[0]
      : AUTH_DESTS.find((d) => d.id === authDestId) ?? AUTH_DESTS[0];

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

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileMenuOpen(false);
        window.requestAnimationFrame(() => {
          menuToggleRef.current?.focus();
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const handleSelectMode = (nextMode: ShellMode) => {
    setMode(nextMode);
    setMobileMenuOpen(false);
    window.requestAnimationFrame(() => {
      mainHeadingRef.current?.focus();
    });
  };

  const handleSelectDest = (id: string) => {
    if (mode === "publico") setPublicDestId(id);
    else setAuthDestId(id);
    setMobileMenuOpen(false);
    window.requestAnimationFrame(() => {
      mainHeadingRef.current?.focus();
    });
  };

  const renderAuthIcon = (id: string) => {
    switch (id) {
      case "auth-hoje":
        return <Calendar size={17} aria-hidden="true" />;
      case "auth-leitura":
        return <BookOpen size={17} aria-hidden="true" />;
      case "auth-edital":
        return <FileText size={17} aria-hidden="true" />;
      case "auth-diferenciais":
        return <Sparkles size={17} aria-hidden="true" />;
      default:
        return <User size={17} aria-hidden="true" />;
    }
  };

  return (
    <div
      className="moy-06d-root"
      data-shell-mode={mode}
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      <a href="#moy-06d-main-content" className="moy-06d-skip">
        Ir para o conteúdo principal
      </a>

      {/* Controle do laboratório para alternar entre Shell Público e Shell Autenticado */}
      <div
        className="moy-06d-lab-bar"
        role="region"
        aria-label="Seletor de arquitetura do laboratório 06-D"
      >
        <div className="moy-06d-wrap moy-06d-lab-row">
          <p className="moy-06d-lab-label">
            Etapa 06-D · Arquitetura de Informação e Navegação (Protótipo
            isolado · Dados ilustrativos)
          </p>
          <div className="moy-06d-mode-group" role="group" aria-label="Alternar shell de navegação">
            <button
              type="button"
              className="moy-06d-mode-btn"
              data-testid="d06-mode-autenticado"
              aria-pressed={mode === "autenticado"}
              onClick={() => handleSelectMode("autenticado")}
            >
              Navegação Autenticada (Assinante)
            </button>
            <button
              type="button"
              className="moy-06d-mode-btn"
              data-testid="d06-mode-publico"
              aria-pressed={mode === "publico"}
              onClick={() => handleSelectMode("publico")}
            >
              Navegação Pública (Visitante)
            </button>
          </div>
        </div>
      </div>

      {/* ==================== SHELL PÚBLICO ==================== */}
      {mode === "publico" && (
        <>
          <header className="moy-06d-pub-header">
            <div className="moy-06d-wrap moy-06d-pub-row">
              <picture>
                <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
                <img
                  src="/brand/moy/moy-header.png"
                  alt="MOY — Navegação Pública"
                  className="moy-06d-brand"
                  width={156}
                  height={48}
                />
              </picture>

              <nav
                className="moy-06d-pub-nav-desktop"
                aria-label="Navegação principal pública"
              >
                {PUBLIC_DESTS.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    className="moy-06d-nav-link"
                    data-testid={`d06-nav-${dest.id}`}
                    aria-current={publicDestId === dest.id ? "page" : undefined}
                    onClick={() => handleSelectDest(dest.id)}
                  >
                    {dest.label}
                  </button>
                ))}
              </nav>

              <div className="moy-06d-pub-ctas">
                <button
                  type="button"
                  className="moy-06d-btn-secondary"
                  data-testid="d06-pub-enter-btn"
                  onClick={() => handleSelectMode("autenticado")}
                >
                  Entrar (ver área logada)
                </button>
                <button
                  ref={menuToggleRef}
                  type="button"
                  className="moy-06d-btn-secondary moy-06d-mobile-toggle"
                  data-testid="d06-mobile-menu-btn"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="d06-pub-mobile-drawer"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                >
                  {mobileMenuOpen ? <X size={17} /> : <Menu size={17} />}
                  <span>Menu</span>
                </button>
              </div>
            </div>
          </header>

          {mobileMenuOpen && (
            <div
              id="d06-pub-mobile-drawer"
              className="moy-06d-mobile-drawer"
              data-testid="d06-mobile-drawer"
            >
              <nav
                className="moy-06d-wrap moy-06d-mobile-nav-list"
                aria-label="Navegação pública mobile"
              >
                {PUBLIC_DESTS.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    className="moy-06d-nav-link"
                    aria-current={publicDestId === dest.id ? "page" : undefined}
                    onClick={() => handleSelectDest(dest.id)}
                  >
                    {dest.label}
                  </button>
                ))}
              </nav>
            </div>
          )}

          <main
            id="moy-06d-main-content"
            className="moy-06d-wrap moy-06d-main"
          >
            <p className="moy-06d-breadcrumb" data-testid="d06-breadcrumb">
              MOY (Público) / {currentDest.label}
            </p>
            <p className="moy-06d-eyebrow">{currentDest.eyebrow}</p>
            <h1
              ref={mainHeadingRef}
              tabIndex={-1}
              className="moy-06d-h1"
              data-testid="d06-main-heading"
            >
              {currentDest.title}
            </h1>
            <p className="moy-06d-prose">{currentDest.summary}</p>

            <div className="moy-06d-grid-2">
              <article className="moy-06d-card">
                <h2 className="moy-06d-card-title">
                  Hierarquia e preservação das 4 dobras congeladas
                </h2>
                <p className="moy-06d-prose">{currentDest.hierarchyNote}</p>
                <Link href={currentDest.refRoute} className="moy-06d-btn-primary">
                  <span>{currentDest.refLabel}</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </article>

              <article className="moy-06d-card moy-06d-card--ivory">
                <h2 className="moy-06d-card-title">
                  Fronteira explícita com 06-E e 06-F
                </h2>
                <p className="moy-06d-prose">
                  A 06-D define exclusivamente o layout base, cabeçalho e
                  hierarquia de navegação. A próxima dobra comercial será
                  definida na <strong>06-E</strong> e o rodapé institucional com
                  páginas legais na <strong>06-F</strong>.
                </p>
              </article>
            </div>
          </main>
        </>
      )}

      {/* ==================== SHELL AUTENTICADO (ASSINANTE) ==================== */}
      {mode === "autenticado" && (
        <div className="moy-06d-auth-shell">
          {/* Barra compacta mobile para abrir navegação lateral */}
          <div className="moy-06d-auth-mobile-bar">
            <picture>
              <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
              <img
                src="/brand/moy/moy-header.png"
                alt="MOY — Área do Assinante"
                className="moy-06d-brand"
                width={132}
                height={41}
              />
            </picture>
            <button
              ref={menuToggleRef}
              type="button"
              className="moy-06d-btn-secondary"
              data-testid="d06-mobile-menu-btn"
              aria-expanded={mobileMenuOpen}
              aria-controls="d06-auth-sidebar"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X size={17} /> : <Menu size={17} />}
              <span>Navegação</span>
            </button>
          </div>

          {/* Barra lateral enxuta do assinante (Azul-Marinho MOY) */}
          <aside
            id="d06-auth-sidebar"
            className={
              mobileMenuOpen
                ? "moy-06d-sidebar moy-06d-sidebar--open"
                : "moy-06d-sidebar"
            }
            aria-label="Navegação principal do assinante"
            data-testid="d06-auth-sidebar"
          >
            <picture>
              <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
              <img
                src="/brand/moy/moy-header.png"
                alt="MOY"
                className="moy-06d-brand"
                style={{ filter: "brightness(0) invert(1)" }}
                width={128}
                height={40}
              />
            </picture>

            <div className="moy-06d-context-box" data-testid="d06-auth-context">
              <p className="moy-06d-context-eyebrow">Concurso e cargo ativos</p>
              <p className="moy-06d-context-title">
                TRF · Analista Judiciário — Área Administrativa
              </p>
            </div>

            <nav className="moy-06d-side-nav" aria-label="Destinos da área do assinante">
              {AUTH_DESTS.map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  className="moy-06d-side-btn"
                  data-testid={`d06-nav-${dest.id}`}
                  aria-current={authDestId === dest.id ? "page" : undefined}
                  onClick={() => handleSelectDest(dest.id)}
                >
                  {renderAuthIcon(dest.id)}
                  <span>{dest.label}</span>
                </button>
              ))}
            </nav>
          </aside>

          {/* Área de trabalho principal */}
          <main
            id="moy-06d-main-content"
            className="moy-06d-wrap moy-06d-main"
          >
            <p className="moy-06d-breadcrumb" data-testid="d06-breadcrumb">
              Área do Assinante / {currentDest.label}
            </p>
            <p className="moy-06d-eyebrow">{currentDest.eyebrow}</p>
            <h1
              ref={mainHeadingRef}
              tabIndex={-1}
              className="moy-06d-h1"
              data-testid="d06-main-heading"
            >
              {currentDest.title}
            </h1>
            <p className="moy-06d-prose">{currentDest.summary}</p>

            <div className="moy-06d-grid-2">
              <article className="moy-06d-card">
                <h2 className="moy-06d-card-title">
                  <Compass
                    size={17}
                    aria-hidden="true"
                    style={{ display: "inline", verticalAlign: "text-bottom", marginRight: 6 }}
                  />
                  Hierarquia de informação (3 níveis)
                </h2>
                <p className="moy-06d-prose">{currentDest.hierarchyNote}</p>
                <Link href={currentDest.refRoute} className="moy-06d-btn-primary">
                  <span>{currentDest.refLabel}</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </article>

              <article className="moy-06d-card moy-06d-card--ivory">
                <h2 className="moy-06d-card-title">
                  Regras de navegação MOY 1.0 aplicadas
                </h2>
                <p className="moy-06d-prose">
                  Apenas 5 destinos primários na área logada, skip link
                  acessível, foco visível de 3 px, alvos de toque de no mínimo
                  44 px, fechamento por tecla Escape devolvendo foco ao botão
                  Menu no mobile e reflow automático em coluna única a 200%.
                </p>
              </article>
            </div>
          </main>
        </div>
      )}

      <footer className="moy-06d-wrap moy-06d-footer">
        <span>
          MOY 06-D — Arquitetura de Informação e Navegação · Protótipo isolado
          (Design System MOY 1.0)
        </span>
        <span>
          Quatro dobras comerciais congeladas preservadas; próxima dobra
          reservada à Etapa 06-E.
        </span>
      </footer>
    </div>
  );
}
