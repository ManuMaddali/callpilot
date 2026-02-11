"""Add auth_invites table for plumber invites.

Revision ID: 202602061500
Revises: 202602061200
Create Date: 2026-02-06
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "202602061500"
down_revision = "202602061200"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "auth_invites",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("role", sa.String(length=50), nullable=False, server_default="owner"),
        sa.Column("vertical_type", sa.String(length=50), nullable=False, server_default="plumber"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("used_by_user_id", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["business_id"], ["businesses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["used_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index("ix_auth_invites_token_hash", "auth_invites", ["token_hash"], unique=False)
    op.create_index("ix_auth_invites_email", "auth_invites", ["email"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_auth_invites_email", table_name="auth_invites")
    op.drop_index("ix_auth_invites_token_hash", table_name="auth_invites")
    op.drop_table("auth_invites")
