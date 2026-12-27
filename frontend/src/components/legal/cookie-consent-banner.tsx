"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  recordJourney,
  applyConsentToGoogle,
  getSavedCookiePreferences,
  saveCookiePreferences,
} from "@/lib/cookie-consent";
import { ShieldCheck, Sliders } from "lucide-react";

export function CookieConsentBanner() {
  const pathname = usePathname();
  useEffect(() => {
    const observe = () => {
      if (pathname === "/") recordJourney("visit");
      if (pathname === "/register") recordJourney("register");
    };
    const click = (e: MouseEvent) => {
      if (pathname === "/" && e.target instanceof Element && e.target.closest('a[href="/register?trial=7d"]')) recordJourney("cta");
    };
    observe();
    window.addEventListener("olivio:cookie-consent-changed", observe);
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("olivio:cookie-consent-changed", observe);
      document.removeEventListener("click", click);
    };
  }, [pathname]);
  const [visible, setVisible] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [functional, setFunctional] = useState(true);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const saved = getSavedCookiePreferences();
    if (saved) {
      applyConsentToGoogle(saved);
      setVisible(false);
    } else {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleAcceptAll = async () => {
    setSaving(true);
    await saveCookiePreferences({ functional: true, analytics: true, marketing: true }, "accept_all");
    setSaving(false);
    setVisible(false);
  };

  const handleEssentialOnly = async () => {
    setSaving(true);
    await saveCookiePreferences({ functional: false, analytics: false, marketing: false }, "essential_only");
    setSaving(false);
    setVisible(false);
  };

  const handleSaveCustom = async () => {
    setSaving(true);
    await saveCookiePreferences({ functional, analytics, marketing }, "custom");
    setSaving(false);
    setVisible(false);
  };

  const isAuthOrPublic =
    !pathname ||
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/redefinir-senha") ||
    pathname.startsWith("/verificar-email");

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Preferências de cookies"
      className={`position-fixed bottom-0 start-0 end-0 p-2 p-md-3 d-print-none ${
        isAuthOrPublic ? "" : "moy-cookie-dock"
      }`}
      style={{ zIndex: isAuthOrPublic ? 1080 : undefined, pointerEvents: "none" }}
    >
      <div
        className="container moy-surface-notice moy-cookie-card rounded-4 shadow-lg p-3 p-md-4"
        style={{
          maxWidth: isAuthOrPublic ? "960px" : "860px",
          pointerEvents: "auto",
        }}
      >
        <div className="d-flex flex-column gap-3">
          <div className="d-flex align-items-start gap-3">
            <div
              className="rounded-3 p-2 flex-shrink-0"
              style={{ backgroundColor: "rgba(234, 115, 26, 0.14)" }}
            >
              <ShieldCheck size={20} style={{ color: "#EA731A" }} aria-hidden="true" />
            </div>
            <div>
              <h2 className="h6 fw-bold text-navy mb-1">Sua privacidade importa</h2>
              <p className="small text-charcoal mb-0" style={{ lineHeight: 1.55 }}>
                Utilizamos cookies para garantir o funcionamento da plataforma e, conforme suas preferências, melhorar sua experiência de navegação. Você pode escolher quais cookies deseja permitir. Consulte nossa{" "}
                <Link href={process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL === "true" ? "/politica-de-privacidade-moy" : "/politica-de-privacidade"} className="text-forest fw-semibold text-decoration-underline">
                  Política de Privacidade
                </Link>{" "}
                e a{" "}
                <Link href="/preferencias-de-cookies" className="text-forest fw-semibold text-decoration-underline">
                  Central de Cookies
                </Link>
                .
              </p>
            </div>
          </div>

          {showCustom && (
            <div
              className="moy-surface-subtle rounded-3 p-3 d-flex flex-column gap-2 small"
            >
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <strong className="text-navy">Essenciais</strong>
                  <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                    Autenticação, segurança e funcionamento básico. Sempre ativos.
                  </div>
                </div>
                <span className="badge bg-navy text-cream">Obrigatórios</span>
              </div>

              <label className="d-flex justify-content-between align-items-center pt-2 border-top" style={{ cursor: "pointer" }}>
                <div>
                  <strong className="text-navy">Funcionalidade e personalização</strong>
                  <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                    Tema claro/escuro e preferências da interface de estudo.
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={functional}
                  onChange={(e) => setFunctional(e.target.checked)}
                />
              </label>

              <label className="d-flex justify-content-between align-items-center pt-2 border-top" style={{ cursor: "pointer" }}>
                <div>
                  <strong className="text-navy">Análise e desempenho</strong>
                  <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                    Métricas agregadas de navegação e desempenho das páginas.
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                />
              </label>

              <label className="d-flex justify-content-between align-items-center pt-2 border-top" style={{ cursor: "pointer" }}>
                <div>
                  <strong className="text-navy">Marketing e publicidade</strong>
                  <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                    Medição de campanhas e atribuição de anúncios.
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                />
              </label>
            </div>
          )}

          {/* Botões com destaque visual equivalente (sem dark patterns) */}
          <div className="d-flex flex-wrap gap-2 justify-content-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowCustom((prev) => !prev)}
              className="btn btn-sm btn-outline-secondary px-3 py-2 d-inline-flex align-items-center gap-1.5"
            >
              <Sliders size={14} />
              <span>{showCustom ? "Ocultar opções" : "Personalizar preferências"}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleEssentialOnly}
              className="btn btn-sm btn-outline-navy px-3 py-2 fw-semibold"
            >
              Apenas essenciais
            </button>
            {showCustom ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCustom}
                className="btn btn-sm btn-navy px-3 py-2 fw-semibold"
              >
                Salvar minhas escolhas
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleAcceptAll}
                className="btn btn-sm btn-navy px-3 py-2 fw-semibold"
              >
                Aceitar todos
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
