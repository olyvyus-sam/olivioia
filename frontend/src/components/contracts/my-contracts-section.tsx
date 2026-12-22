"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, ExternalLink, FileCheck2, FileText, Printer, ShieldCheck, X } from "lucide-react";
import { fetchApi } from "@/lib/api";

export interface CustomerContractSummary {
  id: string;
  contract_number: string;
  verification_code?: string;
  contract_version_label?: string;
  contract_version?: string;
  amount_formatted?: string;
  has_pdf?: boolean;
  pdf_filename?: string;
  contract_status: string;
  payment_status: string;
  subscription_status: string;
  content_sha256: string;
  plan_code: string;
  plan_name: string;
  duration_months: number;
  final_price_cents: number;
  final_price_formatted?: string;
  payment_method: string;
  starts_at: string | null;
  expires_at: string | null;
  accepted_at: string | null;
  formalized_at: string | null;
}

interface CustomerContractDetail extends CustomerContractSummary {
  rendered_text: string;
  terms_version: string;
  privacy_version: string;
  benefits?: string[];
  limits?: Record<string, any>;
}

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  active: { label: "Formalizado e Ativo", cls: "bg-success text-white" },
  awaiting_payment: { label: "Aguardando Pagamento", cls: "bg-warning text-dark" },
  cancelled: { label: "Cancelado", cls: "bg-secondary text-white" },
  refunded: { label: "Reembolsado", cls: "bg-info text-dark" },
  expired: { label: "Encerrado", cls: "bg-secondary text-white" },
};

export async function downloadAuthenticatedContractPdf(
  contractId: string,
  contractNumber: string,
  isAdmin = false
): Promise<void> {
  const tokenKey = isAdmin ? "olivio_admin_token" : "concurso_token";
  const token = typeof window !== "undefined" ? localStorage.getItem(tokenKey) : null;
  const endpoint = isAdmin
    ? `/api/v1/contracts/admin/${contractId}/pdf`
    : `/api/v1/contracts/me/${contractId}/pdf`;

  const res = await fetch(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error("Não foi possível baixar o PDF do contrato no momento.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Contrato_${contractNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function MyContractsSection({ refreshTrigger = 0 }: { refreshTrigger?: number }) {
  const [contracts, setContracts] = useState<CustomerContractSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<CustomerContractDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi<CustomerContractSummary[] | { contracts?: CustomerContractSummary[] }>("/contracts/me");
      const rawList = Array.isArray(res) ? res : (Array.isArray(res?.contracts) ? res.contracts : null);
      if (!rawList) {
        throw new Error("Resposta inesperada ao consultar seus contratos.");
      }
      setContracts(rawList.map((item) => ({
        ...item,
        contract_version_label: item.contract_version_label || item.contract_version || "1.0",
        final_price_formatted: item.final_price_formatted || item.amount_formatted || "",
      })));
    } catch (err: any) {
      setError(err?.message || "Não foi possível carregar seus contratos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts, refreshTrigger]);

  const handleViewContract = async (contractId: string) => {
    setLoadingDetail(true);
    try {
      const detail = await fetchApi<CustomerContractDetail>(`/contracts/me/${contractId}`);
      setSelectedDetail(detail);
    } catch (err: any) {
      setError(err?.message || "Não foi possível abrir os detalhes do contrato.");
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDownloadPdf = async (c: CustomerContractSummary) => {
    setDownloadingId(c.id);
    setError(null);
    try {
      await downloadAuthenticatedContractPdf(c.id, c.contract_number, false);
    } catch (err: any) {
      setError(err?.message || "Erro ao baixar PDF do contrato.");
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePrintModal = () => {
    if (!selectedDetail) return;
    const win = window.open("", "_blank", "width=900,height=800");
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Contrato ${selectedDetail.contract_number} — MOY</title>
          <style>
            body { font-family: Georgia, serif; max-width: 800px; margin: 32px auto; color: #111827; line-height: 1.6; font-size: 13pt; }
            pre { white-space: pre-wrap; font-family: inherit; }
            .meta { border: 1px solid #d6b46a; background: #faf8f3; padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; font-size: 11pt; }
          </style>
        </head>
        <body>
          <div class="meta">
            <strong>Contrato nº ${selectedDetail.contract_number}</strong> • Versão ${selectedDetail.contract_version_label}<br/>
            Código de verificação: <code>${selectedDetail.verification_code}</code><br/>
            Integridade SHA-256: <code>${selectedDetail.content_sha256}</code>
          </div>
          <pre>${selectedDetail.rendered_text.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div id="meus-contratos" className="card bg-white border border-gold rounded-4 p-4 shadow-sm">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h2 className="h6 fw-extrabold text-navy mb-1 d-flex align-items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-gold" />
            Meus Contratos Eletrônicos
          </h2>
          <p className="small text-secondary mb-0">
            Consulte, imprima ou baixe em PDF todos os contratos de assinatura formalizados na sua conta.
          </p>
        </div>
        <a
          href="/verificar-contrato"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Verificar integridade</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {error && <div className="alert alert-danger py-2 px-3 small mb-3">{error}</div>}

      {loading ? (
        <div className="small text-secondary py-3">Carregando seus contratos...</div>
      ) : error ? null : contracts.length === 0 ? (
        <div className="p-3 rounded-3 bg-cream border small text-secondary">
          Nenhum contrato eletrônico de assinatura emitido até o momento. Ao contratar um plano acima, seu contrato numerado em PDF ficará disponível permanentemente aqui.
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {contracts.map((c) => {
            const st = STATUS_BADGES[c.contract_status] || {
              label: c.contract_status,
              cls: "bg-secondary text-white",
            };
            return (
              <div
                key={c.id}
                className="p-3 rounded-3 bg-cream border border-gold d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3"
              >
                <div className="d-flex flex-column gap-1">
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="fw-extrabold text-navy font-monospace">{c.contract_number}</span>
                    <span className={`badge rounded-pill ${st.cls}`}>{st.label}</span>
                    <span className="badge rounded-pill bg-white text-navy border">
                      Versão {c.contract_version_label}
                    </span>
                  </div>
                  <div className="small text-navy fw-semibold">
                    {c.plan_name} — {c.final_price_formatted} ({c.duration_months} meses)
                  </div>
                  <div className="text-secondary" style={{ fontSize: "0.78rem" }}>
                    Aceito em:{" "}
                    <strong>
                      {c.accepted_at
                        ? new Date(c.accepted_at).toLocaleString("pt-BR")
                        : "--"}
                    </strong>{" "}
                    • Código de verificação:{" "}
                    <code className="text-navy">{c.verification_code}</code>
                  </div>
                </div>

                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={loadingDetail}
                    onClick={() => handleViewContract(c.id)}
                    className="btn btn-sm btn-outline-primary fw-semibold d-inline-flex align-items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Ler contrato</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === c.id}
                    onClick={() => handleDownloadPdf(c)}
                    className="btn btn-sm btn-navy text-cream fw-semibold d-inline-flex align-items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloadingId === c.id ? "Baixando..." : "Baixar PDF"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedDetail && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ background: "rgba(11, 27, 43, 0.72)", zIndex: 1060 }}
          role="dialog"
          aria-modal="true"
          aria-label={`Contrato ${selectedDetail.contract_number}`}
        >
          <div
            className="bg-white rounded-4 border border-gold shadow-lg w-100 d-flex flex-column"
            style={{ maxWidth: "860px", maxHeight: "88vh" }}
          >
            <div className="p-3 p-md-4 bg-navy text-cream rounded-top-4 d-flex align-items-center justify-content-between gap-2">
              <div>
                <div className="small text-gold fw-bold text-uppercase">
                  Contrato Eletrônico — {selectedDetail.contract_number}
                </div>
                <div className="fw-bold">
                  {selectedDetail.plan_name} • {selectedDetail.final_price_formatted}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="btn btn-sm btn-outline-light"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 p-md-4 overflow-auto" style={{ flex: 1 }}>
              <div className="p-3 rounded-3 bg-cream border border-gold small mb-3">
                <div>
                  <strong>Código de verificação pública:</strong>{" "}
                  <code>{selectedDetail.verification_code}</code>
                </div>
                <div className="text-break">
                  <strong>Hash SHA-256 de integridade:</strong>{" "}
                  <code>{selectedDetail.content_sha256}</code>
                </div>
                <div className="text-secondary mt-1" style={{ fontSize: "0.75rem" }}>
                  Registro eletrônico com verificação criptográfica de integridade (não constitui assinatura digital ICP-Brasil).
                </div>
              </div>
              <pre
                className="mb-0 text-navy"
                style={{
                  whiteSpace: "pre-wrap",
                  fontFamily: "inherit",
                  fontSize: "0.92rem",
                  lineHeight: 1.65,
                }}
              >
                {selectedDetail.rendered_text}
              </pre>
            </div>

            <div className="p-3 border-top bg-light rounded-bottom-4 d-flex flex-wrap justify-content-between gap-2">
              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={handlePrintModal}
                  className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selectedDetail)}
                  className="btn btn-sm btn-navy text-cream d-inline-flex align-items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar PDF Oficial</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="btn btn-sm btn-secondary"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
