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
import { recordJourney } from "@/lib/cookie-consent";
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
  const [publicPlans, setPublicPlans] = useState<any[]>([]);
  const [trialProgress, setTrialProgress] = useState<Record<string, any> | null>(null);
  const [trialProgressLoaded, setTrialProgressLoaded] = useState(false);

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

  useEffect(() => {
    const modal = document.querySelector<HTMLElement>('[data-testid="trial-expired-purchase-modal"]');
    if (modal) {
      recordJourney("modal");
      modal.focus();
    }
  }, [accessStatus, pathname]);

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
        const isTrialExpired = !data.has_access && String(data.state).toUpperCase() === "TRIAL_EXPIRED" && String(data.role).toLowerCase() !== "admin";
        setTrialProgress(null);
        setTrialProgressLoaded(false);
        if (isTrialExpired || data.state === "TRIAL_ACTIVE") {
          void fetchApi<Record<string,any>>("/subscriptions/trial-progress")
            .then(setTrialProgress).catch(() => setTrialProgress(null)).finally(() => setTrialProgressLoaded(true));
        }
        if (isTrialExpired) {
          setPublicPlans(await fetchApi<any[]>("/subscriptions/public/plans"));
        } else setPublicPlans([]);
      } catch {
        // Falhas de leitura mantêm o conteúdo indisponível sem inventar estado comercial.
      }
    }
    loadAccess();

    const handleExpiredEvent = () => {
      loadAccess();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("olivio:access-expired", handleExpiredEvent);
      return () => window.removeEventListener("olivio:access-expired", handleExpiredEvent);
    }
  }, [pathname]);

  const isExpiredOrBlocked = accessStatus !== null && !accessStatus.has_access;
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
            <section className="py-5 my-4" aria-labelledby="access-unavailable-heading">
              <div className="card card-premium bg-white border-2 border-secondary border-opacity-25 rounded-4 p-4 p-sm-5 mx-auto text-center shadow-lg" style={{ maxWidth: "620px" }}>
                <div className="rounded-4 bg-navy text-white d-flex align-items-center justify-content-center mx-auto mb-4 shadow-sm" style={{ width: "64px", height: "64px" }}><ShieldCheck className="w-8 h-8" /></div>
                <h1 id="access-unavailable-heading" className="h4 font-extrabold text-navy mb-3">
                  {String(accessStatus?.state).toUpperCase() === "TRIAL_EXPIRED" ? "Seu período gratuito foi concluído." : String(accessStatus?.state).toUpperCase() === "PAYMENT_PENDING" ? "Seu pagamento ainda está pendente." : String(accessStatus?.state).toUpperCase() === "SUBSCRIPTION_EXPIRED" ? "Sua assinatura está expirada." : "Seu acesso está indisponível no momento."}
                </h1>
                <p className="text-secondary mb-4">{String(accessStatus?.state).toUpperCase() === "TRIAL_EXPIRED" ? "Seu histórico permanece associado à conta. Consulte as condições disponíveis para continuar." : "Consulte o estado da sua conta ou fale com o suporte."}</p>
                <button type="button" onClick={() => router.push("/assinatura")} className="btn btn-navy px-4 py-2.5 rounded-3 fw-bold">Minha Assinatura</button>
              </div>
            </section>
          ) : (
            <>
              {accessStatus?.state === "TRIAL_ACTIVE" && trialProgress && <aside className="rounded-xl p-3 mb-3 bg-[#F4F1E8] text-[#082446]">
                Dia {trialProgress.day} de 7 · {[
                  "Envie seu edital ou confira seu cronograma.",
                  trialProgress.completed ? "Continue a próxima sessão." : "Comece uma sessão de estudos.",
                  trialProgress.simulations ? "Reveja seu simulado." : "Experimente um simulado.",
                  "Conheça o Raio-X da banca.",
                  trialProgress.attempts ? "Consulte seu desempenho." : "Responda uma questão para acompanhar seu desempenho.",
                  "Seu teste está perto do fim. Você não será cobrado automaticamente.",
                  "Último dia do teste. Sessões concluídas: " + trialProgress.completed + ". Questões respondidas: " + trialProgress.attempts + "."
                ][Number(trialProgress.day)-1]}
              </aside>}
              {children}
            </>
          )}
          </main>
        </div>

        {!focusMode && <MobileBottomNav />}
        {accessStatus?.has_access && <SelectPositionModal />}
        {accessStatus &&
          !accessStatus.has_access &&
          String(accessStatus.state).toUpperCase() === "TRIAL_EXPIRED" &&
          String(accessStatus.role).toLowerCase() !== "admin" &&
          !["/assinatura", "/perfil", "/privacidade-e-dados", "/preferencias-de-cookies", "/contato", "/suporte", "/verificar-contrato"].some(
            (allowed) => pathname === allowed || pathname?.startsWith(`${allowed}/`)
          ) && (
          <div className="fixed inset-0 z-[1150] bg-[#082446]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="trial-expired-modal-title" data-testid="trial-expired-purchase-modal">
            <div className="w-full max-w-5xl rounded-3xl bg-white border border-[#082446]/15 p-5 sm:p-8 shadow-2xl space-y-5 my-auto max-h-[96vh] overflow-y-auto">
              <div className="text-center space-y-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EA731A]/15 text-[#082446] text-xs font-extrabold uppercase tracking-wider">Seu teste gratuito terminou</span>
                <h2 id="trial-expired-modal-title" className="text-2xl sm:text-3xl font-extrabold text-[#082446] tracking-tight">Não pare agora. Sua aprovação está mais perto!</h2>
                <p className="text-sm text-[#082446]/75 max-w-2xl mx-auto">Seus 7 dias gratuitos terminaram. Escolha seu plano e continue sua preparação de onde parou.</p>
                <p className="text-sm font-semibold text-[#082446]">Seu progresso e histórico de estudos serão preservados.</p>
              </div>

              <section className="rounded-2xl border border-[#082446]/10 bg-[#F4F1E8]/65 p-4 sm:p-5" aria-labelledby="trial-progress-heading" data-testid="trial-progress-report">
                <h3 id="trial-progress-heading" className="text-lg font-extrabold text-[#082446] mb-3">Veja o que você conquistou nesta semana</h3>
                {!trialProgressLoaded ? <p role="status" className="text-sm text-[#082446]/70 mb-0">Carregando seu resumo de estudos…</p> : (() => {
                  if (!trialProgress) return <p>Resumo temporariamente indisponível. Você pode consultar os planos.</p>;
                  const hours = Math.round(trialProgress.seconds / 36) / 100;
                  const completed = Number(trialProgress.completed);
                  const attempts = Number(trialProgress.attempts);
                  const accuracy = Number(trialProgress.accuracy);
                  const simulations = Number(trialProgress.simulations);
                  const anyActivity = hours > 0 || completed > 0 || attempts > 0 || simulations > 0;
                  return anyActivity ? (
                    <>
                      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                        {[ ["Tempo estudado", hours > 0 ? `${hours.toLocaleString("pt-BR")} h` : "Sem registro"], ["Atividades concluídas", String(completed)], ["Questões respondidas", String(attempts)], ["Aproveitamento", attempts > 0 ? `${accuracy}%` : "Sem registro"], ["Simulados concluídos", String(simulations)] ].map(([label, value]) => <div key={label} className="rounded-xl bg-white p-3"><dt className="text-xs text-[#082446]/65">{label}</dt><dd className="text-lg font-extrabold text-[#082446] mb-0">{value}</dd></div>) }
                      </dl>
                      <p className="text-sm font-semibold text-[#082446] mb-0">Você já começou a construir sua aprovação. Continue avançando com a MOY.</p>
                    </>
                  ) : <p className="text-sm text-[#082446]/75 mb-0">Ainda não há atividades registradas nesta conta. Escolha um plano para começar sua preparação e construir seu histórico de estudos.</p>;
                })()}
              </section>

              <section aria-labelledby="trial-plan-options-heading">
                <h3 id="trial-plan-options-heading" className="text-lg font-extrabold text-[#082446] mb-3">Planos para continuar sua preparação</h3>
                {publicPlans.length ? <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {publicPlans.map((plan) => (
                    <article key={plan.code} data-testid={`trial-modal-plan-${String(plan.code).toLowerCase()}`} className={`rounded-2xl p-4 flex flex-col gap-3 border-2 ${String(plan.code).toUpperCase() === "ANUAL" ? "border-[#EA731A] bg-[#082446] text-white" : "border-[#082446]/15 bg-white text-[#082446]"}`}>
                      <div>
                        <h4 className="text-lg font-extrabold mb-1">{plan.name}</h4>
                        <p className="text-xs mb-1">Acesso por {plan.duration_months} meses</p>
                        <p className="text-2xl font-black mb-1">{plan.price_formatted}</p>
                        <p className="text-xs mb-2">Valor de referência pelo período integral</p>
                        {Number(plan.pix_discount_percentage) > 0 && <p className="text-sm font-bold mb-1">PIX: {plan.pix_price_formatted} · {plan.pix_discount_percentage}% de desconto</p>}
                        <p className="text-xs mb-2">Equivalente a {plan.monthly_equivalent_formatted} por mês; não é cobrança mensal.</p>
                        <ul className="list-disc pl-5 text-xs space-y-1">{(plan.benefits || []).map((benefit: string) => <li key={benefit}>{benefit}</li>)}</ul>
                      </div>
                      <div className="mt-auto space-y-2">
                        {plan.checkout_enabled ? <button type="button" data-testid={`trial-modal-pix-${String(plan.code).toLowerCase()}`} onClick={() => router.push(`/assinatura?plan=${encodeURIComponent(plan.code)}&payment_method=pix`)} className="w-full py-2.5 px-3 rounded-xl bg-[#EA731A] text-[#082446] font-extrabold text-sm">Pagar com PIX</button> : <p className="text-xs mb-0" role="status">A contratação será liberada após a ativação comercial e o aceite do contrato.</p>}
                        {plan.card_checkout_enabled ? <button type="button" data-testid={`trial-modal-card-${String(plan.code).toLowerCase()}`} onClick={() => router.push(`/assinatura?plan=${encodeURIComponent(plan.code)}&payment_method=card`)} className="w-full py-2.5 px-3 rounded-xl bg-[#082446] text-white font-bold text-sm">Cartão de crédito · Consultar parcelas</button> : <p className="text-xs mb-0">Cartão indisponível até homologação das condições da conta.</p>}
                      </div>
                    </article>
                  ))}
                </div> : <p className="text-sm text-[#082446]/70" role="status">Os planos estão temporariamente indisponíveis. Você ainda pode consultar sua conta ou o suporte.</p>}
              </section>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#082446]/10 pt-4 text-xs text-[#082446]/70">
                <div className="flex flex-wrap items-center gap-4">
                  <button type="button" onClick={() => router.push("/assinatura")} className="underline hover:text-[#082446]">Minha assinatura</button>
                  <button type="button" onClick={() => router.push("/perfil")} className="underline hover:text-[#082446]">Minha conta</button>
                  <button type="button" onClick={() => router.push("/privacidade-e-dados")} className="underline hover:text-[#082446]">Privacidade e dados</button>
                  <button type="button" onClick={() => router.push("/contato")} className="underline hover:text-[#082446]">Suporte</button>
                </div>
                <button type="button" data-testid="trial-modal-logout-btn" onClick={async () => { try { await fetchApi("/auth/logout", { method: "POST" }); } catch { /* logout segue para login */ } router.push("/login"); }} className="font-bold text-[#082446] hover:text-[#EA731A]">Sair da conta</button>
              </div>
            </div>
          </div>
        )}
      </div>
          </QuestionModalProvider>
    </StudyProvider>
    </EntitlementsProvider>
  );
}
