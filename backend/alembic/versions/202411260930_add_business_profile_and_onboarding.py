"""Add business onboarding profile table and completion flag.

Revision ID: 202411260930
Revises: 202411250900
Create Date: 2025-11-22 10:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202411260930"
down_revision: Union[str, Sequence[str], None] = "202411250900"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "businesses",
        sa.Column(
            "onboarding_complete",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )

    op.create_table(
        "business_profiles",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column(
            "vertical_type",
            sa.String(length=50),
            nullable=False,
            server_default="other",
        ),
        sa.Column("target_audience", sa.Text(), nullable=True),
        sa.Column("price_level", sa.String(length=10), nullable=True),
        sa.Column("city", sa.String(length=120), nullable=True),
        sa.Column("tagline", sa.String(length=255), nullable=True),
        sa.Column("voice_casual_to_formal", sa.Integer(), nullable=True),
        sa.Column("voice_playful_to_serious", sa.Integer(), nullable=True),
        sa.Column("voice_luxury_to_budget", sa.Integer(), nullable=True),
        sa.Column("voice_guardrails", sa.Text(), nullable=True),
        sa.Column("cuisine_types", sa.JSON(), nullable=True),
        sa.Column("top_dishes", sa.JSON(), nullable=True),
        sa.Column("signature_dish", sa.String(length=255), nullable=True),
        sa.Column("supports_dine_in", sa.Boolean(), nullable=True),
        sa.Column("supports_takeout", sa.Boolean(), nullable=True),
        sa.Column("supports_delivery", sa.Boolean(), nullable=True),
        sa.Column("core_services_barber", sa.JSON(), nullable=True),
        sa.Column("vibe", sa.String(length=100), nullable=True),
        sa.Column("core_services_nail", sa.JSON(), nullable=True),
        sa.Column("style_keywords", sa.JSON(), nullable=True),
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
        sa.UniqueConstraint("business_id", name="uq_business_profiles_business_id"),
    )
    op.create_index(
        op.f("ix_business_profiles_business_id"),
        "business_profiles",
        ["business_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_business_profiles_business_id"), table_name="business_profiles")
    op.drop_table("business_profiles")
    op.drop_column("businesses", "onboarding_complete")


