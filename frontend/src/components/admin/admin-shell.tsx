"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Radar,
  CheckSquare,
  CreditCard,
  Database,
  FileBarChart2,
  FileCheck2,
  GraduationCap,
  HeadphonesIcon,
  Layers,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { AdminLoginModal } from "@/components/admin/admin-login-modal";
import {
  AdminMeProfile,
  adminLogout,
  clearAdminToken,
  fetchAdminMe,
} from "@/lib/admin-api";

interface HealthSummary {
  status: string;
  environment?: string;
  services?: Record<string, string>;
}

interface NavDimension {
  title: string;
  items: { name: string; href: string; aliases?: string[]; icon: any }[];
}

// Arquitetura Definitiva MOY Control Center: 6 Dimensões Gerenciais e 18 Módulos
const ADMIN_DIMENSIONS: NavDimension[] = [
  {
    title: "A — Gestão Estratégica",
    items: [
      { name: "01. Visão Executiva", href: "/gestao", icon: BarChart3 },
      { name: "02. Relatórios Gerenciais", href: "/gestao/relatorios", icon: FileBarChart2 },
    ],
  },
  {
    title: "B — Comercial & Financeira",
    items: [
      { name: "03. Usuários & Assinantes", href: "/gestao/usuarios", icon: Users },
      { name: "04. Gestão Financeira", href: "/gestao/financeiro", icon: CreditCard },
      { name: "05. Planos & Contratos", href: "/gestao/assinaturas", aliases: ["/gestao/contratos"], icon: FileCheck2 },
      { name: "06. Marketing & Crescimento", href: "/gestao/marketing", icon: Megaphone },
    ],
  },
  {
    title: "C — Gestão Acadêmica",
    items: [
      { name: "07. Concursos & Editais", href: "/gestao/concursos", aliases: ["/gestao/catalogo"], icon: BookOpen },
      { name: "08. Inteligência de Bancas", href: "/gestao/bancas", icon: Database },
      { name: "09. Acervo & Conhecimento", href: "/gestao/acervo", aliases: ["/gestao/inteligencia", "/gestao/provedores-questoes"], icon: Layers },
      { name: "10. Inteligência Pedagógica", href: "/gestao/pedagogico", icon: GraduationCap },
    ],
  },
  {
    title: "D — Gestão Tecnológica",
    items: [
      { name: "11. Central de IA", href: "/gestao/ia", icon: Bot },
      { name: "11B. Fontes & MCP", href: "/gestao/fontes-mcp", icon: Radar },
      { name: "12. Infraestrutura & Serviços", href: "/gestao/infraestrutura", aliases: ["/gestao/auditoria"], icon: Activity },
      { name: "13. Qualidade & Homologação", href: "/gestao/qualidade", icon: CheckSquare },
    ],
  },
  {
    title: "E — Gestão Administrativa",
    items: [
      { name: "14. Atendimento & Suporte", href: "/gestao/atendimento", aliases: ["/gestao/feedbacks"], icon: HeadphonesIcon },
      { name: "15. Configurações & Governança", href: "/gestao/configuracoes", icon: Settings },
    ],
  },
  {
    title: "F — Segurança & Conformidade",
    items: [
      { name: "16. Segurança & Auditoria", href: "/gestao/seguranca", icon: Lock },
      { name: "17. Privacidade & LGPD", href: "/gestao/privacidade", icon: ShieldCheck },
      { name: "18. Manutenção & Incidentes", href: "/gestao/manutencao", icon: Wrench },
    ],
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminMeProfile | null>(null);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const verifyAdminSession = useCallback(async () => {
    setChecking(true);
    try {
      const me = await fetchAdminMe();
      if (!me.mfa_verified) {
        setAdminUser(null);
        return;
      }
      setAdminUser(me);
      try {
        const hRes = await fetch("/api/v1/health", { cache: "no-store" });
        if (hRes.ok) setHealth(await hRes.json());
      } catch {
        setHealth(null);
      }
    } catch {
      clearAdminToken(true);
      setAdminUser(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    verifyAdminSession();
  }, [verifyAdminSession]);

  useEffect(() => {
    const onAuthRequired = () => setAdminUser(null);
    const onSessionChanged = () => verifyAdminSession();
    window.addEventListener("olivio:admin-auth-required", onAuthRequired);
    window.addEventListener("olivio:admin-session-changed", onSessionChanged);
    return () => {
      window.removeEventListener("olivio:admin-auth-required", onAuthRequired);
      window.removeEventListener("olivio:admin-session-changed", onSessionChanged);
    };
  }, [verifyAdminSession]);

  useEffect(() => {
    document.documentElement.setAttribute("data-bs-theme", isDark ? "dark" : "light");
  }, [isDark]);

  const handleLogout = async () => {
    await adminLogout();
    setAdminUser(null);
  };

  if (checking) {
    return (
      <div className="min-vh-100 d-flex flex-column align-items-center justify-content-center bg-light">
        <div className="spinner-border text-primary mb-3" role="status" />
        <p className="text-muted small">Verificando sessão administrativa MOY Control Center...</p>
      </div>
    );
  }

  if (!adminUser) {
    return <AdminLoginModal onSuccess={verifyAdminSession} />;
  }

  const isHealthy = health?.status === "healthy";

  return (
    <div className="d-flex min-vh-100 bg-body-tertiary">
      {/* Sidebar Desktop / Mobile */}
      <aside
        className={`bg-dark text-white d-flex flex-column flex-shrink-0 border-end border-secondary border-opacity-25 ${
          mobileOpen ? "position-fixed top-0 start-0 h-100 z-3" : "d-none d-lg-flex"
        }`}
        style={{ width: 278, overflowY: "auto" }}
      >
        <div className="p-3 border-bottom border-secondary border-opacity-25 d-flex align-items-center justify-content-between">
          <Link href="/gestao" onClick={() => setMobileOpen(false)} className="d-flex align-items-center gap-2 text-decoration-none text-white">
            <BrandLogo variant="horizontal" theme="dark" />
            <span className="badge text-bg-info text-dark" style={{ fontSize: "0.65rem" }}>
              CONTROL CENTER
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-sm btn-outline-light d-lg-none"
            onClick={() => setMobileOpen(false)}
            aria-label="Fechar menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="flex-grow-1 p-2" aria-label="Navegação do MOY Control Center">
          {ADMIN_DIMENSIONS.map((dim) => (
            <div key={dim.title} className="mb-3">
              <div
                className="px-2 py-1 text-uppercase fw-semibold"
                style={{ fontSize: "0.66rem", letterSpacing: "0.06em", color: "#94A3B8" }}
              >
                {dim.title}
              </div>
              <ul className="nav flex-column gap-1">
                {dim.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/gestao"
                      ? pathname === "/gestao"
                      : pathname === item.href ||
                        pathname.startsWith(item.href + "/") ||
                        Boolean(item.aliases?.some((a) => pathname === a || pathname.startsWith(a + "/")));
                  return (
                    <li key={item.href} className="nav-item">
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`nav-link rounded-2 px-2 py-1 d-flex align-items-center gap-2 small ${
                          active ? "bg-primary text-white fw-semibold" : "text-light text-opacity-75"
                        }`}
                      >
                        <Icon size={15} />
                        <span className="text-truncate">{item.name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3 border-top border-secondary border-opacity-25 small">
          <div className="fw-semibold text-white text-truncate">{adminUser.full_name}</div>
          <div className="text-info text-truncate" style={{ fontSize: "0.73rem" }}>
            {adminUser.rbac_role_label} ({adminUser.rbac_role})
          </div>
          <div className="text-white-50 text-truncate mb-2" style={{ fontSize: "0.72rem" }}>
            {adminUser.email}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="btn btn-sm btn-outline-danger w-100 d-flex align-items-center justify-content-center gap-1"
          >
            <LogOut size={14} />
            Encerrar Sessão
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header className="bg-body border-bottom px-3 px-md-4 py-2 d-flex align-items-center justify-content-between gap-2 sticky-top">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-lg-none"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu size={16} />
            </button>
            <span className="fw-semibold small text-body-secondary">
              MOY Control Center — <code>moy.ia.br/gestao</code>
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Link
              href="/gestao/infraestrutura"
              className={`badge text-decoration-none ${
                health ? (isHealthy ? "text-bg-success" : "text-bg-warning") : "text-bg-secondary"
              }`}
            >
              {health ? `API: ${health.status.toUpperCase()}` : "Saúde: indisponível"}
            </Link>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={verifyAdminSession}
              title="Revalidar sessão e saúde"
            >
              <RefreshCw size={14} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setIsDark((v) => !v)}
              aria-label="Alternar tema"
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </header>

        <main className="flex-grow-1 p-3 p-md-4">{children}</main>
      </div>
    </div>
  );
}
