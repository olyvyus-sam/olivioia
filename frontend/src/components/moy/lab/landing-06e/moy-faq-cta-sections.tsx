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
    id: "faq-o-que-e",
    question: "O que é a MOY?",
    answer:
      "A MOY é uma plataforma brasileira de inteligência estratégica para preparação em concursos públicos. A partir do PDF do seu edital, organiza Edital Verticalizado, cronograma adaptativo, Raio-X da Banca e Questões Inéditas, Simulados Inteligentes, Caderno de Erros, Flashcards, Vade Mecum interativo, Resumos em Áudio e Correção de Redação e Discursivas.",
  },
  {
    id: "faq-diferenciais",
    question: "Quais são os diferenciais da MOY?",
    answer:
      "Em vez de oferecer apenas um banco genérico de questões ou aulas gravadas, a MOY unifica todo o ciclo de estudo orientado pelo seu edital e pela sua banca: análise de edital, questões sem repetição com comentário fundamentado, revisão inteligente, Vade Mecum interativo, Resumos em Áudio e Correção de Redação e Discursivas por critérios da banca.",
  },
  {
    id: "faq-cartao",
    question: "Preciso cadastrar cartão de crédito para o teste gratuito de 7 dias?",
    answer:
      "A conta elegível recebe 7 dias de acesso gratuito após o cadastro, sem cartão de crédito ou dados de pagamento. A elegibilidade é limitada a uma concessão por CPF.",
  },
  {
    id: "faq-fim-teste",
    question: "O que acontece quando os 7 dias gratuitos terminam?",
    answer:
      "Ao fim dos 7 dias, o acesso de teste expira sem cobrança automática. Seu histórico e progresso permanecem associados à conta; para continuar com acesso pago, você precisa escolher um plano e aceitar o contrato.",
  },
  {
    id: "faq-concursos",
    question: "Para quais concursos públicos a MOY funciona?",
    answer:
      "A MOY processa editais em PDF legíveis e compatíveis. PDFs digitalizados, protegidos, corrompidos ou em formatos incompatíveis podem exigir tratamento adicional ou não ser processados; a plataforma informa quando não consegue validar o conteúdo.",
  },
  {
    id: "faq-fontes",
    question: "O Tutor Virtual inventa respostas fora do conteúdo?",
    answer:
      "Não. O Tutor Virtual responde com base nos materiais enviados, no conteúdo programático do edital e na legislação aplicável, sinalizando claramente quando algo não consta na fonte.",
  },
  {
    id: "faq-pagamento",
    question: "Como funcionam os descontos no PIX e as formas de pagamento?",
    answer:
      "As assinaturas ainda não estão disponíveis e serão liberadas no lançamento comercial da MOY, sem data anunciada nesta fase. As condições previstas para a abertura comercial são PIX com descontos progressivos (5% no Trimestral, 8% no Semestral e 10% no Anual — válido 1× por CPF) e checkout seguro via AbacatePay.",
    pendingNote:
      "A confirmar para a MOY: habilitação do cartão de crédito/parcelamento e aprovação dos documentos comerciais (Termos, Privacidade e Política de Cancelamento e Reembolso em rascunho).",
  },
  {
    id: "faq-celular",
    question: "Posso estudar pelo celular, tablet e computador?",
    answer:
      "Confirmado: a plataforma é totalmente responsiva e funciona diretamente no navegador em qualquer dispositivo.",
    pendingNote:
      "A confirmar para a MOY: a referência histórica (Moy IA) cita instalação como aplicativo (PWA); a disponibilidade do modo aplicativo no lançamento ainda precisa de confirmação.",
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
            Perguntas Frequentes
          </p>
          <h2 id="moy-faq-heading" className="moy-faq-h2">
            Perguntas frequentes sobre a MOY
          </h2>
          <p className="moy-faq-lead">
            Encontre respostas sobre a experiência gratuita e os recursos da MOY.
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
          Sua preparação começa agora
        </p>
        <h2 id="moy-cta-final-heading" className="moy-cta-final-h2">
          Comece sua preparação com <em>7 dias grátis.</em>
        </h2>
        <p className="moy-cta-final-lead">
          Crie sua conta sem informar cartão. O teste não gera cobrança automática ao terminar.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", alignItems: "center" }}>
          <a
            href="/register?trial=7d"
            className="moy-cta-final-btn"
            style={{ textDecoration: "none" }}
            data-testid="e-final-cta-btn"
          >
            <span>Começar meu teste grátis</span>
            <ArrowRight size={19} aria-hidden="true" />
          </a>
          <a
            href="/login"
            className="moy-cta-final-btn"
            style={{
              textDecoration: "none",
              background: "transparent",
              color: "#f4f1e8",
              border: "1.5px solid rgba(244, 241, 232, 0.55)",
            }}
            data-testid="e-final-cta-contact-btn"
          >
            <span>Já tenho conta</span>
          </a>
        </div>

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
