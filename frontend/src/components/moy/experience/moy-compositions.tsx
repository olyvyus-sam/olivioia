"use client";

import React, { useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Layers } from "lucide-react";
import { MoyLogo } from "@/components/moy/brand/moy-brand";
import { MoyButton } from "@/components/moy/ui/moy-actions";
import { MoyBadge, MoyCard, MoyChip, MoyList } from "@/components/moy/data-display/moy-data-display";
import { MoyAlert, MoyStateView } from "@/components/moy/feedback/moy-feedback";
import { MoyFileUpload } from "@/components/moy/forms/moy-forms";
import {
  MoyDocumentPendingCard,
  MoyDocumentTrustCard,
  MoyEvolutionCard,
  MoyStartStudiesCard,
} from "@/components/moy/experience/moy-experience";

/**
 * MOY — Três Composições Demonstrativas Integradas (Seção 25 + NC-02)
 * Dados 100% sintéticos claramente identificados.
 * Composição C utiliza máquina de estados explícita (10 estados independentes):
 * selecionar um arquivo NUNCA implica validação automática; o backend permanece
 * como autoridade sobre validação definitiva.
 */

export type DocumentaryDemoState =
  | "no_file"
  | "file_selected"
  | "received"
  | "processing"
  | "invalid"
  | "incompatible"
  | "unreadable"
  | "partially_validated"
  | "complement_needed"
  | "validated";

export const DOCUMENTARY_DEMO_STATE_LABELS: Record<
  DocumentaryDemoState,
  { label: string; tone: "neutral" | "info" | "warning" | "danger" | "success" }
> = {
  no_file: { label: "Sem arquivo", tone: "neutral" },
  file_selected: { label: "Arquivo selecionado", tone: "info" },
  received: { label: "Arquivo recebido", tone: "info" },
  processing: { label: "Processando", tone: "info" },
  invalid: { label: "Documento inválido", tone: "danger" },
  incompatible: { label: "Documento incompatível", tone: "danger" },
  unreadable: { label: "Documento ilegível", tone: "warning" },
  partially_validated: { label: "Parcialmente validado", tone: "warning" },
  complement_needed: { label: "Complemento necessário", tone: "warning" },
  validated: { label: "Documento validado", tone: "success" },
};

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
        <div
          data-surface="dark"
          className="grid grid-cols-1 gap-8 bg-[var(--moy-navy)] p-6 text-[var(--moy-ivory)] sm:p-10 lg:grid-cols-12 lg:items-center"
        >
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
                data-surface="orange"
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
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [docState, setDocState] = useState<DocumentaryDemoState>("complement_needed");

  const stateMeta = DOCUMENTARY_DEMO_STATE_LABELS[docState];

  const handleSelectFile = (name: string) => {
    setSelectedFile(name);
    setUploadError(null);
    // NC-02: Selecionar arquivo NUNCA valida automaticamente
    setDocState("file_selected");
    onFeedback(`Arquivo "${name}" selecionado localmente (aguardando envio simulado).`);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setUploadError(null);
    setDocState("no_file");
    onFeedback("Arquivo removido da fila local.");
  };

  const handleReset = () => {
    setSelectedFile(null);
    setUploadError(null);
    setDocState("complement_needed");
    onFeedback("Demonstração documental reiniciada.");
  };

  return (
    <section
      id="composicao-documental"
      aria-labelledby="comp-c-title"
      data-doc-state={docState}
      className="scroll-mt-24"
    >
      <MoyCard elevated className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--moy-ivory-100)] px-5 py-3">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--moy-navy)]">
            Composição C — Experiência Documental (10 Estados Explícitos · Simulação Local)
          </span>
          <MoyBadge tone={stateMeta.tone} className="doc-state-badge">
            Estado: {stateMeta.label}
          </MoyBadge>
        </div>

        <div className="space-y-5 bg-[var(--moy-ivory)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="comp-c-title" className="text-xl font-bold text-[var(--moy-navy)] moy-font-display">
                Jornada documental controlada (autoridade definitiva permanece no backend)
              </h3>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Selecionar um arquivo apenas prepara o envio. Use os controles locais abaixo para simular
                recebimento, processamento, falhas negativas e validação simulada.
              </p>
            </div>
            <MoyButton variant="secondary" size="sm" onClick={handleReset}>
              Reiniciar demonstração
            </MoyButton>
          </div>

          {/* Seletor explícito dos 10 estados demonstrativos (NC-02) */}
          <div
            className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-white p-4"
            role="group"
            aria-label="Simulador local de estados documentais"
          >
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
              Controles locais de simulação (não envia dados reais)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(DOCUMENTARY_DEMO_STATE_LABELS) as DocumentaryDemoState[]).map((stKey) => (
                <MoyChip
                  key={stKey}
                  label={DOCUMENTARY_DEMO_STATE_LABELS[stKey].label}
                  selected={docState === stKey}
                  onClick={() => {
                    if (stKey === "no_file") {
                      setSelectedFile(null);
                    } else if (!selectedFile && stKey !== "complement_needed") {
                      setSelectedFile("edital_demonstrativo_simulado.pdf");
                    }
                    setUploadError(null);
                    setDocState(stKey);
                    onFeedback(`Simulação local alterada para: ${DOCUMENTARY_DEMO_STATE_LABELS[stKey].label}.`);
                  }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Painel de upload com validação real de formato/tamanho */}
            <div className="lg:col-span-5">
              <MoyCard className="space-y-3">
                <MoyFileUpload
                  label="Documento oficial ou anexo complementar"
                  selectedFileName={selectedFile}
                  error={uploadError || undefined}
                  onSelectFile={handleSelectFile}
                  onValidationError={(msg) => {
                    setUploadError(msg);
                    setDocState("incompatible");
                    onFeedback(msg);
                  }}
                  onClear={handleClearFile}
                />
                <div className="flex flex-wrap gap-2">
                  {docState === "file_selected" && (
                    <MoyButton
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setDocState("received");
                        onFeedback("Arquivo marcado como recebido (simulação local).");
                      }}
                    >
                      Enviar para análise simulada
                    </MoyButton>
                  )}
                  {docState === "received" && (
                    <MoyButton
                      variant="primary"
                      size="sm"
                      onClick={() => setDocState("processing")}
                    >
                      Iniciar processamento simulado
                    </MoyButton>
                  )}
                  {docState === "processing" && (
                    <>
                      <MoyButton
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setDocState("file_selected");
                          onFeedback("Processamento simulado cancelado.");
                        }}
                      >
                        Cancelar processamento
                      </MoyButton>
                      <MoyButton
                        variant="accent"
                        size="sm"
                        onClick={() => setDocState("validated")}
                      >
                        Concluir validação simulada
                      </MoyButton>
                    </>
                  )}
                </div>
              </MoyCard>
            </div>

            {/* Resultado contextual conforme estado explícito */}
            <div className="lg:col-span-7">
              {docState === "no_file" && (
                <MoyStateView
                  kind="empty"
                  title="Nenhum documento selecionado"
                  description="Selecione ou arraste um arquivo oficial (PDF, DOCX, TXT, MD ou imagem até 45 MB) para iniciar a conferência do seu edital."
                />
              )}

              {docState === "file_selected" && (
                <MoyAlert
                  tone="info"
                  title="Arquivo selecionado — aguardando envio"
                  description={`"${selectedFile || "documento.pdf"}" passou na verificação inicial de formato e tamanho. A seleção não valida o conteúdo; clique em "Enviar para análise simulada" para continuar.`}
                />
              )}

              {docState === "received" && (
                <MoyAlert
                  tone="info"
                  title="Arquivo recebido"
                  description="Recebemos seu documento oficial e ele está pronto para entrar na fila de leitura e conferência."
                />
              )}

              {docState === "processing" && (
                <MoyStateView
                  kind="processing"
                  title="Processando documento oficial"
                  description="Estamos lendo páginas, cargos e disciplinas do documento enviado. As ferramentas contextualizadas permanecem bloqueadas até a confirmação."
                />
              )}

              {docState === "invalid" && (
                <MoyAlert
                  tone="danger"
                  title="Documento inválido"
                  description="O arquivo enviado não corresponde a um edital ou anexo oficial válido para este concurso. Remova o arquivo e selecione o documento oficial correto."
                  action={
                    <MoyButton variant="secondary" size="sm" onClick={handleClearFile}>
                      Selecionar novamente
                    </MoyButton>
                  }
                />
              )}

              {docState === "incompatible" && (
                <MoyAlert
                  tone="danger"
                  title="Documento incompatível"
                  description={
                    uploadError ||
                    "O formato ou tamanho do arquivo não é compatível com os requisitos oficiais (PDF, DOCX, TXT, MD ou imagem até 45 MB)."
                  }
                  action={
                    <MoyButton variant="secondary" size="sm" onClick={handleClearFile}>
                      Tentar outro arquivo
                    </MoyButton>
                  }
                />
              )}

              {docState === "unreadable" && (
                <MoyAlert
                  tone="warning"
                  title="Documento ilegível"
                  description="Não foi possível ler com segurança o texto deste arquivo digitalizado. Envie uma cópia oficial mais nítida em PDF pesquisável."
                  action={
                    <MoyButton variant="secondary" size="sm" onClick={handleClearFile}>
                      Enviar cópia nítida
                    </MoyButton>
                  }
                />
              )}

              {docState === "partially_validated" && (
                <MoyDocumentTrustCard
                  documentName={selectedFile || "Edital Principal 01/2026 (Simulado)"}
                  sourceInstitution="Instituição Demonstrativa"
                  versionLabel="Versão 1 (Parcial)"
                  updatedAt="Conferência parcial simulada"
                  roleName="Analista de Gestão Pública"
                  confirmedItems={["Cargo identificado", "Datas principais conferidas"]}
                  pendingItems={["Conteúdo programático completo do cargo (ferramentas bloqueadas)"]}
                />
              )}

              {docState === "complement_needed" && (
                <MoyDocumentPendingCard
                  foundSummary="Edital Principal 01/2026 recebido; cargo Analista de Gestão Pública identificado."
                  missingSummary="Encontramos seu cargo, mas o edital informa que o conteúdo da prova está em outro documento."
                  whyNeeded="Só liberamos cronograma, flashcards e resumos após confirmar o programa oficial no backend."
                  lockedTools={["Cronograma por tópicos", "Flashcards oficiais", "Resumos direcionados"]}
                  howToResolve="Selecione o anexo complementar ao lado e execute a simulação controlada."
                  officialSourceLabel="Consultar aviso oficial (exemplo)"
                  onUploadClick={() => {
                    handleSelectFile("anexo_conteudo_programatico_simulado.pdf");
                  }}
                  onSourceClick={() =>
                    onFeedback("Referência demonstrativa: nenhuma requisição externa é realizada no preview.")
                  }
                />
              )}

              {docState === "validated" && (
                <MoyDocumentTrustCard
                  documentName={`Edital Principal 01/2026 + ${selectedFile || "anexo_oficial_simulado.pdf"}`}
                  sourceInstitution="Instituição Demonstrativa (Dados Sintéticos)"
                  versionLabel="Versão 2 (Conferida)"
                  updatedAt="Validação simulada concluída"
                  roleName="Analista de Gestão Pública"
                  confirmedItems={[
                    "Cargo e requisitos confirmados no edital principal",
                    "Conteúdo programático completo vinculado ao cargo",
                    "Ferramentas pedagógicas liberadas (simulação)",
                  ]}
                  pendingItems={[]}
                />
              )}
            </div>
          </div>
        </div>
      </MoyCard>
    </section>
  );
}
