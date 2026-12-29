"""Commercial parity after 023. PostgreSQL, transactional, online only."""

import sqlalchemy as sa
from alembic import op

revision = "024_commercial_schema"
down_revision = "023_banca_question_user"
branch_labels = None
depends_on = None

# Frozen requests from the 023 audit. Never import mutable application metadata.
INDEXES = {
    "admin_audit_logs": ("target_type",),
    "admin_sessions": ("created_at",),
    "authorial_question_sync_registry": (
        "internal_question_id",
        "provider_external_id",
        "sync_status",
    ),
    "commercial_coupons": ("is_active",),
    "external_question_cache": (
        "base_text_id",
        "board_external_id",
        "external_id",
        "institution_external_id",
        "origin_classification",
        "provider_code",
        "source_code",
        "subject_external_id",
        "topic_external_id",
        "validation_status",
        "year",
    ),
    "external_question_user_history": ("answered_at", "user_id"),
    "financial_expenses": (
        "category",
        "cost_center",
        "created_at",
        "due_date",
        "expense_type",
        "vendor_id",
    ),
    "financial_revenues": (
        "created_at",
        "gateway_provider",
        "payment_method",
        "plan_code",
        "received_at",
        "reconciliation_status",
        "subscription_id",
        "user_id",
    ),
    "financial_vendors": ("status", "vendor_type"),
    "maintenance_history": ("actor_email", "actor_user_id", "correlation_id"),
    "moy_adversarial_validations": ("exam_id", "question_id", "target_type", "verdict"),
    "moy_bibliography_sources": ("exam_id",),
    "moy_contest_intelligence_profiles": ("position_id", "source_document_sha256", "status"),
    "moy_didactic_rehearsals": ("didactic_theme_id", "exam_id"),
    "moy_didactic_themes": ("exam_id", "profile_id"),
    "moy_documentary_gaps": ("exam_id", "profile_id"),
    "moy_error_notebook_entries": (
        "axis_code",
        "question_id",
        "review_stage",
        "simulated_exam_attempt_id",
    ),
    "moy_historical_question_analyses": ("exam_id", "paper_code"),
    "moy_mcp_contest_opportunities": (
        "cache_expires_at",
        "external_id",
        "linked_exam_id",
        "provider_code",
        "region",
        "state",
    ),
    "moy_mcp_rectification_events": ("event_type", "opportunity_id"),
    "moy_mcp_tool_audit_logs": ("provider_code", "status", "tool_name"),
    "moy_mcp_user_watchlists": ("opportunity_id", "user_id"),
    "moy_study_priorities": ("profile_id",),
    "moy_transposition_matrix": ("profile_id",),
    "moy_trap_map": ("profile_id",),
    "position_disciplines": ("exam_id", "notice_id", "position_id"),
    "priority_actions": ("assignee_id", "created_at", "origin"),
    "question_attempts": ("simulated_exam_attempt_id",),
    "question_contestations": (
        "external_question_id",
        "internal_question_id",
        "provider_code",
        "status",
        "user_id",
    ),
    "question_provider_audit_logs": ("created_at", "feature_origin", "provider_code", "user_id"),
    "question_provider_configs": ("is_enabled",),
    "question_provider_quota_cycles": ("provider_code",),
    "questions": (
        "board_id",
        "content_hash",
        "paper_id",
        "question_type",
        "review_status",
        "topic_id",
    ),
    "simulated_exams": ("exam_id",),
    "student_topic_mastery": ("discipline_id",),
    "study_plan_items": ("discipline_id",),
    "taxonomy_provider_mappings": ("moy_entity_id",),
    "webhook_event_logs": ("created_at", "event_type", "provider", "status"),
}

# Only 013 scope, provenance, artifact-origin and snapshot guards.
LEGACY = {
    "documents": ("ck_documents_official_verification", "fk_documents_official_notice_exam"),
    "flashcards": ("ck_flashcards_artifact_origin", "fk_flashcards_ssot_snapshot"),
    "position_disciplines": (
        "ck_position_disciplines_scope_type",
        "ck_position_disciplines_validation_status",
        "fk_position_disciplines_discipline_notice",
        "fk_position_disciplines_evidence_scope",
        "fk_position_disciplines_notice_exam",
        "fk_position_disciplines_position_notice",
    ),
    "questions": ("fk_questions_ssot_snapshot", "fk_questions_topic_discipline"),
    "simulated_exams": ("fk_simulated_exams_ssot_snapshot",),
    "study_plans": (
        "fk_study_plans_notice_exam",
        "fk_study_plans_position_notice",
        "fk_study_plans_ssot_snapshot",
    ),
    "study_session_guides": ("fk_study_session_guides_ssot_snapshot",),
    "study_summaries": ("ck_study_summaries_artifact_origin", "fk_study_summaries_ssot_snapshot"),
    "topics": ("fk_topics_parent_discipline",),
}

BANCA = "generated_banca_questions"
USER_FK = "fk_generated_banca_questions_generated_by_user_id_users"
OLD_FK = "generated_banca_questions_generated_by_user_id_fkey"
PAPER_FK = "questions_paper_id_fkey"
OWNER = "created by 024_commercial_schema"


def _connection():
    conn = op.get_bind()
    if (conn.dialect.name != "postgresql"
            or conn.scalar(sa.text("SELECT current_schema()")) != "public"):
        raise RuntimeError("024 requires PostgreSQL public")
    conn.exec_driver_sql("SET LOCAL search_path = public")
    conn.exec_driver_sql("SET LOCAL lock_timeout = '2s'")
    conn.exec_driver_sql("SET LOCAL statement_timeout = '60s'")
    return conn


def _validate(conn, table, name):
    # Arguments come only from the frozen identifiers below.
    conn.exec_driver_sql(f"""
        DO $$ BEGIN
            ALTER TABLE public.{table} VALIDATE CONSTRAINT {name};
        EXCEPTION WHEN foreign_key_violation OR check_violation THEN
            RAISE EXCEPTION 'Historical integrity violation: {name}';
        END $$
    """)


def _validate_legacy(conn):
    # VALIDATE scans existing rows without rewriting them. Fail atomically on
    # historical violations, without returning protected row values to the CLI.
    for table, names in LEGACY.items():
        for name in names:
            kind = "f" if name.startswith("fk_") else "c"
            valid = conn.execute(sa.text("""
                SELECT convalidated FROM pg_constraint
                WHERE conrelid = to_regclass(:table) AND conname = :name
                  AND contype::text = :kind
            """), dict(table=table, name=name, kind=kind)).scalar_one()
            if not valid:
                _validate(conn, table, name)


def _foreign_key(conn, table, column, target, canonical):
    definition = f"FOREIGN KEY ({column}) REFERENCES {target}(id) ON DELETE SET NULL"
    rows = conn.execute(sa.text("""
        SELECT c.conname, pg_get_constraintdef(c.oid), c.convalidated
        FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid
        WHERE c.conrelid = to_regclass(:table) AND c.contype = 'f'
          AND a.attname = :column AND c.conkey = ARRAY[a.attnum]
    """), dict(table=table, column=column)).all()
    for name, ddl, valid in rows:
        if ddl.removesuffix(" NOT VALID") != definition:
            raise RuntimeError(f"Unexpected FK on {table}.{column}")
        if not valid:
            if name not in {canonical, OLD_FK}:
                raise RuntimeError(f"Unexpected unvalidated FK on {table}.{column}")
            _validate(conn, table, name)
    if table == BANCA:
        names = {row[0] for row in rows}
        if not names or names - {OLD_FK, USER_FK}:
            raise RuntimeError("Unexpected 023 user linkage")
        if OLD_FK in names:
            # 018/create_all + 023 can produce both. Only remove a proven twin.
            action = (f"DROP CONSTRAINT {OLD_FK}" if USER_FK in names else
                      f"RENAME CONSTRAINT {OLD_FK} TO {USER_FK}")
            conn.exec_driver_sql(f"ALTER TABLE public.{BANCA} {action}")
    elif not rows:
        if conn.scalar(sa.text("""
            SELECT EXISTS (SELECT FROM questions q WHERE paper_id IS NOT NULL
                AND NOT EXISTS (SELECT FROM exam_papers p WHERE p.id=q.paper_id))
        """)):
            raise RuntimeError("Orphan questions.paper_id; reconcile before upgrade")
        conn.exec_driver_sql(
            f"ALTER TABLE public.questions ADD CONSTRAINT {canonical} {definition} NOT VALID"
        )
        _validate(conn, table, canonical)
        conn.exec_driver_sql(f"COMMENT ON CONSTRAINT {canonical} ON public.questions IS '{OWNER}'")


def _indexes(conn):
    # A valid, unconditional btree whose leading key uses the column's default
    # operator class and collation covers equality probes, including FK lookups.
    covered = set(conn.exec_driver_sql("""
        SELECT t.relname, a.attname FROM pg_index i
        JOIN pg_class t ON t.oid=i.indrelid
        JOIN pg_class idx ON idx.oid=i.indexrelid
        JOIN pg_am am ON am.oid=idx.relam
        JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=i.indkey[0]
        JOIN pg_opclass oc ON oc.oid=i.indclass[0]
        WHERE t.relnamespace='public'::regnamespace AND am.amname='btree'
          AND i.indisvalid AND i.indisready AND i.indislive AND i.indpred IS NULL
          AND oc.opcdefault AND i.indcollation[0]=a.attcollation
    """).all())
    for table, columns in INDEXES.items():
        for column in columns:
            if (table, column) in covered:
                continue
            name = f"ix_{table}_{column}"
            # A colliding invalid or unrelated index must stop the transaction.
            conn.exec_driver_sql(f"CREATE INDEX {name} ON public.{table} ({column})")
            conn.exec_driver_sql(f"COMMENT ON INDEX public.{name} IS '{OWNER}'")


def upgrade():
    conn = _connection()
    _validate_legacy(conn)
    _indexes(conn)
    for table in ("study_plan_items", "study_plans", "topics"):
        typ, required = conn.execute(sa.text("""
            SELECT format_type(atttypid, atttypmod), attnotnull FROM pg_attribute
            WHERE attrelid=to_regclass(:table) AND attname='title' AND NOT attisdropped
        """), dict(table=table)).one()
        if not required or typ not in ("character varying(255)", "text"):
            raise RuntimeError(f"Unexpected {table}.title")
        if typ != "text":
            conn.exec_driver_sql(f"ALTER TABLE public.{table} ALTER COLUMN title TYPE text")
    _foreign_key(conn, BANCA, "generated_by_user_id", "users", USER_FK)
    _foreign_key(conn, "questions", "paper_id", "exam_papers", PAPER_FK)


def downgrade():
    # 023 accepts wider titles. Never truncate, undo historical validation,
    # recreate duplicate FKs or drop objects that predated this upgrade.
    conn = _connection()
    if conn.scalar(sa.text("""
        SELECT obj_description(oid, 'pg_constraint') FROM pg_constraint
        WHERE conrelid='public.questions'::regclass AND conname=:name
    """), dict(name=PAPER_FK)) == OWNER:
        conn.exec_driver_sql(f"ALTER TABLE public.questions DROP CONSTRAINT {PAPER_FK}")
    for table, columns in INDEXES.items():
        for column in columns:
            name = f"ix_{table}_{column}"
            if conn.scalar(sa.text("""
                SELECT obj_description(indexrelid, 'pg_class') FROM pg_index
                WHERE indexrelid=to_regclass(:name) AND indrelid=to_regclass(:table)
            """), dict(name=name, table=table)) == OWNER:
                conn.exec_driver_sql(f"DROP INDEX public.{name}")
