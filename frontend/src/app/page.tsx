"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { ModuleIcon, type OlivioModuleKey } from "@/components/ui/module-icon";
import { PLAN_COMPARISON_ROWS, PLAN_OFFERS } from "@/lib/plan-offers";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  LogIn,
  MapPin,
  Menu,
  Minus,
  Search,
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

interface PublicExam {
  id: string;
  title?: string;
  name?: string;
  organization: string;
  board_name?: string;
  primary_position?: string;
  position_title?: string;
  state?: string;
  state_uf?: string;
  year?: number;
  test_date?: string;
  salary_raw?: string;
  questions_count: number;
  disciplines_count: number;
  topics_count?: number;
  has_study_plan?: boolean;
  status?: string;
  disciplines?: Array<{ name: string; weight: number; topics_count: number }>;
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
        summary: "Envie o PDF do edital ou selecione do catálogo. Extraímos cargos, disciplinas e cada tópico com barra de domínio.",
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
    titulo: "Escolha seu concurso ou envie o edital",
    descricao:
      "Selecione um concurso já estruturado no catálogo ou faça upload do PDF do seu edital. O sistema identifica disciplinas, cargos e tópicos automaticamente.",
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
      "Para qualquer concurso público que possua edital em PDF. Você pode iniciar imediatamente por concursos já disponíveis no catálogo ou enviar o seu edital.",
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

/* ─── Componente Principal ──────────────────────────────── */

export default function HomePage() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [publicPlans, setPublicPlans] = useState<PublicPlan[]>(DEFAULT_PUBLIC_PLANS);
  const [publicExams, setPublicExams] = useState<PublicExam[]>([]);
  const [examsSearch, setExamsSearch] = useState("");
  const [examsLoading, setExamsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<EcosystemCategory>("planejamento");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const catalogRef = useRef<HTMLElement>(null);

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
    async function fetchExams() {
      setExamsLoading(true);
      try {
        const res = await fetch("/api/v1/catalog/public-exams");
        if (res.ok) {
          const data: PublicExam[] = await res.json();
          if (Array.isArray(data)) setPublicExams(data);
        }
      } catch {
        /* silent */
      } finally {
        setExamsLoading(false);
      }
    }
    fetchExams();
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem("last_hpv", String(Date.now()));
    } catch {
      /* noop */
    }
  }, []);

  const filteredExams = publicExams.filter((e) => {
    const q = examsSearch.trim().toLowerCase();
    if (!q) return true;
    const title = (e.title ?? e.name ?? "").toLowerCase();
    return (
      title.includes(q) ||
      e.organization.toLowerCase().includes(q) ||
      (e.board_name ?? "").toLowerCase().includes(q) ||
      (e.primary_position ?? e.position_title ?? "").toLowerCase().includes(q) ||
      (e.state ?? e.state_uf ?? "").toLowerCase().includes(q)
    );
  });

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
    <div className="min-vh-100 d-flex flex-column bg-navy text-cream overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ═══ 1. NAVBAR INSTITUCIONAL ═══════════════════════════ */}
      <header className="sticky-top bg-navy border-bottom border-gold" style={{ zIndex: 1030 }}>
        <nav className="navbar navbar-expand-lg navbar-dark py-3" aria-label="Navegação principal">
          <div className="container">
            <Link href="/" className="navbar-brand p-0 m-0 d-inline-flex align-items-center">
              <BrandLogo variant="horizontal" theme="dark" size={38} showTagline />
            </Link>

            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="navbar-toggler border-gold text-cream p-2 d-lg-none"
              aria-label={mobileNavOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X size={20} strokeWidth={1.8} /> : <Menu size={20} strokeWidth={1.8} />}
            </button>

            <div className={`${mobileNavOpen ? "d-flex flex-column w-100 pt-3" : "d-none"} d-lg-flex flex-lg-row align-items-lg-center flex-grow-1 justify-content-lg-between ms-lg-4`}>
              <ul className="navbar-nav mx-auto mb-3 mb-lg-0 gap-lg-2">
                {[
                  { href: "#como-funciona", label: "Como Funciona" },
                  { href: "#ecossistema", label: "Ecossistema" },
                  { href: "#concursos", label: "Concursos" },
                  { href: "#planos", label: "Planos" },
                  { href: "#faq", label: "FAQ" },
                ].map((item) => (
                  <li className="nav-item" key={item.href}>
                    <a
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className="nav-link text-cream fw-semibold px-3"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>

              <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-2">
                <Link
                  href="/login"
                  className="btn btn-outline-light border-gold text-cream d-inline-flex align-items-center justify-content-center gap-2 px-3 py-2 small fw-semibold"
                >
                  <LogIn size={16} strokeWidth={1.8} />
                  <span>Entrar</span>
                </Link>
                <Link
                  href="/register"
                  onClick={handleCtaClick}
                  className="btn btn-gold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2 small fw-bold shadow-sm"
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
        {/* ═══ 2. HERO ACADEMIC TECH PREMIUM (NAVY 50%) ════════ */}
        <section
          className="position-relative overflow-hidden py-5"
          style={{
            background:
              "radial-gradient(ellipse 75% 55% at 78% 12%, rgba(214, 180, 106, 0.14) 0%, transparent 60%), radial-gradient(ellipse 65% 50% at 15% 85%, rgba(23, 77, 58, 0.28) 0%, transparent 60%), linear-gradient(180deg, #142B45 0%, #0F2136 100%)",
          }}
        >
          <div className="container py-4 py-lg-5">
            <div className="row align-items-center g-5">
              <div className="col-12 col-lg-7">
                <div
                  className="d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded-pill mb-4 small fw-semibold"
                  style={{
                    backgroundColor: "rgba(214, 180, 106, 0.12)",
                    border: "1px solid rgba(214, 180, 106, 0.38)",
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

                <p className="lead text-cream opacity-85 mb-4 prose-measure" style={{ fontSize: "1.125rem", lineHeight: 1.65 }}>
                  Transforme qualquer edital em um ecossistema completo de preparação: cronograma adaptativo,
                  BancaDNA, questões comentadas, simulados, Vade Mecum interativo e revisão científica FSRS —
                  tudo integrado em uma plataforma de precisão.
                </p>

                <div className="d-flex flex-column flex-sm-row gap-3 mb-4">
                  <Link
                    href="/register"
                    onClick={handleCtaClick}
                    className="btn btn-gold btn-lg px-4 py-3 d-inline-flex align-items-center justify-content-center gap-2 shadow"
                  >
                    <span>Começar 7 dias grátis</span>
                    <ArrowRight size={18} strokeWidth={2} />
                  </Link>
                  <a
                    href="#concursos"
                    className="btn btn-outline-light btn-lg border-gold text-cream px-4 py-3 d-inline-flex align-items-center justify-content-center gap-2"
                  >
                    <span>Ver concursos disponíveis</span>
                  </a>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-x-4 gap-y-2 small text-cream opacity-80">
                  <span className="d-inline-flex align-items-center gap-2 me-3">
                    <CheckCircle2 size={15} className="text-emerald" />
                    7 dias grátis sem cartão
                  </span>
                  <span className="d-inline-flex align-items-center gap-2 me-3">
                    <CheckCircle2 size={15} className="text-emerald" />
                    100% ancorado no seu edital
                  </span>
                  <span className="d-inline-flex align-items-center gap-2">
                    <ShieldCheck size={15} className="text-gold" />
                    Sem cobrança automática
                  </span>
                </div>
              </div>

              {/* Painel Estratégico Visual (Sem dados fictícios) */}
              <div className="col-12 col-lg-5">
                <div
                  className="rounded-4 p-4 p-md-5 shadow-lg"
                  style={{
                    backgroundColor: "rgba(15, 33, 54, 0.85)",
                    border: "1px solid rgba(214, 180, 106, 0.34)",
                    backdropFilter: "blur(10px)",
                  }}
                >
                  <div className="d-flex align-items-center justify-content-between pb-3 mb-4 border-bottom border-light border-opacity-10">
                    <div>
                      <div className="olivio-kicker text-gold mb-1">Arquitetura de Aprovação</div>
                      <h2 className="h5 fw-bold text-cream mb-0">Ciclo Contínuo OLIVIO AI</h2>
                    </div>
                    <BrandLogo variant="mark" theme="dark" size={38} />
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
                          backgroundColor: "rgba(255, 255, 255, 0.04)",
                          border: "1px solid rgba(255, 255, 255, 0.08)",
                        }}
                      >
                        <ModuleIcon module={step.module} size="md" surface="dark" />
                        <div>
                          <div className="fw-bold text-cream small mb-1">{step.title}</div>
                          <div className="text-cream opacity-75" style={{ fontSize: "13px", lineHeight: 1.45 }}>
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

        {/* ═══ 3. COMO FUNCIONA (MARFIM 30%) ═══════════════════ */}
        <section id="como-funciona" className="py-5 bg-cream text-charcoal">
          <div className="container py-4 py-lg-5">
            <div className="text-center mx-auto mb-5" style={{ maxWidth: "680px" }}>
              <span className="olivio-kicker text-forest mb-2">Método Estruturado</span>
              <h2 className="display-6 fw-bold text-navy mb-3">
                Do edital à rotina de alta performance em 3 passos
              </h2>
              <p className="text-secondary mb-0">
                Substitua planilhas fragmentadas e materiais soltos por um fluxo contínuo orientado por dados.
              </p>
            </div>

            <div className="row g-4">
              {COMO_FUNCIONA.map((item) => (
                <div className="col-12 col-md-4" key={item.numero}>
                  <div className="card card-premium bg-white h-100 p-4">
                    <div className="d-flex align-items-center justify-content-between mb-4">
                      <ModuleIcon module={item.module} size="lg" surface="light" />
                      <span
                        className="fw-extrabold tabular-nums"
                        style={{ fontSize: "1.75rem", color: "rgba(20, 43, 69, 0.16)" }}
                      >
                        {item.numero}
                      </span>
                    </div>
                    <h3 className="h5 fw-bold text-navy mb-2">{item.titulo}</h3>
                    <p className="text-secondary small mb-0" style={{ lineHeight: 1.65 }}>
                      {item.descricao}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ 4. ECOSSISTEMA MODULAR (NAVY + VERDE PROFUNDO) ══ */}
        <section id="ecossistema" className="py-5 bg-navy text-cream">
          <div className="container py-4 py-lg-5">
            <div className="row align-items-end justify-content-between g-4 mb-5">
              <div className="col-12 col-lg-7">
                <span className="olivio-kicker text-gold mb-2">Ecossistema Integrado</span>
                <h2 className="display-6 fw-bold text-cream mb-3">
                  Cada ferramenta desenhada para uma etapa crítica da preparação
                </h2>
                <p className="text-cream opacity-80 mb-0 prose-measure">
                  Navegue pelos pilares da plataforma e veja como os módulos conversam entre si sem retrabalho.
                </p>
              </div>
              <div className="col-12 col-lg-5 d-flex justify-content-lg-end">
                <div
                  role="tablist"
                  aria-label="Pilares da plataforma"
                  className="d-inline-flex flex-wrap gap-2 p-1.5 rounded-3"
                  style={{
                    backgroundColor: "rgba(15, 33, 54, 0.9)",
                    border: "1px solid rgba(214, 180, 106, 0.28)",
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
                          isActive ? "btn-gold" : "btn-link text-cream text-decoration-none opacity-80"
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
                backgroundColor: "#0F2136",
                border: "1px solid rgba(214, 180, 106, 0.24)",
              }}
            >
              <p className="fw-semibold text-gold-light mb-4" style={{ fontSize: "1.05rem" }}>
                {activeTab.headline}
              </p>

              <div className="row g-4">
                {activeTab.modules.map((mod) => (
                  <div className="col-12 col-md-4" key={mod.title}>
                    <div
                      className="h-100 rounded-4 p-4 d-flex flex-column justify-content-between"
                      style={{
                        backgroundColor: "rgba(20, 43, 69, 0.65)",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                      }}
                    >
                      <div>
                        <div className="mb-3">
                          <ModuleIcon module={mod.module} size="lg" surface="dark" />
                        </div>
                        <h3 className="h5 fw-bold text-cream mb-2">{mod.title}</h3>
                        <p className="text-cream opacity-80 small mb-4" style={{ lineHeight: 1.65 }}>
                          {mod.summary}
                        </p>
                      </div>
                      <div className="pt-3 border-top border-light border-opacity-10 d-flex align-items-center justify-content-between gap-2">
                        <span className="small fw-semibold text-gold-light" style={{ fontSize: "12px" }}>
                          {mod.metric}
                        </span>
                        <Link
                          href="/register"
                          className="small fw-bold text-gold d-inline-flex align-items-center gap-1 text-nowrap"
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

        {/* ═══ 5. CATÁLOGO REAL DE CONCURSOS (MARFIM 30%) ══════ */}
        <section id="concursos" ref={catalogRef} className="py-5 bg-cream text-charcoal">
          <div className="container py-4 py-lg-5">
            <div className="text-center mx-auto mb-4" style={{ maxWidth: "680px" }}>
              <span className="olivio-kicker text-forest mb-2">Catálogo Oficial</span>
              <h2 className="display-6 fw-bold text-navy mb-3">Concursos já estruturados na plataforma</h2>
              <p className="text-secondary mb-0">
                Consulte editais prontos para estudo imediato ou envie o PDF do seu concurso após criar sua conta.
              </p>
            </div>

            <div className="row justify-content-center mb-5">
              <div className="col-12 col-md-8 col-lg-6">
                <div className="position-relative">
                  <Search
                    size={17}
                    className="position-absolute top-50 translate-middle-y text-secondary"
                    style={{ left: "14px", pointerEvents: "none" }}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Buscar concursos disponíveis"
                    className="form-control bg-white text-charcoal border-navy py-2.5 shadow-sm"
                    style={{ paddingLeft: "42px" }}
                    placeholder="Buscar por concurso, órgão, banca, estado ou cargo..."
                    value={examsSearch}
                    onChange={(e) => setExamsSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {examsLoading ? (
              <div className="row g-4">
                {[1, 2, 3].map((k) => (
                  <div className="col-12 col-md-4" key={k}>
                    <div className="card card-premium bg-white p-4">
                      <div className="olivio-skeleton mb-3" style={{ height: "14px", width: "45%" }} />
                      <div className="olivio-skeleton mb-3" style={{ height: "22px", width: "85%" }} />
                      <div className="olivio-skeleton mb-4" style={{ height: "14px", width: "65%" }} />
                      <div className="olivio-skeleton" style={{ height: "34px", width: "100%" }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredExams.length === 0 ? (
              <div className="card card-premium bg-white p-5 text-center mx-auto" style={{ maxWidth: "560px" }}>
                <div className="d-inline-flex align-items-center justify-content-center mx-auto mb-3">
                  <ModuleIcon module="editais" size="lg" surface="light" />
                </div>
                <h3 className="h5 fw-bold text-navy mb-2">
                  {examsSearch ? "Nenhum concurso encontrado para essa busca." : "Nenhum concurso público listado ainda."}
                </h3>
                <p className="text-secondary small mb-4">
                  Envie o PDF do edital do seu concurso e a OLIVIO AI estrutura automaticamente disciplinas, plano e questões.
                </p>
                <div>
                  <Link href="/register" className="btn btn-navy px-4 py-2 d-inline-flex align-items-center gap-2">
                    <FileCheck2 size={16} />
                    <span>Enviar meu edital</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4 mb-5">
                  {filteredExams.map((exam) => (
                    <div className="col" key={exam.id}>
                      <div className="card card-premium bg-white h-100 p-4 d-flex flex-column justify-content-between">
                        <div>
                          <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
                            <div>
                              <div className="small fw-bold text-forest text-uppercase mb-1" style={{ fontSize: "11px", letterSpacing: "0.05em" }}>
                                {exam.organization}
                              </div>
                              <h3 className="h6 fw-bold text-navy mb-0" style={{ lineHeight: 1.35 }}>
                                {exam.title ?? exam.name}
                              </h3>
                            </div>
                            <span
                              className={`badge rounded-pill flex-shrink-0 ${
                                exam.test_date || exam.status === "COMPLETED"
                                  ? "bg-emerald text-white"
                                  : "bg-navy text-cream"
                              }`}
                              style={{ fontSize: "11px" }}
                            >
                              {exam.test_date || exam.status === "COMPLETED" ? "Disponível" : "Catálogo"}
                            </span>
                          </div>

                          {(exam.primary_position ?? exam.position_title) && (
                            <div className="small text-secondary mb-2">
                              <strong className="text-navy">Cargo:</strong>{" "}
                              {exam.primary_position ?? exam.position_title}
                            </div>
                          )}

                          {exam.test_date && (
                            <div className="small text-secondary mb-2">
                              <strong className="text-navy">Prova:</strong> {exam.test_date}
                            </div>
                          )}

                          <div className="d-flex flex-wrap gap-2 mt-3 mb-3">
                            {exam.board_name && (
                              <span
                                className="badge rounded-pill bg-surface-subtle text-navy border border-navy"
                                style={{ fontSize: "11px" }}
                              >
                                {exam.board_name}
                              </span>
                            )}
                            {(exam.state ?? exam.state_uf) && (
                              <span
                                className="badge rounded-pill bg-surface-subtle text-secondary border border-navy d-inline-flex align-items-center gap-1"
                                style={{ fontSize: "11px" }}
                              >
                                <MapPin size={10} />
                                {exam.state ?? exam.state_uf}
                              </span>
                            )}
                            {exam.year && (
                              <span
                                className="badge rounded-pill bg-surface-subtle text-secondary border border-navy"
                                style={{ fontSize: "11px" }}
                              >
                                {exam.year}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="border-top border-navy pt-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                          <div className="d-flex gap-3 small text-secondary tabular-nums">
                            <span>
                              <strong className="text-navy">{exam.questions_count}</strong> questões
                            </span>
                            <span>
                              <strong className="text-navy">{exam.disciplines_count}</strong> disciplinas
                            </span>
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            <Link
                              href={`/concurso/${exam.id}`}
                              className="btn btn-sm btn-outline-secondary border-navy text-navy fw-semibold"
                              style={{ fontSize: "12px" }}
                            >
                              Ver edital
                            </Link>
                            <Link
                              href="/register"
                              className="btn btn-sm btn-navy fw-semibold d-inline-flex align-items-center gap-1"
                              style={{ fontSize: "12px" }}
                            >
                              Estudar <ArrowRight size={12} />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-center">
                  <Link
                    href="/register"
                    className="btn btn-navy px-4 py-2.5 d-inline-flex align-items-center gap-2"
                  >
                    <BookOpen size={17} />
                    <span>Não encontrou seu concurso? Envie seu edital grátis</span>
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>

        {/* ═══ 6. PLANOS & ESCADA DE VALOR REAL (NAVY DEEP) ════ */}
        <section id="planos" className="py-5 bg-navy-deep text-cream">
          <div className="container py-4 py-lg-5">
            <div className="text-center mx-auto mb-5" style={{ maxWidth: "700px" }}>
              <span className="olivio-kicker text-gold mb-2">Investimento Estratégico</span>
              <h2 className="display-6 fw-bold text-cream mb-3">
                Planos claros para cada horizonte de preparação
              </h2>
              <p className="text-cream opacity-80 mb-0">
                Comece com 7 dias grátis sem cartão ou garanta acesso imediato com descontos progressivos no PIX via Asaas.
              </p>
            </div>

            <div className="row g-4 align-items-stretch mb-5">
              {publicPlans.map((plan) => {
                const codeKey = plan.code?.toUpperCase() || "TRIMESTRAL";
                const offer = PLAN_OFFERS[codeKey] || PLAN_OFFERS.TRIMESTRAL;
                const isHighlighted = codeKey === "ANUAL";

                return (
                  <div className="col-12 col-lg-4" key={plan.code}>
                    <div
                      className="h-100 rounded-4 p-4 d-flex flex-column justify-content-between position-relative"
                      style={{
                        backgroundColor: isHighlighted ? "#142B45" : "rgba(20, 43, 69, 0.55)",
                        border: isHighlighted
                          ? "2px solid #D6B46A"
                          : "1px solid rgba(255, 255, 255, 0.14)",
                        boxShadow: isHighlighted
                          ? "0 18px 42px rgba(0, 0, 0, 0.32)"
                          : "0 6px 20px rgba(0, 0, 0, 0.16)",
                      }}
                    >
                      <div>
                        <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
                          <span className="fw-bold text-gold-light text-uppercase small" style={{ letterSpacing: "0.06em" }}>
                            {plan.name}
                          </span>
                          {(offer.badge || plan.badge_text) && (
                            <span
                              className={`badge rounded-pill ${
                                isHighlighted ? "bg-gold text-navy" : "bg-forest text-cream"
                              }`}
                              style={{ fontSize: "11px" }}
                            >
                              {offer.badge || plan.badge_text}
                            </span>
                          )}
                        </div>

                        <p className="small text-cream opacity-75 mb-3">{offer.subtitle}</p>

                        <div className="mb-4 pb-3 border-bottom border-light border-opacity-10">
                          {plan.pix_price_formatted && plan.pix_discount_percentage ? (
                            <>
                              <div className="d-flex align-items-center gap-2 mb-1">
                                <span className="badge rounded-pill bg-emerald text-white" style={{ fontSize: "11px" }}>
                                  PIX {plan.pix_discount_percentage}% OFF
                                </span>
                                <span className="text-decoration-line-through text-cream opacity-50 small tabular-nums">
                                  {plan.price_formatted}
                                </span>
                              </div>
                              <div className="display-6 fw-extrabold text-gold mb-1 tabular-nums">
                                {plan.pix_price_formatted}
                              </div>
                              <div className="small text-gold-light fw-semibold tabular-nums">
                                {plan.duration_months} meses • R${" "}
                                {plan.pix_price_cents
                                  ? (plan.pix_price_cents / 100 / plan.duration_months)
                                      .toFixed(2)
                                      .replace(".", ",")
                                  : plan.monthly_equivalent_formatted}
                                /mês
                              </div>
                              {offer.savingsNote && (
                                <div className="small fw-semibold text-emerald mt-1">
                                  {offer.savingsNote}
                                </div>
                              )}
                              <div className="text-cream opacity-60 mt-1" style={{ fontSize: "11px" }}>
                                *Desconto PIX válido 1x por CPF (Asaas)
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="display-6 fw-extrabold text-cream mb-1 tabular-nums">
                                {plan.price_formatted}
                              </div>
                              <div className="small text-gold-light fw-semibold">
                                Duração: {plan.duration_months} meses ({plan.monthly_equivalent_formatted}/mês)
                              </div>
                            </>
                          )}
                        </div>

                        {offer.anchorCallout && (
                          <div
                            className="rounded-3 p-3 mb-3 small fw-medium"
                            style={{
                              backgroundColor: isHighlighted
                                ? "rgba(214, 180, 106, 0.14)"
                                : "rgba(23, 77, 58, 0.35)",
                              border: "1px solid rgba(214, 180, 106, 0.3)",
                              color: "#F4F1E8",
                              fontSize: "12.5px",
                              lineHeight: 1.5,
                            }}
                          >
                            {offer.anchorCallout}
                          </div>
                        )}

                        <ul className="list-unstyled d-flex flex-column gap-2 small mb-3">
                          {offer.included.map((b, i) => (
                            <li key={i} className="d-flex align-items-start gap-2">
                              <CheckCircle2
                                size={15}
                                className={`flex-shrink-0 mt-1 ${isHighlighted ? "text-gold" : "text-emerald"}`}
                              />
                              <span className={b.highlight ? "text-cream fw-bold" : "text-cream opacity-90"}>
                                {b.text}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {offer.excluded && offer.excluded.length > 0 && (
                          <ul className="list-unstyled d-flex flex-column gap-1.5 small mb-4 pt-2 border-top border-light border-opacity-10">
                            {offer.excluded.map((ex, i) => (
                              <li
                                key={i}
                                className="d-flex align-items-start gap-2 text-cream opacity-50"
                                style={{ fontSize: "12px" }}
                              >
                                <Minus size={14} className="flex-shrink-0 mt-1" />
                                <span className="text-decoration-line-through">{ex}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="pt-3 border-top border-light border-opacity-10">
                        {plan.checkout_enabled && plan.asaas_link ? (
                          <a
                            href={plan.asaas_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`btn w-100 py-2.5 fw-bold d-inline-flex align-items-center justify-content-center gap-2 ${
                              isHighlighted ? "btn-gold shadow" : "btn-outline-light border-gold text-cream"
                            }`}
                          >
                            <span>
                              {isHighlighted
                                ? `Garantir Anual (${plan.pix_discount_percentage || 10}% OFF)`
                                : `Assinar com ${
                                    plan.pix_discount_percentage ? `${plan.pix_discount_percentage}% OFF` : "PIX"
                                  }`}
                            </span>
                            <ArrowRight size={16} />
                          </a>
                        ) : (
                          <div className="w-100 py-2 px-3 rounded-3 text-center bg-navy border border-gold text-gold fw-bold small">
                            {plan.status_label || "EM BREVE"}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tabela Comparativa */}
            <div
              className="rounded-4 p-4 mb-4"
              style={{
                backgroundColor: "#142B45",
                border: "1px solid rgba(214, 180, 106, 0.28)",
              }}
            >
              <h3 className="h6 fw-bold text-gold text-uppercase text-center mb-3" style={{ letterSpacing: "0.06em" }}>
                Comparativo Completo de Recursos
              </h3>
              <div className="table-responsive">
                <table className="table table-dark table-borderless align-middle mb-0 small" style={{ backgroundColor: "transparent" }}>
                  <thead>
                    <tr className="border-bottom border-light border-opacity-15 text-gold-light">
                      <th className="py-2 bg-transparent">Recurso</th>
                      <th className="py-2 text-center bg-transparent">Trimestral</th>
                      <th className="py-2 text-center bg-transparent">Semestral</th>
                      <th className="py-2 text-center bg-transparent text-gold">Anual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PLAN_COMPARISON_ROWS.map((row) => (
                      <tr key={row.feature} className="border-bottom border-light border-opacity-10">
                        <td className="py-2.5 bg-transparent text-cream fw-semibold">{row.feature}</td>
                        <td className="py-2.5 text-center bg-transparent text-cream opacity-75">{row.trimestral}</td>
                        <td className="py-2.5 text-center bg-transparent text-cream fw-semibold">{row.semestral}</td>
                        <td className="py-2.5 text-center bg-transparent text-gold fw-bold">{row.anual}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ 7. PERGUNTAS FREQUENTES (MARFIM 30%) ════════════ */}
        <section id="faq" className="py-5 bg-cream text-charcoal">
          <div className="container py-4 py-lg-5" style={{ maxWidth: "820px" }}>
            <div className="text-center mb-5">
              <span className="olivio-kicker text-forest mb-2">Transparência</span>
              <h2 className="display-6 fw-bold text-navy mb-2">Perguntas Frequentes</h2>
              <p className="text-secondary mb-0">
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
                        className="text-gold-deep flex-shrink-0"
                        style={{
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 0.2s ease",
                        }}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-0 text-secondary small" style={{ lineHeight: 1.7 }}>
                        {item.resposta}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ═══ 8. CTA FINAL ESTRATÉGICO (VERDE PROFUNDO 15%) ═══ */}
        <section
          className="py-5 text-cream text-center"
          style={{
            background: "linear-gradient(135deg, #174D3A 0%, #142B45 100%)",
            borderTop: "1px solid rgba(214, 180, 106, 0.32)",
          }}
        >
          <div className="container py-4" style={{ maxWidth: "720px" }}>
            <div className="d-flex justify-content-center mb-3">
              <BrandLogo variant="mark" theme="dark" size={48} />
            </div>
            <h2 className="display-6 fw-bold text-cream mb-3">
              Prepare-se com método, dados e precisão desde o primeiro dia.
            </h2>
            <p className="text-cream opacity-85 mb-4">
              Crie sua conta gratuitamente, explore todos os módulos por 7 dias sem cartão de crédito e descubra uma nova forma de estudar para concursos.
            </p>
            <div className="d-flex flex-column flex-sm-row justify-content-center gap-3">
              <Link
                href="/register"
                onClick={handleCtaClick}
                className="btn btn-gold btn-lg px-5 py-3 d-inline-flex align-items-center justify-content-center gap-2 shadow"
              >
                <span>Criar conta gratuita</span>
                <ArrowRight size={18} />
              </Link>
              <Link
                href="/login"
                className="btn btn-outline-light btn-lg border-gold text-cream px-4 py-3"
              >
                Já tenho conta
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ═══ RODAPÉ INSTITUCIONAL ══════════════════════════════ */}
      <footer className="bg-navy-deep border-top border-gold text-cream py-5">
        <div className="container">
          <div className="row g-4 align-items-start justify-content-between pb-4 border-bottom border-light border-opacity-10">
            <div className="col-12 col-md-5">
              <BrandLogo variant="horizontal" theme="dark" size={36} showTagline />
              <p className="small text-cream opacity-75 mt-3 mb-0 prose-measure">
                Plataforma de inteligência estratégica aplicada à preparação para concursos públicos brasileiros.
              </p>
            </div>
            <div className="col-6 col-md-3">
              <div className="small fw-bold text-gold text-uppercase mb-2" style={{ letterSpacing: "0.06em" }}>
                Plataforma
              </div>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><a href="#como-funciona" className="text-cream opacity-75">Como Funciona</a></li>
                <li><a href="#ecossistema" className="text-cream opacity-75">Ecossistema</a></li>
                <li><a href="#concursos" className="text-cream opacity-75">Concursos Disponíveis</a></li>
                <li><a href="#planos" className="text-cream opacity-75">Planos e Investimento</a></li>
              </ul>
            </div>
            <div className="col-6 col-md-3">
              <div className="small fw-bold text-gold text-uppercase mb-2" style={{ letterSpacing: "0.06em" }}>
                Acesso
              </div>
              <ul className="list-unstyled d-flex flex-column gap-2 small mb-0">
                <li><Link href="/login" className="text-cream opacity-75">Entrar na conta</Link></li>
                <li><Link href="/register" className="text-cream opacity-75">Testar 7 dias grátis</Link></li>
                <li><a href="#faq" className="text-cream opacity-75">Perguntas Frequentes</a></li>
              </ul>
            </div>
          </div>
          <div className="pt-4 d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 small text-cream opacity-65">
            <span>© {new Date().getFullYear()} OLIVIO AI — Inteligência para conquistar.</span>
            <span>olivio.com.br</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
