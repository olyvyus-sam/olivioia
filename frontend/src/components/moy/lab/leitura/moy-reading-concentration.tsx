"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import "./moy-reading-concentration.css";

const STORAGE_KEY = "moy_06c5_reading_session_v1";
const INITIAL_SECONDS = 35 * 60;

interface ReadingSection {
  id: string;
  order: string;
  title: string;
  paragraphs: readonly string[];
}

const READING_SECTIONS: readonly ReadingSection[] = [
  {
    id: "sec-1",
    order: "Seção 01",
    title: "Ideia central e tese do texto",
    paragraphs: [
      "Interpretar um texto em prova começa por distinguir o tema amplo da tese defendida pelo autor. O tema responde sobre qual assunto o texto trata; a tese indica o ponto de vista específico que sustenta a argumentação ao longo dos parágrafos.",
      "Antes de analisar as alternativas, pergunte-se qual afirmação permaneceria verdadeira se você resumisse o texto em uma única frase. Alternativas corretas preservam essa espinha dorsal sem ampliar nem restringir indevidamente o alcance do que foi dito.",
    ],
  },
  {
    id: "sec-2",
    order: "Seção 02",
    title: "Inferência e informações implícitas",
    paragraphs: [
      "Inferir não é adivinhar nem projetar conhecimento externo sobre o texto. Uma inferência legítima decorre necessariamente de pistas explícitas deixadas pelo autor — como escolhas lexicais, contrastes verbais ou relações de causa e consequência.",
      "Em questões de concurso, distratores costumam cometer dois desvios clássicos: a extrapolação (afirmar além do que as pistas permitem) e a redução (tomar um detalhe secundário como se fosse a conclusão principal).",
    ],
  },
  {
    id: "sec-3",
    order: "Seção 03",
    title: "Coesão referencial e conectivos argumentativos",
    paragraphs: [
      "Pronomes demonstrativos, advérbios e conjunções constroem o mapa lógico do parágrafo. Conectivos adversativos como 'contudo' e 'entretanto' anunciam o argumento de maior peso retórico na frase, orientando a conclusão do autor.",
      "Ao encontrar uma referência anafórica ('esse cenário', 'tal medida'), volte imediatamente ao antecedente exato no período anterior. Grande parte dos erros de leitura surge quando o candidato associa o pronome ao substantivo mais próximo e não ao núcleo lógico correto.",
    ],
  },
  {
    id: "sec-4",
    order: "Seção 04",
    title: "Aplicação rápida — Questão comentada ilustrativa",
    paragraphs: [
      "Enunciado ilustrativo: 'Embora a digitalização tenha ampliado o acesso a acervos públicos, a compreensão profunda ainda depende de leitura ativa e revisão estruturada.' A partir desse período, conclui-se que o acesso digital, por si só, não substitui o método de leitura.",
      "Comentário pedagógico: o conectivo concessivo 'Embora' subordina o ganho de acesso ao argumento principal introduzido na oração seguinte — confirmando que o núcleo da tese está na necessidade de leitura ativa.",
    ],
  },
];

const CHECKLIST_STEPS = [
  {
    id: "step-1",
    order: "01",
    title: "Identificar tema e tese (Seção 01)",
  },
  {
    id: "step-2",
    order: "02",
    title: "Revisar inferência e coesão (Seções 02–03)",
  },
  {
    id: "step-3",
    order: "03",
    title: "Concluir questão comentada (Seção 04)",
  },
] as const;

interface SavedReadingState {
  activityTitle: string;
  remainingSec: number;
  doneStepIds: string[];
  sectionId: string;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getNextStep(doneIds: readonly string[]): string {
  const pending = CHECKLIST_STEPS.find((s) => !doneIds.includes(s.id));
  return pending ? pending.title : "Todos os passos concluídos";
}

function getSectionMeta(sectionId: string): ReadingSection {
  return (
    READING_SECTIONS.find((s) => s.id === sectionId) ?? READING_SECTIONS[0]
  );
}

export function MoyReadingConcentration() {
  const [view, setView] = useState<"today" | "reading">("today");
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [activeSectionId, setActiveSectionId] = useState<string>("sec-1");
  const [remainingSec, setRemainingSec] = useState<number>(INITIAL_SECONDS);
  const [running, setRunning] = useState<boolean>(false);
  const [doneStepIds, setDoneStepIds] = useState<string[]>([]);
  const [savedState, setSavedState] = useState<SavedReadingState | null>(null);
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [barPinned, setBarPinned] = useState<boolean>(false);
  const [barHeight, setBarHeight] = useState<number>(0);

  const todayCtaRef = useRef<HTMLButtonElement | null>(null);
  const focusModeBtnRef = useRef<HTMLButtonElement | null>(null);
  const barWrapperRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const sectionHeadingRefs = useRef<Record<string, HTMLHeadingElement | null>>({});
  const timerAnchorRef = useRef<{ startedAt: number; baseSec: number } | null>(
    null
  );

  // Hidratação segura de sessionStorage (válida durante a sessão do navegador)
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedReadingState;
        if (parsed && typeof parsed.remainingSec === "number") {
          setSavedState(parsed);
          setActiveSectionId(parsed.sectionId || "sec-1");
          setRemainingSec(parsed.remainingSec);
          setDoneStepIds(Array.isArray(parsed.doneStepIds) ? parsed.doneStepIds : []);
        }
      }
    } catch {
      // Ignora storage indisponível
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (savedState) {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignora erro de quota
    }
  }, [hydrated, savedState]);

  // Reflow automático em ampliação textual 200%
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

  // Mantém a barra de sessão acessível ao topo durante rolagem (independe de overflow-x global)
  useEffect(() => {
    if (view !== "reading") {
      setBarPinned(false);
      return;
    }
    const updatePin = () => {
      const barEl = barRef.current;
      const wrapEl = barWrapperRef.current;
      if (!barEl || !wrapEl) return;
      const h = barEl.offsetHeight;
      if (h > 0) setBarHeight(h);
      const canPin = !textZoomHigh && h > 0 && h <= window.innerHeight * 0.35;
      if (!canPin) {
        setBarPinned(false);
        return;
      }
      if (focusMode) {
        setBarPinned(true);
        return;
      }
      setBarPinned(wrapEl.getBoundingClientRect().top <= 0);
    };
    updatePin();
    window.addEventListener("scroll", updatePin, { passive: true });
    window.addEventListener("resize", updatePin);
    return () => {
      window.removeEventListener("scroll", updatePin);
      window.removeEventListener("resize", updatePin);
    };
  }, [view, focusMode, textZoomHigh]);

  // Cronômetro regressivo real baseado em Date.now()
  useEffect(() => {
    if (view !== "reading" || !running) {
      timerAnchorRef.current = null;
      return;
    }
    timerAnchorRef.current = { startedAt: Date.now(), baseSec: remainingSec };
    const id = window.setInterval(() => {
      if (!timerAnchorRef.current) return;
      const elapsed = Math.floor(
        (Date.now() - timerAnchorRef.current.startedAt) / 1000
      );
      const next = Math.max(0, timerAnchorRef.current.baseSec - elapsed);
      setRemainingSec(next);
      if (next === 0) setRunning(false);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, running]);

  const scrollAndFocusSection = useCallback((secId: string) => {
    window.requestAnimationFrame(() => {
      const heading = sectionHeadingRefs.current[secId];
      if (heading) {
        heading.scrollIntoView({ behavior: "auto", block: "start" });
        heading.focus({ preventScroll: true });
      }
    });
  }, []);

  // Iniciar ou Retomar estudo -> Sessão de leitura (restaurando seção salva)
  const handleStartOrResume = () => {
    const targetSecId = savedState ? savedState.sectionId : "sec-1";
    if (savedState) {
      setRemainingSec(savedState.remainingSec);
      setDoneStepIds([...savedState.doneStepIds]);
      setActiveSectionId(targetSecId);
    } else {
      setRemainingSec(INITIAL_SECONDS);
      setDoneStepIds([]);
      setActiveSectionId("sec-1");
    }
    setFocusMode(false);
    setRunning(true);
    setView("reading");
    scrollAndFocusSection(targetSecId);
  };

  // Alternar Modo concentração preservando a âncora do parágrafo visível e foco no botão
  const handleToggleFocusMode = () => {
    const bar = document.querySelector(".moy-r5-session-bar");
    const barBottom = bar ? bar.getBoundingClientRect().bottom : 84;
    const paras = Array.from(
      document.querySelectorAll<HTMLElement>(".moy-r5-article p[data-para-id]")
    );
    let anchorEl: HTMLElement | null = null;
    let bestDist = Infinity;
    for (const p of paras) {
      const r = p.getBoundingClientRect();
      if (r.bottom <= barBottom + 16 || r.top >= window.innerHeight - 16) {
        continue;
      }
      const dist = Math.abs(r.top - (barBottom + 24));
      if (dist < bestDist) {
        bestDist = dist;
        anchorEl = p;
      }
    }
    const anchorId = anchorEl?.getAttribute("data-para-id") ?? null;
    const savedTop = anchorEl ? anchorEl.getBoundingClientRect().top : null;

    setFocusMode((prev) => !prev);
    window.requestAnimationFrame(() => {
      if (anchorId && savedTop !== null) {
        const target = document.querySelector<HTMLElement>(
          `.moy-r5-article p[data-para-id="${anchorId}"]`
        );
        if (target) {
          const newTop = target.getBoundingClientRect().top;
          const delta = newTop - savedTop;
          if (Math.abs(delta) > 1) {
            window.scrollBy({ top: delta, behavior: "auto" });
          }
        }
      }
      focusModeBtnRef.current?.focus({ preventScroll: true });
    });
  };

  // Interromper e voltar depois -> salva atividade, tempo, checklist e seção em leitura -> foco em "Retomar estudo"
  const handleInterrupt = () => {
    let exactSec = remainingSec;
    if (running && timerAnchorRef.current) {
      const elapsed = Math.floor(
        (Date.now() - timerAnchorRef.current.startedAt) / 1000
      );
      exactSec = Math.max(0, timerAnchorRef.current.baseSec - elapsed);
    }
    setRunning(false);
    setRemainingSec(exactSec);
    setFocusMode(false);
    setSavedState({
      activityTitle: "Interpretação de textos · Português",
      remainingSec: exactSec,
      doneStepIds: [...doneStepIds],
      sectionId: activeSectionId,
    });
    setView("today");
    window.requestAnimationFrame(() => {
      todayCtaRef.current?.focus();
    });
  };

  const handleToggleStep = (stepId: string) => {
    setDoneStepIds((prev) =>
      prev.includes(stepId)
        ? prev.filter((id) => id !== stepId)
        : [...prev, stepId]
    );
  };

  const savedSectionMeta = savedState
    ? getSectionMeta(savedState.sectionId)
    : READING_SECTIONS[0];

  return (
    <div
      className="moy-r5-root"
      data-view={view}
      data-focus-mode={focusMode ? "true" : "false"}
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      {/* Cabeçalho oficial MOY (recolhido no Modo concentração) */}
      {!(view === "reading" && focusMode) && (
        <header className="moy-r5-header">
          <div className="moy-r5-wrap moy-r5-header-row">
            <picture>
              <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
              <img
                src="/brand/moy/moy-header.png"
                alt="MOY — Leitura e Concentração"
                className="moy-r5-brand"
                width={164}
                height={51}
              />
            </picture>

            <nav className="moy-r5-nav" aria-label="Navegação da demonstração 06-C.5">
              <button
                type="button"
                className="moy-r5-tab"
                aria-current={view === "today" ? "page" : undefined}
                onClick={() => {
                  if (view === "reading") {
                    handleInterrupt();
                  } else {
                    setView("today");
                  }
                }}
              >
                Hoje
              </button>
              <button
                type="button"
                className="moy-r5-tab"
                aria-current={view === "reading" ? "page" : undefined}
                onClick={handleStartOrResume}
              >
                Sessão de leitura
              </button>
            </nav>
          </div>
        </header>
      )}

      {/* ==================== ENTRADA "HOJE" (PROPOSTA B) ==================== */}
      {view === "today" && (
        <main className="moy-r5-wrap moy-r5-today-main">
          <p className="moy-r5-eyebrow">
            TRF · Analista Judiciário — Área Administrativa · Exemplo ilustrativo (06-C.5)
          </p>

          <section className="moy-r5-act1" aria-label="Atividade atual em destaque">
            <div>
              <p className="moy-r5-act1-eyebrow">
                {savedState
                  ? "Retomada · Etapa 01 de 03"
                  : "Estudar agora · Etapa 01 de 03"}
              </p>
              <h1 className="moy-r5-h1">
                Interpretação de textos <em>· Português.</em>
              </h1>
              <p className="moy-r5-act1-desc">
                Leitura guiada com foco em tese, inferência, coesão e questão
                comentada demonstrativa (material original ilustrativo).
              </p>
            </div>

            <div className="moy-r5-act1-side">
              <div className="moy-r5-metric" data-testid="r5-today-metric">
                {savedState ? formatClock(savedState.remainingSec) : "35 min"}
              </div>
              <p className="moy-r5-metric-sub" data-testid="r5-today-status">
                {savedState ? (
                  <>
                    <strong>Ponto salvo:</strong> {savedSectionMeta.order} —{" "}
                    {savedSectionMeta.title}
                    <br />
                    <strong>Próximo passo:</strong>{" "}
                    {getNextStep(savedState.doneStepIds)} (
                    {savedState.doneStepIds.length} de {CHECKLIST_STEPS.length})
                  </>
                ) : (
                  "Leitura guiada + questões comentadas · Total do dia: 1h40"
                )}
              </p>

              <button
                ref={todayCtaRef}
                type="button"
                className="moy-r5-cta"
                data-testid="r5-today-cta"
                onClick={handleStartOrResume}
              >
                <Play size={18} aria-hidden="true" />
                <span>{savedState ? "Retomar estudo" : "Iniciar estudo"}</span>
              </button>
            </div>
          </section>

          <section className="moy-r5-act2" aria-label="Programação seguinte do dia">
            <h2
              style={{
                fontFamily: "var(--r5-display)",
                fontSize: "1.0625rem",
                fontWeight: 800,
                margin: 0,
              }}
            >
              Na sequência do seu dia (2 blocos restantes · 1h05)
            </h2>
            <div className="moy-r5-track-grid">
              <article className="moy-r5-track-card">
                <span style={{ fontSize: "0.8125rem", fontWeight: 800, color: "var(--r5-orange-ink)" }}>
                  02 · Direito Administrativo · 40 min
                </span>
                <strong style={{ fontFamily: "var(--r5-display)" }}>
                  Atos administrativos
                </strong>
              </article>
              <article className="moy-r5-track-card">
                <span style={{ fontSize: "0.8125rem", fontWeight: 800, color: "var(--r5-orange-ink)" }}>
                  03 · Raciocínio Lógico · 25 min
                </span>
                <strong style={{ fontFamily: "var(--r5-display)" }}>
                  Proposições lógicas
                </strong>
              </article>
            </div>
          </section>
        </main>
      )}

      {/* ==================== SESSÃO DE LEITURA E CONCENTRAÇÃO ==================== */}
      {view === "reading" && (
        <>
          {/* Barra superior compacta (permanece acessível no Modo concentração) */}
          <div
            ref={barWrapperRef}
            style={{ minHeight: barPinned && barHeight > 0 ? barHeight : undefined }}
          >
            <div
              ref={barRef}
              className={
                barPinned
                  ? "moy-r5-session-bar moy-r5-session-bar--pinned"
                  : "moy-r5-session-bar"
              }
              role="region"
              aria-label="Controles da sessão de leitura"
            >
              <div className="moy-r5-wrap moy-r5-session-bar-row">
                <div className="moy-r5-bar-left">
                  <p className="moy-r5-bar-title">
                    Interpretação de textos · Português
                  </p>
                  <span
                    className="moy-r5-bar-clock"
                    role="timer"
                    data-testid="r5-session-timer"
                  >
                    {formatClock(remainingSec)}
                  </span>
                </div>

                <div className="moy-r5-bar-actions">
                  <button
                    ref={focusModeBtnRef}
                    type="button"
                    className="moy-r5-bar-btn"
                    data-testid="r5-focus-mode-btn"
                    aria-pressed={focusMode}
                    onClick={handleToggleFocusMode}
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
                    className="moy-r5-bar-interrupt"
                    data-testid="r5-interrupt-btn"
                    onClick={handleInterrupt}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    <span>Interromper e voltar depois</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <main className="moy-r5-wrap moy-r5-reading-main">
            <div
              className="moy-r5-reading-layout"
              data-focus-mode={focusMode ? "true" : "false"}
            >
              {/* Coluna principal de leitura confortável */}
              <article className="moy-r5-article" aria-label="Conteúdo de leitura da atividade">
                <header className="moy-r5-article-head">
                  <p className="moy-r5-eyebrow">
                    Leitura guiada · Material original ilustrativo
                  </p>
                  <h1 className="moy-r5-article-title">
                    Interpretação de textos
                  </h1>
                  <p className="moy-r5-article-goal">
                    <strong>Objetivo desta sessão:</strong> distinguir tese e
                    tema, reconhecer inferências válidas e rastrear conectivos
                    argumentativos antes de resolver a questão comentada.
                  </p>
                </header>

                {READING_SECTIONS.map((sec) => {
                  const isActive = activeSectionId === sec.id;
                  return (
                    <section
                      key={sec.id}
                      id={sec.id}
                      className="moy-r5-section"
                      data-active-section={isActive ? "true" : "false"}
                      aria-labelledby={`${sec.id}-heading`}
                    >
                      <h2
                        id={`${sec.id}-heading`}
                        ref={(el) => {
                          sectionHeadingRefs.current[sec.id] = el;
                        }}
                        tabIndex={-1}
                        className="moy-r5-sec-title"
                      >
                        {sec.order} — {sec.title}
                      </h2>

                      {sec.paragraphs.map((para, i) => (
                        <p
                          key={i}
                          className="moy-r5-prose"
                          data-para-id={`${sec.id}-p${i}`}
                        >
                          {para}
                        </p>
                      ))}

                      <button
                        type="button"
                        className="moy-r5-mark-btn"
                        data-testid={`r5-mark-${sec.id}`}
                        aria-pressed={isActive}
                        onClick={() => setActiveSectionId(sec.id)}
                      >
                        {isActive
                          ? "Marcada para retomada (manual)"
                          : "Marcar seção para retomada"}
                      </button>
                    </section>
                  );
                })}
              </article>

              {/* Painel de apoio secundário (recolhido automaticamente no Modo concentração) */}
              {!focusMode && (
                <aside
                  className="moy-r5-support"
                  aria-label="Apoio da sessão: cronômetro e checklist"
                  data-testid="r5-support-aside"
                >
                  <div className="moy-r5-support-card">
                    <p className="moy-r5-eyebrow">Cronômetro</p>
                    <div className="moy-r5-support-clock">
                      {formatClock(remainingSec)}
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.8125rem",
                        color: "var(--r5-navy-68)",
                      }}
                    >
                      {running ? "Em andamento" : "Pausado"} · Retomada (manual):{" "}
                      <strong>{getSectionMeta(activeSectionId).order}</strong>
                    </p>
                    <p
                      data-testid="r5-resume-marker-note"
                      style={{
                        margin: 0,
                        fontSize: "0.75rem",
                        lineHeight: 1.45,
                        color: "var(--r5-navy-68)",
                      }}
                    >
                      O Modo concentração preserva o parágrafo visível na tela. Ao
                      interromper, a retomada volta à seção marcada manualmente.
                    </p>
                    <button
                      type="button"
                      className="moy-r5-support-btn"
                      data-testid="r5-pause-resume-timer"
                      onClick={() => setRunning((r) => !r)}
                    >
                      {running ? <Pause size={15} /> : <Play size={15} />}
                      <span>
                        {running ? "Pausar cronômetro" : "Continuar cronômetro"}
                      </span>
                    </button>
                  </div>

                  <div className="moy-r5-support-card">
                    <p className="moy-r5-eyebrow">Passos desta sessão</p>
                    <ul className="moy-r5-checklist">
                      {CHECKLIST_STEPS.map((st) => (
                        <li key={st.id}>
                          <label className="moy-r5-check-label">
                            <input
                              type="checkbox"
                              className="moy-r5-check-input"
                              checked={doneStepIds.includes(st.id)}
                              data-step-id={st.id}
                              onChange={() => handleToggleStep(st.id)}
                            />
                            <span>
                              <strong>{st.order}</strong> · {st.title}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>
              )}
            </div>
          </main>
        </>
      )}

      {!(view === "reading" && focusMode) && (
        <footer className="moy-r5-wrap moy-r5-footer">
          <span>
            MOY 06-C.5 — Leitura e Concentração · Protótipo isolado (dados
            ilustrativos)
          </span>
          <span>
            Persistência em sessionStorage válida apenas durante esta sessão do
            navegador.
          </span>
        </footer>
      )}
    </div>
  );
}
