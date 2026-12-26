"""Require verified document provenance and scope contextual artifacts.

Revision ID: 013
Revises: 012
"""

from alembic import op

revision = "013"
down_revision = "012"
branch_labels = None
depends_on = None


def _add_constraint_once(table: str, name: str, definition: str) -> None:
    op.execute(f"""
        DO $$ BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint c
                JOIN pg_class t ON t.oid = c.conrelid
                WHERE c.conname = '{name}' AND t.relname = '{table}'
            ) THEN
                ALTER TABLE {table} ADD CONSTRAINT {name} {definition};
            END IF;
        END $$
    """)


def upgrade() -> None:
    op.execute("""
        ALTER TABLE documents
            ADD COLUMN IF NOT EXISTS official_notice_id UUID REFERENCES exam_notices(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS official_verification_status VARCHAR(16) NOT NULL DEFAULT 'pending',
            ADD COLUMN IF NOT EXISTS official_verification_method VARCHAR(24),
            ADD COLUMN IF NOT EXISTS official_source_url TEXT,
            ADD COLUMN IF NOT EXISTS official_verified_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS official_verified_by UUID REFERENCES users(id) ON DELETE SET NULL
    """)
    _add_constraint_once("documents", "ck_documents_official_verification", """CHECK (
            official_verification_status IN ('pending', 'verified', 'rejected')
            AND (official_verification_status <> 'verified' OR (
                official_notice_id IS NOT NULL AND exam_id IS NOT NULL
                AND official_verified_at IS NOT NULL AND official_source_url IS NOT NULL
                AND official_verification_method IS NOT NULL
                AND official_verification_method IN ('reviewed_source', 'official_research')
                AND metadata_payload->>'doc_category' IS NOT NULL
                AND metadata_payload->>'doc_category' IN ('EDITAL_PRINCIPAL', 'EDITAL_COMPLEMENTAR')
                AND metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
            ))
        ) NOT VALID""")
    op.execute("ALTER TABLE study_session_guides ADD COLUMN IF NOT EXISTS ssot_snapshot_id UUID")
    _add_constraint_once(
        "study_session_guides", "fk_study_session_guides_ssot_snapshot",
        "FOREIGN KEY (ssot_snapshot_id) REFERENCES exam_ssot_snapshots(id) ON DELETE SET NULL NOT VALID",
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_study_session_guides_ssot_snapshot_id ON study_session_guides (ssot_snapshot_id)")
    for table in ("study_plans", "questions", "study_summaries", "simulated_exams", "flashcards", "study_session_guides"):
        op.execute(f"""
            ALTER TABLE {table} ADD COLUMN IF NOT EXISTS ssot_snapshot_id UUID
        """)
        _add_constraint_once(
            table, f"fk_{table}_ssot_snapshot",
            "FOREIGN KEY (ssot_snapshot_id) REFERENCES exam_ssot_snapshots(id) ON DELETE SET NULL NOT VALID",
        )
        op.execute(
            f"CREATE INDEX IF NOT EXISTS ix_{table}_ssot_snapshot_id ON {table} (ssot_snapshot_id)"
        )
    op.execute("""
        ALTER TABLE study_summaries
            ADD COLUMN IF NOT EXISTS artifact_origin VARCHAR(20) NOT NULL DEFAULT 'legacy'
    """)
    _add_constraint_once(
        "study_summaries", "ck_study_summaries_artifact_origin",
        "CHECK (artifact_origin IN ('legacy', 'official', 'user_authored', 'free_generated')) NOT VALID",
    )
    op.execute("ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS artifact_origin VARCHAR(20) NOT NULL DEFAULT 'legacy'")
    _add_constraint_once(
        "flashcards", "ck_flashcards_artifact_origin",
        "CHECK (artifact_origin IN ('legacy', 'official', 'user_authored', 'free_generated')) NOT VALID",
    )

    for table, name, columns in (
        ("exam_notices", "uq_exam_notices_id_exam", "id, exam_id"),
        ("exam_positions", "uq_exam_positions_id_notice", "id, notice_id"),
        ("disciplines", "uq_disciplines_id_notice", "id, notice_id"),
        ("documents", "uq_documents_id_exam_notice", "id, exam_id, official_notice_id"),
        ("topics", "uq_topics_id_discipline", "id, discipline_id"),
    ):
        op.execute(f"CREATE UNIQUE INDEX IF NOT EXISTS {name} ON {table} ({columns})")

    for table, name, local, target in (
        ("documents", "fk_documents_official_notice_exam", "official_notice_id, exam_id", "exam_notices (id, exam_id)"),
        ("position_disciplines", "fk_position_disciplines_notice_exam", "notice_id, exam_id", "exam_notices (id, exam_id)"),
        ("position_disciplines", "fk_position_disciplines_position_notice", "position_id, notice_id", "exam_positions (id, notice_id)"),
        ("position_disciplines", "fk_position_disciplines_discipline_notice", "discipline_id, notice_id", "disciplines (id, notice_id)"),
        ("position_disciplines", "fk_position_disciplines_evidence_scope", "evidence_document_id, exam_id, notice_id", "documents (id, exam_id, official_notice_id)"),
        ("study_plans", "fk_study_plans_notice_exam", "notice_id, exam_id", "exam_notices (id, exam_id)"),
        ("study_plans", "fk_study_plans_position_notice", "position_id, notice_id", "exam_positions (id, notice_id)"),
        ("topics", "fk_topics_parent_discipline", "parent_topic_id, discipline_id", "topics (id, discipline_id)"),
        ("questions", "fk_questions_topic_discipline", "topic_id, discipline_id", "topics (id, discipline_id)"),
    ):
        # Keep legacy rows for audit; PostgreSQL checks all new references.
        _add_constraint_once(
            table, name,
            f"FOREIGN KEY ({local}) REFERENCES {target} NOT VALID",
        )

    _add_constraint_once("position_disciplines", "ck_position_disciplines_validation_status", """CHECK (
            validation_status IN ('RECEIVED', 'EXTRACTED', 'CANDIDATE', 'PENDING',
                                  'INCONCLUSIVE', 'CONFLICTING', 'VALIDATED',
                                  'SUPERSEDED', 'NOT_APPLICABLE', 'LEGACY_UNVERIFIED')
          ) NOT VALID""")
    _add_constraint_once("position_disciplines", "ck_position_disciplines_scope_type", """CHECK (
            scope_type IN ('COMMON_ALL', 'COMMON_GROUP', 'SPECIFIC', 'SPECIALTY_SPECIFIC')
          ) NOT VALID""")
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_topic_position_scope() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF NEW.scope_position_id IS NOT NULL AND NOT EXISTS (
                SELECT 1 FROM disciplines d JOIN exam_positions p ON p.notice_id = d.notice_id
                WHERE d.id = NEW.discipline_id AND p.id = NEW.scope_position_id
            ) THEN
                RAISE EXCEPTION 'Incompatible topic position and discipline' USING ERRCODE = '23514';
            END IF;
            RETURN NEW;
        END;
        $$
    """)
    op.execute("DROP TRIGGER IF EXISTS trg_topic_position_scope ON topics")
    op.execute("""
        CREATE TRIGGER trg_topic_position_scope BEFORE INSERT OR UPDATE OF discipline_id, scope_position_id
        ON topics FOR EACH ROW EXECUTE FUNCTION enforce_topic_position_scope()
    """)
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_verified_ssot_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE evidence_verified BOOLEAN;
        BEGIN
            IF NEW.validation_status <> 'VALIDATED' THEN
                RETURN NEW;
            END IF;
            IF NEW.evidence_document_id IS NULL THEN
                -- FK-driven source removal downgrades the link instead of
                -- leaving a validated assertion without documentary evidence.
                NEW.validation_status := 'LEGACY_UNVERIFIED';
                RETURN NEW;
            END IF;
            SELECT d.official_verification_status = 'verified'
                AND d.official_notice_id = NEW.notice_id
                AND d.exam_id = NEW.exam_id
                AND d.metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
                AND d.metadata_payload->>'doc_category' IN ('EDITAL_PRINCIPAL', 'EDITAL_COMPLEMENTAR')
              INTO evidence_verified
              FROM documents d WHERE d.id = NEW.evidence_document_id;
            IF evidence_verified IS DISTINCT FROM TRUE THEN
                RAISE EXCEPTION 'Validated position-discipline link requires verified official evidence in the same notice'
                    USING ERRCODE = '23514';
            END IF;
            RETURN NEW;
        END;
        $$
    """)
    op.execute("DROP TRIGGER IF EXISTS trg_position_discipline_verified_evidence ON position_disciplines")
    op.execute("""
        CREATE TRIGGER trg_position_discipline_verified_evidence
        BEFORE INSERT OR UPDATE OF validation_status, evidence_document_id, exam_id, notice_id
        ON position_disciplines FOR EACH ROW EXECUTE FUNCTION enforce_verified_ssot_evidence()
    """)
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_verified_topic_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE evidence_verified BOOLEAN;
        BEGIN
            IF NEW.validation_status <> 'VALIDATED' THEN
                RETURN NEW;
            END IF;
            IF NEW.evidence_document_id IS NULL THEN
                NEW.validation_status := 'LEGACY_UNVERIFIED';
                RETURN NEW;
            END IF;
            SELECT d.official_verification_status = 'verified'
                AND d.official_notice_id = dis.notice_id
                AND d.exam_id = n.exam_id
                AND d.metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
                AND d.metadata_payload->>'doc_category' IN ('EDITAL_PRINCIPAL', 'EDITAL_COMPLEMENTAR')
              INTO evidence_verified
              FROM disciplines dis
              JOIN exam_notices n ON n.id = dis.notice_id
              JOIN documents d ON d.id = NEW.evidence_document_id
             WHERE dis.id = NEW.discipline_id;
            IF evidence_verified IS DISTINCT FROM TRUE THEN
                RAISE EXCEPTION 'Validated topic requires verified official evidence in the same notice'
                    USING ERRCODE = '23514';
            END IF;
            RETURN NEW;
        END;
        $$
    """)
    op.execute("DROP TRIGGER IF EXISTS trg_topic_verified_evidence ON topics")
    op.execute("""
        CREATE TRIGGER trg_topic_verified_evidence
        BEFORE INSERT OR UPDATE OF validation_status, evidence_document_id, discipline_id
        ON topics FOR EACH ROW EXECUTE FUNCTION enforce_verified_topic_evidence()
    """)
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_artifact_snapshot_scope() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE snap RECORD;
        BEGIN
            IF NEW.ssot_snapshot_id IS NULL THEN
                IF NEW.exam_id IS NOT NULL AND TG_TABLE_NAME IN ('study_plans', 'questions', 'study_summaries', 'simulated_exams', 'flashcards', 'study_session_guides') THEN
                    -- Legacy contextual rows remain readable, but new writes cannot
                    -- assert official scope without an auditable SSOT version.
                    IF TG_OP = 'INSERT' OR NEW.exam_id IS DISTINCT FROM OLD.exam_id THEN
                        RAISE EXCEPTION 'Contextual artifact requires an SSOT snapshot' USING ERRCODE = '23514';
                    END IF;
                END IF;
                RETURN NEW;
            END IF;
            SELECT id, exam_id, notice_id, position_id INTO snap
              FROM exam_ssot_snapshots WHERE id = NEW.ssot_snapshot_id;
            IF snap.id IS NULL OR NEW.exam_id IS DISTINCT FROM snap.exam_id THEN
                RAISE EXCEPTION 'Artifact exam does not match SSOT snapshot' USING ERRCODE = '23514';
            END IF;
            IF TG_TABLE_NAME = 'study_plans' AND
               (NEW.notice_id IS DISTINCT FROM snap.notice_id OR NEW.position_id IS DISTINCT FROM snap.position_id) THEN
                RAISE EXCEPTION 'Study plan notice or position does not match SSOT snapshot' USING ERRCODE = '23514';
            END IF;
            IF TG_TABLE_NAME IN ('questions', 'study_summaries', 'flashcards', 'study_session_guides') THEN
                IF NEW.discipline_id IS NULL OR NEW.topic_id IS NULL OR NOT EXISTS (
                    SELECT 1 FROM topics t
                    JOIN disciplines d ON d.id = t.discipline_id
                    JOIN documents ev ON ev.id = t.evidence_document_id
                    WHERE t.id = NEW.topic_id AND t.discipline_id = NEW.discipline_id
                      AND t.validation_status = 'VALIDATED'
                      AND (t.scope_position_id IS NULL OR t.scope_position_id = snap.position_id)
                      AND d.notice_id = snap.notice_id
                      AND ev.exam_id = snap.exam_id AND ev.official_notice_id = snap.notice_id
                      AND ev.official_verification_status = 'verified'
                      AND ev.metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
                ) THEN
                    RAISE EXCEPTION 'Official artifact topic, evidence, or notice is incompatible with SSOT snapshot' USING ERRCODE = '23514';
                END IF;
            END IF;
            RETURN NEW;
        END;
        $$
    """)
    for table in ("study_plans", "questions", "study_summaries", "simulated_exams", "flashcards", "study_session_guides"):
        op.execute(f"DROP TRIGGER IF EXISTS trg_{table}_snapshot_scope ON {table}")
        op.execute(f"""
            CREATE TRIGGER trg_{table}_snapshot_scope
            BEFORE INSERT OR UPDATE ON {table}
            FOR EACH ROW EXECUTE FUNCTION enforce_artifact_snapshot_scope()
        """)
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_simulated_exam_question_scope() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE question_id_text TEXT;
        BEGIN
            IF NEW.ssot_snapshot_id IS NULL OR NEW.exam_id IS NULL THEN
                RETURN NEW;
            END IF;
            FOR question_id_text IN SELECT jsonb_array_elements_text(NEW.question_ids) LOOP
                IF NOT EXISTS (
                    SELECT 1 FROM questions q
                    WHERE q.id = question_id_text::uuid
                      AND q.exam_id = NEW.exam_id
                      AND q.ssot_snapshot_id = NEW.ssot_snapshot_id
                ) THEN
                    RAISE EXCEPTION 'Simulated exam question does not match exam SSOT snapshot' USING ERRCODE = '23514';
                END IF;
            END LOOP;
            RETURN NEW;
        END;
        $$
    """)
    op.execute("DROP TRIGGER IF EXISTS trg_simulated_exam_question_scope ON simulated_exams")
    op.execute("""
        CREATE TRIGGER trg_simulated_exam_question_scope
        BEFORE INSERT OR UPDATE OF question_ids, exam_id, ssot_snapshot_id ON simulated_exams
        FOR EACH ROW EXECUTE FUNCTION enforce_simulated_exam_question_scope()
    """)


def downgrade() -> None:
    # Remove enforcement only; retain provenance and all student artifact context.
    op.execute("DROP TRIGGER IF EXISTS trg_topic_verified_evidence ON topics")
    op.execute("DROP TRIGGER IF EXISTS trg_position_discipline_verified_evidence ON position_disciplines")
    op.execute("DROP FUNCTION IF EXISTS enforce_verified_topic_evidence()")
    op.execute("DROP FUNCTION IF EXISTS enforce_verified_ssot_evidence()")
    op.execute("DROP TRIGGER IF EXISTS trg_topic_position_scope ON topics")
    op.execute("DROP FUNCTION IF EXISTS enforce_topic_position_scope()")
    op.execute("DROP TRIGGER IF EXISTS trg_simulated_exam_question_scope ON simulated_exams")
    op.execute("DROP FUNCTION IF EXISTS enforce_simulated_exam_question_scope()")
    for table in ("study_plans", "questions", "study_summaries", "simulated_exams", "flashcards", "study_session_guides"):
        op.execute(f"DROP TRIGGER IF EXISTS trg_{table}_snapshot_scope ON {table}")
    op.execute("DROP FUNCTION IF EXISTS enforce_artifact_snapshot_scope()")
    # Provenance, foreign keys, and contextual snapshot ids are retained so a
    # downgrade never erases audit or academic history.
