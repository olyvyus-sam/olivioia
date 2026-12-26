"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { fetchApi } from "@/lib/api";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Confirmando seu e-mail...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Link de confirmação ausente ou inválido.");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchApi<{ message: string }>("/auth/verify-email", {
          method: "POST",
          body: JSON.stringify({ token }),
        });
        if (!cancelled) {
          setStatus("success");
          setMessage(res.message || "E-mail confirmado com sucesso!");
        }
      } catch (err: any) {
        if (!cancelled) {
          setStatus("error");
          setMessage(err?.message || "Este link de confirmação expirou ou já foi utilizado.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3 p-sm-4 bg-navy">
      <div className="card bg-cream text-charcoal border border-gold rounded-4 shadow-lg w-100" style={{ maxWidth: "460px" }}>
        <div className="card-body p-4 p-md-5 text-center">
          <div className="d-flex justify-content-center mb-4">
            <Link href="/" className="text-decoration-none d-inline-flex">
              <BrandLogo variant="vertical" theme="light" size={56} showTagline />
            </Link>
          </div>
          {status === "loading" && (
            <>
              <Loader2 className="w-8 h-8 text-navy mx-auto mb-3 animate-spin" />
              <h1 className="h5 fw-bold text-navy mb-2">Confirmando seu e-mail</h1>
              <p className="small text-secondary mb-0">{message}</p>
            </>
          )}
          {status === "success" && (
            <>
              <CheckCircle2 className="w-10 h-10 text-emerald mx-auto mb-3" />
              <h1 className="h5 fw-bold text-navy mb-2">E-mail confirmado!</h1>
              <p className="small text-charcoal mb-4">{message}</p>
              <Link href="/dashboard" className="btn btn-gold fw-bold px-4 py-2">
                Começar a estudar
              </Link>
            </>
          )}
          {status === "error" && (
            <>
              <AlertCircle className="w-10 h-10 text-danger mx-auto mb-3" />
              <h1 className="h5 fw-bold text-navy mb-2">Não foi possível confirmar</h1>
              <p className="small text-secondary mb-4">{message}</p>
              <Link href="/login" className="btn btn-navy fw-semibold px-4 py-2">
                Ir para o login
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerificarEmailPage() {
  return (
    <Suspense fallback={<div className="min-vh-100 bg-navy" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
