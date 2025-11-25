"""Add social campaign, video idea, and video tables.

Revision ID: 202411271200
Revises: 202411260930
Create Date: 2025-11-23 12:30:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202411271200"
down_revision: Union[str, Sequence[str], None] = "202411260930"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "social_campaigns",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("goal", sa.String(length=100), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("platforms", sa.JSON(), nullable=False),
        sa.Column("theme", sa.String(length=50), nullable=True),
        sa.Column("ideas_per_platform", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("used_media_labels", sa.JSON(), nullable=True),
        sa.Column("source", sa.String(length=50), nullable=True),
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
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_social_campaigns_business_id",
        "social_campaigns",
        ["business_id"],
        unique=False,
    )

    op.create_table(
        "social_video_ideas",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("campaign_id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("platform", sa.String(length=50), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("hook", sa.Text(), nullable=False),
        sa.Column("script_beats", sa.JSON(), nullable=False),
        sa.Column("suggested_assets", sa.JSON(), nullable=True),
        sa.Column("caption", sa.Text(), nullable=False),
        sa.Column("cta", sa.String(length=255), nullable=False),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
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
            ["campaign_id"],
            ["social_campaigns.id"],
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
        "ix_social_video_ideas_campaign_id",
        "social_video_ideas",
        ["campaign_id"],
        unique=False,
    )
    op.create_index(
        "ix_social_video_ideas_business_id",
        "social_video_ideas",
        ["business_id"],
        unique=False,
    )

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


def downgrade() -> None:
    op.drop_index("ix_social_videos_idea_id", table_name="social_videos")
    op.drop_index("ix_social_videos_business_id", table_name="social_videos")
    op.drop_table("social_videos")

    op.drop_index("ix_social_video_ideas_business_id", table_name="social_video_ideas")
    op.drop_index("ix_social_video_ideas_campaign_id", table_name="social_video_ideas")
    op.drop_table("social_video_ideas")

    op.drop_index("ix_social_campaigns_business_id", table_name="social_campaigns")
    op.drop_table("social_campaigns")


