"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import { CheckCircle2, ShieldCheck } from "lucide-react";

export function LegalUpdateBanner() {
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
      await fetchApi("/privacy/me/accept-documents", { method: "POST" });
      setDismissed(true);
    } catch {
      /* mantém visível se falhar */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="alert mb-4 rounded-4 p-3 p-md-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3"
      style={{
        backgroundColor: "#FAF8F3",
        border: "1px solid rgba(214, 180, 106, 0.7)",
        color: "#142B45",
      }}
    >
      <div className="d-flex align-items-start gap-3">
        <ShieldCheck size={22} className="text-forest flex-shrink-0 mt-1" />
        <div className="small">
          <div className="fw-bold text-navy mb-1">
            Atualizamos nossos Termos de Uso e nossa Política de Privacidade (v1.0)
          </div>
          <div className="text-charcoal">
            Para garantir mais transparência sobre nossos serviços e a proteção das suas informações, atualizamos nossos documentos institucionais. Consulte os{" "}
            <Link href="/termos-de-uso" target="_blank" className="text-forest fw-semibold text-decoration-underline">
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link href="/politica-de-privacidade" target="_blank" className="text-forest fw-semibold text-decoration-underline">
              Política de Privacidade
            </Link>
            . Seu acesso e assinatura permanecem preservados.
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 flex-shrink-0">
        <button
          type="button"
          disabled={busy}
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
