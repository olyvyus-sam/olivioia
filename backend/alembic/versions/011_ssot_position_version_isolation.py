"""ssot phase 01: enforce exam, position, specialty and document version isolation

Revision ID: 011
Revises: 010
Create Date: 2026-12-08 19:35:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "011"
down_revision = "010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Enriquecimento não-destrutivo de exam_positions (código, área, especialidade, localidade, status)
    op.execute("ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS position_code VARCHAR(80)")
    op.execute("ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS area VARCHAR(180)")
    op.execute("ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS specialty VARCHAR(200)")
    op.execute("ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS locality VARCHAR(180)")
    op.execute(
        "ALTER TABLE exam_positions ADD COLUMN IF NOT EXISTS validation_status VARCHAR(40) NOT NULL DEFAULT 'LEGACY_UNVERIFIED'"
    )

    # 2. Enriquecimento não-destrutivo de disciplines (evidência documental e status de validação)
    op.execute(
        "ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS validation_status VARCHAR(40) NOT NULL DEFAULT 'LEGACY_UNVERIFIED'"
    )
    op.execute(
        "ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS evidence_document_id UUID REFERENCES documents(id) ON DELETE SET NULL"
    )
    op.execute("ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS evidence_page INTEGER")
    op.execute("ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS evidence_excerpt TEXT")

    # 3. Enriquecimento não-destrutivo de topics (evidência, status e escopo opcional por cargo)
    op.execute(
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS validation_status VARCHAR(40) NOT NULL DEFAULT 'LEGACY_UNVERIFIED'"
    )
    op.execute(
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS evidence_document_id UUID REFERENCES documents(id) ON DELETE SET NULL"
    )
    op.execute("ALTER TABLE topics ADD COLUMN IF NOT EXISTS evidence_page INTEGER")
    op.execute("ALTER TABLE topics ADD COLUMN IF NOT EXISTS evidence_excerpt TEXT")
    op.execute(
        "ALTER TABLE topics ADD COLUMN IF NOT EXISTS scope_position_id UUID REFERENCES exam_positions(id) ON DELETE CASCADE"
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_topics_scope_position_id ON topics(scope_position_id)")

    # 4. Tabela associativa explícita: Concurso + Versão do Edital + Cargo/Especialidade <-> Disciplina
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS position_disciplines (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            notice_id UUID NOT NULL REFERENCES exam_notices(id) ON DELETE CASCADE,
            position_id UUID NOT NULL REFERENCES exam_positions(id) ON DELETE CASCADE,
            discipline_id UUID NOT NULL REFERENCES disciplines(id) ON DELETE CASCADE,
            scope_type VARCHAR(30) NOT NULL DEFAULT 'SPECIFIC',
            weight_override DOUBLE PRECISION NULL,
            question_count_override INTEGER NULL,
            validation_status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
            evidence_document_id UUID NULL REFERENCES documents(id) ON DELETE SET NULL,
            evidence_page INTEGER NULL,
            evidence_excerpt TEXT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_pos_disc_notice UNIQUE (notice_id, position_id, discipline_id)
        )
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_pos_disc_exam_pos ON position_disciplines(exam_id, position_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_pos_disc_notice ON position_disciplines(notice_id, position_id)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_pos_disc_discipline ON position_disciplines(discipline_id)")

    # 5. Evolução de exam_ssot_snapshots para escopo explícito por (exam_id, position_id, notice_id, ssot_version)
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS exam_ssot_snapshots (
            id UUID PRIMARY KEY,
            exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
            position_id UUID NULL REFERENCES exam_positions(id) ON DELETE SET NULL,
            notice_id UUID NULL REFERENCES exam_notices(id) ON DELETE SET NULL,
            document_version INTEGER NOT NULL DEFAULT 1,
            ssot_version INTEGER NOT NULL DEFAULT 1,
            state VARCHAR(60) NOT NULL DEFAULT 'RECEIVED',
            has_validated_positions BOOLEAN NOT NULL DEFAULT FALSE,
            has_validated_syllabus BOOLEAN NOT NULL DEFAULT FALSE,
            has_validated_exam_rules BOOLEAN NOT NULL DEFAULT FALSE,
            has_validated_test_date BOOLEAN NOT NULL DEFAULT FALSE,
            is_non_objective_selection BOOLEAN NOT NULL DEFAULT FALSE,
            evidence_coverage_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
            readiness_matrix_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            official_facts_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            exam_rules_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            validation_report_json JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
        """
    )
    op.execute(
        "ALTER TABLE exam_ssot_snapshots ADD COLUMN IF NOT EXISTS notice_id UUID REFERENCES exam_notices(id) ON DELETE SET NULL"
    )
    op.execute(
        "ALTER TABLE exam_ssot_snapshots ADD COLUMN IF NOT EXISTS document_version INTEGER NOT NULL DEFAULT 1"
    )
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS uq_ssot_scope_version ON exam_ssot_snapshots (
            exam_id,
            COALESCE(position_id, '00000000-0000-0000-0000-000000000000'::uuid),
            COALESCE(notice_id, '00000000-0000-0000-0000-000000000000'::uuid),
            ssot_version
        )
        """
    )
    op.execute("CREATE INDEX IF NOT EXISTS ix_ssot_exam_pos_notice ON exam_ssot_snapshots(exam_id, position_id, notice_id)")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_ssot_scope_version")
    op.execute("DROP INDEX IF EXISTS ix_ssot_exam_pos_notice")
    op.execute("ALTER TABLE exam_ssot_snapshots DROP COLUMN IF EXISTS document_version")
    op.execute("ALTER TABLE exam_ssot_snapshots DROP COLUMN IF EXISTS notice_id")

    op.execute("DROP TABLE IF EXISTS position_disciplines")

    op.execute("DROP INDEX IF EXISTS ix_topics_scope_position_id")
    op.execute("ALTER TABLE topics DROP COLUMN IF EXISTS scope_position_id")
    op.execute("ALTER TABLE topics DROP COLUMN IF EXISTS evidence_excerpt")
    op.execute("ALTER TABLE topics DROP COLUMN IF EXISTS evidence_page")
    op.execute("ALTER TABLE topics DROP COLUMN IF EXISTS evidence_document_id")
    op.execute("ALTER TABLE topics DROP COLUMN IF EXISTS validation_status")

    op.execute("ALTER TABLE disciplines DROP COLUMN IF EXISTS evidence_excerpt")
    op.execute("ALTER TABLE disciplines DROP COLUMN IF EXISTS evidence_page")
    op.execute("ALTER TABLE disciplines DROP COLUMN IF EXISTS evidence_document_id")
    op.execute("ALTER TABLE disciplines DROP COLUMN IF EXISTS validation_status")

    op.execute("ALTER TABLE exam_positions DROP COLUMN IF EXISTS validation_status")
    op.execute("ALTER TABLE exam_positions DROP COLUMN IF EXISTS locality")
    op.execute("ALTER TABLE exam_positions DROP COLUMN IF EXISTS specialty")
    op.execute("ALTER TABLE exam_positions DROP COLUMN IF EXISTS area")
    op.execute("ALTER TABLE exam_positions DROP COLUMN IF EXISTS position_code")
