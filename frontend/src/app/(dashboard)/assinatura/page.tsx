"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Download, RefreshCw, ShieldCheck, Sparkles, X, Zap } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { clearPendingPlan, normalizeAllowedPlan, readPendingPlan } from "@/lib/pending-plan";
import { PLAN_OFFERS } from "@/lib/plan-offers";
import { trackMarketingEvent } from "@/lib/tracking";
import { PlanLockBadge, useEntitlements } from "@/contexts/entitlements-context";
import {
  ContractCheckoutModal,
  type AcceptAndCheckoutResponse,
} from "@/components/contracts/contract-checkout-modal";
import {
  MyContractsSection,
  downloadAuthenticatedContractPdf,
} from "@/components/contracts/my-contracts-section";

interface QuotaItem {
  key: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
}

interface MyUsageResponse {
  month_label: string;
  role: string;
  access: {
    has_access: boolean;
    state: string;
    days_remaining?: number | null;
    banner_message?: string | null;
  };
  quotas: QuotaItem[];
}

interface PublicPlan {
  code: string;
  name: string;
  duration_months?: number;
  price_formatted?: string;
  price_cents?: number;
  pix_price_cents?: number;
  pix_price_formatted?: string;
  pix_label?: string;
  payment_provider?: string;
}

interface AbacateCheckoutResult {
  payment_id: string;
  plan_code: string;
  mode?: string;
  url?: string;
  pix_copy_paste?: string;
  pix_qr_code_url?: string;
  value?: number;
  status?: string;
  contract_id?: string;
  contract_number?: string;
  verification_code?: string;
}

export default function AssinaturaPage() {
  const [usage, setUsage] = useState<MyUsageResponse | null>(null);
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [pauseBusy, setPauseBusy] = useState(false);
  const [pauseMsg, setPauseMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [checkoutBusyPlan, setCheckoutBusyPlan] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [card, setCard] = useState(false);
  const [activePix, setActivePix] = useState<AbacateCheckoutResult | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [checkingPix, setCheckingPix] = useState(false);
  const [contractModalPlan, setContractModalPlan] = useState<string | null>(null);
  const [contractsRefresh, setContractsRefresh] = useState(0);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelRefund, setCancelRefund] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelResult, setCancelResult] = useState<{
    protocol: string;
    status: string;
    request_type?: string;
    within_7_days_cdc: boolean;
    message?: string;
    idempotent_replay?: boolean;
    duplicate_pending?: boolean;
  } | null>(null);
  const [cancelHistory, setCancelHistory] = useState<Array<{
    protocol: string;
    status: string;
    request_type: string;
    within_withdrawal_window: boolean;
    created_at: string | null;
  }>>([]);
  const { entitlements, hasFeature, refreshEntitlements, openUpgradeModal } = useEntitlements();

  const openCancelModal = async () => {
    setCancelModalOpen(true);
    setCancelError(null);
    setCancelResult(null);
    try {
      const history = await fetchApi<typeof cancelHistory>("/privacy/me/cancellation-requests");
      setCancelHistory(Array.isArray(history) ? history : []);
    } catch {
      setCancelHistory([]);
    }
  };

  const handleSubmitCancellation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cancelBusy) return;
    setCancelBusy(true);
    setCancelError(null);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `cancel-${Date.now()}`;
      const res = await fetchApi<{
        protocol: string;
        status: string;
        request_type?: string;
        within_7_days_cdc: boolean;
        message?: string;
        idempotent_replay?: boolean;
        duplicate_pending?: boolean;
      }>("/privacy/me/cancel-subscription", {
        method: "POST",
        body: JSON.stringify({
          reason: cancelReason.trim() || "Solicitação do usuário",
          request_refund_cdc_art49: cancelRefund,
          idempotency_key: idempotencyKey,
        }),
      });
      setCancelResult(res);
      setCancelReason("");
      try {
        const history = await fetchApi<typeof cancelHistory>("/privacy/me/cancellation-requests");
        setCancelHistory(Array.isArray(history) ? history : []);
      } catch {
        // histórico é complementar
      }
    } catch (err: any) {
      setCancelError(err?.message || "Não foi possível registrar a solicitação de cancelamento.");
    } finally {
      setCancelBusy(false);
    }
  };

  const handleOpenContractCheckout = (planCode: string) => {
    setCheckoutError(null);
    setCopiedPix(false);
    setContractModalPlan(planCode);
    const chosen = plans.find((p) => p.code.toUpperCase() === planCode.toUpperCase());
    trackMarketingEvent("begin_checkout", {
      plan_code: planCode,
      value: chosen?.price_cents ? Number((chosen.price_cents / 100).toFixed(2)) : 0,
      currency: "BRL",
    });
  };

  const handleContractAccepted = (result: AcceptAndCheckoutResponse, planCode: string) => {
    setContractModalPlan(null);
    setContractsRefresh((prev) => prev + 1);
    const ck = result.checkout;
    if (ck.mode === "hosted_checkout" && ck.url) {
      window.open(ck.url, "_blank", "noopener,noreferrer");
    }
    if (ck.mode === "card") {
      setCheckoutError(["FAILED","DECLINED","CANCELLED"].includes(ck.status || "") ? "Pagamento recusado." : "Aguardando confirmação do cartão. Consulte Minha Assinatura.");
      return;
    }
    setActivePix({
      ...ck,
      plan_code: planCode,
      contract_id: result.contract.contract_id,
      contract_number: result.contract.contract_number,
      verification_code: result.contract.verification_code,
    });
  };

  const handleCheckPixStatus = async () => {
    if (!activePix?.payment_id) return;
    setCheckingPix(true);
    setCheckoutError(null);
    try {
      const res = await fetchApi<{ status?: string }>(`/subscriptions/pix/status/${activePix.payment_id}`);
      const newStatus = res.status || activePix.status || "PENDING";
      setActivePix((prev) => (prev ? { ...prev, status: newStatus } : prev));
      if (newStatus === "PAID" || newStatus === "COMPLETED") {
        const chosen = plans.find((p) => p.code.toUpperCase() === activePix.plan_code.toUpperCase());
        trackMarketingEvent("purchase", {
          plan_code: activePix.plan_code,
          payment_method: "pix",
          value: chosen && (chosen.pix_price_cents || chosen.price_cents) ? Number((((chosen.pix_price_cents || chosen.price_cents) || 0) / 100).toFixed(2)) : 0,
          currency: "BRL",
        });
        await Promise.all([loadData(), refreshEntitlements()]);
      }
    } catch (err: any) {
      setCheckoutError(err?.message || "Não foi possível verificar o status do PIX agora.");
    } finally {
      setCheckingPix(false);
    }
  };


  useEffect(() => {
    if (!activePix?.payment_id) return;
    const st = (activePix.status || "PENDING").toUpperCase();
    if (st === "PAID" || st === "COMPLETED" || st === "EXPIRED" || st === "CANCELLED") return;
    let polls = 0;
    const interval = setInterval(async () => {
      polls += 1;
      if (polls > 120) {
        clearInterval(interval);
        return;
      }
      try {
        const res = await fetchApi<{ status?: string }>(`/subscriptions/pix/status/${activePix.payment_id}`);
        const nextSt = (res.status || "PENDING").toUpperCase();
        if (nextSt !== st) {
          setActivePix((prev) => (prev ? { ...prev, status: nextSt } : prev));
          if (nextSt === "PAID" || nextSt === "COMPLETED") {
            const chosen = plans.find((p) => p.code.toUpperCase() === activePix.plan_code.toUpperCase());
            trackMarketingEvent("purchase", {
              plan_code: activePix.plan_code,
              payment_method: "pix",
              value: chosen && (chosen.pix_price_cents || chosen.price_cents) ? Number((((chosen.pix_price_cents || chosen.price_cents) || 0) / 100).toFixed(2)) : 0,
              currency: "BRL",
            });
            await Promise.all([loadData(), refreshEntitlements()]);
            clearInterval(interval);
          }
        }
      } catch {
        /* polling silencioso */
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [activePix?.payment_id, activePix?.status]);

  const handlePauseToggle = async () => {
    if (!entitlements?.is_paused && !hasFeature("subscription_pause_30d")) {
      openUpgradeModal({ feature: "subscription_pause_30d" });
      return;
    }
    setPauseBusy(true);
    setPauseMsg(null);
    try {
      const endpoint = entitlements?.is_paused ? "/subscriptions/resume" : "/subscriptions/pause";
      const res = await fetchApi<{ message?: string }>(endpoint, { method: "POST" });
      setPauseMsg({ type: "success", text: res.message || "Status de pausa atualizado com sucesso!" });
      await Promise.all([loadData(), refreshEntitlements()]);
    } catch (err: any) {
      setPauseMsg({ type: "error", text: err?.message || "Não foi possível atualizar a pausa." });
    } finally {
      setPauseBusy(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [u, p] = await Promise.all([
        fetchApi<MyUsageResponse>("/subscriptions/my-usage"),
        fetchApi<PublicPlan[]>("/subscriptions/public/plans").catch(() => []),
      ]);
      setUsage(u);
      setPlans(p);
    } catch (err) {
      console.error("Erro ao carregar assinatura:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || plans.length === 0 || contractModalPlan) return;
    const sp = new URLSearchParams(window.location.search);
    const requested =
      normalizeAllowedPlan(sp.get("plan") || sp.get("plano")) ||
      readPendingPlan();
    if (!requested) return;
    const matched = plans.find((p) => p.code.toLowerCase() === requested);
    if (matched) {
      clearPendingPlan();
      setCard(sp.get("payment_method")==="card");
      handleOpenContractCheckout(matched.code);
    }
  }, [plans]);

  const stateLabels: Record<string, string> = {
    TRIAL_ACTIVE: "Período Gratuito Ativo (7 Dias)",
    SUBSCRIPTION_ACTIVE: "Assinatura Premium Ativa",
    SUBSCRIPTION_PAUSED: "Assinatura Pausada (Dias Congelados)",
    ACCESS_GRANTED_ADMIN: "Acesso Concedido",
    PAID_ACTIVE: "Assinatura Premium Ativa",
    ADMIN_BYPASS: "Acesso Administrativo Ilimitado",
    TRIAL_EXPIRED: "Período Gratuito Encerrado",
    ACCESS_BLOCKED: "Acesso Suspenso",
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="card bg-navy text-cream border border-gold rounded-4 p-4 shadow-sm">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-inline-flex align-items-center gap-2 badge rounded-pill bg-forest text-gold border border-gold px-3 py-1 mb-2">
              <CreditCard className="w-3.5 h-3.5" />
              <span>MINHA ASSINATURA & CONSUMO DE IA</span>
            </div>
            <h1 className="h4 fw-extrabold text-cream mb-1">
              Minha Assinatura
            </h1>
            <p className="small text-cream opacity-75 mb-0">
              Acompanhe em tempo real o uso dos recursos de Inteligência Artificial no mês ({usage?.month_label || "--"}) e gerencie seu acesso.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="btn btn-sm btn-gold text-navy fw-bold d-inline-flex align-items-center gap-1"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Atualizar Uso</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card bg-white border border-gold rounded-4 p-5 text-center text-secondary">
          Carregando status da conta...
        </div>
      ) : (
        <>
          {/* Status atual */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
              <div className="d-flex align-items-center gap-3">
                <div
                  className="rounded-3 bg-forest border border-gold text-gold d-flex align-items-center justify-content-center"
                  style={{ width: "48px", height: "48px" }}
                >
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <div className="small text-secondary fw-bold text-uppercase">
                    {entitlements?.plan_label || "Status do Acesso"}
                  </div>
                  <div className="h5 fw-extrabold text-navy mb-0">
                    {stateLabels[entitlements?.access_state || usage?.access?.state || ""] || usage?.access?.state || "Ativo"}
                  </div>
                  {entitlements?.cycle_resets_at && (
                    <div className="small text-secondary mt-1">
                      Ciclo de cotas renova em{" "}
                      <strong>{new Date(entitlements.cycle_resets_at).toLocaleDateString("pt-BR")}</strong>
                    </div>
                  )}
                </div>
              </div>
              {usage?.access?.days_remaining !== undefined && usage?.access?.days_remaining !== null && (
                <span className="badge rounded-pill bg-navy text-gold px-3 py-2 fs-6">
                  {usage.access.days_remaining} dia(s) restante(s)
                </span>
              )}
            </div>
          </div>

          {/* Cotas do Plano & Pausa de 30 Dias */}
          {entitlements && (
            <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm d-flex flex-column gap-3">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <h2 className="h6 fw-extrabold text-navy mb-0 d-flex align-items-center gap-2">
                  <Sparkles className="w-4 h-4 text-gold" />
                  Limites do seu {entitlements.plan_label}
                </h2>
                <button
                  type="button"
                  disabled={pauseBusy || (!entitlements.is_paused && entitlements.pause_used_count >= 1 && hasFeature("subscription_pause_30d"))}
                  onClick={handlePauseToggle}
                  className="btn btn-sm btn-outline-primary fw-bold d-inline-flex align-items-center gap-2"
                >
                  <span>
                    {pauseBusy
                      ? "Processando..."
                      : entitlements.is_paused
                      ? "Retomar Assinatura Agora"
                      : entitlements.pause_used_count >= 1 && hasFeature("subscription_pause_30d")
                      ? "Pausa de até 30 dias já utilizada"
                      : "Pausa na Assinatura (até 30 dias)"}
                  </span>
                  {!hasFeature("subscription_pause_30d") && <PlanLockBadge plan="ANUAL" />}
                </button>
              </div>

              {pauseMsg && (
                <div className={`alert py-2 px-3 mb-0 small ${pauseMsg.type === "success" ? "alert-success" : "alert-danger"}`}>
                  {pauseMsg.text}
                </div>
              )}

              {entitlements.alerts && entitlements.alerts.length > 0 && (
                <div className="alert alert-warning py-2 px-3 mb-0 small">
                  {entitlements.alerts.map((al, idx) => (
                    <div key={idx}>{al}</div>
                  ))}
                </div>
              )}

              <div className="row g-3">
                {[
                  {
                    key: "exams",
                    label: "Editais Ativos Simultâneos",
                    used: entitlements.usage.active_exams,
                    limit: entitlements.quotas.max_active_exams,
                  },
                  {
                    key: "essays",
                    label: "Correções de Redação IA (no ciclo)",
                    used: entitlements.usage.essays_per_month,
                    limit: entitlements.quotas.essays_per_month,
                  },
                  {
                    key: "bancadna",
                    label: "Questões inéditas BancaDNA (no ciclo)",
                    used: entitlements.usage.banca_dna_generations_per_month,
                    limit: entitlements.quotas.banca_dna_generations_per_month,
                  },
                ].map((item) => {
                  const isUnlimited = item.limit === -1;
                  const isBlocked = item.limit === 0;
                  const pct = isUnlimited ? 15 : isBlocked ? 100 : Math.min(100, Math.round((item.used / Math.max(1, item.limit)) * 100));
                  return (
                    <div className="col-12 col-md-4" key={item.key}>
                      <div className="p-3 rounded-3 bg-cream border border-gold h-100">
                        <div className="d-flex justify-content-between small fw-bold text-navy mb-1">
                          <span>{item.label}</span>
                          <span>
                            {isUnlimited ? `${item.used} / Ilimitado` : isBlocked ? "Não incluído" : `${item.used} / ${item.limit}`}
                          </span>
                        </div>
                        <div className="progress bg-white" style={{ height: "8px" }}>
                          <div
                            className={`progress-bar ${isBlocked ? "bg-secondary" : !isUnlimited && pct >= 85 ? "bg-danger" : "bg-emerald"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Medidor de Cotas de IA */}
          <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
            <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
              <Zap className="w-4 h-4 text-gold" />
              Consumo Mensal de Recursos ({usage?.month_label})
            </h2>
            <div className="row g-3">
              {(usage?.quotas || []).map((q) => {
                const pct = Math.min(100, Math.round((q.used / Math.max(1, q.limit)) * 100));
                return (
                  <div className="col-12 col-md-6" key={q.key}>
                    <div className="p-3 rounded-3 bg-cream border border-gold h-100">
                      <div className="d-flex justify-content-between small fw-bold text-navy mb-1">
                        <span>{q.label}</span>
                        <span>
                          {q.used} / {q.limit} ({q.unit})
                        </span>
                      </div>
                      <div className="progress bg-white" style={{ height: "8px" }}>
                        <div
                          className={`progress-bar ${pct > 85 ? "bg-danger" : "bg-emerald"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Planos de Upgrade */}
          {plans.length > 0 && (
            <div className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
              <h2 className="h6 fw-extrabold text-navy mb-3 d-flex align-items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold" />
                Planos Disponíveis (Liberação Automática via PIX)
              </h2>
              <div className="row g-3">
                {plans.map((plan) => {
                  const codeKey = plan.code.toUpperCase();
                  const offer = PLAN_OFFERS[codeKey] || PLAN_OFFERS.TRIMESTRAL;
                  const isAnual = codeKey === "ANUAL";
                  return (
                    <div className="col-12 col-md-4" key={plan.code}>
                      <div className={`p-4 rounded-4 text-cream border h-100 d-flex flex-column justify-content-between ${isAnual ? "bg-forest border-2 border-gold" : "bg-navy border-gold"}`}>
                        <div>
                          <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                            <span className="small fw-extrabold text-gold-dark text-uppercase">{plan.name}</span>
                            <span className="badge rounded-pill bg-gold text-navy fw-extrabold" style={{ fontSize: "10px" }}>
                              {offer.badge}
                            </span>
                          </div>
                          <p className="text-cream opacity-80 mb-2" style={{ fontSize: "12.5px" }}>
                            {offer.subtitle}
                          </p>
                          <div className="h4 fw-extrabold text-gold mb-1">
                            {plan.pix_price_formatted || plan.price_formatted}
                          </div>
                          {offer.savingsNote && (
                            <div className="small fw-bold text-emerald mb-2">{offer.savingsNote}</div>
                          )}
                          {plan.pix_label && (
                            <span className="badge bg-gold text-navy mb-3">{plan.pix_label}</span>
                          )}
                          <ul className="list-unstyled small text-cream d-flex flex-column gap-1.5 mb-3">
                            {offer.included.map((item, idx) => (
                              <li key={idx} className="d-flex align-items-start gap-1.5">
                                <CheckCircle2 className={`w-3.5 h-3.5 flex-shrink-0 mt-1 ${isAnual ? "text-gold" : "text-emerald"}`} />
                                <span className={item.highlight ? "fw-bold" : "opacity-85"}>{item.text}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <button
                          type="button"
                          disabled={checkoutBusyPlan === plan.code}
                          onClick={() => {setCard(false);handleOpenContractCheckout(plan.code)}}
                          className="btn btn-gold text-navy fw-extrabold w-100"
                        >
                          {isAnual
                            ? "Revisar Contrato e Assinar Anual →"
                            : "Revisar Contrato e Assinar →"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {checkoutError && (
                <div className="alert alert-danger rounded-3 small mt-3 mb-0">
                  {checkoutError}
                </div>
              )}

              {activePix && (
                <div className="mt-4 p-4 rounded-4 bg-cream border border-gold">
                  <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-3">
                    <div>
                      <div className="d-flex flex-wrap gap-2 mb-1">
                        <span className="badge bg-forest text-gold">PIX ABACATEPAY</span>
                        {activePix.contract_number && (
                          <span className="badge bg-navy text-cream font-monospace">
                            Contrato {activePix.contract_number}
                          </span>
                        )}
                      </div>
                      <h3 className="h6 fw-extrabold text-navy mb-0">
                        Finalize seu Plano {activePix.plan_code} via PIX
                        {typeof activePix.value === "number"
                          ? ` — R$ ${activePix.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                          : ""}
                      </h3>
                    </div>
                    <span className="badge rounded-pill bg-navy text-gold">
                      Status: {activePix.status || "PENDING"}
                    </span>
                  </div>

                  <div className="row g-3 align-items-center">
                    {activePix.pix_qr_code_url && (
                      <div className="col-12 col-md-4 text-center">
                        <img
                          src={activePix.pix_qr_code_url}
                          alt="QR Code PIX AbacatePay"
                          className="img-fluid rounded-3 border bg-white p-2"
                          style={{ maxWidth: "210px" }}
                        />
                      </div>
                    )}
                    <div className={activePix.pix_qr_code_url ? "col-12 col-md-8" : "col-12"}>
                      {activePix.pix_copy_paste && (
                        <div className="mb-3">
                          <label className="form-label small fw-bold text-navy mb-1">
                            PIX Copia e Cola:
                          </label>
                          <div className="input-group">
                            <input
                              type="text"
                              readOnly
                              value={activePix.pix_copy_paste}
                              className="form-control form-control-sm font-monospace"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(activePix.pix_copy_paste || "");
                                setCopiedPix(true);
                              }}
                              className="btn btn-sm btn-navy fw-bold"
                            >
                              {copiedPix ? "Copiado!" : "Copiar"}
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="d-flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={checkingPix}
                          onClick={handleCheckPixStatus}
                          className="btn btn-sm btn-forest text-cream fw-bold"
                        >
                          {checkingPix ? "Verificando..." : "Já paguei — Verificar status"}
                        </button>
                        {activePix.contract_id && activePix.contract_number && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadAuthenticatedContractPdf(
                                activePix.contract_id!,
                                activePix.contract_number!,
                                false
                              ).catch((e) => setCheckoutError(e?.message || "Erro ao baixar PDF."))
                            }
                            className="btn btn-sm btn-navy text-cream fw-bold d-inline-flex align-items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Baixar PDF do Contrato</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActivePix(null)}
                          className="btn btn-sm btn-outline-secondary"
                        >
                          Fechar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Transparência contratual pré-compra e Cancelamento / Direito de Arrependimento (CDC Art. 49) */}
              <div className="mt-4 p-3 p-md-4 rounded-4 bg-white border small">
                <div className="fw-bold text-navy mb-2">
                  Condições contratuais, cancelamento e direito de arrependimento
                </div>
                <p className="text-muted mb-2" style={{ lineHeight: 1.55 }}>
                  Os planos Trimestral (3 meses), Semestral (6 meses) e Anual (12 meses) possuem pagamento único via AbacatePay (sem renovação automática surpresa). Em contratações realizadas pela internet, você tem direito de arrependimento em até <strong>7 dias</strong> (Art. 49 do CDC) com reembolso integral e sem multas. Consulte os{" "}
                  <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer" className="text-forest fw-semibold text-decoration-underline">
                    Termos de Uso
                  </a>
                  , a{" "}
                  <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="text-forest fw-semibold text-decoration-underline">
                    Política de Privacidade
                  </a>{" "}
                  e a{" "}
                  <a href="/politica-de-cancelamento-e-reembolso" target="_blank" rel="noopener noreferrer" className="text-forest fw-semibold text-decoration-underline">
                    Política de Cancelamento e Reembolso (rascunho)
                  </a>
                  .
                </p>
                <div className="d-flex flex-wrap gap-2 align-items-center">
                  <button
                    type="button"
                    onClick={openCancelModal}
                    className="btn btn-sm btn-outline-danger fw-semibold"
                  >
                    Cancelar assinatura / Solicitar arrependimento (7 dias)
                  </button>
                  <span className="text-muted" style={{ fontSize: "0.78rem" }}>
                    Solicitação registrada com protocolo na área autenticada; reembolso segue fluxo manual controlado.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Meus Contratos Eletrônicos */}
          <MyContractsSection refreshTrigger={contractsRefresh} />
        </>
      )}

      {cancelModalOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-2 p-md-3"
          style={{ background: "rgba(8, 36, 70, 0.78)", zIndex: 1150 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-subscription-title"
        >
          <div className="bg-white rounded-4 shadow-lg w-100 p-3 p-md-4" style={{ maxWidth: "640px", maxHeight: "92vh", overflowY: "auto" }}>
            <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
              <div>
                <div className="small fw-bold text-uppercase text-forest">Cancelamento e arrependimento</div>
                <h2 id="cancel-subscription-title" className="h5 fw-extrabold text-navy mb-0">
                  Solicitar cancelamento da assinatura
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setCancelModalOpen(false)}
                aria-label="Fechar solicitação de cancelamento"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="small text-muted">
              Os planos são de pagamento único e não possuem renovação automática. A solicitação gera protocolo e é analisada pela equipe; o eventual reembolso é registrado manualmente, sem estorno automático pelo gateway.
            </p>
            {cancelError && <div className="alert alert-danger py-2 small">{cancelError}</div>}
            {cancelResult ? (
              <div className="alert alert-success small" role="status">
                <div className="fw-bold mb-1">Protocolo {cancelResult.protocol}</div>
                <div>Status atual: <strong>{cancelResult.status}</strong></div>
                <div>
                  Janela de arrependimento (7 dias, cálculo conservador):{" "}
                  <strong>{cancelResult.within_7_days_cdc ? "dentro" : "a analisar"}</strong>
                </div>
                <div className="mt-1">{cancelResult.message}</div>
                <div className="d-flex gap-2 mt-2">
                  <a href="/politica-de-cancelamento-e-reembolso" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-navy fw-semibold">
                    Ver política (rascunho)
                  </a>
                  <button type="button" className="btn btn-sm btn-navy fw-semibold" onClick={() => setCancelResult(null)}>
                    Nova solicitação
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitCancellation} className="d-flex flex-column gap-3">
                <div>
                  <label htmlFor="cancel-reason" className="form-label small fw-bold text-navy">
                    Motivo (opcional)
                  </label>
                  <textarea
                    id="cancel-reason"
                    className="form-control"
                    rows={3}
                    maxLength={500}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Conte brevemente o motivo do cancelamento."
                  />
                </div>
                <div className="form-check">
                  <input
                    id="cancel-refund-cdc"
                    type="checkbox"
                    className="form-check-input"
                    checked={cancelRefund}
                    onChange={(e) => setCancelRefund(e.target.checked)}
                  />
                  <label htmlFor="cancel-refund-cdc" className="form-check-label small text-navy">
                    Solicito reembolso integral com base no direito de arrependimento (Art. 49 do CDC, 7 dias).
                  </label>
                </div>
                <div className="d-flex flex-wrap gap-2 justify-content-end">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setCancelModalOpen(false)}>
                    Fechar
                  </button>
                  <button type="submit" className="btn btn-sm btn-navy fw-semibold" disabled={cancelBusy}>
                    {cancelBusy ? "Registrando..." : "Registrar solicitação"}
                  </button>
                </div>
              </form>
            )}
            {cancelHistory.length > 0 && (
              <div className="mt-4 pt-3 border-top">
                <div className="small fw-bold text-navy mb-2">Solicitações recentes</div>
                <ul className="list-unstyled small mb-0 d-flex flex-column gap-1">
                  {cancelHistory.slice(0, 5).map((item) => (
                    <li key={item.protocol} className="d-flex flex-wrap gap-2 justify-content-between border-bottom pb-1">
                      <span className="font-monospace fw-semibold">{item.protocol}</span>
                      <span className="text-muted">{item.request_type} • {item.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      <ContractCheckoutModal card={card}
        planCode={contractModalPlan}
        onClose={() => setContractModalPlan(null)}
        onSuccess={handleContractAccepted}
      />
    </div>
  );
}
