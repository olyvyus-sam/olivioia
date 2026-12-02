import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "success" | "outline" | "accent" | "gold";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants: Record<string, string> = {
    default: "badge rounded-pill bg-navy text-cream",
    secondary: "badge rounded-pill bg-forest text-cream",
    accent: "badge rounded-pill bg-emerald text-white",
    gold: "badge rounded-pill bg-gold text-navy",
    success: "badge rounded-pill text-bg-success",
    outline: "badge rounded-pill border border-secondary text-charcoal bg-transparent",
  };

  return (
    <div
      className={cn(
        "d-inline-flex align-items-center gap-1 px-2.5 py-1 fw-semibold",
        variants[variant] || variants.default,
        className
      )}
      {...props}
    />
  );
}
