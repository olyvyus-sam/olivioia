export interface StudyGuideEssentialPoint {
  title: string;
  priority: "essencial" | "importante" | string;
  concept: string;
  rule: string;
  foundation: string;
  example: string;
  how_tested: string;
}

export interface StudyGuideComparisonTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface StudyGuideTrap {
  title: string;
  description: string;
}

export interface StudyGuideContent {
  overview_paragraphs: string[];
  essential_points: StudyGuideEssentialPoint[];
  comparison_table?: StudyGuideComparisonTable;
  exam_traps: StudyGuideTrap[];
  exam_pattern: string;
  key_takeaways: string[];
  dont_confuse_callouts: string[];
  practice_guidance: string;
  suggested_tutor_prompts: string[];
  practical_actions: string[];
}

export interface StudySessionGuideEnvelope {
  id: string;
  topic_title: string;
  discipline_name: string;
  board_name: string;
  guide: StudyGuideContent;
  created_at: string;
}

export interface RevisionTimelineItem {
  session_id: string;
  index: number;
  interval_days: number;
  target_date: string;
  status: string;
  is_current: boolean;
}

export interface NextSessionSummary {
  id: string;
  title: string;
  discipline_name: string;
  topic_title: string;
  item_type: string;
  allocated_minutes: number;
  target_date: string;
  revision_index?: number | null;
}

export interface InProgressSimuladoSummary {
  id: string;
  title: string;
  total_questions: number;
  answered_count: number;
  question_format: string;
}

export interface StudySessionDetail {
  id: string;
  study_plan_id: string;
  plan_title: string;
  exam_id: string;
  exam_title: string;
  board_name: string;
  position_title?: string | null;
  discipline_id?: string | null;
  discipline_name: string;
  topic_id?: string | null;
  topic_title: string;
  title: string;
  item_type: "theory" | "revision" | "questions" | "simulated_exam" | string;
  status: "pending" | "in_progress" | "paused" | "completed" | "skipped" | string;
  allocated_minutes: number;
  study_seconds: number;
  target_date: string;
  started_at?: string | null;
  completed_at?: string | null;
  topic_studied: boolean;
  notes: string;
  revision_index?: number | null;
  source_item_id?: string | null;
  source_studied_date?: string | null;
  guide?: StudySessionGuideEnvelope | null;
  revision_timeline: RevisionTimelineItem[];
  today_stats: {
    completed_today: number;
    total_today: number;
  };
  next_session?: NextSessionSummary | null;
  in_progress_simulado?: InProgressSimuladoSummary | null;
  available_questions_count?: number;
  has_substantive_source?: boolean;
  can_generate_ai_practice?: boolean;
  practice_alternative_label?: string | null;
}
