"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import "./moy-faq-cta-sections.css";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  pendingNote?: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-cartao",
    question: "Preciso cadastrar cartão de crédito para o teste gratuito de 7 dias?",
    answer:
      "Não. O teste gratuito de 7 dias não exige cartão de crédito nem dados de pagamento. Você cria sua conta, testa a plataforma e decide depois se deseja assinar.",
  },
  {
    id: "faq-fim-teste",
    question: "O que acontece quando os 7 dias gratuitos terminam?",
    answer:
      "Não há cobrança automática. Seu histórico, materiais e progresso permanecem preservados para quando você escolher um plano.",
  },
  {
    id: "faq-pagamento",
    question: "Como funcionam os descontos no PIX e as formas de pagamento?",
    answer:
      "Aceitamos PIX com descontos progressivos (5% no Trimestral, 8% no Semestral e 10% no Anual — válido 1× por CPF) e Cartão de Crédito com checkout seguro via AbacatePay.",
    pendingNote:
      "Pendente de confirmação comercial: política final de parcelamento no cartão, renovação e reembolso/cancelamento.",
  },
  {
    id: "faq-celular",
    question: "Posso estudar pelo celular, tablet e computador?",
    answer:
      "Sim. A plataforma é responsiva e funciona diretamente no navegador em qualquer dispositivo.",
    pendingNote:
      "Nota de conferência: a referência da Olivio AI cita instalação como aplicativo (PWA); confirmar se o PWA estará ativo no lançamento da MOY.",
  },
  {
    id: "faq-concursos",
    question: "Para quais concursos públicos a plataforma funciona?",
    answer:
      "Para qualquer concurso público que possua edital em PDF. Basta enviar o edital para estruturar disciplinas, tópicos, cronograma e questões conforme o cargo.",
  },
  {
    id: "faq-fontes",
    question: "O Tutor Virtual inventa respostas fora do conteúdo?",
    answer:
      "Não. O Tutor Virtual responde com base nos materiais enviados, no conteúdo programático do edital e na legislação aplicável, sinalizando claramente quando algo não consta na fonte.",
  },
];

export function MoyFaqSection({ id = "faq" }: { id?: string }) {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const toggleItem = (itemId: string) => {
    setOpenId((prev) => (prev === itemId ? null : itemId));
  };

  return (
    <section
      id={id}
      className="moy-faq-section"
      aria-labelledby="moy-faq-heading"
    >
      <div className="moy-faq-wrap">
        <header className="moy-faq-head">
          <p className="moy-faq-eyebrow">
            Seção 6 (Etapa 06-E) · Perguntas Frequentes
          </p>
          <h2 id="moy-faq-heading" className="moy-faq-h2">
            Dúvidas comuns antes de começar seus 7 dias grátis
          </h2>
          <p className="moy-faq-lead">
            Respostas diretas sobre o teste sem cartão, pagamento via PIX e
            acesso em qualquer tela — baseadas no FAQ oficial da Olivio AI.
          </p>
        </header>

        <div className="moy-faq-list" data-testid="e-faq-list">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className="moy-faq-item"
                data-open={isOpen ? "true" : "false"}
                data-testid={`e-faq-item-${item.id}`}
              >
                <button
                  type="button"
                  id={`${item.id}-btn`}
                  className="moy-faq-trigger"
                  data-testid={`e-faq-trigger-${item.id}`}
                  aria-expanded={isOpen}
                  aria-controls={`${item.id}-panel`}
                  onClick={() => toggleItem(item.id)}
                >
                  <span>{item.question}</span>
                  {isOpen ? (
                    <ChevronUp
                      size={20}
                      aria-hidden="true"
                      className="moy-faq-chevron"
                    />
                  ) : (
                    <ChevronDown
                      size={20}
                      aria-hidden="true"
                      className="moy-faq-chevron"
                    />
                  )}
                </button>

                {isOpen && (
                  <div
                    id={`${item.id}-panel`}
                    role="region"
                    aria-labelledby={`${item.id}-btn`}
                    className="moy-faq-panel"
                    data-testid={`e-faq-panel-${item.id}`}
                  >
                    <p className="moy-faq-answer">{item.answer}</p>
                    {item.pendingNote && (
                      <p className="moy-faq-pending-note">{item.pendingNote}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function MoyFinalCtaSection({ id = "teste-gratis" }: { id?: string }) {
  const [clicked, setClicked] = useState<boolean>(false);

  return (
    <section
      id={id}
      className="moy-cta-final-section"
      aria-labelledby="moy-cta-final-heading"
    >
      <div className="moy-cta-final-wrap">
        <p className="moy-cta-final-eyebrow">
          Seção 7 (Etapa 06-E) · Chamada Final
        </p>
        <h2 id="moy-cta-final-heading" className="moy-cta-final-h2">
          Comece hoje com <em>7 dias grátis sem cartão.</em>
        </h2>
        <p className="moy-cta-final-lead">
          Teste a MOY no seu ritmo, explore seu plano diário e só decida por um
          plano quando tiver certeza. Sem cobrança automática ao final do teste.
        </p>

        <button
          type="button"
          className="moy-cta-final-btn"
          data-testid="e-final-cta-btn"
          onClick={() => setClicked(true)}
        >
          <span>Começar 7 dias grátis sem cartão</span>
          <ArrowRight size={19} aria-hidden="true" />
        </button>

        <div className="moy-cta-final-trust">
          <span>
            <ShieldCheck size={16} aria-hidden="true" />
            Sem cobrança automática
          </span>
          <span>
            <Smartphone size={16} aria-hidden="true" />
            Celular, tablet e computador
          </span>
        </div>

        {clicked && (
          <div
            className="moy-cta-final-demo-msg"
            role="status"
            aria-live="polite"
            data-testid="e-final-cta-demo-msg"
          >
            <Info
              size={17}
              aria-hidden="true"
              style={{
                display: "inline",
                verticalAlign: "text-bottom",
                marginRight: 8,
              }}
            />
            <strong>Ação demonstrativa do laboratório:</strong> nenhum cadastro
            ou cobrança real foi acionado neste preview. A conexão ao fluxo de
            autenticação será realizada na etapa <strong>06-G</strong>.
          </div>
        )}
      </div>
    </section>
  );
}
