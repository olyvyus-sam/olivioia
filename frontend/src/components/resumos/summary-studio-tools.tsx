"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PlanLockBadge, useEntitlements } from "@/contexts/entitlements-context";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Headphones,
  Network,
  Pause,
  Play,
  Square,
  Volume2,
} from "lucide-react";

interface MindMapBranch {
  id: string;
  title: string;
  items: string[];
}

function cleanMarkdownForSpeech(md: string): string {
  return (md || "")
    .replace(/#{1,6}\s*/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\|/g, ", ")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, " ")
    .trim();
}

function parseMarkdownToMindMap(title: string, markdown: string): MindMapBranch[] {
  const normalized = (markdown || "")
    .replace(/\s+(#{1,3}\s)/g, "\n\n$1")
    .replace(/\s+(-\s+\*\*)/g, "\n$1");

  const lines = normalized.split("\n").map((l) => l.trim()).filter(Boolean);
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

export function AudioSummaryPlayer({
  title,
  markdown,
}: {
  title: string;
  markdown: string;
}) {
  const { hasFeature, openUpgradeModal } = useEntitlements();
  const canUseAudio = hasFeature("audio_summaries");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [rate, setRate] = useState(1.25);
  const [currentChunk, setCurrentChunk] = useState(0);
  const stoppedRef = useRef(false);

  const chunks = useMemo(() => {
    const plain = cleanMarkdownForSpeech(`${title}. ${markdown}`);
    const sentences = plain.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 2);
    const grouped: string[] = [];
    let acc = "";
    for (const s of sentences) {
      if ((acc + " " + s).length > 260) {
        if (acc) grouped.push(acc.trim());
        acc = s;
      } else {
        acc = acc ? `${acc} ${s}` : s;
      }
    }
    if (acc.trim()) grouped.push(acc.trim());
    return grouped.length > 0 ? grouped : [plain || "Resumo vazio."];
  }, [title, markdown]);

  useEffect(() => {
    return () => {
      stoppedRef.current = true;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakFrom = (index: number, playbackRate = rate) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert("Seu navegador não suporta síntese de voz (TTS).");
      return;
    }
    if (index >= chunks.length) {
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentChunk(0);
      return;
    }

    stoppedRef.current = false;
    setCurrentChunk(index);
    setIsPlaying(true);
    setIsPaused(false);

    const utter = new SpeechSynthesisUtterance(chunks[index]);
    utter.lang = "pt-BR";
    utter.rate = playbackRate;
    const voices = window.speechSynthesis.getVoices();
    const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith("pt-br")) || voices.find((v) => v.lang.toLowerCase().startsWith("pt"));
    if (ptVoice) utter.voice = ptVoice;

    utter.onend = () => {
      if (!stoppedRef.current) {
        speakFrom(index + 1, playbackRate);
      }
    };
    utter.onerror = () => {
      setIsPlaying(false);
      setIsPaused(false);
    };
    window.speechSynthesis.speak(utter);
  };

  const handlePlayPause = () => {
    if (!canUseAudio) {
      openUpgradeModal({ feature: "audio_summaries" });
      return;
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (!isPlaying) {
      window.speechSynthesis.cancel();
      speakFrom(currentChunk, rate);
    } else if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const handleStop = () => {
    stoppedRef.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentChunk(0);
  };

  const handleRateChange = (newRate: number) => {
    setRate(newRate);
    if (isPlaying && !isPaused && typeof window !== "undefined" && "speechSynthesis" in window) {
      stoppedRef.current = true;
      window.speechSynthesis.cancel();
      setTimeout(() => speakFrom(currentChunk, newRate), 60);
    }
  };

  const progressPct = Math.round(((currentChunk + (isPlaying ? 1 : 0)) / Math.max(1, chunks.length)) * 100);

  return (
    <div className="card bg-navy text-cream border border-gold rounded-4 p-3 shadow-sm">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-3 bg-forest border border-gold text-gold d-flex align-items-center justify-content-center"
            style={{ width: "38px", height: "38px" }}
          >
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <div className="small fw-extrabold text-gold d-flex align-items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5" />
              Áudio-Resumo Inteligente (TTS pt-BR)
            </div>
            <div className="text-cream opacity-75" style={{ fontSize: "11px" }}>
              {isPlaying
                ? isPaused
                  ? `Pausado — bloco ${currentChunk + 1} de ${chunks.length}`
                  : `Reproduzindo bloco ${currentChunk + 1} de ${chunks.length}...`
                : `Ouça este resumo no trânsito ou na academia (${chunks.length} blocos)`}
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            onClick={handlePlayPause}
            className="btn btn-sm btn-gold text-navy fw-extrabold d-inline-flex align-items-center gap-1 px-3"
          >
            {isPlaying && !isPaused ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{!canUseAudio ? "Áudio-Resumo" : isPlaying && !isPaused ? "Pausar" : isPaused ? "Retomar" : "Ouvir Resumo"}</span>
            {!canUseAudio && <PlanLockBadge plan="ANUAL" />}
          </button>

          {isPlaying && (
            <button
              type="button"
              onClick={handleStop}
              className="btn btn-sm btn-outline-light border-gold text-cream d-inline-flex align-items-center gap-1"
              title="Parar reprodução"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          )}

          <select
            value={rate}
            onChange={(e) => handleRateChange(Number(e.target.value))}
            aria-label="Velocidade do áudio"
            className="form-select form-select-sm bg-navy-deep text-gold border-gold fw-bold"
            style={{ width: "84px" }}
          >
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
            <option value={1.75}>1.75x</option>
            <option value={2}>2.0x</option>
          </select>
        </div>
      </div>

      {isPlaying && (
        <div className="progress bg-navy-deep mt-2" style={{ height: "5px" }}>
          <div className="progress-bar bg-emerald" style={{ width: `${progressPct}%` }} />
        </div>
      )}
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
  const { hasFeature, openUpgradeModal } = useEntitlements();
  const canUseMindMap = hasFeature("mind_maps");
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

  if (!canUseMindMap) {
    return (
      <div className="rounded-4 border border-gold p-4 d-flex flex-wrap align-items-center justify-content-between gap-3" style={{ backgroundColor: "var(--surface-subtle)" }}>
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <Network className="w-4 h-4 text-gold" />
            <span className="fw-extrabold small" style={{ color: "var(--charcoal)" }}>Mapa Mental Interativo</span>
            <PlanLockBadge plan="SEMESTRAL" />
          </div>
          <p className="small mb-0" style={{ color: "var(--muted-text)" }}>
            Transforme este resumo em ramos interativos para revisão visual rápida a partir do Plano Semestral.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openUpgradeModal({ feature: "mind_maps" })}
          className="btn btn-sm btn-gold text-navy fw-extrabold px-3"
        >
          Desbloquear Mapas Mentais
        </button>
      </div>
    );
  }

  const palette = [
    "border-gold bg-navy text-cream",
    "border-success bg-forest text-cream",
    "border-gold bg-navy-deep text-cream",
  ];

  return (
    <div className="d-flex flex-column gap-4">
      {/* Nó Central */}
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

      {/* Ramos Interativos */}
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
                            className="p-2 px-2.5 rounded-3 bg-white border border-secondary border-opacity-25 small text-charcoal d-flex align-items-start gap-2"
                            style={{ lineHeight: 1.45 }}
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
