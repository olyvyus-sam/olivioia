"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { fetchApi } from "@/lib/api";

export interface PositionItem {
  id: string;
  title: string;
  role_title?: string;
  area?: string | null;
  locality?: string | null;
  workload?: string | null;
  vacancy_class?: string | null;
  vacancy_status?: string | null;
  education_level?: string;
  requirements?: string;
  salary_raw?: string;
  vacancies_direct?: number;
  vacancies_cr?: boolean;
  syllabus_pending?: boolean;
  validation_status?: string;
  source_url?: string | null;
  evidence_excerpt?: string | null;
  stages?: string[];
}

export interface DisciplineItem {
  id: string;
  name: string;
  weight: number;
  topics_count: number;
  topics: string[];
}

export interface ActiveExamInfo {
  id: string;
  title: string;
  organization: string;
  year: number;
  state?: string;
  board_name: string;
  notice_number?: string;
  test_date?: string | null;
  salary_raw?: string | null;
  education_level?: string | null;
}

export interface ConfirmationBannerData {
  title: string;
  edital: string;
  cargo: string;
  subtext: string;
}

export interface ActiveContextData {
  has_active_context: boolean;
  message?: string | null;
  user_exam_id?: string | null;
  exam?: ActiveExamInfo | null;
  position?: PositionItem | null;
  available_positions: PositionItem[];
  disciplines: DisciplineItem[];
  document_status?: {
    status: string;
    message: string;
    snapshot_id?: string | null;
    notice_id?: string | null;
    ssot_version?: number | null;
    document_version?: number | null;
    pending_fields: Array<{ field?: string; label: string; status: string; raw_status?: string; effects: string[]; why?: string; action?: string }>;
    pending_fields_total?: number;
    identified_fields?: Array<{ field?: string; label: string; status: string; raw_status?: string; effects?: string[]; details?: string[]; pending_details?: string[] }>;
    tools: Array<{
      key?: string;
      label: string;
      available: boolean;
      mode?: string | null;
      availability_state?: "available" | "limited" | "not_applicable" | "awaiting_evidence" | "temporarily_unavailable" | string;
      reason_code?: string | null;
      reason?: string | null;
      action?: { label: string; url: string } | null;
    }>;
  } | null;
  study_plan_id?: string | null;
  joined_at?: string | null;
  confirmation_banner?: ConfirmationBannerData | null;
}

interface SelectorModalState {
  isOpen: boolean;
  examId?: string;
  examTitle?: string;
  positions: PositionItem[];
  loading: boolean;
  sourceUnavailable?: boolean;
  loadError?: string | null;
  initialMessage?: string;
}

interface StudyContextType {
  activeContext: ActiveContextData | null;
  loading: boolean;
  refreshContext: () => Promise<void>;
  selectExamAndPosition: (examId: string, positionId?: string) => Promise<ActiveContextData>;
  openSelectorModal: (examId?: string, examTitle?: string, preloadedPositions?: PositionItem[], initialMessage?: string) => Promise<void>;
  closeSelectorModal: () => void;
  selectorModal: SelectorModalState;
  confirmationBanner: ConfirmationBannerData | null;
  dismissBanner: () => void;
}

const StudyContext = createContext<StudyContextType | undefined>(undefined);

export function StudyProvider({ children }: { children: React.ReactNode }) {
  const [activeContext, setActiveContext] = useState<ActiveContextData | null>(null);
  const reqSeqRef = useRef<number>(0);
  const contextAbortRef = useRef<AbortController | null>(null);
  const modalReqSeqRef = useRef<number>(0);
  const [loading, setLoading] = useState(true);
  const [confirmationBanner, setConfirmationBanner] = useState<ConfirmationBannerData | null>(null);

  const [selectorModal, setSelectorModal] = useState<SelectorModalState>({
    isOpen: false,
    positions: [],
    loading: false,
  });

  const refreshContext = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    contextAbortRef.current?.abort();
    const controller = new AbortController();
    contextAbortRef.current = controller;
    try {
      const data = await fetchApi<ActiveContextData>("/context/current", { signal: controller.signal });
      if (seq === reqSeqRef.current) {
        setActiveContext(data);
      }
    } catch {
      // Silencioso se não autenticado ou abortado por troca de contexto
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshContext();
  }, [refreshContext]);

  useEffect(() => {
    const refreshAfterDocumentUpload = () => { void refreshContext(); };
    window.addEventListener("olivio:refresh-study-context", refreshAfterDocumentUpload);
    return () => window.removeEventListener("olivio:refresh-study-context", refreshAfterDocumentUpload);
  }, [refreshContext]);

  const selectExamAndPosition = async (examId: string, positionId?: string): Promise<ActiveContextData> => {
    const seq = ++reqSeqRef.current;
    contextAbortRef.current?.abort();
    setLoading(true);
    try {
      const result = await fetchApi<ActiveContextData>("/context/select", {
        method: "POST",
        body: JSON.stringify({ exam_id: examId, position_id: positionId || null }),
      });
      if (seq === reqSeqRef.current) {
        setActiveContext(result);
      }
      if (result.confirmation_banner) {
        setConfirmationBanner(result.confirmation_banner);
      }
      return result;
    } finally {
      setLoading(false);
    }
  };

  const openSelectorModal = async (
    examId?: string,
    examTitle?: string,
    preloadedPositions?: PositionItem[],
    initialMessage?: string
  ) => {
    const modalSeq = ++modalReqSeqRef.current;
    const targetExamId = examId || activeContext?.exam?.id;
    const targetTitle = examTitle || activeContext?.exam?.title || "Edital do Concurso";

    if (preloadedPositions && preloadedPositions.length > 0) {
      setSelectorModal({
        isOpen: true,
        examId: targetExamId,
        examTitle: targetTitle,
        positions: preloadedPositions,
        loading: false,
        sourceUnavailable: false,
        loadError: null,
        initialMessage,
      });
      return;
    }

    if (!targetExamId) {
      setSelectorModal({
        isOpen: true,
        positions: [],
        loading: false,
        sourceUnavailable: false,
        loadError: null,
        initialMessage: "Nenhum edital ativo. Selecione um concurso no catálogo.",
      });
      return;
    }

    setSelectorModal({
      isOpen: true,
      examId: targetExamId,
      examTitle: targetTitle,
      positions: [],
      loading: true,
      sourceUnavailable: false,
      loadError: null,
      initialMessage,
    });

    try {
      const data = await fetchApi<{ positions: PositionItem[]; source_unavailable?: boolean; code?: string }>(
        `/context/exam/${targetExamId}/positions`
      );
      if (modalSeq !== modalReqSeqRef.current) return;
      const isOfficialDown =
        data?.source_unavailable === true || data?.code === "OFFICIAL_SOURCE_UNAVAILABLE";
      setSelectorModal((prev) => ({
        ...prev,
        examId: targetExamId,
        examTitle: targetTitle,
        positions: data.positions || [],
        loading: false,
        sourceUnavailable: isOfficialDown,
        loadError: null,
      }));
    } catch (err: any) {
      if (modalSeq !== modalReqSeqRef.current) return;
      // Reserve "A fonte oficial está indisponível" STRICTLY for explicit backend confirmation.
      // A generic HTTP 503 (proxy, restart, DB hiccup) must NOT blame the official source.
      const detailCode = String(err?.code || err?.detail?.code || "");
      const isConfirmedOfficialSourceDown =
        err?.source_unavailable === true ||
        err?.detail?.source_unavailable === true ||
        detailCode === "OFFICIAL_SOURCE_UNAVAILABLE";

      setSelectorModal((prev) => ({
        ...prev,
        examId: targetExamId,
        examTitle: targetTitle,
        loading: false,
        sourceUnavailable: isConfirmedOfficialSourceDown,
        loadError: isConfirmedOfficialSourceDown
          ? null
          : "Não foi possível carregar as opções deste edital agora. Verifique sua conexão ou sessão e tente novamente.",
        initialMessage: isConfirmedOfficialSourceDown
          ? "O backend confirmou que a fonte oficial está temporariamente indisponível."
          : undefined,
      }));
    }
  };

  const closeSelectorModal = () => {
    modalReqSeqRef.current += 1;
    setSelectorModal((prev) => ({ ...prev, isOpen: false }));
  };

  const dismissBanner = () => {
    setConfirmationBanner(null);
  };

  return (
    <StudyContext.Provider
      value={{
        activeContext,
        loading,
        refreshContext,
        selectExamAndPosition,
        openSelectorModal,
        closeSelectorModal,
        selectorModal,
        confirmationBanner,
        dismissBanner,
      }}
    >
      {children}
    </StudyContext.Provider>
  );
}

export function useStudyContext() {
  const context = useContext(StudyContext);
  if (!context) {
    throw new Error("useStudyContext deve ser utilizado dentro de um StudyProvider");
  }
  return context;
}
