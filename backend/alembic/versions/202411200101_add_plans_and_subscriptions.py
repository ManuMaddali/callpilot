"""Add plans and subscriptions tables.

Revision ID: 202411200101
Revises: 202411190201
Create Date: 2025-11-19 15:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import Boolean, Integer, String, Text, column, table

# revision identifiers, used by Alembic.
revision: str = "202411200101"
down_revision: Union[str, Sequence[str], None] = "202411190201"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "plans",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column(
            "price_monthly",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "has_reviews",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "has_social",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "has_phone",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name", name="uq_plans_name"),
    )
    op.create_index("ix_plans_id", "plans", ["id"], unique=False)

    op.create_table(
        "subscriptions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("plan_id", sa.Integer(), nullable=False),
        sa.Column(
            "active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("stripe_customer_id", sa.String(length=200), nullable=True),
        sa.Column("stripe_subscription_id", sa.String(length=200), nullable=True),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["businesses.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["plan_id"],
            ["plans.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_id", name="uq_subscriptions_business_id"),
    )
    op.create_index("ix_subscriptions_id", "subscriptions", ["id"], unique=False)
    op.create_index(
        "ix_subscriptions_business_id",
        "subscriptions",
        ["business_id"],
        unique=False,
    )

    plans_table = table(
        "plans",
        column("id", Integer),
        column("name", String),
        column("description", Text),
        column("price_monthly", Integer),
        column("has_reviews", Boolean),
        column("has_social", Boolean),
        column("has_phone", Boolean),
    )

    op.bulk_insert(
        plans_table,
        [
            {
                "id": 1,
                "name": "Basic Reviews",
                "description": "AI review replies and Google review integration.",
                "price_monthly": 29,
                "has_reviews": True,
                "has_social": False,
                "has_phone": False,
            },
            {
                "id": 2,
                "name": "Social Pro",
                "description": "On-brand social content packs for Instagram, TikTok, and Google Business.",
                "price_monthly": 49,
                "has_reviews": False,
                "has_social": True,
                "has_phone": False,
            },
            {
                "id": 3,
                "name": "Call Agent",
                "description": "AI phone agent simulator with custom scripts and FAQs.",
                "price_monthly": 79,
                "has_reviews": False,
                "has_social": False,
                "has_phone": True,
            },
            {
                "id": 4,
                "name": "Full Suite",
                "description": "Reviews, social, and phone agent all in one plan.",
                "price_monthly": 119,
                "has_reviews": True,
                "has_social": True,
                "has_phone": True,
            },
        ],
    )


def downgrade() -> None:
    op.drop_index("ix_subscriptions_business_id", table_name="subscriptions")
    op.drop_index("ix_subscriptions_id", table_name="subscriptions")
    op.drop_table("subscriptions")

    op.drop_index("ix_plans_id", table_name="plans")
    op.drop_table("plans")



