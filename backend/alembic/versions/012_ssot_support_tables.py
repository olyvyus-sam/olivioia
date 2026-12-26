"""Provision SSOT support tables through Alembic.

Revision ID: 012
Revises: 011
"""

from alembic import op

revision = "012"
down_revision = "011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        ALTER TABLE study_plans
            ADD COLUMN IF NOT EXISTS position_id UUID REFERENCES exam_positions(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS notice_id UUID REFERENCES exam_notices(id) ON DELETE SET NULL
    """)
    op.execute("""
        CREATE INDEX IF NOT EXISTS ix_study_plans_ssot_scope
        ON study_plans (user_id, exam_id, position_id, notice_id)
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS exam_document_dependencies (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            missing_info VARCHAR(160) NOT NULL,
            expected_doc_type VARCHAR(80) NOT NULL,
            source_document_id UUID NULL REFERENCES documents(id) ON DELETE SET NULL,
            source_page INTEGER NULL,
            source_item VARCHAR(120) NULL,
            evidence_excerpt TEXT NULL,
            referenced_urls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            criticality VARCHAR(24) NOT NULL DEFAULT 'CRITICAL',
            resolution_status VARCHAR(40) NOT NULL DEFAULT 'OPEN',
            attempts_count INTEGER NOT NULL DEFAULT 0,
            sources_consulted_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            reason_detail TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS exam_provenance_records (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            entity_type VARCHAR(50) NOT NULL,
            entity_id VARCHAR(80) NULL,
            field_name VARCHAR(80) NOT NULL,
            field_value TEXT NOT NULL,
            document_id UUID NULL REFERENCES documents(id) ON DELETE SET NULL,
            document_sha256 VARCHAR(128) NULL,
            source_url TEXT NULL,
            page_number INTEGER NULL,
            excerpt TEXT NULL,
            extraction_method VARCHAR(60) NOT NULL DEFAULT 'ssot_8layer_validation',
            model_used VARCHAR(80) NULL,
            validation_status VARCHAR(40) NOT NULL DEFAULT 'VALIDATED',
            ssot_version INTEGER NOT NULL DEFAULT 1,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS exam_research_runs (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            trigger_source VARCHAR(50) NOT NULL DEFAULT 'auto_upload',
            status VARCHAR(40) NOT NULL DEFAULT 'COMPLETED',
            urls_inspected_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            documents_discovered_json JSONB NOT NULL DEFAULT '[]'::jsonb,
            dependencies_resolved INTEGER NOT NULL DEFAULT 0,
            duration_ms INTEGER NOT NULL DEFAULT 0,
            error_message TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS exam_conflicts (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            field_name VARCHAR(100) NOT NULL,
            source_a_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            source_b_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
            resolution_note TEXT NULL,
            resolved_by UUID NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)


    for table in (
        "exam_document_dependencies",
        "exam_provenance_records",
        "exam_research_runs",
        "exam_conflicts",
    ):
        op.execute(
            f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS notice_id UUID "
            "REFERENCES exam_notices(id) ON DELETE SET NULL"
        )
        op.execute(f"""
            UPDATE {table} AS record
            SET notice_id = notice.id
            FROM exam_positions AS position
            JOIN exam_notices AS notice ON notice.id = position.notice_id
            WHERE record.notice_id IS NULL
              AND record.position_id = position.id
              AND record.exam_id = notice.exam_id
        """)
        op.execute(
            f"CREATE INDEX IF NOT EXISTS ix_{table}_scope "
            f"ON {table} (exam_id, notice_id, position_id)"
        )


def downgrade() -> None:
    # Older runtime versions may already depend on these tables.
    # Preserve their data when returning to revision 011.
    pass
