"""B1 Security (Admin MFA TOTP + CSRF) and B2.1 (users.cpf/cpf_hmac schema parity).

Revision ID: 018_b1_security_mfa_csrf
Revises: 017_cc_etapa02
Create Date: 2026-12-25
"""

from alembic import op

revision = "018_b1_security_mfa_csrf"
down_revision = "017_cc_etapa02"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # B2.1 — Ensure users.cpf and users.cpf_hmac exist in fresh Alembic databases
    # without altering or removing constraints on existing databases.
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS cpf VARCHAR(14);")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS cpf_hmac VARCHAR(64);")
    op.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_cpf ON users (cpf) WHERE cpf IS NOT NULL;")
    op.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_cpf_hmac ON users (cpf_hmac) WHERE cpf_hmac IS NOT NULL;")


    op.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS paper_id UUID;")
    op.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_number_in_paper INTEGER;")
    op.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS is_annulled BOOLEAN NOT NULL DEFAULT FALSE;")
    op.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS answer_changed BOOLEAN NOT NULL DEFAULT FALSE;")
    op.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64);")
    op.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS taxonomic_metadata JSONB NOT NULL DEFAULT '{}'::jsonb;")
    op.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS review_status VARCHAR(50) NOT NULL DEFAULT 'approved';")

    # B1.1 — Admin MFA TOTP credentials (encrypted secret at rest, anti-replay, lockout, recovery codes hashes)
    op.execute("""
        CREATE TABLE IF NOT EXISTS admin_mfa_credentials (
            id UUID PRIMARY KEY,
            user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            encrypted_secret TEXT NOT NULL,
            is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
            confirmed_at TIMESTAMPTZ NULL,
            last_totp_step BIGINT NULL,
            failed_attempts INTEGER NOT NULL DEFAULT 0,
            locked_until TIMESTAMPTZ NULL,
            recovery_codes_hashes JSONB NOT NULL DEFAULT '[]'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    """)
    op.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_admin_mfa_credentials_user_id ON admin_mfa_credentials (user_id);")


    # B2.1 — Ensure any ORM tables missing from legacy pre-Alembic migrations (e.g. subscriptions,
    # subscription_plans) are provisioned idempotently on fresh empty databases (checkfirst=True).
    from app.core.database import Base
    import app.models  # noqa: F401
    Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)

    # B1.2 — Session-bound CSRF token hash + MFA timestamp on admin_sessions
    op.execute("ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS csrf_token_hash VARCHAR(128);")
    op.execute("ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS mfa_verified_at TIMESTAMPTZ NULL;")


def downgrade() -> None:
    op.execute("ALTER TABLE admin_sessions DROP COLUMN IF EXISTS mfa_verified_at;")
    op.execute("ALTER TABLE admin_sessions DROP COLUMN IF EXISTS csrf_token_hash;")
    op.execute("DROP TABLE IF EXISTS admin_mfa_credentials;")
