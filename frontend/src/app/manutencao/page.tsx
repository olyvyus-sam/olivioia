"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MaintenanceScreen } from "@/components/system/maintenance-screen";

interface PublicScopeInfo {
  scope_key: string;
  title?: string;
  message?: string;
  estimated_return_at?: string | null;
}

function MaintenancePageInner() {
  const params = useSearchParams();
  const explicitScope = params.get("scope");
  const isPreview = params.get("preview") === "1";
  const previewTitle = params.get("title") || undefined;
  const previewMessage = params.get("message") || undefined;
  const previewReturn = params.get("return_at") || undefined;

  const [resolvedScope, setResolvedScope] = useState<string>(explicitScope || "landing_page");
  const [scopeData, setScopeData] = useState<PublicScopeInfo | null>(null);

  useEffect(() => {
    if (isPreview) return;
    fetch("/api/v1/health/maintenance", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const active: string[] = Array.isArray(data.active_scopes) ? data.active_scopes : [];
        let chosen = explicitScope;
        if (!chosen) {
          if (data.enabled || active.includes("global_system")) {
            chosen = "global_system";
          } else if (active.includes("landing_page")) {
            chosen = "landing_page";
          } else if (active.length > 0) {
            chosen = active[0];
          } else {
            chosen = "global_system";
          }
        }
        setResolvedScope(chosen);
        if (data.scopes?.[chosen]) {
          setScopeData(data.scopes[chosen]);
        } else {
          setScopeData({
            scope_key: chosen,
            title: data.title,
            message: data.message,
            estimated_return_at: data.estimated_return_at,
          });
        }
      })
      .catch(() => null);
  }, [isPreview, explicitScope]);

  return (
    <MaintenanceScreen
      scopeKey={isPreview ? (explicitScope || "global_system") : resolvedScope}
      preview={isPreview}
      title={isPreview ? previewTitle : scopeData?.title}
      message={isPreview ? previewMessage : scopeData?.message}
      estimatedReturnAt={isPreview ? previewReturn : scopeData?.estimated_return_at}
    />
  );
}

export default function MaintenancePage() {
  return (
    <Suspense fallback={<MaintenanceScreen />}>
      <MaintenancePageInner />
    </Suspense>
  );
}
