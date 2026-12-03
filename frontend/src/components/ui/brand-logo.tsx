import React from "react";

export type BrandLogoVariant = "mark" | "horizontal" | "vertical" | "compact";
export type BrandLogoTheme = "dark" | "light" | "mono-navy" | "mono-white" | "mono-gold";

export interface BrandLogoProps {
  size?: number;
  variant?: BrandLogoVariant;
  theme?: BrandLogoTheme;
  showTagline?: boolean;
  className?: string;
}

const DISPLAY_FONT = "'Plus Jakarta Sans', 'Inter', system-ui, Arial, sans-serif";
const BODY_FONT = "'Inter', system-ui, Arial, sans-serif";

function getSymbolPalette(theme: BrandLogoTheme) {
  switch (theme) {
    case "mono-navy":
      return { ring: "#142B45", check: "#142B45", nodeFill: "#F4F1E8", nodeStroke: "#142B45" };
    case "mono-white":
      return { ring: "#F4F1E8", check: "#F4F1E8", nodeFill: "#142B45", nodeStroke: "#F4F1E8" };
    case "mono-gold":
      return { ring: "#D6B46A", check: "#D6B46A", nodeFill: "#D6B46A", nodeStroke: "#A9853F" };
    case "dark":
      return { ring: "#D6B46A", check: "#D6B46A", nodeFill: "#D6B46A", nodeStroke: "#0F2136" };
    case "light":
    default:
      return { ring: "#D6B46A", check: "#D6B46A", nodeFill: "#D6B46A", nodeStroke: "#142B45" };
  }
}

export function BrandMarkSvg({
  size = 40,
  theme = "dark",
  compact = false,
  className = "",
}: {
  size?: number;
  theme?: BrandLogoTheme;
  compact?: boolean;
  className?: string;
}) {
  const c = getSymbolPalette(theme);

  if (compact) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="OLIVIO AI"
        className={`flex-shrink-0 ${className}`}
      >
        <rect x="4" y="4" width="112" height="112" rx="28" fill="#142B45" />
        <g transform="translate(10 10) scale(0.8333)">
          <circle cx="60" cy="60" r="46" stroke={c.ring} strokeWidth="7" />
          <path
            d="M34.5 62.5L52 80L86 38.5"
            stroke={c.check}
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="94.5" cy="27.5" r="7.75" fill={c.nodeFill} stroke={c.nodeStroke} strokeWidth="4" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="OLIVIO AI"
      className={`flex-shrink-0 ${className}`}
    >
      <circle cx="60" cy="60" r="46" stroke={c.ring} strokeWidth="7" />
      <path
        d="M34.5 62.5L52 80L86 38.5"
        stroke={c.check}
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="94.5" cy="27.5" r="7.75" fill={c.nodeFill} stroke={c.nodeStroke} strokeWidth="4" />
    </svg>
  );
}

export function BrandLogo({
  size = 40,
  variant = "mark",
  theme = "dark",
  showTagline = false,
  className = "",
}: BrandLogoProps) {
  const isLight = theme === "light" || theme === "mono-navy";
  const wordmarkPrimary = isLight ? "#142B45" : "#F4F1E8";
  const wordmarkAccent =
    theme === "mono-navy"
      ? "#142B45"
      : theme === "mono-white"
      ? "#F4F1E8"
      : isLight
      ? "#A9853F"
      : "#D6B46A";
  const taglineColor = isLight ? "#174D3A" : "#E8D5A5";

  if (variant === "mark" || variant === "compact") {
    return (
      <div
        className={`d-inline-flex align-items-center justify-content-center flex-shrink-0 ${className}`}
        style={{ width: `${size}px`, height: `${size}px`, backgroundColor: "transparent" }}
      >
        <BrandMarkSvg size={size} theme={theme} compact={variant === "compact"} />
      </div>
    );
  }

  if (variant === "vertical") {
    const titleSize = Math.max(18, Math.round(size * 0.42));
    const tagSize = Math.max(12, Math.round(size * 0.21));
    return (
      <div className={`d-inline-flex flex-column align-items-center text-center gap-2 ${className}`}>
        <BrandMarkSvg size={size} theme={theme} />
        <div className="d-flex flex-column align-items-center lh-1">
          <span
            style={{
              fontFamily: DISPLAY_FONT,
              fontSize: `${titleSize}px`,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: wordmarkPrimary,
            }}
          >
            OLIVIO <span style={{ color: wordmarkAccent }}>AI</span>
          </span>
          {showTagline && (
            <span
              style={{
                fontFamily: BODY_FONT,
                fontSize: `${tagSize}px`,
                fontWeight: 500,
                color: taglineColor,
                marginTop: "6px",
                letterSpacing: "0.01em",
              }}
            >
              Inteligência para conquistar.
            </span>
          )}
        </div>
      </div>
    );
  }

  const titleSize = Math.max(16, Math.round(size * 0.48));
  const tagSize = Math.max(11, Math.round(size * 0.28));
  return (
    <div className={`d-inline-flex align-items-center gap-2 flex-shrink-0 ${className}`}>
      <BrandMarkSvg size={size} theme={theme} />
      <div className="d-flex flex-column lh-1">
        <span
          className="text-nowrap"
          style={{
            fontFamily: DISPLAY_FONT,
            fontSize: `${titleSize}px`,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: wordmarkPrimary,
          }}
        >
          OLIVIO <span style={{ color: wordmarkAccent }}>AI</span>
        </span>
        {showTagline && (
          <span
            className="text-nowrap"
            style={{
              fontFamily: BODY_FONT,
              fontSize: `${tagSize}px`,
              fontWeight: 500,
              color: taglineColor,
              marginTop: "3px",
              letterSpacing: "0.01em",
            }}
          >
            Inteligência para conquistar.
          </span>
        )}
      </div>
    </div>
  );
}
