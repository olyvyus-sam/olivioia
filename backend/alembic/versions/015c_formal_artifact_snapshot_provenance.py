"""Align enforce_artifact_snapshot_scope trigger with formal 10-dimension provenance (Etapa 5-A.1).

Allows questions, study_summaries, flashcards, and study_session_guides to reference
either verified official institutional documents (without upload://) or user-uploaded /
synthetic documents formally authorized for pedagogical use, without faking
official_verification_status='verified'.

Revision ID: 015c
Revises: 015b
Create Date: 2026-12-25
"""

from alembic import op

revision = "015c"
down_revision = "015b"
branch_labels = None
depends_on = None


def upgrade() -> None:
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
            IF TG_TABLE_NAME = 'study_plans' THEN
                IF NEW.notice_id IS DISTINCT FROM snap.notice_id OR NEW.position_id IS DISTINCT FROM snap.position_id THEN
                    RAISE EXCEPTION 'Study plan notice or position does not match SSOT snapshot' USING ERRCODE = '23514';
                END IF;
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
                      AND (ev.official_source_url IS NULL OR ev.official_source_url !~* '^upload://')
                      AND (
                          (
                              ev.official_verification_status = 'verified'
                              AND ev.official_source_url IS NOT NULL
                              AND ev.metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
                          )
                          OR (
                              ev.official_verification_status IN ('pending', 'unverified')
                              AND ev.metadata_payload->'provenance'->>'6_syllabus_validation_status' = 'validated'
                              AND ev.metadata_payload->'provenance'->>'9_pedagogical_eligibility' IN (
                                  'eligible_user_scope',
                                  'eligible_synthetic_sandbox'
                              )
                          )
                      )
                ) THEN
                    RAISE EXCEPTION 'Artifact topic, evidence, or notice is incompatible with SSOT snapshot' USING ERRCODE = '23514';
                END IF;
            END IF;
            RETURN NEW;
        END;
        $$
    """)


def downgrade() -> None:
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
