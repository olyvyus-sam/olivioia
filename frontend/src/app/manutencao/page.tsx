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
  const scopeKey = params.get("scope") || "global_system";
  const isPreview = params.get("preview") === "1";
  const previewTitle = params.get("title") || undefined;
  const previewMessage = params.get("message") || undefined;
  const previewReturn = params.get("return_at") || undefined;

  const [scopeData, setScopeData] = useState<PublicScopeInfo | null>(null);

  useEffect(() => {
    if (isPreview) return;
    fetch("/api/v1/health/maintenance", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.scopes?.[scopeKey]) {
          setScopeData(data.scopes[scopeKey]);
        } else if (data) {
          setScopeData({
            scope_key: scopeKey,
            title: data.title,
            message: data.message,
            estimated_return_at: data.estimated_return_at,
          });
        }
      })
      .catch(() => null);
  }, [isPreview, scopeKey]);

  return (
    <MaintenanceScreen
      scopeKey={scopeKey}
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
