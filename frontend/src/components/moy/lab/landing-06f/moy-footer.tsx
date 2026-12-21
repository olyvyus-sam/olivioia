"use client";

import React from "react";
import Link from "next/link";
import { Headphones, Mail } from "lucide-react";
import "./moy-footer.css";

interface FooterLink {
  label: string;
  href: string;
  strong?: boolean;
}

const FERRAMENTAS_LINKS: FooterLink[] = [
  { label: "Questões", href: "/questoes-de-concursos" },
  { label: "Simulados", href: "/simulados-inteligentes" },
  { label: "Inteligência Artificial", href: "/inteligencia-artificial" },
  { label: "Plano de Estudos", href: "/plano-de-estudos" },
  { label: "Flashcards", href: "/flashcards-para-concursos" },
  { label: "Redação", href: "/redacao-para-concursos" },
  { label: "Análise de Edital", href: "/analise-de-edital" },
  { label: "Guias de Estudo", href: "/guias" },
];

const AREAS_LINKS: FooterLink[] = [
  { label: "Educação", href: "/concursos/educacao" },
  { label: "Policiais", href: "/concursos/policiais" },
  { label: "Tribunais", href: "/concursos/tribunais" },
  { label: "Fiscais", href: "/concursos/fiscais" },
  { label: "Bancários", href: "/concursos/bancarios" },
  { label: "Administrativos", href: "/concursos/administrativos" },
  { label: "Saúde", href: "/concursos/saude" },
];

const BANCAS_LINKS: FooterLink[] = [
  { label: "Todas as Bancas", href: "/bancas", strong: true },
  { label: "Cebraspe", href: "/bancas/cebraspe" },
  { label: "FGV", href: "/bancas/fgv" },
  { label: "FCC", href: "/bancas/fcc" },
  { label: "VUNESP", href: "/bancas/vunesp" },
  { label: "Legalle", href: "/bancas/legalle" },
  { label: "Instituto AOCP", href: "/bancas/instituto-aocp" },
  { label: "IBFC", href: "/bancas/ibfc" },
];

const LEGAL_LINKS: FooterLink[] = [
  { label: "Sobre a MOY", href: "/sobre" },
  { label: "Central de Contato", href: "/contato" },
  { label: "Termos de Uso", href: "/termos-de-uso-moy" },
  { label: "Política de Privacidade", href: "/politica-de-privacidade-moy" },
  { label: "Preferências de Cookies", href: "/preferencias-de-cookies" },
  { label: "Privacidade e Proteção de Dados", href: "/privacidade-e-dados" },
  { label: "Verificar Contrato", href: "/verificar-contrato" },
  { label: "Planos e Preços", href: "#planos" },
];

export function MoyFooter({ id = "rodape" }: { id?: string }) {
  return (
    <footer id={id} className="moy-footer" aria-label="Rodapé MOY">
      <div className="moy-footer-wrap">
        <div className="moy-footer-grid">
          {/* Coluna 1: Marca */}
          <div className="moy-footer-brand">
            <a
              href="#inicio"
              className="moy-footer-brand-link"
              aria-label="MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã."
            >
              <picture className="moy-footer-logo-picture">
                <source
                  srcSet="/brand/moy/moy-header-dark.webp"
                  type="image/webp"
                />
                <img
                  src="/brand/moy/moy-header-dark.png"
                  alt="MOY.ia"
                  width={963}
                  height={299}
                  decoding="async"
                  className="moy-footer-logo-img"
                />
              </picture>
            </a>
            <div className="moy-footer-slogans">
              <p className="moy-footer-slogan-en">Mind Over Yesterday</p>
              <p className="moy-footer-slogan-pt">
                Supere o ontem. Conquiste o amanhã.
              </p>
            </div>
            <p className="moy-footer-desc">
              Plataforma de inteligência estratégica aplicada à preparação para
              concursos públicos brasileiros.
            </p>
          </div>

          {/* Coluna 2: Ferramentas */}
          <nav aria-label="Ferramentas">
            <h3 className="moy-footer-heading">Ferramentas</h3>
            <ul className="moy-footer-list">
              {FERRAMENTAS_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="moy-footer-link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Coluna 3: Áreas */}
          <nav aria-label="Áreas">
            <h3 className="moy-footer-heading">Áreas</h3>
            <ul className="moy-footer-list">
              {AREAS_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="moy-footer-link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Coluna 4: Bancas */}
          <nav aria-label="Bancas">
            <h3 className="moy-footer-heading">Bancas</h3>
            <ul className="moy-footer-list">
              {BANCAS_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`moy-footer-link${item.strong ? " moy-footer-link--strong" : ""}`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Coluna 5: Legal e Privacidade */}
          <nav aria-label="Legal e Privacidade">
            <h3 className="moy-footer-heading">Legal e Privacidade</h3>
            <ul className="moy-footer-list">
              {LEGAL_LINKS.map((item) => (
                <li key={item.label}>
                  {item.href.startsWith("#") ? (
                    <a href={item.href} className="moy-footer-link">
                      {item.label}
                    </a>
                  ) : (
                    <Link href={item.href} className="moy-footer-link">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}

              <li>
                <div className="moy-footer-contact-wrap">
                  <a
                    href="mailto:suporte@moy.ia.br"
                    className="moy-footer-link"
                    data-testid="f06-contato-link"
                  >
                    <Mail
                      size={15}
                      strokeWidth={1.8}
                      className="moy-footer-icon"
                      aria-hidden="true"
                    />
                    <span>Contato</span>
                  </a>
                  <span className="moy-footer-contact-email">
                    suporte@moy.ia.br
                  </span>
                </div>
              </li>

              <li>
                <a
                  href="https://wa.me/5491168888202?text=Ol%C3%A1!%20Preciso%20de%20suporte%20t%C3%A9cnico%20na%20MOY."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="moy-footer-link moy-footer-support"
                  data-testid="f06-suporte-whatsapp"
                >
                  <Headphones
                    size={15}
                    strokeWidth={1.8}
                    className="moy-footer-icon"
                    aria-hidden="true"
                  />
                  <span>Suporte Técnico</span>
                  <span className="moy-footer-badge">WhatsApp</span>
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="moy-footer-bottom">
          <span>
            © 2026 MOY — Mind Over Yesterday. Supere o ontem. Conquiste o amanhã.
          </span>
          <span>CNPJ: 39.936.344/0001-42</span>
        </div>
      </div>
    </footer>
  );
}
