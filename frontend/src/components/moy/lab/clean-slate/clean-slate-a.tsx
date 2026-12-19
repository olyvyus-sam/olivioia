"use client";

import React from "react";
import { ArrowRight, Check, Clock, Pause, Play, RotateCcw } from "lucide-react";
import {
  CLEAN_SLATE_EXAMS,
  CLEAN_SLATE_STEPS,
  DAILY_PLAN_TIME_OPTIONS,
  formatClockMMSS,
  formatMinutesLabel,
  getNextStepTitle,
  useCleanSlateStudyHub,
} from "./clean-slate-engine";
import "./clean-slate-a.css";

export function MoyCleanSlateA() {
  const hub = useCleanSlateStudyHub("proposal_a");

  return (
    <div className="moy-csa-root" data-proposal="clean-slate-a" data-view={hub.view}>
      {/* Cabeçalho oficial MOY em Marfim #F4F1E8 com ativo oficial aprovado */}
      <header className="moy-csa-header">
        <div className="moy-csa-wrap moy-csa-header-row">
          <picture>
            <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
            <img
              src="/brand/moy/moy-header.png"
              alt="MOY — Central de Estudos"
              className="moy-csa-brand-img"
              width={168}
              height={52}
            />
          </picture>

          <nav className="moy-csa-nav" aria-label="Navegação da Central de Estudos">
            <button
              type="button"
              className="moy-csa-nav-pill"
              aria-current={hub.view === "today" ? "page" : undefined}
              onClick={() => {
                hub.setUiStatus("ready");
                hub.setView("today");
              }}
            >
              Hoje
            </button>
            <button
              type="button"
              className="moy-csa-nav-pill"
              aria-current={hub.view === "session" ? "page" : undefined}
              onClick={hub.startOrResume}
            >
              Sessão
            </button>
            <button
              type="button"
              className="moy-csa-nav-pill"
              aria-current={hub.view === "setup" ? "page" : undefined}
              onClick={() => {
                hub.setUiStatus("ready");
                hub.setView("setup");
              }}
            >
              Configurar plano
            </button>
          </nav>
        </div>
      </header>

      <main className="moy-csa-wrap moy-csa-main">
        {/* Abertura editorial MOY */}
        <section className="moy-csa-hero" aria-label="Contexto do plano diário">
          <p className="moy-csa-eyebrow">Central de Estudos · Exemplo ilustrativo</p>
          <div className="moy-csa-hero-grid">
            <h1 className="moy-csa-h1">
              {hub.view === "setup" ? (
                <>
                  Ajuste seu plano <em>ao seu objetivo.</em>
                </>
              ) : hub.view === "session" ? (
                <>
                  Foco total em <em>{hub.currentActivity.discipline}.</em>
                </>
              ) : hub.isPaused ? (
                <>
                  Retome de <em>onde parou.</em>
                </>
              ) : (
                <>
                  Seu plano de hoje, <em>no seu ritmo.</em>
                </>
              )}
            </h1>

            <div className="moy-csa-context-meta">
              <p className="moy-csa-exam-line">
                {hub.exam.shortName} · {hub.role.name} ·{" "}
                <strong>{formatMinutesLabel(hub.totalMinutes)}</strong>
              </p>

              {hub.view !== "session" && (
                <div
                  className="moy-csa-time-capsule"
                  role="group"
                  aria-label="Quanto tempo você tem hoje?"
                >
                  {DAILY_PLAN_TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.minutes}
                      type="button"
                      className="moy-csa-time-btn"
                      aria-pressed={hub.duration === opt.minutes}
                      onClick={() => hub.setDuration(opt.minutes)}
                    >
                      {hub.duration === opt.minutes && (
                        <Check size={14} aria-hidden="true" />
                      )}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Palco Editorial Branco Contínuo */}
        <section className="moy-csa-stage" aria-label="Palco principal de estudos">
          {hub.uiStatus === "loading" && (
            <div className="moy-csa-state-card" role="status" aria-live="polite">
              <p className="moy-csa-eyebrow">Organizando rotina</p>
              <h2 className="moy-csa-topic">Preparando sua sequência de estudo...</h2>
              <p className="moy-csa-why">
                Ajustando os blocos conforme seu tempo disponível de{" "}
                {formatMinutesLabel(hub.totalMinutes)}.
              </p>
            </div>
          )}

          {hub.uiStatus === "empty" && (
            <div className="moy-csa-state-card">
              <p className="moy-csa-eyebrow">Nenhum plano ativo</p>
              <h2 className="moy-csa-topic">
                Escolha seu concurso para montar o plano de hoje.
              </h2>
              <p className="moy-csa-why">
                Assim que você informar concurso, cargo e tempo disponível, a MOY
                organiza sua sequência diária automaticamente.
              </p>
              <button
                type="button"
                className="moy-csa-cta"
                onClick={() => {
                  hub.setUiStatus("ready");
                  hub.setView("setup");
                }}
              >
                <span>Configurar meu plano</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          )}

          {hub.uiStatus === "error" && (
            <div className="moy-csa-state-card" role="alert">
              <p className="moy-csa-eyebrow">Atenção</p>
              <h2 className="moy-csa-topic">
                Não foi possível carregar o plano ilustrativo.
              </h2>
              <p className="moy-csa-why">
                Estado de erro demonstrativo para validação de resiliência da
                interface. Seu progresso salvo nesta sessão permanece intacto.
              </p>
              <button
                type="button"
                className="moy-csa-cta"
                onClick={() => hub.setUiStatus("ready")}
              >
                <RotateCcw size={18} aria-hidden="true" />
                <span>Tentar novamente</span>
              </button>
            </div>
          )}

          {hub.uiStatus === "ready" && hub.view === "today" && (
            <>
              {/* Barra proporcional assinatura MOY */}
              <div className="moy-csa-prop-bar" aria-hidden="true">
                {hub.activities.map((a, idx) => (
                  <div
                    key={a.id}
                    className="moy-csa-prop-seg"
                    style={{ flexGrow: a.minutes }}
                    data-accent={
                      a.id === hub.currentActivity.id
                        ? "orange"
                        : idx === 0
                        ? "navy"
                        : "muted"
                    }
                  />
                ))}
              </div>

              {/* Capítulo ativo */}
              <div className="moy-csa-active-chapter">
                <div className="moy-csa-chapter-copy">
                  <div className="moy-csa-chapter-meta">
                    <span className="moy-csa-pill-tag">
                      {hub.isPaused
                        ? `Retomada · Etapa ${hub.currentActivity.order}`
                        : `Agora · Etapa ${hub.currentActivity.order} de 0${hub.activities.length}`}
                    </span>
                    <span>
                      {hub.currentActivity.discipline} · {hub.currentActivity.format}
                    </span>
                    <span>
                      <Clock size={14} style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
                      {hub.currentActivity.minutes} min
                    </span>
                  </div>

                  <h2 className="moy-csa-topic" data-testid="csa-topic">
                    {hub.currentActivity.topic}
                  </h2>

                  <p className="moy-csa-why">{hub.currentActivity.whyNow}</p>

                  {hub.isPaused && hub.savedSession && (
                    <div className="moy-csa-resume-strip" data-testid="csa-resume-strip">
                      <p className="moy-csa-resume-strong">
                        {formatClockMMSS(hub.savedSession.remainingSec)} restantes ·{" "}
                        {hub.savedSession.doneStepIds.length} de{" "}
                        {CLEAN_SLATE_STEPS.length} passos
                      </p>
                      <p className="moy-csa-resume-step">
                        <strong>Próximo passo:</strong>{" "}
                        {getNextStepTitle(hub.savedSession.doneStepIds)}
                      </p>
                    </div>
                  )}
                </div>

                <div className="moy-csa-cta-col">
                  <button
                    type="button"
                    className="moy-csa-cta"
                    data-testid="csa-primary-cta"
                    onClick={hub.startOrResume}
                  >
                    <Play size={18} aria-hidden="true" />
                    <span>{hub.isPaused ? "Retomar estudo" : "Iniciar estudo"}</span>
                  </button>
                  <button
                    type="button"
                    className="moy-csa-secondary-btn"
                    onClick={() => hub.setView("setup")}
                  >
                    Alterar concurso ou cargo
                  </button>
                </div>
              </div>

              {/* Trilha horizontal dos capítulos seguintes (zero duplicação) */}
              <div className="moy-csa-next-strip">
                <p className="moy-csa-next-label">
                  Sequência restante do dia ({hub.upcomingActivities.length}{" "}
                  {hub.upcomingActivities.length === 1 ? "bloco" : "blocos"})
                </p>
                <div className="moy-csa-next-grid">
                  {hub.upcomingActivities.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="moy-csa-next-btn"
                      onClick={() => hub.setFocusedId(item.id)}
                    >
                      <span className="moy-csa-next-info">
                        <span className="moy-csa-next-subj">
                          {item.order} · {item.discipline}
                        </span>
                        <span className="moy-csa-next-topic">{item.topic}</span>
                        <span className="moy-csa-next-format">{item.format}</span>
                      </span>
                      <span className="moy-csa-next-time">{item.minutes} min</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {hub.uiStatus === "ready" && hub.view === "setup" && (
            <div className="moy-csa-panel-pad">
              <div>
                <p className="moy-csa-next-label" style={{ marginBottom: 10 }}>
                  1. Concurso
                </p>
                <div className="moy-csa-choice-row">
                  {CLEAN_SLATE_EXAMS.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      className="moy-csa-choice"
                      aria-pressed={hub.exam.id === ex.id}
                      onClick={() => hub.selectExam(ex.id)}
                    >
                      <span className="moy-csa-choice-t">{ex.name}</span>
                      <span className="moy-csa-choice-s">{ex.area}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="moy-csa-next-label" style={{ marginBottom: 10 }}>
                  2. Cargo compatível com {hub.exam.shortName}
                </p>
                <div className="moy-csa-choice-row">
                  {hub.exam.roles.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className="moy-csa-choice"
                      aria-pressed={hub.role.id === r.id}
                      onClick={() => hub.setRoleId(r.id)}
                    >
                      <span className="moy-csa-choice-t">{r.name}</span>
                      <span className="moy-csa-choice-s">{r.level}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                <button
                  type="button"
                  className="moy-csa-cta"
                  data-testid="csa-confirm-setup"
                  onClick={hub.confirmSetup}
                >
                  <span>Montar meu plano ({formatMinutesLabel(hub.totalMinutes)})</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {hub.uiStatus === "ready" && hub.view === "session" && (
            <div className="moy-csa-panel-pad">
              <div className="moy-csa-session-grid">
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <p className="moy-csa-eyebrow">
                    {hub.currentActivity.discipline} · {hub.currentActivity.minutes} min
                  </p>
                  <h2 className="moy-csa-topic">{hub.currentActivity.topic}</h2>
                  <p className="moy-csa-why">{hub.currentActivity.guidance}</p>

                  <ul className="moy-csa-checklist">
                    {CLEAN_SLATE_STEPS.map((st) => {
                      const done = hub.doneStepIds.includes(st.id);
                      return (
                        <li key={st.id}>
                          <label className="moy-csa-check-item">
                            <input
                              type="checkbox"
                              checked={done}
                              data-step-id={st.id}
                              onChange={() => hub.toggleStep(st.id)}
                            />
                            <span>
                              <strong>
                                {st.order} · {st.title}
                              </strong>
                              <br />
                              <span style={{ fontSize: "0.875rem", opacity: 0.8 }}>
                                {st.detail}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <aside className="moy-csa-timer-box" aria-label="Cronômetro da sessão">
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.75rem",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "#EA731A",
                    }}
                  >
                    Modo concentração
                  </p>
                  <div
                    className="moy-csa-clock"
                    role="timer"
                    data-testid="csa-timer"
                  >
                    {formatClockMMSS(hub.remainingSec)}
                  </div>
                  <button
                    type="button"
                    className="moy-csa-secondary-btn"
                    onClick={() => hub.setRunning((r) => !r)}
                  >
                    {hub.running ? <Pause size={16} /> : <Play size={16} />}
                    <span>{hub.running ? "Pausar" : "Continuar"}</span>
                  </button>
                  <button
                    type="button"
                    className="moy-csa-cta"
                    data-testid="csa-interrupt"
                    onClick={hub.interruptSession}
                  >
                    Interromper e voltar depois
                  </button>
                </aside>
              </div>
            </div>
          )}
        </section>

        {/* Rodapé discreto + estados de sistema verificáveis */}
        <footer className="moy-csa-footer">
          <span>
            Clean Slate Proposta A · Dados ilustrativos · Persistência local na sessão
            do navegador
          </span>
          <div className="moy-csa-lab-pills" role="group" aria-label="Estados de sistema">
            {(["ready", "loading", "empty", "error"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className="moy-csa-lab-chip"
                aria-pressed={hub.uiStatus === st}
                onClick={() => hub.setUiStatus(st)}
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
        </footer>
      </main>
    </div>
  );
}
