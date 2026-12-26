"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  HelpCircle,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
} from "lucide-react";
import "./moy-proprietary-differentials.css";

type JourneyStep = "fundamento" | "recomendacao" | "agir";
type DocScenario = "completo" | "anexo_ausente";
type DiagState = "com_historico" | "dados_insuficientes";
type TimeMode = "padrao_100" | "menos_tempo_30";

const CONTEXT = {
  concurso: "TRF — Concurso Ilustrativo 2026",
  cargo: "Analista Judiciário — Área Administrativa",
  versaoCompleta: "Edital nº 01/2026 + Anexo II (v1.0 · ilustrativo)",
  versaoIncompleta: "Edital nº 01/2026 (Anexo II obrigatório ausente)",
  atividade: "Interpretação de textos e coesão · Língua Portuguesa",
};

const CHECKLIST = [
  { id: "p1", label: "Ler a distinção entre tema e tese no trecho guiado" },
  { id: "p2", label: "Mapear conectivos argumentativos e inferências válidas" },
  { id: "p3", label: "Resolver 2 questões comentadas ilustrativas" },
];

export function MoyProprietaryDifferentials() {
  const [step, setStep] = useState<JourneyStep>("fundamento");
  const [docScenario, setDocScenario] = useState<DocScenario>("completo");
  const [diagState, setDiagState] = useState<DiagState>("com_historico");
  const [timeMode, setTimeMode] = useState<TimeMode>("padrao_100");
  const [sourceOpen, setSourceOpen] = useState<boolean>(false);
  const [inSession, setInSession] = useState<boolean>(false);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [doneSteps, setDoneSteps] = useState<string[]>([]);
  const [savedSession, setSavedSession] = useState<{
    concurso: string;
    cargo: string;
    remainingMin: number;
    doneSteps: string[];
  } | null>(null);
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);

  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const sourceHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const sourceTriggerRef = useRef<HTMLButtonElement | null>(null);
  const focusBtnRef = useRef<HTMLButtonElement | null>(null);
  const resumeBtnRef = useRef<HTMLButtonElement | null>(null);

  const activeVersionLabel =
    docScenario === "completo"
      ? CONTEXT.versaoCompleta
      : CONTEXT.versaoIncompleta;

  const isBlocked = docScenario === "anexo_ausente";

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

  // Tecla Escape fecha fonte documental ou sai do Modo concentração devolvendo foco à origem
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (sourceOpen) {
        e.preventDefault();
        handleCloseSource();
      } else if (focusMode) {
        e.preventDefault();
        setFocusMode(false);
        window.requestAnimationFrame(() => {
          focusBtnRef.current?.focus();
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceOpen, focusMode]);

  const handleChangeStep = (next: JourneyStep) => {
    setStep(next);
    setSourceOpen(false);
    setInSession(false);
    setFocusMode(false);
    window.requestAnimationFrame(() => {
      stepHeadingRef.current?.focus();
    });
  };

  const handleOpenSource = (trigger?: HTMLButtonElement | null) => {
    if (trigger) sourceTriggerRef.current = trigger;
    setSourceOpen(true);
    window.requestAnimationFrame(() => {
      sourceHeadingRef.current?.focus();
    });
  };

  const handleCloseSource = () => {
    setSourceOpen(false);
    window.requestAnimationFrame(() => {
      if (
        sourceTriggerRef.current &&
        document.body.contains(sourceTriggerRef.current)
      ) {
        sourceTriggerRef.current.focus();
      } else {
        stepHeadingRef.current?.focus();
      }
    });
  };

  const handleStartOrResume = () => {
    if (isBlocked) return;
    if (savedSession) {
      setDoneSteps([...savedSession.doneSteps]);
    }
    setInSession(true);
    setFocusMode(false);
    window.requestAnimationFrame(() => {
      focusBtnRef.current?.focus();
    });
  };

  const handleInterrupt = () => {
    const baseMin = timeMode === "menos_tempo_30" ? 20 : 35;
    const remainingMin = Math.max(5, baseMin - doneSteps.length * 5);
    setSavedSession({
      concurso: CONTEXT.concurso,
      cargo: CONTEXT.cargo,
      remainingMin,
      doneSteps: [...doneSteps],
    });
    setInSession(false);
    setFocusMode(false);
    window.requestAnimationFrame(() => {
      resumeBtnRef.current?.focus();
    });
  };

  const toggleChecklist = (id: string) => {
    setDoneSteps((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const nextChecklistLabel =
    CHECKLIST.find((c) => !doneSteps.includes(c.id))?.label ??
    "Concluir revisão final da atividade";

  const totalMinutes = timeMode === "menos_tempo_30" ? 30 : 100;
  const activeActivityMinutes = timeMode === "menos_tempo_30" ? 20 : 35;

  return (
    <div
      className="moy-d7-root"
      data-step={step}
      data-doc-scenario={docScenario}
      data-focus-mode={focusMode ? "true" : "false"}
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      {/* Cabeçalho oficial MOY (recolhido no Modo concentração MOY-DIF-08) */}
      {!focusMode && (
        <header className="moy-d7-header">
          <div className="moy-d7-wrap moy-d7-header-row">
            <picture>
              <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
              <img
                src="/brand/moy/moy-header.png"
                alt="MOY — Diferenciais Proprietários"
                className="moy-d7-brand"
                width={164}
                height={51}
              />
            </picture>

            <span className="moy-d7-demo-tag">
              Protótipo 06-C.7 · Dados ilustrativos
            </span>
          </div>
        </header>
      )}

      {/* Faixa de contexto único (mantém concurso, cargo e versão consistentes em todas as telas) */}
      <div
        className="moy-d7-context-bar"
        role="region"
        aria-label="Contexto ativo de concurso e cargo"
        data-testid="d7-context-bar"
      >
        <div className="moy-d7-wrap moy-d7-context-row">
          <p className="moy-d7-context-text" data-testid="d7-context-identity">
            {CONTEXT.concurso} · {CONTEXT.cargo}
          </p>
          <span
            className="moy-d7-context-version"
            data-testid="d7-context-version"
          >
            {activeVersionLabel}
          </span>
        </div>
      </div>

      {/* Barra dedicada do Modo concentração (MOY-DIF-08) */}
      {inSession && (
        <div
          className="moy-d7-focus-bar"
          role="region"
          aria-label="Controles da sessão de estudo"
        >
          <div className="moy-d7-wrap moy-d7-focus-row">
            <span style={{ fontWeight: 800, fontSize: "0.875rem" }}>
              MOY-DIF-08 · Sessão ativa: {CONTEXT.atividade}
            </span>
            <div className="moy-d7-actions">
              <button
                ref={focusBtnRef}
                type="button"
                className="moy-d7-btn-secondary"
                data-testid="d7-focus-toggle-btn"
                aria-pressed={focusMode}
                onClick={() => setFocusMode((f) => !f)}
              >
                {focusMode ? (
                  <>
                    <Minimize2 size={16} aria-hidden="true" />
                    <span>Sair do modo concentração</span>
                  </>
                ) : (
                  <>
                    <Maximize2 size={16} aria-hidden="true" />
                    <span>Modo concentração</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="moy-d7-btn-primary"
                data-testid="d7-interrupt-btn"
                onClick={handleInterrupt}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Interromper e salvar ponto</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="moy-d7-wrap moy-d7-main">
        {!focusMode && (
          <>
            <section aria-label="Introdução da jornada de diferenciais proprietários">
              <p className="moy-d7-eyebrow">
                Etapa 06-C.7 · Diferenciais Proprietários na Área do Assinante
              </p>
              <h1 className="moy-d7-h1">
                Do fundamento no edital à ação no seu plano de estudo
              </h1>
              <p className="moy-d7-lead">
                Percorra a jornada com um único concurso e cargo ilustrativos:
                confira a base documental, entenda por que a atividade foi
                recomendada e ajuste ou retome o estudo com transparência.
              </p>
            </section>

            {/* Navegação da jornada em 3 etapas */}
            <nav aria-label="Etapas da jornada do assinante">
              <div className="moy-d7-stepper">
                <button
                  type="button"
                  className="moy-d7-step-btn"
                  data-testid="d7-step-fundamento"
                  aria-current={step === "fundamento" ? "step" : undefined}
                  onClick={() => handleChangeStep("fundamento")}
                >
                  <span className="moy-d7-step-num">1. Fundamento no edital</span>
                  <span className="moy-d7-step-title">
                    Consultar origem documental
                  </span>
                  <span className="moy-d7-step-dif">
                    MOY-DIF-04 · Meu edital em detalhes
                  </span>
                </button>

                <button
                  type="button"
                  className="moy-d7-step-btn"
                  data-testid="d7-step-recomendacao"
                  aria-current={step === "recomendacao" ? "step" : undefined}
                  onClick={() => handleChangeStep("recomendacao")}
                >
                  <span className="moy-d7-step-num">2. Recomendação</span>
                  <span className="moy-d7-step-title">
                    Entender motivo e prioridade
                  </span>
                  <span className="moy-d7-step-dif">
                    MOY-DIF-03 + MOY-DIF-06
                  </span>
                </button>

                <button
                  type="button"
                  className="moy-d7-step-btn"
                  data-testid="d7-step-agir"
                  aria-current={step === "agir" ? "step" : undefined}
                  onClick={() => handleChangeStep("agir")}
                >
                  <span className="moy-d7-step-num">3. Agir ou retomar</span>
                  <span className="moy-d7-step-title">
                    Adaptar tempo e estudar
                  </span>
                  <span className="moy-d7-step-dif">
                    MOY-DIF-02 + MOY-DIF-07 + MOY-DIF-08
                  </span>
                </button>
              </div>
            </nav>
          </>
        )}

        {/* ==================== ETAPA 1: FUNDAMENTO NO EDITAL (MOY-DIF-04) ==================== */}
        {step === "fundamento" && !focusMode && (
          <>
            <section className="moy-d7-hero-card" aria-labelledby="d7-step-heading">
              <span className="moy-d7-dif-badge">
                <FileText size={14} aria-hidden="true" />
                <span>MOY-DIF-04 · Meu edital em detalhes</span>
              </span>
              <h2
                id="d7-step-heading"
                ref={stepHeadingRef}
                tabIndex={-1}
                className="moy-d7-hero-title"
              >
                Confira a base documental antes de começar a estudar
              </h2>
              <p className="moy-d7-hero-desc">
                {isBlocked
                  ? "Cenário simulado: o Anexo II (Conteúdo Programático) está ausente. O Edital de Abertura continua acessível para regras gerais, mas ações que dependem dos tópicos detalhados ficam bloqueadas."
                  : "O Edital nº 01/2026 e o Anexo II estão vinculados ao cargo Analista Judiciário — Área Administrativa. Você pode conferir a página e o trecho exato que fundamentam a atividade de hoje."}
              </p>

              <div className="moy-d7-actions" role="group" aria-label="Cenário documental ilustrativo">
                <button
                  type="button"
                  className="moy-d7-btn-secondary"
                  data-testid="d7-doc-complete-btn"
                  aria-pressed={docScenario === "completo"}
                  onClick={() => {
                    setDocScenario("completo");
                    setSourceOpen(false);
                  }}
                >
                  Documentação completa
                </button>
                <button
                  type="button"
                  className="moy-d7-btn-secondary"
                  data-testid="d7-doc-missing-btn"
                  aria-pressed={docScenario === "anexo_ausente"}
                  onClick={() => {
                    setDocScenario("anexo_ausente");
                    setSourceOpen(false);
                  }}
                >
                  Simular anexo obrigatório ausente
                </button>
              </div>
            </section>

            <div className="moy-d7-grid-2">
              <section
                className={
                  isBlocked ? "moy-d7-card moy-d7-card--alert" : "moy-d7-card"
                }
                aria-label="Situação documental do assunto"
              >
                <p className="moy-d7-eyebrow">
                  {isBlocked ? "Pendência documental crítica" : "Assunto fundamentado"}
                </p>
                <h3 className="moy-d7-card-title">
                  {isBlocked
                    ? "Falta o Anexo II — Conteúdo Programático Detalhado"
                    : CONTEXT.atividade}
                </h3>
                <p className="moy-d7-prose">
                  {isBlocked
                    ? "Disponível agora: Edital nº 01/2026 (regras gerais e estrutura da prova objetiva, p. 7). Indisponível: detalhamento de tópicos por disciplina e geração do plano detalhado até a vinculação do Anexo II."
                    : "Fundamento ilustrativo localizado no Anexo II — Página 26, Item 1.1 (Conhecimentos Gerais · Língua Portuguesa)."}
                </p>

                <div className="moy-d7-actions">
                  <button
                    type="button"
                    className="moy-d7-btn-primary"
                    data-testid="d7-open-edital-source"
                    onClick={(e) => handleOpenSource(e.currentTarget)}
                  >
                    <BookOpen size={16} aria-hidden="true" />
                    <span>
                      {isBlocked
                        ? "Consultar trecho disponível no Edital (p. 7)"
                        : "Abrir fonte no Anexo II (p. 26)"}
                    </span>
                  </button>

                  {isBlocked ? (
                    <button
                      type="button"
                      className="moy-d7-btn-blocked"
                      data-testid="d7-blocked-action-btn"
                      disabled
                      aria-disabled="true"
                    >
                      <Lock size={15} aria-hidden="true" />
                      <span>
                        Montar plano detalhado (bloqueado — falta Anexo II)
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="moy-d7-btn-navy"
                      data-testid="d7-go-recomendacao"
                      onClick={() => handleChangeStep("recomendacao")}
                    >
                      <span>Entender por que estudar isso</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </section>

              {sourceOpen && (
                <aside
                  className="moy-d7-card moy-d7-card--ivory"
                  role="region"
                  aria-labelledby="d7-source-heading"
                  data-testid="d7-source-panel"
                >
                  <p className="moy-d7-eyebrow">
                    MOY-DIF-04 · Fonte documental (ilustrativa)
                  </p>
                  <h3
                    id="d7-source-heading"
                    ref={sourceHeadingRef}
                    tabIndex={-1}
                    className="moy-d7-card-title"
                  >
                    {isBlocked
                      ? "Edital de Abertura nº 01/2026 — Página 7"
                      : "Anexo II — Conteúdo Programático · Página 26"}
                  </h3>
                  <blockquote
                    className="moy-d7-quote"
                    data-testid="d7-source-excerpt"
                  >
                    {isBlocked
                      ? "\"Item 6.1: A prova objetiva conterá 60 questões. Item 6.2: O conteúdo programático detalhado por disciplina constará do Anexo II deste Edital.\""
                      : "\"Item 1.1 — Língua Portuguesa: 1. Compreensão e interpretação de textos. 2. Reconhecimento de tipos textuais. 3. Mecanismos de coesão referencial e sequencial.\""}
                  </blockquote>
                  <div className="moy-d7-actions">
                    <button
                      type="button"
                      className="moy-d7-btn-primary"
                      data-testid="d7-close-source-btn"
                      onClick={handleCloseSource}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      <span>Voltar ao ponto de origem</span>
                    </button>
                  </div>
                </aside>
              )}
            </div>
          </>
        )}

        {/* ==================== ETAPA 2: ENTENDER A RECOMENDAÇÃO (MOY-DIF-03 + MOY-DIF-06) ==================== */}
        {step === "recomendacao" && !focusMode && (
          <>
            <section className="moy-d7-hero-card" aria-labelledby="d7-step-heading">
              <span className="moy-d7-dif-badge">
                <HelpCircle size={14} aria-hidden="true" />
                <span>MOY-DIF-03 · Por que estudar isso? + MOY-DIF-06</span>
              </span>
              <h2
                id="d7-step-heading"
                ref={stepHeadingRef}
                tabIndex={-1}
                className="moy-d7-hero-title"
              >
                Por que começar por Interpretação de textos hoje?
              </h2>
              <p className="moy-d7-hero-desc">
                A MOY separa claramente o que é exigência oficial do edital da
                recomendação pedagógica individual — e informa quando ainda não
                há histórico suficiente para diagnóstico de desempenho.
              </p>
            </section>

            <div className="moy-d7-grid-2">
              {/* MOY-DIF-03 */}
              <section className="moy-d7-card" aria-label="Justificativa documental e pedagógica">
                <p className="moy-d7-eyebrow">MOY-DIF-03 · Por que estudar isso?</p>
                <h3 className="moy-d7-card-title">
                  Separação entre exigência do edital e recomendação pedagógica
                </h3>
                <ul className="moy-d7-list">
                  <li className="moy-d7-list-item">
                    <strong>Exigência oficial do edital (ilustrativa):</strong>
                    <span>
                      Previsto no Anexo II, página 26 (Item 1.1 — Língua
                      Portuguesa) para o cargo {CONTEXT.cargo}.
                    </span>
                  </li>
                  <li className="moy-d7-list-item">
                    <strong>Recomendação pedagógica (ilustrativa):</strong>
                    <span>
                      Abre o ciclo diário por construir base de leitura aplicável
                      às demais disciplinas do mesmo concurso.
                    </span>
                  </li>
                </ul>

                <div className="moy-d7-actions">
                  <button
                    type="button"
                    className="moy-d7-btn-secondary"
                    data-testid="d7-rec-open-source"
                    onClick={(e) => handleOpenSource(e.currentTarget)}
                  >
                    <BookOpen size={16} aria-hidden="true" />
                    <span>Conferir origem no Anexo II (p. 26)</span>
                  </button>

                  <button
                    type="button"
                    className="moy-d7-btn-primary"
                    data-testid="d7-go-agir"
                    onClick={() => handleChangeStep("agir")}
                  >
                    <span>Ir para o plano de hoje e agir</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </section>

              {/* MOY-DIF-06 ou Fonte aberta */}
              {sourceOpen ? (
                <aside
                  className="moy-d7-card moy-d7-card--ivory"
                  role="region"
                  aria-labelledby="d7-source-heading"
                  data-testid="d7-source-panel"
                >
                  <p className="moy-d7-eyebrow">Origem vinculada à recomendação</p>
                  <h3
                    id="d7-source-heading"
                    ref={sourceHeadingRef}
                    tabIndex={-1}
                    className="moy-d7-card-title"
                  >
                    Anexo II — Página 26 · Item 1.1
                  </h3>
                  <blockquote className="moy-d7-quote">
                    &ldquo;1. Compreensão e interpretação de textos. 3. Domínio dos
                    mecanismos de coesão textual e conectores argumentativos.&rdquo;
                  </blockquote>
                  <div className="moy-d7-actions">
                    <button
                      type="button"
                      className="moy-d7-btn-primary"
                      data-testid="d7-close-source-btn"
                      onClick={handleCloseSource}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      <span>Voltar ao ponto de origem</span>
                    </button>
                  </div>
                </aside>
              ) : (
                <section
                  className="moy-d7-card moy-d7-card--ivory"
                  aria-label="O que preciso melhorar"
                  data-testid="d7-dif06-panel"
                >
                  <p className="moy-d7-eyebrow">
                    MOY-DIF-06 · O que preciso melhorar?
                  </p>
                  <h3 className="moy-d7-card-title">
                    {diagState === "com_historico"
                      ? "Ponto de atenção ilustrativo: conectivos argumentativos"
                      : "Ainda não há dados suficientes para diagnóstico"}
                  </h3>
                  <p className="moy-d7-prose" data-testid="d7-dif06-text">
                    {diagState === "com_historico"
                      ? "Exemplo ilustrativo com histórico simulado: erros recorrentes em questões de inferência e conectivos adversativos. Sugestão prática: revisar os conectivos antes das 2 questões comentadas."
                      : "Estado transparente (sem dados reais): você ainda não resolveu questões suficientes neste assunto. A MOY não fabrica pontos fracos sem evidência do seu histórico."}
                  </p>
                  <div className="moy-d7-actions" role="group" aria-label="Alternar estado de diagnóstico ilustrativo">
                    <button
                      type="button"
                      className="moy-d7-btn-secondary"
                      data-testid="d7-diag-history-btn"
                      aria-pressed={diagState === "com_historico"}
                      onClick={() => setDiagState("com_historico")}
                    >
                      Com histórico ilustrativo
                    </button>
                    <button
                      type="button"
                      className="moy-d7-btn-secondary"
                      data-testid="d7-diag-empty-btn"
                      aria-pressed={diagState === "dados_insuficientes"}
                      onClick={() => setDiagState("dados_insuficientes")}
                    >
                      Sem dados suficientes
                    </button>
                  </div>
                </section>
              )}
            </div>
          </>
        )}

        {/* ==================== ETAPA 3: AGIR NO PLANO OU RETOMAR (MOY-DIF-02 + 07 + 08) ==================== */}
        {step === "agir" && (
          <>
            {!inSession ? (
              <>
                <section className="moy-d7-hero-card" aria-labelledby="d7-step-heading">
                  <span className="moy-d7-dif-badge">
                    <Clock size={14} aria-hidden="true" />
                    <span>
                      MOY-DIF-02 · Hoje tenho menos tempo + MOY-DIF-07 · Retomar
                      de onde parei
                    </span>
                  </span>
                  <h2
                    id="d7-step-heading"
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="moy-d7-hero-title"
                  >
                    {savedSession
                      ? `Retomar de onde parei · ${CONTEXT.atividade}`
                      : `Plano de hoje · ${totalMinutes} min planejados`}
                  </h2>
                  <p className="moy-d7-hero-desc" data-testid="d7-plan-summary">
                    {savedSession
                      ? `Contexto preservado: ${savedSession.concurso} · ${savedSession.cargo}. Tempo restante salvo: ${savedSession.remainingMin} min · Próximo passo: ${nextChecklistLabel}.`
                      : timeMode === "menos_tempo_30"
                        ? "Modo Hoje tenho menos tempo ativo (30 min = 20 + 10 min): Interpretação de textos permanece priorizada hoje; Atos administrativos e Raciocínio Lógico foram reprogramados para amanhã sem exclusão silenciosa."
                        : "Plano padrão (1h40 = 35 + 40 + 25 min): comece por Interpretação de textos fundamentada no Anexo II (p. 26)."}
                  </p>

                  <div className="moy-d7-actions">
                    <button
                      ref={resumeBtnRef}
                      type="button"
                      className="moy-d7-btn-primary"
                      data-testid="d7-start-resume-btn"
                      disabled={isBlocked}
                      aria-disabled={isBlocked}
                      onClick={handleStartOrResume}
                    >
                      <Play size={16} aria-hidden="true" />
                      <span>
                        {savedSession ? "Retomar de onde parei" : "Iniciar estudo agora"}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="moy-d7-btn-secondary"
                      data-testid="d7-time-padrao-btn"
                      aria-pressed={timeMode === "padrao_100"}
                      onClick={() => setTimeMode("padrao_100")}
                    >
                      1h40 (padrão)
                    </button>

                    <button
                      type="button"
                      className="moy-d7-btn-secondary"
                      data-testid="d7-time-30-btn"
                      aria-pressed={timeMode === "menos_tempo_30"}
                      onClick={() => setTimeMode("menos_tempo_30")}
                    >
                      Hoje tenho menos tempo (30 min)
                    </button>
                  </div>
                </section>

                <div className="moy-d7-grid-2">
                  <section className="moy-d7-card" aria-label="Atividades priorizadas hoje">
                    <p className="moy-d7-eyebrow">
                      Atividades de hoje · Soma exata: {totalMinutes} min
                    </p>
                    <ul className="moy-d7-list" data-testid="d7-today-activities">
                      <li className="moy-d7-list-item">
                        <strong>
                          01 · Língua Portuguesa — Interpretação de textos (
                          {activeActivityMinutes} min)
                        </strong>
                        <span>
                          Priorizada hoje · Base: Anexo II, p. 26 (MOY-DIF-04)
                        </span>
                      </li>
                      {timeMode === "menos_tempo_30" ? (
                        <li className="moy-d7-list-item">
                          <strong>
                            02 · Revisão rápida de conectivos (10 min)
                          </strong>
                          <span>
                            Fechamento curto adaptado para 30 min totais (20 + 10 min).
                          </span>
                        </li>
                      ) : (
                        <>
                          <li className="moy-d7-list-item">
                            <strong>
                              02 · Direito Administrativo — Atos administrativos
                              (40 min)
                            </strong>
                            <span>Base: Anexo II, p. 29</span>
                          </li>
                          <li className="moy-d7-list-item">
                            <strong>
                              03 · Raciocínio Lógico — Proposições lógicas (25
                              min)
                            </strong>
                            <span>Base: Anexo II, p. 31</span>
                          </li>
                        </>
                      )}
                    </ul>
                  </section>

                  <section
                    className="moy-d7-card moy-d7-card--ivory"
                    aria-label="Reprogramação transparente"
                    data-testid="d7-reprogram-box"
                  >
                    <p className="moy-d7-eyebrow">
                      MOY-DIF-02 · Transparência de reprogramação
                    </p>
                    <h3 className="moy-d7-card-title">
                      {timeMode === "menos_tempo_30"
                        ? "Reprogramado para amanhã (nenhum tema eliminado)"
                        : "Todos os 3 blocos cabem na sua janela de 1h40"}
                    </h3>
                    <p className="moy-d7-prose">
                      {timeMode === "menos_tempo_30"
                        ? "Atos administrativos (40 min) e Proposições lógicas (25 min) continuam obrigatórios no edital e foram movidos automaticamente para a próxima sessão de amanhã."
                        : "Se o seu dia apertar, acione \"Hoje tenho menos tempo (30 min)\" para reorganizar sem perder conteúdos obrigatórios do edital."}
                    </p>
                  </section>
                </div>
              </>
            ) : (
              /* Sessão de estudo aberta com MOY-DIF-08 (Modo concentração) e MOY-DIF-07 (Interromper/Retomar) */
              <div className="moy-d7-grid-2">
                <article
                  className="moy-d7-card"
                  aria-label="Folha de leitura em andamento"
                  data-testid="d7-reading-sheet"
                >
                  <p className="moy-d7-eyebrow">
                    {focusMode
                      ? "MOY-DIF-08 · Modo concentração ativo (pressione Escape ou o botão acima para sair)"
                      : "Sessão em andamento · Mesmo contexto preservado"}
                  </p>
                  <h2 className="moy-d7-card-title">{CONTEXT.atividade}</h2>
                  <p className="moy-d7-prose">
                    Distinguir o tema (assunto geral) da tese (posicionamento
                    defendido pelo autor) evita a principal armadilha das provas
                    de interpretação: marcar uma alternativa verdadeira, porém
                    fora do recorte central do texto.
                  </p>
                  <p className="moy-d7-prose">
                    Ao finalizar a leitura do trecho orientado, marque o passo no
                    checklist. Caso precise pausar seu dia, clique em
                    &ldquo;Interromper e salvar ponto&rdquo; para retomar
                    exatamente daqui no mesmo concurso e cargo.
                  </p>

                  {isBlocked && (
                    <div
                      className="moy-d7-card moy-d7-card--alert"
                      role="alert"
                    >
                      <p className="moy-d7-prose">
                        <AlertTriangle size={15} aria-hidden="true" /> Alerta
                        crítico preservado no Modo concentração: pendência
                        documental no Anexo II.
                      </p>
                    </div>
                  )}
                </article>

                {!focusMode && (
                  <aside
                    className="moy-d7-card moy-d7-card--ivory"
                    aria-label="Checklist de continuidade"
                    data-testid="d7-session-checklist"
                  >
                    <p className="moy-d7-eyebrow">
                      MOY-DIF-07 · Progresso salvo na interrupção
                    </p>
                    <h3 className="moy-d7-card-title">Passos desta atividade</h3>
                    <ul className="moy-d7-list">
                      {CHECKLIST.map((item) => (
                        <li key={item.id} className="moy-d7-list-item">
                          <label className="moy-d7-check-label">
                            <input
                              type="checkbox"
                              className="moy-d7-check-input"
                              data-testid={`d7-check-${item.id}`}
                              checked={doneSteps.includes(item.id)}
                              onChange={() => toggleChecklist(item.id)}
                            />
                            <span>{item.label}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </aside>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {!focusMode && (
        <footer className="moy-d7-wrap moy-d7-footer">
          <span>
            MOY 06-C.7 — Diferenciais Proprietários · Protótipo isolado (dados
            ilustrativos)
          </span>
          <span>
            MOY-DIF-01 (Minha evolução) e MOY-DIF-05 (Minha próxima conquista)
            documentados na matriz para a Etapa 07 com histórico real.
          </span>
        </footer>
      )}
    </div>
  );
}
