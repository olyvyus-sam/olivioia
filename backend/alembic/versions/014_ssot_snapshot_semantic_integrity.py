"""Semantic snapshot fingerprints and snapshot-member artifact constraints.

Revision ID: 014
Revises: 013
"""

from alembic import op

revision = "014"
down_revision = "013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE exam_ssot_snapshots ADD COLUMN IF NOT EXISTS content_fingerprint VARCHAR(64)")
    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_ssot_semantic_fingerprint
        ON exam_ssot_snapshots (exam_id, position_id, notice_id, content_fingerprint)
        WHERE content_fingerprint IS NOT NULL
    """)
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_artifact_snapshot_scope() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE snap RECORD;
        BEGIN
            IF TG_OP = 'UPDATE' AND pg_trigger_depth() > 1 THEN
                -- Foreign-key SET NULL actions when a parent is deleted must
                -- not be mistaken for an application re-scope of history.
                RETURN NEW;
            END IF;
            IF NEW.ssot_snapshot_id IS NULL THEN
                IF NEW.exam_id IS NOT NULL AND TG_TABLE_NAME IN (
                    'study_plans', 'questions', 'study_summaries', 'simulated_exams',
                    'flashcards', 'study_session_guides'
                ) THEN
                    -- Keep existing history readable, but do not permit a new
                    -- contextual artifact without its auditable SSOT version.
                    IF TG_OP = 'INSERT' OR NEW.exam_id IS DISTINCT FROM OLD.exam_id THEN
                        RAISE EXCEPTION 'Contextual artifact requires an SSOT snapshot' USING ERRCODE = '23514';
                    END IF;
                END IF;
                RETURN NEW;
            END IF;

            SELECT id, exam_id, notice_id, position_id, official_facts_json
              INTO snap
              FROM exam_ssot_snapshots WHERE id = NEW.ssot_snapshot_id;
            IF snap.id IS NULL OR NEW.exam_id IS DISTINCT FROM snap.exam_id THEN
                RAISE EXCEPTION 'Artifact exam does not match SSOT snapshot' USING ERRCODE = '23514';
            END IF;

            -- StudyPlan is the only artifact table with notice_id and position_id.
            -- Keep field access inside the branch; referencing NEW.notice_id in a
            -- compound expression raises a record-field error for other tables.
            IF TG_TABLE_NAME = 'study_plans' THEN
                IF NEW.notice_id IS DISTINCT FROM snap.notice_id
                   OR NEW.position_id IS DISTINCT FROM snap.position_id THEN
                    RAISE EXCEPTION 'Study plan notice or position does not match SSOT snapshot' USING ERRCODE = '23514';
                END IF;
            END IF;

            IF TG_TABLE_NAME IN ('questions', 'study_summaries', 'flashcards', 'study_session_guides') THEN
                IF NEW.discipline_id IS NULL OR NEW.topic_id IS NULL OR NOT EXISTS (
                    SELECT 1
                      FROM jsonb_array_elements(
                          COALESCE(snap.official_facts_json->'validated_disciplines', '[]'::jsonb)
                      ) AS d
                      CROSS JOIN LATERAL jsonb_array_elements(
                          COALESCE(d.value->'topics', '[]'::jsonb)
                      ) AS st
                      JOIN topics t ON t.id = NEW.topic_id
                      JOIN disciplines dis ON dis.id = t.discipline_id
                      JOIN documents ev ON ev.id = t.evidence_document_id
                     WHERE d.value->>'id' = NEW.discipline_id::text
                       AND st.value->>'id' = NEW.topic_id::text
                       AND st.value->>'validation_status' = 'VALIDATED'
                       AND st.value->>'evidence_document_id' = t.evidence_document_id::text
                       AND t.discipline_id = NEW.discipline_id
                       AND t.validation_status = 'VALIDATED'
                       AND (t.scope_position_id IS NULL OR t.scope_position_id = snap.position_id)
                       AND dis.notice_id = snap.notice_id
                       AND ev.exam_id = snap.exam_id
                       AND ev.official_notice_id = snap.notice_id
                       AND ev.official_verification_status = 'verified'
                       AND ev.metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
                       AND ev.metadata_payload->>'doc_category' IN ('EDITAL_PRINCIPAL', 'EDITAL_COMPLEMENTAR')
                       AND (
                           ev.metadata_payload->>'position_id' IS NULL
                           OR ev.metadata_payload->>'position_id' = snap.position_id::text
                       )
                ) THEN
                    RAISE EXCEPTION 'Official artifact topic, evidence, or notice is incompatible with SSOT snapshot'
                        USING ERRCODE = '23514';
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
        CREATE OR REPLACE FUNCTION prevent_ssot_snapshot_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
                -- Permit a parent exam's declared cascading deletion while
                -- rejecting direct removal of an immutable historical snapshot.
                RETURN OLD;
            END IF;
            RAISE EXCEPTION 'SSOT snapshots are immutable' USING ERRCODE = '23514';
        END;
        $$
    """)
    op.execute("DROP TRIGGER IF EXISTS trg_ssot_snapshots_immutable ON exam_ssot_snapshots")
    op.execute("""
        CREATE TRIGGER trg_ssot_snapshots_immutable
        BEFORE UPDATE OR DELETE ON exam_ssot_snapshots
        FOR EACH ROW EXECUTE FUNCTION prevent_ssot_snapshot_mutation()
    """)


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS trg_ssot_snapshots_immutable ON exam_ssot_snapshots")
    op.execute("DROP FUNCTION IF EXISTS prevent_ssot_snapshot_mutation()")
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_artifact_snapshot_scope() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE snap RECORD;
        BEGIN
            IF NEW.ssot_snapshot_id IS NULL THEN
                IF NEW.exam_id IS NOT NULL AND TG_TABLE_NAME IN ('study_plans', 'questions', 'study_summaries', 'simulated_exams', 'flashcards', 'study_session_guides') THEN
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
    op.execute("DROP INDEX IF EXISTS ix_ssot_semantic_fingerprint")
    op.execute("ALTER TABLE exam_ssot_snapshots DROP COLUMN IF EXISTS content_fingerprint")
