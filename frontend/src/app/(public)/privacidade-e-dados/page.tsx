import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/marketing/public-header";
import { PublicFooter } from "@/components/marketing/public-footer";
import { ArrowRight, CheckCircle2, Database, FileText, Lock, Mail, ShieldCheck, Sliders } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacidade e Proteção de Dados (LGPD)",
  description:
    "Conheça como o Olívio AI protege seus dados pessoais, utiliza inteligência artificial com transparência e garante o exercício dos seus direitos previstos na LGPD.",
  alternates: { canonical: "https://olivio.com.br/privacidade-e-dados" },
  robots: { index: true, follow: true },
};

export default function PrivacidadeEDadosPage() {
  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal">
      <PublicHeader />

      <section className="bg-navy text-cream py-5" style={{ borderBottom: "3px solid #D6B46A" }}>
        <div className="container py-2">
          <div className="olivio-kicker text-gold mb-2">
            <ShieldCheck size={14} className="me-1" />
            <span>Governança &amp; Transparência • LGPD (Lei nº 13.709/2018)</span>
          </div>
          <h1 className="h2 fw-bold text-cream mb-2">Privacidade e Proteção de Dados</h1>
          <p className="mb-0" style={{ color: "rgba(244, 241, 232, 0.85)", maxWidth: "720px" }}>
            Entenda de forma simples como cuidamos das suas informações, como funciona a privacidade nas ferramentas de inteligência artificial e como exercer seus direitos como titular.
          </p>
        </div>
      </section>

      <main className="flex-grow-1 py-5">
        <div className="container d-flex flex-column gap-4">
          {/* Atalhos diretos para titulares */}
          <div className="row g-4">
            <div className="col-12 col-md-4">
              <div className="bg-white rounded-4 p-4 h-100 shadow-sm" style={{ border: "1px solid rgba(20,43,69,0.1)" }}>
                <Sliders size={22} className="text-forest mb-2" />
                <h2 className="h6 fw-bold text-navy mb-2">Gerenciar minha privacidade</h2>
                <p className="small text-muted mb-3">
                  Se você já possui conta, acesse sua área de Perfil para baixar seus dados, ajustar comunicações, abrir solicitações ou encerrar sua conta.
                </p>
                <Link href="/perfil#privacidade" className="btn btn-sm btn-navy fw-semibold d-inline-flex align-items-center gap-1">
                  <span>Ir para Privacidade e meus dados</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="bg-white rounded-4 p-4 h-100 shadow-sm" style={{ border: "1px solid rgba(20,43,69,0.1)" }}>
                <FileText size={22} className="text-forest mb-2" />
                <h2 className="h6 fw-bold text-navy mb-2">Documentos oficiais (v1.0)</h2>
                <p className="small text-muted mb-3">
                  Consulte a íntegra dos nossos documentos jurídicos, atualizados em 5 de dezembro de 2026, com opção de impressão e PDF.
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <Link href="/termos-de-uso" className="btn btn-sm btn-outline-navy fw-semibold">
                    Termos de Uso
                  </Link>
                  <Link href="/politica-de-privacidade" className="btn btn-sm btn-outline-navy fw-semibold">
                    Política de Privacidade
                  </Link>
                </div>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="bg-white rounded-4 p-4 h-100 shadow-sm" style={{ border: "1px solid rgba(20,43,69,0.1)" }}>
                <Mail size={22} className="text-forest mb-2" />
                <h2 className="h6 fw-bold text-navy mb-2">Canal oficial de privacidade</h2>
                <p className="small text-muted mb-2">
                  Controlador: <strong>Olivio Pereira Ferreira</strong> (CNPJ 39.936.344/0001-42) — Rua Ernestina Monteiro Pordeus, 113, Manaíra, João Pessoa - PB.
                </p>
                <a href="mailto:suporte@olivio.com.br?subject=Privacidade%20e%20Prote%C3%A7%C3%A3o%20de%20Dados%20%E2%80%94%20LGPD" className="small fw-bold text-forest">
                  suporte@olivio.com.br
                </a>
              </div>
            </div>
          </div>

          {/* Seus direitos na LGPD */}
          <div className="bg-white rounded-4 p-4 p-md-5 shadow-sm" style={{ border: "1px solid rgba(20,43,69,0.1)" }}>
            <div className="d-flex align-items-center gap-2 mb-3">
              <Database size={20} className="text-forest" />
              <h2 className="h5 fw-bold text-navy mb-0">Seus direitos como titular de dados (LGPD)</h2>
            </div>
            <div className="row g-3 small">
              {[
                "Confirmar a existência de tratamento e acessar seus dados pessoais;",
                "Corrigir dados incompletos, inexatos ou desatualizados;",
                "Baixar uma cópia estruturada dos seus dados em formato JSON;",
                "Revogar consentimentos de comunicações promocionais ou cookies a qualquer momento;",
                "Solicitar a revisão de recomendações automatizadas (Art. 20 da LGPD);",
                "Solicitar a exclusão da conta e eliminação/anonimização de dados, respeitadas obrigações legais.",
              ].map((item) => (
                <div key={item} className="col-12 col-md-6 d-flex align-items-start gap-2">
                  <CheckCircle2 size={16} className="text-forest flex-shrink-0 mt-1" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Transparência sobre IA e Segurança */}
          <div className="bg-white rounded-4 p-4 p-md-5 shadow-sm" style={{ border: "1px solid rgba(20,43,69,0.1)" }}>
            <div className="d-flex align-items-center gap-2 mb-3">
              <Lock size={20} className="text-forest" />
              <h2 className="h5 fw-bold text-navy mb-0">Inteligência artificial, parceiros e segurança</h2>
            </div>
            <p className="small text-charcoal mb-2" style={{ lineHeight: 1.7 }}>
              O Olívio AI utiliza modelos de linguagem (incluindo a API Gemini do Google) para análise de editais, geração de questões, correção de redações e tutoria educacional. Buscamos minimizar o envio de dados pessoais desnecessários aos modelos de IA e nunca enviamos senhas ou credenciais financeiras.
            </p>
            <p className="small text-charcoal mb-0" style={{ lineHeight: 1.7 }}>
              Pagamentos são processados via AbacatePay; comunicações transacionais e campanhas opcionais utilizam infraestrutura autenticada (SPF, DKIM e DMARC) com descadastramento imediato. Você também pode gerenciar seus cookies em{" "}
              <Link href="/preferencias-de-cookies" className="text-forest fw-semibold text-decoration-underline">
                Preferências de Cookies
              </Link>
              .
            </p>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
