"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  Compass,
  CreditCard,
  Database,
  FileText,
  GraduationCap,
  Home,
  Layers,
  ListChecks,
  PlayCircle,
  PenTool,
  RotateCcw,
  Scale,
  ShieldCheck,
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
    label: "Estudo",
    items: [
      { name: "Painel Geral", href: "/dashboard", icon: Home },
      { name: "Concursos Disponíveis", href: "/concursos", icon: GraduationCap },
      { name: "Meu Cronograma", href: "/cronograma", icon: Calendar },
      { name: "Edital Verticalizado", href: "/edital-verticalizado", icon: ListChecks },
      { name: "Biblioteca & Editais", href: "/biblioteca", icon: BookOpen },
    ],
  },
  {
    label: "Ferramentas",
    items: [
      { name: "Vade Mecum", href: "/vade-mecum", icon: Scale },
      { name: "Questões & Banco IA", href: "/questoes", icon: CheckCircle2 },
      { name: "Simulados Adaptativos", href: "/simulados", icon: Award },
      { name: "Caderno de Erros", href: "/caderno-erros", icon: RotateCcw },
      { name: "Cartões FSRS", href: "/flashcards", icon: Layers },
      { name: "Resumos Práticos", href: "/resumos", icon: FileText },
      { name: "Redação & Discursivas", href: "/redacao", icon: PenTool },
    ],
  },
  {
    label: "Inteligência",
    items: [
      { name: "Professor Particular", href: "/tutor", icon: Sparkles },
      { name: "Inteligência da Banca", href: "/inteligencia-banca", icon: Compass },
      { name: "Padrão da Banca", href: "/estudar-banca", icon: Target },
      { name: "Central de Estudos", href: "/agentes", icon: Bot },
    ],
  },
  {
    label: "Conta",
    items: [
      { name: "Meu Desempenho", href: "/desempenho", icon: TrendingUp },
      { name: "Perfil & Metas", href: "/perfil", icon: UserCog },
      { name: "Assinatura & Cotas", href: "/assinatura", icon: CreditCard },
      { name: "Central de Tutoriais", href: "/tutoriais", icon: PlayCircle },
      { name: "Painel Admin", href: "/admin", icon: ShieldCheck, adminOnly: true },
      { name: "Gestão de Bancas", href: "/admin/bancas", icon: Database, adminOnly: true },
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
        className={`bg-navy text-cream border-end border-forest d-flex flex-column position-fixed top-0 start-0 vh-100 shadow-lg ${
          isOpen ? "d-flex" : "d-none d-lg-flex"
        }`}
        style={{
          width: collapsed && !isOpen ? "var(--sidebar-collapsed-width)" : "var(--sidebar-width)",
          zIndex: 1045,
          transition: "width 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Header da Sidebar */}
        <div
          className={`d-flex align-items-center ${
            collapsed && !isOpen ? "justify-content-center px-2" : "justify-content-between px-4"
          } border-bottom border-forest bg-navy-deep flex-shrink-0`}
          style={{ height: "var(--navbar-height)" }}
        >
          <Link
            href="/dashboard"
            onClick={onClose}
            className="d-flex align-items-center gap-2 text-decoration-none"
            title="OLIVIO AI — Painel Geral"
          >
            <div
              className="rounded-3 bg-forest border border-gold d-flex align-items-center justify-content-center shadow-sm flex-shrink-0"
              style={{ width: "36px", height: "36px" }}
            >
              <GraduationCap className="w-5 h-5 text-gold" />
            </div>
            {(!collapsed || isOpen) && (
              <span className="fw-extrabold fs-5 text-cream tracking-tight text-nowrap">
                OLIVIO <span className="text-gold">AI</span>
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-link text-cream d-lg-none p-1"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navegação Agrupada */}
        <div className="flex-grow-1 overflow-auto px-2 py-3 d-flex flex-column gap-3">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.adminOnly || userRole === "admin"
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label}>
                {(!collapsed || isOpen) && (
                  <div
                    className="px-3 mb-1 text-uppercase fw-bold text-gold-light opacity-75"
                    style={{ fontSize: "10px", letterSpacing: "0.1em" }}
                  >
                    {group.label}
                  </div>
                )}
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
                          className={`nav-link d-flex align-items-center ${
                            collapsed && !isOpen ? "justify-content-center px-2" : "gap-3 px-3"
                          } py-2 rounded-3 small fw-semibold ${
                            isActive
                              ? "bg-forest text-gold border-start border-4 border-gold shadow-sm"
                              : "text-cream opacity-80 hover:opacity-100"
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 flex-shrink-0 ${
                              isActive ? "text-gold" : "text-cream"
                            }`}
                          />
                          {(!collapsed || isOpen) && (
                            <span className="text-truncate">{item.name}</span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Rodapé da Sidebar */}
        <div className="p-3 border-top border-forest bg-navy-deep small flex-shrink-0">
          <div
            className={`d-flex align-items-center ${
              collapsed && !isOpen ? "justify-content-center" : "gap-2"
            } text-gold fw-bold`}
            title="Ambiente de Estudos Ativo"
          >
            <span
              className="rounded-circle bg-emerald d-inline-block flex-shrink-0"
              style={{ width: "8px", height: "8px" }}
            />
            {(!collapsed || isOpen) && (
              <span className="text-truncate" style={{ fontSize: "12px" }}>
                Ambiente Ativo
              </span>
            )}
          </div>
          {(!collapsed || isOpen) && (
            <div className="text-cream opacity-75 mt-1" style={{ fontSize: "11px" }}>
              Preparação Focada na Aprovação
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
