"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  buildDailyPlanItems,
  DAILY_PLAN_TIME_OPTIONS,
  sumDailyPlanMinutes,
  type DailyPlanDurationMinutes,
} from "./daily-plan-data";
import {
  CLEAN_SLATE_STEPS,
  formatClockMMSS,
  formatMinutesLabel,
  getNextStepTitle,
  useCleanSlateStudyHub,
} from "./clean-slate/clean-slate-engine";
import "./moy-visual-library.css";

function formatPlannedDuration(minutes: number): string {
  if (minutes === 30) return "30 min planejados";
  if (minutes === 60) return "1 hora planejada";
  return `${formatMinutesLabel(minutes)} planejadas`;
}

const FOLD_INVENTORY = [
  {
    id: "dobra-1",
    tag: "Dobra 1 · Abertura Comercial (Congelada)",
    title: "Desejo, promessa e identidade editorial",
    route: "/design-system/laboratorio/human-editorial/dobra-1-v3",
    origin: "MoyDobra1V3Hero · /brand/moy/moy-header.webp · fotografia oficial",
    problem: "Apresentar a MOY com clareza humana e credibilidade imediata sem parecer sistema administrativo.",
    decision: "Fundo Marfim #F4F1E8, marca oficial sem caixa, eyebrow com traço laranja, manchete em Plus Jakarta Sans com itálico laranja e CTA pílula #EA731A.",
    where: "Funciona em aberturas comerciais e cabeçalhos institucionais; em telas diárias do assinante, remover fotografia sangrada e reduzir a altura de abertura.",
    verify: "Ativo oficial moy-header carregado sobre #F4F1E8, contraste >= 4,5:1, CTA visível na primeira dobra e regressão pixel-a-pixel em 6 resoluções.",
  },
  {
    id: "dobra-2",
    tag: "Dobra 2 · Percurso Interativo (Congelada)",
    title: "Guided Experience v2.3 — Do edital ao plano",
    route: "/design-system/laboratorio/human-editorial/guided-experience-v23",
    origin: "MoyGuidedExperienceV23 · 06-C.3.4.2-R2.5.2 (olivioia e31b8a9d)",
    problem: "Explicar em 5 passos como o edital vira plano sem truncar disciplinas nem gerar saltos de altura.",
    decision: "Desktop em 3 colunas estáveis; mobile com altura natural por slide, controles >= 44×44 px e leitura integral até 200%. Exceção histórica: fundo #EDF3F9 restrito a esta dobra.",
    where: "Funciona em demonstrações guiadas comerciais; o azul-claro #EDF3F9 não deve ser propagado para a área do assinante.",
    verify: "Espaço vertical ocioso <= 32 px no mobile, 0 truncamentos com reticências e 100% dos controles acessíveis em 320 px e 200%.",
  },
  {
    id: "dobra-3",
    tag: "Dobra 3 · Seleção de Tempo (Congelada)",
    title: "Plano Diário MOY v2 — Seu tempo, seu ritmo",
    route: "/design-system/laboratorio/human-editorial/plano-diario-refinado",
    origin: "MoyProductExperienceV2 · daily-plan-data.ts · 06-C.3.4.3.1 (olivioia 8f2e45c1)",
    problem: "Mostrar que a MOY recalcula a rotina conforme a disponibilidade real do dia sem quebrar a leitura.",
    decision: "Fundo Azul-Marinho #082446, cápsula exposta com 5 durações homologadas (30=20+10 a 180=70+65+45), barra proporcional e indicadores circulares seguros a 200%.",
    where: "Seletor exposto funciona em demonstrações comerciais onde testar o tempo é o objetivo central; na Central mobile do assinante, recolher em 'Ajustar tempo'.",
    verify: "Soma exata das atividades == duração selecionada; percentuais dentro do raio interno seguro dos anéis em 100%, 150% e 200%.",
  },
  {
    id: "dobra-4",
    tag: "Dobra 4 · Demonstração de Personalização (Congelada)",
    title: "Personalização Inteligente — Sua rotina muda",
    route: "/design-system/laboratorio/human-editorial/personalizacao-inteligente",
    origin: "MoyPersonalizationSection · 06-C.3.5.2 (olivioia e1d227d5)",
    problem: "Demonstrar adaptação a 4 situações reais (menos tempo, dúvida, erros e foco) com interatividade real.",
    decision: "Fundo Branco #FFFFFF, split editorial independente, bandeja Marfim #F4F1E8 abrigando painel branco e cronômetro de concentração validado com >= 5 s reais.",
    where: "Referência direta de acabamento de controles e independência de colunas; arcos decorativos permanecem restritos ao contexto comercial.",
    verify: "Contraste #082446 sobre #F4F1E8 (13,76:1) e #082446 sobre #EA731A (5,16:1); cronômetro com deriva <= 2 s e colunas independentes no mobile.",
  },
] as const;

const GLOSSARY_ITEMS = [
  {
    term: "Abertura comercial",
    def: "Primeira seção da página pública (Dobra 1 v3) que apresenta promessa, fotografia oficial e ação principal sobre Marfim #F4F1E8.",
  },
  {
    term: "Dobra",
    def: "Seção editorial autônoma de uma página comercial com função própria e transição cromática planejada (Dobras 1 a 4).",
  },
  {
    term: "Primeira área visível",
    def: "Porção exibida antes da rolagem inicial em 1366×768 ou 390×844 a 100%; na Central B, garante atividade atual, duração e CTA visíveis.",
  },
  {
    term: "Área útil",
    def: "Largura efetiva disponível para conteúdo dentro do container fluido (máx. 1320 px na biblioteca/Central e grade comum nas dobras).",
  },
  {
    term: "Margens laterais",
    def: "Respiro horizontal responsivo (16 px no mobile até 48 px no desktop) que evita texto colado às bordas da tela.",
  },
  {
    term: "Hierarquia",
    def: "Ordem de leitura que destaca primeiro a decisão principal (Ato 1 em #082446) e posiciona contexto secundário depois (Ato 2 em #F4F1E8).",
  },
  {
    term: "Ação principal",
    def: "Único botão protagonista da tela em Laranja #EA731A com texto #082446 (contraste 5,16:1), como 'Iniciar estudo' ou 'Retomar estudo'.",
  },
  {
    term: "Controle recolhido",
    def: "Acesso sob demanda que evita poluição visual no mobile (ex.: 'Ajustar tempo' e 'Ver estados do protótipo' na Proposta B).",
  },
  {
    term: "Foco",
    def: "Indicação visual clara (outline de 3 px de alto contraste) que orienta navegação por teclado em todos os controles interativos.",
  },
  {
    term: "Reflow",
    def: "Reorganização natural do layout em coluna única sob ampliação textual a 200% ou em 320 px, sem rolagem horizontal nem cortes.",
  },
  {
    term: "Movimento reduzido",
    def: "Respeito automático a prefers-reduced-motion: reduce, eliminando transições desnecessárias para conforto cognitivo.",
  },
] as const;

export function MoyVisualLibrary() {
  const [textZoomHigh, setTextZoomHigh] = useState(false);

  // Exemplo C1: Seleção de tempo comercial (exposta) vs Central mobile (recolhida)
  const [commercialDuration, setCommercialDuration] =
    useState<DailyPlanDurationMinutes>(100);
  const [centralDuration, setCentralDuration] =
    useState<DailyPlanDurationMinutes>(100);
  const [centralTimeOpen, setCentralTimeOpen] = useState(false);

  // Exemplo C2: Simuladores de estado recolhidos em "Ver estados do protótipo"
  const [demoUiStatus, setDemoUiStatus] = useState<
    "ready" | "loading" | "empty" | "error"
  >("ready");
  const [labStatesOpen, setLabStatesOpen] = useState(false);

  // Exemplo C3: Fluxo real Iniciar -> Interromper -> Voltar -> Retomar
  const flowHub = useCleanSlateStudyHub("biblioteca_c3");
  const c3PrimaryCtaRef = useRef<HTMLButtonElement | null>(null);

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

  const commercialItems = buildDailyPlanItems(commercialDuration);
  const centralItems = buildDailyPlanItems(centralDuration);
  const centralTotal = sumDailyPlanMinutes(centralItems);

  return (
    <div
      className="moy-lib-root"
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      <header className="moy-lib-header">
        <div className="moy-lib-wrap moy-lib-header-row">
          <picture>
            <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
            <img
              src="/brand/moy/moy-header.png"
              alt="MOY — Biblioteca Visual do Design System"
              className="moy-lib-brand"
              width={168}
              height={52}
            />
          </picture>

          <nav className="moy-lib-nav" aria-label="Seções da Biblioteca Visual MOY">
            <a className="moy-lib-nav-link" href="#marca-composicao">
              A. Marca e composição
            </a>
            <a className="moy-lib-nav-link" href="#interface-assinante">
              B. Interface do assinante
            </a>
            <a className="moy-lib-nav-link" href="#controles">
              C. Controles interativos
            </a>
            <a className="moy-lib-nav-link" href="#glossario">
              Glossário
            </a>
            <a className="moy-lib-nav-link" href="#modelo-prompt">
              Modelo de prompt
            </a>
          </nav>
        </div>
      </header>

      <section className="moy-lib-hero" aria-label="Apresentação da Biblioteca Visual">
        <div className="moy-lib-wrap">
          <p className="moy-lib-eyebrow">
            Design System MOY · Referência Viva (06-C.3 + 06-C.4 Proposta B)
          </p>
          <h1 className="moy-lib-h1">
            Biblioteca Visual <em>Navegável MOY.</em>
          </h1>
          <p className="moy-lib-lead">
            Exemplos reais, regras de uso e critérios verificáveis extraídos das
            quatro dobras comerciais homologadas e da Central de Estudos — Proposta B
            (aprovada visualmente por OLÍVIO no commit <code>f22dd972</code>). Todos
            os dados abaixo são ilustrativos.
          </p>
        </div>
      </section>

      <main className="moy-lib-wrap moy-lib-main">
        {/* ==================== GRUPO A — MARCA E COMPOSIÇÃO ==================== */}
        <section
          id="marca-composicao"
          className="moy-lib-section"
          aria-labelledby="h2-grupo-a"
        >
          <div>
            <p className="moy-lib-eyebrow">Grupo A</p>
            <h2 id="h2-grupo-a" className="moy-lib-h2">
              Marca e composição (4 dobras comerciais aprovadas)
            </h2>
          </div>

          <div className="moy-lib-swatch-grid" aria-label="Paleta institucional e exceção histórica">
            <article className="moy-lib-swatch">
              <div className="moy-lib-swatch-color" style={{ backgroundColor: "#082446" }} />
              <div className="moy-lib-swatch-body">
                <span className="moy-lib-swatch-name">Azul-Marinho MOY</span>
                <span className="moy-lib-swatch-hex">#082446</span>
                <span className="moy-lib-swatch-role">
                  Tipografia principal, superfícies de foco (Dobra 3 e Ato 1 da Central B).
                </span>
              </div>
            </article>
            <article className="moy-lib-swatch">
              <div className="moy-lib-swatch-color" style={{ backgroundColor: "#EA731A" }} />
              <div className="moy-lib-swatch-body">
                <span className="moy-lib-swatch-name">Laranja MOY</span>
                <span className="moy-lib-swatch-hex">#EA731A (ink #B84F08)</span>
                <span className="moy-lib-swatch-role">
                  Ação principal (#082446 sobre #EA731A = 5,16:1), estado ativo e traço de eyebrow.
                </span>
              </div>
            </article>
            <article className="moy-lib-swatch">
              <div className="moy-lib-swatch-color" style={{ backgroundColor: "#F4F1E8" }} />
              <div className="moy-lib-swatch-body">
                <span className="moy-lib-swatch-name">Marfim MOY</span>
                <span className="moy-lib-swatch-hex">#F4F1E8</span>
                <span className="moy-lib-swatch-role">
                  Cabeçalho oficial (suporte obrigatório da marca), Dobra 1 e Ato 2 da Central B.
                </span>
              </div>
            </article>
            <article className="moy-lib-swatch">
              <div className="moy-lib-swatch-color" style={{ backgroundColor: "#FFFFFF" }} />
              <div className="moy-lib-swatch-body">
                <span className="moy-lib-swatch-name">Branco Neutro</span>
                <span className="moy-lib-swatch-hex">#FFFFFF</span>
                <span className="moy-lib-swatch-role">
                  Fundo limpo de contraste (Dobra 4 e fundo da Central B) e cartões internos.
                </span>
              </div>
            </article>
            <article className="moy-lib-swatch">
              <div className="moy-lib-swatch-color" style={{ backgroundColor: "#EDF3F9" }} />
              <div className="moy-lib-swatch-body">
                <span className="moy-lib-swatch-name">Exceção Histórica (Dobra 2)</span>
                <span className="moy-lib-swatch-hex">#EDF3F9 · NÃO PROPAGAR</span>
                <span className="moy-lib-swatch-role">
                  Pertence exclusivamente à Dobra 2 congelada; proibido na área do assinante.
                </span>
              </div>
            </article>
          </div>

          <div className="moy-lib-grid-2">
            {FOLD_INVENTORY.map((item) => (
              <article key={item.id} className="moy-lib-card">
                <p className="moy-lib-eyebrow" style={{ marginBottom: 0 }}>
                  {item.tag}
                </p>
                <h3 className="moy-lib-h3">{item.title}</h3>
                <dl className="moy-lib-meta-list">
                  <div>
                    <dt>Problema que resolve</dt>
                    <dd>{item.problem}</dd>
                  </div>
                  <div>
                    <dt>Decisão observável</dt>
                    <dd>{item.decision}</dd>
                  </div>
                  <div>
                    <dt>Onde funciona e quando adaptar</dt>
                    <dd>{item.where}</dd>
                  </div>
                  <div>
                    <dt>Origem</dt>
                    <dd>{item.origin}</dd>
                  </div>
                  <div>
                    <dt>Como verificar</dt>
                    <dd>{item.verify}</dd>
                  </div>
                </dl>
                <Link href={item.route} className="moy-lib-route-link">
                  <span>Abrir referência homologada intacta</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        {/* ==================== GRUPO B — INTERFACE DO ASSINANTE ==================== */}
        <section
          id="interface-assinante"
          className="moy-lib-section"
          aria-labelledby="h2-grupo-b"
        >
          <div>
            <p className="moy-lib-eyebrow">Grupo B · Proposta B Congelada (f22dd972)</p>
            <h2 id="h2-grupo-b" className="moy-lib-h2">
              Interface do assinante — Ateliê de Ritmo em Dois Atos
            </h2>
          </div>

          <div className="moy-lib-grid-2">
            <article className="moy-lib-act1" aria-label="Ato 1 — Foco imediato em azul-marinho">
              <p className="moy-lib-act1-eyebrow">Ato 1 · Atividade atual em #082446</p>
              <h3 className="moy-lib-act1-title">
                Interpretação de textos <em>· Português.</em>
              </h3>
              <p className="moy-lib-act1-desc">
                O bloco em azul-marinho concentra a única decisão imediata do aluno:
                o que estudar agora, quanto tempo leva (35 min), por que foi indicada
                e a ação principal em laranja #EA731A.
              </p>
              <div>
                <Link
                  href="/design-system/laboratorio/assinante/central-de-estudos-clean-slate-b"
                  className="moy-lib-cta"
                  style={{ textDecoration: "none" }}
                >
                  <span>Abrir Proposta B congelada</span>
                  <ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </div>
            </article>

            <article className="moy-lib-act2" aria-label="Ato 2 — Programação seguinte em marfim">
              <p className="moy-lib-eyebrow" style={{ marginBottom: 0 }}>
                Ato 2 · Programação seguinte em #F4F1E8
              </p>
              <h3 className="moy-lib-h3">Na sequência do seu dia (sem repetição)</h3>
              <div className="moy-lib-seq-item">
                <span>
                  <strong>02 · Direito Administrativo</strong> — Atos administrativos
                </span>
                <strong>40 min</strong>
              </div>
              <div className="moy-lib-seq-item">
                <span>
                  <strong>03 · Raciocínio Lógico</strong> — Proposições lógicas
                </span>
                <strong>25 min</strong>
              </div>
              <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--lib-navy-82)" }}>
                <strong>Regra mobile (390 px / 320 px):</strong> Ato 1 aparece primeiro
                e Ato 2 logo abaixo, como blocos independentes com altura natural e
                rolagem contínua da página — zero altura compartilhada ou rolagem interna.
              </p>
            </article>
          </div>
        </section>

        {/* ==================== GRUPO C — COMPORTAMENTO DOS CONTROLES ==================== */}
        <section
          id="controles"
          className="moy-lib-section"
          aria-labelledby="h2-grupo-c"
        >
          <div>
            <p className="moy-lib-eyebrow">Grupo C · Exemplos Interativos Reais</p>
            <h2 id="h2-grupo-c" className="moy-lib-h2">
              Comportamento dos controles
            </h2>
          </div>

          {/* C1: Seleção de tempo exposta vs recolhida */}
          <div className="moy-lib-grid-2">
            <article className="moy-lib-card moy-lib-card-white" data-testid="lib-c1-comercial">
              <p className="moy-lib-eyebrow" style={{ marginBottom: 0 }}>
                C1.1 · Demonstração Comercial (Exposto)
              </p>
              <h3 className="moy-lib-h3">Seletor aberto de 5 durações</h3>
              <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--lib-navy-82)" }}>
                Na Dobra 3/4, testar tempos é o foco principal; por isso as 5 cápsulas
                ficam expostas diretamente.
              </p>
              <div className="moy-lib-pill-group" role="group" aria-label="Duração comercial">
                {DAILY_PLAN_TIME_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    className="moy-lib-pill"
                    aria-pressed={commercialDuration === opt.minutes}
                    onClick={() => setCommercialDuration(opt.minutes)}
                  >
                    {commercialDuration === opt.minutes && <Check size={14} aria-hidden="true" />}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
              <p style={{ margin: 0, fontSize: "0.875rem", fontWeight: 700 }}>
                Distribuição ({formatMinutesLabel(sumDailyPlanMinutes(commercialItems))}):{" "}
                {commercialItems.map((i) => `${i.minutes} min`).join(" + ")}
              </p>
            </article>

            <article className="moy-lib-card" data-testid="lib-c1-central">
              <p className="moy-lib-eyebrow" style={{ marginBottom: 0 }}>
                C1.2 · Central Mobile (Recolhido sob demanda)
              </p>
              <h3 className="moy-lib-h3">Texto de duração + “Ajustar tempo”</h3>
              <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--lib-navy-82)" }}>
                No celular da Central B, a duração atual aparece como texto e as 5 opções
                (incluindo 1h40) abrem somente quando o aluno aciona “Ajustar tempo”.
              </p>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <strong data-testid="lib-c1-planned-text">
                  {formatPlannedDuration(centralTotal)}
                </strong>
                <button
                  type="button"
                  className="moy-lib-btn-sec"
                  data-testid="lib-c1-adjust-btn"
                  aria-expanded={centralTimeOpen}
                  aria-controls="lib-c1-selector"
                  onClick={() => setCentralTimeOpen((v) => !v)}
                >
                  <span>Ajustar tempo</span>
                  {centralTimeOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
              </div>
              {centralTimeOpen && (
                <div
                  id="lib-c1-selector"
                  className="moy-lib-pill-group"
                  role="group"
                  aria-label="Opções de duração da Central"
                >
                  {DAILY_PLAN_TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.minutes}
                      type="button"
                      className="moy-lib-pill"
                      aria-pressed={centralDuration === opt.minutes}
                      onClick={() => {
                        setCentralDuration(opt.minutes);
                        setCentralTimeOpen(false);
                      }}
                    >
                      {centralDuration === opt.minutes && <Check size={14} aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}
              <p
                style={{ margin: 0, fontSize: "0.875rem", fontWeight: 700 }}
                data-testid="lib-c1-distribution"
              >
                Blocos ({centralItems.length}):{" "}
                {centralItems.map((i) => `${i.minutes} min`).join(" + ")}
              </p>
            </article>
          </div>

          {/* C2: Estados de sistema recolhidos + C3: Fluxo iniciar -> interromper -> voltar -> retomar */}
          <div className="moy-lib-grid-2">
            <article className="moy-lib-card moy-lib-card-white" data-testid="lib-c2-states">
              <p className="moy-lib-eyebrow" style={{ marginBottom: 0 }}>
                C2 · Estados de Sistema
              </p>
              <h3 className="moy-lib-h3">
                Normal por padrão; simuladores recolhidos
              </h3>
              <div
                style={{
                  backgroundColor: "var(--lib-ivory)",
                  borderRadius: 16,
                  padding: 16,
                }}
                role="status"
                aria-live="polite"
                data-testid="lib-c2-output"
              >
                {demoUiStatus === "ready" && (
                  <p style={{ margin: 0 }}>
                    <strong>Estado Normal:</strong> Interpretação de textos · 35 min
                    pronta para iniciar (nenhum simulador exposto na interface do aluno).
                  </p>
                )}
                {demoUiStatus === "loading" && (
                  <p style={{ margin: 0 }}>
                    <strong>Carregando:</strong> Ajustando suas atividades de hoje
                    conforme o tempo selecionado...
                  </p>
                )}
                {demoUiStatus === "empty" && (
                  <p style={{ margin: 0 }}>
                    <strong>Vazio:</strong> Escolha seu concurso, cargo e tempo
                    disponível para montar sua trilha diária.
                  </p>
                )}
                {demoUiStatus === "error" && (
                  <p style={{ margin: 0 }}>
                    <strong>Erro:</strong> Não foi possível exibir o plano ilustrativo.
                    Seu progresso salvo permanece protegido.
                  </p>
                )}
              </div>

              <div>
                <button
                  type="button"
                  className="moy-lib-btn-sec"
                  data-testid="lib-c2-toggle"
                  aria-expanded={labStatesOpen}
                  aria-controls="lib-c2-drawer"
                  onClick={() => setLabStatesOpen((v) => !v)}
                >
                  <span>Ver estados do protótipo</span>
                  {labStatesOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
              </div>

              {labStatesOpen && (
                <div
                  id="lib-c2-drawer"
                  className="moy-lib-pill-group"
                  role="region"
                  aria-label="Simuladores de estado do protótipo"
                >
                  {(["ready", "loading", "empty", "error"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="moy-lib-pill"
                      aria-pressed={demoUiStatus === st}
                      onClick={() => setDemoUiStatus(st)}
                    >
                      {st === "ready"
                        ? "Normal"
                        : st === "loading"
                        ? "Carregando"
                        : st === "empty"
                        ? "Vazio"
                        : "Erro"}
                    </button>
                  ))}
                </div>
              )}
            </article>

            {/* C3: Fluxo real Iniciar -> Interromper -> Voltar -> Retomar */}
            <article className="moy-lib-act1" data-testid="lib-c3-flow">
              <p className="moy-lib-act1-eyebrow">
                C3 · Fluxo Iniciar → Interromper → Voltar → Retomar
              </p>

              {flowHub.view !== "session" ? (
                <>
                  <h3 className="moy-lib-act1-title" data-testid="lib-c3-topic">
                    {flowHub.currentActivity.topic}{" "}
                    <em>· {flowHub.currentActivity.discipline}.</em>
                  </h3>
                  <p className="moy-lib-act1-desc" data-testid="lib-c3-status">
                    {flowHub.isPaused && flowHub.savedSession
                      ? `${formatClockMMSS(flowHub.savedSession.remainingSec)} restantes · ${flowHub.savedSession.doneStepIds.length} de ${CLEAN_SLATE_STEPS.length} passos · Próximo passo: ${getNextStepTitle(flowHub.savedSession.doneStepIds)}`
                      : `${flowHub.currentActivity.minutes} min · ${flowHub.currentActivity.format}`}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    <button
                      ref={c3PrimaryCtaRef}
                      type="button"
                      className="moy-lib-cta"
                      data-testid="lib-c3-primary-cta"
                      onClick={flowHub.startOrResume}
                    >
                      <Play size={18} aria-hidden="true" />
                      <span>
                        {flowHub.isPaused ? "Retomar estudo" : "Iniciar estudo"}
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <h3 className="moy-lib-act1-title">
                      {flowHub.currentActivity.topic}
                    </h3>
                    <div
                      className="moy-lib-clock"
                      role="timer"
                      data-testid="lib-c3-timer"
                    >
                      {formatClockMMSS(flowHub.remainingSec)}
                    </div>
                  </div>

                  <ul className="moy-lib-checklist">
                    {CLEAN_SLATE_STEPS.map((st) => (
                      <li key={st.id}>
                        <label
                          className="moy-lib-check-row"
                          style={{ color: "var(--lib-navy)" }}
                        >
                          <input
                            type="checkbox"
                            checked={flowHub.doneStepIds.includes(st.id)}
                            data-step-id={st.id}
                            onChange={() => flowHub.toggleStep(st.id)}
                          />
                          <span>
                            <strong>
                              {st.order} · {st.title}
                            </strong>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    <button
                      type="button"
                      className="moy-lib-btn-sec"
                      onClick={() => flowHub.setRunning((r) => !r)}
                    >
                      {flowHub.running ? <Pause size={15} /> : <Play size={15} />}
                      <span>{flowHub.running ? "Pausar" : "Continuar"}</span>
                    </button>
                    <button
                      type="button"
                      className="moy-lib-cta"
                      data-testid="lib-c3-interrupt-btn"
                      onClick={() => {
                        flowHub.interruptSession();
                        window.requestAnimationFrame(() => {
                          c3PrimaryCtaRef.current?.focus();
                        });
                      }}
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      <span>Interromper e voltar depois</span>
                    </button>
                  </div>
                </>
              )}
            </article>
          </div>
        </section>

        {/* ==================== GLOSSÁRIO CURTO MOY ==================== */}
        <section
          id="glossario"
          className="moy-lib-section"
          aria-labelledby="h2-glossario"
        >
          <div>
            <p className="moy-lib-eyebrow">Vocabulário Comum</p>
            <h2 id="h2-glossario" className="moy-lib-h2">
              Glossário MOY
            </h2>
          </div>

          <dl className="moy-lib-glossary">
            {GLOSSARY_ITEMS.map((g) => (
              <div key={g.term} className="moy-lib-gloss-item">
                <dt>{g.term}</dt>
                <dd>{g.def}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ==================== MODELO DE INSTRUÇÃO PARA FUTUROS PROMPTS ==================== */}
        <section
          id="modelo-prompt"
          className="moy-lib-section"
          aria-labelledby="h2-modelo"
        >
          <div>
            <p className="moy-lib-eyebrow">Padrão para Próximas Etapas</p>
            <h2 id="h2-modelo" className="moy-lib-h2">
              Modelo de instrução para futuros pedidos de design
            </h2>
          </div>

          <div className="moy-lib-card">
            <ol
              style={{
                margin: 0,
                paddingLeft: 20,
                display: "flex",
                flexDirection: "column",
                gap: 8,
                fontSize: "0.9375rem",
                lineHeight: 1.55,
              }}
            >
              <li>
                <strong>Identificar a tarefa principal do usuário</strong> na nova tela.
              </li>
              <li>
                <strong>Escolher uma referência MOY aprovada</strong> e indicar sua origem
                (rota, componente ou captura congelada).
              </li>
              <li>
                <strong>Explicar qual regra será aproveitada</strong> e qual parte exige
                adaptação à tarefa.
              </li>
              <li>
                <strong>Mostrar a aplicação em notebook e celular</strong> (`1366×768` /
                `1440×900` e `390×844` / `320×568`).
              </li>
              <li>
                <strong>Definir como o resultado será verificado</strong> (critérios
                geométricos, funcionais e acessíveis).
              </li>
            </ol>

            <blockquote className="moy-lib-quote">
              <strong>Exemplo oficial de instrução:</strong> “Na Central, aplique a
              separação entre sessão atual e programação da Proposta B. Em 390 px,
              mostre a atividade, o tempo restante e a ação de retomada na ordem de
              leitura. Verifique a preservação do checklist depois de sair da sessão e
              voltar.”
            </blockquote>

            <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--lib-navy-82)" }}>
              <strong>Referências externas:</strong> usar apenas quando ajudarem a
              responder uma decisão específica, registrando a fonte, extraindo a regra
              de design e preservando integralmente a identidade e os ativos próprios
              da MOY.
            </p>
          </div>
        </section>
      </main>

      <footer className="moy-lib-wrap moy-lib-footer">
        <span>
          Biblioteca Visual Navegável MOY · Design System 06-C · Dados ilustrativos
        </span>
        <span>
          Referência congelada da Central B: commit <code>f22dd972</code> · Dobras 1–4
          preservadas
        </span>
      </footer>
    </div>
  );
}
