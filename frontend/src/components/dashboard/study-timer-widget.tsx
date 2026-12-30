"use client";

import { useEffect, useState } from "react";
import { Flame, Pause, Play, RotateCcw, Timer } from "lucide-react";

type TimerMode = "pomodoro" | "deep" | "free";

const MODE_SECONDS: Record<TimerMode, number> = {
  pomodoro: 25 * 60,
  deep: 50 * 60,
  free: 0,
};

export function StudyTimerWidget() {
  const [mode, setMode] = useState<TimerMode>("pomodoro");
  const [seconds, setSeconds] = useState<number>(MODE_SECONDS.pomodoro);
  const [running, setRunning] = useState(false);
  const [todayMinutes, setTodayMinutes] = useState(0);

  const todayKey = () => `olivio-focus-min-${new Date().toISOString().slice(0, 10)}`;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = Number(localStorage.getItem(todayKey()) || "0");
      if (!Number.isNaN(saved)) setTodayMinutes(saved);
    }
  }, []);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setSeconds((prev) => {
        if (mode === "free") {
          if ((prev + 1) % 60 === 0) {
            setTodayMinutes((m) => {
              const next = m + 1;
              try {
                localStorage.setItem(todayKey(), String(next));
              } catch {}
              return next;
            });
          }
          return prev + 1;
        }
        if (prev <= 1) {
          setRunning(false);
          const earned = Math.round(MODE_SECONDS[mode] / 60);
          setTodayMinutes((m) => {
            const next = m + earned;
            try {
              localStorage.setItem(todayKey(), String(next));
            } catch {}
            return next;
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, mode]);

  const switchMode = (nextMode: TimerMode) => {
    setRunning(false);
    setMode(nextMode);
    setSeconds(MODE_SECONDS[nextMode]);
  };

  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  return (
    <div className="card bg-navy text-cream border border-white border-opacity-10 rounded-4 p-4 shadow-sm h-100 d-flex flex-column justify-content-between">
      <div>
        <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
          <div>
            <h3 className="h6 fw-extrabold text-white mb-0 d-flex align-items-center gap-2">
              <Timer className="w-4 h-4" />
              Cronômetro de Estudo Focado
            </h3>
            <small className="text-cream opacity-75" style={{ fontSize: "11px" }}>
              Registre blocos sem distração
            </small>
          </div>
          <span className="badge rounded-pill bg-white bg-opacity-10 text-white border border-white border-opacity-25 d-inline-flex align-items-center gap-1">
            <Flame className="w-3 h-3 text-white" />
            Hoje: {todayMinutes} min
          </span>
        </div>

        <div className="d-flex flex-wrap gap-1.5 mb-3">
          {[
            { id: "pomodoro", label: "Pomodoro 25m" },
            { id: "deep", label: "Intenso 50m" },
            { id: "free", label: "Livre" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => switchMode(m.id as TimerMode)}
              className={`btn btn-sm rounded-pill px-2.5 fw-bold ${
                mode === m.id
                  ? "btn-primary text-white"
                  : "btn-outline-light border-secondary text-cream opacity-75"
              }`}
              style={{ fontSize: "11px" }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="text-center my-2">
        <div className="display-5 fw-extrabold text-cream font-monospace tracking-wider">
          {mins}:{secs}
        </div>
      </div>

      <div className="d-flex align-items-center justify-content-center gap-2 mt-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="btn btn-primary text-white fw-extrabold px-4 d-inline-flex align-items-center gap-2"
        >
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{running ? "Pausar" : "Iniciar Sessão"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSeconds(MODE_SECONDS[mode]);
          }}
          className="btn btn-outline-light border-[#082446]/12 text-cream"
          title="Reiniciar cronômetro"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
