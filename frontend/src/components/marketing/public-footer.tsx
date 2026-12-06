"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ContactModal } from "@/components/modals/contact-modal";
import { TechnicalSupportTrigger } from "@/components/layout/technical-support-trigger";
import { Mail } from "lucide-react";

export function PublicFooter() {
  const [contactModalOpen, setContactModalOpen] = useState(false);

  return (
    <>
      <footer
        className="bg-navy text-cream pt-5 pb-28 md:pb-12 font-sans"
        style={{ borderTop: "1px solid rgba(214, 180, 106, 0.24)" }}
      >
        <div className="container">
          <div
            className="row g-4 align-items-start pb-4"
            style={{ borderBottom: "1px solid rgba(244, 241, 232, 0.12)" }}
          >
            {/* Coluna 1: Marca */}
            <div className="col-12 col-lg-3">
              <BrandLogo variant="horizontal" theme="dark" size={34} showTagline />
              <p
                className="small mt-3 mb-0"
                style={{ color: "rgba(244, 241, 232, 0.8)", lineHeight: 1.65 }}
              >
                Plataforma de inteligência estratégica aplicada à preparação para concursos públicos brasileiros.
              </p>
            </div>

            {/* Coluna 2: Ferramentas */}
            <div className="col-6 col-md-4 col-lg-2">
              <h3
                className="small fw-bold text-gold text-uppercase mb-3 font-display"
                style={{ letterSpacing: "0.08em", fontSize: "0.75rem" }}
              >
                Ferramentas
              </h3>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><Link href="/questoes-de-concursos" className="landing-footer-link">Questões</Link></li>
                <li><Link href="/simulados-inteligentes" className="landing-footer-link">Simulados</Link></li>
                <li><Link href="/inteligencia-artificial" className="landing-footer-link">Inteligência Artificial</Link></li>
                <li><Link href="/plano-de-estudos" className="landing-footer-link">Plano de Estudos</Link></li>
                <li><Link href="/flashcards-para-concursos" className="landing-footer-link">Flashcards</Link></li>
                <li><Link href="/redacao-para-concursos" className="landing-footer-link">Redação</Link></li>
                <li><Link href="/analise-de-edital" className="landing-footer-link">Análise de Edital</Link></li>
                <li><Link href="/guias" className="landing-footer-link">Guias de Estudo</Link></li>
              </ul>
            </div>

            {/* Coluna 3: Áreas de Concurso */}
            <div className="col-6 col-md-4 col-lg-2">
              <h3
                className="small fw-bold text-gold text-uppercase mb-3 font-display"
                style={{ letterSpacing: "0.08em", fontSize: "0.75rem" }}
              >
                Áreas
              </h3>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><Link href="/concursos/educacao" className="landing-footer-link">Educação</Link></li>
                <li><Link href="/concursos/policiais" className="landing-footer-link">Policiais</Link></li>
                <li><Link href="/concursos/tribunais" className="landing-footer-link">Tribunais</Link></li>
                <li><Link href="/concursos/fiscais" className="landing-footer-link">Fiscais</Link></li>
                <li><Link href="/concursos/bancarios" className="landing-footer-link">Bancários</Link></li>
                <li><Link href="/concursos/administrativos" className="landing-footer-link">Administrativos</Link></li>
                <li><Link href="/concursos/saude" className="landing-footer-link">Saúde</Link></li>
              </ul>
            </div>

            {/* Coluna 4: Bancas Validadas */}
            <div className="col-6 col-md-4 col-lg-2">
              <h3
                className="small fw-bold text-gold text-uppercase mb-3 font-display"
                style={{ letterSpacing: "0.08em", fontSize: "0.75rem" }}
              >
                Bancas
              </h3>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><Link href="/bancas" className="landing-footer-link fw-semibold">Todas as Bancas</Link></li>
                <li><Link href="/bancas/cebraspe" className="landing-footer-link">Cebraspe</Link></li>
                <li><Link href="/bancas/fgv" className="landing-footer-link">FGV</Link></li>
                <li><Link href="/bancas/fcc" className="landing-footer-link">FCC</Link></li>
                <li><Link href="/bancas/vunesp" className="landing-footer-link">VUNESP</Link></li>
                <li><Link href="/bancas/legalle" className="landing-footer-link">Legalle</Link></li>
                <li><Link href="/bancas/instituto-aocp" className="landing-footer-link">Instituto AOCP</Link></li>
                <li><Link href="/bancas/ibfc" className="landing-footer-link">IBFC</Link></li>
              </ul>
            </div>

            {/* Coluna 5: Institucional, Legal e Privacidade */}
            <div className="col-6 col-md-12 col-lg-3">
              <h3
                className="small fw-bold text-gold text-uppercase mb-3 font-display"
                style={{ letterSpacing: "0.08em", fontSize: "0.75rem" }}
              >
                Legal e Privacidade
              </h3>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><Link href="/sobre" className="landing-footer-link">Sobre o Olivio AI</Link></li>
                <li><Link href="/contato" className="landing-footer-link">Central de Contato</Link></li>
                <li><Link href="/termos-de-uso" className="landing-footer-link">Termos de Uso</Link></li>
                <li><Link href="/politica-de-privacidade" className="landing-footer-link">Política de Privacidade</Link></li>
                <li><Link href="/preferencias-de-cookies" className="landing-footer-link">Preferências de Cookies</Link></li>
                <li><Link href="/privacidade-e-dados" className="landing-footer-link">Privacidade e Proteção de Dados</Link></li>
                <li><Link href="/verificar-contrato" className="landing-footer-link">Verificar Contrato</Link></li>
                <li><Link href="/planos" className="landing-footer-link">Planos e Preços</Link></li>
                <li>
                  <button
                    type="button"
                    onClick={() => setContactModalOpen(true)}
                    className="landing-footer-link bg-transparent border-0 p-0 d-inline-flex align-items-center gap-2 font-sans text-start"
                    style={{ cursor: "pointer" }}
                    aria-haspopup="dialog"
                    aria-expanded={contactModalOpen}
                  >
                    <Mail size={15} strokeWidth={1.8} className="text-gold flex-shrink-0" aria-hidden="true" />
                    <span>Contato</span>
                  </button>
                </li>
                <li>
                  <TechnicalSupportTrigger />
                </li>
              </ul>
            </div>
          </div>

          <div
            className="pt-4 d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 small"
            style={{ color: "rgba(244, 241, 232, 0.72)" }}
          >
            <span>© {new Date().getFullYear()} OLIVIO AI — Inteligência para conquistar.</span>
            <span>CNPJ: 39.936.344/0001-42</span>
          </div>
        </div>
      </footer>

      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
      />
    </>
  );
}
