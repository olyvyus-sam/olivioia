"use client";

import { AlertTriangle, BookOpen, CheckCircle2, Compass, Sparkles } from "lucide-react";

export type AlignmentVariant =
  | "official"
  | "historical"
  | "complementary"
  | "free"
  | "outdated";

const CONFIG: Record<
  AlignmentVariant,
  { label: string; bg: string; color: string; border: string; Icon: any }
> = {
  official: {
    label: "Alinhado ao edital",
    bg: "#EAF4EF",
    color: "#1E4D3B",
    border: "#B7DEC9",
    Icon: CheckCircle2,
  },
  historical: {
    label: "Fundamentado em provas anteriores",
    bg: "#EEF4FB",
    color: "#132D43",
    border: "#C9D9EC",
    Icon: Compass,
  },
  complementary: {
    label: "Material complementar",
    bg: "#FBF6E9",
    color: "#8A6A22",
    border: "#EBD39A",
    Icon: BookOpen,
  },
  free: {
    label: "Estudo livre",
    bg: "#F3F4F6",
    color: "#4B5563",
    border: "#D1D5DB",
    Icon: Sparkles,
  },
  outdated: {
    label: "Material desatualizado",
    bg: "#FEF2F2",
    color: "#B91C1C",
    border: "#FECACA",
    Icon: AlertTriangle,
  },
};

export function AlignmentBadge({
  variant = "official",
  version,
}: {
  variant?: AlignmentVariant;
  version?: number | null;
}) {
  const cfg = CONFIG[variant] || CONFIG.official;
  const Icon = cfg.Icon;
  return (
    <span
      className="badge rounded-pill d-inline-flex align-items-center gap-1 fw-semibold px-2.5 py-1"
      style={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
        fontSize: "11.5px",
      }}
      title={version ? `${cfg.label} • Versão oficial v${version}` : cfg.label}
    >
      <Icon className="w-3 h-3" />
      <span>{cfg.label}</span>
      {version ? <span style={{ opacity: 0.75 }}>v{version}</span> : null}
    </span>
  );
}
