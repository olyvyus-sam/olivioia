"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Cpu,
  CreditCard,
  Database,
  FileCheck2,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { AdminLoginModal } from "@/components/admin/admin-login-modal";
import { clearAdminToken, fetchAdminApi, getAdminToken } from "@/lib/admin-api";

interface AdminUserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

interface HealthSummary {
  status: string;
  environment?: string;
  services?: Record<string, string>;
}

const ADMIN_NAV = [
  { name: "Visão Executiva", href: "/gestao", icon: BarChart3 },
  { name: "Usuários & Acessos", href: "/gestao/usuarios", icon: Users },
  { name: "Financeiro & Cotas", href: "/gestao/financeiro", icon: CreditCard },
  { name: "Contratos & Assinaturas", href: "/gestao/contratos", icon: FileCheck2 },
  { name: "Inteligência & Storage", href: "/gestao/inteligencia", icon: Cpu },
  { name: "Central de IA", href: "/gestao/ia", icon: Bot },
  { name: "Catálogo & Editais", href: "/gestao/catalogo", icon: BookOpen },
  { name: "Bancas & BancaDNA", href: "/gestao/provedores-questoes", label: "Provedores de Questões", icon: Database }, { href: "/gestao/bancas", icon: Database },
  { name: "Feedbacks & Qualidade", href: "/gestao/feedbacks", icon: MessageSquareWarning },
  { name: "Privacidade & LGPD", href: "/gestao/privacidade", icon: ShieldCheck },
  { name: "Saúde & Auditoria", href: "/gestao/auditoria", icon: Activity },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminUserProfile | null>(null);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const verifyAdminSession = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setAdminUser(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    try {
      const me = await fetchAdminApi<AdminUserProfile>("/auth/me");
      const roleStr = String(me?.role || "").toLowerCase();
      if (roleStr !== "admin") {
        clearAdminToken();
        setAdminUser(null);
      } else {
        setAdminUser(me);
        try {
          const hRes = await fetch("/api/v1/health");
          if (hRes.ok) {
            setHealth(await hRes.json());
          }
        } catch {
          // ignore
        }
      }
    } catch {
      clearAdminToken();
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
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("olivio-theme");
      const dark = saved === "dark";
      setIsDark(dark);
      document.documentElement.setAttribute("data-bs-theme", dark ? "dark" : "light");
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("olivio-theme", next ? "dark" : "light");
      document.documentElement.setAttribute("data-bs-theme", next ? "dark" : "light");
    }
  };

  const handleLogoutAdmin = () => {
    clearAdminToken();
    setAdminUser(null);
  };

  const healthyServicesCount = health?.services
    ? Object.values(health.services).filter((v) => v === "healthy").length
    : 0;
  const totalServicesCount = health?.services ? Object.keys(health.services).length : 0;

  return (
    <div className="min-vh-100 d-flex" style={{ backgroundColor: "var(--cream)", color: "var(--charcoal)" }}>
      {/* Modal de Login Administrativo Isolado */}
      {!checking && !adminUser && <AdminLoginModal onSuccess={verifyAdminSession} />}

      {/* Overlay Mobile */}
      {mobileOpen && (
        <div
          className="d-lg-none position-fixed top-0 start-0 w-100 h-100"
          style={{ zIndex: 1040, backgroundColor: "rgba(0,0,0,0.55)" }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Gerencial Exclusiva */}
      <aside
        className={`position-fixed top-0 start-0 h-100 d-flex flex-column shadow-lg ${
          mobileOpen ? "d-flex" : "d-none d-lg-flex"
        }`}
        style={{
          width: "268px",
          zIndex: 1045,
          backgroundColor: "var(--navy)",
          color: "#F4F1E8",
          borderRight: "1px solid rgba(214, 180, 106, 0.35)",
        }}
      >
        <div
          className="d-flex align-items-center justify-content-between px-3"
          style={{ height: "68px", borderBottom: "1px solid rgba(214, 180, 106, 0.25)" }}
        >
          <Link href="/gestao" onClick={() => setMobileOpen(false)} className="d-flex align-items-center gap-2.5 text-decoration-none">
            <BrandLogo size={38} />
            <div className="d-flex flex-column">
              <span className="fw-extrabold fs-6 text-cream lh-1">
                OLIVIO <span className="text-gold">GESTÃO</span>
              </span>
              <span className="text-gold-light fw-semibold mt-1" style={{ fontSize: "10px", letterSpacing: "0.14em" }}>
                CONSOLE EXECUTIVO
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="btn btn-sm btn-link text-cream d-lg-none p-1"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-grow-1 overflow-auto p-3 d-flex flex-column gap-1.5">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/gestao"
                ? pathname === "/gestao"
                : pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="d-flex align-items-center gap-2.5 px-3 py-2.5 rounded-3 text-decoration-none fw-semibold"
                style={{
                  fontSize: "0.9375rem",
                  backgroundColor: isActive ? "var(--forest)" : "transparent",
                  color: isActive ? "#DFC079" : "rgba(244, 241, 232, 0.85)",
                  border: isActive ? "1px solid rgba(214, 180, 106, 0.45)" : "1px solid transparent",
                  transition: "all 0.15s ease",
                }}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        <div className="p-3" style={{ borderTop: "1px solid rgba(214, 180, 106, 0.25)" }}>
          {adminUser && (
            <div className="mb-3 px-2">
              <div className="fw-bold text-cream text-truncate" style={{ fontSize: "0.875rem" }}>
                {adminUser.full_name}
              </div>
              <div className="text-gold-light text-truncate opacity-75" style={{ fontSize: "0.78rem" }}>
                {adminUser.email}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogoutAdmin}
            className="btn btn-sm btn-outline-light w-100 d-flex align-items-center justify-content-center gap-2 py-2"
            style={{ borderColor: "rgba(214, 180, 106, 0.45)", color: "#F4F1E8" }}
          >
            <LogOut className="w-4 h-4 text-gold" />
            Encerrar Sessão Admin
          </button>
        </div>
      </aside>

      {/* Conteúdo Principal do Console */}
      <div className="flex-grow-1 d-flex flex-column olivio-shell-content">
        <header
          className="sticky-top d-flex align-items-center justify-content-between px-3 px-md-4 shadow-sm"
          style={{
            height: "68px",
            backgroundColor: "var(--surface)",
            borderBottom: "1px solid var(--border-subtle)",
            zIndex: 1030,
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="btn btn-sm btn-outline-secondary d-lg-none p-2"
              aria-label="Abrir menu gerencial"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="d-flex align-items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-gold flex-shrink-0" />
              <span className="fw-extrabold" style={{ fontSize: "1rem" }}>
                Administração Geral — Olivio AI
              </span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2.5">
            {totalServicesCount > 0 && (
              <Link
                href="/gestao/auditoria"
                className="badge rounded-pill px-3 py-2 text-decoration-none d-none d-sm-inline-flex align-items-center gap-1.5"
                style={{
                  backgroundColor:
                    healthyServicesCount === totalServicesCount
                      ? "rgba(28, 164, 93, 0.14)"
                      : "rgba(220, 53, 69, 0.14)",
                  color: healthyServicesCount === totalServicesCount ? "var(--emerald)" : "#dc3545",
                  border: "1px solid currentColor",
                  fontSize: "0.8rem",
                }}
              >
                <Activity className="w-3.5 h-3.5" />
                Infra: {healthyServicesCount}/{totalServicesCount} saudáveis
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-sm rounded-3 p-2"
              style={{
                backgroundColor: "var(--surface-subtle)",
                color: "var(--charcoal)",
                border: "1px solid var(--border-subtle)",
              }}
              aria-label="Alternar tema claro/escuro"
              title="Alternar tema"
            >
              {isDark ? <Sun className="w-4 h-4 text-gold" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-grow-1 p-3 p-md-4 mx-auto w-100" style={{ maxWidth: "1260px" }}>
          {checking ? (
            <div
              className="rounded-4 p-5 text-center shadow-sm"
              style={{ backgroundColor: "var(--surface)", border: "1px solid var(--border-subtle)" }}
            >
              <RefreshCw className="w-8 h-8 text-gold animate-spin mx-auto mb-3" />
              <p className="fw-semibold mb-0">Verificando sessão administrativa...</p>
            </div>
          ) : adminUser ? (
            children
          ) : null}
        </main>
      </div>
    </div>
  );
}
