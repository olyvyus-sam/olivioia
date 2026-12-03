"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Home, RotateCcw, Scale, Sparkles } from "lucide-react";

const MOBILE_TABS = [
  { name: "Início", href: "/dashboard", icon: Home },
  { name: "Questões", href: "/questoes", icon: CheckCircle2 },
  { name: "Vade Mecum", href: "/vade-mecum", icon: Scale },
  { name: "Erros", href: "/caderno-erros", icon: RotateCcw },
  { name: "Tutor IA", href: "/tutor", icon: Sparkles },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegação rápida mobile"
      className="d-lg-none position-fixed bottom-0 start-0 end-0 bg-navy border-top border-gold olivio-bottom-nav shadow-lg"
      style={{ zIndex: 1035 }}
    >
      <div className="d-flex align-items-center justify-content-around h-100 px-1">
        {MOBILE_TABS.map((tab) => {
          const isActive =
            pathname === tab.href || pathname?.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={`d-flex flex-column align-items-center justify-content-center gap-0.5 px-2 py-1 rounded-3 text-decoration-none transition-all ${
                isActive ? "text-gold fw-bold" : "text-cream opacity-80"
              }`}
              style={{ minWidth: "58px" }}
            >
              <div
                className={`d-flex align-items-center justify-content-center rounded-pill px-2.5 py-0.5 ${
                  isActive ? "bg-forest border border-gold" : ""
                }`}
              >
                <Icon size={17} strokeWidth={1.85} aria-hidden="true" />
              </div>
              <span style={{ fontSize: "10.5px", lineHeight: 1.15 }}>{tab.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
