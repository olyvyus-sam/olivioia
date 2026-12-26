"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  COOKIE_AUDIT_INVENTORY,
  getSavedCookiePreferences,
  saveCookiePreferences,
} from "@/lib/cookie-consent";
import { CheckCircle2, ShieldCheck } from "lucide-react";

export function CookiePreferencesCenter() {
  const [functional, setFunctional] = useState(true);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const saved = getSavedCookiePreferences();
    if (saved) {
      setFunctional(saved.functional);
      setAnalytics(saved.analytics);
      setMarketing(saved.marketing);
      setUpdatedAt(saved.updatedAt);
    }
  }, []);

  const persist = async (
    next: { functional: boolean; analytics: boolean; marketing: boolean },
    method: "accept_all" | "essential_only" | "custom",
    msg: string
  ) => {
    setSaving(true);
    const saved = await saveCookiePreferences(next, method);
    setFunctional(saved.functional);
    setAnalytics(saved.analytics);
    setMarketing(saved.marketing);
    setUpdatedAt(saved.updatedAt);
    setFeedback(msg);
    setSaving(false);
  };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="bg-white rounded-4 p-4 p-md-5 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4 pb-3 border-bottom">
          <div>
            <h2 className="h5 fw-bold text-navy mb-1">Gerenciar categorias de cookies</h2>
            <p className="small text-muted mb-0">
              Suas escolhas são aplicadas imediatamente ao navegador e registradas para auditoria.
              {updatedAt && ` Última atualização: ${new Date(updatedAt).toLocaleString("pt-BR")}.`}
            </p>
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                persist(
                  { functional: false, analytics: false, marketing: false },
                  "essential_only",
                  "Preferências salvas: apenas cookies essenciais ativos."
                )
              }
              className="btn btn-sm btn-outline-navy fw-semibold"
            >
              Apenas essenciais
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                persist(
                  { functional: true, analytics: true, marketing: true },
                  "accept_all",
                  "Preferências salvas: todas as categorias ativadas."
                )
              }
              className="btn btn-sm btn-navy fw-semibold"
            >
              Aceitar todos
            </button>
          </div>
        </div>

        {feedback && (
          <div className="alert alert-success small d-flex align-items-center gap-2 mb-4">
            <CheckCircle2 size={16} />
            <span>{feedback}</span>
          </div>
        )}

        <div className="d-flex flex-column gap-3 mb-4">
          <div className="p-3 rounded-3 d-flex justify-content-between align-items-start gap-3" style={{ backgroundColor: "#FAF8F3" }}>
            <div>
              <div className="fw-bold text-navy">1. Cookies Essenciais</div>
              <p className="small text-muted mb-0">
                Necessários para login, autenticação segura, proteção contra fraudes e funcionamento da plataforma. Não podem ser desativados.
              </p>
            </div>
            <span className="badge bg-navy text-gold flex-shrink-0">Sempre ativos</span>
          </div>

          <label className="p-3 rounded-3 d-flex justify-content-between align-items-start gap-3 border" style={{ cursor: "pointer" }}>
            <div>
              <div className="fw-bold text-navy">2. Funcionalidade e personalização</div>
              <p className="small text-muted mb-0">
                Guardam preferências de interface, como tema claro/escuro e concurso selecionado.
              </p>
            </div>
            <input
              type="checkbox"
              className="form-check-input mt-1"
              checked={functional}
              onChange={(e) => setFunctional(e.target.checked)}
            />
          </label>

          <label className="p-3 rounded-3 d-flex justify-content-between align-items-start gap-3 border" style={{ cursor: "pointer" }}>
            <div>
              <div className="fw-bold text-navy">3. Análise e desempenho</div>
              <p className="small text-muted mb-0">
                Ajudam a entender como a plataforma é utilizada de forma agregada para melhorar velocidade e experiência. Bloqueados até seu consentimento.
              </p>
            </div>
            <input
              type="checkbox"
              className="form-check-input mt-1"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
            />
          </label>

          <label className="p-3 rounded-3 d-flex justify-content-between align-items-start gap-3 border" style={{ cursor: "pointer" }}>
            <div>
              <div className="fw-bold text-navy">4. Marketing e publicidade</div>
              <p className="small text-muted mb-0">
                Permitem medir a eficácia de campanhas de pesquisa (ex.: Google Ads). Bloqueados até seu consentimento.
              </p>
            </div>
            <input
              type="checkbox"
              className="form-check-input mt-1"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
            />
          </label>
        </div>

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <Link href="/politica-de-privacidade" className="small text-forest fw-semibold text-decoration-underline">
            Ler Política de Privacidade completa
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              persist(
                { functional, analytics, marketing },
                "custom",
                "Suas preferências personalizadas de cookies foram salvas."
              )
            }
            className="btn btn-gold text-navy fw-bold px-4"
          >
            {saving ? "Salvando..." : "Salvar preferências"}
          </button>
        </div>
      </div>

      {/* Tabela transparente dos cookies auditados */}
      <div className="bg-white rounded-4 p-4 p-md-5 shadow-sm" style={{ border: "1px solid rgba(20, 43, 69, 0.1)" }}>
        <div className="d-flex align-items-center gap-2 mb-3">
          <ShieldCheck size={20} className="text-forest" />
          <h2 className="h5 fw-bold text-navy mb-0">Inventário de cookies e tecnologias utilizadas</h2>
        </div>
        <div className="table-responsive">
          <table className="table align-middle small mb-0">
            <thead>
              <tr className="text-navy">
                <th>Nome</th>
                <th>Fornecedor</th>
                <th>Categoria</th>
                <th>Finalidade</th>
                <th>Prazo</th>
                <th>Ativação</th>
              </tr>
            </thead>
            <tbody>
              {COOKIE_AUDIT_INVENTORY.map((item) => (
                <tr key={item.name}>
                  <td className="fw-semibold font-monospace">{item.name}</td>
                  <td>{item.provider}</td>
                  <td><span className="badge bg-light text-navy border">{item.category}</span></td>
                  <td>{item.purpose}</td>
                  <td>{item.retention}</td>
                  <td>{item.activation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
