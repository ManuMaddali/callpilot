"""Add social_posts table.

Revision ID: 202411190101
Revises: 202411180003
Create Date: 2025-11-19 12:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202411190101"
down_revision: Union[str, Sequence[str], None] = "202411180003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "social_posts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("platform", sa.String(length=50), nullable=False),
        sa.Column("content_type", sa.String(length=50), nullable=False),
        sa.Column("title", sa.Text(), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("hashtags", sa.Text(), nullable=True),
        sa.Column("metadata_json", sa.Text(), nullable=True),
        sa.Column(
            "source",
            sa.String(length=50),
            nullable=False,
            server_default="ai",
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
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_social_posts_id", "social_posts", ["id"], unique=False)
    op.create_index(
        "ix_social_posts_business_id",
        "social_posts",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        "ix_social_posts_business_platform",
        "social_posts",
        ["business_id", "platform"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_social_posts_business_platform", table_name="social_posts")
    op.drop_index("ix_social_posts_business_id", table_name="social_posts")
    op.drop_index("ix_social_posts_id", table_name="social_posts")
    op.drop_table("social_posts")

