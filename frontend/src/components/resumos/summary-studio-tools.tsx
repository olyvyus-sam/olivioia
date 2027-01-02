"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Headphones,
  Loader2,
  Lock,
  Network,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import { fetchApi, getCsrfHeaders } from "@/lib/api";
import { useEntitlements } from "@/contexts/entitlements-context";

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

function splitSummaryIntoAudioBlocks(title: string, markdown: string, maxChars = 680): string[] {
  const full = `${title}.\n\n${markdown || ""}`
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const paragraphs = full
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const blocks: string[] = [];
  let acc = "";
  for (const p of paragraphs) {
    if ((acc + "\n" + p).length <= maxChars) {
      acc = acc ? `${acc}\n${p}` : p;
    } else {
      if (acc) blocks.push(acc);
      if (p.length > maxChars) {
        const sentences = p.split(/(?<=[.!?])\s+/);
        let sub = "";
        for (const s of sentences) {
          if ((sub + " " + s).length <= maxChars) {
            sub = sub ? `${sub} ${s}` : s;
          } else {
            if (sub) blocks.push(sub);
            sub = s;
          }
        }
        acc = sub;
      } else {
        acc = p;
      }
    }
  }
  if (acc) blocks.push(acc);
  return blocks.length > 0 ? blocks : [full || "Resumo vazio."];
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
  const { hasFeature, loading: entitlementsLoading, openUpgradeModal } = useEntitlements();
  const canAudio = hasFeature("audio_summaries");
  const blocks = useMemo(() => splitSummaryIntoAudioBlocks(title, markdown, 680), [title, markdown]);
  const [voice, setVoice] = useState<"thalita" | "antonio">("thalita");
  const [blockIndex, setBlockIndex] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState(1.25);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Record<string, string>>({});
  const inflightRef = useRef<Record<string, Promise<string> | undefined>>({});

  // Detecta voz padrão personalizada do usuário (Homem -> Thalita, Mulher -> Antônio)
  useEffect(() => {
    if (entitlementsLoading || !canAudio) return;
    fetchApi<{ voice: "thalita" | "antonio" }>("/audio/default-voice")
      .then((res) => {
        if (res?.voice === "thalita" || res?.voice === "antonio") {
          setVoice(res.voice);
        }
      })
      .catch(() => {});
  }, [entitlementsLoading, canAudio]);

  // Limpa Blob URLs ao desmontar
  useEffect(() => {
    return () => {
      Object.values(cacheRef.current).forEach((u) => URL.revokeObjectURL(u));
      cacheRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      (audioRef.current as any).preservesPitch = true;
    }
  }, [rate, audioUrl]);

  const fetchBlockAudio = async (idx: number, targetVoice: "thalita" | "antonio"): Promise<string> => {
    const key = `${targetVoice}::${idx}`;
    if (cacheRef.current[key]) return cacheRef.current[key];
    if (inflightRef.current[key]) return inflightRef.current[key];

    const promise = (async () => {
      const token =
        typeof window !== "undefined" ? null : null;
      const res = await fetch("/api/v1/audio/synthesize", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getCsrfHeaders(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: "",
          markdown: blocks[idx] || "",
          voice: targetVoice,
        }),
      });
      if (!res.ok) {
        throw new Error("Não foi possível preparar o áudio agora.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      cacheRef.current[key] = url;
      return url;
    })();

    inflightRef.current[key] = promise;
    try {
      return await promise;
    } finally {
      delete inflightRef.current[key];
    }
  };

  const prefetchNext = (currentIdx: number, targetVoice: "thalita" | "antonio") => {
    if (currentIdx + 1 < blocks.length) {
      fetchBlockAudio(currentIdx + 1, targetVoice).catch(() => {});
    }
  };

  const playBlock = async (idx: number, targetVoice: "thalita" | "antonio") => {
    if (!canAudio) {
      if (!entitlementsLoading) openUpgradeModal({ feature: "audio_summaries" });
      return;
    }
    if (idx < 0 || idx >= blocks.length) return;
    setErrorMsg(null);
    setBlockIndex(idx);
    const key = `${targetVoice}::${idx}`;
    const alreadyCached = Boolean(cacheRef.current[key]);
    if (!alreadyCached) setLoadingAudio(true);

    try {
      const url = await fetchBlockAudio(idx, targetVoice);
      setAudioUrl(url);
      setCurrentTime(0);
      prefetchNext(idx, targetVoice);
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.playbackRate = rate;
          audioRef.current.play().catch(() => {});
        }
      }, 40);
    } catch (err: any) {
      setErrorMsg(err?.message || "Erro ao gerar áudio.");
    } finally {
      setLoadingAudio(false);
    }
  };

  const handlePlayPause = async () => {
    if (loadingAudio) return;
    if (!audioUrl) {
      await playBlock(blockIndex, voice);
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
      await playBlock(blockIndex, nextVoice);
    }
  };

  const handleBlockEnded = () => {
    if (blockIndex + 1 < blocks.length) {
      playBlock(blockIndex + 1, voice);
    } else {
      setIsPlaying(false);
    }
  };

  const seekBy = (delta: number) => {
    if (!audioRef.current) return;
    const next = Math.max(0, Math.min(duration || 0, audioRef.current.currentTime + delta));
    audioRef.current.currentTime = next;
    setCurrentTime(next);
  };

  if (!entitlementsLoading && !canAudio) {
    return (
      <div className="card bg-navy text-cream border border-gold rounded-4 p-3 shadow-sm">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <div
              className="rounded-3 bg-forest border border-gold text-gold d-flex align-items-center justify-content-center flex-shrink-0"
              style={{ width: "38px", height: "38px" }}
            >
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="small fw-extrabold text-gold">Resumo em Áudio</div>
              <div className="text-cream opacity-75 text-truncate" style={{ fontSize: "11px" }}>
                Exclusivo do Plano Anual (Aprovação Total)
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openUpgradeModal({ feature: "audio_summaries" })}
            className="btn btn-sm btn-gold text-navy fw-extrabold px-3"
            style={{ minHeight: "40px" }}
          >
            Desbloquear Áudio
          </button>
        </div>
      </div>
    );
  }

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
              <span>Resumo em Áudio</span>
            </div>
            <div className="text-cream opacity-75 text-truncate" style={{ fontSize: "11px" }}>
              {loadingAudio
                ? `Preparando parte ${blockIndex + 1} de ${blocks.length} (${voice === "thalita" ? "Thalita" : "Antônio"})...`
                : `Voz ${voice === "thalita" ? "Thalita" : "Antônio"} • Parte ${blockIndex + 1} de ${blocks.length}`}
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
            <span>{loadingAudio ? "Carregando..." : isPlaying ? "Pausar" : "Ouvir Resumo"}</span>
          </button>

          {audioUrl && (
            <>
              <button
                type="button"
                disabled={blockIndex <= 0 || loadingAudio}
                onClick={() => playBlock(blockIndex - 1, voice)}
                title="Parte anterior"
                className="btn btn-sm btn-outline-light border-secondary text-cream px-2"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => seekBy(-15)}
                title="Voltar 15 segundos"
                className="btn btn-sm btn-outline-light border-secondary text-cream px-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => seekBy(15)}
                title="Avançar 15 segundos"
                className="btn btn-sm btn-outline-light border-secondary text-cream px-2"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={blockIndex >= blocks.length - 1 || loadingAudio}
                onClick={() => playBlock(blockIndex + 1, voice)}
                title="Próxima parte"
                className="btn btn-sm btn-outline-light border-secondary text-cream px-2"
              >
                <SkipForward className="w-3.5 h-3.5" />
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
        onEnded={handleBlockEnded}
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
  const { hasFeature, loading: entitlementsLoading, openUpgradeModal } = useEntitlements();
  const canMindMap = hasFeature("mind_maps");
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

  if (!entitlementsLoading && !canMindMap) {
    return (
      <div className="card border border-gold rounded-4 p-4 shadow-sm bg-cream">
        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2">
            <Lock className="w-5 h-5 text-navy flex-shrink-0" />
            <div>
              <div className="fw-extrabold text-navy">Mapas Mentais Interativos</div>
              <div className="small text-secondary">Disponível a partir do Plano Semestral.</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openUpgradeModal({ feature: "mind_maps" })}
            className="btn moy-btn-accent px-3 py-2 fw-bold"
            style={{ minHeight: "40px" }}
          >
            Desbloquear Mapas Mentais
          </button>
        </div>
      </div>
    );
  }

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
