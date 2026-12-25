/**
 * Cliente TypeScript do MOY Question Gateway.
 * Regra absoluta: Jamais chama api.apidasquestoes.com.br diretamente do navegador;
 * todo tráfego passa pelo backend autenticado da MOY (/api/v1/question-gateway).
 */

import { fetchApi } from "@/lib/api";
import { fetchAdminApi } from "@/lib/admin-api";

export interface GatewayProviderDashboard {
  provider_code: string;
  display_name: string;
  base_url: string;
  plan_name: string;
  is_enabled: boolean;
  contractual_status?: {
    contracted_plan: string;
    official_recognized_plan: string | null;
    is_trial_period: boolean;
    has_unexpected_alteration: boolean;
    situation: string;
    expected_activation_date: string | null;
    homologation_classification: string;
    notes: string[];
    plan_transition_history: Array<{
      from_plan: string | null;
      to_plan: string;
      detected_at: string;
      questions_limit?: number | null;
      daily_questions_limit?: number | null;
    }>;
    last_synced_at: string | null;
  };
  credential: {
    env_var: string;
    configured: boolean;
    masked_preview: string | null;
    backend_only: boolean;
  };
  connection: {
    status: string;
    last_checked_at: string | null;
    last_latency_ms: number | null;
    circuit_breaker_state: string;
    consecutive_failures: number;
  };
  quotas: {
    cycle_key: string;
    cycle_start_at: string;
    cycle_end_at: string;
    renewal_cycle_day: number;
    renewal_cycle_notes: string;
    contracted_limits: {
      monthly_requests: number;
      monthly_questions: number;
      rate_limit_per_min: number;
    };
    effective_operational_limits?: {
      monthly_requests: number;
      monthly_questions: number;
      daily_questions: number | null;
      provisional_homolog_requests: number | null;
      provisional_homolog_questions: number | null;
      rule: string;
    };
    homologation_safety_budget: {
      enforced: boolean;
      max_requests: number;
      max_questions: number;
    };
    official_provider_headers: {
      available: boolean;
      synced_at: string | null;
      plan: string | null;
      requests_limit: number | null;
      requests_remaining: number | null;
      requests_header_status?: string;
      questions_limit: number | null;
      questions_remaining: number | null;
      questions_monthly_used_official?: number | null;
      daily_questions_limit?: number | null;
      daily_questions_remaining?: number | null;
      daily_questions_used_official?: number | null;
    };
    reconciliation?: {
      gateway_questions_delivered: number;
      official_monthly_questions_used: number | null;
      external_untracked_questions: number | null;
    };
    local_ledger_estimate: {
      requests_used: number;
      requests_remaining_estimate: number;
      questions_delivered: number;
      questions_remaining_estimate: number;
      gabaritos_fetched: number;
      contagem_calls: number;
      report_calls: number;
      failed_requests: number;
      cache_hits: number;
    };
    usage_by_feature: Record<string, { requests: number; questions: number; cache_hits: number }>;
    alert_thresholds_pct: number[];
    triggered_alerts: Array<{
      key: string;
      metric: string;
      threshold_pct: number;
      observed_pct: number;
      triggered_at: string;
    }>;
  };
  cache_lifecycle: {
    total_cached: number;
    valid_active: number;
    expired_pending_purge: number;
    expiring_within_5_days: number;
    quarantined: number;
    with_cached_answer_key: number;
    max_ttl_days: number;
    compliant: boolean;
  };
  observability: {
    total_audit_calls: number;
    avg_latency_ms: number | null;
    success_rate_pct: number | null;
    error_calls: number;
  };
  governance: {
    authorial_registered_count: number;
    authorial_write_mode: string;
    contestations_open_count: number;
    taxonomy_mappings_count: number;
  };
  financial: {
    contracted_monthly_brl: number;
    contracted_annual_brl: number;
    projected_cycle_expense_brl: number;
    paid_cycle_expense_brl: number | null;
    payment_recorded: boolean;
    cost_per_request_brl: number | null;
    cost_per_question_brl: number | null;
    idle_request_capacity_pct: number;
    idle_question_capacity_pct: number;
  };
  license: {
    url: string;
    policy: Record<string, unknown>;
    cache_ttl_days_configured: number;
    compliant: boolean;
  };
}

export async function getAdminQuestionProviders(): Promise<{ providers: GatewayProviderDashboard[] }> {
  return fetchAdminApi("/question-gateway/admin/providers");
}

export async function testAdminProviderConnection(providerCode: string) {
  return fetchAdminApi(`/question-gateway/admin/providers/${providerCode}/test-connection`, {
    method: "POST",
  });
}

export async function updateAdminProviderConfig(
  providerCode: string,
  payload: {
    is_enabled?: boolean;
    homolog_request_budget?: number;
    homolog_question_budget?: number;
    enforce_homolog_budget?: boolean;
    cache_ttl_days?: number;
  }
) {
  return fetchAdminApi(`/question-gateway/admin/providers/${providerCode}/config`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function purgeAdminProviderCache(
  providerCode: string,
  scope: "expired_only" | "full_provider_wipe" = "expired_only"
) {
  return fetchAdminApi(`/question-gateway/admin/providers/${providerCode}/cache/purge`, {
    method: "POST",
    body: JSON.stringify({ scope }),
  });
}

export async function getAdminGatewayAuditLogs(providerCode = "api_das_questoes", limit = 30) {
  return fetchAdminApi(`/question-gateway/admin/audit-logs?provider_code=${providerCode}&limit=${limit}`);
}

export async function searchGatewayQuestions(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "" && v !== null) qs.set(k, String(v));
  });
  return fetchApi(`/question-gateway/search?${qs.toString()}`);
}

export async function answerGatewayQuestion(
  providerCode: string,
  externalId: number,
  selectedOption: string,
  timeSpentSeconds = 0
) {
  return fetchApi(`/question-gateway/questions/${providerCode}/${externalId}/answer`, {
    method: "POST",
    body: JSON.stringify({ selected_option: selectedOption, time_spent_seconds: timeSpentSeconds }),
  });
}

export async function contestGatewayQuestion(
  providerCode: string,
  externalId: number,
  reasonType: string,
  description: string,
  forwardToProvider = false
) {
  return fetchApi(`/question-gateway/questions/${providerCode}/${externalId}/contest`, {
    method: "POST",
    body: JSON.stringify({
      reason_type: reasonType,
      description,
      forward_to_provider: forwardToProvider,
    }),
  });
}
