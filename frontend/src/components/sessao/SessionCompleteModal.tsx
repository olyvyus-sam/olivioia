"use client";

import styles from "./session-workspace.module.css";

import { Clock, Check, AlertTriangle, Play, ArrowRight, X, RotateCw, Loader2 } from "lucide-react";
import { NextSessionSummary } from "@/types/study-session";

interface CompletionResult {
  studied_minutes_ceil: number;
  created_revisions_count: number;
  next_session?: NextSessionSummary | null;
}

interface SessionCompleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  studySeconds: number;
  allocatedMinutes: number;
  isSubmitting: boolean;
  completionResult: CompletionResult | null;
  onConfirmComplete: () => void;
  onGoToNextSession: (nextId: string) => void;
  onGoToPlan: () => void;
}

function formatMMSS(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SessionCompleteModal({
  isOpen,
  onClose,
  studySeconds,
  allocatedMinutes,
  isSubmitting,
  completionResult,
  onConfirmComplete,
  onGoToNextSession,
  onGoToPlan,
}: SessionCompleteModalProps) {
  if (!isOpen) return null;

  const goalSeconds = allocatedMinutes * 60;
  const remainingSeconds = Math.max(0, goalSeconds - studySeconds);

  return (
    <div
      className={`${styles.workspace} fixed inset-0 z-50 flex items-center justify-center p-4`}
      style={{ backgroundColor: "rgba(15, 33, 54, 0.6)", backdropFilter: "blur(3px)" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E5E7EB] p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6B7280] hover:text-[#082446] hover:bg-[#F4F1E8] transition"
        >
          <X className="w-4 h-4" />
        </button>

        {!completionResult ? (
          /* Estado 1: Confirmação enxuta */
          <div className="space-y-5 text-center">
            <div className="w-12 h-12 rounded-full bg-[#EA731A]/20 text-[#EA731A] flex items-center justify-center mx-auto">
              <Clock className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#082446]">Concluir sessão?</h2>
              <p className="text-sm text-[#6B7280]">
                Confirme para finalizar sua sessão de estudo.
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-[#F4F1E8]/50 divide-y divide-[#E5E7EB] text-sm">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-[#6B7280]">Tempo estudado</span>
                <span className="font-bold text-[#082446] tabular-nums">
                  {formatMMSS(studySeconds)}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-[#6B7280]">Meta</span>
                <span className="font-bold text-[#082446] tabular-nums">
                  {allocatedMinutes} min
                </span>
              </div>
            </div>

            {remainingSeconds > 0 && (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium text-left">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  Faltam <strong className="tabular-nums">{formatMMSS(remainingSeconds)}</strong> para atingir a meta.
                </span>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onConfirmComplete}
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Confirmando conclusão...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    Confirmar conclusão
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-[#6B7280] hover:text-[#082446] hover:bg-[#F4F1E8] transition"
              >
                Continuar estudando
              </button>
            </div>
          </div>
        ) : (
          /* Estado 2: Celebração + Próxima sessão */
          <div className="space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-[#1CA45D] flex items-center justify-center mx-auto">
              <Check className="w-7 h-7 stroke-[2.5]" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#082446]">Sessão concluída!</h2>
              <p className="text-sm text-[#6B7280]">
                Você estudou por{" "}
                <strong className="text-[#082446]">
                  {completionResult.studied_minutes_ceil}{" "}
                  {completionResult.studied_minutes_ceil === 1 ? "minuto" : "minutos"}
                </strong>
              </p>
            </div>

            {completionResult.created_revisions_count > 0 && (
              <div className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-800 text-xs font-semibold">
                <RotateCw className="w-4 h-4 text-purple-600 shrink-0" />
                <span>
                  +{completionResult.created_revisions_count} revisões espaçadas agendadas (1, 3, 7, 14 e 21 dias)
                </span>
              </div>
            )}

            {completionResult.next_session && (
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F4F1E8]/60 p-4 text-left space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Próxima sessão
                  </span>
                  <span className="text-xs font-semibold text-[#082446] bg-[#F4F1E8] px-2 py-0.5 rounded-full">
                    {completionResult.next_session.item_type === "revision" ? "Revisão" : "Teoria"} ·{" "}
                    {completionResult.next_session.allocated_minutes} min
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-[#082446] leading-snug">
                    {completionResult.next_session.discipline_name}
                  </p>
                  <p className="text-xs text-[#6B7280] mt-0.5 line-clamp-2">
                    {completionResult.next_session.topic_title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToNextSession(completionResult.next_session!.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#EA731A] hover:bg-[#d86512] text-white font-bold text-sm flex items-center justify-center gap-2 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Iniciar
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onGoToPlan}
              className="w-full py-2.5 px-4 rounded-xl border border-[#082446] text-[#082446] hover:bg-[#082446] hover:text-[#F4F1E8] font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              Ver plano de estudos
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
