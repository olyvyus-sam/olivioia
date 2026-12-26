import React from "react";
import {
  Award,
  BookOpen,
  Bot,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileText,
  Headphones,
  Layers,
  ListChecks,
  Network,
  PenTool,
  RotateCcw,
  Scale,
  Sparkles,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";

export type OlivioModuleKey =
  | "editais"
  | "questoes"
  | "simulados"
  | "bancadna"
  | "flashcards"
  | "tutor"
  | "legislacao"
  | "revisoes"
  | "cronograma"
  | "redacoes"
  | "mapas-mentais"
  | "audios"
  | "desempenho"
  | "conquistas"
  | "resumos"
  | "agentes"
  | "biblioteca";

interface ModuleIconSpec {
  icon: LucideIcon;
  label: string;
  color: string;
  bg: string;
  border: string;
}

export const MODULE_ICON_REGISTRY: Record<OlivioModuleKey, ModuleIconSpec> = {
  editais: {
    icon: ListChecks,
    label: "Editais",
    color: "#142B45",
    bg: "rgba(20, 43, 69, 0.08)",
    border: "rgba(20, 43, 69, 0.16)",
  },
  questoes: {
    icon: CheckCircle2,
    label: "Questões",
    color: "#174D3A",
    bg: "rgba(23, 77, 58, 0.10)",
    border: "rgba(23, 77, 58, 0.22)",
  },
  simulados: {
    icon: ClipboardCheck,
    label: "Simulados",
    color: "#142B45",
    bg: "rgba(214, 180, 106, 0.18)",
    border: "rgba(214, 180, 106, 0.45)",
  },
  bancadna: {
    icon: Compass,
    label: "Raio-X da Banca",
    color: "#A9853F",
    bg: "rgba(214, 180, 106, 0.16)",
    border: "rgba(214, 180, 106, 0.42)",
  },
  flashcards: {
    icon: Layers,
    label: "Flashcards",
    color: "#174D3A",
    bg: "rgba(28, 164, 93, 0.10)",
    border: "rgba(28, 164, 93, 0.24)",
  },
  tutor: {
    icon: Sparkles,
    label: "Tutor Virtual",
    color: "#A9853F",
    bg: "rgba(214, 180, 106, 0.18)",
    border: "rgba(214, 180, 106, 0.45)",
  },
  legislacao: {
    icon: Scale,
    label: "Legislação & Vade Mecum",
    color: "#142B45",
    bg: "rgba(20, 43, 69, 0.08)",
    border: "rgba(20, 43, 69, 0.18)",
  },
  revisoes: {
    icon: RotateCcw,
    label: "Revisões & Caderno de Erros",
    color: "#174D3A",
    bg: "rgba(23, 77, 58, 0.10)",
    border: "rgba(23, 77, 58, 0.22)",
  },
  cronograma: {
    icon: CalendarDays,
    label: "Cronograma",
    color: "#142B45",
    bg: "rgba(20, 43, 69, 0.08)",
    border: "rgba(20, 43, 69, 0.18)",
  },
  redacoes: {
    icon: PenTool,
    label: "Redações & Discursivas",
    color: "#142B45",
    bg: "rgba(214, 180, 106, 0.16)",
    border: "rgba(214, 180, 106, 0.38)",
  },
  "mapas-mentais": {
    icon: Network,
    label: "Mapas Mentais",
    color: "#174D3A",
    bg: "rgba(23, 77, 58, 0.10)",
    border: "rgba(23, 77, 58, 0.22)",
  },
  audios: {
    icon: Headphones,
    label: "Áudios",
    color: "#142B45",
    bg: "rgba(20, 43, 69, 0.08)",
    border: "rgba(20, 43, 69, 0.18)",
  },
  desempenho: {
    icon: TrendingUp,
    label: "Desempenho",
    color: "#1CA45D",
    bg: "rgba(28, 164, 93, 0.12)",
    border: "rgba(28, 164, 93, 0.28)",
  },
  conquistas: {
    icon: Trophy,
    label: "Conquistas",
    color: "#A9853F",
    bg: "rgba(214, 180, 106, 0.20)",
    border: "rgba(214, 180, 106, 0.50)",
  },
  resumos: {
    icon: FileText,
    label: "Resumos",
    color: "#142B45",
    bg: "rgba(20, 43, 69, 0.08)",
    border: "rgba(20, 43, 69, 0.18)",
  },
  agentes: {
    icon: Bot,
    label: "Central de Estudos",
    color: "#174D3A",
    bg: "rgba(23, 77, 58, 0.10)",
    border: "rgba(23, 77, 58, 0.24)",
  },
  biblioteca: {
    icon: BookOpen,
    label: "Biblioteca",
    color: "#142B45",
    bg: "rgba(20, 43, 69, 0.08)",
    border: "rgba(20, 43, 69, 0.18)",
  },
};

export interface ModuleIconProps {
  module: OlivioModuleKey;
  size?: "sm" | "md" | "lg";
  surface?: "light" | "dark";
  tone?: "default" | "forest";
  className?: string;
}

export function ModuleIcon({
  module,
  size = "md",
  surface = "light",
  tone = "default",
  className = "",
}: ModuleIconProps) {
  const spec = MODULE_ICON_REGISTRY[module] || {
    icon: Award,
    label: module,
    color: "#142B45",
    bg: "rgba(20,43,69,0.08)",
    border: "rgba(20,43,69,0.18)",
  };
  const Icon = spec.icon;

  const boxSize = size === "sm" ? 32 : size === "lg" ? 48 : 40;
  const iconSize = size === "sm" ? 16 : size === "lg" ? 22 : 19;

  const isForestLight = surface === "light" && tone === "forest";
  const backgroundColor =
    surface === "dark"
      ? "rgba(214, 180, 106, 0.14)"
      : isForestLight
      ? "rgba(23, 77, 58, 0.09)"
      : spec.bg;
  const borderColor =
    surface === "dark"
      ? "rgba(214, 180, 106, 0.28)"
      : isForestLight
      ? "rgba(23, 77, 58, 0.18)"
      : spec.border;
  const iconColor =
    surface === "dark" ? "#D6B46A" : isForestLight ? "#174D3A" : spec.color;

  return (
    <span
      className={`d-inline-flex align-items-center justify-content-center flex-shrink-0 ${className}`}
      aria-hidden="true"
      style={{
        width: `${boxSize}px`,
        height: `${boxSize}px`,
        borderRadius: size === "lg" ? "12px" : "10px",
        backgroundColor,
        border: `1px solid ${borderColor}`,
        color: iconColor,
      }}
    >
      <Icon size={iconSize} strokeWidth={1.8} />
    </span>
  );
}
