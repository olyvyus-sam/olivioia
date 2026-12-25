"use client";

import { useState } from "react";

import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  CreditCard,
  FileText,
  GraduationCap,
  Home,
  Layers,
  ListChecks,
  PlayCircle,
  PenTool,
  RotateCcw,
  Scale,
  Sparkles,
  Target,
  TrendingUp,
  UserCog,
  X,
} from "lucide-react";

interface NavItem {
  name: string;
  href: string;
  icon: any;
  adminOnly?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Início",
    items: [
      { name: "Painel Geral", href: "/dashboard", icon: Home },
    ],
  },
  {
    label: "Meu Concurso",
    items: [
      { name: "Concursos Disponíveis", href: "/concursos/disponiveis", icon: GraduationCap },
      { name: "Edital Verticalizado", href: "/edital-verticalizado", icon: ListChecks },
      { name: "Raio-X da Banca", href: "/inteligencia-banca", icon: Compass },
    ],
  },
  {
    label: "Estudar",
    items: [
      { name: "Plano de Estudos", href: "/cronograma", icon: Calendar },
      { name: "Tutor Virtual", href: "/tutor", icon: Sparkles },
      { name: "Resumos Práticos", href: "/resumos", icon: FileText },
      { name: "Meus Materiais", href: "/biblioteca", icon: BookOpen },
      { name: "Vade Mecum", href: "/vade-mecum", icon: Scale },
    ],
  },
  {
    label: "Praticar",
    items: [
      { name: "Questões", href: "/questoes", icon: CheckCircle2 },
      { name: "Simulados", href: "/simulados", icon: Award },
      { name: "Simulado Combinatório (8/16)", href: "/simulados/combinatorio", icon: Award },
      { name: "Prova Didática", href: "/prova-didatica", icon: GraduationCap },
      { name: "Redação e Discursivas", href: "/redacao", icon: PenTool },
    ],
  },
  {
    label: "Revisar",
    items: [
      { name: "Flashcards", href: "/flashcards", icon: Layers },
      { name: "Caderno de Erros", href: "/caderno-erros", icon: RotateCcw },
    ],
  },
  {
    label: "Minha Evolução",
    items: [
      { name: "Meu Desempenho", href: "/desempenho", icon: TrendingUp },
      { name: "Perfil e Metas", href: "/perfil", icon: UserCog },
    ],
  },
  {
    label: "Conta e Ajuda",
    items: [
      { name: "Minha Assinatura", href: "/assinatura", icon: CreditCard },
      { name: "Tutoriais", href: "/tutoriais", icon: PlayCircle },
    ],
  },
];

interface SidebarProps {
  isOpen?: boolean;
  collapsed?: boolean;
  onClose?: () => void;
  userRole?: string;
}

export function Sidebar({
  isOpen = false,
  collapsed = false,
  onClose,
  userRole,
}: SidebarProps) {
  const pathname = usePathname();
  const isCollapsedDesktop = collapsed && !isOpen;
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    "Início": true,
    "Meu Concurso": true,
    "Estudar": true,
    "Praticar": true,
    "Revisar": false,
    "Minha Evolução": false,
    "Conta e Ajuda": false,
  });
  const toggleGroup = (label: string) =>
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="position-fixed top-0 start-0 w-100 h-100 d-lg-none"
          style={{
            backgroundColor: "rgba(8, 19, 32, 0.65)",
            backdropFilter: "blur(4px)",
            zIndex: 1040,
          }}
        />
      )}

      <aside
        aria-label="Menu principal"
        className={`bg-navy text-cream border-end border-white border-opacity-10 d-flex flex-column position-fixed top-0 start-0 vh-100 shadow-lg ${
          isOpen ? "d-flex" : "d-none d-lg-flex"
        }`}
        style={{
          width: isCollapsedDesktop ? "var(--sidebar-collapsed-width)" : "var(--sidebar-width)",
          zIndex: 1045,
          transition: "width 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Header da Sidebar */}
        <div
          className={`d-flex align-items-center ${
            isCollapsedDesktop ? "justify-content-center px-2" : "justify-content-between px-3"
          } border-bottom border-white border-opacity-10  flex-shrink-0`}
          style={{ height: "var(--navbar-height)" }}
        >
          <Link
            href="/dashboard"
            onClick={onClose}
            className="d-flex align-items-center text-decoration-none"
            title="MOY — Mind Over Yesterday."
          >
            {isCollapsedDesktop ? (
              <BrandLogo variant="compact" size={38} theme="dark" />
            ) : (
              <BrandLogo variant="horizontal" size={34} theme="dark" showTagline />
            )}
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-link text-cream d-lg-none p-1"
            aria-label="Fechar menu"
          >
            <X size={20} strokeWidth={1.8} />
          </button>
        </div>

        {/* Navegação Agrupada */}
        <div className="flex-grow-1 overflow-auto px-2 py-3 pb-5 d-flex flex-column gap-3">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.adminOnly || userRole === "admin"
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label}>
                {!isCollapsedDesktop && (
                  <button
                    type="button"
                    aria-expanded={openGroups[group.label] || visibleItems.some((it) => pathname === it.href || pathname?.startsWith(`${it.href}/`))}
                    onClick={() => toggleGroup(group.label)}
                    className="btn btn-link text-decoration-none w-100 d-flex align-items-center justify-content-between px-3 py-1 mb-1 text-uppercase fw-semibold"
                    style={{ fontSize: "10.5px", letterSpacing: "0.1em", color: "rgba(244, 241, 232, 0.62)" }}
                  >
                    <span>{group.label}</span>
                    {(openGroups[group.label] || visibleItems.some((it) => pathname === it.href || pathname?.startsWith(`${it.href}/`))) ? (
                      <ChevronDown size={13} />
                    ) : (
                      <ChevronRight size={13} />
                    )}
                  </button>
                )}
                {(isCollapsedDesktop || openGroups[group.label] || visibleItems.some((it) => pathname === it.href || pathname?.startsWith(`${it.href}/`))) && (
                <ul className="nav nav-pills flex-column gap-1">
                  {visibleItems.map((item) => {
                    const isActive =
                      pathname === item.href || pathname?.startsWith(`${item.href}/`);
                    const Icon = item.icon;
                    return (
                      <li className="nav-item" key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onClose}
                          title={item.name}
                          aria-current={isActive ? "page" : undefined}
                          style={isActive ? { backgroundColor: "rgba(255,255,255,0.10)", borderLeft: "3px solid #EA731A", color: "#FFFFFF" } : { borderLeft: "3px solid transparent", color: "rgba(244,241,232,0.82)" }}
                          className={`nav-link d-flex align-items-center ${
                            isCollapsedDesktop ? "justify-content-center px-2" : "gap-3 px-3"
                          } py-2 rounded-3 small fw-semibold ${
                            isActive
                              ? "text-white fw-bold"
                              : "text-cream opacity-80 hover:opacity-100"
                          }`}
                        >
                          <Icon
                            size={17}
                            strokeWidth={1.85}
                            className="flex-shrink-0"
                            style={{ color: isActive ? "#EA731A" : "rgba(244, 241, 232, 0.78)" }}
                          />
                          {!isCollapsedDesktop && (
                            <span className="text-truncate">{item.name}</span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Rodapé da Sidebar */}
        <div className="p-3 border-top border-white border-opacity-10 small flex-shrink-0">
          <div
            className={`d-flex align-items-center ${
              isCollapsedDesktop ? "justify-content-center" : "gap-2"
            } text-cream fw-semibold`}
            title="MOY — Ambiente Ativo"
          >
            <span
              className="rounded-circle  d-inline-block flex-shrink-0"
              style={{ width: "8px", height: "8px", backgroundColor: "#EA731A" }}
            />
            {!isCollapsedDesktop && (
              <span className="text-truncate" style={{ fontSize: "12px" }}>
                Ambiente Ativo
              </span>
            )}
          </div>
          {!isCollapsedDesktop && (
            <div className="text-cream opacity-75 mt-1" style={{ fontSize: "11px" }}>
              Mind Over Yesterday.
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
