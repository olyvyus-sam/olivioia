"""Cancellation / withdrawal / manual refund lifecycle.

Revision ID: 025_cancellation_requests
Revises: 024_commercial_schema
Create Date: 2026-12-29
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "025_cancellation_requests"
down_revision = "024_commercial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())
    if "subscription_cancellation_requests" not in tables:
        op.create_table(
            "subscription_cancellation_requests",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("protocol", sa.String(length=40), nullable=False, unique=True),
            sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("subscription_id", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("contract_id", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("contract_number", sa.String(length=60), nullable=True),
            sa.Column("request_type", sa.String(length=40), nullable=False, server_default="cancellation"),
            sa.Column("status", sa.String(length=50), nullable=False, server_default="requested"),
            sa.Column("reason", sa.Text(), nullable=False, server_default=""),
            sa.Column("within_withdrawal_window", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("withdrawal_reference_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("withdrawal_deadline_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("payment_confirmed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("access_starts_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("access_expires_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("amount_paid_cents", sa.Integer(), nullable=True),
            sa.Column("payment_method", sa.String(length=80), nullable=True),
            sa.Column("decision", sa.String(length=50), nullable=True),
            sa.Column("decision_reason", sa.Text(), nullable=True),
            sa.Column("approved_by", sa.String(length=160), nullable=True),
            sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("rejection_reason", sa.Text(), nullable=True),
            sa.Column("refund_method", sa.String(length=80), nullable=True),
            sa.Column("refund_reference", sa.String(length=160), nullable=True),
            sa.Column("refund_amount_cents", sa.Integer(), nullable=True),
            sa.Column("refund_proof_note", sa.Text(), nullable=True),
            sa.Column("refund_operator", sa.String(length=160), nullable=True),
            sa.Column("refund_completed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("idempotency_key", sa.String(length=120), nullable=True),
            sa.Column("details_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
            sa.UniqueConstraint("user_id", "idempotency_key", name="uq_cancellation_user_idempotency"),
        )
    existing_indexes = {idx["name"] for idx in inspector.get_indexes("subscription_cancellation_requests")} if "subscription_cancellation_requests" in tables else set()
    for name, cols in (
        ("ix_subscription_cancellation_requests_protocol", ["protocol"]),
        ("ix_subscription_cancellation_requests_user_id", ["user_id"]),
        ("ix_subscription_cancellation_requests_subscription_id", ["subscription_id"]),
        ("ix_subscription_cancellation_requests_contract_id", ["contract_id"]),
        ("ix_subscription_cancellation_requests_status", ["status"]),
        ("ix_subscription_cancellation_requests_id", ["id"]),
    ):
        if name not in existing_indexes:
            op.create_index(name, "subscription_cancellation_requests", cols, unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "subscription_cancellation_requests" in set(inspector.get_table_names()):
        op.drop_table("subscription_cancellation_requests")
