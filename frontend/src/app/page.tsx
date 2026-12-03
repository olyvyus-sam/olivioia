"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { PLAN_COMPARISON_ROWS, PLAN_OFFERS } from "@/lib/plan-offers";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  Minus,
  ChevronDown,
  ChevronRight,
  Clock,
  FileCheck2,
  Flame,
  Gift,
  HelpCircle,
  Layers,
  Lock,
  MapPin,
  Menu,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  X,
  Zap,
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

/* ─── Dados estáticos ────────────────────────────────────── */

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

const PLAN_BENEFITS: Record<string, string[]> = {
  TRIMESTRAL: [
    "Acesso a todos os recursos de IA incluídos no plano.",
    "Geração de resumos e materiais de estudo.",
    "Questões e simulados personalizados.",
    "Cartões de revisão inteligentes.",
    "Organização e acompanhamento dos estudos.",
  ],
  SEMESTRAL: [
    "Todos os recursos do plano trimestral.",
    "Acesso durante 6 meses completos.",
    "Continuidade dos estudos e histórico preservado.",
    "Mais tempo para consolidar o aprendizado.",
  ],
  ANUAL: [
    "Todos os recursos do plano semestral.",
    "Acesso durante 12 meses completos.",
    "Planejamento de longo prazo para concursos maiores.",
    "Histórico de estudos e materiais preservados.",
  ],
};

const PILARES = [
  {
    icon: FileCheck2,
    tag: "LEITURA DE EDITAIS",
    title: "Seus Editais Organizados Automaticamente",
    description:
      "Envie o PDF do edital e a plataforma extrai o conteúdo programático, separa as disciplinas e monta o cronograma de estudos para você.",
    metrics: "100% estruturado por disciplina e tópico",
  },
  {
    icon: Scale,
    tag: "TUTOR INTELIGENTE",
    title: "Respostas Baseadas no Que Você Estuda",
    description:
      "O tutor responde suas dúvidas consultando diretamente os seus materiais, leis e apostilas — sem inventar informações.",
    metrics: "Respostas fundamentadas no seu acervo",
  },
  {
    icon: Layers,
    tag: "REVISÃO INTELIGENTE",
    title: "Cartões que Aparecem na Hora Certa",
    description:
      "O sistema aprende o que você sabe e o que está esquecendo, e te lembra de revisar cada conteúdo no melhor momento — sem exageros nem lacunas.",
    metrics: "Revisão no momento certo, sempre",
  },
];

const AGENTES = [
  {
    icon: Brain,
    name: "Professor Particular IA",
    role: "Tire Dúvidas a Qualquer Hora",
    description:
      "Pergunte sobre qualquer tema do edital e receba respostas fundamentadas diretamente nos seus materiais, leis e jurisprudência — com citação da fonte.",
    badge: "Baseado nos seus PDFs",
    href: "/tutor",
  },
  {
    icon: FileCheck2,
    name: "Organizador de Editais",
    role: "Do Edital ao Cronograma",
    description:
      "Envie o edital em PDF. A plataforma lê, separa as disciplinas por relevância e monta automaticamente seu plano de estudos personalizado.",
    badge: "Leitura Automática",
    href: "/concursos",
  },
  {
    icon: Layers,
    name: "Cartões de Memorização",
    role: "Nunca Mais Esqueça o que Estudou",
    description:
      "Cria cartões de revisão inteligentes a partir dos seus materiais e erros. Cada cartão aparece para revisão no momento certo para fixar o conteúdo.",
    badge: "Revisão no Momento Certo",
    href: "/flashcards",
  },
  {
    icon: Target,
    name: "Gerador de Questões",
    role: "Pratique Como na Prova",
    description:
      "Gera questões inéditas no estilo das principais bancas (Cebraspe, FGV, FCC, Legalle) com base no conteúdo do seu edital.",
    badge: "Estilo de Banca Real",
    href: "/questoes",
  },
];

const BENEFICIOS = [
  {
    icon: Target,
    title: "Estudo orientado pelo edital",
    description:
      "Nada de estudar matéria que não cai. Cada sessão é direcionada ao que consta no conteúdo programático do seu concurso.",
  },
  {
    icon: ShieldCheck,
    title: "Respostas confiáveis e fundamentadas",
    description:
      "O tutor cita a fonte de cada resposta. Nada é inventado. Você estuda com segurança jurídica e conceitual.",
  },
  {
    icon: Clock,
    title: "Revisão no momento exato",
    description:
      "Chega de revisar tudo de uma vez. O sistema calcula quando cada conteúdo precisa ser revisado para que você não esqueça antes da prova.",
  },
  {
    icon: BookOpen,
    title: "Tudo em um só lugar",
    description:
      "Cronograma, resumos, questões, cartões e desempenho reunidos em uma única tela. Sem planilhas, sem papel, sem aplicativos paralelos.",
  },
  {
    icon: Zap,
    title: "Seus erros viram aprendizado",
    description:
      "Errou uma questão? A plataforma transforma o erro em revisão automática e indica os conteúdos que você precisa reforçar.",
  },
  {
    icon: TrendingUp,
    title: "Veja sua evolução de verdade",
    description:
      "Acompanhe seu desempenho por disciplina, seu percentual de acerto e quanto falta para o dia da prova — com dados reais.",
  },
];

const DORES = [
  {
    icon: FileCheck2,
    dor: "O edital tem 80 páginas e não sei por onde começar.",
    solucao: "A plataforma lê o edital e monta um plano de estudos para você em minutos.",
  },
  {
    icon: BookOpen,
    dor: "Tenho vários materiais mas não sei o que é mais importante estudar.",
    solucao: "O sistema prioriza os conteúdos com maior peso no edital e te guia pela ordem certa.",
  },
  {
    icon: Clock,
    dor: "Reviso tudo de uma vez e esqueço antes da prova.",
    solucao: "Os cartões de revisão te lembram de revisar cada assunto exatamente quando vai esquecer.",
  },
  {
    icon: HelpCircle,
    dor: "Fico com dúvidas e não tenho professor disponível.",
    solucao: "O tutor responde suas dúvidas a qualquer hora, baseado nos seus próprios materiais.",
  },
  {
    icon: AlertCircle,
    dor: "Tenho pouco tempo e não sei se estou no caminho certo.",
    solucao: "O painel mostra seu progresso real e o tempo restante até a prova, dia a dia.",
  },
  {
    icon: TrendingUp,
    dor: "Pratico questões mas nunca sei se melhorei de verdade.",
    solucao: "Simulados gerados no estilo da sua banca, com análise de desempenho por disciplina.",
  },
];

const COMO_FUNCIONA = [
  {
    numero: "01",
    titulo: "Escolha seu concurso ou envie o edital",
    descricao:
      "Selecione um concurso já disponível na plataforma ou envie o PDF do edital. O sistema reconhece automaticamente as disciplinas, cargos e conteúdo programático.",
    icone: FileCheck2,
  },
  {
    numero: "02",
    titulo: "A plataforma monta sua preparação",
    descricao:
      "Em alguns minutos, o sistema organiza o cronograma, cria os primeiros cartões de revisão e disponibiliza questões no estilo da banca. Você começa a estudar de forma direcionada logo no primeiro dia.",
    icone: Brain,
  },
  {
    numero: "03",
    titulo: "Estude, pratique e acompanhe sua evolução",
    descricao:
      "Tire dúvidas com o tutor, responda questões, revise os cartões e veja seu desempenho crescer por disciplina — tudo em uma única plataforma, disponível 24 horas.",
    icone: TrendingUp,
  },
];

const FAQ_ITEMS = [
  {
    pergunta: "Preciso cadastrar cartão de crédito para o teste gratuito?",
    resposta:
      "Não. O teste gratuito de 7 dias não exige cartão de crédito nem qualquer dado de pagamento. Você se cadastra, usa a plataforma completa e decide depois.",
  },
  {
    pergunta: "O que acontece quando os 7 dias acabam?",
    resposta:
      "Seu acesso às funcionalidades premium é encerrado automaticamente. Seus materiais, histórico e dados ficam salvos. Não há cobrança automática.",
  },
  {
    pergunta: "Para quais concursos a plataforma funciona?",
    resposta:
      "Para qualquer concurso público que tenha edital em PDF. Você pode usar concursos já disponíveis no catálogo ou enviar o edital do seu concurso específico.",
  },
  {
    pergunta: "Quanto tempo leva para o edital ser processado?",
    resposta:
      "Editais simples ficam prontos em poucos minutos. Editais extensos ou com muitas disciplinas podem levar um pouco mais. Você recebe uma notificação quando estiver pronto.",
  },
  {
    pergunta: "O tutor pode errar nas respostas?",
    resposta:
      "O tutor responde sempre baseado nos materiais que você enviou e em fontes como leis e jurisprudência. Ele não inventa informações. Se a resposta não estiver nos seus documentos, o sistema informa isso claramente.",
  },
  {
    pergunta: "As questões geradas pela plataforma são confiáveis?",
    resposta:
      "Sim. As questões são criadas com base no conteúdo programático do seu edital e calibradas ao estilo de cada banca. São questões inéditas, não reaproveitadas de outros bancos.",
  },
  {
    pergunta: "Posso usar em celular ou tablet?",
    resposta:
      "Sim. A plataforma funciona em computadores, tablets e celulares. Não é necessário instalar nenhum aplicativo — acesse pelo navegador.",
  },
  {
    pergunta: "Meus materiais ficam armazenados com segurança?",
    resposta:
      "Sim. Seus PDFs e materiais são armazenados com segurança e ficam disponíveis enquanto sua conta estiver ativa.",
  },
  {
    pergunta: "Quais são as formas de pagamento disponíveis?",
    resposta:
      "Aceitamos PIX com descontos progressivos exclusivos (5% no Trimestral, 8% no Semestral e 10% no Anual — válido 1x por CPF) e Cartão de Crédito com parcelamento seguro processado via gateway Asaas.",
  },
];

/* ─── Componente ─────────────────────────────────────────── */

export default function HomePage() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [publicPlans, setPublicPlans] = useState<PublicPlan[]>(DEFAULT_PUBLIC_PLANS);
  const [publicExams, setPublicExams] = useState<PublicExam[]>([]);
  const [examsSearch, setExamsSearch] = useState("");
  const [examsLoading, setExamsLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const catalogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    async function fetchPublicPlans() {
      try {
        const res = await fetch("/api/v1/subscriptions/public/plans");
        if (res.ok) {
          const data: PublicPlan[] = await res.json();
          if (Array.isArray(data) && data.length > 0) setPublicPlans(data);
        }
      } catch { /* mantém fallback */ }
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
      } catch { /* silent */ }
      finally { setExamsLoading(false); }
    }
    fetchExams();
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem("last_hpv", String(Date.now())); } catch { /* noop */ }
  }, []);

  const filteredExams = publicExams.filter((e) => {
    const q = examsSearch.toLowerCase();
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
    try { sessionStorage.setItem("cta_click", String(Date.now())); } catch { /* noop */ }
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "OLIVIO AI",
        url: "https://olivio.com.br",
        description: "Plataforma de estudos para concursos públicos com inteligência artificial.",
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

  const statusBadge = (status: string) => {
    const map: Record<string, { label: string; cls: string }> = {
      COMPLETED: { label: "Disponível", cls: "bg-success text-white" },
      PROCESSING: { label: "Processando", cls: "bg-warning text-dark" },
      PENDING: { label: "Aguardando", cls: "bg-secondary text-white" },
    };
    const s = map[status] ?? { label: status, cls: "bg-secondary text-white" };
    return <span className={`badge rounded-pill ${s.cls}`} style={{ fontSize: "11px" }}>{s.label}</span>;
  };

  return (
    <div className="min-vh-100 d-flex flex-column bg-navy text-cream overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ═══ NAVBAR ═══════════════════════════════════════════ */}
      <nav className="navbar navbar-expand-md navbar-dark bg-navy border-bottom border-gold sticky-top py-3">
        <div className="container">
          <Link href="/" className="navbar-brand d-flex align-items-center gap-2">
            <BrandLogo size={44} />
            <div className="d-flex flex-column">
              <span className="fw-extrabold fs-5 text-cream lh-1">
                OLIVIO <span className="text-gold">AI</span>
              </span>
              <span className="text-gold-light text-uppercase fw-semibold mt-1" style={{ fontSize: "9px", letterSpacing: "0.18em" }}>
                Concursos Públicos
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="navbar-toggler border-gold text-cream p-2 d-md-none"
            aria-label="Abrir menu"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className={`collapse navbar-collapse ${mobileNavOpen ? "show pt-3 pt-md-0" : ""}`}>
            <ul className="navbar-nav mx-auto mb-3 mb-md-0 gap-md-2">
              {[
                { href: "#como-funciona", label: "Como Funciona" },
                { href: "#funcionalidades", label: "Funcionalidades" },
                { href: "#concursos", label: "Concursos" },
                { href: "#planos", label: "Planos" },
                { href: "#faq", label: "FAQ" },
              ].map((item) => (
                <li className="nav-item" key={item.href}>
                  <a href={item.href} onClick={() => setMobileNavOpen(false)} className="nav-link text-cream fw-semibold">
                    {item.label}
                  </a>
                </li>
              ))}
              <li className="nav-item">
                <a href="#oferta-gratuita" onClick={() => setMobileNavOpen(false)} className="nav-link text-gold fw-bold">
                  7 Dias Grátis
                </a>
              </li>
            </ul>

            <div className="d-flex flex-column flex-md-row align-items-stretch align-items-md-center gap-2">
              <Link href="/login" className="btn btn-outline-light border-gold text-cream d-inline-flex align-items-center justify-content-center gap-2 px-3 py-2 rounded-3 small fw-semibold">
                <Lock className="w-3 h-3 text-gold" />
                Entrar
              </Link>
              <Link href="/register" onClick={handleCtaClick} className="btn btn-gold d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2 rounded-3 small shadow">
                Começar Grátis
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* ═══ HERO ════════════════════════════════════════════ */}
      <section className="py-5 bg-navy position-relative overflow-hidden">
        <div className="container py-lg-4">
          <div className="row align-items-center g-5">
            <div className="col-12 col-lg-7">
              <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill bg-forest border border-gold mb-4">
                <Sparkles className="w-3 h-3 text-gold" />
                <span className="text-gold-light fw-bold text-uppercase" style={{ fontSize: "11px", letterSpacing: "0.1em" }}>
                  Plataforma de estudos para concursos públicos
                </span>
              </div>

              <h1 className="display-5 fw-extrabold text-cream mb-4 lh-sm">
                Pare de estudar no escuro.{" "}
                <span className="text-gold text-decoration-underline">
                  Estude o que realmente cai na sua prova.
                </span>
              </h1>

              <p className="lead text-cream opacity-85 mb-4 fw-normal">
                Envie o edital do seu concurso e a plataforma monta seu cronograma, cria questões no estilo da banca, gera cartões de revisão e te acompanha até o dia da prova.
              </p>

              <div className="d-flex flex-column flex-sm-row gap-3 mb-4 pt-1">
                <Link href="/register" onClick={handleCtaClick} className="btn btn-gold btn-lg d-inline-flex align-items-center justify-content-center gap-2 px-4 py-3 rounded-3 shadow">
                  COMEÇAR MEUS 7 DIAS GRÁTIS
                  <ArrowRight className="w-5 h-5" />
                </Link>
                <Link href="/login" className="btn btn-outline-light btn-lg border-gold text-cream d-inline-flex align-items-center justify-content-center px-4 py-3 rounded-3 fw-semibold">
                  Já tenho conta
                </Link>
              </div>

              <div className="row g-3 pt-4 border-top border-secondary border-opacity-25 small text-cream opacity-75">
                {[
                  { dot: "bg-emerald", text: "7 dias gratuitos sem cartão" },
                  { dot: "bg-gold", text: "Sem cobrança automática" },
                  { dot: "bg-emerald", text: "Histórico sempre preservado" },
                ].map((item, i) => (
                  <div className={`${i === 2 ? "col-12" : "col-6"} col-sm-4 d-flex align-items-center gap-2`} key={i}>
                    <span className={`rounded-circle ${item.dot} d-inline-block`} style={{ width: "8px", height: "8px" }} />
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <div className="card bg-navy-deep border border-gold rounded-4 shadow-lg p-3 p-sm-4 text-cream">
                <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom border-secondary border-opacity-25">
                  <div className="d-flex align-items-center gap-2">
                    <span className="rounded-circle bg-gold d-inline-block" style={{ width: "10px", height: "10px" }} />
                    <span className="rounded-circle bg-forest d-inline-block" style={{ width: "10px", height: "10px" }} />
                    <span className="rounded-circle bg-emerald d-inline-block" style={{ width: "10px", height: "10px" }} />
                    <span className="ms-1 small fw-bold text-gold-light">PAINEL DO ESTUDANTE • OLIVIO AI</span>
                  </div>
                  <span className="badge rounded-pill bg-forest text-emerald border border-success">ATIVO</span>
                </div>

                <div className="p-3 rounded-3 bg-navy border border-forest mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small fw-bold text-gold text-uppercase">Revisão do Dia • Disciplina Atual</span>
                    <span className="small fw-bold text-emerald">Fixação: 94%</span>
                  </div>
                  <p className="small text-cream opacity-90 mb-2">
                    Conteúdo revisado diretamente da apostila, no momento certo para não esquecer.
                  </p>
                  <div className="progress bg-navy-deep" style={{ height: "6px" }}>
                    <div className="progress-bar bg-emerald" role="progressbar" style={{ width: "88%" }} />
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-6">
                    <div className="p-3 rounded-3 bg-forest bg-opacity-75 border border-gold h-100">
                      <div className="d-flex justify-content-between text-gold-light small mb-1">
                        <span>Cartões do Dia</span>
                        <Layers className="w-4 h-4 text-gold" />
                      </div>
                      <div className="h5 fw-extrabold text-cream mb-0">10 Cartões</div>
                      <small className="text-emerald">Revisão ideal</small>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="p-3 rounded-3 bg-forest bg-opacity-75 border border-gold h-100">
                      <div className="d-flex justify-content-between text-gold-light small mb-1">
                        <span>Questões IA</span>
                        <Bot className="w-4 h-4 text-emerald" />
                      </div>
                      <div className="h5 fw-extrabold text-cream mb-0">+50 / Dia</div>
                      <small className="text-gold-light">Comentadas</small>
                    </div>
                  </div>
                </div>

                <div className="d-flex align-items-center justify-content-between small text-cream opacity-75 pt-1">
                  <span className="d-flex align-items-center gap-1">
                    <Award className="w-4 h-4 text-gold" />
                    Sua preparação organizada
                  </span>
                  <Link href="/register" className="text-gold fw-bold d-inline-flex align-items-center">
                    Testar grátis <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ DORES ════════════════════════════════════════════ */}
      <section className="py-5 bg-navy-deep text-cream border-top border-gold">
        <div className="container py-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: "680px" }}>
            <span className="badge rounded-pill bg-forest text-gold border border-gold px-3 py-2 mb-3 fw-bold text-uppercase">
              Você não está sozinho
            </span>
            <h2 className="display-6 fw-extrabold text-cream mb-3">
              Estudar para concurso é difícil.{" "}
              <span className="text-gold">A plataforma resolve isso.</span>
            </h2>
            <p className="text-cream opacity-80">
              Veja as situações mais comuns de quem se prepara para concursos — e como a OLIVIO AI resolve cada uma.
            </p>
          </div>

          <div className="row row-cols-1 row-cols-md-2 g-4">
            {DORES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div className="col" key={idx}>
                  <div className="card h-100 bg-navy border border-gold rounded-4 p-4 shadow-sm">
                    <div className="d-flex align-items-start gap-3 mb-3">
                      <div className="rounded-3 bg-forest text-gold d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: "40px", height: "40px" }}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <p className="small text-cream opacity-85 mb-0 fst-italic">"{item.dor}"</p>
                    </div>
                    <div className="d-flex align-items-start gap-2 ps-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-1" />
                      <span className="small text-cream fw-semibold">{item.solucao}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ COMO FUNCIONA ════════════════════════════════════ */}
      <section id="como-funciona" className="py-5 bg-cream text-charcoal border-top border-gold">
        <div className="container py-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: "680px" }}>
            <span className="badge rounded-pill bg-white text-navy border border-gold px-3 py-2 mb-3 fw-bold text-uppercase">
              Simples de Usar
            </span>
            <h2 className="display-6 fw-extrabold text-navy mb-3">
              Como funciona em{" "}
              <span className="text-gold-deep">3 passos simples</span>
            </h2>
            <p className="text-secondary mb-0">
              Você não precisa saber nada de tecnologia. Em poucos minutos, sua preparação já está organizada.
            </p>
          </div>

          <div className="row row-cols-1 row-cols-md-3 g-4">
            {COMO_FUNCIONA.map((passo, idx) => {
              const Icon = passo.icone;
              return (
                <div className="col" key={idx}>
                  <div className="card card-premium h-100 bg-white p-4 d-flex flex-column position-relative">
                    <div
                      className="position-absolute top-0 start-0 m-3 rounded-3 bg-navy text-gold fw-extrabold d-flex align-items-center justify-content-center"
                      style={{ width: "36px", height: "36px", fontSize: "14px" }}
                    >
                      {passo.numero}
                    </div>
                    <div className="mt-4 pt-2">
                      <div className="rounded-3 bg-forest text-gold d-flex align-items-center justify-content-center mb-3" style={{ width: "48px", height: "48px" }}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="h5 fw-extrabold text-navy mb-2">{passo.titulo}</h3>
                      <p className="text-secondary small mb-0">{passo.descricao}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center mt-5">
            <Link href="/register" className="btn btn-gold btn-lg px-5 py-3 rounded-3 shadow d-inline-flex align-items-center gap-2">
              Experimentar agora — 7 dias grátis
              <ArrowRight className="w-5 h-5" />
            </Link>
            <p className="small text-secondary mt-2 mb-0">Sem cartão de crédito. Sem cobrança automática.</p>
          </div>
        </div>
      </section>

      {/* ═══ OFERTA GRATUITA ══════════════════════════════════ */}
      <section id="oferta-gratuita" className="py-5 bg-forest text-cream border-top border-bottom border-gold">
        <div className="container py-4">
          <div className="card bg-navy text-cream border-2 border-gold rounded-4 p-4 p-md-5 shadow-lg">
            <div className="row align-items-center g-4">
              <div className="col-12 col-lg-7">
                <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill bg-forest border border-gold text-gold small fw-bold mb-3">
                  <Gift className="w-4 h-4" />
                  <span>TESTE GRATUITO COMPLETO • 7 DIAS</span>
                </div>
                <h2 className="display-6 fw-extrabold text-cream mb-2">
                  Sua aprovação começa com <span className="text-gold">7 dias grátis!</span>
                </h2>
                <p className="text-cream opacity-85 fs-6 mb-4">
                  Estude para concursos públicos com uma plataforma inteligente que transforma editais, livros e materiais de estudo em resumos, questões, simulados e cartões de revisão personalizados.
                </p>
                <Link href="/register" onClick={handleCtaClick} className="btn btn-gold btn-lg px-4 py-3 rounded-3 fw-extrabold d-inline-flex align-items-center gap-2 shadow">
                  <span>COMEÇAR MEUS 7 DIAS GRÁTIS</span>
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </div>

              <div className="col-12 col-lg-5">
                <div className="p-4 rounded-4 bg-navy-deep border border-gold">
                  <h3 className="h6 fw-extrabold text-gold text-uppercase mb-3">Garantias do Período Gratuito</h3>
                  <ul className="list-unstyled d-flex flex-column gap-3 mb-0 small">
                    {[
                      "7 dias de acesso completo a todos os recursos.",
                      "Sem necessidade de cadastrar cartão de crédito.",
                      "Sem cobrança automática ao final do teste.",
                      "Ferramentas de IA para personalizar seus estudos.",
                      "Seus materiais e histórico permanecem salvos.",
                    ].map((item, i) => (
                      <li key={i} className="d-flex align-items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald flex-shrink-0 mt-1" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ PILARES ══════════════════════════════════════════ */}
      <section id="funcionalidades" className="py-5 bg-cream text-charcoal border-bottom border-gold">
        <div className="container py-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: "720px" }}>
            <span className="badge rounded-pill bg-white text-navy border border-gold px-3 py-2 mb-3 fw-bold text-uppercase">
              Como a Plataforma Trabalha por Você
            </span>
            <h2 className="display-6 fw-extrabold text-navy mb-3">
              Três recursos que mudam{" "}
              <span className="text-gold-deep">a forma de estudar.</span>
            </h2>
            <p className="text-secondary fs-6 mb-0">
              Cada recurso foi criado para resolver um problema real de quem se prepara para concursos.
            </p>
          </div>

          <div className="row row-cols-1 row-cols-md-3 g-4">
            {PILARES.map((pilar, idx) => {
              const Icon = pilar.icon;
              return (
                <div className="col" key={idx}>
                  <div className="card card-premium h-100 bg-white p-4 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-4">
                        <div className="rounded-3 bg-forest text-gold d-flex align-items-center justify-content-center shadow-sm" style={{ width: "48px", height: "48px" }}>
                          <Icon className="w-6 h-6" />
                        </div>
                        <span className="badge bg-cream text-gold-deep border border-gold small">{pilar.tag}</span>
                      </div>
                      <h3 className="h5 fw-extrabold text-navy mb-2">{pilar.title}</h3>
                      <p className="text-secondary small mb-0">{pilar.description}</p>
                    </div>
                    <div className="pt-3 mt-4 border-top d-flex align-items-center gap-2 small fw-bold text-forest">
                      <CheckCircle2 className="w-4 h-4 text-emerald" />
                      <span>{pilar.metrics}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ AGENTES ══════════════════════════════════════════ */}
      <section id="agentes" className="py-5 bg-navy text-cream">
        <div className="container py-4">
          <div className="row align-items-end justify-content-between mb-5 g-3">
            <div className="col-12 col-md-7">
              <span className="badge rounded-pill bg-forest text-emerald border border-success px-3 py-2 mb-2">
                Ferramentas Integradas de Estudo
              </span>
              <h2 className="display-6 fw-extrabold text-cream mb-0">
                Tudo que você precisa para{" "}
                <span className="text-gold">chegar aprovado</span>
              </h2>
            </div>
            <div className="col-12 col-md-5">
              <p className="small text-cream opacity-75 mb-0">
                Cada ferramenta resolve uma parte crítica da preparação. Juntas, cobrem do edital ao dia da prova.
              </p>
            </div>
          </div>

          <div className="row row-cols-1 row-cols-md-2 g-4">
            {AGENTES.map((agente, idx) => {
              const Icon = agente.icon;
              return (
                <div className="col" key={idx}>
                  <div className="card h-100 bg-forest text-cream border border-gold rounded-4 p-4 shadow d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
                        <div className="d-flex align-items-center gap-3">
                          <div className="rounded-3 bg-navy border border-success d-flex align-items-center justify-content-center text-emerald flex-shrink-0" style={{ width: "48px", height: "48px" }}>
                            <Icon className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="small fw-bold text-gold-light text-uppercase">{agente.role}</div>
                            <h3 className="h5 fw-extrabold text-cream mb-0">{agente.name}</h3>
                          </div>
                        </div>
                        <span className="badge rounded-pill bg-navy text-gold border border-gold flex-shrink-0">{agente.badge}</span>
                      </div>
                      <p className="small text-cream opacity-85 mb-0">{agente.description}</p>
                    </div>
                    <div className="pt-3 mt-4 border-top border-light border-opacity-10 d-flex align-items-center justify-content-between">
                      <small className="text-gold-light">Disponível nos 7 dias grátis</small>
                      <Link href="/register" className="text-gold fw-bold small d-inline-flex align-items-center gap-1">
                        Experimentar <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ BENEFÍCIOS ═══════════════════════════════════════ */}
      <section id="beneficios" className="py-5 bg-cream text-charcoal border-top border-gold">
        <div className="container py-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: "700px" }}>
            <span className="text-gold-deep fw-extrabold text-uppercase small">O que você ganha</span>
            <h2 className="display-6 fw-extrabold text-navy mt-1 mb-2">
              Mais aproveitamento em menos tempo
            </h2>
            <p className="text-secondary mb-0">
              Chega de dispersão. Cada hora de estudo é direcionada ao que realmente importa na sua prova.
            </p>
          </div>

          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-4">
            {BENEFICIOS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div className="col" key={idx}>
                  <div className="card card-premium h-100 bg-white p-4">
                    <div className="rounded-3 bg-forest text-gold d-flex align-items-center justify-content-center mb-3" style={{ width: "42px", height: "42px" }}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="h6 fw-extrabold text-navy mb-2">{item.title}</h3>
                    <p className="text-secondary small mb-0">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ CONCURSOS DISPONÍVEIS ════════════════════════════ */}
      <section id="concursos" ref={catalogRef} className="py-5 bg-navy text-cream border-top border-gold">
        <div className="container py-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: "680px" }}>
            <span className="badge rounded-pill bg-forest text-gold border border-gold px-3 py-2 mb-3 fw-bold text-uppercase">
              Base de Concursos
            </span>
            <h2 className="display-6 fw-extrabold text-cream mb-3">
              Concursos <span className="text-gold">Disponíveis</span>
            </h2>
            <p className="text-cream opacity-80">
              Veja os concursos já processados e disponíveis na plataforma. Novos editais são adicionados continuamente.
            </p>
          </div>

          <div className="row justify-content-center mb-4">
            <div className="col-12 col-md-8 col-lg-6">
              <div className="input-group">
                <span className="input-group-text bg-forest border-gold text-gold">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  className="form-control bg-navy-deep text-cream border-gold"
                  placeholder="Buscar por concurso, órgão, banca ou cargo..."
                  value={examsSearch}
                  onChange={(e) => setExamsSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          {examsLoading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-gold mb-3" role="status" />
              <p className="text-cream opacity-75 small">Carregando concursos...</p>
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="text-center py-5">
              <div className="rounded-4 bg-forest border border-gold d-inline-flex align-items-center justify-content-center mb-3" style={{ width: "64px", height: "64px" }}>
                <BookOpen className="text-gold" style={{ width: "28px", height: "28px" }} />
              </div>
              <h3 className="h5 fw-bold text-cream mb-2">
                {examsSearch ? "Nenhum concurso encontrado." : "Nenhum concurso público disponível ainda."}
              </h3>
              <p className="text-cream opacity-75 small mb-4">
                {examsSearch ? "Tente outros termos ou envie um novo edital." : "Seja o primeiro a enviar um edital."}
              </p>
              <Link href="/register" className="btn btn-gold px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2">
                Enviar um edital <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <>
              <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4 mb-4">
                {filteredExams.map((exam) => (
                  <div className="col" key={exam.id}>
                    <div className="card h-100 bg-forest text-cream border border-gold rounded-4 p-4 shadow-sm d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
                          <div>
                            <div className="small fw-bold text-gold-light text-uppercase mb-1">{exam.organization}</div>
                            <h3 className="h6 fw-extrabold text-cream mb-0" style={{ lineHeight: "1.3" }}>{exam.title ?? exam.name}</h3>
                          </div>
                          {exam.test_date ? (
                            <span className="badge rounded-pill bg-success text-white" style={{ fontSize: "11px" }}>Disponível</span>
                          ) : (
                            <span className="badge rounded-pill bg-secondary text-white" style={{ fontSize: "11px" }}>Em breve</span>
                          )}
                        </div>

                        {(exam.primary_position ?? exam.position_title) && (
                          <div className="small text-cream opacity-80 mb-2">
                            <strong className="text-gold">Cargo:</strong> {exam.primary_position ?? exam.position_title}
                          </div>
                        )}

                        {exam.test_date && (
                          <div className="small text-cream opacity-80 mb-2">
                            <strong className="text-gold">Prova:</strong> {exam.test_date}
                          </div>
                        )}

                        <div className="d-flex flex-wrap gap-2 mb-3">
                          {exam.board_name && (
                            <span className="badge bg-navy text-gold-light border border-gold" style={{ fontSize: "11px" }}>{exam.board_name}</span>
                          )}
                          {(exam.state ?? exam.state_uf) && (
                            <span className="badge bg-navy text-cream" style={{ fontSize: "11px" }}>
                              <MapPin style={{ width: "10px", height: "10px", marginRight: "3px" }} />
                              {exam.state ?? exam.state_uf}
                            </span>
                          )}
                          {exam.year && (
                            <span className="badge bg-navy text-cream" style={{ fontSize: "11px" }}>{exam.year}</span>
                          )}
                        </div>
                      </div>

                      <div className="border-top border-light border-opacity-15 pt-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                        <div className="d-flex gap-3 small text-cream opacity-80">
                          <span><strong className="text-gold">{exam.questions_count}</strong> questões</span>
                          <span><strong className="text-gold">{exam.disciplines_count}</strong> disciplinas</span>
                        </div>
                        <Link href={`/concurso/${exam.id}`} className="btn btn-sm btn-outline-light border-gold text-gold fw-bold d-inline-flex align-items-center gap-1" style={{ fontSize: "11px" }}>Ver Edital <ArrowRight className="w-3 h-3" /></Link>
                        <Link href="/register" className="text-gold fw-bold small d-inline-flex align-items-center gap-1">
                          Estudar <ArrowRight style={{ width: "12px", height: "12px" }} />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-center">
                <p className="text-cream opacity-75 small mb-3">
                  Não encontrou seu concurso? Envie o edital e a plataforma processa automaticamente.
                </p>
                <Link href="/register" className="btn btn-outline-light border-gold text-cream px-4 py-2 rounded-3 d-inline-flex align-items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-gold" />
                  Enviar um novo edital
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ═══ PLANOS ═══════════════════════════════════════════ */}
      <section id="planos" className="py-5 bg-navy-deep text-cream border-top border-gold">
        <div className="container py-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: "760px" }}>
            <span className="badge rounded-pill bg-forest text-gold border border-gold px-3 py-2 mb-3 fw-bold text-uppercase">
              Escolha o seu Plano
            </span>
            <h2 className="display-6 fw-extrabold text-cream mb-3">
              Escolha o plano ideal para{" "}
              <span className="text-gold">sua preparação</span>
            </h2>
            <p className="text-cream opacity-80 fs-6 mb-0">
              Conheça nossas opções de acesso e escolha a duração que melhor acompanha sua jornada rumo à aprovação.
            </p>
          </div>

          <div className="row row-cols-1 row-cols-lg-3 g-4 align-items-stretch mb-5">
            {publicPlans.map((plan) => {
              const codeKey = plan.code.toUpperCase();
              const offer = PLAN_OFFERS[codeKey] || PLAN_OFFERS.TRIMESTRAL;
              const isHighlighted = codeKey === "ANUAL";
              const isPopular = codeKey === "SEMESTRAL";

              return (
                <div className="col" key={plan.code}>
                  <div
                    className={`card h-100 rounded-4 p-4 d-flex flex-column justify-content-between shadow-lg ${
                      isHighlighted
                        ? "bg-forest text-cream border-2 border-gold"
                        : isPopular
                        ? "bg-navy text-cream border-2 border-gold"
                        : "bg-navy text-cream border border-gold border-opacity-50"
                    }`}
                  >
                    <div>
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                        <span className="small fw-extrabold text-uppercase text-gold">{plan.name}</span>
                        <span
                          className={`badge rounded-pill fw-extrabold px-2.5 py-1 ${
                            isHighlighted || isPopular ? "bg-gold text-navy" : "bg-white bg-opacity-10 text-gold-light border border-gold"
                          }`}
                          style={{ fontSize: "10px" }}
                        >
                          {offer.badge}
                        </span>
                      </div>
                      <p className="text-cream opacity-80 mb-3" style={{ fontSize: "13px", lineHeight: 1.45 }}>
                        {offer.subtitle}
                      </p>

                      <div className="mb-3 pb-3 border-bottom border-secondary border-opacity-25">
                        {plan.pix_discount_percentage ? (
                          <>
                            <div className="d-flex align-items-center gap-2 mb-1">
                              <span className="badge rounded-pill bg-gold text-navy fw-extrabold px-2 py-1" style={{ fontSize: "11px" }}>
                                PIX COM {plan.pix_discount_percentage}% OFF
                              </span>
                              <span className="text-decoration-line-through text-cream opacity-50 small">
                                {plan.price_formatted}
                              </span>
                            </div>
                            <div className="display-5 fw-extrabold text-gold mb-1">
                              {plan.pix_price_formatted}
                            </div>
                            <div className="small text-gold-light fw-bold">
                              Duração: {plan.duration_months} meses • R${" "}
                              {plan.pix_price_cents
                                ? (plan.pix_price_cents / 100 / plan.duration_months).toFixed(2).replace(".", ",")
                                : plan.monthly_equivalent_formatted}
                              /mês
                            </div>
                            {offer.savingsNote && (
                              <div className="small fw-bold text-emerald mt-1">
                                {offer.savingsNote}
                              </div>
                            )}
                            <div className="text-cream opacity-60 mt-1" style={{ fontSize: "11px" }}>
                              *Desconto PIX válido 1x por CPF (Asaas)
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="display-5 fw-extrabold text-cream mb-1">{plan.price_formatted}</div>
                            <div className="small text-gold-light fw-bold">Duração: {plan.duration_months} meses</div>
                            <div className="small text-cream opacity-75 mt-1">
                              Equivalente a <strong>{plan.monthly_equivalent_formatted}</strong> por mês.
                            </div>
                          </>
                        )}
                      </div>

                      {offer.anchorCallout && (
                        <div
                          className="rounded-3 p-2.5 mb-3 small fw-semibold"
                          style={{
                            backgroundColor: isHighlighted ? "rgba(214, 180, 106, 0.16)" : "rgba(28, 164, 93, 0.14)",
                            border: "1px solid rgba(214, 180, 106, 0.35)",
                            color: "#F4F1E8",
                            fontSize: "12.5px",
                            lineHeight: 1.45,
                          }}
                        >
                          {offer.anchorCallout}
                        </div>
                      )}

                      <ul className="list-unstyled d-flex flex-column gap-2 small mb-3">
                        {offer.included.map((b, i) => (
                          <li key={i} className="d-flex align-items-start gap-2">
                            <CheckCircle2 className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isHighlighted ? "text-gold" : "text-emerald"}`} />
                            <span className={b.highlight ? "text-cream fw-bold" : "text-cream opacity-90"}>{b.text}</span>
                          </li>
                        ))}
                      </ul>

                      {offer.excluded && offer.excluded.length > 0 && (
                        <ul className="list-unstyled d-flex flex-column gap-1.5 small mb-4 pt-2 border-top border-secondary border-opacity-25">
                          {offer.excluded.map((ex, i) => (
                            <li key={i} className="d-flex align-items-start gap-2 text-cream opacity-50" style={{ fontSize: "12px" }}>
                              <Minus className="w-3.5 h-3.5 flex-shrink-0 mt-1" />
                              <span className="text-decoration-line-through">{ex}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-3 border-top border-secondary border-opacity-25 text-center">
                      {plan.checkout_enabled && plan.asaas_link ? (
                        <a
                          href={plan.asaas_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-gold w-100 py-2.5 fw-extrabold small text-uppercase d-flex align-items-center justify-content-center gap-2 shadow"
                        >
                          <span>
                            {isHighlighted
                              ? `Garantir Anual (${plan.pix_discount_percentage || 10}% OFF)`
                              : `Assinar com ${plan.pix_discount_percentage ? `${plan.pix_discount_percentage}% OFF` : "Desconto"}`}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </a>
                      ) : (
                        <div className="w-100 py-2 px-3 rounded-3 bg-navy border border-gold text-gold fw-extrabold small text-uppercase select-none" aria-disabled="true">
                          {plan.status_label || "EM BREVE"}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mini Tabela Comparativa de Valor */}
          <div className="rounded-4 p-4 bg-navy border border-gold border-opacity-50 mb-4">
            <h3 className="h6 fw-extrabold text-gold text-uppercase text-center mb-3">
              Compare os Diferenciais de Cada Plano
            </h3>
            <div className="table-responsive">
              <table className="table table-dark table-borderless align-middle mb-0 small" style={{ backgroundColor: "transparent" }}>
                <thead>
                  <tr className="border-bottom border-secondary border-opacity-25 text-gold-light">
                    <th className="py-2 bg-transparent">Recurso da Plataforma</th>
                    <th className="py-2 text-center bg-transparent">Trimestral</th>
                    <th className="py-2 text-center bg-transparent">Semestral</th>
                    <th className="py-2 text-center bg-transparent text-gold">Anual (Aprovação Total)</th>
                  </tr>
                </thead>
                <tbody>
                  {PLAN_COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="border-bottom border-secondary border-opacity-10">
                      <td className="py-2.5 bg-transparent text-cream fw-semibold">{row.feature}</td>
                      <td className="py-2.5 text-center bg-transparent text-cream opacity-75">{row.trimestral}</td>
                      <td className="py-2.5 text-center bg-transparent text-cream fw-semibold">{row.semestral}</td>
                      <td className="py-2.5 text-center bg-transparent text-gold fw-extrabold">{row.anual}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="text-center">
            <p className="text-cream opacity-75 small mb-3">
              Prefere experimentar antes? Inicie seu teste gratuito de 7 dias com acesso completo e sem compromisso.
            </p>
            <Link href="/register" className="btn btn-outline-light border-gold text-cream px-5 py-3 rounded-3 shadow d-inline-flex align-items-center gap-2">
              Começar com 7 dias grátis <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ METODOLOGIA REVISÃO ══════════════════════════════ */}
      <section id="metodologia" className="py-5 bg-navy text-cream border-top border-gold">
        <div className="container py-4">
          <div className="row align-items-center g-5">
            <div className="col-12 col-lg-6">
              <span className="badge rounded-pill bg-forest text-gold-light border border-gold px-3 py-2 mb-3 d-inline-flex align-items-center gap-2">
                <Flame className="w-3 h-3 text-gold" />
                Revisão Inteligente
              </span>
              <h2 className="display-6 fw-extrabold text-cream mb-3">
                O sistema lembra de revisar{" "}
                <span className="text-gold">por você.</span>
              </h2>
              <p className="text-cream opacity-85 mb-4">
                Baseado em pesquisas sobre como a memória humana funciona, o sistema calcula três variáveis para decidir quando cada conteúdo precisa ser revisado:
              </p>
              <div className="d-flex flex-column gap-3">
                {[
                  { l: "S", t: "Estabilidade da Memória", d: "Quanto tempo o conteúdo fica na memória antes de começar a ser esquecido.", c: "text-gold", b: "border-gold" },
                  { l: "R", t: "Probabilidade de Lembrança", d: "Estima em tempo real as chances de você lembrar o conteúdo se for testado agora.", c: "text-emerald", b: "border-success" },
                  { l: "D", t: "Dificuldade do Conteúdo", d: "Concentra mais revisões nos tópicos que você tem mais dificuldade — sem desperdiçar tempo no que já sabe.", c: "text-gold-light", b: "border-gold" },
                ].map((v, i) => (
                  <div key={i} className={`p-3 rounded-3 bg-forest border ${v.b} d-flex align-items-start gap-3`}>
                    <span className={`badge bg-navy ${v.c} border ${v.b} p-2 fs-6 fw-extrabold flex-shrink-0`}>{v.l}</span>
                    <div>
                      <h4 className="h6 fw-bold text-cream mb-1">{v.t}</h4>
                      <p className="small text-cream opacity-75 mb-0">{v.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="card bg-forest text-cream border border-gold rounded-4 p-4 shadow-lg">
                <div className="d-flex justify-content-between align-items-center border-bottom border-light border-opacity-10 pb-3 mb-4">
                  <div>
                    <div className="small fw-bold text-gold text-uppercase">Como os Cartões Evoluem</div>
                    <h3 className="h5 fw-extrabold text-cream mb-0">Progressão de Fixação</h3>
                  </div>
                  <span className="badge rounded-pill bg-navy text-emerald border border-success">Incluso nos 7 dias</span>
                </div>

                <div className="d-flex flex-column gap-3 mb-4">
                  {[
                    { label: "1ª vez que você estuda", sub: "+1 dia para revisar", pct: "30%", bar: "bg-emerald" },
                    { label: "1ª revisão • Começando a fixar", sub: "+4 dias para revisar", pct: "58%", bar: "bg-emerald" },
                    { label: "2ª revisão • Domínio crescendo", sub: "+14 dias para revisar", pct: "82%", bar: "bg-gold" },
                    { label: "3ª revisão • Memória consolidada", sub: "Pronto para a prova", pct: "96%", bar: "bg-gold" },
                  ].map((step, i) => (
                    <div key={i}>
                      <div className="d-flex justify-content-between small fw-semibold mb-1">
                        <span>{step.label}</span>
                        <span className="text-gold-light">{step.sub}</span>
                      </div>
                      <div className="progress bg-navy" style={{ height: "10px" }}>
                        <div className={`progress-bar ${step.bar}`} style={{ width: step.pct }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-3 bg-navy border border-gold d-flex align-items-center justify-content-between">
                  <span className="small text-cream">
                    Integrado aos <strong className="text-gold">Cartões</strong> e <strong className="text-gold">Cronograma</strong>.
                  </span>
                  <Link href="/register" className="btn btn-sm btn-gold">
                    Testar 7 Dias →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ FAQ ══════════════════════════════════════════════ */}
      <section id="faq" className="py-5 bg-cream text-charcoal border-top border-gold">
        <div className="container py-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: "680px" }}>
            <span className="badge rounded-pill bg-white text-navy border border-gold px-3 py-2 mb-3 fw-bold text-uppercase">
              Dúvidas Frequentes
            </span>
            <h2 className="display-6 fw-extrabold text-navy mb-3">
              Perguntas e <span className="text-gold-deep">Respostas</span>
            </h2>
            <p className="text-secondary mb-0">Respostas diretas para as dúvidas mais comuns.</p>
          </div>

          <div className="row justify-content-center">
            <div className="col-12 col-lg-9">
              {FAQ_ITEMS.map((item, idx) => (
                <div key={idx} className="border border-gold rounded-4 mb-3 overflow-hidden bg-white">
                  <button
                    className="w-100 d-flex align-items-center gap-3 px-4 py-3 bg-white border-0 text-start fw-semibold text-navy"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    style={{ cursor: "pointer" }}
                  >
                    <span className="text-gold fw-extrabold flex-shrink-0" style={{ minWidth: "28px" }}>
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-grow-1">{item.pergunta}</span>
                    <ChevronDown
                      className="text-gold flex-shrink-0"
                      style={{
                        width: "18px",
                        height: "18px",
                        transform: openFaq === idx ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform 0.2s",
                      }}
                    />
                  </button>
                  {openFaq === idx && (
                    <div className="px-4 pb-4 text-secondary small" style={{ paddingLeft: "calc(28px + 1.5rem)" }}>
                      {item.resposta}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ CTA FINAL ════════════════════════════════════════ */}
      <section className="py-5 bg-forest text-cream border-top border-gold text-center">
        <div className="container py-4" style={{ maxWidth: "760px" }}>
          <div className="rounded-4 bg-navy border border-gold d-flex align-items-center justify-content-center mx-auto mb-4 shadow" style={{ width: "64px", height: "64px" }}>
            <Trophy className="w-8 h-8 text-gold" />
          </div>
          <h2 className="display-6 fw-extrabold text-cream mb-3">
            Sua próxima aprovação começa com uma{" "}
            <span className="text-gold">decisão inteligente.</span>
          </h2>
          <p className="text-cream opacity-85 mb-4">
            Experimente a plataforma gratuitamente por 7 dias e descubra uma forma mais eficiente de se preparar para concursos.
          </p>
          <div className="d-flex flex-column flex-sm-row justify-content-center gap-3">
            <Link href="/register" onClick={handleCtaClick} className="btn btn-gold btn-lg px-5 py-3 rounded-3 shadow d-inline-flex align-items-center gap-2">
              COMEÇAR MEUS 7 DIAS GRÁTIS <ArrowRight className="w-5 h-5" />
            </Link>
            <Link href="/login" className="btn btn-outline-light btn-lg border-gold text-cream px-4 py-3 rounded-3 d-inline-flex align-items-center gap-2">
              <Lock className="w-4 h-4 text-gold" />
              Acessar conta existente
            </Link>
          </div>
          <p className="small text-cream opacity-60 mt-3 mb-0">
            Sem cartão de crédito. Sem cobrança automática. Sem risco.
          </p>
        </div>
      </section>

      {/* ═══ FOOTER ═══════════════════════════════════════════ */}
      <footer className="bg-navy border-top border-gold text-cream py-5 mt-auto">
        <div className="container">
          <div className="row g-4 pb-4 border-bottom border-secondary border-opacity-25">
            <div className="col-12 col-md-5">
              <div className="d-flex align-items-center gap-2 mb-2">
                <BrandLogo size={36} />
                <span className="fw-extrabold fs-5 text-cream">OLIVIO <span className="text-gold">AI</span></span>
              </div>
              <p className="small text-cream opacity-75 mb-0" style={{ maxWidth: "380px" }}>
                Plataforma de estudos inteligente para candidatos a concursos públicos. Organização, prática e revisão em um único lugar.
              </p>
            </div>

            <div className="col-6 col-md-3">
              <h4 className="small fw-extrabold text-uppercase text-gold mb-3">Navegação</h4>
              <ul className="list-unstyled small d-flex flex-column gap-2 mb-0">
                <li><a href="#como-funciona" className="text-cream opacity-75">Como Funciona</a></li>
                <li><a href="#funcionalidades" className="text-cream opacity-75">Funcionalidades</a></li>
                <li><a href="#concursos" className="text-cream opacity-75">Concursos</a></li>
                <li><a href="#planos" className="text-cream opacity-75">Planos</a></li>
                <li><a href="#faq" className="text-cream opacity-75">FAQ</a></li>
              </ul>
            </div>

            <div className="col-6 col-md-4">
              <h4 className="small fw-extrabold text-uppercase text-gold mb-3">Acesso</h4>
              <ul className="list-unstyled small d-flex flex-column gap-2 mb-0">
                <li><Link href="/register" className="text-cream opacity-75">Criar Conta Gratuita</Link></li>
                <li><Link href="/login" className="text-cream opacity-75">Entrar na Plataforma</Link></li>
                <li><Link href="/dashboard" className="text-cream opacity-75">Painel do Estudante</Link></li>
              </ul>
            </div>
          </div>
          <div className="pt-4 d-flex flex-column flex-sm-row align-items-center justify-content-between small text-cream opacity-50">
            <span>© 2026 OLIVIO AI — Todos os direitos reservados.</span>
            <span className="text-gold-light">Estude melhor. Chegue aprovado.</span>
          </div>
        </div>
      </footer>
      <div className="d-md-none position-fixed bottom-0 start-0 end-0 bg-navy border-top border-gold px-3 py-2 shadow-lg olivio-mobile-landing-cta" style={{ zIndex: 1035, paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom, 0px))" }}>
        <Link href="/register" className="btn btn-gold text-navy fw-extrabold w-100 py-2 rounded-3 d-flex align-items-center justify-content-center gap-2 shadow-sm">
          <span>Começar 7 Dias Grátis</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
