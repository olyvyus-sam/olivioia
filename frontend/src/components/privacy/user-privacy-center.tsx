"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchApi } from "@/lib/api";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Mail,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";

interface PrivacyOverview {
  communication_preferences: {
    marketing_promotional: boolean;
    newsletter: boolean;
    exam_alerts: boolean;
    study_reminders: boolean;
    product_updates: boolean;
  };
  acceptances: Array<{
    doc_type: string;
    document_version: string;
    document_sha256: string;
    acceptance_type: string;
    origin: string;
    accepted_at: string | null;
  }>;
  requests: Array<{
    protocol: string;
    category: string;
    category_label: string;
    status: string;
    sla_days: number;
    due_at: string | null;
    description: string;
    admin_response: string | null;
    created_at: string | null;
  }>;
}

const COMM_OPTIONS: Array<{
  key: keyof PrivacyOverview["communication_preferences"];
  label: string;
  desc: string;
}> = [
  { key: "product_updates", label: "Novidades da plataforma", desc: "Lançamentos de ferramentas e melhorias no Olívio AI." },
  { key: "newsletter", label: "Newsletter educacional", desc: "Conteúdos, dicas de organização e estratégias de estudo." },
  { key: "marketing_promotional", label: "Ofertas promocionais", desc: "Descontos, campanhas especiais e condições exclusivas." },
  { key: "exam_alerts", label: "Alertas de concursos e editais", desc: "Avisos sobre novos editais e prazos relevantes." },
  { key: "study_reminders", label: "Lembretes de estudos", desc: "Incentivos opcionais para manter sua constância diária." },
];

export function UserPrivacyCenter() {
  const router = useRouter();
  const [overview, setOverview] = useState<PrivacyOverview | null>(null);
  const [prefs, setPrefs] = useState<PrivacyOverview["communication_preferences"]>({
    marketing_promotional: false,
    newsletter: false,
    exam_alerts: false,
    study_reminders: false,
    product_updates: false,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);

  const [reqCategory, setReqCategory] = useState("correction");
  const [reqDesc, setReqDesc] = useState("");
  const [sendingReq, setSendingReq] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<string | null>(null);

  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const data = await fetchApi<PrivacyOverview>("/privacy/me/overview");
      setOverview(data);
      if (data?.communication_preferences) {
        setPrefs(data.communication_preferences);
      }
    } catch {
      /* noop */
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    setPrefsMsg(null);
    try {
      await fetchApi("/privacy/me/communication-preferences", {
        method: "PUT",
        body: JSON.stringify(prefs),
      });
      setPrefsMsg("Suas preferências de comunicação foram atualizadas e registradas.");
      await loadOverview();
    } catch (err: any) {
      setPrefsMsg(err?.message || "Erro ao salvar preferências.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const payload = await fetchApi<Record<string, unknown>>("/privacy/me/export");
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `olivio-ai-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      /* noop */
    } finally {
      setExporting(false);
    }
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqDesc.trim().length < 8) return;
    setSendingReq(true);
    setReqFeedback(null);
    try {
      const res = await fetchApi<{ protocol: string; sla_days: number }>("/privacy/me/requests", {
        method: "POST",
        body: JSON.stringify({ category: reqCategory, description: reqDesc }),
      });
      setReqFeedback(`Solicitação registrada sob protocolo ${res.protocol} (prazo estimado: até ${res.sla_days} dias).`);
      setReqDesc("");
      await loadOverview();
    } catch (err: any) {
      setReqFeedback(err?.message || "Não foi possível registrar sua solicitação.");
    } finally {
      setSendingReq(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setDeleteError(null);
    try {
      await fetchApi("/privacy/me/delete-account", {
        method: "POST",
        body: JSON.stringify({ password: deletePassword, reason: deleteReason }),
      });
      if (typeof window !== "undefined") {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
      }
      router.push("/?conta_encerrada=1");
    } catch (err: any) {
      setDeleteError(err?.message || "Não foi possível encerrar a conta. Verifique sua senha.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section id="privacidade" className="d-flex flex-column gap-4 mt-4">
      <div className="card border-0 shadow-sm rounded-4 p-4">
        <div className="d-flex align-items-center gap-2 mb-1">
          <ShieldCheck size={20} className="text-forest" />
          <h2 className="h5 fw-bold text-navy mb-0">Privacidade e meus dados</h2>
        </div>
        <p className="small text-muted mb-4">
          Gerencie suas preferências de comunicação, baixe uma cópia dos seus dados pessoais, consulte seu histórico de aceites ou abra solicitações de privacidade (LGPD).
        </p>

        {/* 1. Preferências de comunicação */}
        <div className="mb-4 pb-4 border-bottom">
          <div className="d-flex align-items-center gap-2 mb-2">
            <Mail size={17} className="text-navy" />
            <h3 className="h6 fw-bold text-navy mb-0">Preferências de comunicação</h3>
          </div>
          <p className="small text-muted mb-3">
            Mensagens essenciais sobre segurança, recuperação de senha, pagamentos e funcionamento da sua conta continuam sendo enviadas quando necessárias. Abaixo você controla apenas as comunicações opcionais:
          </p>

          <div className="d-flex flex-column gap-2 mb-3">
            {COMM_OPTIONS.map((opt) => (
              <label
                key={opt.key}
                className="d-flex justify-content-between align-items-center p-3 rounded-3 border"
                style={{ cursor: "pointer" }}
              >
                <div>
                  <div className="fw-semibold small text-navy">{opt.label}</div>
                  <div className="text-muted" style={{ fontSize: "0.78rem" }}>{opt.desc}</div>
                </div>
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={prefs[opt.key]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [opt.key]: e.target.checked }))}
                />
              </label>
            ))}
          </div>

          {prefsMsg && (
            <div className="alert alert-success py-2 px-3 small d-flex align-items-center gap-2 mb-3">
              <CheckCircle2 size={15} />
              <span>{prefsMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={savingPrefs}
            onClick={handleSavePrefs}
            className="btn btn-sm btn-navy fw-semibold px-3 py-2"
          >
            {savingPrefs ? "Salvando..." : "Salvar preferências de comunicação"}
          </button>
        </div>

        {/* 2. Baixar meus dados + Documentos jurídicos */}
        <div className="row g-3 mb-4 pb-4 border-bottom">
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 h-100 border" style={{ backgroundColor: "#FAF8F3" }}>
              <div className="fw-bold text-navy small mb-1 d-flex align-items-center gap-2">
                <Download size={16} className="text-forest" />
                <span>Baixar meus dados</span>
              </div>
              <p className="text-muted mb-3" style={{ fontSize: "0.8rem" }}>
                Gere uma cópia estruturada (JSON) com seus dados cadastrais, preferências, histórico de aceites e assinaturas — sem senhas ou credenciais internas.
              </p>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportData}
                className="btn btn-sm btn-outline-navy fw-semibold"
              >
                {exporting ? "Preparando arquivo..." : "Baixar meus dados (JSON)"}
              </button>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 h-100 border" style={{ backgroundColor: "#FAF8F3" }}>
              <div className="fw-bold text-navy small mb-1 d-flex align-items-center gap-2">
                <FileText size={16} className="text-forest" />
                <span>Documentos jurídicos e cookies</span>
              </div>
              <p className="text-muted mb-2" style={{ fontSize: "0.8rem" }}>
                Consulte a qualquer momento nossos documentos vigentes e ajuste seus cookies:
              </p>
              <div className="d-flex flex-wrap gap-2 small">
                <Link href="/termos-de-uso" target="_blank" className="text-forest fw-semibold text-decoration-underline">
                  Termos de Uso
                </Link>
                <span>•</span>
                <Link href="/politica-de-privacidade" target="_blank" className="text-forest fw-semibold text-decoration-underline">
                  Política de Privacidade
                </Link>
                <span>•</span>
                <Link href="/preferencias-de-cookies" target="_blank" className="text-forest fw-semibold text-decoration-underline">
                  Cookies
                </Link>
              </div>
              {overview && overview.acceptances.length > 0 && (
                <div className="mt-2 pt-2 border-top" style={{ fontSize: "0.75rem", color: "#4B5563" }}>
                  Último aceite registrado: <strong>v{overview.acceptances[0].document_version}</strong> em{" "}
                  {overview.acceptances[0].accepted_at
                    ? new Date(overview.acceptances[0].accepted_at).toLocaleString("pt-BR")
                    : "—"}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3. Solicitar correção ou outro direito LGPD */}
        <div className="mb-4 pb-4 border-bottom">
          <h3 className="h6 fw-bold text-navy mb-2">Solicitar correção de dados ou exercer direitos (LGPD)</h3>
          <form onSubmit={handleSendRequest} className="row g-2">
            <div className="col-12 col-md-4">
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value)}
                className="form-select form-select-sm"
              >
                <option value="correction">Correção de dados cadastrais</option>
                <option value="access">Relatório completo de acesso</option>
                <option value="portability">Portabilidade de dados</option>
                <option value="automated_review">Revisão de recomendação automatizada</option>
                <option value="other">Outra solicitação de privacidade</option>
              </select>
            </div>
            <div className="col-12 col-md-6">
              <input
                type="text"
                required
                minLength={8}
                placeholder="Descreva objetivamente sua solicitação..."
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                className="form-control form-control-sm"
              />
            </div>
            <div className="col-12 col-md-2">
              <button
                type="submit"
                disabled={sendingReq}
                className="btn btn-sm btn-forest text-cream fw-semibold w-100 d-inline-flex align-items-center justify-content-center gap-1"
              >
                <Send size={13} />
                <span>{sendingReq ? "..." : "Enviar"}</span>
              </button>
            </div>
          </form>

          {reqFeedback && (
            <div className="alert alert-info py-2 px-3 small mt-2 mb-0">{reqFeedback}</div>
          )}

          {overview && overview.requests.length > 0 && (
            <div className="mt-3 table-responsive">
              <table className="table table-sm small mb-0">
                <thead>
                  <tr className="text-muted">
                    <th>Protocolo</th>
                    <th>Tipo</th>
                    <th>Status</th>
                    <th>Prazo</th>
                    <th>Resposta</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.requests.map((r) => (
                    <tr key={r.protocol}>
                      <td className="font-monospace fw-semibold">{r.protocol}</td>
                      <td>{r.category_label}</td>
                      <td><span className="badge bg-light text-navy border">{r.status}</span></td>
                      <td>{r.due_at ? new Date(r.due_at).toLocaleDateString("pt-BR") : "—"}</td>
                      <td>{r.admin_response || "Em análise"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 4. Excluir minha conta */}
        <div>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <h3 className="h6 fw-bold text-danger mb-1 d-flex align-items-center gap-2">
                <Trash2 size={16} />
                <span>Excluir minha conta</span>
              </h3>
              <p className="small text-muted mb-0">
                Encerre sua conta e solicite a eliminação/anonimização dos seus dados pessoais.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDeleteBox((prev) => !prev)}
              className="btn btn-sm btn-outline-danger fw-semibold"
            >
              {showDeleteBox ? "Cancelar" : "Solicitar exclusão da conta"}
            </button>
          </div>

          {showDeleteBox && (
            <form onSubmit={handleDeleteAccount} className="mt-3 p-3 rounded-3 border border-danger bg-light">
              <div className="d-flex align-items-start gap-2 small text-danger mb-3">
                <AlertTriangle size={18} className="flex-shrink-0 mt-1" />
                <div>
                  <strong>Atenção antes de confirmar:</strong> o encerramento da conta causa perda imediata do acesso à plataforma, do histórico de estudos, planos e preferências; cancela assinaturas ativas para impedir cobranças futuras; e preserva apenas registros fiscais/financeiros exigidos por lei.
                </div>
              </div>
              {deleteError && <div className="alert alert-danger py-2 px-3 small mb-2">{deleteError}</div>}
              <div className="row g-2">
                <div className="col-12 col-md-5">
                  <input
                    type="password"
                    required
                    placeholder="Confirme sua senha atual"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-12 col-md-4">
                  <input
                    type="text"
                    placeholder="Motivo (opcional)"
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    className="form-control form-control-sm"
                  />
                </div>
                <div className="col-12 col-md-3">
                  <button
                    type="submit"
                    disabled={deleting}
                    className="btn btn-sm btn-danger fw-bold w-100"
                  >
                    {deleting ? "Encerrando..." : "Confirmar exclusão"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
