import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "destructive" | "accent" | "gold";
  size?: "default" | "sm" | "lg" | "icon";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", loading = false, disabled, children, ...props }, ref) => {
    const variants: Record<string, string> = {
      default: "btn btn-navy shadow-sm",
      secondary: "btn btn-forest shadow-sm",
      accent: "btn moy-btn-accent shadow-sm",
      gold: "btn moy-btn-accent shadow-sm",
      outline: "btn btn-outline-secondary bg-surface text-charcoal border-navy",
      ghost: "btn btn-link text-decoration-none text-charcoal",
      destructive: "btn btn-danger shadow-sm",
    };

    const sizes: Record<string, string> = {
      default: "px-3 py-2",
      sm: "btn-sm px-2.5 py-1",
      lg: "btn-lg px-4 py-2.5",
      icon: "p-2",
    };

    return (
      <button
        className={cn(
          "d-inline-flex align-items-center justify-content-center gap-2 rounded-3 fw-semibold transition-all",
          variants[variant] || variants.default,
          sizes[size] || sizes.default,
          (disabled || loading) && "opacity-50",
          className
        )}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        ref={ref}
        {...props}
      >
        {loading && (
          <span
            className="spinner-border spinner-border-sm flex-shrink-0"
            role="status"
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
