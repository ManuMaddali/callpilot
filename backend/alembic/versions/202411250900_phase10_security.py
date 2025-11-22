"""Phase 10: security, audit logging, and observability tables.

Revision ID: 202411250900
Revises: 202411210930
Create Date: 2025-11-19 15:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202411250900"
down_revision: Union[str, Sequence[str], None] = "202411210930"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ------------------------------------------------------------------
    # User + business role/state columns.
    # ------------------------------------------------------------------
    op.add_column(
        "users",
        sa.Column(
            "role",
            sa.String(length=50),
            nullable=False,
            server_default="owner",
        ),
    )
    op.add_column(
        "businesses",
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.add_column(
        "businesses",
        sa.Column("deactivated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.alter_column(
        "memberships",
        "role",
        existing_type=sa.String(length=50),
        server_default="owner",
        existing_nullable=False,
    )

    # ------------------------------------------------------------------
    # Audit log table.
    # ------------------------------------------------------------------
    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("business_id", sa.Integer(), sa.ForeignKey("businesses.id", ondelete="SET NULL")),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("event_type", sa.String(length=100), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
    )
    op.create_index(
        op.f("ix_audit_logs_business_id"),
        "audit_logs",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_audit_logs_user_id"),
        "audit_logs",
        ["user_id"],
        unique=False,
    )

    # ------------------------------------------------------------------
    # Webhook log table.
    # ------------------------------------------------------------------
    op.create_table(
        "webhook_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider", sa.String(length=50), nullable=False),
        sa.Column("event_id", sa.String(length=255), nullable=True),
        sa.Column(
            "status",
            sa.String(length=50),
            nullable=False,
            server_default="received",
        ),
        sa.Column("payload", sa.JSON(), nullable=True),
        sa.Column("business_id", sa.Integer(), sa.ForeignKey("businesses.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
    )
    op.create_index(
        "ix_webhook_logs_provider_event",
        "webhook_logs",
        ["provider", "event_id"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("ix_webhook_logs_provider_event", table_name="webhook_logs")
    op.drop_table("webhook_logs")

    op.drop_index(op.f("ix_audit_logs_user_id"), table_name="audit_logs")
    op.drop_index(op.f("ix_audit_logs_business_id"), table_name="audit_logs")
    op.drop_table("audit_logs")

    op.alter_column(
        "memberships",
        "role",
        existing_type=sa.String(length=50),
        server_default=None,
        existing_nullable=False,
    )
    op.drop_column("businesses", "deactivated_at")
    op.drop_column("businesses", "is_active")
    op.drop_column("users", "role")

