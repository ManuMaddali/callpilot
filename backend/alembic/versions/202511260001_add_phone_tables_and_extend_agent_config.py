"""Add phone knowledge, calls, transcripts, and orders tables.

Revision ID: 202511260001
Revises: 202511251200
Create Date: 2025-11-26 09:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "202511260001"
down_revision: Union[str, Sequence[str], None] = "202511251200"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "phone_agent_configs",
        sa.Column("opening_hour", sa.Time(), nullable=True),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("closing_hour", sa.Time(), nullable=True),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column(
            "timezone",
            sa.String(length=100),
            nullable=False,
            server_default="America/New_York",
        ),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column(
            "is_default",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("order_notification_email", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("order_webhook_url", sa.String(length=500), nullable=True),
    )

    op.create_table(
        "phone_knowledge_entries",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("phone_agent_config_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=True),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source", sa.String(length=50), nullable=False, server_default="manual"),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["phone_agent_config_id"],
            ["phone_agent_configs.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_phone_knowledge_entries_business_id",
        "phone_knowledge_entries",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        "ix_phone_knowledge_entries_config_id",
        "phone_knowledge_entries",
        ["phone_agent_config_id"],
        unique=False,
    )

    op.create_table(
        "phone_calls",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("phone_agent_config_id", sa.Integer(), nullable=False),
        sa.Column("external_call_id", sa.String(length=255), nullable=True),
        sa.Column(
            "direction",
            sa.String(length=20),
            nullable=False,
            server_default="inbound",
        ),
        sa.Column(
            "status",
            sa.String(length=50),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("outcome", sa.String(length=100), nullable=True),
        sa.Column("caller_name", sa.String(length=255), nullable=True),
        sa.Column("caller_phone", sa.String(length=50), nullable=True),
        sa.Column("intent", sa.String(length=100), nullable=True),
        sa.Column("recording_url", sa.Text(), nullable=True),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["phone_agent_config_id"],
            ["phone_agent_configs.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_phone_calls_business_id",
        "phone_calls",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        "ix_phone_calls_config_id",
        "phone_calls",
        ["phone_agent_config_id"],
        unique=False,
    )
    op.create_index(
        "ix_phone_calls_status",
        "phone_calls",
        ["status"],
        unique=False,
    )
    op.create_index(
        "ix_phone_calls_started_at",
        "phone_calls",
        ["started_at"],
        unique=False,
    )
    op.create_index(
        "ix_phone_calls_external_call_id",
        "phone_calls",
        ["external_call_id"],
        unique=False,
    )
    op.create_index(
        "ix_phone_calls_caller_phone",
        "phone_calls",
        ["caller_phone"],
        unique=False,
    )

    op.create_table(
        "phone_transcripts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("phone_call_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("transcript_text", sa.Text(), nullable=True),
        sa.Column("segments_json", sa.JSON(), nullable=True),
        sa.Column("analysis_json", sa.JSON(), nullable=True),
        sa.Column("ai_summary", sa.Text(), nullable=True),
        sa.Column("sentiment", sa.String(length=50), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["phone_call_id"],
            ["phone_calls.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("phone_call_id", name="uq_phone_transcripts_call_id"),
    )
    op.create_index(
        "ix_phone_transcripts_business_id",
        "phone_transcripts",
        ["business_id"],
        unique=False,
    )

    op.create_table(
        "phone_orders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("phone_agent_config_id", sa.Integer(), nullable=False),
        sa.Column("phone_call_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("order_number", sa.String(length=100), nullable=True),
        sa.Column("customer_name", sa.String(length=255), nullable=True),
        sa.Column("customer_phone", sa.String(length=50), nullable=True),
        sa.Column("customer_email", sa.String(length=255), nullable=True),
        sa.Column(
            "status",
            sa.String(length=50),
            nullable=False,
            server_default="pending",
        ),
        sa.Column(
            "order_source",
            sa.String(length=50),
            nullable=False,
            server_default="phone",
        ),
        sa.Column("items_json", sa.JSON(), nullable=True),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column("total_amount_cents", sa.Integer(), nullable=True),
        sa.Column(
            "currency",
            sa.String(length=10),
            nullable=False,
            server_default="usd",
        ),
        sa.Column(
            "notification_status",
            sa.String(length=50),
            nullable=False,
            server_default="pending",
        ),
        sa.Column(
            "webhook_status",
            sa.String(length=50),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["phone_agent_config_id"],
            ["phone_agent_configs.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["phone_call_id"],
            ["phone_calls.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_phone_orders_business_id",
        "phone_orders",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        "ix_phone_orders_call_id",
        "phone_orders",
        ["phone_call_id"],
        unique=False,
    )
    op.create_index(
        "ix_phone_orders_status",
        "phone_orders",
        ["status"],
        unique=False,
    )
    op.create_index(
        "ix_phone_orders_order_number",
        "phone_orders",
        ["order_number"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_phone_orders_order_number", table_name="phone_orders")
    op.drop_index("ix_phone_orders_status", table_name="phone_orders")
    op.drop_index("ix_phone_orders_call_id", table_name="phone_orders")
    op.drop_index("ix_phone_orders_business_id", table_name="phone_orders")
    op.drop_table("phone_orders")

    op.drop_index("ix_phone_transcripts_business_id", table_name="phone_transcripts")
    op.drop_table("phone_transcripts")

    op.drop_index("ix_phone_calls_caller_phone", table_name="phone_calls")
    op.drop_index("ix_phone_calls_external_call_id", table_name="phone_calls")
    op.drop_index("ix_phone_calls_started_at", table_name="phone_calls")
    op.drop_index("ix_phone_calls_status", table_name="phone_calls")
    op.drop_index("ix_phone_calls_config_id", table_name="phone_calls")
    op.drop_index("ix_phone_calls_business_id", table_name="phone_calls")
    op.drop_table("phone_calls")

    op.drop_index("ix_phone_knowledge_entries_config_id", table_name="phone_knowledge_entries")
    op.drop_index("ix_phone_knowledge_entries_business_id", table_name="phone_knowledge_entries")
    op.drop_table("phone_knowledge_entries")

    op.drop_column("phone_agent_configs", "order_webhook_url")
    op.drop_column("phone_agent_configs", "order_notification_email")
    op.drop_column("phone_agent_configs", "is_default")
    op.drop_column("phone_agent_configs", "is_active")
    op.drop_column("phone_agent_configs", "timezone")
    op.drop_column("phone_agent_configs", "closing_hour")
    op.drop_column("phone_agent_configs", "opening_hour")







