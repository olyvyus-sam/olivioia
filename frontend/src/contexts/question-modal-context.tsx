"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import {
  NormalizedQuestion,
  QuestionModalConfig,
} from "@/types/question-modal";
import { QuestionRunnerModal } from "@/components/modals/question-runner-modal";

interface QuestionModalContextValue {
  openQuestionModal: (config: QuestionModalConfig) => void;
  updateQuestionModal: (patch: Partial<QuestionModalConfig>) => void;
  appendQuestionToModal: (question: NormalizedQuestion, jumpToNew?: boolean) => void;
  closeQuestionModal: () => void;
  isOpen: boolean;
}

const QuestionModalContext = createContext<QuestionModalContextValue | null>(null);

export function QuestionModalProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<QuestionModalConfig | null>(null);

  const openQuestionModal = useCallback((nextConfig: QuestionModalConfig) => {
    setConfig(nextConfig);
  }, []);

  const updateQuestionModal = useCallback((patch: Partial<QuestionModalConfig>) => {
    setConfig((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const appendQuestionToModal = useCallback(
    (question: NormalizedQuestion, jumpToNew = true) => {
      setConfig((prev) => {
        if (!prev) return prev;
        const exists = prev.questions.some((q) => q.id === question.id);
        const questions = exists ? prev.questions : [...prev.questions, question];
        return {
          ...prev,
          questions,
          isLoading: false,
          initialIndex: jumpToNew ? questions.length - 1 : prev.initialIndex,
        };
      });
    },
    []
  );

  const closeQuestionModal = useCallback(() => {
    setConfig((prev) => {
      if (prev?.onClose) {
        try {
          prev.onClose();
        } catch {
          // noop
        }
      }
      return null;
    });
  }, []);

  return (
    <QuestionModalContext.Provider
      value={{
        openQuestionModal,
        updateQuestionModal,
        appendQuestionToModal,
        closeQuestionModal,
        isOpen: config !== null,
      }}
    >
      {children}
      {config && (
        <QuestionRunnerModal
          config={config}
          onClose={closeQuestionModal}
          onAppendQuestion={appendQuestionToModal}
        />
      )}
    </QuestionModalContext.Provider>
  );
}

export function useQuestionModal(): QuestionModalContextValue {
  const ctx = useContext(QuestionModalContext);
  if (!ctx) {
    throw new Error("useQuestionModal deve ser usado dentro de QuestionModalProvider");
  }
  return ctx;
}
