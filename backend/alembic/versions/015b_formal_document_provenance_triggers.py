"""Formal 10-dimension documentary provenance triggers (Etapa 5-A.1).

Separates official institutional verification from pedagogical eligibility for
user-uploaded and synthetic documents, and enforces at the PostgreSQL trigger
level that `upload://` URIs can NEVER be used as official verification.

Revision ID: 015b
Revises: 015
Create Date: 2026-12-25
"""

from alembic import op

revision = "015b"
down_revision = "015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Hard DB-level guard: official_verification_status='verified' can NEVER use upload://
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_no_upload_uri_official_verification()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF NEW.official_verification_status = 'verified'
               AND (NEW.official_source_url IS NULL OR NEW.official_source_url ~* '^upload://') THEN
                RAISE EXCEPTION 'Official verification prohibits upload:// URIs and requires a real institutional URL'
                    USING ERRCODE = '23514';
            END IF;
            RETURN NEW;
        END;
        $$
    """)
    op.execute("DROP TRIGGER IF EXISTS trg_documents_no_upload_official ON documents")
    op.execute("""
        CREATE TRIGGER trg_documents_no_upload_official
        BEFORE INSERT OR UPDATE OF official_verification_status, official_source_url
        ON documents FOR EACH ROW EXECUTE FUNCTION enforce_no_upload_uri_official_verification()
    """)

    # 2. Update position_disciplines evidence trigger:
    #    Accept EITHER (a) verified official institutional doc (without upload://)
    #    OR (b) user-uploaded / synthetic doc formally authorized for pedagogical use (NOT classified as official).
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_verified_ssot_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE evidence_eligible BOOLEAN;
        BEGIN
            IF NEW.validation_status <> 'VALIDATED' THEN
                RETURN NEW;
            END IF;
            IF NEW.evidence_document_id IS NULL THEN
                NEW.validation_status := 'LEGACY_UNVERIFIED';
                RETURN NEW;
            END IF;
            SELECT (
                d.exam_id = NEW.exam_id
                AND d.official_notice_id = NEW.notice_id
                AND d.metadata_payload->>'doc_category' IN ('EDITAL_PRINCIPAL', 'EDITAL_COMPLEMENTAR')
                AND (d.official_source_url IS NULL OR d.official_source_url !~* '^upload://')
                AND (
                    (
                        d.official_verification_status = 'verified'
                        AND d.official_source_url IS NOT NULL
                        AND d.metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
                    )
                    OR (
                        d.official_verification_status IN ('pending', 'unverified')
                        AND d.metadata_payload->'provenance'->>'6_syllabus_validation_status' = 'validated'
                        AND d.metadata_payload->'provenance'->>'9_pedagogical_eligibility' IN (
                            'eligible_user_scope',
                            'eligible_synthetic_sandbox'
                        )
                    )
                )
            )
              INTO evidence_eligible
              FROM documents d WHERE d.id = NEW.evidence_document_id;
            IF evidence_eligible IS DISTINCT FROM TRUE THEN
                RAISE EXCEPTION 'Validated position-discipline link requires verified official or formally eligible pedagogical evidence in the same notice'
                    USING ERRCODE = '23514';
            END IF;
            RETURN NEW;
        END;
        $$
    """)

    # 3. Update topics evidence trigger with the exact same formal separation
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_verified_topic_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE evidence_eligible BOOLEAN;
        BEGIN
            IF NEW.validation_status <> 'VALIDATED' THEN
                RETURN NEW;
            END IF;
            IF NEW.evidence_document_id IS NULL THEN
                NEW.validation_status := 'LEGACY_UNVERIFIED';
                RETURN NEW;
            END IF;
            SELECT (
                d.exam_id = n.exam_id
                AND d.official_notice_id = dis.notice_id
                AND d.metadata_payload->>'doc_category' IN ('EDITAL_PRINCIPAL', 'EDITAL_COMPLEMENTAR')
                AND (d.official_source_url IS NULL OR d.official_source_url !~* '^upload://')
                AND (
                    (
                        d.official_verification_status = 'verified'
                        AND d.official_source_url IS NOT NULL
                        AND d.metadata_payload->'is_shared_catalog' IS NOT DISTINCT FROM 'true'::jsonb
                    )
                    OR (
                        d.official_verification_status IN ('pending', 'unverified')
                        AND d.metadata_payload->'provenance'->>'6_syllabus_validation_status' = 'validated'
                        AND d.metadata_payload->'provenance'->>'9_pedagogical_eligibility' IN (
                            'eligible_user_scope',
                            'eligible_synthetic_sandbox'
                        )
                    )
                )
            )
              INTO evidence_eligible
              FROM disciplines dis
              JOIN exam_notices n ON n.id = dis.notice_id
              JOIN documents d ON d.id = NEW.evidence_document_id
             WHERE dis.id = NEW.discipline_id;
            IF evidence_eligible IS DISTINCT FROM TRUE THEN
                RAISE EXCEPTION 'Validated topic requires verified official or formally eligible pedagogical evidence in the same notice'
                    USING ERRCODE = '23514';
            END IF;
            RETURN NEW;
        END;
        $$
    """)


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS trg_documents_no_upload_official ON documents")
    op.execute("DROP FUNCTION IF EXISTS enforce_no_upload_uri_official_verification()")
    op.execute("""
        CREATE OR REPLACE FUNCTION enforce_verified_ssot_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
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
