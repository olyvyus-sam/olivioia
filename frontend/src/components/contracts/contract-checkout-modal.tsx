"use client";

import { createPortal } from "react-dom";
import { recordJourney } from "@/lib/cookie-consent";
import { useRef, useEffect, useState } from "react";
import { CheckCircle2, FileText, Printer, ShieldCheck, X } from "lucide-react";
import { fetchApi } from "@/lib/api";

const brl=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export interface ContractPreviewResponse {
  public_key?: string;
  customer?: Record<string,string>;
  options?: {count:number;total:number;fee:number;installment:number}[];
  contract_version_id: string;
  contract_version: string;
  terms_version: string;
  privacy_version: string;
  offer_code: string;
  plan_code: string;
  plan_name: string;
  duration_months: number;
  duration_days: number;
  modality: string;
  auto_renew: boolean;
  original_price_cents: number;
  original_price_formatted: string;
  discount_percentage: number;
  final_price_cents: number;
  final_price_formatted: string;
  payment_method: string;
  starts_at: string;
  expires_at: string;
  rendered_text: string;
  content_sha256: string;
  benefits: string[];
  cancellation_rules: string;
  withdrawal_rules: string;
}

export interface AcceptAndCheckoutResponse {
  contract: {
    contract_id: string;
    contract_number: string;
    verification_code: string;
    content_sha256: string;
    pdf_filename: string;
    contract_status: string;
    payment_status: string;
    plan_name: string;
    final_price_formatted: string;
  };
  checkout: {
    payment_id: string;
    plan_code?: string;
    mode?: string;
    url?: string;
    pix_copy_paste?: string;
    pix_qr_code_url?: string;
    amount_cents?: number;
    value?: number;
    status?: string;
  };
}

interface ContractCheckoutModalProps {
  card?: boolean;
  planCode: string | null;
  onClose: () => void;
  onSuccess: (result: AcceptAndCheckoutResponse, planCode: string) => void;
}

export function ContractCheckoutModal({
  planCode, card=false,
  onClose,
  onSuccess,
}: ContractCheckoutModalProps) {
  const [preview, setPreview] = useState<ContractPreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // NUNCA pré-marcar o aceite contratual (exigência legal CDC / Decreto 7.962/2013)
  const [accepted, setAccepted] = useState(false);

  const [count,setCount] = useState(1);
  const [phone,setPhone] = useState("");
  const [ready,setReady] = useState(false);
  const sdk = useRef<any>(null);
  useEffect(() => {
    if (!planCode) setCount(1);
  },[planCode]);
  useEffect(() => {
    if (!preview?.public_key || !card || loading) return;
    let cancelled=false;
    const mount = async () => {
      if (cancelled) return;
      try {
        const instance = (window as any).AbacatePay.create({
          publicKey:preview.public_key,amount:preview.final_price_cents,
          onCardChange:({canTokenize}:{canTokenize:boolean}) => { if (!cancelled) setReady(canTokenize); },
        });
        sdk.current=instance;
        await instance.mount("#moy-card");
      } catch { if (!cancelled) setError("Não foi possível iniciar o formulário seguro."); }
    };
    const script = document.createElement("script");
    if ((window as any).AbacatePay) void mount();
    else {
      script.src="https://abacatepay.com/abacatepay.js";
      script.onload=mount;
      script.onerror=()=>setError("Formulário seguro indisponível.");
      document.head.appendChild(script);
    }
    return () => {cancelled=true; sdk.current=null; setReady(false); script.remove();};
  },[preview,card,loading]);
  useEffect(() => {
    if (!planCode) {
      setPreview(null);
      setAccepted(false);
      setError(null);
      return;
    }

    recordJourney("plan",planCode.toUpperCase());
    setPreview(null);
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAccepted(false);

    fetchApi<ContractPreviewResponse>("/contracts/preview", {
      method: "POST",
      body: JSON.stringify({ plan_code: planCode, method:card?"card":"pix",count }),
    })
      .then((res) => {
        if (!cancelled) setPreview(res);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || "Não foi possível carregar a minuta do contrato.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [planCode,card,count]);

  if (!planCode || typeof document === "undefined") return null;

  const handlePrintPreview = () => {
    if (!preview) return;
    const win = window.open("", "_blank", "width=900,height=800");
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Minuta do Contrato — ${preview.plan_name} — MOY</title>
          <style>
            body { font-family: Georgia, serif; max-width: 800px; margin: 32px auto; color: #111827; line-height: 1.6; font-size: 13pt; }
            pre { white-space: pre-wrap; font-family: inherit; }
          </style>
        </head>
        <body>
          <pre>${preview.rendered_text.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleConfirmAndPay = async () => {
    if (!accepted || !preview || submitting || !planCode) return;
    setSubmitting(true);
    setError(null);
    try {
      const token=card ? (await sdk.current.tokenize({...preview.customer,cellphone:phone})).token : undefined;
      const result = await fetchApi<AcceptAndCheckoutResponse>("/contracts/accept-and-checkout", {
        method: "POST",
        body: JSON.stringify({
          plan_code: planCode,
          accepted_contract: true, offer:preview.offer_code, digest:preview.content_sha256,
          version_id:preview.contract_version_id, method:card?"card":"pix",count,token,cellphone:card?phone:undefined,
        }),
      });
      onSuccess(result, planCode);
    } catch (err: any) {
      setError(
        err?.message ||
          "Não foi possível formalizar o contrato e iniciar o pagamento. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-2 p-md-3"
      style={{ background: "rgba(11, 27, 43, 0.78)", zIndex: 1100 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contract-checkout-title"
    >
      <div
        className="bg-white rounded-4 border border-gold shadow-lg w-100 d-flex flex-column"
        style={{ maxWidth: "900px", maxHeight: "92vh" }}
      >
        {/* Cabeçalho */}
        <div className="p-3 p-md-4 bg-navy text-cream rounded-top-4 d-flex align-items-center justify-content-between gap-2">
          <div>
            <div className="small text-gold fw-bold text-uppercase d-flex align-items-center gap-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Contratação Eletrônica Segura</span>
            </div>
            <h2 id="contract-checkout-title" className="h5 fw-extrabold mb-0">
              Contrato Eletrônico de Prestação de Serviços — {preview?.plan_name || planCode}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-outline-light"
            aria-label="Fechar janela de contratação"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-3 p-md-4 overflow-auto d-flex flex-column gap-3" style={{ flex: 1 }}>
          {loading && (
            <div className="py-5 text-center text-secondary">
              Gerando resumo comercial e minuta personalizada do seu contrato...
            </div>
          )}

          {error && <div className="alert alert-danger py-2 px-3 small mb-0">{error}</div>}

            {card && preview && !loading && <section className="p-3">
              <label>Parcelamento com acréscimo
                <select className="form-select" disabled={submitting} value={count} onChange={e=>{setAccepted(false);setPreview(null);setCount(Number(e.target.value));}}>
                  {preview.options?.map(o=><option key={o.count} value={o.count}>{o.count}x de aproximadamente {brl(o.installment)} · Total {brl(o.total)} · Acréscimo {brl(o.fee)}</option>)}
                </select>
              </label>
              <p>Referência {preview.original_price_formatted}. A última parcela pode variar em centavos por arredondamento.</p>
              <label>Celular com DDD<input type="tel" className="form-control" value={phone} onChange={e=>setPhone(e.target.value.replace(/\D/g,"").slice(0,13))}/></label>
              <div id="moy-card" />
            </section>}
          {preview && !loading && (
            <>
              {/* Resumo Comercial */}
              <div className="p-3 rounded-3 bg-cream border border-gold">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                  <span className="small fw-extrabold text-navy text-uppercase">
                    1. Resumo Comercial do Plano Selecionado
                  </span>
                  <span className="badge rounded-pill bg-forest text-gold">
                    Versão {preview.contract_version}
                  </span>
                </div>
                <div className="row g-2 small">
                  <div className="col-6 col-md-3">
                    <div className="text-secondary">Plano</div>
                    <div className="fw-bold text-navy">{preview.plan_name}</div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="text-secondary">Vigência</div>
                    <div className="fw-bold text-navy">
                      {preview.duration_months} meses ({preview.duration_days} dias)
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="text-secondary">Valor Final</div>
                    <div className="fw-extrabold text-forest">
                      {preview.final_price_formatted}
                      {preview.discount_percentage > 0 && (
                        <span className="ms-1 badge bg-gold text-navy">
                          -{preview.discount_percentage}% PIX
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="text-secondary">Modalidade</div>
                    <div className="fw-bold text-navy">
                      {preview.auto_renew ? "Recorrente" : "Pagamento Único (sem renovação automática)"}
                    </div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-top small text-secondary d-flex flex-wrap gap-3">
                  <span className="d-inline-flex align-items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                    Direito de arrependimento em 7 dias (Art. 49 do CDC)
                  </span>
                  <span className="d-inline-flex align-items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                    PDF oficial disponível após aceite
                  </span>
                </div>
              </div>

              {/* Leitura integral do contrato */}
              <div>
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <span className="small fw-extrabold text-navy text-uppercase d-flex align-items-center gap-1">
                    <FileText className="w-4 h-4 text-gold" />
                    2. Leitura Integral do Contrato (31 Cláusulas)
                  </span>
                  <button
                    type="button"
                    onClick={handlePrintPreview}
                    className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir minuta</span>
                  </button>
                </div>
                <div
                  className="p-3 p-md-4 rounded-3 border bg-white"
                  style={{ maxHeight: "320px", overflowY: "auto", borderColor: "#cbd5e1" }}
                  tabIndex={0}
                  aria-label="Texto integral do contrato eletrônico"
                >
                  <pre
                    className="mb-0 text-navy"
                    style={{
                      whiteSpace: "pre-wrap",
                      fontFamily: "inherit",
                      fontSize: "0.9rem",
                      lineHeight: 1.65,
                    }}
                  >
                    {preview.rendered_text}
                  </pre>
                </div>
              </div>

              {/* Checkbox obrigatório desmarcado */}
              <div className="p-3 rounded-3 border border-2 border-gold bg-cream">
                <div className="form-check">
                  <input
                    id="accept-electronic-contract-checkbox"
                    type="checkbox"
                    className="form-check-input"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                    style={{ cursor: "pointer" }}
                  />
                  <label
                    htmlFor="accept-electronic-contract-checkbox"
                    className="form-check-label small fw-bold text-navy"
                    style={{ cursor: "pointer", lineHeight: 1.5 }}
                  >
                    Li e aceito o Contrato de Prestação de Serviços da MOY (Mind Over Yesterday) e estou de acordo com as condições do plano selecionado.
                  </label>
                </div>
                <div className="small text-secondary mt-2 ps-4">
                  {process.env.NEXT_PUBLIC_MOY_INSTITUTIONAL === "true"
                    ? "Os documentos vigentes integram o texto acima e o PDF contratual."
                    : <>Documentos integrados:{" "}
                  <a
                    href="/termos-de-uso"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-forest fw-semibold text-decoration-underline"
                  >
                    Termos de Uso ({preview.terms_version})
                  </a>{" "}
                  e{" "}
                  <a
                    href="/politica-de-privacidade"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-forest fw-semibold text-decoration-underline"
                  >
                    Política de Privacidade ({preview.privacy_version})
                  </a>{" "}
                  e a{" "}
                  <a
                    href="/politica-de-cancelamento-e-reembolso"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-forest fw-semibold text-decoration-underline"
                  >
                    Política de Cancelamento e Reembolso
                  </a>
                  . Seu aceite será registrado com data, hora e código de integridade SHA-256.
                </>}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Rodapé de ações */}
        <div className="p-3 p-md-4 border-top bg-light rounded-bottom-4 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="btn btn-outline-secondary fw-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!preview || !accepted || submitting || (card && (!ready || phone.length<10))}
            onClick={handleConfirmAndPay}
            className="btn btn-gold text-navy fw-extrabold px-4"
          >
            {submitting
              ? "Registrando contratação..."
              : "Aceitar Contrato e Prosseguir para Pagamento →"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
