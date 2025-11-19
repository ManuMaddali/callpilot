"""Add Google integration table and review indexes.

Revision ID: 202411180003
Revises: f38a0c238131
Create Date: 2025-11-18 12:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202411180003"
down_revision: Union[str, Sequence[str], None] = "f38a0c238131"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "google_integrations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("google_user_id", sa.String(length=255), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("scopes", sa.Text(), nullable=True),
        sa.Column("access_token", sa.Text(), nullable=False),
        sa.Column("refresh_token", sa.Text(), nullable=True),
        sa.Column("token_expiry", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_sync_status", sa.String(length=255), nullable=True),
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
        sa.UniqueConstraint("business_id", name="uq_google_integrations_business_id"),
    )
    op.create_index("ix_google_integrations_id", "google_integrations", ["id"], unique=False)
    op.create_index(
        "ix_google_integrations_business_id",
        "google_integrations",
        ["business_id"],
        unique=False,
    )
    op.create_index(
        "ix_google_integrations_google_user_id",
        "google_integrations",
        ["google_user_id"],
        unique=False,
    )

    op.create_index("ix_reviews_source", "reviews", ["source"], unique=False)
    op.create_index("ix_reviews_external_id", "reviews", ["external_id"], unique=False)

def downgrade() -> None:
    op.drop_index("ix_reviews_external_id", table_name="reviews")
    op.drop_index("ix_reviews_source", table_name="reviews")
    op.drop_index("ix_google_integrations_google_user_id", table_name="google_integrations")
    op.drop_index("ix_google_integrations_business_id", table_name="google_integrations")
    op.drop_index("ix_google_integrations_id", table_name="google_integrations")
    op.drop_table("google_integrations")

