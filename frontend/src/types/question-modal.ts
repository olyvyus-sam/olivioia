export interface NormalizedOption {
  letter: string;
  text: string;
}

export interface NormalizedQuestion {
  id: string;
  statement: string;
  options: NormalizedOption[];
  correct_option?: string;
  justification?: string;
  distractor_explanations?: Record<string, string>;
  source_reference?: string;
  discipline_name?: string;
  board_name?: string;
  difficulty_level?: number;
  is_ai_generated?: boolean;
  question_type?: string;
  // Para modo review (simulado já respondido)
  user_selected_option?: string;
  user_is_correct?: boolean;
}

export interface QuestionAttemptFeedback {
  is_correct: boolean;
  correct_option: string;
  justification: string;
  distractor_explanations?: Record<string, string>;
  source_reference?: string;
}

export interface ExamSubmitSummary {
  score_percentage: number;
  correct_count: number;
  total_questions: number;
  wrong_count?: number;
  time_spent_seconds?: number;
  reviewed_questions?: NormalizedQuestion[];
}

export type QuestionModalMode = "practice" | "exam" | "review";

export interface QuestionModalConfig {
  title?: string;
  subtitle?: string;
  mode: QuestionModalMode;
  questions: NormalizedQuestion[];
  initialIndex?: number;
  initialAnswers?: Record<string, string>;
  initialElapsedSeconds?: number;
  onExamProgress?: (
    answers: Record<string, string>,
    elapsedSeconds: number
  ) => void;
  isLoading?: boolean;
  loadingMessage?: string;
  isReviewContext?: boolean;
  // Callbacks opcionais
  onAnswerSubmitted?: (questionId: string, selectedOption: string, result: QuestionAttemptFeedback) => void;
  onSubmitExam?: (
    answers: Record<string, string>,
    elapsedSeconds: number
  ) => Promise<ExamSubmitSummary | null>;
  onGenerateAnother?: () => Promise<NormalizedQuestion | null>;
  onClose?: () => void;
}

export function normalizeOptions(rawOptions: any): NormalizedOption[] {
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions.map((opt, idx) => {
    const fallbackLetter = String.fromCharCode(65 + idx);
    if (typeof opt === "string") {
      const m = opt.match(/^\s*([A-Ea-e])[)\.\-:\s]+(.*)$/);
      if (m) {
        return { letter: m[1].toUpperCase(), text: m[2].trim() };
      }
      return { letter: fallbackLetter, text: opt };
    }
    if (opt && typeof opt === "object") {
      const letter = String(opt.letter ?? opt.key ?? opt.option ?? fallbackLetter).trim().toUpperCase();
      const text = String(opt.text ?? opt.label ?? opt.content ?? opt.value ?? "").trim();
      return { letter, text };
    }
    return { letter: fallbackLetter, text: String(opt ?? "") };
  });
}

export function normalizeQuestion(raw: any): NormalizedQuestion {
  const id = String(raw?.id ?? raw?.question_id ?? Math.random().toString(36).slice(2));
  const statement = String(
    raw?.statement ?? raw?.question_text ?? raw?.enunciado ?? ""
  ).trim();
  const options = normalizeOptions(raw?.options ?? raw?.options_json ?? raw?.alternatives ?? []);
  const correctOpt = raw?.correct_option ?? raw?.correct_answer ?? raw?.gabarito;
  return {
    id,
    statement,
    options,
    correct_option: correctOpt ? String(correctOpt).trim().toUpperCase() : undefined,
    justification: raw?.justification ?? raw?.explanation ?? raw?.comentario ?? undefined,
    distractor_explanations:
      raw?.distractor_explanations && typeof raw.distractor_explanations === "object"
        ? raw.distractor_explanations
        : undefined,
    source_reference: raw?.source_reference ?? raw?.source ?? undefined,
    discipline_name: raw?.discipline_name ?? raw?.discipline ?? undefined,
    board_name: raw?.board_name ?? raw?.banca ?? undefined,
    difficulty_level: typeof raw?.difficulty_level === "number" ? raw.difficulty_level : undefined,
    is_ai_generated: typeof raw?.is_ai_generated === "boolean" ? raw.is_ai_generated : undefined,
    question_type: raw?.question_type ? String(raw.question_type) : undefined,
    user_selected_option: raw?.selected_option ?? raw?.user_selected_option ?? undefined,
    user_is_correct:
      typeof raw?.is_correct === "boolean"
        ? raw.is_correct
        : typeof raw?.user_is_correct === "boolean"
        ? raw.user_is_correct
        : undefined,
  };
}
