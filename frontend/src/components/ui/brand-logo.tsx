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
  void theme;
  void compact;
  return (
    <img
      src="/brand/moy-favicon/icon-192.png"
      alt="MOY"
      width={size}
      height={size}
      className={`flex-shrink-0 ${className}`}
      style={{ width: size, height: size, objectFit: "contain", borderRadius: Math.round(size * 0.22) }}
    />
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
            MOY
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
              Mind Over Yesterday.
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
          MOY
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
            Mind Over Yesterday.
          </span>
        )}
      </div>
    </div>
  );
}
