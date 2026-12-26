"use client";

import React, { useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronUp, Pause, Play, RotateCcw } from "lucide-react";
import {
  CLEAN_SLATE_EXAMS,
  CLEAN_SLATE_STEPS,
  DAILY_PLAN_TIME_OPTIONS,
  formatClockMMSS,
  formatMinutesLabel,
  getNextStepTitle,
  useCleanSlateStudyHub,
} from "./clean-slate-engine";
import "./clean-slate-b.css";

function formatPlannedDuration(minutes: number): string {
  if (minutes === 30) return "30 min planejados";
  if (minutes === 60) return "1 hora planejada";
  return `${formatMinutesLabel(minutes)} planejadas`;
}

export function MoyCleanSlateB() {
  const hub = useCleanSlateStudyHub("proposal_b");
  const [mobileTimeOpen, setMobileTimeOpen] = useState(false);
  const [labStatesOpen, setLabStatesOpen] = useState(false);
  const adjustTimeBtnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div className="moy-csb-root" data-proposal="clean-slate-b" data-view={hub.view}>
      {/* Cabeçalho oficial MOY em Marfim #F4F1E8 */}
      <header className="moy-csb-header">
        <div className="moy-csb-wrap moy-csb-header-inner">
          <picture>
            <source srcSet="/brand/moy/moy-header.webp" type="image/webp" />
            <img
              src="/brand/moy/moy-header.png"
              alt="MOY — Central de Estudos"
              className="moy-csb-brand-img"
              width={168}
              height={52}
            />
          </picture>

          <nav className="moy-csb-routine-bar" aria-label="Navegação da Central de Estudos">
            <button
              type="button"
              className="moy-csb-tab"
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
              className="moy-csb-tab"
              aria-current={hub.view === "session" ? "page" : undefined}
              onClick={hub.startOrResume}
            >
              Sessão ativa
            </button>
            <button
              type="button"
              className="moy-csb-tab"
              aria-current={hub.view === "setup" ? "page" : undefined}
              onClick={() => {
                hub.setUiStatus("ready");
                hub.setView("setup");
              }}
            >
              Concurso e cargo
            </button>
          </nav>
        </div>
      </header>

      <main className="moy-csb-wrap moy-csb-main">
        {/* Faixa de contexto e ajuste rápido de tempo */}
        <div className="moy-csb-top-meta">
          <div>
            <p className="moy-csb-eyebrow">
              {hub.exam.shortName} · {hub.role.name}
            </p>
          </div>

          {hub.view !== "session" && (
            <>
              <div className="moy-csb-mobile-time-row">
                <span className="moy-csb-planned-text" data-testid="csb-planned-text">
                  {formatPlannedDuration(hub.totalMinutes)}
                </span>
                <button
                  ref={adjustTimeBtnRef}
                  type="button"
                  className="moy-csb-adjust-btn"
                  data-testid="csb-adjust-time-btn"
                  aria-expanded={mobileTimeOpen}
                  aria-controls="moy-csb-time-selector"
                  onClick={() => setMobileTimeOpen((prev) => !prev)}
                >
                  <span>Ajustar tempo</span>
                  {mobileTimeOpen ? (
                    <ChevronUp size={15} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={15} aria-hidden="true" />
                  )}
                </button>
              </div>

              <div
                id="moy-csb-time-selector"
                className="moy-csb-time-strip"
                data-mobile-open={mobileTimeOpen ? "true" : "false"}
                role="group"
                aria-label="Tempo disponível hoje"
              >
                {DAILY_PLAN_TIME_OPTIONS.map((opt) => (
                  <button
                    key={opt.minutes}
                    type="button"
                    className="moy-csb-time-pill"
                    aria-pressed={hub.duration === opt.minutes}
                    onClick={() => {
                      hub.setDuration(opt.minutes);
                      if (mobileTimeOpen) {
                        setMobileTimeOpen(false);
                        window.requestAnimationFrame(() => {
                          adjustTimeBtnRef.current?.focus();
                        });
                      }
                    }}
                  >
                    {hub.duration === opt.minutes && <Check size={14} aria-hidden="true" />}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Estados de sistema (Carregando / Vazio / Erro) */}
        {hub.uiStatus !== "ready" ? (
          <section className="moy-csb-act1" aria-live="polite">
            <div>
              <p className="moy-csb-act1-eyebrow">
                {hub.uiStatus === "loading"
                  ? "Organizando seu ritmo"
                  : hub.uiStatus === "empty"
                  ? "Nenhum plano configurado"
                  : "Atenção"}
              </p>
              <h1 className="moy-csb-h1">
                {hub.uiStatus === "loading"
                  ? "Ajustando suas atividades de hoje..."
                  : hub.uiStatus === "empty"
                  ? "Escolha seu concurso para começar."
                  : "Não foi possível exibir o plano ilustrativo."}
              </h1>
              <p className="moy-csb-act1-why">
                {hub.uiStatus === "loading"
                  ? `Recalculando blocos para ${formatMinutesLabel(hub.totalMinutes)}.`
                  : hub.uiStatus === "empty"
                  ? "Defina concurso, cargo e tempo disponível para receber sua trilha diária."
                  : "Estado de erro demonstrativo. Seu progresso salvo permanece protegido."}
              </p>
            </div>
            <div className="moy-csb-act1-side">
              <button
                type="button"
                className="moy-csb-cta"
                onClick={() => {
                  hub.setUiStatus("ready");
                  if (hub.uiStatus === "empty") hub.setView("setup");
                }}
              >
                <RotateCcw size={18} aria-hidden="true" />
                <span>
                  {hub.uiStatus === "empty" ? "Configurar agora" : "Voltar ao plano"}
                </span>
              </button>
            </div>
          </section>
        ) : hub.view === "today" ? (
          <>
            {/* ATO 1 — Mesa de Comando em Azul-Marinho #082446 */}
            <section className="moy-csb-act1" aria-label="Atividade em foco agora">
              <div>
                <p className="moy-csb-act1-eyebrow">
                  {hub.isPaused
                    ? `Retomada · Etapa ${hub.currentActivity.order} de 0${hub.activities.length}`
                    : `Estudar agora · Etapa ${hub.currentActivity.order} de 0${hub.activities.length}`}
                </p>
                <h1 className="moy-csb-h1" data-testid="csb-topic">
                  {hub.currentActivity.topic}{" "}
                  <em>· {hub.currentActivity.discipline}.</em>
                </h1>
                <p className="moy-csb-act1-why">{hub.currentActivity.whyNow}</p>
              </div>

              <div className="moy-csb-act1-side">
                <div className="moy-csb-metric-big" data-testid="csb-metric">
                  {hub.isPaused && hub.savedSession
                    ? formatClockMMSS(hub.savedSession.remainingSec)
                    : `${hub.currentActivity.minutes} min`}
                </div>
                <p className="moy-csb-metric-sub">
                  {hub.isPaused && hub.savedSession
                    ? `Próximo passo: ${getNextStepTitle(hub.savedSession.doneStepIds)}`
                    : `${hub.currentActivity.format} · Total do dia: ${formatMinutesLabel(hub.totalMinutes)}`}
                </p>
                <button
                  type="button"
                  className="moy-csb-cta"
                  data-testid="csb-primary-cta"
                  onClick={hub.startOrResume}
                >
                  <Play size={18} aria-hidden="true" />
                  <span>{hub.isPaused ? "Retomar estudo" : "Iniciar estudo"}</span>
                </button>
              </div>
            </section>

            {/* ATO 2 — Trilha Clara em Marfim #F4F1E8 (sem repetir a atividade atual) */}
            <section className="moy-csb-act2" aria-label="Próximas atividades do plano">
              <div className="moy-csb-act2-head">
                <h2 className="moy-csb-act2-title">Na sequência do seu dia</h2>
                <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--cs-navy-68)" }}>
                  {hub.upcomingActivities.length}{" "}
                  {hub.upcomingActivities.length === 1 ? "bloco restante" : "blocos restantes"}
                </span>
              </div>

              <div className="moy-csb-track-grid">
                {hub.upcomingActivities.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="moy-csb-track-card"
                    onClick={() => hub.setFocusedId(item.id)}
                  >
                    <span className="moy-csb-track-top">
                      <span>
                        {item.order} · {item.discipline}
                      </span>
                      <span style={{ color: "var(--cs-navy)" }}>{item.minutes} min</span>
                    </span>
                    <span className="moy-csb-track-topic">{item.topic}</span>
                    <span className="moy-csb-track-format">{item.format}</span>
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : hub.view === "setup" ? (
          <section className="moy-csb-act2" aria-label="Configuração do concurso e cargo">
            <h1
              style={{
                fontFamily: "var(--cs-display)",
                fontSize: "clamp(1.75rem, 3vw, 2.5rem)",
                fontWeight: 800,
                margin: 0,
              }}
            >
              Defina seu concurso e cargo
            </h1>

            <div className="moy-csb-choice-grid">
              {CLEAN_SLATE_EXAMS.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  className="moy-csb-choice"
                  aria-pressed={hub.exam.id === ex.id}
                  onClick={() => hub.selectExam(ex.id)}
                >
                  <strong style={{ fontFamily: "var(--cs-display)" }}>{ex.name}</strong>
                  <span style={{ fontSize: "0.8125rem", opacity: 0.8 }}>{ex.area}</span>
                </button>
              ))}
            </div>

            <div className="moy-csb-choice-grid">
              {hub.exam.roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="moy-csb-choice"
                  aria-pressed={hub.role.id === r.id}
                  onClick={() => hub.setRoleId(r.id)}
                >
                  <strong style={{ fontFamily: "var(--cs-display)" }}>{r.name}</strong>
                  <span style={{ fontSize: "0.8125rem", opacity: 0.8 }}>{r.level}</span>
                </button>
              ))}
            </div>

            <div style={{ maxWidth: 340 }}>
              <button
                type="button"
                className="moy-csb-cta"
                data-testid="csb-confirm-setup"
                onClick={hub.confirmSetup}
              >
                <span>Montar meu plano ({formatMinutesLabel(hub.totalMinutes)})</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Sessão Ativa: Barra superior azul-marinho com cronômetro + Checklist confortável em Marfim */}
            <section className="moy-csb-act1" aria-label="Cronômetro da sessão ativa">
              <div>
                <p className="moy-csb-act1-eyebrow">
                  Sessão em andamento · {hub.currentActivity.discipline}
                </p>
                <h1 className="moy-csb-h1">{hub.currentActivity.topic}</h1>
                <p className="moy-csb-act1-why">{hub.currentActivity.guidance}</p>
              </div>
              <div className="moy-csb-act1-side">
                <div className="moy-csb-metric-big" role="timer" data-testid="csb-timer">
                  {formatClockMMSS(hub.remainingSec)}
                </div>
                <button
                  type="button"
                  className="moy-csb-ghost-btn"
                  onClick={() => hub.setRunning((r) => !r)}
                >
                  {hub.running ? <Pause size={16} /> : <Play size={16} />}
                  <span>{hub.running ? "Pausar cronômetro" : "Continuar cronômetro"}</span>
                </button>
                <button
                  type="button"
                  className="moy-csb-cta"
                  data-testid="csb-interrupt"
                  onClick={hub.interruptSession}
                >
                  Interromper e voltar depois
                </button>
              </div>
            </section>

            <section className="moy-csb-act2" aria-label="Passos da sessão">
              <h2 className="moy-csb-act2-title">Checklist desta sessão</h2>
              <ul className="moy-csb-checklist">
                {CLEAN_SLATE_STEPS.map((st) => (
                  <li key={st.id}>
                    <label className="moy-csb-check-row">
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
                        <span style={{ fontSize: "0.875rem", color: "var(--cs-navy-68)" }}>
                          {st.detail}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        <footer className="moy-csb-footer">
          <div className="moy-csb-footer-top">
            <span>
              Central de Estudos MOY · Dados ilustrativos · Persistência local na
              sessão do navegador
            </span>
            <button
              type="button"
              className="moy-csb-lab-toggle"
              data-testid="csb-lab-states-toggle"
              aria-expanded={labStatesOpen}
              aria-controls="moy-csb-lab-states"
              onClick={() => setLabStatesOpen((prev) => !prev)}
            >
              <span>Ver estados do protótipo</span>
              {labStatesOpen ? (
                <ChevronUp size={14} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} aria-hidden="true" />
              )}
            </button>
          </div>

          {labStatesOpen && (
            <div
              id="moy-csb-lab-states"
              className="moy-csb-lab-drawer"
              role="region"
              aria-label="Simuladores de estado do protótipo"
            >
              <span style={{ fontWeight: 700, color: "var(--cs-navy)" }}>
                Simular estado:
              </span>
              {(["ready", "loading", "empty", "error"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  className="moy-csb-chip"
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
          )}
        </footer>
      </main>
    </div>
  );
}
