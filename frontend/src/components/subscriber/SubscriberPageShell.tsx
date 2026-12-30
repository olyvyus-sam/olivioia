"use client";

import React from "react";
import styles from "./subscriber-workspace.module.css";

interface SubscriberPageShellProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  maxWidthClass?: string;
  className?: string;
  testId?: string;
  children: React.ReactNode;
}

export function SubscriberPageShell({
  eyebrow,
  title,
  subtitle,
  badge,
  actions,
  maxWidthClass = "max-w-[1440px]",
  className = "",
  testId,
  children,
}: SubscriberPageShellProps) {
  const hasHeader = Boolean(title || eyebrow || actions);
  return (
    <div
      data-testid={testId}
      className={`${styles.workspace} ${maxWidthClass} mx-auto w-full pb-10 space-y-5 sm:space-y-6 ${className}`.trim()}
    >
      {hasHeader && (
        <header className="rounded-2xl bg-white border border-[#082446]/10 px-4 py-4 sm:px-6 sm:py-5 shadow-[0_1px_2px_rgba(8,36,70,0.04)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              {(eyebrow || badge) && (
                <div className="flex flex-wrap items-center gap-2">
                  {eyebrow && (
                    <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#EA731A]">
                      {eyebrow}
                    </span>
                  )}
                  {badge}
                </div>
              )}
              {title && (
                <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-[#082446] leading-tight tracking-tight m-0 break-words">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs sm:text-sm text-[#082446]/68 leading-relaxed m-0 max-w-3xl">
                  {subtitle}
                </p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {actions}
              </div>
            )}
          </div>
        </header>
      )}
      {children}
    </div>
  );
}
