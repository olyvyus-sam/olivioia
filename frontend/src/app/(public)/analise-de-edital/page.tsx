import type { Metadata } from "next";
import { LandingTemplate } from "@/components/marketing/landing-template";
import { buildLandingMetadata } from "@/lib/landing-seo";
import type { LandingPageConfig } from "@/lib/landing-types";

const ANALISE_EDITAL_CONFIG: LandingPageConfig = {
  slug: "analise-de-edital",
  canonicalPath: "/analise-de-edital",
  category: "ferramenta",
  breadcrumbParent: { label: "Ferramentas", href: "/#ecossistema" },
  seo: {
    title: "Análise de Edital com IA e Edital Verticalizado Automático",
    description:
      "Envie o PDF do seu edital e gere em minutos o Edital Verticalizado, pesos por disciplina, cronograma adaptativo e plano de questões no perfil da banca.",
    keywords: [
      "analise de edital com ia",
      "edital verticalizado automatico",
      "ler edital de concurso com ia",
      "verticalizar edital pdf",
    ],
  },
  kicker: "Análise de Edital com IA • Do PDF ao Plano",
  h1: "Transforme qualquer edital em PDF em um",
  h1Accent: "plano de estudos verticalizado em minutos.",
  subtitle:
    "Pare de perder dias copiando conteúdo programático em planilhas. O Olivio AI lê seu edital, separa disciplinas e tópicos, identifica pesos e integra tudo ao seu cronograma, Vade Mecum e questões.",
  primaryCtaLabel: "Analisar meu edital grátis (7 dias)",
  primaryCtaHref: "/register?origem=analise_edital",
  secondaryCtaLabel: "Ver planos e preços",
  secondaryCtaHref: "/planos",
  trustBadges: [
    "Compatível com qualquer edital em PDF",
    "7 dias grátis sem cartão de crédito",
    "Integração direta com questões e cronograma",
  ],
  moduleIcon: "cronograma",
  preview: {
    eyebrow: "Como funciona a Análise de Edital",
    title: "Do PDF bruto ao mapa completo da prova",
    subtitle: "Organização automática pronta para execução diária.",
    items: [
      { title: "1. Leitura Estruturada do PDF", detail: "Extrai disciplinas, conteúdo programático e informações do cargo.", tag: "Automático" },
      { title: "2. Edital Verticalizado Interativo", detail: "Cada tópico vira um item rastreável de teoria, revisão e questões.", tag: "Verticalizado" },
      { title: "3. Cronograma e Raio-X da Banca", detail: "Distribui metas semanais conforme seu tempo disponível e banca.", tag: "Adaptativo" },
    ],
    metrics: [
      { label: "Entrada", value: "PDF oficial", highlight: true },
      { label: "Saída", value: "Edital + Plano" },
      { label: "Teste", value: "7 dias grátis" },
    ],
  },
  problemsTitle: "Por que montar planilhas manuais trava sua preparação",
  problemsSubtitle: "Candidatos perdem a primeira semana inteira pós-edital apenas organizando o que estudar.",
  problemsSolutions: [
    {
      problema: "Editais extensos com dezenas de páginas e conteúdo programático corrido.",
      solucao: "Verticalização automática em tópicos claros por disciplina para acompanhamento real.",
    },
    {
      problema: "Dificuldade para saber quanto tempo dedicar a cada matéria até a prova.",
      solucao: "Cronograma adaptativo que equilibra peso das disciplinas e suas horas livres.",
    },
    {
      problema: "Planilha desconectada do banco de questões e revisões.",
      solucao: "Cada tópico do edital conecta-se diretamente a questões comentadas, Flashcards e Vade Mecum.",
    },
  ],
  benefitsTitle: "O que você ganha ao analisar seu edital no Olivio AI",
  benefits: [
    { titulo: "Velocidade pós-edital", descricao: "Comece a estudar no mesmo dia em que o edital é publicado." },
    { titulo: "Visão clara de progresso", descricao: "Acompanhe percentual concluído por disciplina e por tópico." },
    { titulo: "Foco na banca certa", descricao: "Combine a estrutura do edital com o perfil de cobrança da organizadora." },
    { titulo: "Zero retrabalho", descricao: "Atualize disponibilidade ou troque de concurso sem refazer planilhas." },
  ],
  stepsTitle: "Como funciona na prática",
  steps: [
    { numero: "01", titulo: "Envie o PDF do edital", descricao: "Faça upload do edital oficial ou selecione um concurso disponível no catálogo." },
    { numero: "02", titulo: "Revise seu Edital Verticalizado", descricao: "Visualize disciplinas e tópicos organizados de forma limpa e rastreável." },
    { numero: "03", titulo: "Execute seu ciclo diário", descricao: "Estude com cronograma, questões comentadas, Vade Mecum e revisões integradas." },
  ],
  faqs: [
    {
      pergunta: "Funciona para editais de prefeituras, tribunais, polícias e concursos federais?",
      resposta: "Sim. Você pode enviar o PDF de qualquer edital público brasileiro ou escolher concursos já disponíveis na plataforma.",
    },
    {
      pergunta: "Preciso cadastrar cartão de crédito para testar a análise de edital?",
      resposta: "Não. O Olivio AI oferece 7 dias gratuitos sem cartão de crédito e sem cobrança automática.",
    },
    {
      pergunta: "O Edital Verticalizado se conecta com as questões e o cronograma?",
      resposta: "Sim. Os tópicos extraídos alimentam seu cronograma, suas baterias de questões comentadas e seu painel de desempenho.",
    },
  ],
  finalCta: {
    kicker: "Comece hoje sem cartão",
    title: "Pronto para verticalizar seu edital em minutos?",
    subtitle: "Envie o PDF do seu concurso e comece gratuitamente por 7 dias sem cartão de crédito.",
    buttonLabel: "Começar 7 dias grátis agora",
    buttonHref: "/register?origem=analise_edital_final",
  },
  relatedLinks: [
    { label: "Plano de Estudos Adaptativo", href: "/plano-de-estudos", description: "Organize sua rotina semanal automaticamente." },
    { label: "Hub de Bancas Examinadoras", href: "/bancas", description: "Veja estratégias por banca examinadora." },
    { label: "Guia: Como Analisar um Edital", href: "/guias/como-analisar-edital-concurso-publico", description: "Passo a passo editorial completo." },
  ],
};

export const metadata: Metadata = buildLandingMetadata(ANALISE_EDITAL_CONFIG);

export default function AnaliseDeEditalPage() {
  return <LandingTemplate config={ANALISE_EDITAL_CONFIG} />;
}
