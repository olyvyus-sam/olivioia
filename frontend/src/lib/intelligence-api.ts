import { fetchApi } from "./api";

export interface IntelligenceProfileResponse {
  has_profile: boolean;
  exam_id?: string;
  profile: any | null;
  axes?: Array<{ id: string; name: string; order_index: number; topics: Array<{ id: string; title: string }> }>;
  historical_analyses?: any[];
  bibliography?: any[];
  transposition_matrix?: any[];
  trap_map?: any[];
  study_priorities?: any[];
  didactic_themes?: any[];
  documentary_gaps?: any[];
  simulations?: Array<{
    id: string;
    title: string;
    total_questions: number;
    duration_minutes: number;
    status: string;
    elapsed_seconds: number;
    answered_count: number;
  }>;
}

export const intelligenceApi = {
  getProfile: (examId?: string, basic: boolean = false) => {
    const qs = new URLSearchParams();
    if (examId) qs.set("exam_id", examId);
    if (basic) qs.set("basic", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return fetchApi<IntelligenceProfileResponse>(`/intelligence/profile${suffix}`);
  },

  importUfrn: () =>
    fetchApi<any>("/intelligence/ufrn/import", { method: "POST" }),

  listContests: () =>
    fetchApi<{ total: number; contests: any[] }>("/intelligence/contests"),

  enrollContest: (examId: string, setAsPrimary: boolean = false) =>
    fetchApi<any>(`/intelligence/contests/${examId}/enroll`, {
      method: "POST",
      body: JSON.stringify({ set_as_primary: setAsPrimary }),
    }),

  generateAiQuestions: (body: { exam_id?: string; quantity?: number; question_format?: string; axis_code?: string }) =>
    fetchApi<any>("/intelligence/questions/generate-ai", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getAiMatrix: () =>
    fetchApi<any>("/intelligence/ai-matrix"),

  listQuestions: (params?: { examId?: string; axisCode?: string }) => {
    const qs = new URLSearchParams();
    if (params?.examId) qs.set("exam_id", params.examId);
    if (params?.axisCode) qs.set("axis_code", params.axisCode);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return fetchApi<{ exam_id: string | null; total: number; questions: any[] }>(`/intelligence/questions${suffix}`);
  },

  answerQuestion: (questionId: string, body: { selected_option: string; assertion_judgments?: Record<string, boolean>; time_spent_seconds?: number; user_error_reason?: string }) =>
    fetchApi<any>(`/intelligence/questions/${questionId}/answer`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getSimulation: (simulatedId: string) =>
    fetchApi<any>(`/intelligence/simulations/${simulatedId}`),

  saveSimulationDraft: (
    simulatedId: string,
    body: {
      answers_draft: Record<string, string>;
      assertion_judgments_draft: Record<string, Record<string, boolean>>;
      elapsed_seconds: number;
      status: string;
    }
  ) =>
    fetchApi<any>(`/intelligence/simulations/${simulatedId}/draft`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  submitSimulation: (
    simulatedId: string,
    body: {
      answers: Record<string, string>;
      assertion_judgments: Record<string, Record<string, boolean>>;
      elapsed_seconds: number;
    }
  ) =>
    fetchApi<any>(`/intelligence/simulations/${simulatedId}/submit`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  generateSimulation: (body: { exam_id?: string; title?: string; question_count?: number; axis_codes?: string[]; duration_minutes?: number }) =>
    fetchApi<any>("/intelligence/simulations/generate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  queryTutor: (body: { exam_id?: string; query: string; simulate_primary_failure?: boolean }) =>
    fetchApi<any>("/intelligence/tutor/query", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listErrorNotebook: (examId?: string) =>
    fetchApi<any>(
      examId ? `/intelligence/error-notebook?exam_id=${encodeURIComponent(examId)}` : "/intelligence/error-notebook"
    ),

  updateErrorNotebookEntry: (entryId: string, body: { user_error_reason?: string; advance_review_stage?: boolean }) =>
    fetchApi<any>(`/intelligence/error-notebook/${entryId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  createFourCyclePlan: (body: { exam_id?: string; session_minutes?: number; days_per_week?: number }) =>
    fetchApi<any>("/intelligence/study-plan/4-cycles", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listDidacticThemes: (examId?: string) =>
    fetchApi<any>(
      examId ? `/intelligence/didactic/themes?exam_id=${encodeURIComponent(examId)}` : "/intelligence/didactic/themes"
    ),

  saveDidacticRehearsal: (body: {
    didactic_theme_id: string;
    duration_seconds: number;
    target_minutes: number;
    lesson_plan_notes: string;
    self_evaluation?: Record<string, any>;
    arguicao_responses?: Array<{ question: string; answer: string }>;
    request_ai_estimate?: boolean;
  }) =>
    fetchApi<any>("/intelligence/didactic/rehearsals", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getDashboardMetrics: (examId?: string) =>
    fetchApi<any>(
      examId ? `/intelligence/dashboard-metrics?exam_id=${encodeURIComponent(examId)}` : "/intelligence/dashboard-metrics"
    ),
};
