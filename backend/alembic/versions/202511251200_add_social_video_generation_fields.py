"""Rebuild social_videos table for async rendering pipeline.

Revision ID: 202511251200
Revises: 202511241700
Create Date: 2025-11-25 12:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "202511251200"
down_revision: Union[str, Sequence[str], None] = "202511241700"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_table("social_videos")

    op.create_table(
        "social_videos",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("social_idea_id", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="queued"),
        sa.Column("platform", sa.String(length=50), nullable=False),
        sa.Column("aspect_ratio", sa.String(length=10), nullable=False, server_default="9:16"),
        sa.Column("style", sa.String(length=50), nullable=True),
        sa.Column("tts_enabled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("stock_broll_enabled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("storage_url", sa.Text(), nullable=True),
        sa.Column("thumbnail_url", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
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
            ["social_idea_id"],
            ["social_video_ideas.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_social_videos_business_id",
        "social_videos",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        "ix_social_videos_idea_id",
        "social_videos",
        ["social_idea_id"],
        unique=False,
    )
    op.create_index(
        "ix_social_videos_status",
        "social_videos",
        ["status"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_social_videos_status", table_name="social_videos")
    op.drop_index("ix_social_videos_idea_id", table_name="social_videos")
    op.drop_index("ix_social_videos_business_id", table_name="social_videos")
    op.drop_table("social_videos")

    op.create_table(
        "social_videos",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("idea_id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="queued"),
        sa.Column("provider", sa.String(length=50), nullable=True),
        sa.Column("provider_job_id", sa.String(length=255), nullable=True),
        sa.Column("video_url", sa.Text(), nullable=True),
        sa.Column("thumbnail_url", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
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
            ["idea_id"],
            ["social_video_ideas.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_social_videos_business_id",
        "social_videos",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        "ix_social_videos_idea_id",
        "social_videos",
        ["idea_id"],
        unique=False,
    )

