"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { trackMarketingEvent } from "@/lib/tracking";
import { getSavedCookiePreferences } from "@/lib/cookie-consent";

interface MobileStickyCtaProps {
  href?: string;
  label?: string;
  source?: string;
}

export function MobileStickyCta({
  href = "/register?origem=mobile_sticky",
  label = "Começar 7 dias grátis",
  source = "marketing",
}: MobileStickyCtaProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      const hasCookieChoice = Boolean(getSavedCookiePreferences());
      setVisible(hasCookieChoice && window.scrollY > 360);
    };

    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    window.addEventListener("olivio:cookie-consent-changed", updateVisibility);
    return () => {
      window.removeEventListener("scroll", updateVisibility);
      window.removeEventListener("olivio:cookie-consent-changed", updateVisibility);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="d-md-none position-fixed bottom-0 start-0 end-0 px-3 py-2 d-print-none"
      style={{
        zIndex: 1040,
        backgroundColor: "rgba(20, 43, 69, 0.96)",
        borderTop: "1px solid rgba(214, 180, 106, 0.35)",
        backdropFilter: "blur(8px)",
      }}
    >
      <div className="d-flex align-items-center justify-content-between gap-2">
        <div className="text-cream" style={{ fontSize: "0.75rem", lineHeight: 1.25 }}>
          <strong className="d-block text-gold">7 dias grátis</strong>
          <span>Sem cartão de crédito</span>
        </div>
        <Link
          href={href}
          onClick={() =>
            trackMarketingEvent("cta_click", {
              cta_location: "mobile_sticky",
              cta_label: label,
              landing_slug: source,
            })
          }
          className="btn btn-gold btn-sm px-3 py-2 fw-semibold d-inline-flex align-items-center gap-1 flex-shrink-0"
        >
          <span>{label}</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
