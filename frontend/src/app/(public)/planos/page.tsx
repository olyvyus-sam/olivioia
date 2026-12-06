import type { Metadata } from "next";
import { LandingTemplate } from "@/components/marketing/landing-template";
import { PlansShowcase } from "@/components/marketing/plans-showcase";
import { buildLandingMetadata } from "@/lib/landing-seo";
import type { LandingPageConfig } from "@/lib/landing-types";

const PLANOS_CONFIG: LandingPageConfig = {
  slug: "planos",
  canonicalPath: "/planos",
  category: "comercial",
  seo: {
    title: "Planos e Preços — Trimestral, Semestral e Anual com Desconto no PIX",
    description:
      "Compare os planos Trimestral, Semestral e Anual do Olivio AI. Comece com 7 dias grátis sem cartão de crédito e economize até 10% no PIX.",
    keywords: [
      "olivio ai planos",
      "olivio ai preco",
      "quanto custa plataforma concurso ia",
      "assinatura olivio ai",
    ],
  },
  kicker: "Planos e Investimento • Sem surpresas",
  h1: "Planos transparentes para",
  h1Accent: "estudar com estratégia até a posse.",
  subtitle:
    "Compare os planos Trimestral, Semestral e Anual do Olivio AI, veja a economia real no PIX e comece gratuitamente por 7 dias sem cadastrar cartão de crédito.",
  primaryCtaLabel: "Começar 7 dias grátis sem cartão",
  primaryCtaHref: "/register?origem=planos",
  secondaryCtaLabel: "Ver tabela comparativa",
  secondaryCtaHref: "#tabela-planos",
  trustBadges: [
    "7 dias grátis sem cartão de crédito",
    "Até 10% OFF no PIX",
    "Sem cobrança automática no teste",
  ],
  moduleIcon: "desempenho",
  preview: {
    eyebrow: "Resumo rápido dos 3 planos",
    title: "A partir de R$ 33,33/mês equivalente no Plano Anual",
    subtitle: "Planos progressivos: cada nível inclui tudo do anterior mais novos recursos.",
    items: [
      {
        title: "Plano Trimestral — R$ 129,90 (R$ 123,40 no PIX)",
        detail: "1 edital ativo, Questões Comentadas, Caderno de Erros, Flashcards, Vade Mecum e 2 Redações IA/mês.",
        tag: "5% OFF PIX",
      },
      {
        title: "Plano Semestral — R$ 239,90 (R$ 220,71 no PIX)",
        detail: "Tudo do plano trimestral + até 3 editais, Simulados Inteligentes, Raio-X da Banca completo e 8 correções de redação/mês.",
        tag: "Mais escolhido",
      },
      {
        title: "Plano Anual — R$ 399,90 (R$ 359,91 no PIX)",
        detail: "Tudo do plano semestral + editais ilimitados, Correção de Redação e Discursivas ilimitada, Resumos em Áudio e Pausa na Assinatura por até 30 Dias.",
        tag: "Melhor custo-benefício",
      },
    ],
    metrics: [
      { label: "No PIX (Anual)", value: "R$ 0,99/dia", highlight: true },
      { label: "Teste inicial", value: "7 dias grátis" },
      { label: "Cancelamento", value: "Sem multa" },
    ],
  },
  problemsTitle: "Por que o Olivio AI substitui várias ferramentas pagas separadas",
  problemsSubtitle: "Em vez de pagar separado por banco de questões, app de flashcards, corretor de redação e cronograma.",
  problemsSolutions: [
    {
      problema: "Pagar múltiplas assinaturas mensais desconectadas e ainda montar planilhas na mão.",
      solucao: "Edital Verticalizado, Cronograma, Questões, Simulados, Flashcards, Vade Mecum e Redação no mesmo lugar.",
    },
    {
      problema: "Gastar centenas de reais em correções avulsas de redação para concursos.",
      solucao: "O Plano Semestral inclui 8 correções/mês e o Plano Anual libera correções ilimitadas de redação IA.",
    },
    {
      problema: "Assinar sem ter certeza se vai gostar da interface e dos recursos.",
      solucao: "Você testa a plataforma por 7 dias grátis sem cartão antes de contratar qualquer plano.",
    },
  ],
  benefitsTitle: "Garantias e condições transparentes",
  benefits: [
    {
      titulo: "Desconto real no PIX",
      descricao: "5% OFF no Trimestral, 8% OFF no Semestral e 10% OFF no Anual pagando via PIX.",
    },
    {
      titulo: "Evolução progressiva clara",
      descricao: "O Semestral entrega tudo do Trimestral + novos recursos; o Anual entrega tudo do Semestral + acesso ilimitado.",
    },
    {
      titulo: "Acesso imediato após confirmação",
      descricao: "Os recursos do plano escolhido são liberados automaticamente na sua conta.",
    },
    {
      titulo: "Pausa na Assinatura por até 30 Dias",
      descricao: "Fez sua prova e precisa descansar? O Plano Anual inclui 1 pausa na assinatura por até 30 dias.",
    },
    {
      titulo: "Sem letras miúdas no teste grátis",
      descricao: "Não exigimos cartão de crédito para os 7 dias gratuitos — sem renovação surpresa.",
    },
    {
      titulo: "Suporte técnico direto",
      descricao: "Atendimento acessível dentro da própria plataforma para dúvidas técnicas ou comerciais.",
    },
  ],
  stepsTitle: "Como contratar ou começar gratuitamente",
  steps: [
    {
      numero: "01",
      titulo: "Crie sua conta gratuita",
      descricao: "Leva menos de 1 minuto e já libera os 7 dias gratuitos sem cartão.",
    },
    {
      numero: "02",
      titulo: "Explore com o seu edital",
      descricao: "Valide o cronograma, questões, flashcards e simulados na prática.",
    },
    {
      numero: "03",
      titulo: "Ative seu plano pelo painel",
      descricao: "Escolha Trimestral, Semestral ou Anual (com desconto no PIX) quando decidir continuar.",
    },
  ],
  faqs: [
    {
      pergunta: "Quais são as formas de pagamento aceitas?",
      resposta: "Aceitamos pagamento via PIX (com 5%, 8% ou 10% de desconto conforme o plano) e cartão pelo checkout seguro integrado à plataforma.",
    },
    {
      pergunta: "Qual plano tem o melhor custo-benefício?",
      resposta: "O Plano Anual sai por R$ 359,91 no PIX (menos de R$ 1,00 por dia), liberando editais ilimitados, Correção de Redação e Discursivas ilimitada, Resumos em Áudio e Pausa na Assinatura por até 30 Dias.",
    },
    {
      pergunta: "Posso começar pelos 7 dias grátis antes de escolher um plano?",
      resposta: "Sim! Você cria sua conta sem cartão de crédito, testa a plataforma por 7 dias e só escolhe um plano se fizer sentido para sua preparação.",
    },
    {
      pergunta: "Posso fazer upgrade do Trimestral para Semestral ou Anual depois?",
      resposta: "Sim. Você pode evoluir de plano diretamente na área de Assinatura dentro da plataforma.",
    },
  ],
  finalCta: {
    kicker: "Comece sem risco",
    title: "Teste por 7 dias grátis e escolha seu plano com segurança.",
    subtitle: "Crie sua conta sem cartão de crédito em menos de 1 minuto.",
    buttonLabel: "Começar meu teste gratuito",
    buttonHref: "/register?origem=planos-final",
  },
  relatedLinks: [
    { label: "Experimente Grátis", href: "/teste-gratis", description: "Veja tudo que está incluído nos 7 dias gratuitos." },
    { label: "Inteligência Artificial", href: "/inteligencia-artificial", description: "Conheça os diferenciais de IA incluídos na assinatura." },
    { label: "Redação para Concursos", href: "/redacao-para-concursos", description: "Entenda como funciona a correção de 0 a 100 pontos." },
  ],
};

export const metadata: Metadata = buildLandingMetadata(PLANOS_CONFIG);

export default function PlanosPage() {
  return <LandingTemplate config={PLANOS_CONFIG} extraContent={<PlansShowcase />} />;
}
