"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import { ConsentDocuments, requiresMoyDocuments, useConsentDocuments } from "@/components/legal/consent-documents";
import { CheckCircle2, ShieldCheck } from "lucide-react";

export function LegalUpdateBanner() {
  const consent = useConsentDocuments();
  const [failure, setFailure] = useState(false);
  const [needsNotice, setNeedsNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    fetchApi<{ needs_document_acknowledgement?: boolean }>("/privacy/me/overview")
      .then((res) => {
        if (res?.needs_document_acknowledgement) {
          setNeedsNotice(true);
        }
      })
      .catch(() => {});
  }, []);

  if (!needsNotice || dismissed) return null;

  const handleAcknowledge = async () => {
    setBusy(true);
    try {
      await fetchApi("/privacy/me/accept-documents", { method: "POST", body: requiresMoyDocuments ? JSON.stringify(consent.presented) : undefined });
      setDismissed(true);
    } catch {
      setFailure(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="moy-surface-notice mb-3 rounded-4 px-3 py-2.5 p-md-3 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-2.5 shadow-sm"
      style={{ borderLeft: "3px solid #EA731A" }}
    >
      <div className="d-flex align-items-start gap-3">
        <ShieldCheck size={20} className="flex-shrink-0 mt-1" style={{ color: "#EA731A" }} aria-hidden="true" />
        <div className="small">
          <div className="fw-bold text-navy mb-1">
            Termos de Uso e Política de Privacidade
          </div>
          <div className="text-charcoal">
            {requiresMoyDocuments ? <ConsentDocuments documents={consent.documents} /> : <>Para garantir mais transparência sobre nossos serviços e a proteção das suas informações, atualizamos nossos documentos institucionais. Consulte os{" "}
            <Link href="/termos-de-uso" target="_blank" className="text-forest fw-semibold text-decoration-underline">
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link href="/politica-de-privacidade" target="_blank" className="text-forest fw-semibold text-decoration-underline">
              Política de Privacidade
            </Link>
            . Seu acesso e assinatura permanecem preservados.</>}
            {failure && <p role="alert">Atualize a página para conferir as versões vigentes.</p>}
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 flex-shrink-0">
        <button
          type="button"
          disabled={busy || !consent.ready || failure}
          onClick={handleAcknowledge}
          className="btn btn-sm btn-navy fw-semibold px-3 py-2 d-inline-flex align-items-center gap-1.5"
        >
          <CheckCircle2 size={15} />
          <span>{busy ? "Registrando..." : "Registrar ciência e aceitar"}</span>
        </button>
      </div>
    </div>
  );
}
