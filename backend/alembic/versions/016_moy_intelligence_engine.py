"""Add MOY Intelligence Engine tables and combinatorial question/attempt fields

Revision ID: 016
Revises: 015
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "016"
down_revision = "015c"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Extend question_type_enum safely (PostgreSQL)
    op.execute("ALTER TYPE question_type_enum ADD VALUE IF NOT EXISTS 'multipla_escolha_8'")
    op.execute("ALTER TYPE question_type_enum ADD VALUE IF NOT EXISTS 'multipla_escolha_16'")
    op.execute("ALTER TYPE question_type_enum ADD VALUE IF NOT EXISTS 'combinatoria'")

    # 2. Extend question_attempts & simulated_exams for assertion-level diagnosis and pause/resume
    op.execute("""
        ALTER TABLE question_attempts
            ADD COLUMN IF NOT EXISTS assertion_judgments JSONB,
            ADD COLUMN IF NOT EXISTS error_classification VARCHAR(40)
    """)
    op.execute("""
        ALTER TABLE simulated_exams
            ADD COLUMN IF NOT EXISTS assertion_judgments_draft JSONB NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'in_progress',
            ADD COLUMN IF NOT EXISTS elapsed_seconds INTEGER NOT NULL DEFAULT 0
    """)

    # 3. Create MOY Intelligence Engine tables
    op.create_table(
        "moy_contest_intelligence_profiles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False),
        sa.Column("position_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exam_positions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("protocol_version", sa.String(32), nullable=False, server_default="1.0"),
        sa.Column("status", sa.String(32), nullable=False, server_default="aprovado"),
        sa.Column("is_synthetic_fixture", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("institution", sa.String(255), nullable=False),
        sa.Column("edital_number", sa.String(120), nullable=False),
        sa.Column("cargo", sa.String(255), nullable=False),
        sa.Column("area", sa.String(255), nullable=False),
        sa.Column("modalidade", sa.String(120), nullable=True),
        sa.Column("vagas_info", sa.String(255), nullable=True),
        sa.Column("requires_written_exam", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("requires_didactic_exam", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("requires_discursive_exam", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("requires_titles_exam", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("source_document_name", sa.String(255), nullable=True),
        sa.Column("source_document_sha256", sa.String(64), nullable=True),
        sa.Column("source_authority", sa.String(64), nullable=False, server_default="material_autoral_secundario"),
        sa.Column("evaluation_rules", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("executive_synthesis", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("corpus_inventory", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("historical_stats", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("dna_mechanisms", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("resolution_method", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("study_plan_template", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("official_links", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("validation_summary", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.UniqueConstraint("exam_id", "protocol_version", name="uq_moy_intel_profile_exam_ver"),
    )
    op.create_index("ix_moy_intel_profiles_exam_id", "moy_contest_intelligence_profiles", ["exam_id"])

    op.create_table(
        "moy_historical_question_analyses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False),
        sa.Column("paper_code", sa.String(80), nullable=False),
        sa.Column("paper_label", sa.String(200), nullable=False),
        sa.Column("corpus_role", sa.String(32), nullable=False, server_default="primario"),
        sa.Column("question_number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("authors", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("work_cited", sa.String(300), nullable=True),
        sa.Column("question_format", sa.String(80), nullable=False),
        sa.Column("official_key", sa.String(64), nullable=True),
        sa.Column("is_annulled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("estimated_difficulty", sa.String(40), nullable=False),
        sa.Column("cognitive_reasoning", sa.Text(), nullable=False),
        sa.Column("assertions_analysis", sa.Text(), nullable=False),
        sa.Column("central_distractor", sa.Text(), nullable=False),
        sa.Column("transposition_axes", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("didactic_connections", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("has_original_booklet_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("provenance_note", sa.Text(), nullable=False),
        sa.UniqueConstraint("profile_id", "paper_code", "question_number", name="uq_moy_hist_q_paper_num"),
    )
    op.create_index("ix_moy_hist_q_profile_id", "moy_historical_question_analyses", ["profile_id"])

    op.create_table(
        "moy_bibliography_sources",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_code", sa.String(64), nullable=False),
        sa.Column("author", sa.String(200), nullable=False),
        sa.Column("author_role", sa.String(40), nullable=False, server_default="autor"),
        sa.Column("title", sa.String(300), nullable=False),
        sa.Column("required_edition", sa.String(200), nullable=False),
        sa.Column("consulted_edition", sa.String(255), nullable=False),
        sa.Column("publisher", sa.String(120), nullable=True),
        sa.Column("isbn", sa.String(64), nullable=True),
        sa.Column("coverage_status", sa.String(40), nullable=False, server_default="parcial"),
        sa.Column("covered_chapters", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("missing_chapters", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("edition_caveat", sa.Text(), nullable=False),
        sa.Column("thesis", sa.Text(), nullable=False),
        sa.Column("key_concepts", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("traps", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("directed_reading", sa.Text(), nullable=False),
        sa.Column("axes_mapped", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("external_verification_url", sa.String(500), nullable=True),
        sa.UniqueConstraint("profile_id", "source_code", name="uq_moy_bib_profile_code"),
    )
    op.create_index("ix_moy_bib_profile_id", "moy_bibliography_sources", ["profile_id"])

    op.create_table(
        "moy_transposition_matrix",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("entry_order", sa.Integer(), nullable=False),
        sa.Column("historical_pattern", sa.String(255), nullable=False),
        sa.Column("evidence_ref", sa.String(255), nullable=False),
        sa.Column("target_axis_code", sa.String(40), nullable=False),
        sa.Column("bibliography_foundation", sa.Text(), nullable=False),
        sa.Column("training_hypothesis", sa.Text(), nullable=False),
        sa.Column("trap_description", sa.Text(), nullable=False),
        sa.Column("confidence_level", sa.String(40), nullable=False, server_default="moderada"),
        sa.Column("evidence_class", sa.String(32), nullable=False, server_default="HIPOTESE"),
        sa.UniqueConstraint("profile_id", "entry_order", name="uq_moy_transp_profile_order"),
    )

    op.create_table(
        "moy_trap_map",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("entry_order", sa.Integer(), nullable=False),
        sa.Column("distinction_title", sa.String(255), nullable=False),
        sa.Column("correction_rule", sa.Text(), nullable=False),
        sa.Column("axis_code", sa.String(40), nullable=True),
        sa.Column("source_reference", sa.String(255), nullable=True),
        sa.UniqueConstraint("profile_id", "entry_order", name="uq_moy_trap_profile_order"),
    )

    op.create_table(
        "moy_study_priorities",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("entry_order", sa.Integer(), nullable=False),
        sa.Column("priority_level", sa.String(16), nullable=False),
        sa.Column("contents", sa.Text(), nullable=False),
        sa.Column("justification", sa.Text(), nullable=False),
        sa.Column("axes", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("suggested_question_count", sa.Integer(), nullable=True),
        sa.UniqueConstraint("profile_id", "entry_order", name="uq_moy_prio_profile_order"),
    )

    op.create_table(
        "moy_didactic_themes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False),
        sa.Column("theme_number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("reusable_written_core", sa.Text(), nullable=False),
        sa.Column("specific_complement", sa.Text(), nullable=False),
        sa.Column("lesson_plan_template", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("script_outline", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("support_materials", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("arguicao_questions", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("rubric", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.UniqueConstraint("profile_id", "theme_number", name="uq_moy_didactic_profile_num"),
    )

    op.create_table(
        "moy_didactic_rehearsals",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False),
        sa.Column("didactic_theme_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_didactic_themes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("target_minutes", sa.Integer(), nullable=False, server_default="50"),
        sa.Column("lesson_plan_notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("self_evaluation", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("arguicao_responses", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("ai_estimated_feedback", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("status", sa.String(32), nullable=False, server_default="em_andamento"),
    )
    op.create_index("ix_moy_didactic_rehearsals_user_id", "moy_didactic_rehearsals", ["user_id"])

    op.create_table(
        "moy_documentary_gaps",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("moy_contest_intelligence_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False),
        sa.Column("gap_code", sa.String(64), nullable=False),
        sa.Column("category", sa.String(40), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("affected_scope", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("recommended_action", sa.Text(), nullable=False),
        sa.Column("is_resolved", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.UniqueConstraint("profile_id", "gap_code", name="uq_moy_gap_profile_code"),
    )

    op.create_table(
        "moy_adversarial_validations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="SET NULL"), nullable=True),
        sa.Column("question_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("questions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("target_type", sa.String(40), nullable=False),
        sa.Column("target_ref", sa.String(120), nullable=False),
        sa.Column("generator_provider", sa.String(64), nullable=True),
        sa.Column("generator_model", sa.String(120), nullable=True),
        sa.Column("reviewer_provider", sa.String(64), nullable=True),
        sa.Column("reviewer_model", sa.String(120), nullable=True),
        sa.Column("math_check_passed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("conceptual_check_passed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("checks_detail", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("verdict", sa.String(32), nullable=False, server_default="blocked"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("latency_ms", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_table(
        "moy_error_notebook_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("exams.id", ondelete="SET NULL"), nullable=True),
        sa.Column("question_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("questions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("simulated_exam_attempt_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("simulated_exam_attempts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("axis_code", sa.String(64), nullable=True),
        sa.Column("author_name", sa.String(160), nullable=True),
        sa.Column("concept_name", sa.String(255), nullable=True),
        sa.Column("selected_option", sa.String(16), nullable=False),
        sa.Column("correct_option", sa.String(16), nullable=False),
        sa.Column("missed_assertions", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("error_type", sa.String(40), nullable=False, server_default="conceitual"),
        sa.Column("falsifier_predicate", sa.Text(), nullable=True),
        sa.Column("user_error_reason", sa.Text(), nullable=True),
        sa.Column("justification", sa.Text(), nullable=False, server_default=""),
        sa.Column("reformulated_assertion", sa.Text(), nullable=True),
        sa.Column("next_review_24h", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_review_72h", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_review_7d", sa.DateTime(timezone=True), nullable=True),
        sa.Column("review_stage", sa.String(24), nullable=False, server_default="24h"),
        sa.Column("last_reviewed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_moy_error_notebook_user_id", "moy_error_notebook_entries", ["user_id"])
    op.create_index("ix_moy_error_notebook_exam_id", "moy_error_notebook_entries", ["exam_id"])


def downgrade() -> None:
    op.drop_index("ix_moy_error_notebook_exam_id", table_name="moy_error_notebook_entries")
    op.drop_index("ix_moy_error_notebook_user_id", table_name="moy_error_notebook_entries")
    op.drop_table("moy_error_notebook_entries")
    op.drop_table("moy_adversarial_validations")
    op.drop_table("moy_documentary_gaps")
    op.drop_index("ix_moy_didactic_rehearsals_user_id", table_name="moy_didactic_rehearsals")
    op.drop_table("moy_didactic_rehearsals")
    op.drop_table("moy_didactic_themes")
    op.drop_table("moy_study_priorities")
    op.drop_table("moy_trap_map")
    op.drop_table("moy_transposition_matrix")
    op.drop_index("ix_moy_bib_profile_id", table_name="moy_bibliography_sources")
    op.drop_table("moy_bibliography_sources")
    op.drop_index("ix_moy_hist_q_profile_id", table_name="moy_historical_question_analyses")
    op.drop_table("moy_historical_question_analyses")
    op.drop_index("ix_moy_intel_profiles_exam_id", table_name="moy_contest_intelligence_profiles")
    op.drop_table("moy_contest_intelligence_profiles")
    op.execute("""
        ALTER TABLE simulated_exams
            DROP COLUMN IF EXISTS elapsed_seconds,
            DROP COLUMN IF EXISTS status,
            DROP COLUMN IF EXISTS assertion_judgments_draft
    """)
    op.execute("""
        ALTER TABLE question_attempts
            DROP COLUMN IF EXISTS error_classification,
            DROP COLUMN IF EXISTS assertion_judgments
    """)
