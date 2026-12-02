"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, LogOut, Menu, Search, ShieldCheck } from "lucide-react";
import { fetchApi } from "@/lib/api";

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
}

export function Navbar({ onToggleMenu }: NavbarProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);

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
    async function loadUser() {
      try {
        const user = await fetchApi<UserProfile>("/auth/me");
        setProfile(user);
      } catch {
        // Se a chamada falhar ou token expirar, limpa estado para evitar falso positivo
        setProfile(null);
      }
    }
    loadUser();
    loadNotifications();
    const timer = setInterval(loadNotifications, 12000);
    return () => clearInterval(timer);
  }, []);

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

  const isAdmin =
    profile?.role === "admin" || profile?.email === "olyvyus@gmail.com";
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <header
      className="navbar navbar-expand bg-cream border-bottom border-navy sticky-top px-3 px-md-4"
      style={{ height: "64px", zIndex: 1030 }}
    >
      <div className="container-fluid px-0 d-flex align-items-center justify-content-between">
        {/* Botão Menu Mobile + Input Group Bootstrap */}
        <div className="d-flex align-items-center gap-2 gap-sm-3 flex-grow-1" style={{ maxWidth: "420px" }}>
          <button
            type="button"
            onClick={onToggleMenu}
            className="btn btn-sm btn-outline-secondary d-lg-none p-2 border-0 text-navy"
            aria-label="Abrir menu de navegação"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="input-group input-group-sm">
            <span className="input-group-text bg-white border-end-0 text-secondary">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="search"
              placeholder="Buscar concursos, editais, matérias..."
              className="form-control border-start-0 bg-white text-charcoal"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  router.push("/concursos");
                }
              }}
            />
          </div>
        </div>

        {/* Lado Direito: Notificações Persistentes + Perfil Bootstrap */}
        <div className="d-flex align-items-center gap-2 gap-sm-3 position-relative">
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
                style={{ width: "340px", zIndex: 1080 }}
              >
                <div className="card-header bg-navy text-gold d-flex align-items-center justify-content-between py-2 px-3">
                  <span className="small fw-bold">Notificações da Plataforma</span>
                  <span className="badge bg-gold text-navy rounded-pill" style={{ fontSize: "10px" }}>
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
                          <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-1" />
                          <div>
                            <div className="fw-bold text-navy small">{n.title}</div>
                            <p className="text-secondary mb-2" style={{ fontSize: "12px" }}>
                              {n.message}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleActionClick(n)}
                              className="btn btn-sm btn-gold text-navy fw-bold w-100"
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

          <div className="vr opacity-25" />

          <div className="d-flex align-items-center gap-2">
            <div
              className="rounded-3 bg-navy border border-gold text-gold fw-bold d-flex align-items-center justify-content-center shadow-sm"
              style={{ width: "36px", height: "36px", fontSize: "14px" }}
            >
              {profile?.full_name
                ? profile.full_name.charAt(0).toUpperCase()
                : "O"}
            </div>

            <div className="d-none d-sm-flex flex-column">
              <span className="small fw-bold text-navy lh-1">
                {profile?.full_name || "Olívio"}
              </span>
              <div className="mt-1">
                {isAdmin ? (
                  <a
                    href="/admin"
                    className="badge rounded-pill bg-forest text-gold border border-gold d-inline-flex align-items-center gap-1 text-decoration-none"
                    style={{ fontSize: "9px" }}
                    title="Abrir Painel Administrativo de Acessos e Usuários"
                  >
                    <ShieldCheck className="w-2.5 h-2.5 text-emerald" />
                    ADMIN MASTER (PAINEL)
                  </a>
                ) : (
                  <span className="text-secondary" style={{ fontSize: "11px" }}>
                    {profile?.role || "Estudante"}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 ms-1 rounded-3"
              title="Encerrar sessão"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="d-none d-md-inline small">Sair</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
