import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 40, className = "" }: BrandLogoProps) {
  return (
    <div
      className={`rounded-3 border border-gold d-flex align-items-center justify-content-center shadow-sm flex-shrink-0 overflow-hidden ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: "#FAF8F2",
        padding: `${Math.max(3, Math.round(size * 0.09))}px`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand-logo.png"
        alt="OLIVIO AI"
        className="w-100 h-100"
        style={{ objectFit: "contain" }}
      />
    </div>
  );
}
