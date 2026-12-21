"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./moy-public-theme.css";
import { trackMarketingEvent } from "@/lib/tracking";
import { ArrowRight, ChevronDown, LogIn, Menu, X } from "lucide-react";

const TOOLS_LINKS = [
  { label: "Questões de Concursos", href: "/questoes-de-concursos", desc: "Comentários e Caderno de Erros" },
  { label: "Simulados Inteligentes", href: "/simulados-inteligentes", desc: "Provas cronometradas por edital" },
  { label: "Inteligência Artificial", href: "/inteligencia-artificial", desc: "Tutor Virtual e análise de editais" },
  { label: "Plano de Estudos", href: "/plano-de-estudos", desc: "Edital Verticalizado e cronograma" },
  { label: "Flashcards Inteligentes", href: "/flashcards-para-concursos", desc: "Repetição espaçada automática" },
  { label: "Redação para Concursos", href: "/redacao-para-concursos", desc: "Correção detalhada de 0 a 100" },
];

const AREAS_LINKS = [
  { label: "Educação", href: "/concursos/educacao" },
  { label: "Carreiras Policiais", href: "/concursos/policiais" },
  { label: "Tribunais", href: "/concursos/tribunais" },
  { label: "Carreiras Fiscais", href: "/concursos/fiscais" },
  { label: "Bancários", href: "/concursos/bancarios" },
  { label: "Administrativos", href: "/concursos/administrativos" },
  { label: "Saúde", href: "/concursos/saude" },
];

const BOARDS_LINKS = [
  { label: "Cebraspe", href: "/bancas/cebraspe" },
  { label: "FGV", href: "/bancas/fgv" },
  { label: "FCC", href: "/bancas/fcc" },
  { label: "VUNESP", href: "/bancas/vunesp" },
  { label: "Legalle Concursos", href: "/bancas/legalle" },
  { label: "Instituto AOCP", href: "/bancas/instituto-aocp" },
  { label: "IBFC", href: "/bancas/ibfc" },
];

type DropdownKey = "ferramentas" | "areas" | "bancas" | null;

export function PublicHeader() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<DropdownKey>(null);
  const navRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileNavOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const toggleMenu = (key: DropdownKey) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const closeAll = () => {
    setOpenMenu(null);
    setMobileNavOpen(false);
  };

  return (
    <>
      <a
        href="#main-content"
        className="visually-hidden-focusable position-fixed top-0 start-0 m-2 px-3 py-2 rounded-3 bg-navy text-cream fw-semibold text-decoration-none shadow"
        style={{ zIndex: 2000 }}
      >
        Pular para o conteúdo principal
      </a>
      <header
      ref={navRef}
      className="sticky-top bg-navy"
      style={{
        zIndex: 1030,
        borderBottom: "1px solid rgba(244, 241, 232, 0.12)",
      }}
    >
      <nav className="navbar navbar-expand-lg navbar-dark py-3" aria-label="Navegação principal">
        <div className="container">
          <Link
            href="/"
            onClick={closeAll}
            className="navbar-brand p-0 m-0 d-inline-flex align-items-center"
          >
            <picture className="d-inline-flex align-items-center">
              <source srcSet="/brand/moy/moy-header-dark.webp" type="image/webp" />
              <img
                src="/brand/moy/moy-header-dark.png"
                alt="MOY — Mind Over Yesterday"
                width={963}
                height={299}
                style={{ width: 132, height: "auto", display: "block" }}
              />
            </picture>
          </Link>

          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="navbar-toggler text-cream p-2 d-lg-none"
            style={{ borderColor: "rgba(244, 241, 232, 0.28)" }}
            aria-label={mobileNavOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileNavOpen}
          >
            {mobileNavOpen ? <X size={20} strokeWidth={1.8} /> : <Menu size={20} strokeWidth={1.8} />}
          </button>

          <div
            className={`${
              mobileNavOpen ? "d-flex flex-column w-100 pt-3" : "d-none"
            } d-lg-flex flex-lg-row align-items-lg-center flex-grow-1 justify-content-lg-between ms-lg-4`}
          >
            <ul className="navbar-nav mx-auto mb-3 mb-lg-0 gap-lg-2 align-items-lg-center">
              {/* Dropdown: Ferramentas */}
              <li className="nav-item position-relative">
                <button
                  type="button"
                  onClick={() => toggleMenu("ferramentas")}
                  className="nav-link px-3 fw-medium bg-transparent border-0 d-inline-flex align-items-center gap-1"
                  style={{ color: "rgba(244, 241, 232, 0.9)" }}
                  aria-expanded={openMenu === "ferramentas"}
                  aria-haspopup="true"
                >
                  <span>Ferramentas</span>
                  <ChevronDown
                    size={15}
                    style={{
                      transform: openMenu === "ferramentas" ? "rotate(180deg)" : "none",
                      transition: "transform 0.15s ease",
                    }}
                  />
                </button>
                {openMenu === "ferramentas" && (
                  <div
                    className="bg-white rounded-4 shadow-lg p-3 mt-1"
                    style={{
                      position: mobileNavOpen ? "static" : "absolute",
                      top: "100%",
                      left: 0,
                      minWidth: mobileNavOpen ? "100%" : "320px",
                      zIndex: 1050,
                      border: "1px solid rgba(20, 43, 69, 0.12)",
                    }}
                  >
                    <div className="d-flex flex-column gap-1">
                      {TOOLS_LINKS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeAll}
                          className="text-decoration-none p-2 rounded-3 d-block"
                          style={{ color: "#142B45" }}
                        >
                          <div className="fw-semibold small">{item.label}</div>
                          <div className="text-muted" style={{ fontSize: "0.76rem" }}>
                            {item.desc}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </li>

              {/* Dropdown: Áreas */}
              <li className="nav-item position-relative">
                <button
                  type="button"
                  onClick={() => toggleMenu("areas")}
                  className="nav-link px-3 fw-medium bg-transparent border-0 d-inline-flex align-items-center gap-1"
                  style={{ color: "rgba(244, 241, 232, 0.9)" }}
                  aria-expanded={openMenu === "areas"}
                  aria-haspopup="true"
                >
                  <span>Áreas</span>
                  <ChevronDown
                    size={15}
                    style={{
                      transform: openMenu === "areas" ? "rotate(180deg)" : "none",
                      transition: "transform 0.15s ease",
                    }}
                  />
                </button>
                {openMenu === "areas" && (
                  <div
                    className="bg-white rounded-4 shadow-lg p-3 mt-1"
                    style={{
                      position: mobileNavOpen ? "static" : "absolute",
                      top: "100%",
                      left: 0,
                      minWidth: mobileNavOpen ? "100%" : "230px",
                      zIndex: 1050,
                      border: "1px solid rgba(20, 43, 69, 0.12)",
                    }}
                  >
                    <div className="d-flex flex-column gap-1">
                      {AREAS_LINKS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeAll}
                          className="text-decoration-none px-2 py-2 rounded-3 fw-medium small"
                          style={{ color: "#142B45" }}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </li>

              {/* Dropdown: Bancas */}
              <li className="nav-item position-relative">
                <button
                  type="button"
                  onClick={() => toggleMenu("bancas")}
                  className="nav-link px-3 fw-medium bg-transparent border-0 d-inline-flex align-items-center gap-1"
                  style={{ color: "rgba(244, 241, 232, 0.9)" }}
                  aria-expanded={openMenu === "bancas"}
                  aria-haspopup="true"
                >
                  <span>Bancas</span>
                  <ChevronDown
                    size={15}
                    style={{
                      transform: openMenu === "bancas" ? "rotate(180deg)" : "none",
                      transition: "transform 0.15s ease",
                    }}
                  />
                </button>
                {openMenu === "bancas" && (
                  <div
                    className="bg-white rounded-4 shadow-lg p-3 mt-1"
                    style={{
                      position: mobileNavOpen ? "static" : "absolute",
                      top: "100%",
                      left: 0,
                      minWidth: mobileNavOpen ? "100%" : "220px",
                      zIndex: 1050,
                      border: "1px solid rgba(20, 43, 69, 0.12)",
                    }}
                  >
                    <div className="d-flex flex-column gap-1">
                      {BOARDS_LINKS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeAll}
                          className="text-decoration-none px-2 py-2 rounded-3 fw-medium small"
                          style={{ color: "#142B45" }}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </li>

              {/* Link direto: Planos */}
              <li className="nav-item">
                <Link
                  href="/planos"
                  onClick={closeAll}
                  className="nav-link px-3 fw-medium"
                  style={{ color: "rgba(244, 241, 232, 0.9)" }}
                >
                  Planos
                </Link>
              </li>
            </ul>

            <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-2">
              <Link
                href="/login"
                onClick={closeAll}
                className="btn btn-outline-cream btn-sm px-3 py-2 d-inline-flex align-items-center justify-content-center gap-2"
              >
                <LogIn size={15} />
                <span>Entrar</span>
              </Link>
              <Link
                href="/planos"
                onClick={() => {
                  trackMarketingEvent("cta_click", {
                    cta_location: "header",
                    cta_label: "Conhecer os planos",
                  });
                  closeAll();
                }}
                className="btn btn-gold btn-sm px-3 py-2 d-inline-flex align-items-center justify-content-center gap-2 fw-semibold"
              >
                <span>Conhecer os planos</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </nav>
    </header>
    </>
  );
}
