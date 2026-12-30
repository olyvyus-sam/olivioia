import { MaintenanceScreen } from "@/components/system/maintenance-screen";
import { resolveInternalBackendOrigin } from "@/lib/internal-api";
import { CONTACT_EMAIL } from "@/lib/contact";

export const dynamic = "force-dynamic";

interface PublicScopeSnapshot {
  scope_key: string;
  label?: string;
  title?: string;
  message?: string;
  scheduled_start_at?: string | null;
  estimated_return_at?: string | null;
  updated_at?: string | null;
  effective_enabled?: boolean;
}

interface PublicMaintenanceSnapshot {
  active_scopes?: string[];
  scopes?: Record<string, PublicScopeSnapshot>;
}

async function fetchMaintenanceSnapshot(): Promise<PublicMaintenanceSnapshot | null> {
  const origin = resolveInternalBackendOrigin();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${origin}/api/v1/health/maintenance`, {
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as PublicMaintenanceSnapshot;
  } catch {
    return null;
  }
}

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const getParam = (key: string): string | undefined => {
    const val = searchParams?.[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const isPreview = getParam("preview") === "1";
  const explicitScope = getParam("scope");
  const previewTitle = getParam("title");
  const previewMessage = getParam("message");
  const previewReturn = getParam("return_at");

  const snapshot = await fetchMaintenanceSnapshot();
  const activeScopes = new Set(snapshot?.active_scopes || []);

  const resolvedScopeKey =
    explicitScope ||
    snapshot?.active_scopes?.[0] ||
    "landing_page";

  const scopeData = snapshot?.scopes?.[resolvedScopeKey];
  const studentAreaOperational = isPreview
    ? resolvedScopeKey === "landing_page" || resolvedScopeKey === "new_signups" || resolvedScopeKey === "subscriptions"
    : !activeScopes.has("global_system") && !activeScopes.has("student_area");

  return (
    <MaintenanceScreen
      scopeKey={resolvedScopeKey}
      scopeLabel={scopeData?.label || "Manutenção programada"}
      preview={isPreview}
      title={isPreview && previewTitle ? previewTitle : scopeData?.title}
      message={isPreview && previewMessage ? previewMessage : scopeData?.message}
      startedAt={isPreview ? null : (scopeData?.scheduled_start_at || scopeData?.updated_at)}
      estimatedReturnAt={isPreview ? (previewReturn || null) : scopeData?.estimated_return_at}
      studentAreaOperational={studentAreaOperational}
      supportChannel={CONTACT_EMAIL}
    />
  );
}
