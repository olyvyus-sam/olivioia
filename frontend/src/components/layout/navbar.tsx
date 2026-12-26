"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  MessageSquareWarning,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { CommandPalette, FeedbackModal } from "@/components/layout/command-palette";

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

interface NotificationItem {
  id: string;
  exam_id: string | null;
  job_id: string | null;
  title: string;
  message: string;
  action_label: string;
  action_url: string;
  is_read: boolean;
  created_at: string | null;
}

interface NavbarProps {
  onToggleMenu?: () => void;
  sidebarCollapsed?: boolean;
  onToggleCollapse?: () => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
}

export function Navbar({
  onToggleMenu,
  sidebarCollapsed = false,
  onToggleCollapse,
  focusMode = false,
  onToggleFocusMode,
}: NavbarProps) {
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const loadNotifications = async () => {
    try {
      const list = await fetchApi<NotificationItem[]>("/catalog/notifications");
      if (Array.isArray(list)) {
        setNotifications(list);
      }
    } catch {
      // Silencioso caso não autenticado ou expirado
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("olivio-theme");
      const isDark = saved === "dark";
      setDarkMode(isDark);
      document.documentElement.setAttribute("data-bs-theme", isDark ? "dark" : "light");
      document.documentElement.classList.toggle("dark", isDark);
    }

    const openCmd = () => setCmdOpen(true);
    window.addEventListener("olivio:open-command-palette", openCmd);

    async function loadUser() {
      try {
        const user = await fetchApi<UserProfile>("/auth/me");
        setProfile(user);
      } catch {
        setProfile(null);
      }
    }
    loadUser();
    loadNotifications();
    const timer = setInterval(loadNotifications, 12000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("olivio:open-command-palette", openCmd);
    };
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("olivio-theme", next ? "dark" : "light");
      document.documentElement.setAttribute("data-bs-theme", next ? "dark" : "light");
      document.documentElement.classList.toggle("dark", next);
    }
  };

  const handleActionClick = async (notif: NotificationItem) => {
    try {
      if (!notif.is_read) {
        await fetchApi(`/catalog/notifications/${notif.id}/read`, { method: "POST" });
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
        );
      }
    } catch {
      // prossegue navegação
    }
    setShowNotifMenu(false);
    router.push(notif.action_url || "/cronograma");
  };

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("concurso_token");
      localStorage.removeItem("concurso_refresh_token");
    }
    router.push("/login");
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <>
      <header
        className="navbar navbar-expand bg-cream border-bottom border-navy sticky-top px-2 px-sm-3 px-md-4"
        style={{ height: "var(--navbar-height)", zIndex: 1030 }}
      >
        <div className="container-fluid px-0 d-flex align-items-center justify-content-between gap-2">
          {/* Esquerda: Menu Mobile + Recolher Sidebar Desktop + Busca Ctrl+K */}
          <div className="d-flex align-items-center gap-2 flex-grow-1" style={{ maxWidth: "440px", minWidth: 0 }}>
            <button
              type="button"
              onClick={onToggleMenu}
              className="btn btn-sm btn-light d-lg-none p-2 border text-navy rounded-3 flex-shrink-0"
              aria-label="Abrir menu de navegação"
            >
              <Menu className="w-4 h-4" />
            </button>

            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="btn btn-sm btn-light d-none d-lg-inline-flex p-2 border text-navy rounded-3 flex-shrink-0"
                title={sidebarCollapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
                aria-label="Alternar barra lateral"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              ref={searchTriggerRef}
              type="button"
              aria-label="Abrir busca rápida"
              aria-haspopup="dialog"
              aria-expanded={cmdOpen}
              onClick={() => setCmdOpen(true)}
              className="btn btn-sm bg-white border text-secondary d-flex align-items-center justify-content-between gap-2 w-100 px-2.5 px-sm-3 py-1.5 rounded-3 shadow-sm"
              style={{ minWidth: 0 }}
            >
              <span className="d-flex align-items-center gap-2 small text-truncate">
                <Search className="w-4 h-4 text-navy flex-shrink-0" />
                <span className="d-none d-sm-inline text-truncate">
                  Busca rápida (Vade Mecum, Erros, Módulos...)
                </span>
                <span className="d-inline d-sm-none">Buscar...</span>
              </span>
              <kbd
                className="d-none d-md-inline bg-light text-secondary border px-1.5 py-0.5 rounded flex-shrink-0"
                style={{ fontSize: "10px" }}
              >
                Ctrl+K
              </kbd>
            </button>
          </div>

          {/* Direita: Modo Foco + Tema + Feedback + Notificações + Perfil */}
          <div className="d-flex align-items-center gap-1.5 gap-sm-2 position-relative flex-shrink-0">
            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                aria-pressed={focusMode}
                title={focusMode ? "Sair do Modo Foco" : "Ativar Modo Foco (ocultar menus)"}
                aria-label={focusMode ? "Sair do Modo Foco" : "Modo Foco"}
                className={`btn btn-sm rounded-3 d-inline-flex align-items-center gap-1.5 fw-semibold px-2 px-sm-2.5 py-1.5 ${
                  focusMode ? "moy-btn-accent" : "btn-light border text-navy"
                }`}
                style={{ fontSize: "12px" }}
              >
                {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="d-none d-xl-inline">{focusMode ? "Sair do Modo Foco" : "Modo Foco"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              title={darkMode ? "Ativar modo claro" : "Ativar modo escuro"}
              aria-label="Alternar tema"
              className="btn btn-sm btn-light rounded-circle p-2 text-navy border"
            >
              {darkMode ? <Sun className="w-4 h-4 text-navy" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              title="Relatar problema ou enviar sugestão"
              aria-label="Relatar problema"
              className="btn btn-sm btn-light rounded-circle p-2 text-navy border d-none d-sm-inline-flex"
            >
              <MessageSquareWarning className="w-4 h-4" />
            </button>

            <div className="position-relative">
              <button
                type="button"
                aria-label="Notificações"
                onClick={() => setShowNotifMenu((prev) => !prev)}
                className="btn btn-sm btn-light rounded-circle p-2 text-navy border position-relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span
                    className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger text-white"
                    style={{ fontSize: "9px" }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <div
                  className="card shadow-lg border-navy position-absolute end-0 mt-2 rounded-4 overflow-hidden"
                  style={{ width: "min(340px, 90vw)", zIndex: 1080 }}
                >
                  <div className="card-header bg-navy text-white d-flex align-items-center justify-content-between py-2 px-3">
                    <span className="small fw-bold">Notificações da Plataforma</span>
                    <span className="badge bg-white bg-opacity-25 text-white rounded-pill" style={{ fontSize: "10px" }}>
                      {notifications.length}
                    </span>
                  </div>
                  <div className="list-group list-group-flush" style={{ maxHeight: "340px", overflowY: "auto" }}>
                    {notifications.length === 0 ? (
                      <div className="p-3 text-center text-secondary small">
                        Nenhuma notificação no momento.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`list-group-item p-3 ${!n.is_read ? "bg-cream" : "bg-white"}`}
                        >
                          <div className="d-flex align-items-start gap-2 mb-1">
                            <CheckCircle2 className="w-4 h-4 text-navy flex-shrink-0 mt-1" />
                            <div>
                              <div className="fw-bold text-navy small">{n.title}</div>
                              <p className="text-secondary mb-2" style={{ fontSize: "12px" }}>
                                {n.message}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleActionClick(n)}
                                className="btn btn-sm moy-btn-accent w-100"
                                style={{ fontSize: "11px" }}
                              >
                                {n.action_label || "ACESSAR MEU PLANO DE ESTUDOS"}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="vr opacity-25 d-none d-sm-block" />

            <div className="d-flex align-items-center gap-2">
              <a
                href="/perfil"
                title="Meu Perfil, Metas Diárias e Segurança"
                className="rounded-3 bg-navy text-white fw-bold d-flex align-items-center justify-content-center shadow-sm flex-shrink-0 text-decoration-none"
                style={{ width: "34px", height: "34px", fontSize: "13px" }}
              >
                {profile?.full_name ? profile.full_name.charAt(0).toUpperCase() : "M"}
              </a>

              <div className="d-none d-md-flex flex-column">
                <span className="small fw-bold text-navy lh-1">
                  {profile?.full_name || "Aluno MOY"}
                </span>
                <div className="mt-1">
                  <span className="text-secondary" style={{ fontSize: "11px" }}>
                    {profile?.role === "admin" ? "Administrador" : (!profile?.role || profile.role.toLowerCase() === "student" || profile.role.toLowerCase() === "user" ? "Estudante" : profile.role)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-sm moy-btn-logout d-inline-flex align-items-center gap-1 rounded-3"
                title="Encerrar sessão"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="d-none d-lg-inline small">Sair</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} returnFocusRef={searchTriggerRef} />
      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        currentPath={pathname || "/dashboard"}
      />
    </>
  );
}
