"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Crown, Lock, Sparkles, X, ArrowRight, PauseCircle } from "lucide-react";
import { fetchApi } from "@/lib/api";

export type FeatureKey =
  | "adaptive_simulated_exams"
  | "banca_dna_full"
  | "vade_mecum_to_flashcard"
  | "mind_maps"
  | "audio_summaries"
  | "tutor_voice"
  | "score_prediction_pdf"
  | "subscription_pause_30d";

export interface EntitlementsSummary {
  plan_code: string;
  plan_label: string;
  plan_rank: number;
  access_state: string;
  has_access: boolean;
  is_paused: boolean;
  paused_at?: string | null;
  pause_used_count: number;
  expires_at?: string | null;
  days_remaining?: number | null;
  cycle_start?: string | null;
  cycle_resets_at?: string | null;
  features: Record<FeatureKey, boolean>;
  quotas: {
    max_active_exams: number;
    essays_per_month: number;
    banca_dna_generations_per_month: number;
  };
  usage: {
    active_exams: number;
    essays_per_month: number;
    banca_dna_generations_per_month: number;
  };
  alerts: string[];
}

export interface UpgradeModalPayload {
  code?: string;
  feature?: string;
  required_plan?: string;
  current_plan?: string;
  title?: string;
  message?: string;
}

interface EntitlementsContextValue {
  entitlements: EntitlementsSummary | null;
  loading: boolean;
  hasFeature: (feature: FeatureKey) => boolean;
  refreshEntitlements: () => Promise<void>;
  openUpgradeModal: (payload: UpgradeModalPayload) => void;
}

const FEATURE_META: Record<string, { title: string; required_plan: string; message: string }> = {
  adaptive_simulated_exams: {
    title: "Simulados Inteligentes",
    required_plan: "SEMESTRAL",
    message:
      "Os Simulados Inteligentes ajustados automaticamente aos seus pontos fracos estão disponíveis a partir do Plano Semestral.",
  },
  banca_dna_full: {
    title: "Raio-X Completo da Banca",
    required_plan: "SEMESTRAL",
    message:
      "O Raio-X completo da banca (perfil estatístico e estratégia personalizada) está disponível a partir do Plano Semestral. A geração de questões inéditas BancaDNA segue a cota mensal do seu plano.",
  },
  vade_mecum_to_flashcard: {
    title: "Vade Mecum → Flashcards",
    required_plan: "SEMESTRAL",
    message:
      "A conversão em 1 clique de artigos do Vade Mecum em Flashcards de revisão inteligente está disponível a partir do Plano Semestral.",
  },
  mind_maps: {
    title: "Mapas Mentais Interativos",
    required_plan: "SEMESTRAL",
    message:
      "Os Mapas Mentais Interativos do Estúdio de Resumos estão disponíveis a partir do Plano Semestral.",
  },
  tutor_voice: {
    title: "Tutor Virtual por Voz",
    required_plan: "SEMESTRAL",
    message:
      "A entrada e leitura por voz em português no Tutor Virtual estão disponíveis a partir do Plano Semestral.",
  },
  audio_summaries: {
    title: "Resumos em Áudio",
    required_plan: "ANUAL",
    message:
      "Os Resumos em Áudio em português para revisar no trânsito ou na academia são exclusivos do Plano Anual (Aprovação Total).",
  },
  score_prediction_pdf: {
    title: "Previsão de Desempenho",
    required_plan: "ANUAL",
    message:
      "A Previsão de Desempenho (com faixa estimada de desempenho) e o download do relatório de evolução em PDF são exclusivos do Plano Anual.",
  },
  subscription_pause_30d: {
    title: "Pausa na Assinatura por até 30 Dias",
    required_plan: "ANUAL",
    message:
      "A Pausa na Assinatura por até 30 Dias para congelar seus dias restantes após a prova é exclusiva do Plano Anual.",
  },
};

const EntitlementsContext = createContext<EntitlementsContextValue>({
  entitlements: null,
  loading: true,
  hasFeature: () => true,
  refreshEntitlements: async () => {},
  openUpgradeModal: () => {},
});

export function EntitlementsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [entitlements, setEntitlements] = useState<EntitlementsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalData, setModalData] = useState<UpgradeModalPayload | null>(null);

  const refreshEntitlements = useCallback(async () => {
    try {
      const data = await fetchApi<EntitlementsSummary>("/subscriptions/my-entitlements");
      setEntitlements(data);
    } catch {
      // Ignora silenciosamente em páginas públicas ou sem sessão
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshEntitlements();
  }, [refreshEntitlements]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<UpgradeModalPayload>;
      if (custom.detail) {
        setModalData(custom.detail);
      }
    };
    window.addEventListener("olivio:plan-upgrade-required", handler);
    return () => window.removeEventListener("olivio:plan-upgrade-required", handler);
  }, []);

  const hasFeature = useCallback(
    (feature: FeatureKey): boolean => {
      if (!entitlements) return true;
      if (entitlements.plan_code === "ADMIN") return true;
      return Boolean(entitlements.features?.[feature]);
    },
    [entitlements]
  );

  const openUpgradeModal = useCallback(
    (payload: UpgradeModalPayload) => {
      const meta = payload.feature ? FEATURE_META[payload.feature] : undefined;
      setModalData({
        code: payload.code || "PLAN_UPGRADE_REQUIRED",
        feature: payload.feature,
        title: payload.title || meta?.title || "Recurso Exclusivo de Plano Superior",
        required_plan: payload.required_plan || meta?.required_plan || "SEMESTRAL",
        current_plan: payload.current_plan || entitlements?.plan_label || entitlements?.plan_code,
        message:
          payload.message ||
          meta?.message ||
          "Faça upgrade de plano para desbloquear este recurso e acelerar sua aprovação.",
      });
    },
    [entitlements]
  );

  const isPausedModal = modalData?.code === "SUBSCRIPTION_PAUSED";
  const reqPlanLabel =
    modalData?.required_plan === "ANUAL"
      ? "Plano Anual (Aprovação Total)"
      : modalData?.required_plan === "SEMESTRAL"
      ? "Plano Semestral (Mais Escolhido)"
      : modalData?.required_plan || "Plano Superior";

  return (
    <EntitlementsContext.Provider
      value={{ entitlements, loading, hasFeature, refreshEntitlements, openUpgradeModal }}
    >
      {children}

      {modalData && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalData(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--charcoal)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-navy text-white px-6 py-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gold/20 border border-gold/40 flex items-center justify-center shrink-0">
                  {isPausedModal ? (
                    <PauseCircle className="w-5 h-5 text-gold" />
                  ) : (
                    <Crown className="w-5 h-5 text-gold" />
                  )}
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-gold">
                    {isPausedModal ? "Assinatura em Pausa" : `Disponível no ${reqPlanLabel}`}
                  </p>
                  <h3 className="text-lg font-bold leading-snug">
                    {modalData.title || "Desbloqueie este recurso"}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalData(null)}
                className="text-white/70 hover:text-white p-1 rounded-lg"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm leading-relaxed" style={{ color: "var(--charcoal)" }}>
                {modalData.message}
              </p>

              {!isPausedModal && (
                <div
                  className="rounded-xl p-3.5 border text-xs flex items-center gap-2.5"
                  style={{
                    backgroundColor: "var(--surface-subtle)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--muted-text)",
                  }}
                >
                  <Sparkles className="w-4 h-4 text-gold shrink-0" />
                  <span>
                    No upgrade, <strong>todos os seus dias restantes são somados</strong> automaticamente ao novo plano e nenhum histórico é perdido.
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalData(null)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors"
                  style={{
                    borderColor: "var(--border-subtle)",
                    color: "var(--muted-text)",
                  }}
                >
                  Agora não
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalData(null);
                    router.push("/assinatura");
                  }}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-forest text-white hover:opacity-95 flex items-center gap-2 shadow-sm"
                >
                  <span>{isPausedModal ? "Ir para Assinatura" : "Ver Planos e Upgrade"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </EntitlementsContext.Provider>
  );
}

export function useEntitlements() {
  return useContext(EntitlementsContext);
}

export function PlanLockBadge({ plan }: { plan: "SEMESTRAL" | "ANUAL" }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-gold/20 text-amber-700 dark:text-gold border border-gold/40">
      <Lock className="w-2.5 h-2.5" />
      {plan === "ANUAL" ? "Anual" : "Semestral+"}
    </span>
  );
}
