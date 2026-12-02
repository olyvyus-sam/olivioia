import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "destructive" | "accent" | "gold";
  size?: "default" | "sm" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const variants: Record<string, string> = {
      default: "btn btn-navy shadow-sm",
      secondary: "btn btn-forest shadow-sm",
      accent: "btn btn-emerald shadow-sm",
      gold: "btn btn-gold shadow-sm",
      outline: "btn btn-outline-secondary bg-white text-charcoal border-secondary-subtle",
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
          "d-inline-flex align-items-center justify-content-center gap-1 rounded-3 fw-semibold transition-all",
          variants[variant] || variants.default,
          sizes[size] || sizes.default,
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
