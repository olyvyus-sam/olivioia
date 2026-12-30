"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Search, ShieldCheck } from "lucide-react";

interface VerifyResponse {
  valid: boolean;
  message?: string;
  contract_number?: string;
  contract_version?: string;
  contract_status?: string;
  accepted_at?: string | null;
  formalized_at?: string | null;
  content_sha256?: string;
  integrity_note?: string;
}

export function ContractVerifierClient() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runVerification = async (targetCode: string) => {
    const trimmed = targetCode.trim();
    if (trimmed.length < 6) {
      setError("Informe um código de verificação válido (mínimo de 6 caracteres).");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(
        `/api/v1/contracts/verify?code=${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error("Não foi possível consultar o código agora. Tente novamente.");
      }
      const data: VerifyResponse = await res.json();
      setResult(data);
    } catch (err: any) {
      setError(err?.message || "Erro ao consultar o contrato.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("code");
      if (q) {
        setCode(q);
        runVerification(q);
      }
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification(code);
  };

  const statusLabels: Record<string, string> = {
    active: "Formalizado e Ativo",
    awaiting_payment: "Aguardando Confirmação de Pagamento",
    cancelled: "Cancelado",
    refunded: "Reembolsado",
    expired: "Vigência Encerrada",
  };

  return (
    <div className="row justify-content-center">
      <div className="col-12 col-lg-8">
        <div className="card bg-white border border-gold rounded-4 p-4 p-md-5 shadow-sm">
          <div className="d-flex align-items-center gap-2 mb-3">
            <ShieldCheck className="w-5 h-5 text-gold" />
            <h2 className="h5 fw-bold text-navy mb-0">Consultar Código de Verificação</h2>
          </div>
          <p className="small text-secondary mb-4" style={{ lineHeight: 1.6 }}>
            Digite o código de verificação impresso no cabeçalho ou no bloco de integridade do PDF do seu Contrato Eletrônico da MOY (Mind Over Yesterday). Por proteção à privacidade (LGPD), esta consulta pública exibe exclusivamente o número do contrato, versão, status, data de emissão/aceite e o hash SHA-256 — <strong>nenhum dado pessoal do assinante é exibido</strong>.
          </p>

          <form onSubmit={handleSubmit} className="d-flex flex-column flex-sm-row gap-2 mb-4">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ex.: codigo-de-verificacao-do-pdf"
              aria-label="Código de verificação do contrato"
              className="form-control font-monospace"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="btn btn-navy text-cream fw-bold d-inline-flex align-items-center justify-content-center gap-2 px-4 flex-shrink-0"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? "Verificando..." : "Verificar"}</span>
            </button>
          </form>

          {error && <div className="alert alert-danger small mb-0">{error}</div>}

          {result && result.valid && (
            <div className="p-4 rounded-4 bg-cream border border-2 border-success">
              <div className="d-flex align-items-center gap-2 text-success fw-bold mb-3">
                <CheckCircle2 className="w-5 h-5" />
                <span>Contrato Eletrônico localizado e íntegro</span>
              </div>
              <div className="row g-3 small">
                <div className="col-12 col-sm-6">
                  <div className="text-secondary">Número do Contrato</div>
                  <div className="fw-extrabold text-navy font-monospace">
                    {result.contract_number}
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <div className="text-secondary">Status</div>
                  <div className="fw-bold text-navy">
                    {statusLabels[result.contract_status || ""] || result.contract_status}
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <div className="text-secondary">Versão da Minuta</div>
                  <div className="fw-bold text-navy">{result.contract_version}</div>
                </div>
                <div className="col-12 col-sm-6">
                  <div className="text-secondary">Data do Aceite Eletrônico</div>
                  <div className="fw-bold text-navy">
                    {result.accepted_at
                      ? new Date(result.accepted_at).toLocaleString("pt-BR")
                      : "--"}
                  </div>
                </div>
                <div className="col-12">
                  <div className="text-secondary">Hash Criptográfico SHA-256 do Conteúdo</div>
                  <div className="font-monospace text-break text-navy bg-white p-2 rounded border mt-1">
                    {result.content_sha256}
                  </div>
                </div>
              </div>
              <p className="small text-secondary mt-3 mb-0">
                {result.integrity_note ||
                  "Registro eletrônico com verificação criptográfica de integridade SHA-256 (MP nº 2.200-2/2001). Não constitui assinatura digital com certificado ICP-Brasil."}
              </p>
            </div>
          )}

          {result && !result.valid && (
            <div className="p-4 rounded-4 bg-light border border-warning d-flex align-items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-1" />
              <div className="small">
                <div className="fw-bold text-navy mb-1">Contrato não localizado</div>
                <div className="text-secondary">
                  {result.message ||
                    "Nenhum contrato foi encontrado para o código informado. Confira se o código foi digitado exatamente como aparece no PDF."}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
