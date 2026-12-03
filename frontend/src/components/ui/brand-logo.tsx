import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 40, className = "" }: BrandLogoProps) {
  return (
    <div
      className={`d-inline-flex align-items-center justify-content-center flex-shrink-0 ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: "transparent",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand-logo.png?v=2"
        alt="OLIVIO AI"
        className="w-100 h-100"
        style={{
          objectFit: "contain",
          filter: "drop-shadow(0 2px 6px rgba(0, 0, 0, 0.28))",
        }}
      />
    </div>
  );
}
