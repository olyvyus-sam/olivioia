"use client";

import React, { useState } from "react";
import {
  Play,
  RotateCcw,
  ShieldCheck,
  FileWarning,
  ArrowRight,
  Clock,
  CheckCircle2,
  Lock,
  Sparkles,
  BookOpen,
  ExternalLink,
  Minus,
  Plus,
} from "lucide-react";
import { MoyCard, MoyBadge, MoyProgressBar } from "@/components/moy/data-display/moy-data-display";
import { MoyButton } from "@/components/moy/ui/moy-actions";

/**
 * MOY — Componentes Exclusivos da Experiência MOY (Seção 19)
 * 19.1 Começar meus estudos
 * 19.2 Evolução (sem probabilidade fictícia de aprovação)
 * 19.3 Confiança documental
 * 19.4 Próxima ação
 * 19.5 Pendência documental (comunicação humana + fail-closed)
 * 19.6 Retomar de onde parei
 * 19.7 Explicação da recomendação
 * 19.8 Estudo sem distrações
 */

export function MoyStartStudiesCard({
  activityTitle,
  discipline,
  estimatedMinutes,
  goal,
  isResuming = false,
  onStart,
}: {
  activityTitle: string;
  discipline: string;
  estimatedMinutes: number;
  goal: string;
  isResuming?: boolean;
  onStart: () => void;
}) {
  return (
    <MoyCard className="border-l-4 border-l-[var(--moy-orange)] bg-[var(--moy-navy)] text-[var(--moy-ivory)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MoyBadge tone="accent">{discipline}</MoyBadge>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--moy-ivory-200)]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {estimatedMinutes} min estimados
        </span>
      </div>
      <h3 className="mt-3 text-xl font-bold text-white moy-font-display">{activityTitle}</h3>
      <p className="mt-1.5 text-sm text-[var(--moy-ivory-200)]">{goal}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <MoyButton
          variant="accent"
          leftIcon={isResuming ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          onClick={onStart}
        >
          {isResuming ? "Retomar atividade" : "Começar meus estudos"}
        </MoyButton>
      </div>
    </MoyCard>
  );
}

export function MoyEvolutionCard({
  weeklyPercent,
  streakDays,
  completedTopics,
  totalTopics,
  goalLabel,
}: {
  weeklyPercent: number;
  streakDays: number;
  completedTopics: number;
  totalTopics: number;
  goalLabel: string;
}) {
  return (
    <MoyCard>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[var(--moy-navy)]">Sua evolução real</h3>
        <MoyBadge tone="neutral">{streakDays} dias de constância</MoyBadge>
      </div>
      <div className="mt-4 space-y-3">
        <MoyProgressBar label={goalLabel} value={weeklyPercent} accent />
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-[var(--radius-sm)] bg-[var(--moy-ivory-100)] p-3">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Tópicos concluídos</div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--moy-navy)]">
              {completedTopics} / {totalTopics}
            </div>
          </div>
          <div className="rounded-[var(--radius-sm)] bg-[var(--moy-ivory-100)] p-3">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Ritmo semanal</div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--moy-orange-700)]">
              {weeklyPercent}% da meta
            </div>
          </div>
        </div>
      </div>
    </MoyCard>
  );
}

export function MoyDocumentTrustCard({
  documentName,
  sourceInstitution,
  versionLabel,
  updatedAt,
  roleName,
  confirmedItems,
  pendingItems,
}: {
  documentName: string;
  sourceInstitution: string;
  versionLabel: string;
  updatedAt: string;
  roleName: string;
  confirmedItems: string[];
  pendingItems: string[];
}) {
  return (
    <MoyCard>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--color-success)]" aria-hidden="true" />
          <h3 className="text-base font-bold text-[var(--moy-navy)]">Confiança documental</h3>
        </div>
        <MoyBadge tone={pendingItems.length === 0 ? "success" : "warning"}>
          {pendingItems.length === 0 ? "Conferido" : `${pendingItems.length} pendência(s)`}
        </MoyBadge>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-2 rounded-[var(--radius-sm)] bg-[var(--moy-ivory-100)] p-3 text-xs sm:grid-cols-2">
        <div>
          <dt className="font-semibold text-[var(--color-text-muted)]">Documento analisado</dt>
          <dd className="font-bold text-[var(--moy-navy)]">{documentName}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[var(--color-text-muted)]">Origem oficial</dt>
          <dd className="font-bold text-[var(--moy-navy)]">{sourceInstitution}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[var(--color-text-muted)]">Versão / Atualização</dt>
          <dd className="font-medium text-[var(--color-text-primary)]">{versionLabel} · {updatedAt}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[var(--color-text-muted)]">Cargo vinculado</dt>
          <dd className="font-bold text-[var(--moy-navy)]">{roleName}</dd>
        </div>
      </dl>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <div className="text-xs font-bold text-[var(--color-success)]">Confirmado</div>
          <ul className="mt-1 space-y-1 text-xs text-[var(--color-text-secondary)]">
            {confirmedItems.map((it) => (
              <li key={it} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                <span>{it}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="text-xs font-bold text-[var(--color-warning)]">Pendente</div>
          {pendingItems.length === 0 ? (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">Nenhuma pendência documental.</p>
          ) : (
            <ul className="mt-1 space-y-1 text-xs text-[var(--color-text-secondary)]">
              {pendingItems.map((it) => (
                <li key={it} className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </MoyCard>
  );
}

export function MoyNextActionCard({
  title,
  reason,
  actionLabel,
  onAction,
}: {
  title: string;
  reason: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <MoyCard interactive className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="text-xs font-bold uppercase tracking-wide text-[var(--moy-orange-700)]">
          Próxima ação recomendada
        </div>
        <h3 className="text-base font-bold text-[var(--moy-navy)]">{title}</h3>
        <p className="text-sm text-[var(--color-text-secondary)]">{reason}</p>
      </div>
      <MoyButton variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />} onClick={onAction}>
        {actionLabel}
      </MoyButton>
    </MoyCard>
  );
}

export function MoyDocumentPendingCard({
  foundSummary,
  missingSummary,
  whyNeeded,
  lockedTools,
  howToResolve,
  officialSourceLabel,
  onUploadClick,
  onSourceClick,
}: {
  foundSummary: string;
  missingSummary: string;
  whyNeeded: string;
  lockedTools: string[];
  howToResolve: string;
  officialSourceLabel?: string;
  onUploadClick: () => void;
  onSourceClick?: () => void;
}) {
  return (
    <MoyCard className="border-[var(--color-warning-border)] bg-[var(--color-warning-bg)]/50">
      <div className="flex items-start gap-3">
        <FileWarning className="mt-0.5 h-6 w-6 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
        <div className="space-y-3">
          <div>
            <MoyBadge tone="warning">Ação necessária para liberar com segurança</MoyBadge>
            <h3 className="mt-2 text-base font-bold text-[var(--moy-navy)]">{missingSummary}</h3>
          </div>
          <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
            <div className="rounded-[var(--radius-sm)] bg-white p-3">
              <div className="text-xs font-bold text-[var(--color-success)]">O que já encontramos</div>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{foundSummary}</p>
            </div>
            <div className="rounded-[var(--radius-sm)] bg-white p-3">
              <div className="text-xs font-bold text-[var(--moy-navy)]">Por que precisamos disso</div>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{whyNeeded}</p>
            </div>
          </div>
          <div className="rounded-[var(--radius-sm)] bg-white p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-warning)]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Ferramentas temporariamente bloqueadas
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {lockedTools.map((tool) => (
                <MoyBadge key={tool} tone="neutral">
                  {tool}
                </MoyBadge>
              ))}
            </div>
          </div>
          <p className="text-sm font-medium text-[var(--moy-navy)]">{howToResolve}</p>
          <div className="flex flex-wrap gap-2">
            <MoyButton variant="primary" onClick={onUploadClick}>
              Enviar documento complementar
            </MoyButton>
            {officialSourceLabel && onSourceClick && (
              <MoyButton
                variant="secondary"
                rightIcon={<ExternalLink className="h-4 w-4" />}
                onClick={onSourceClick}
              >
                {officialSourceLabel}
              </MoyButton>
            )}
          </div>
        </div>
      </div>
    </MoyCard>
  );
}

export function MoyResumeCard({
  subject,
  topic,
  progressLabel,
  lastStoppedAt,
  onResume,
}: {
  subject: string;
  topic: string;
  progressLabel: string;
  lastStoppedAt: string;
  onResume: () => void;
}) {
  return (
    <MoyCard className="flex flex-wrap items-center justify-between gap-4 bg-[var(--moy-ivory-100)]">
      <div className="space-y-1">
        <div className="text-xs font-bold text-[var(--moy-orange-700)]">Retomar de onde parei</div>
        <h3 className="text-base font-bold text-[var(--moy-navy)]">
          {subject} — {topic}
        </h3>
        <p className="text-xs text-[var(--color-text-secondary)]">
          {progressLabel} · Interrompido {lastStoppedAt}
        </p>
      </div>
      <MoyButton variant="secondary" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={onResume}>
        Continuar agora
      </MoyButton>
    </MoyCard>
  );
}

export function MoyRecommendationReason({
  reason,
  evidenceNote,
}: {
  reason: string;
  evidenceNote: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--moy-ivory-100)] p-4">
      <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[var(--moy-orange-700)]" aria-hidden="true" />
      <div className="space-y-1">
        <div className="text-xs font-bold uppercase tracking-wide text-[var(--moy-navy)]">
          Por que recomendamos esta atividade
        </div>
        <p className="text-sm font-medium text-[var(--moy-navy)]">{reason}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{evidenceNote}</p>
      </div>
    </div>
  );
}

export function MoyDistractionFreeReader({
  discipline,
  title,
  paragraphs,
}: {
  discipline: string;
  title: string;
  paragraphs: string[];
}) {
  const [fontScale, setFontScale] = useState<number>(1);
  return (
    <MoyCard className="bg-[var(--moy-ivory-50)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[var(--moy-orange-700)]" aria-hidden="true" />
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
            Modo leitura sem distrações · {discipline}
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5" role="group" aria-label="Tamanho da fonte de leitura">
          <button
            type="button"
            aria-label="Diminuir tamanho do texto"
            onClick={() => setFontScale((s) => Math.max(0.9, Number((s - 0.1).toFixed(1))))}
            className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-xs)] border border-[var(--color-border)] bg-white text-[var(--moy-navy)]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="min-w-[44px] text-center text-xs font-bold tabular-nums text-[var(--moy-navy)]">
            {Math.round(fontScale * 100)}%
          </span>
          <button
            type="button"
            aria-label="Aumentar tamanho do texto"
            onClick={() => setFontScale((s) => Math.min(1.3, Number((s + 0.1).toFixed(1))))}
            className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-xs)] border border-[var(--color-border)] bg-white text-[var(--moy-navy)]"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
      <article
        className="moy-reading-surface mx-auto mt-5 space-y-4"
        style={{ fontSize: `${fontScale * 1.0625}rem` }}
      >
        <h3 className="text-xl font-bold text-[var(--moy-navy)] moy-font-display">{title}</h3>
        {paragraphs.map((p, idx) => (
          <p key={idx} className="text-[var(--color-text-primary)]">
            {p}
          </p>
        ))}
      </article>
    </MoyCard>
  );
}
