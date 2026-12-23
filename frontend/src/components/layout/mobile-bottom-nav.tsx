"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CheckCircle2, Home, Layers, LayoutGrid } from "lucide-react";

const MOBILE_TABS = [
  { name: "Início", href: "/dashboard", icon: Home },
  { name: "Estudar", href: "/cronograma", icon: BookOpen },
  { name: "Praticar", href: "/questoes", icon: CheckCircle2 },
  { name: "Revisar", href: "/flashcards", icon: Layers },
  { name: "Mais", href: "/concursos/disponiveis", icon: LayoutGrid },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegação rápida mobile"
      className="d-lg-none position-fixed bottom-0 start-0 end-0 border-top border-white border-opacity-10 moy-bottom-nav shadow-lg"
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
                isActive ? "text-white fw-bold" : "text-cream opacity-80"
              }`}
              style={{ minWidth: "58px", color: isActive ? "#FFFFFF" : "rgba(244, 241, 232, 0.78)" }}
            >
              <div
                className="d-flex align-items-center justify-content-center rounded-pill px-2.5 py-0.5"
                style={
                  isActive
                    ? { backgroundColor: "rgba(234, 115, 26, 0.22)", color: "#EA731A" }
                    : { color: "rgba(244, 241, 232, 0.8)" }
                }
              >
                <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
              </div>
              <span style={{ fontSize: "10.5px", lineHeight: 1.15 }}>{tab.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
