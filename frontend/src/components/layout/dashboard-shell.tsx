"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Clock, Maximize2, Minimize2, ShieldCheck } from "lucide-react";
import { StudyProvider } from "@/contexts/study-context";
import { QuestionModalProvider } from "@/contexts/question-modal-context";
import { EntitlementsProvider } from "@/contexts/entitlements-context";
import { ActiveStudyContextBar } from "@/components/layout/active-study-context-bar";
import { LegalUpdateBanner } from "@/components/legal/legal-update-banner";
import { SelectPositionModal } from "@/components/modals/select-position-modal";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/layout/navbar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { fetchApi } from "@/lib/api";

interface AccessStatusResponse {
  user_id: string;
  email: string;
  role: string;
  has_access: boolean;
  state: string;
  starts_at?: string | null;
  expires_at?: string | null;
  days_remaining?: number | null;
  hours_remaining?: number | null;
  is_ending_soon?: boolean;
  banner_message?: string | null;
}

const PREMIUM_AI_EXECUTION_ROUTES = [
  "/tutor",
  "/agentes",
  "/questoes",
  "/simulados",
  "/flashcards",
  "/redacao",
];

export function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [emailUnverified, setEmailUnverified] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resendingEmail, setResendingEmail] = useState(false);
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [accessStatus, setAccessStatus] = useState<AccessStatusResponse | null>(null);
  const [forceExpiredNotice, setForceExpiredNotice] = useState(false);
  const [publicPlans, setPublicPlans] = useState<any[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSidebarCollapsed(localStorage.getItem("olivio-sidebar-collapsed") === "true");
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const state = focusMode ? "hidden" : sidebarCollapsed ? "collapsed" : "expanded";
    document.documentElement.dataset.moySidebar = state;
    document.documentElement.dataset.moyMobileDrawer = mobileMenuOpen ? "open" : "closed";
    return () => {
      delete document.documentElement.dataset.moySidebar;
      delete document.documentElement.dataset.moyMobileDrawer;
    };
  }, [focusMode, sidebarCollapsed, mobileMenuOpen]);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("olivio-sidebar-collapsed", String(next));
      }
      return next;
    });
  };

  useEffect(() => {
    async function loadAccess() {
      try {
        const data = await fetchApi<AccessStatusResponse>("/subscriptions/access-status");
        setAccessStatus(data);
        if (!data.has_access) {
          setForceExpiredNotice(true);
          fetchApi<any[]>("/subscriptions/public/plans").then(setPublicPlans).catch(() => {});
        } else {
          setForceExpiredNotice(false);
        }
      } catch {
        // Ignora silenciosamente se sessão pública
      }
    }
    loadAccess();

    const handleExpiredEvent = () => {
      setForceExpiredNotice(true);
    };
    if (typeof window !== "undefined") {
      window.addEventListener("olivio:access-expired", handleExpiredEvent);
      return () => window.removeEventListener("olivio:access-expired", handleExpiredEvent);
    }
  }, [pathname]);

  const isExpiredOrBlocked =
    forceExpiredNotice || (accessStatus !== null && !accessStatus.has_access);
  const isTryingPremiumRoute = PREMIUM_AI_EXECUTION_ROUTES.some(
    (r) => pathname === r || pathname?.startsWith(`${r}/`)
  );

  return (
    <EntitlementsProvider>
    <StudyProvider>
      <QuestionModalProvider>
      <div className="min-vh-100 d-flex flex-column bg-moy-canvas text-charcoal">
        {!focusMode && (
          <Sidebar
            isOpen={mobileMenuOpen}
            collapsed={sidebarCollapsed}
            onClose={() => setMobileMenuOpen(false)}
            userRole={accessStatus?.role}
          />
        )}

        <div
          className={`flex-grow-1 d-flex flex-column olivio-shell-content ${
            sidebarCollapsed ? "is-collapsed" : ""
          } ${focusMode ? "is-focus-mode" : ""}`}
        >
          <Navbar
            onToggleMenu={() => setMobileMenuOpen((prev) => !prev)}
            sidebarCollapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebarCollapse}
            focusMode={focusMode}
            onToggleFocusMode={() => setFocusMode((v) => !v)}
          />
          <ActiveStudyContextBar />

          {accessStatus?.has_access &&
            accessStatus.state === "TRIAL_ACTIVE" &&
            accessStatus.banner_message && (
              <div
                className={`px-3 px-md-4 py-2 border-bottom d-flex align-items-center justify-content-center gap-2 small fw-semibold ${
                  accessStatus.is_ending_soon
                    ? "moy-status-strip"
                    : "bg-navy text-cream border-white border-opacity-10"
                }`}
              >
                <Clock className="w-4 h-4 shrink-0" style={{ color: "#EA731A" }} />
                <span>{accessStatus.banner_message}</span>
              </div>
            )}

          <main id="moy-main-content" tabIndex={-1} className="flex-grow-1 container-fluid olivio-main-container py-3 py-md-4 px-2 px-sm-3 px-md-4">
                      {emailUnverified && (
            <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 py-2 px-3 small rounded-3">
              <span>
                <strong>Confirme seu e-mail para começar a estudar com acesso completo.</strong>{" "}
                {resendMsg || "Enviamos um link de confirmação para sua caixa de entrada."}
              </span>
              <button
                type="button"
                disabled={resendingEmail}
                onClick={async () => {
                  setResendingEmail(true);
                  try {
                    const r = await fetchApi<{ message: string }>("/auth/resend-verification", { method: "POST" });
                    setResendMsg(r.message);
                  } catch (e: any) {
                    setResendMsg(e?.message || "Aguarde alguns minutos para reenviar.");
                  } finally {
                    setResendingEmail(false);
                  }
                }}
                className="btn btn-sm btn-navy fw-semibold"
              >
                {resendingEmail ? "Enviando..." : "Reenviar confirmação"}
              </button>
            </div>
          )}
          <LegalUpdateBanner />
            {isExpiredOrBlocked && isTryingPremiumRoute ? (
              <div className="py-5 my-4">
                <div
                  className="card card-premium bg-white border-2 border-secondary border-opacity-25 rounded-4 p-4 p-sm-5 mx-auto text-center shadow-lg"
                  style={{ maxWidth: "620px" }}
                >
                  <div
                    className="rounded-4 bg-navy border border-secondary border-opacity-25 text-white d-flex align-items-center justify-content-center mx-auto mb-4 shadow-sm"
                    style={{ width: "64px", height: "64px" }}
                  >
                    <ShieldCheck className="w-8 h-8" />
                  </div>

                  <h1 className="h4 fw-extrabold text-navy mb-3">
                    Seu período gratuito foi concluído.
                  </h1>

                  <p className="text-charcoal mb-2">
                    Obrigado por experimentar a nossa plataforma de Inteligência Artificial para concursos públicos.
                  </p>

                  <p className="text-secondary small mb-3">
                    Seus materiais e seu histórico de estudos continuam preservados.
                  </p>

                  <p className="fw-extrabold text-navy mb-4">
                    Escolha um plano para continuar sua preparação com IA ilimitada:
                  </p>
                  {publicPlans.length > 0 && (
                    <div className="row g-3 mb-4 text-start">
                      {publicPlans.map((plan) => (
                        <div className="col-12 col-md-4" key={plan.code}>
                          <div className="border border-secondary border-opacity-25 rounded-3 p-3 h-100 d-flex flex-column justify-content-between bg-light">
                            <div>
                              <div className="fw-extrabold text-navy small">{plan.name}</div>
                              <div className="h5 fw-extrabold text-navy my-1">
                                {plan.pix_price_formatted || plan.price_formatted}
                              </div>
                              {plan.pix_label && (
                                <span className="badge bg-navy text-white mb-2">
                                  {plan.pix_label}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setForceExpiredNotice(false);
                                router.push(`/assinatura?plano=${plan.code.toLowerCase()}`);
                              }}
                              className="btn btn-sm btn-navy w-100 fw-bold mt-2"
                            >
                              Assinar com AbacatePay
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setForceExpiredNotice(false);
                        router.push("/dashboard");
                      }}
                      className="btn btn-navy px-4 py-2.5 rounded-3 fw-extrabold shadow-sm"
                    >
                      VOLTAR AO MEU PAINEL
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              children
            )}
          </main>
        </div>

        {!focusMode && <MobileBottomNav />}
        <SelectPositionModal />
        {accessStatus &&
          !accessStatus.has_access &&
          !["/assinatura", "/perfil", "/privacidade-e-dados", "/preferencias-de-cookies", "/contato", "/suporte", "/verificar-contrato"].some(
            (allowed) => pathname === allowed || pathname?.startsWith(`${allowed}/`)
          ) && (() => {
            const accessState = String(accessStatus.state || "TRIAL_EXPIRED").toUpperCase();
            const isAdminBlocked = accessState === "ACCESS_BLOCKED" || accessState === "SUSPENDED" || accessState === "BLOCKED";
            const isPaymentPending = accessState === "PAYMENT_PENDING";
            const isSubExpired = accessState === "SUBSCRIPTION_EXPIRED";
            const modalBadge = isAdminBlocked
              ? "Acesso administrativo suspenso"
              : isPaymentPending
              ? "Pagamento PIX pendente"
              : isSubExpired
              ? "Assinatura expirada"
              : "Período de teste gratuito encerrado";
            const modalTitle = isAdminBlocked
              ? "Sua conta está temporariamente suspensa"
              : isPaymentPending
              ? "Seu pagamento PIX está pendente"
              : isSubExpired
              ? "Sua assinatura MOY expirou"
              : "Seu teste grátis de 7 dias terminou";
            const modalDesc = isAdminBlocked
              ? "O acesso aos módulos de estudo foi suspenso administrativamente. Entre em contato com suporte@moy.ia.br para regularização."
              : isPaymentPending
              ? "Conclua ou verifique o pagamento PIX em Minha Assinatura para liberar imediatamente seus estudos."
              : isSubExpired
              ? "Escolha um dos planos abaixo para renovar seu acesso via PIX na AbacatePay. Todo o seu progresso foi preservado."
              : "Escolha uma das 3 opções abaixo para continuar seus estudos na MOY com checkout seguro via AbacatePay. Todo o seu progresso foi preservado.";
            return (
          <div
            className="fixed inset-0 z-[1150] bg-[#082446]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="trial-expired-modal-title"
            data-testid="trial-expired-purchase-modal"
          >
            <div className="w-full max-w-4xl rounded-3xl bg-white border border-[#082446]/15 p-6 sm:p-8 shadow-2xl space-y-6 my-auto">
              <div className="text-center space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EA731A]/15 text-[#082446] text-xs font-extrabold uppercase tracking-wider">
                  {modalBadge}
                </span>
                <h2
                  id="trial-expired-modal-title"
                  className="text-2xl sm:text-3xl font-extrabold text-[#082446] tracking-tight"
                >
                  {modalTitle}
                </h2>
                <p className="text-sm text-[#082446]/75 max-w-xl mx-auto">
                  {modalDesc}
                </p>
              </div>

              {isAdminBlocked ? (
                <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 text-center space-y-3">
                  <p className="text-sm font-medium text-[#082446]">
                    Enquanto o bloqueio administrativo estiver ativo, não é possível contratar um novo plano para contornar a restrição.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <a
                      href="mailto:suporte@moy.ia.br"
                      className="inline-flex items-center justify-center rounded-xl bg-[#082446] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0d3566]"
                    >
                      Falar com suporte@moy.ia.br
                    </a>
                    <button
                      type="button"
                      onClick={() => router.push("/perfil")}
                      className="inline-flex items-center justify-center rounded-xl border border-[#082446]/20 bg-white px-4 py-2.5 text-sm font-bold text-[#082446] hover:bg-[#F4F1E8]"
                    >
                      Minha conta
                    </button>
                  </div>
                </div>
              ) : isPaymentPending ? (
                <div className="rounded-2xl border border-[#EA731A]/30 bg-[#F4F1E8]/60 p-5 text-center space-y-3">
                  <button
                    type="button"
                    onClick={() => router.push("/assinatura")}
                    className="inline-flex items-center justify-center rounded-xl bg-[#EA731A] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#d86512]"
                  >
                    Acompanhar pagamento PIX →
                  </button>
                </div>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    code: "trimestral",
                    badge: "RETA FINAL · 3 MESES",
                    name: "Plano Trimestral",
                    discount: "5% OFF no PIX",
                    oldPrice: "R$ 129,90",
                    price: "R$ 123,40",
                    monthly: "Equivalente a R$ 41,13/mês",
                    cta: "Assinar com 5% OFF",
                    featured: false,
                  },
                  {
                    code: "semestral",
                    badge: "MAIS ESCOLHIDO · 6 MESES",
                    name: "Plano Semestral",
                    discount: "8% OFF no PIX",
                    oldPrice: "R$ 239,90",
                    price: "R$ 220,71",
                    monthly: "Equivalente a R$ 36,79/mês",
                    cta: "Assinar com 8% OFF",
                    featured: false,
                  },
                  {
                    code: "anual",
                    badge: "APROVAÇÃO TOTAL · 12 MESES",
                    name: "Plano Anual",
                    discount: "10% OFF no PIX",
                    oldPrice: "R$ 399,90",
                    price: "R$ 359,91",
                    monthly: "Equivalente a R$ 29,99/mês",
                    cta: "Garantir Anual (10% OFF)",
                    featured: true,
                  },
                ].map((opt) => (
                  <div
                    key={opt.code}
                    data-testid={`trial-modal-plan-${opt.code}`}
                    className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border-2 ${
                      opt.featured
                        ? "border-[#EA731A] bg-[#082446] text-white shadow-lg"
                        : "border-[#082446]/15 bg-[#F4F1E8]/50 text-[#082446]"
                    }`}
                  >
                    <div className="space-y-2">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                          opt.featured
                            ? "bg-[#EA731A] text-[#082446]"
                            : "bg-[#082446] text-white"
                        }`}
                      >
                        {opt.badge}
                      </span>
                      <h3 className="text-lg font-extrabold">{opt.name}</h3>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold px-2 py-0.5 rounded bg-[#EA731A]/20 text-[#EA731A]">
                          {opt.discount}
                        </span>
                        <span className="line-through opacity-60">{opt.oldPrice}</span>
                      </div>
                      <div className="text-3xl font-black tracking-tight">{opt.price}</div>
                      <p className={`text-xs ${opt.featured ? "text-white/80" : "text-[#082446]/70"}`}>
                        {opt.monthly} · PIX via AbacatePay
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid={`trial-modal-cta-${opt.code}`}
                      onClick={() => {
                        setForceExpiredNotice(false);
                        router.push(`/assinatura?plan=${opt.code}`);
                      }}
                      className={`w-full py-3 px-4 rounded-xl font-extrabold text-sm transition ${
                        opt.featured
                          ? "bg-[#EA731A] hover:bg-[#d86512] text-[#082446]"
                          : "bg-[#082446] hover:bg-[#0d3566] text-white"
                      }`}
                    >
                      {opt.cta} →
                    </button>
                  </div>
                ))}
              </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#082446]/10 pt-4 text-xs text-[#082446]/70">
                <div className="flex items-center gap-4">
                  <button type="button" onClick={() => router.push("/perfil")} className="underline hover:text-[#082446]">
                    Minha conta
                  </button>
                  <button type="button" onClick={() => router.push("/privacidade-e-dados")} className="underline hover:text-[#082446]">
                    Privacidade e dados
                  </button>
                  <a href="mailto:suporte@moy.ia.br" className="underline hover:text-[#082446]">
                    Suporte
                  </a>
                </div>
                <button
                  type="button"
                  data-testid="trial-modal-logout-btn"
                  onClick={async () => {
                    try {
                      await fetchApi("/auth/logout", { method: "POST" });
                    } catch {
                      // ignore
                    }
                    router.push("/login");
                  }}
                  className="font-bold text-[#082446] hover:text-[#EA731A]"
                >
                  Sair da conta
                </button>
              </div>
            </div>
          </div>
            );
          })()}
      </div>
          </QuestionModalProvider>
    </StudyProvider>
    </EntitlementsProvider>
  );
}
