"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import "./moy-plans-section.css";

interface BenefitItem {
  text: string;
  lead?: boolean;
}

interface PlanCardData {
  id: "trimestral" | "semestral" | "anual";
  name: string;
  badge: string;
  badgeVariant: "std" | "pop" | "anual";
  duration: string;
  subtitle: string;
  refPrice: string;
  pixTotal: string;
  discountPct: string;
  pixMonthlyEq: string;
  benefits: BenefitItem[];
  ctaLabel: string;
  isFeatured?: boolean;
}

const PLANS: PlanCardData[] = [
  {
    id: "trimestral",
    name: "Plano Trimestral",
    badge: "Reta final",
    badgeVariant: "std",
    duration: "3 meses",
    subtitle: "Ideal para focar em 1 prova marcada nos próximos 90 dias.",
    refPrice: "R$ 129,90",
    pixTotal: "R$ 123,40",
    discountPct: "5% OFF no PIX",
    pixMonthlyEq: "R$ 41,13/mês",
    benefits: [
      { text: "1 edital ativo com cronograma e Edital Verticalizado" },
      { text: "Banco de questões comentadas + Caderno de Erros e Flashcards" },
      { text: "Vade Mecum Interativo (leitura e marcação de artigos)" },
      { text: "Simulados cronometrados padrão + resumos em texto e PDF" },
      { text: "Tutor Virtual por texto e Raio-X básico da banca" },
      { text: "2 correções de Redação e Discursivas por mês" },
    ],
    ctaLabel: "Escolher Trimestral (5% OFF)",
  },
  {
    id: "semestral",
    name: "Plano Semestral",
    badge: "Mais escolhido",
    badgeVariant: "pop",
    duration: "6 meses",
    subtitle: "Para virar a chave, dominar a banca e multiplicar seus acertos.",
    refPrice: "R$ 239,90",
    pixTotal: "R$ 220,71",
    discountPct: "8% OFF no PIX",
    pixMonthlyEq: "R$ 36,79/mês",
    benefits: [
      { text: "Tudo do plano Trimestral +", lead: true },
      { text: "Até 3 editais simultâneos com troca rápida de cargo" },
      { text: "Simulados Inteligentes focados nos seus pontos fracos" },
      { text: "Raio-X da Banca e Questões Inéditas (cota ampliada)" },
      { text: "8 correções de Redação e Discursivas por mês" },
      { text: "Mapas Mentais Interativos + Vade Mecum com Flashcards 1-clique" },
      { text: "Tutor Virtual com entrada e leitura por voz" },
    ],
    ctaLabel: "Escolher Semestral (8% OFF)",
  },
  {
    id: "anual",
    name: "Plano Anual",
    badge: "Aprovação total",
    badgeVariant: "anual",
    duration: "12 meses",
    subtitle: "Acesso completo até a posse com o menor equivalente mensal no PIX.",
    refPrice: "R$ 399,90",
    pixTotal: "R$ 359,91",
    discountPct: "10% OFF no PIX",
    pixMonthlyEq: "R$ 29,99/mês",
    isFeatured: true,
    benefits: [
      { text: "Tudo do plano Semestral +", lead: true },
      { text: "Editais e concursos ilimitados o ano inteiro" },
      { text: "Correção de Redação e Discursivas ilimitada no estilo da banca" },
      { text: "Estúdio Completo: Resumos em Áudio, Mapas Mentais e PDF" },
      { text: "Raio-X da Banca completo e Simulados Inteligentes ilimitados" },
      { text: "Previsão de Desempenho e Relatório de Evolução em PDF" },
      { text: "Tutor Virtual com voz e prioridade máxima de resposta" },
      { text: "Pausa na Assinatura por até 30 Dias" },
    ],
    ctaLabel: "Escolher Anual (10% OFF)",
  },
];

interface ComparisonRow {
  feature: string;
  trimestral: string;
  semestral: string;
  anual: string;
  flag?: string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Editais simultâneos",
    trimestral: "1 edital",
    semestral: "Até 3 editais",
    anual: "Ilimitados",
  },
  {
    feature: "Correção de Redação e Discursivas",
    trimestral: "2 / mês",
    semestral: "8 / mês",
    anual: "Ilimitadas",
  },
  {
    feature: "Simulados Inteligentes",
    trimestral: "Padrão",
    semestral: "Incluído",
    anual: "Ilimitados",
  },
  {
    feature: "Raio-X da Banca e Questões Inéditas",
    trimestral: "Raio-X básico",
    semestral: "Cota ampliada",
    anual: "Completo + Prioridade",
  },
  {
    feature: "Resumos em Áudio e Mapas Mentais",
    trimestral: "Apenas texto/PDF",
    semestral: "Mapas Mentais",
    anual: "Áudio + Mapas + PDF",
  },
  {
    feature: "Tutor Virtual",
    trimestral: "Texto",
    semestral: "Texto + Voz",
    anual: "Voz + Prioridade",
  },
  {
    feature: "Previsão de Desempenho",
    trimestral: "Básico (divergência com cartão*)",
    semestral: "Diagnóstico (não destacado no cartão*)",
    anual: "Completo + PDF",
    flag: "Conferência necessária — veja nota abaixo",
  },
  {
    feature: "Pausa na Assinatura por até 30 Dias",
    trimestral: "Indisponível (—)",
    semestral: "Indisponível (—)",
    anual: "Incluída",
  },
];

export function MoyPlansSection({ id = "planos" }: { id?: string }) {
  const [compareOpen, setCompareOpen] = useState<boolean>(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanCardData | null>(null);
  const [textZoomHigh, setTextZoomHigh] = useState<boolean>(false);

  useEffect(() => {
    const checkZoom = () => {
      const rootPx = parseFloat(
        window.getComputedStyle(document.documentElement).fontSize || "16"
      );
      setTextZoomHigh(rootPx >= 22);
    };
    checkZoom();
    window.addEventListener("resize", checkZoom);
    const mo = new MutationObserver(checkZoom);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    return () => {
      window.removeEventListener("resize", checkZoom);
      mo.disconnect();
    };
  }, []);

  return (
    <section
      id={id}
      className="moy-p5-section"
      aria-labelledby="moy-p5-heading"
      data-text-zoom={textZoomHigh ? "high" : "normal"}
    >
      <div className="moy-p5-wrap">
        {/* Cabeçalho da quinta dobra */}
        <header className="moy-p5-header">
          <p className="moy-p5-eyebrow">
            Quinta Dobra · Planos e Assinaturas (Proposta B · Preview Isolado)
          </p>
          <h2 id="moy-p5-heading" className="moy-p5-h2">
            Escolha o ritmo certo para a sua <em>aprovação.</em>
          </h2>
          <p className="moy-p5-lead">
            Compare os três planos completos com total transparência de preço à
            vista no PIX e equivalente mensal. Botões demonstrativos — nenhuma
            cobrança é acionada neste preview.
          </p>
          <div className="moy-p5-conditions">
            <span className="moy-p5-pill">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>7 dias grátis sem cartão</span>
            </span>
            <span className="moy-p5-pill">
              <Sparkles size={16} aria-hidden="true" />
              <span>Desconto PIX válido 1× por CPF via AbacatePay</span>
            </span>
          </div>
        </header>

        {/* Três cartões completos e independentes */}
        <div className="moy-p5-grid" data-testid="p5-plans-grid">
          {PLANS.map((plan) => (
            <article
              key={plan.id}
              className={
                plan.isFeatured
                  ? "moy-p5-card moy-p5-card--anual"
                  : "moy-p5-card"
              }
              data-testid={`p5-card-${plan.id}`}
              aria-labelledby={`p5-title-${plan.id}`}
            >
              <div className="moy-p5-card-head">
                <div className="moy-p5-card-top-row">
                  <span
                    className={
                      plan.badgeVariant === "anual"
                        ? "moy-p5-badge moy-p5-badge--anual"
                        : plan.badgeVariant === "pop"
                          ? "moy-p5-badge moy-p5-badge--pop"
                          : "moy-p5-badge"
                    }
                  >
                    {plan.badge}
                  </span>
                  <span className="moy-p5-duration">{plan.duration}</span>
                </div>
                <h3 id={`p5-title-${plan.id}`} className="moy-p5-plan-name">
                  {plan.name}
                </h3>
                <p className="moy-p5-plan-sub">{plan.subtitle}</p>
              </div>

              <div className="moy-p5-price-block">
                <div className="moy-p5-ref-row">
                  <span className="moy-p5-discount-tag">
                    {plan.discountPct}
                  </span>
                  <span
                    className="moy-p5-ref-price"
                    aria-label={`Preço de referência ${plan.refPrice}`}
                  >
                    {plan.refPrice}
                  </span>
                </div>
                <div>
                  <div
                    className="moy-p5-pix-total"
                    data-testid={`p5-pix-total-${plan.id}`}
                  >
                    {plan.pixTotal}
                  </div>
                  <div className="moy-p5-pix-total-label">
                    Total à vista no PIX ({plan.duration})
                  </div>
                </div>
                <div
                  className="moy-p5-monthly-eq"
                  data-testid={`p5-monthly-eq-${plan.id}`}
                >
                  Equivalente a {plan.pixMonthlyEq} no PIX
                </div>
                <p className="moy-p5-pix-rule">
                  *Desconto PIX válido 1× por CPF via AbacatePay.
                </p>
              </div>

              <ul
                className="moy-p5-benefits"
                aria-label={`Vantagens incluídas no ${plan.name}`}
              >
                {plan.benefits.map((b, idx) => (
                  <li
                    key={idx}
                    className={
                      b.lead
                        ? "moy-p5-benefit-item moy-p5-benefit-item--lead"
                        : "moy-p5-benefit-item"
                    }
                  >
                    <CheckCircle2
                      size={16}
                      aria-hidden="true"
                      className="moy-p5-benefit-icon"
                    />
                    <span>{b.text}</span>
                  </li>
                ))}
              </ul>

              <div className="moy-p5-cta-wrap">
                <button
                  type="button"
                  className={
                    plan.isFeatured
                      ? "moy-p5-cta moy-p5-cta--anual"
                      : "moy-p5-cta"
                  }
                  data-testid={`p5-cta-${plan.id}`}
                  onClick={() => setSelectedPlan(plan)}
                >
                  <span>{plan.ctaLabel}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>

        {/* Feedback demonstrativo (zero cobrança real) */}
        {selectedPlan && (
          <div
            className="moy-p5-demo-feedback"
            role="status"
            aria-live="polite"
            data-testid="p5-demo-feedback"
          >
            <span>
              <Info
                size={17}
                aria-hidden="true"
                style={{
                  display: "inline",
                  verticalAlign: "text-bottom",
                  marginRight: 8,
                }}
              />
              <strong>Demonstração de preview:</strong> você selecionou o{" "}
              <strong>
                {selectedPlan.name} ({selectedPlan.duration})
              </strong>{" "}
              — {selectedPlan.pixTotal} à vista no PIX ({selectedPlan.pixMonthlyEq}{" "}
              equivalente). Nenhuma cobrança foi acionada.
            </span>
            <button
              type="button"
              className="moy-p5-compare-toggle"
              onClick={() => setSelectedPlan(null)}
            >
              Fechar aviso
            </button>
          </div>
        )}

        {/* Comparativo expandido (apoio opcional à decisão) */}
        <div className="moy-p5-compare-box">
          <button
            type="button"
            className="moy-p5-compare-toggle"
            data-testid="p5-compare-toggle"
            aria-expanded={compareOpen}
            aria-controls="moy-p5-compare-table"
            onClick={() => setCompareOpen((v) => !v)}
          >
            {compareOpen ? (
              <ChevronUp size={17} aria-hidden="true" />
            ) : (
              <ChevronDown size={17} aria-hidden="true" />
            )}
            <span>
              {compareOpen
                ? "Recolher comparativo completo de recursos"
                : "Ver comparativo completo de recursos"}
            </span>
          </button>

          {compareOpen && (
            <div
              id="moy-p5-compare-table"
              className="moy-p5-table-wrap"
              data-testid="p5-compare-table"
            >
              <table className="moy-p5-table">
                <thead>
                  <tr>
                    <th scope="col">Recurso</th>
                    <th scope="col">Trimestral</th>
                    <th scope="col">Semestral</th>
                    <th scope="col">Anual</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <td>
                        <strong>{row.feature}</strong>
                        {row.flag && (
                          <div>
                            <span className="moy-p5-flag">{row.flag}</span>
                          </div>
                        )}
                      </td>
                      <td>{row.trimestral}</td>
                      <td>{row.semestral}</td>
                      <td>
                        <strong>{row.anual}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Sinalização transparente de divergência cartão × tabela em olivio.com.br */}
        <aside
          className="moy-p5-audit-box"
          aria-label="Notas de conferência comercial"
          data-testid="p5-audit-box"
        >
          <p className="moy-p5-audit-title">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>Itens sinalizados para conferência comercial (olivio.com.br)</span>
          </p>
          <ul className="moy-p5-audit-list">
            <li>
              <strong>*Previsão de Desempenho (divergência cartão × tabela):</strong>{" "}
              o cartão do Plano Trimestral em <code>olivio.com.br</code> lista
              &ldquo;Previsão de Desempenho&rdquo; como item <em>excluído</em>,
              mas o Comparativo Completo exibe <strong>&ldquo;Básico&rdquo;</strong>{" "}
              no Trimestral e <strong>&ldquo;Diagnóstico&rdquo;</strong> no
              Semestral (sem destaque no cartão Semestral). Por isso, este item
              não foi apresentado como vantagem confirmada no Trimestral nem no
              Semestral até confirmação oficial.
            </li>
            <li>
              <strong>Equivalente mensal no PIX:</strong> valores exibidos com
              base no total à vista no PIX dividido pela duração do plano (
              <code>R$ 123,40 ÷ 3 = R$ 41,13</code> ·{" "}
              <code>R$ 220,71 ÷ 6 = R$ 36,79</code> ·{" "}
              <code>R$ 359,91 ÷ 12 = R$ 29,99</code>).
            </li>
          </ul>
        </aside>
      </div>
    </section>
  );
}
