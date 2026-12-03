"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ModuleIcon, type OlivioModuleKey } from "@/components/ui/module-icon";
import { ContactModal } from "@/components/modals/contact-modal";
import { TechnicalSupportTrigger } from "@/components/layout/technical-support-trigger";
import { PLAN_COMPARISON_ROWS, PLAN_OFFERS } from "@/lib/plan-offers";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  LogIn,
  Mail,
  Menu,
  Minus,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

/* ─── Tipos ─────────────────────────────────────────────── */

interface PublicPlan {
  id?: string;
  code: string;
  name: string;
  duration_months: number;
  price_cents: number;
  price_formatted: string;
  monthly_equivalent_formatted: string;
  currency: string;
  is_active: boolean;
  checkout_enabled: boolean;
  status_label: string;
  badge_text?: string | null;
  pix_discount_percentage?: number;
  pix_price_cents?: number;
  pix_price_formatted?: string;
  pix_label?: string;
  asaas_link?: string;
}

/* ─── Dados Comerciais Reais (Fallback Seguro) ──────────── */

const DEFAULT_PUBLIC_PLANS: PublicPlan[] = [
  {
    code: "TRIMESTRAL",
    name: "PLANO TRIMESTRAL",
    duration_months: 3,
    price_cents: 12990,
    price_formatted: "R$ 129,90",
    monthly_equivalent_formatted: "R$ 43,30",
    currency: "BRL",
    is_active: true,
    checkout_enabled: true,
    status_label: "PIX com 5% OFF",
    badge_text: null,
    pix_discount_percentage: 5,
    pix_price_cents: 12340,
    pix_price_formatted: "R$ 123,40",
    pix_label: "PIX com 5% OFF",
    asaas_link: "https://www.asaas.com/000/c/9plk4ubkohliud2k",
  },
  {
    code: "SEMESTRAL",
    name: "PLANO SEMESTRAL",
    duration_months: 6,
    price_cents: 23990,
    price_formatted: "R$ 239,90",
    monthly_equivalent_formatted: "R$ 39,98",
    currency: "BRL",
    is_active: true,
    checkout_enabled: true,
    status_label: "PIX com 8% OFF",
    badge_text: "MAIS ESCOLHIDO",
    pix_discount_percentage: 8,
    pix_price_cents: 22071,
    pix_price_formatted: "R$ 220,71",
    pix_label: "PIX com 8% OFF",
    asaas_link: "https://www.asaas.com/000/c/q5asmyncu00vluro",
  },
  {
    code: "ANUAL",
    name: "PLANO ANUAL",
    duration_months: 12,
    price_cents: 39990,
    price_formatted: "R$ 399,90",
    monthly_equivalent_formatted: "R$ 33,33",
    currency: "BRL",
    is_active: true,
    checkout_enabled: true,
    status_label: "PIX com 10% OFF",
    badge_text: "APROVAÇÃO TOTAL",
    pix_discount_percentage: 10,
    pix_price_cents: 35991,
    pix_price_formatted: "R$ 359,91",
    pix_label: "PIX com 10% OFF",
    asaas_link: "https://www.asaas.com/000/c/ntek1e38z4g03ykw",
  },
];

/* ─── Arquitetura Modular do Ecossistema ────────────────── */

type EcosystemCategory = "planejamento" | "pratica" | "memoria" | "legislacao";

interface EcosystemModuleCard {
  module: OlivioModuleKey;
  title: string;
  summary: string;
  metric: string;
  href: string;
}

const ECOSYSTEM_TABS: Array<{
  id: EcosystemCategory;
  label: string;
  headline: string;
  modules: EcosystemModuleCard[];
}> = [
  {
    id: "planejamento",
    label: "Edital & Cronograma",
    headline: "Do edital bruto a um plano executável por disciplina, peso e prazo real.",
    modules: [
      {
        module: "editais",
        title: "Edital Verticalizado Vivo",
        summary: "Envie o PDF de qualquer edital ou inicie pela biblioteca interna. Extraímos cargos, disciplinas e cada tópico com barra de domínio.",
        metric: "Mapeamento automático de conteúdo",
        href: "/edital-verticalizado",
      },
      {
        module: "cronograma",
        title: "Cronograma Adaptativo",
        summary: "Distribuição inteligente da sua carga horária com recálculo dinâmico conforme seu ritmo e data da prova.",
        metric: "Priorização por peso do edital",
        href: "/cronograma",
      },
      {
        module: "desempenho",
        title: "Analytics de Evolução",
        summary: "Acompanhe acertos por disciplina, constância diária, lacunas críticas e relatório completo para impressão.",
        metric: "Métricas reais da sua jornada",
        href: "/desempenho",
      },
    ],
  },
  {
    id: "pratica",
    label: "Questões & BancaDNA",
    headline: "Treine exatamente como a sua banca cobra, com diagnóstico de pegadinhas.",
    modules: [
      {
        module: "bancadna",
        title: "BancaDNA & Inteligência de Bancas",
        summary: "Perfil empírico de bancas (Cebraspe, FGV, FCC, Legalle e mais) com taxonomia de distratores e estratégia dirigida.",
        metric: "Padrão real da banca examinadora",
        href: "/inteligencia-banca",
      },
      {
        module: "questoes",
        title: "Banco de Questões & Geração IA",
        summary: "Busca multi-filtro por disciplina, banca, status e geração sob demanda com gabarito comentado item a item.",
        metric: "Questões inéditas e comentadas",
        href: "/questoes",
      },
      {
        module: "simulados",
        title: "Simulados Adaptativos",
        summary: "Simulados cronometrados que priorizam questões inéditas e disciplinas abaixo de 70% de aproveitamento.",
        metric: "Integração direta com Caderno de Erros",
        href: "/simulados",
      },
    ],
  },
  {
    id: "memoria",
    label: "Memória & Tutor IA",
    headline: "Retenção científica com algoritmo FSRS e orientação fundamentada no seu acervo.",
    modules: [
      {
        module: "flashcards",
        title: "Cartões de Revisão FSRS",
        summary: "Algoritmo de repetição espaçada que agenda cada revisão exatamente antes da curva de esquecimento.",
        metric: "Retenção de longo prazo otimizada",
        href: "/flashcards",
      },
      {
        module: "revisoes",
        title: "Caderno de Erros Inteligente",
        summary: "Cada questão errada vira revisão ativa até você dominar o tema e pode gerar flashcards em um clique.",
        metric: "Transforme erros em aprovação",
        href: "/caderno-erros",
      },
      {
        module: "tutor",
        title: "Professor Particular IA (RAG)",
        summary: "Tire dúvidas com respostas ancoradas nos seus PDFs, leis e editais — com transparência sobre a fonte.",
        metric: "Sem invenções fora do seu material",
        href: "/tutor",
      },
    ],
  },
  {
    id: "legislacao",
    label: "Vade Mecum, Redação & Estúdio",
    headline: "Estudo profundo com lei seca interativa, correção discursiva e multimídia.",
    modules: [
      {
        module: "legislacao",
        title: "Vade Mecum Interativo",
        summary: "Leitura estruturada por artigo com grifos, anotações pessoais e conversão direta de dispositivos em flashcards.",
        metric: "Legislação essencial organizada",
        href: "/vade-mecum",
      },
      {
        module: "redacoes",
        title: "Laboratório de Redação IA",
        summary: "Temas aderentes ao concurso, folha estruturada e avaliação detalhada de 0 a 100 pontos por critérios oficiais.",
        metric: "Feedback técnico critério a critério",
        href: "/redacao",
      },
      {
        module: "mapas-mentais",
        title: "Estúdio de Resumos, Mapas & Áudio",
        summary: "Resumos pedagógicos exportáveis em PDF institucional, mapas mentais interativos e áudio-resumos em português.",
        metric: "Estude lendo, visualizando ou ouvindo",
        href: "/resumos",
      },
    ],
  },
];

const COMO_FUNCIONA = [
  {
    numero: "01",
    module: "editais" as OlivioModuleKey,
    titulo: "Envie o edital do seu concurso",
    descricao:
      "Faça upload do PDF do seu edital ou selecione um concurso estruturado na plataforma. A OLIVIO AI identifica cargos, disciplinas e tópicos automaticamente.",
  },
  {
    numero: "02",
    module: "cronograma" as OlivioModuleKey,
    titulo: "Receba sua estratégia personalizada",
    descricao:
      "Em minutos, a OLIVIO AI estrutura seu cronograma, ativa o perfil da banca e prepara questões, resumos e cartões de revisão alinhados ao seu cargo.",
  },
  {
    numero: "03",
    module: "conquistas" as OlivioModuleKey,
    titulo: "Execute, revise e acompanhe sua evolução",
    descricao:
      "Pratique simulados adaptativos, corrija pontos fracos no Caderno de Erros e acompanhe seu avanço real disciplina por disciplina até o dia da prova.",
  },
];

const FAQ_ITEMS = [
  {
    pergunta: "Preciso cadastrar cartão de crédito para o teste gratuito de 7 dias?",
    resposta:
      "Não. O teste gratuito de 7 dias não exige cartão de crédito nem dados de pagamento. Você cria sua conta, testa a plataforma completa e decide depois.",
  },
  {
    pergunta: "O que acontece quando os 7 dias gratuitos terminam?",
    resposta:
      "Não há cobrança automática. Seu histórico, materiais e progresso permanecem preservados para quando você escolher um plano.",
  },
  {
    pergunta: "Para quais concursos públicos a OLIVIO AI funciona?",
    resposta:
      "Para qualquer concurso público que possua edital em PDF. Basta enviar o edital na plataforma para que a OLIVIO AI estruture disciplinas, tópicos, cronograma e questões automaticamente.",
  },
  {
    pergunta: "O Tutor IA inventa respostas fora do conteúdo?",
    resposta:
      "Não. O Professor Particular IA opera ancorado nos materiais enviados, no conteúdo programático do edital e na legislação aplicável, sinalizando claramente quando algo não consta na fonte.",
  },
  {
    pergunta: "Como funcionam os descontos no PIX e as formas de pagamento?",
    resposta:
      "Aceitamos PIX com descontos progressivos (5% no Trimestral, 8% no Semestral e 10% no Anual — válido 1x por CPF) e Cartão de Crédito com checkout seguro via Asaas.",
  },
  {
    pergunta: "Posso estudar pelo celular, tablet e computador?",
    resposta:
      "Sim. A plataforma é totalmente responsiva e funciona diretamente no navegador em qualquer dispositivo, com suporte a instalação como aplicativo (PWA).",
  },
];

function isUnavailableCell(value: string): boolean {
  return value.trim() === "—" || value.trim() === "-";
}

function isIncludedHighlightCell(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.includes("incluíd") ||
    normalized.includes("ilimitad") ||
    normalized.includes("completo") ||
    normalized.includes("prioridade") ||
    normalized.includes("ampliada") ||
    normalized.includes("mapas") ||
    normalized.includes("voz") ||
    normalized.includes("áudio")
  );
}

/* ─── Componente Principal ──────────────────────────────── */

export default function HomePage() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [publicPlans, setPublicPlans] = useState<PublicPlan[]>(DEFAULT_PUBLIC_PLANS);
  const [activeCategory, setActiveCategory] = useState<EcosystemCategory>("planejamento");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactModalOpen, setContactModalOpen] = useState(false);

  useEffect(() => {
    async function fetchPublicPlans() {
      try {
        const res = await fetch("/api/v1/subscriptions/public/plans");
        if (res.ok) {
          const data: PublicPlan[] = await res.json();
          if (Array.isArray(data) && data.length > 0) setPublicPlans(data);
        }
      } catch {
        /* mantém fallback real */
      }
    }
    fetchPublicPlans();
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem("last_hpv", String(Date.now()));
    } catch {
      /* noop */
    }
  }, []);

  const handleCtaClick = () => {
    try {
      sessionStorage.setItem("cta_click", String(Date.now()));
    } catch {
      /* noop */
    }
  };

  const activeTab = ECOSYSTEM_TABS.find((t) => t.id === activeCategory) || ECOSYSTEM_TABS[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "OLIVIO AI",
        url: "https://olivio.com.br",
        logo: "https://olivio.com.br/brand/marca_check.svg",
        slogan: "Inteligência para conquistar.",
        description:
          "Plataforma de inteligência estratégica aplicada à preparação para concursos públicos.",
      },
      {
        "@type": "SoftwareApplication",
        name: "OLIVIO AI",
        applicationCategory: "EducationalApplication",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "BRL",
          description: "Teste gratuito de 7 dias sem cartão de crédito.",
        },
        operatingSystem: "Web",
      },
    ],
  };

  return (
    <div className="min-vh-100 d-flex flex-column bg-cream text-charcoal overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ═══ 1. CABEÇALHO INSTITUCIONAL (#142B45) ═══════════════ */}
      <header
        className="sticky-top bg-navy"
        style={{
          zIndex: 1030,
          borderBottom: "1px solid rgba(244, 241, 232, 0.1)",
        }}
      >
        <nav className="navbar navbar-expand-lg navbar-dark py-3" aria-label="Navegação principal">
          <div className="container">
            <Link href="/" className="navbar-brand p-0 m-0 d-inline-flex align-items-center">
              <BrandLogo variant="horizontal" theme="dark" size={38} showTagline />
            </Link>

            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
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
              <ul className="navbar-nav mx-auto mb-3 mb-lg-0 gap-lg-2">
                {[
                  { href: "#como-funciona", label: "Como Funciona" },
                  { href: "#ecossistema", label: "Ecossistema" },
                  { href: "#planos", label: "Planos" },
                  { href: "#faq", label: "FAQ" },
                ].map((item) => (
                  <li className="nav-item" key={item.href}>
                    <a
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className="nav-link landing-nav-link fw-semibold px-3"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>

              <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-2">
                <Link
                  href="/login"
                  className="btn btn-outline-cream d-inline-flex align-items-center justify-content-center gap-2 px-3 py-2 small fw-semibold"
                >
                  <LogIn size={16} strokeWidth={1.8} />
                  <span>Entrar</span>
                </Link>
                <Link
                  href="/register"
                  onClick={handleCtaClick}
                  className="btn btn-gold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2 small fw-bold"
                >
                  <span>7 Dias Grátis</span>
                  <ArrowRight size={16} strokeWidth={2} />
                </Link>
              </div>
            </div>
          </div>
        </nav>
      </header>

      <main className="flex-grow-1">
        {/* ═══ 2. HERO SECTION (#0F2136 -> #142B45) ═══════════════ */}
        <section
          className="position-relative overflow-hidden py-5 text-cream"
          style={{
            background: "linear-gradient(180deg, #142B45 0%, #0F2136 100%)",
          }}
        >
          <div className="container py-4 py-lg-5">
            <div className="row align-items-center g-5">
              <div className="col-12 col-lg-7">
                <div
                  className="d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded-pill mb-4 small fw-semibold"
                  style={{
                    backgroundColor: "rgba(244, 241, 232, 0.06)",
                    border: "1px solid rgba(244, 241, 232, 0.14)",
                    color: "#E8D5A5",
                  }}
                >
                  <Sparkles size={15} strokeWidth={1.9} className="text-gold" />
                  <span>OLIVIO AI — Inteligência para conquistar.</span>
                </div>

                <h1 className="olivio-hero-title text-cream mb-4">
                  Inteligência estratégica aplicada à sua{" "}
                  <span className="text-gold">aprovação em concursos públicos.</span>
                </h1>

                <p
                  className="lead mb-4 prose-measure"
                  style={{ color: "rgba(244, 241, 232, 0.86)", fontSize: "1.125rem", lineHeight: 1.65 }}
                >
                  Transforme qualquer edital em um ecossistema completo de preparação: cronograma adaptativo,
                  BancaDNA, questões comentadas, simulados, Vade Mecum interativo e revisão científica FSRS —
                  tudo integrado em uma plataforma de precisão.
                </p>

                <div className="d-flex flex-column flex-sm-row gap-3 mb-4">
                  <Link
                    href="/register"
                    onClick={handleCtaClick}
                    className="btn btn-gold btn-lg px-4 py-3 d-inline-flex align-items-center justify-content-center gap-2"
                  >
                    <span>Começar 7 dias grátis</span>
                    <ArrowRight size={18} strokeWidth={2} />
                  </Link>
                  <a
                    href="#ecossistema"
                    className="btn btn-outline-cream btn-lg px-4 py-3 d-inline-flex align-items-center justify-content-center gap-2"
                  >
                    <span>Conheça a plataforma</span>
                  </a>
                </div>

                <div
                  className="d-flex flex-wrap align-items-center gap-x-4 gap-y-2 small"
                  style={{ color: "rgba(244, 241, 232, 0.82)" }}
                >
                  <span className="d-inline-flex align-items-center gap-2 me-3">
                    <CheckCircle2 size={15} className="text-emerald" />
                    7 dias grátis sem cartão
                  </span>
                  <span className="d-inline-flex align-items-center gap-2 me-3">
                    <CheckCircle2 size={15} className="text-emerald" />
                    Qualquer edital em PDF
                  </span>
                  <span className="d-inline-flex align-items-center gap-2">
                    <ShieldCheck size={15} className="text-gold" />
                    Sem cobrança automática
                  </span>
                </div>
              </div>

              {/* Demonstração Tecnológica Integrada */}
              <div className="col-12 col-lg-5">
                <div
                  className="rounded-4 p-4 p-md-5"
                  style={{
                    backgroundColor: "rgba(20, 43, 69, 0.72)",
                    border: "1px solid rgba(244, 241, 232, 0.12)",
                    boxShadow: "0 16px 36px rgba(6, 14, 24, 0.28)",
                  }}
                >
                  <div
                    className="d-flex align-items-center justify-content-between pb-3 mb-4"
                    style={{ borderBottom: "1px solid rgba(244, 241, 232, 0.1)" }}
                  >
                    <div>
                      <div className="olivio-kicker text-gold mb-1">Arquitetura de Aprovação</div>
                      <h2 className="h5 fw-bold text-cream mb-0">Ciclo Contínuo OLIVIO AI</h2>
                    </div>
                    <BrandLogo variant="mark" theme="dark" size={36} />
                  </div>

                  <div className="d-flex flex-column gap-3">
                    {[
                      {
                        module: "editais" as OlivioModuleKey,
                        title: "1. Leitura Estruturada do Edital",
                        desc: "Disciplinas, pesos e tópicos verticalizados a partir do PDF oficial.",
                      },
                      {
                        module: "bancadna" as OlivioModuleKey,
                        title: "2. Calibragem BancaDNA",
                        desc: "Questões e simulados moldados ao perfil da banca examinadora.",
                      },
                      {
                        module: "flashcards" as OlivioModuleKey,
                        title: "3. Retenção Científica FSRS",
                        desc: "Revisões e Caderno de Erros programados no ponto ótimo de memória.",
                      },
                      {
                        module: "desempenho" as OlivioModuleKey,
                        title: "4. Diagnóstico de Evolução Real",
                        desc: "Indicadores claros de cobertura do edital e desempenho por matéria.",
                      },
                    ].map((step) => (
                      <div
                        key={step.title}
                        className="d-flex align-items-start gap-3 p-3 rounded-3"
                        style={{
                          backgroundColor: "rgba(15, 33, 54, 0.62)",
                          border: "1px solid rgba(244, 241, 232, 0.08)",
                        }}
                      >
                        <ModuleIcon module={step.module} size="md" surface="dark" />
                        <div>
                          <div className="fw-bold text-cream small mb-1">{step.title}</div>
                          <div style={{ color: "rgba(244, 241, 232, 0.76)", fontSize: "13px", lineHeight: 1.45 }}>
                            {step.desc}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 3. MÉTODO ESTRUTURADO — COMO FUNCIONA (#F4F1E8) ═══ */}
        <section id="como-funciona" className="py-5 bg-cream text-charcoal">
          <div className="container py-4 py-lg-5">
            <div className="text-center mx-auto mb-5" style={{ maxWidth: "680px" }}>
              <span className="olivio-kicker text-forest mb-2">Método Estruturado</span>
              <h2 className="display-6 fw-bold text-navy mb-3">
                Do edital à rotina de alta performance em 3 passos
              </h2>
              <p className="text-charcoal opacity-85 mb-0">
                Substitua planilhas fragmentadas e materiais soltos por um fluxo contínuo orientado por dados.
              </p>
            </div>

            <div className="row g-4">
              {COMO_FUNCIONA.map((item) => (
                <div className="col-12 col-md-4" key={item.numero}>
                  <div className="card card-premium bg-white h-100 p-4">
                    <div className="d-flex align-items-center justify-content-between mb-4">
                      <ModuleIcon module={item.module} size="lg" surface="light" tone="forest" />
                      <span
                        className="px-2.5 py-1 rounded-pill fw-bold tabular-nums"
                        style={{
                          fontSize: "0.875rem",
                          backgroundColor: "#EAEDE5",
                          color: "#142B45",
                        }}
                      >
                        Passo {item.numero}
                      </span>
                    </div>
                    <h3 className="h5 fw-bold text-navy mb-2">{item.titulo}</h3>
                    <p className="text-charcoal opacity-85 small mb-0" style={{ lineHeight: 1.65 }}>
                      {item.descricao}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ 4. ECOSSISTEMA INTEGRADO (#FFFFFF) ═════════════════ */}
        <section
          id="ecossistema"
          className="py-5 bg-white text-charcoal"
          style={{ borderTop: "1px solid #E5E7EB", borderBottom: "1px solid #E5E7EB" }}
        >
          <div className="container py-4 py-lg-5">
            <div className="row align-items-end justify-content-between g-4 mb-5">
              <div className="col-12 col-lg-7">
                <span className="olivio-kicker text-forest mb-2">Ecossistema Integrado</span>
                <h2 className="display-6 fw-bold text-navy mb-3">
                  Cada ferramenta desenhada para uma etapa crítica da preparação
                </h2>
                <p className="text-charcoal opacity-85 mb-0 prose-measure">
                  Navegue pelos pilares da plataforma e veja como os módulos conversam entre si sem retrabalho —
                  adaptados a qualquer concurso ou edital em PDF.
                </p>
              </div>
              <div className="col-12 col-lg-5 d-flex justify-content-lg-end">
                <div
                  role="tablist"
                  aria-label="Pilares da plataforma"
                  className="d-inline-flex flex-wrap gap-2 p-1.5 rounded-3"
                  style={{
                    backgroundColor: "#F4F1E8",
                    border: "1px solid #E5E7EB",
                  }}
                >
                  {ECOSYSTEM_TABS.map((tab) => {
                    const isActive = tab.id === activeCategory;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveCategory(tab.id)}
                        className={`btn btn-sm px-3 py-2 fw-semibold ${
                          isActive
                            ? "btn-forest shadow-sm"
                            : "btn-link text-navy text-decoration-none"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              className="rounded-4 p-4 p-md-5"
              style={{
                backgroundColor: "#F8F9F7",
                border: "1px solid #E5E7EB",
              }}
            >
              <div className="d-flex align-items-center gap-3 mb-4 pb-3" style={{ borderBottom: "1px solid #E5E7EB" }}>
                <span
                  aria-hidden="true"
                  className="rounded-pill flex-shrink-0"
                  style={{ width: "4px", height: "24px", backgroundColor: "#D6B46A" }}
                />
                <p className="fw-semibold text-navy mb-0" style={{ fontSize: "1.05rem" }}>
                  {activeTab.headline}
                </p>
              </div>

              <div className="row g-4">
                {activeTab.modules.map((mod) => (
                  <div className="col-12 col-md-4" key={mod.title}>
                    <div
                      className="card card-premium bg-white h-100 p-4 d-flex flex-column justify-content-between"
                    >
                      <div>
                        <div className="mb-3">
                          <ModuleIcon module={mod.module} size="lg" surface="light" tone="forest" />
                        </div>
                        <h3 className="h5 fw-bold text-navy mb-2">{mod.title}</h3>
                        <p className="text-charcoal opacity-85 small mb-4" style={{ lineHeight: 1.65 }}>
                          {mod.summary}
                        </p>
                      </div>
                      <div
                        className="pt-3 d-flex align-items-center justify-content-between gap-2"
                        style={{ borderTop: "1px solid #E5E7EB" }}
                      >
                        <span
                          className="px-2.5 py-1 rounded-pill fw-semibold"
                          style={{
                            fontSize: "12px",
                            backgroundColor: "#EAEDE5",
                            color: "#174D3A",
                          }}
                        >
                          {mod.metric}
                        </span>
                        <Link
                          href="/register"
                          className="small fw-bold text-forest d-inline-flex align-items-center gap-1 text-nowrap"
                        >
                          Testar <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 5. PLANOS E INVESTIMENTO (#EAEDE5) ═════════════════ */}
        <section id="planos" className="py-5 bg-sage text-charcoal">
          <div className="container py-4 py-lg-5">
            <div className="text-center mx-auto mb-5" style={{ maxWidth: "700px" }}>
              <span className="olivio-kicker text-forest mb-2">Planos e Investimento</span>
              <h2 className="display-6 fw-bold text-navy mb-3">
                Planos claros para cada horizonte de preparação
              </h2>
              <p className="text-charcoal opacity-85 mb-0">
                Comece com 7 dias grátis sem cartão ou garanta acesso imediato com descontos progressivos no PIX via Asaas.
              </p>
            </div>

            <div className="row g-4 align-items-stretch mb-5">
              {publicPlans.map((plan) => {
                const codeKey = plan.code?.toUpperCase() || "TRIMESTRAL";
                const offer = PLAN_OFFERS[codeKey] || PLAN_OFFERS.TRIMESTRAL;
                const isSemestral = codeKey === "SEMESTRAL";
                const isAnual = codeKey === "ANUAL";

                return (
                  <div className="col-12 col-lg-4" key={plan.code}>
                    <div
                      className="h-100 rounded-4 p-4 d-flex flex-column justify-content-between position-relative"
                      style={
                        isSemestral
                          ? {
                              backgroundColor: "#142B45",
                              color: "#F4F1E8",
                              border: "2px solid #D6B46A",
                              boxShadow: "0 16px 36px rgba(20, 43, 69, 0.22)",
                            }
                          : {
                              backgroundColor: "#FFFFFF",
                              color: "#292D32",
                              border: "1px solid #E5E7EB",
                              boxShadow: "0 4px 16px rgba(20, 43, 69, 0.06)",
                            }
                      }
                    >
                      <div>
                        <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
                          <span
                            className={`fw-bold text-uppercase small ${
                              isSemestral ? "text-gold-light" : "text-navy"
                            }`}
                            style={{ letterSpacing: "0.06em" }}
                          >
                            {plan.name}
                          </span>
                          {(offer.badge || plan.badge_text) && (
                            <span
                              className="badge rounded-pill"
                              style={
                                isSemestral
                                  ? { backgroundColor: "#D6B46A", color: "#142B45", fontSize: "11px" }
                                  : isAnual
                                  ? { backgroundColor: "#142B45", color: "#E8D5A5", fontSize: "11px" }
                                  : { backgroundColor: "#EAEDE5", color: "#174D3A", fontSize: "11px" }
                              }
                            >
                              {offer.badge || plan.badge_text}
                            </span>
                          )}
                        </div>

                        <p
                          className="small mb-3"
                          style={{
                            color: isSemestral ? "rgba(244, 241, 232, 0.8)" : "#4B5563",
                          }}
                        >
                          {offer.subtitle}
                        </p>

                        <div
                          className="mb-4 pb-3"
                          style={{
                            borderBottom: isSemestral
                              ? "1px solid rgba(244, 241, 232, 0.12)"
                              : "1px solid #E5E7EB",
                          }}
                        >
                          {plan.pix_price_formatted && plan.pix_discount_percentage ? (
                            <>
                              <div className="d-flex align-items-center gap-2 mb-1">
                                <span
                                  className="badge rounded-pill bg-emerald text-white"
                                  style={{ fontSize: "11px" }}
                                >
                                  PIX {plan.pix_discount_percentage}% OFF
                                </span>
                                <span
                                  className="text-decoration-line-through small tabular-nums"
                                  style={{
                                    color: isSemestral ? "rgba(244, 241, 232, 0.55)" : "#6B7280",
                                  }}
                                >
                                  {plan.price_formatted}
                                </span>
                              </div>
                              <div
                                className={`display-6 fw-extrabold mb-1 tabular-nums ${
                                  isSemestral ? "text-gold" : "text-navy"
                                }`}
                              >
                                {plan.pix_price_formatted}
                              </div>
                              <div
                                className="small fw-semibold tabular-nums"
                                style={{
                                  color: isSemestral ? "#E8D5A5" : "#174D3A",
                                }}
                              >
                                {plan.duration_months} meses • R${" "}
                                {plan.pix_price_cents
                                  ? (plan.pix_price_cents / 100 / plan.duration_months)
                                      .toFixed(2)
                                      .replace(".", ",")
                                  : plan.monthly_equivalent_formatted}
                                /mês
                              </div>
                              {offer.savingsNote && (
                                <div
                                  className="small fw-semibold mt-1"
                                  style={{ color: isSemestral ? "#4ADE80" : "#1CA45D" }}
                                >
                                  {offer.savingsNote}
                                </div>
                              )}
                              <div
                                className="mt-1"
                                style={{
                                  fontSize: "11px",
                                  color: isSemestral ? "rgba(244, 241, 232, 0.65)" : "#6B7280",
                                }}
                              >
                                *Desconto PIX válido 1x por CPF (Asaas)
                              </div>
                            </>
                          ) : (
                            <>
                              <div
                                className={`display-6 fw-extrabold mb-1 tabular-nums ${
                                  isSemestral ? "text-cream" : "text-navy"
                                }`}
                              >
                                {plan.price_formatted}
                              </div>
                              <div
                                className="small fw-semibold"
                                style={{ color: isSemestral ? "#E8D5A5" : "#174D3A" }}
                              >
                                Duração: {plan.duration_months} meses ({plan.monthly_equivalent_formatted}/mês)
                              </div>
                            </>
                          )}
                        </div>

                        {offer.anchorCallout && (
                          <div
                            className="rounded-3 p-3 mb-3 small fw-medium"
                            style={
                              isSemestral
                                ? {
                                    backgroundColor: "rgba(214, 180, 106, 0.14)",
                                    border: "1px solid rgba(214, 180, 106, 0.32)",
                                    color: "#F4F1E8",
                                    fontSize: "12.5px",
                                    lineHeight: 1.5,
                                  }
                                : {
                                    backgroundColor: "#F4F1E8",
                                    border: "1px solid #E5E7EB",
                                    color: "#142B45",
                                    fontSize: "12.5px",
                                    lineHeight: 1.5,
                                  }
                            }
                          >
                            {offer.anchorCallout}
                          </div>
                        )}

                        <ul className="list-unstyled d-flex flex-column gap-2 small mb-3">
                          {offer.included.map((b, i) => (
                            <li key={i} className="d-flex align-items-start gap-2">
                              <CheckCircle2
                                size={15}
                                className="flex-shrink-0 mt-1"
                                style={{ color: isSemestral ? "#22C06E" : "#1CA45D" }}
                              />
                              <span
                                className={b.highlight ? "fw-semibold" : ""}
                                style={{
                                  color: isSemestral
                                    ? b.highlight
                                      ? "#F4F1E8"
                                      : "rgba(244, 241, 232, 0.9)"
                                    : b.highlight
                                    ? "#142B45"
                                    : "#292D32",
                                }}
                              >
                                {b.text}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {offer.excluded && offer.excluded.length > 0 && (
                          <ul
                            className="list-unstyled d-flex flex-column gap-1.5 small mb-4 pt-2"
                            style={{
                              borderTop: isSemestral
                                ? "1px solid rgba(244, 241, 232, 0.12)"
                                : "1px solid #E5E7EB",
                            }}
                          >
                            {offer.excluded.map((ex, i) => (
                              <li
                                key={i}
                                className="d-flex align-items-start gap-2"
                                style={{
                                  fontSize: "12px",
                                  color: isSemestral ? "rgba(244, 241, 232, 0.5)" : "#6B7280",
                                }}
                              >
                                <Minus size={14} className="flex-shrink-0 mt-1" />
                                <span className="text-decoration-line-through">{ex}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div
                        className="pt-3"
                        style={{
                          borderTop: isSemestral
                            ? "1px solid rgba(244, 241, 232, 0.12)"
                            : "1px solid #E5E7EB",
                        }}
                      >
                        {plan.checkout_enabled && plan.asaas_link ? (
                          <a
                            href={plan.asaas_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`btn w-100 py-2.5 fw-bold d-inline-flex align-items-center justify-content-center gap-2 ${
                              isSemestral
                                ? "btn-gold"
                                : isAnual
                                ? "btn-navy"
                                : "btn-outline-navy"
                            }`}
                          >
                            <span>
                              {isAnual
                                ? `Garantir Anual (${plan.pix_discount_percentage || 10}% OFF)`
                                : `Assinar com ${
                                    plan.pix_discount_percentage ? `${plan.pix_discount_percentage}% OFF` : "PIX"
                                  }`}
                            </span>
                            <ArrowRight size={16} />
                          </a>
                        ) : (
                          <div
                            className="w-100 py-2 px-3 rounded-3 text-center fw-bold small"
                            style={
                              isSemestral
                                ? {
                                    backgroundColor: "rgba(244, 241, 232, 0.08)",
                                    color: "#E8D5A5",
                                  }
                                : {
                                    backgroundColor: "#F4F1E8",
                                    color: "#142B45",
                                  }
                            }
                          >
                            {plan.status_label || "EM BREVE"}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tabela Comparativa em Superfície Clara */}
            <div
              className="rounded-4 p-4 bg-white"
              style={{
                border: "1px solid #E5E7EB",
                boxShadow: "0 4px 16px rgba(20, 43, 69, 0.05)",
              }}
            >
              <h3
                className="h6 fw-bold text-navy text-uppercase text-center mb-3"
                style={{ letterSpacing: "0.06em" }}
              >
                Comparativo Completo de Recursos
              </h3>
              <div className="table-responsive">
                <table className="table table-borderless align-middle mb-0 small">
                  <thead>
                    <tr style={{ borderBottom: "2px solid #E5E7EB" }}>
                      <th className="py-3 text-navy fw-bold bg-transparent">Recurso</th>
                      <th className="py-3 text-center text-navy fw-bold bg-transparent">Trimestral</th>
                      <th
                        className="py-3 text-center text-navy fw-bold rounded-top-3"
                        style={{ backgroundColor: "rgba(20, 43, 69, 0.05)" }}
                      >
                        Semestral
                      </th>
                      <th className="py-3 text-center text-navy fw-bold bg-transparent">Anual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PLAN_COMPARISON_ROWS.map((row) => {
                      const renderCell = (val: string, highlightedCol = false) => {
                        if (isUnavailableCell(val)) {
                          return (
                            <span className="text-neutral-muted fw-medium" aria-label="Indisponível">
                              —
                            </span>
                          );
                        }
                        if (isIncludedHighlightCell(val)) {
                          return (
                            <span
                              className="d-inline-flex align-items-center justify-content-center gap-1 fw-semibold"
                              style={{ color: "#174D3A" }}
                            >
                              <Check size={14} strokeWidth={2.4} style={{ color: "#1CA45D" }} />
                              <span>{val}</span>
                            </span>
                          );
                        }
                        return (
                          <span
                            className={highlightedCol ? "fw-semibold text-navy" : "text-charcoal"}
                          >
                            {val}
                          </span>
                        );
                      };

                      return (
                        <tr key={row.feature} style={{ borderBottom: "1px solid #E5E7EB" }}>
                          <td className="py-3 bg-transparent text-navy fw-semibold">{row.feature}</td>
                          <td className="py-3 text-center bg-transparent">
                            {renderCell(row.trimestral)}
                          </td>
                          <td
                            className="py-3 text-center"
                            style={{ backgroundColor: "rgba(20, 43, 69, 0.04)" }}
                          >
                            {renderCell(row.semestral, true)}
                          </td>
                          <td className="py-3 text-center bg-transparent">
                            {renderCell(row.anual, true)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 6. PERGUNTAS FREQUENTES (#F4F1E8) ══════════════════ */}
        <section id="faq" className="py-5 bg-cream text-charcoal">
          <div className="container py-4 py-lg-5" style={{ maxWidth: "820px" }}>
            <div className="text-center mb-5">
              <span className="olivio-kicker text-forest mb-2">Transparência</span>
              <h2 className="display-6 fw-bold text-navy mb-2">Perguntas Frequentes</h2>
              <p className="text-charcoal opacity-85 mb-0">
                Tudo o que você precisa saber antes de iniciar seus 7 dias gratuitos.
              </p>
            </div>

            <div className="d-flex flex-column gap-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.pergunta} className="card card-premium bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="btn btn-link text-decoration-none text-start p-4 d-flex align-items-center justify-content-between gap-3 w-100"
                    >
                      <span className="fw-bold text-navy" style={{ fontSize: "1rem" }}>
                        {item.pergunta}
                      </span>
                      <ChevronDown
                        size={18}
                        className="text-forest flex-shrink-0"
                        style={{
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 0.2s ease",
                        }}
                      />
                    </button>
                    {isOpen && (
                      <div
                        className="px-4 pb-4 pt-0 text-charcoal small"
                        style={{ lineHeight: 1.7, color: "#292D32" }}
                      >
                        {item.resposta}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ═══ 7. CHAMADA FINAL (#174D3A) ═════════════════════════ */}
        <section
          className="py-5 text-cream text-center"
          style={{
            background: "linear-gradient(180deg, #174D3A 0%, #134232 100%)",
          }}
        >
          <div className="container py-4 py-lg-5" style={{ maxWidth: "740px" }}>
            <div className="d-flex justify-content-center mb-3">
              <BrandLogo variant="mark" theme="dark" size={52} />
            </div>
            <div className="olivio-kicker text-gold justify-content-center mb-2">
              Comece hoje sua jornada
            </div>
            <h2 className="display-6 fw-bold text-cream mb-3">
              Prepare-se com <span className="text-gold">método, dados e precisão</span> desde o primeiro dia.
            </h2>
            <p className="mb-4" style={{ color: "rgba(244, 241, 232, 0.88)" }}>
              Crie sua conta gratuitamente, explore todos os módulos por 7 dias sem cartão de crédito e descubra uma nova forma de estudar para concursos.
            </p>
            <div className="d-flex flex-column flex-sm-row justify-content-center gap-3">
              <Link
                href="/register"
                onClick={handleCtaClick}
                className="btn btn-gold btn-lg px-5 py-3 d-inline-flex align-items-center justify-content-center gap-2"
              >
                <span>Criar conta gratuita</span>
                <ArrowRight size={18} />
              </Link>
              <Link
                href="/login"
                className="btn btn-outline-cream btn-lg px-4 py-3"
              >
                Já tenho conta
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ═══ 8. RODAPÉ INSTITUCIONAL (#142B45) ══════════════════ */}
      <footer
        className="bg-navy text-cream py-5 font-sans"
        style={{ borderTop: "1px solid rgba(214, 180, 106, 0.24)" }}
      >
        <div className="container">
          <div
            className="row g-4 align-items-start justify-content-between pb-4"
            style={{ borderBottom: "1px solid rgba(244, 241, 232, 0.12)" }}
          >
            {/* Coluna 1: Identidade institucional */}
            <div className="col-12 col-md-6 col-lg-4">
              <BrandLogo variant="horizontal" theme="dark" size={36} showTagline />
              <p
                className="small mt-3 mb-0 prose-measure"
                style={{ color: "rgba(244, 241, 232, 0.8)" }}
              >
                Plataforma de inteligência estratégica aplicada à preparação para concursos públicos brasileiros.
              </p>
            </div>

            {/* Coluna 2: Plataforma */}
            <div className="col-6 col-md-6 col-lg-3">
              <h3
                className="small fw-bold text-gold text-uppercase mb-3 font-display"
                style={{ letterSpacing: "0.08em", fontSize: "0.78rem" }}
              >
                Plataforma
              </h3>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><a href="#como-funciona" className="landing-footer-link">Como Funciona</a></li>
                <li><a href="#ecossistema" className="landing-footer-link">Ecossistema</a></li>
                <li><a href="#planos" className="landing-footer-link">Planos e Investimento</a></li>
              </ul>
            </div>

            {/* Coluna 3: Acesso */}
            <div className="col-6 col-md-6 col-lg-2">
              <h3
                className="small fw-bold text-gold text-uppercase mb-3 font-display"
                style={{ letterSpacing: "0.08em", fontSize: "0.78rem" }}
              >
                Acesso
              </h3>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><Link href="/login" className="landing-footer-link">Entrar na conta</Link></li>
                <li><Link href="/register" className="landing-footer-link">Testar 7 dias grátis</Link></li>
                <li><a href="#faq" className="landing-footer-link">Perguntas Frequentes</a></li>
              </ul>
            </div>

            {/* Coluna 4: Atendimento */}
            <div className="col-12 col-md-6 col-lg-3">
              <h3
                className="small fw-bold text-gold text-uppercase mb-3 font-display"
                style={{ letterSpacing: "0.08em", fontSize: "0.78rem" }}
              >
                Atendimento
              </h3>
              <ul className="list-unstyled d-flex flex-column gap-2.5 small mb-0">
                <li>
                  <button
                    type="button"
                    onClick={() => setContactModalOpen(true)}
                    className="landing-footer-link bg-transparent border-0 p-0 d-inline-flex align-items-center gap-2 font-sans text-start"
                    style={{ cursor: "pointer" }}
                    aria-haspopup="dialog"
                    aria-expanded={contactModalOpen}
                  >
                    <Mail
                      size={16}
                      strokeWidth={1.8}
                      className="text-gold flex-shrink-0"
                      aria-hidden="true"
                    />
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
            <span>olivio.com.br</span>
          </div>
        </div>
      </footer>

      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
      />
    </div>
  );
}
