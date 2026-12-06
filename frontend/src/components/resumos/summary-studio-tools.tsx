"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Headphones,
  Loader2,
  Network,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

interface MindMapBranch {
  id: string;
  title: string;
  items: string[];
}

function parseMarkdownToMindMap(title: string, markdown: string): MindMapBranch[] {
  const normalized = (markdown || "")
    .replace(/\s+(#{1,3}\s)/g, "\n\n$1")
    .replace(/\s+(-\s+\*\*)/g, "\n$1");

  const lines = normalized
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const branches: MindMapBranch[] = [];
  let current: MindMapBranch | null = null;

  for (const line of lines) {
    if (/^#{1,3}\s+/.test(line)) {
      const heading = line.replace(/^#{1,3}\s+/, "").replace(/\*\*/g, "").trim();
      current = { id: `b-${branches.length}`, title: heading, items: [] };
      branches.push(current);
    } else {
      if (!current) {
        current = { id: "b-0", title: title || "Pontos Principais", items: [] };
        branches.push(current);
      }
      const cleaned = line
        .replace(/^[-*•]\s+/, "")
        .replace(/^\d+\.\s+/, "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .trim();
      if (cleaned && !/^[:\-\|\s]+$/.test(cleaned)) {
        current.items.push(cleaned);
      }
    }
  }

  return branches.filter((b) => b.title || b.items.length > 0);
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function AudioSummaryPlayer({
  title,
  markdown,
}: {
  title: string;
  markdown: string;
}) {
  const [voice, setVoice] = useState<"thalita" | "antonio">("thalita");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loadedVoice, setLoadedVoice] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState(1.25);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Detecta voz padrão personalizada do usuário (Homem -> Thalita, Mulher -> Antônio)
  useEffect(() => {
    fetchApi<{ voice: "thalita" | "antonio" }>("/audio/default-voice")
      .then((res) => {
        if (res?.voice === "thalita" || res?.voice === "antonio") {
          setVoice(res.voice);
        }
      })
      .catch(() => {});
  }, []);

  // Limpa Blob URL ao desmontar
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      (audioRef.current as any).preservesPitch = true;
    }
  }, [rate, audioUrl]);

  const loadAndPlay = async (targetVoice: "thalita" | "antonio") => {
    setErrorMsg(null);
    setLoadingAudio(true);
    try {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("concurso_token") : null;
      const res = await fetch("/api/v1/audio/synthesize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title,
          markdown,
          voice: targetVoice,
        }),
      });
      if (!res.ok) {
        throw new Error("Não foi possível preparar o áudio agora.");
      }
      const blob = await res.blob();
      const nextUrl = URL.createObjectURL(blob);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(nextUrl);
      setLoadedVoice(targetVoice);
      setCurrentTime(0);
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.playbackRate = rate;
          audioRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err: any) {
      setErrorMsg(err?.message || "Erro ao gerar áudio.");
    } finally {
      setLoadingAudio(false);
    }
  };

  const handlePlayPause = async () => {
    if (loadingAudio) return;
    if (!audioUrl || loadedVoice !== voice) {
      await loadAndPlay(voice);
      return;
    }
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.playbackRate = rate;
      audioRef.current.play().catch(() => {});
    }
  };

  const handleVoiceChange = async (nextVoice: "thalita" | "antonio") => {
    setVoice(nextVoice);
    if (isPlaying || audioUrl) {
      if (audioRef.current) audioRef.current.pause();
      await loadAndPlay(nextVoice);
    }
  };

  const seekBy = (delta: number) => {
    if (!audioRef.current) return;
    const next = Math.max(0, Math.min(duration || 0, audioRef.current.currentTime + delta));
    audioRef.current.currentTime = next;
    setCurrentTime(next);
  };

  return (
    <div className="card bg-navy text-cream border border-gold rounded-4 p-3 shadow-sm">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-flex align-items-center gap-2 min-w-0">
          <div
            className="rounded-3 bg-forest border border-gold text-gold d-flex align-items-center justify-content-center flex-shrink-0"
            style={{ width: "38px", height: "38px" }}
          >
            <Headphones className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="small fw-extrabold text-gold d-flex align-items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Áudio-Resumo Inteligente</span>
            </div>
            <div className="text-cream opacity-75 text-truncate" style={{ fontSize: "11px" }}>
              {loadingAudio
                ? `Preparando narração natural com ${voice === "thalita" ? "Thalita" : "Antônio"}...`
                : `Voz brasileira natural • ${voice === "thalita" ? "Thalita" : "Antônio"}`}
            </div>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-1.5">
          {/* Seletor de Voz */}
          <div className="btn-group btn-group-sm" role="group" aria-label="Escolher voz">
            <button
              type="button"
              disabled={loadingAudio}
              onClick={() => handleVoiceChange("thalita")}
              className={`btn fw-bold ${
                voice === "thalita" ? "btn-gold text-navy" : "btn-outline-light border-gold text-cream"
              }`}
              style={{ fontSize: "11px" }}
            >
              Thalita
            </button>
            <button
              type="button"
              disabled={loadingAudio}
              onClick={() => handleVoiceChange("antonio")}
              className={`btn fw-bold ${
                voice === "antonio" ? "btn-gold text-navy" : "btn-outline-light border-gold text-cream"
              }`}
              style={{ fontSize: "11px" }}
            >
              Antônio
            </button>
          </div>

          <button
            type="button"
            disabled={loadingAudio}
            onClick={handlePlayPause}
            className="btn btn-sm btn-emerald fw-extrabold d-inline-flex align-items-center gap-1 px-3"
          >
            {loadingAudio ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{loadingAudio ? "Gerando..." : isPlaying ? "Pausar" : "Ouvir Resumo"}</span>
          </button>

          {audioUrl && (
            <>
              <button
                type="button"
                onClick={() => seekBy(-15)}
                title="Voltar 15 segundos"
                className="btn btn-sm btn-outline-light border-secondary text-cream px-2"
                style={{ fontSize: "11px" }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => seekBy(15)}
                title="Avançar 15 segundos"
                className="btn btn-sm btn-outline-light border-secondary text-cream px-2"
                style={{ fontSize: "11px" }}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <select
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            aria-label="Velocidade do áudio"
            className="form-select form-select-sm bg-navy-deep text-gold border-gold fw-bold"
            style={{ width: "78px" }}
          >
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
            <option value={1.75}>1.75x</option>
            <option value={2}>2.0x</option>
          </select>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-2 small text-warning fw-semibold">{errorMsg}</div>
      )}

      {audioUrl && (
        <div className="mt-2.5 d-flex align-items-center gap-2">
          <span className="font-monospace text-gold-light" style={{ fontSize: "11px", minWidth: "38px" }}>
            {formatClock(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = val;
              setCurrentTime(val);
            }}
            className="form-range flex-grow-1 mb-0"
          />
          <span className="font-monospace text-cream opacity-75" style={{ fontSize: "11px", minWidth: "38px" }}>
            {formatClock(duration)}
          </span>
        </div>
      )}

      <audio
        ref={audioRef}
        src={audioUrl || undefined}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        className="d-none"
      />
    </div>
  );
}

export function InteractiveMindMap({
  title,
  markdown,
}: {
  title: string;
  markdown: string;
}) {
  const branches = useMemo(() => parseMarkdownToMindMap(title, markdown), [title, markdown]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const initial: Record<string, boolean> = {};
    branches.forEach((b) => {
      initial[b.id] = true;
    });
    setExpanded(initial);
  }, [branches]);

  const toggleAll = (open: boolean) => {
    const next: Record<string, boolean> = {};
    branches.forEach((b) => {
      next[b.id] = open;
    });
    setExpanded(next);
  };

  const palette = [
    "border-gold bg-navy text-cream",
    "border-success bg-forest text-cream",
    "border-gold bg-navy-deep text-cream",
  ];

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-2 border-bottom">
        <div className="d-inline-flex align-items-center gap-2 px-4 py-2 rounded-pill bg-navy text-gold border-2 border-gold fw-extrabold shadow-sm">
          <Network className="w-4 h-4" />
          <span>{title}</span>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            onClick={() => toggleAll(true)}
            className="btn btn-sm btn-outline-secondary"
          >
            Expandir Tudo
          </button>
          <button
            type="button"
            onClick={() => toggleAll(false)}
            className="btn btn-sm btn-outline-secondary"
          >
            Recolher Tudo
          </button>
        </div>
      </div>

      <div className="row g-3">
        {branches.map((branch, idx) => {
          const isOpen = expanded[branch.id] ?? true;
          const headerClass = palette[idx % palette.length];
          return (
            <div className="col-12 col-md-6" key={branch.id}>
              <div className="card border border-gold rounded-4 overflow-hidden shadow-sm h-100 bg-white">
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => ({ ...prev, [branch.id]: !isOpen }))
                  }
                  className={`w-100 text-start px-3 py-2.5 border-0 d-flex align-items-center justify-content-between fw-extrabold small ${headerClass}`}
                >
                  <span className="d-flex align-items-center gap-2">
                    <span className="badge rounded-pill bg-gold text-navy">{idx + 1}</span>
                    <span>{branch.title}</span>
                  </span>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-gold flex-shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gold flex-shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="p-3 bg-cream flex-grow-1">
                    {branch.items.length === 0 ? (
                      <div className="small text-secondary fst-italic">Tópico principal</div>
                    ) : (
                      <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                        {branch.items.slice(0, 12).map((item, i) => (
                          <li
                            key={i}
                            className="p-2 px-2.5 rounded-3 bg-white border border-secondary border-opacity-25 small text-charcoal d-flex align-items-start gap-2 olivio-reading-text"
                            style={{ lineHeight: 1.5 }}
                          >
                            <span
                              className="rounded-circle bg-emerald flex-shrink-0 mt-1.5"
                              style={{ width: "6px", height: "6px" }}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SummaryViewModeTabs({
  mode,
  onChange,
}: {
  mode: "markdown" | "mindmap";
  onChange: (m: "markdown" | "mindmap") => void;
}) {
  return (
    <div className="d-inline-flex p-1 rounded-3 bg-cream border border-gold gap-1">
      <button
        type="button"
        onClick={() => onChange("markdown")}
        className={`btn btn-sm rounded-2 fw-bold d-inline-flex align-items-center gap-1.5 ${
          mode === "markdown" ? "btn-navy text-gold shadow-sm" : "btn-link text-navy text-decoration-none"
        }`}
      >
        <FileText className="w-3.5 h-3.5" />
        <span>Leitura Estruturada</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("mindmap")}
        className={`btn btn-sm rounded-2 fw-bold d-inline-flex align-items-center gap-1.5 ${
          mode === "mindmap" ? "btn-navy text-gold shadow-sm" : "btn-link text-navy text-decoration-none"
        }`}
      >
        <Network className="w-3.5 h-3.5" />
        <span>Mapa Mental Interativo</span>
      </button>
    </div>
  );
}
