"use client";

import React, { useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, FileText, Layers } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MoyBadge, MoyCard, MoyList } from "@/components/moy/data-display/moy-data-display";
import { MoyFileUpload } from "@/components/moy/forms/moy-forms";
import {
  MoyDocumentPendingCard,
  MoyDocumentTrustCard,
  MoyEvolutionCard,
  MoyStartStudiesCard,
} from "@/components/moy/experience/moy-experience";

/**
 * MOY — Três Composições Demonstrativas Integradas (Seção 25)
 * Dados 100% sintéticos claramente identificados.
 * Não substitui landing page definitiva (06-E) nem dashboard definitivo (06-I).
 */

export function MoyDemoCompositionInstitutional({
  onFeedback,
}: {
  onFeedback: (msg: string) => void;
}) {
  return (
    <section id="composicao-institucional" aria-labelledby="comp-a-title" className="scroll-mt-24">
      <MoyCard elevated className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--moy-ivory-100)] px-5 py-3">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--moy-navy)]">
            Composição A — Experiência Institucional
          </span>
          <MoyBadge tone="neutral">Demonstração visual · Dados sintéticos</MoyBadge>
        </div>
        <div className="grid grid-cols-1 gap-8 bg-[var(--moy-navy)] p-6 text-[var(--moy-ivory)] sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <MoyLogo variant="lockup-official" size="md" />
            <h3
              id="comp-a-title"
              className="text-2xl font-extrabold leading-tight text-white moy-font-display sm:text-4xl"
            >
              Supere o ontem. Conquiste o amanhã.
            </h3>
            <p className="max-w-xl text-base text-[var(--moy-ivory-200)]">
              A inteligência da sua aprovação. Transforme o edital oficial do seu concurso em uma
              rotina clara, verificada e adaptada ao seu ritmo real de aprendizagem.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <MoyButton
                variant="accent"
                size="lg"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => onFeedback("Ação demonstrativa: fluxo de criação de conta (Etapa 06-G).")}
              >
                Começar minha preparação
              </MoyButton>
              <MoyButton
                variant="secondary"
                size="lg"
                onClick={() => onFeedback("Ação demonstrativa: visualização de como a conferência de editais funciona.")}
              >
                Ver como funciona
              </MoyButton>
            </div>
          </div>
          <div className="space-y-3 rounded-[var(--radius-md)] border border-white/15 bg-white/5 p-5 lg:col-span-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--moy-orange)]">
              Benefício demonstrativo
            </div>
            <div className="text-lg font-bold text-white">
              Segurança documental do início ao fim
            </div>
            <p className="text-sm text-[var(--moy-ivory-200)]">
              Cada disciplina e tópico do seu plano vem diretamente do documento oficial do seu
              cargo — sem conteúdos inventados e sem ruído.
            </p>
            <div className="flex items-center gap-2 pt-2 text-xs font-semibold text-[var(--moy-ivory)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--moy-orange)]" aria-hidden="true" />
              <span>Seu sonho merece um futuro.</span>
            </div>
          </div>
        </div>
      </MoyCard>
    </section>
  );
}

export function MoyDemoCompositionSubscriber({
  onFeedback,
}: {
  onFeedback: (msg: string) => void;
}) {
  return (
    <section id="composicao-assinante" aria-labelledby="comp-b-title" className="scroll-mt-24">
      <MoyCard elevated className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--moy-ivory-100)] px-5 py-3">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--moy-navy)]">
            Composição B — Experiência do Assinante
          </span>
          <MoyBadge tone="neutral">Demonstração visual · Dados sintéticos</MoyBadge>
        </div>
        <div className="space-y-6 bg-[var(--moy-ivory)] p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--moy-orange-700)]">
                Boa noite, Estudante Exemplo
              </p>
              <h3 id="comp-b-title" className="text-2xl font-bold text-[var(--moy-navy)] moy-font-display">
                Seu foco de hoje está pronto
              </h3>
            </div>
            <MoyBadge tone="navy">Concurso Demonstrativo · Analista Administrativo</MoyBadge>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <MoyStartStudiesCard
                discipline="Direito Administrativo"
                activityTitle="Atos Administrativos: atributos e invalidação"
                estimatedMinutes={35}
                goal="Revisar o resumo orientado pelo edital e resolver 10 questões comentadas deste tópico."
                onStart={() => onFeedback("Sessão demonstrativa iniciada localmente (nenhum dado enviado ao backend).")}
              />
            </div>
            <div className="lg:col-span-5">
              <MoyEvolutionCard
                weeklyPercent={68}
                streakDays={6}
                completedTopics={14}
                totalTopics={24}
                goalLabel="Meta semanal de estudos"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-7">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--moy-navy)]">
                <CalendarDays className="h-4 w-4 text-[var(--moy-orange-700)]" aria-hidden="true" />
                Cronograma resumido de hoje
              </div>
              <MoyList
                items={[
                  { id: "c1", title: "Direito Administrativo — Atos Administrativos", subtitle: "Leitura + 10 questões", meta: "35 min" },
                  { id: "c2", title: "Língua Portuguesa — Concordância Verbal", subtitle: "Revisão em flashcards", meta: "20 min" },
                  { id: "c3", title: "Raciocínio Lógico — Equivalências", subtitle: "Caderno de revisão", meta: "25 min" },
                ]}
              />
            </div>
            <div className="space-y-2 lg:col-span-5">
              <div className="text-sm font-bold text-[var(--moy-navy)]">Acesso rápido às ferramentas</div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                <MoyButton
                  variant="secondary"
                  leftIcon={<BookOpen className="h-4 w-4" />}
                  onClick={() => onFeedback("Atalho demonstrativo: Resumos oficiais.")}
                >
                  Abrir Resumos
                </MoyButton>
                <MoyButton
                  variant="secondary"
                  leftIcon={<Layers className="h-4 w-4" />}
                  onClick={() => onFeedback("Atalho demonstrativo: Flashcards de revisão.")}
                >
                  Praticar Flashcards
                </MoyButton>
              </div>
            </div>
          </div>
        </div>
      </MoyCard>
    </section>
  );
}

export function MoyDemoCompositionDocumentary({
  onFeedback,
}: {
  onFeedback: (msg: string) => void;
}) {
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);
  const validated = Boolean(uploadedFile);

  return (
    <section id="composicao-documental" aria-labelledby="comp-c-title" className="scroll-mt-24">
      <MoyCard elevated className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--moy-ivory-100)] px-5 py-3">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--moy-navy)]">
            Composição C — Experiência Documental (Fail-Closed + Validação Simulada)
          </span>
          <MoyBadge tone={validated ? "success" : "warning"}>
            {validated ? "Simulação: Validado" : "Simulação: Complemento pendente"}
          </MoyBadge>
        </div>

        <div className="space-y-5 bg-[var(--moy-ivory)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="comp-c-title" className="text-xl font-bold text-[var(--moy-navy)] moy-font-display">
                Conferência oficial do edital (exemplo sintético)
              </h3>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Demonstra a comunicação humana quando o edital remete o programa da prova para um anexo separado.
              </p>
            </div>
            {validated ? (
              <MoyButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setUploadedFile(null);
                  onFeedback("Estado documental reiniciado para pendência simulada.");
                }}
              >
                Reiniciar simulação
              </MoyButton>
            ) : (
              <MoyButton
                variant="accent"
                size="sm"
                leftIcon={<FileText className="h-4 w-4" />}
                onClick={() => {
                  setUploadedFile("anexo_conteudo_programatico_simulado.pdf");
                  onFeedback("Anexo simulado enviado: estado atualizado para Conferido (local).");
                }}
              >
                Simular envio do anexo
              </MoyButton>
            )}
          </div>

          {!validated ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <MoyDocumentPendingCard
                  foundSummary="Edital Principal 01/2026 recebido; cargo Analista de Gestão Pública identificado com sucesso."
                  missingSummary="Encontramos seu cargo, mas o edital informa que o conteúdo da prova está em outro documento."
                  whyNeeded="Só montamos seu cronograma e seus materiais com base no programa oficial para evitar que você estude assuntos fora da prova."
                  lockedTools={["Cronograma por tópicos", "Flashcards oficiais", "Resumos direcionados"]}
                  howToResolve="Envie o anexo com o conteúdo programático oficial abaixo para liberarmos suas ferramentas com segurança."
                  officialSourceLabel="Consultar aviso oficial (exemplo)"
                  onUploadClick={() => {
                    setUploadedFile("anexo_conteudo_programatico_simulado.pdf");
                    onFeedback("Anexo simulado recebido e validado localmente.");
                  }}
                  onSourceClick={() =>
                    onFeedback("Referência demonstrativa: nenhuma requisição externa é realizada no preview.")
                  }
                />
              </div>
              <div className="lg:col-span-5">
                <MoyCard>
                  <MoyFileUpload
                    label="Anexo com conteúdo programático (PDF)"
                    selectedFileName={uploadedFile}
                    onSelectFile={(name) => {
                      setUploadedFile(name);
                      onFeedback(`Arquivo simulado "${name}" validado localmente.`);
                    }}
                  />
                </MoyCard>
              </div>
            </div>
          ) : (
            <MoyDocumentTrustCard
              documentName={`Edital Principal 01/2026 + ${uploadedFile}`}
              sourceInstitution="Instituição Demonstrativa (Dados Sintéticos)"
              versionLabel="Versão 2 (com anexo)"
              updatedAt="Validado agora (simulação)"
              roleName="Analista de Gestão Pública"
              confirmedItems={[
                "Cargo e requisitos confirmados no edital principal",
                "Conteúdo programático completo vinculado ao cargo",
                "Cronograma, flashcards e resumos liberados",
              ]}
              pendingItems={[]}
            />
          )}
        </div>
      </MoyCard>
    </section>
  );
}
