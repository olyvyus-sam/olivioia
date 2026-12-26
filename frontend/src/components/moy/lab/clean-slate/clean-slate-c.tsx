"use client";

import React from "react";
import { ArrowRight, Check, Pause, Play, RotateCcw } from "lucide-react";
import {
  CLEAN_SLATE_EXAMS,
  CLEAN_SLATE_STEPS,
  DAILY_PLAN_TIME_OPTIONS,
  formatClockMMSS,
  formatMinutesLabel,
  getNextStepTitle,
  useCleanSlateStudyHub,
} from "./clean-slate-engine";
import "./clean-slate-c.css";

export function MoyCleanSlateC() {
  const hub = useCleanSlateStudyHub("proposal_c");

  return (
    <div className="moy-csc-root" data-proposal="clean-slate-c" data-view={hub.view}>
      {/* Cabeçalho oficial MOY em Marfim #F4F1E8 */}
      <header className="moy-csc-header">
        <div className="moy-csc-wrap moy-csc-header-row">
          <picture>
            <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
            <img
              src="/brand/moy/moy-header.png"
              alt="MOY — Central de Estudos"
              className="moy-csc-brand-img"
              width={168}
              height={52}
            />
          </picture>

          <nav className="moy-csc-nav" aria-label="Navegação da Central de Estudos">
            <button
              type="button"
              className="moy-csc-nav-btn"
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
              className="moy-csc-nav-btn"
              aria-current={hub.view === "session" ? "page" : undefined}
              onClick={hub.startOrResume}
            >
              Sessão
            </button>
            <button
              type="button"
              className="moy-csc-nav-btn"
              aria-current={hub.view === "setup" ? "page" : undefined}
              onClick={() => {
                hub.setUiStatus("ready");
                hub.setView("setup");
              }}
            >
              Configurar
            </button>
          </nav>
        </div>
      </header>

      <main className="moy-csc-wrap moy-csc-main">
        <section className="moy-csc-split" aria-label="Central de Estudos MOY">
          {/* Lado Esquerdo: Narrativa Editorial Viva & Ritmo */}
          <div className="moy-csc-left">
            <p className="moy-csc-eyebrow">Central de Estudos · Exemplo ilustrativo</p>

            <h1 className="moy-csc-h1">
              {hub.view === "setup" ? (
                <>
                  Seu concurso. <em>Seu plano vivo.</em>
                </>
              ) : hub.view === "session" ? (
                <>
                  Sessão ativa em <em>{hub.currentActivity.discipline}.</em>
                </>
              ) : hub.isPaused ? (
                <>
                  Retome de <em>onde parou.</em>
                </>
              ) : (
                <>
                  Comece por <em>{hub.currentActivity.discipline}.</em>
                </>
              )}
            </h1>

            <p className="moy-csc-lead">
              {hub.view === "setup"
                ? "Escolha seu concurso e o cargo compatível ao lado. A MOY recalcula automaticamente a sequência de estudo para o seu tempo de hoje."
                : hub.view === "session"
                ? hub.currentActivity.guidance
                : hub.currentActivity.whyNow}
            </p>

            <div className="moy-csc-exam-card">
              <div>
                <p className="moy-csc-exam-name">{hub.exam.name}</p>
                <p className="moy-csc-exam-role">{hub.role.name}</p>
              </div>
              <button
                type="button"
                className="moy-csc-link-btn"
                onClick={() => {
                  hub.setUiStatus("ready");
                  hub.setView("setup");
                }}
              >
                Alterar
              </button>
            </div>

            {hub.view !== "session" && (
              <div>
                <p
                  style={{
                    fontFamily: "var(--cs-display)",
                    fontSize: "0.8125rem",
                    fontWeight: 800,
                    color: "var(--cs-navy-68)",
                    margin: "0 0 8px 0",
                  }}
                >
                  Quanto tempo você tem hoje?
                </p>
                <div className="moy-csc-time-grid" role="group" aria-label="Tempo disponível">
                  {DAILY_PLAN_TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.minutes}
                      type="button"
                      className="moy-csc-time-btn"
                      aria-pressed={hub.duration === opt.minutes}
                      onClick={() => hub.setDuration(opt.minutes)}
                    >
                      {hub.duration === opt.minutes && <Check size={14} aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Lado Direito: Bandeja Editorial Marfim + Instrumento Vivo Branco */}
          <div className="moy-csc-tray">
            <div className="moy-csc-instrument">
              {hub.uiStatus !== "ready" ? (
                <>
                  <h2 className="moy-csc-inst-title">
                    {hub.uiStatus === "loading"
                      ? "Preparando seu plano..."
                      : hub.uiStatus === "empty"
                      ? "Nenhum plano montado ainda"
                      : "Falha ilustrativa ao atualizar"}
                  </h2>
                  <p className="moy-csc-now-sub">
                    {hub.uiStatus === "loading"
                      ? `Organizando blocos para ${formatMinutesLabel(hub.totalMinutes)}.`
                      : hub.uiStatus === "empty"
                      ? "Selecione concurso, cargo e tempo para visualizar suas atividades."
                      : "Estado de erro demonstrativo. Seu progresso salvo segue intacto."}
                  </p>
                  <button
                    type="button"
                    className="moy-csc-cta"
                    onClick={() => {
                      hub.setUiStatus("ready");
                      if (hub.uiStatus === "empty") hub.setView("setup");
                    }}
                  >
                    <RotateCcw size={18} aria-hidden="true" />
                    <span>
                      {hub.uiStatus === "empty" ? "Configurar agora" : "Restaurar plano"}
                    </span>
                  </button>
                </>
              ) : hub.view === "today" ? (
                <>
                  <div className="moy-csc-inst-head">
                    <h2 className="moy-csc-inst-title">Meu plano de hoje</h2>
                    <span className="moy-csc-badge">
                      {formatMinutesLabel(hub.totalMinutes)} · {hub.activities.length}{" "}
                      blocos
                    </span>
                  </div>

                  {/* Barra proporcional assinatura MOY */}
                  <div className="moy-csc-bar" aria-hidden="true">
                    {hub.activities.map((a) => (
                      <div
                        key={a.id}
                        className="moy-csc-bar-seg"
                        style={{ flexGrow: a.minutes }}
                        data-active={a.id === hub.currentActivity.id ? "true" : "false"}
                      />
                    ))}
                  </div>

                  {/* Atividade em foco agora */}
                  <div className="moy-csc-now-box">
                    <div className="moy-csc-now-top">
                      <span>
                        {hub.isPaused
                          ? `Retomada · ${hub.currentActivity.discipline}`
                          : `Agora · ${hub.currentActivity.discipline}`}
                      </span>
                      <span style={{ color: "var(--cs-navy)" }}>
                        {hub.isPaused && hub.savedSession
                          ? `${formatClockMMSS(hub.savedSession.remainingSec)} restantes`
                          : `${hub.currentActivity.minutes} min`}
                      </span>
                    </div>
                    <h3 className="moy-csc-now-topic" data-testid="csc-topic">
                      {hub.currentActivity.topic}
                    </h3>
                    <p className="moy-csc-now-sub">
                      {hub.isPaused && hub.savedSession
                        ? `Próximo passo: ${getNextStepTitle(hub.savedSession.doneStepIds)}`
                        : hub.currentActivity.format}
                    </p>
                  </div>

                  {/* Próximos blocos (sem repetir o atual) */}
                  <ul className="moy-csc-queue">
                    {hub.upcomingActivities.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="moy-csc-queue-btn"
                          onClick={() => hub.setFocusedId(item.id)}
                        >
                          <span>
                            <span
                              style={{
                                display: "block",
                                fontSize: "0.75rem",
                                fontWeight: 700,
                                color: "var(--cs-navy-68)",
                              }}
                            >
                              {item.order} · {item.discipline}
                            </span>
                            <strong style={{ fontFamily: "var(--cs-display)" }}>
                              {item.topic}
                            </strong>
                          </span>
                          <strong style={{ fontFamily: "var(--cs-display)", whiteSpace: "nowrap" }}>
                            {item.minutes} min
                          </strong>
                        </button>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className="moy-csc-cta"
                    data-testid="csc-primary-cta"
                    onClick={hub.startOrResume}
                  >
                    <Play size={18} aria-hidden="true" />
                    <span>{hub.isPaused ? "Retomar estudo" : "Iniciar estudo"}</span>
                  </button>
                </>
              ) : hub.view === "setup" ? (
                <>
                  <h2 className="moy-csc-inst-title">Escolha concurso e cargo</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {CLEAN_SLATE_EXAMS.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        className="moy-csc-queue-btn"
                        style={{
                          backgroundColor:
                            hub.exam.id === ex.id ? "var(--cs-navy)" : "var(--cs-ivory)",
                          color: hub.exam.id === ex.id ? "#FFFFFF" : "var(--cs-navy)",
                        }}
                        aria-pressed={hub.exam.id === ex.id}
                        onClick={() => hub.selectExam(ex.id)}
                      >
                        <strong>{ex.name}</strong>
                        <span style={{ fontSize: "0.8125rem", opacity: 0.85 }}>{ex.area}</span>
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {hub.exam.roles.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className="moy-csc-queue-btn"
                        style={{
                          backgroundColor:
                            hub.role.id === r.id ? "var(--cs-navy)" : "var(--cs-white)",
                          color: hub.role.id === r.id ? "#FFFFFF" : "var(--cs-navy)",
                        }}
                        aria-pressed={hub.role.id === r.id}
                        onClick={() => hub.setRoleId(r.id)}
                      >
                        <strong>{r.name}</strong>
                        <span style={{ fontSize: "0.8125rem", opacity: 0.85 }}>{r.level}</span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="moy-csc-cta"
                    data-testid="csc-confirm-setup"
                    onClick={hub.confirmSetup}
                  >
                    <span>Montar meu plano ({formatMinutesLabel(hub.totalMinutes)})</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </>
              ) : (
                <>
                  <div className="moy-csc-inst-head">
                    <h2 className="moy-csc-inst-title">{hub.currentActivity.topic}</h2>
                    <div className="moy-csc-clock" role="timer" data-testid="csc-timer">
                      {formatClockMMSS(hub.remainingSec)}
                    </div>
                  </div>

                  <ul className="moy-csc-checklist">
                    {CLEAN_SLATE_STEPS.map((st) => (
                      <li key={st.id}>
                        <label className="moy-csc-check-row">
                          <input
                            type="checkbox"
                            checked={hub.doneStepIds.includes(st.id)}
                            data-step-id={st.id}
                            onChange={() => hub.toggleStep(st.id)}
                          />
                          <span>
                            <strong>
                              {st.order} · {st.title}
                            </strong>
                            <br />
                            <span style={{ fontSize: "0.8125rem", color: "var(--cs-navy-68)" }}>
                              {st.detail}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <button
                      type="button"
                      className="moy-csc-secondary"
                      onClick={() => hub.setRunning((r) => !r)}
                    >
                      {hub.running ? "Pausar cronômetro" : "Continuar cronômetro"}
                    </button>
                    <button
                      type="button"
                      className="moy-csc-cta"
                      data-testid="csc-interrupt"
                      onClick={hub.interruptSession}
                    >
                      <span>Interromper e voltar depois</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        <footer className="moy-csc-footer">
          <span>
            Clean Slate Proposta C · Dados ilustrativos · Persistência local na sessão
            do navegador
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {(["ready", "loading", "empty", "error"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className="moy-csc-chip"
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
