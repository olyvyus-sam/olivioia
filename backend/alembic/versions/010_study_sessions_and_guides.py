"""add study session lifecycle fields, study_session_guides cache and session simulado link

Revision ID: 010
Revises: 009
Create Date: 2026-12-04 11:30:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "010"
down_revision = "009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Extensão de study_plan_items para ciclo de vida de Sessão de Estudo + Revisões 1/3/7/14/21
    op.add_column(
        "study_plan_items",
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
    )
    op.add_column(
        "study_plan_items",
        sa.Column("study_seconds", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "study_plan_items",
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "study_plan_items",
        sa.Column("notes", sa.Text(), nullable=True),
    )
    op.add_column(
        "study_plan_items",
        sa.Column("topic_studied", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.add_column(
        "study_plan_items",
        sa.Column("revision_index", sa.Integer(), nullable=True),
    )
    op.add_column(
        "study_plan_items",
        sa.Column(
            "source_item_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("study_plan_items.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.add_column(
        "study_plan_items",
        sa.Column("topic_title", sa.Text(), nullable=True),
    )
    op.add_column(
        "study_plan_items",
        sa.Column("discipline_name", sa.String(length=200), nullable=True),
    )

    op.create_index("ix_study_plan_items_status", "study_plan_items", ["status"])
    op.create_index("ix_study_plan_items_source_item_id", "study_plan_items", ["source_item_id"])

    # Sincroniza itens já concluídos anteriormente
    op.execute("UPDATE study_plan_items SET status = 'completed' WHERE is_completed = true")

    # 2. Tabela de cache de Guias de Estudo com IA por tópico (reutilizado em revisões em 0s)
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("study_session_guides"):
        op.create_table(
            "study_session_guides",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column(
                "user_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "exam_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("exams.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column(
                "discipline_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("disciplines.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column(
                "topic_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("topics.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("topic_key", sa.String(length=255), nullable=False),
            sa.Column("topic_title", sa.Text(), nullable=False),
            sa.Column("discipline_name", sa.String(length=200), nullable=False),
            sa.Column("board_name", sa.String(length=150), nullable=False, server_default="Geral"),
            sa.Column("guide_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
        )
        op.create_index("ix_study_session_guides_user_id", "study_session_guides", ["user_id"])
        op.create_index("ix_study_session_guides_topic_key", "study_session_guides", ["topic_key"])
        op.create_index("ix_study_session_guides_topic_id", "study_session_guides", ["topic_id"])

    # 3. Vínculo de Simulado à Sessão de Estudo + suporte a rascunho/formato Certo-Errado
    op.add_column(
        "simulated_exams",
        sa.Column(
            "study_session_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("study_plan_items.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.add_column(
        "simulated_exams",
        sa.Column(
            "question_format",
            sa.String(length=30),
            nullable=False,
            server_default="multipla_escolha_5",
        ),
    )
    op.add_column(
        "simulated_exams",
        sa.Column(
            "answers_draft",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
    )
    op.create_index("ix_simulated_exams_study_session_id", "simulated_exams", ["study_session_id"])


def downgrade() -> None:
    op.drop_index("ix_simulated_exams_study_session_id", table_name="simulated_exams")
    op.drop_column("simulated_exams", "answers_draft")
    op.drop_column("simulated_exams", "question_format")
    op.drop_column("simulated_exams", "study_session_id")

    op.drop_index("ix_study_session_guides_topic_id", table_name="study_session_guides")
    op.drop_index("ix_study_session_guides_topic_key", table_name="study_session_guides")
    op.drop_index("ix_study_session_guides_user_id", table_name="study_session_guides")
    op.drop_table("study_session_guides")

    op.drop_index("ix_study_plan_items_source_item_id", table_name="study_plan_items")
    op.drop_index("ix_study_plan_items_status", table_name="study_plan_items")
    op.drop_column("study_plan_items", "discipline_name")
    op.drop_column("study_plan_items", "topic_title")
    op.drop_column("study_plan_items", "source_item_id")
    op.drop_column("study_plan_items", "revision_index")
    op.drop_column("study_plan_items", "topic_studied")
    op.drop_column("study_plan_items", "notes")
    op.drop_column("study_plan_items", "started_at")
    op.drop_column("study_plan_items", "study_seconds")
    op.drop_column("study_plan_items", "status")
