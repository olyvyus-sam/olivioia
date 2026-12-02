"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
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
  PenTool,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from "lucide-react";

const navigation = [
  { name: "Painel Geral", href: "/dashboard", icon: Home },
  { name: "Inteligência da Banca", href: "/inteligencia-banca", icon: Compass },
  { name: "Estudar no Padrão da Banca", href: "/estudar-banca", icon: Target },
  { name: "Concursos Disponíveis", href: "/concursos", icon: GraduationCap },
  { name: "Biblioteca & Editais", href: "/biblioteca", icon: BookOpen },
  { name: "Vade Mecum", href: "/vade-mecum", icon: Scale },
  { name: "Caderno de Erros", href: "/caderno-erros", icon: RotateCcw },
  { name: "Professor Particular", href: "/tutor", icon: Sparkles },
  { name: "Central de Estudos", href: "/agentes", icon: Bot },
  { name: "Resumos Práticos", href: "/resumos", icon: FileText },
  { name: "Redação & Discursivas", href: "/redacao", icon: PenTool },
  { name: "Simulados & Questões", href: "/questoes", icon: CheckCircle2 },
  { name: "Cartões de Memorização", href: "/flashcards", icon: Layers },
  { name: "Meu Cronograma", href: "/cronograma", icon: Calendar },
  { name: "Meu Desempenho", href: "/desempenho", icon: TrendingUp },
  { name: "Assinatura & Cotas", href: "/assinatura", icon: CreditCard },
  { name: "Painel Admin", href: "/admin", icon: ShieldCheck, adminOnly: true },
  { name: "Gestão de Bancas", href: "/admin/bancas", icon: Database, adminOnly: true },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  userRole?: string;
}

export function Sidebar({ isOpen = false, onClose, userRole }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="offcanvas-backdrop fade show d-lg-none"
          style={{ zIndex: 1040 }}
        />
      )}

      <aside
        className={`bg-navy text-cream border-end border-forest d-flex flex-column position-fixed top-0 start-0 vh-100 shadow-lg transition-all ${
          isOpen ? "d-flex" : "d-none d-lg-flex"
        }`}
        style={{ width: "260px", zIndex: 1045 }}
      >
        {/* Header da Sidebar */}
        <div
          className="d-flex align-items-center justify-content-between px-4 border-bottom border-forest bg-navy-deep"
          style={{ height: "64px" }}
        >
          <Link
            href="/dashboard"
            onClick={onClose}
            className="d-flex align-items-center gap-2 text-decoration-none"
          >
            <div
              className="rounded-3 bg-forest border border-gold d-flex align-items-center justify-content-center shadow-sm"
              style={{ width: "36px", height: "36px" }}
            >
              <GraduationCap className="w-5 h-5 text-gold" />
            </div>
            <span className="fw-extrabold fs-5 text-cream tracking-tight">
              OLIVIO <span className="text-gold">AI</span>
            </span>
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

        {/* Navegação Bootstrap Nav Pills */}
        <ul className="nav nav-pills flex-column px-3 py-3 gap-1 flex-grow-1 overflow-auto">
          {navigation
            .filter((item) => !item.adminOnly || userRole === "admin")
            .map((item) => {
              const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <li className="nav-item" key={item.name}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className={`nav-link d-flex align-items-center gap-3 px-3 py-2.5 rounded-3 small fw-semibold transition-all ${
                      isActive
                        ? "bg-forest text-gold border-start border-4 border-gold shadow-sm"
                        : "text-cream opacity-75 hover:opacity-100"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? "text-gold" : "text-cream"}`} />
                    <span>{item.name}</span>
                  </Link>
                </li>
              );
            })}
        </ul>

        {/* Rodapé da Sidebar */}
        <div className="p-3 border-top border-forest bg-navy-deep small">
          <div className="d-flex align-items-center gap-2 text-gold fw-bold mb-1">
            <span
              className="rounded-circle bg-emerald d-inline-block"
              style={{ width: "8px", height: "8px" }}
            />
            <span>Ambiente de Estudos Ativo</span>
          </div>
          <div className="text-cream opacity-75" style={{ fontSize: "11px" }}>
            Preparação Focada na sua Aprovação
          </div>
        </div>
      </aside>
    </>
  );
}
