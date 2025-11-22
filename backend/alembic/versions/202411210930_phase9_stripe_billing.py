"""Phase 9: Stripe billing columns and sync-ready schema.

Revision ID: 202411210930
Revises: 202411200101
Create Date: 2025-11-19 12:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202411210930"
down_revision: Union[str, Sequence[str], None] = "202411200101"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    # ------------------------------------------------------------------
    # Businesses get their own Stripe customer reference.
    # ------------------------------------------------------------------
    op.add_column(
        "businesses",
        sa.Column("stripe_customer_id", sa.String(length=255), nullable=True),
    )
    op.create_index(
        op.f("ix_businesses_stripe_customer_id"),
        "businesses",
        ["stripe_customer_id"],
        unique=False,
    )
    op.execute(
        """
        UPDATE businesses
        SET stripe_customer_id = sub.stripe_customer_id
        FROM subscriptions AS sub
        WHERE sub.business_id = businesses.id
          AND sub.stripe_customer_id IS NOT NULL
        """
    )

    # ------------------------------------------------------------------
    # Plans gain Stripe metadata for Checkout mapping.
    # ------------------------------------------------------------------
    op.add_column(
        "plans",
        sa.Column(
            "currency",
            sa.String(length=10),
            nullable=False,
            server_default="usd",
        ),
    )
    op.add_column(
        "plans",
        sa.Column("stripe_price_id", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "plans",
        sa.Column("stripe_product_id", sa.String(length=255), nullable=True),
    )

    # Unique constraint on stripe_price_id (SQLite-safe via batch)
    if dialect == "sqlite":
        with op.batch_alter_table("plans") as batch_op:
            batch_op.create_unique_constraint(
                "uq_plans_stripe_price_id", ["stripe_price_id"]
            )
    else:
        op.create_unique_constraint(
            "uq_plans_stripe_price_id",
            "plans",
            ["stripe_price_id"],
        )

    # ------------------------------------------------------------------
    # Subscriptions now mirror Stripe's lifecycle.
    # NOTE: We intentionally DO NOT alter the nullability of plan_id in
    # upgrade() to avoid SQLite ALTER COLUMN issues.
    # ------------------------------------------------------------------
    # Rename columns
    op.alter_column("subscriptions", "started_at", new_column_name="created_at")
    op.alter_column("subscriptions", "ends_at", new_column_name="current_period_end")

    # Add new lifecycle fields
    op.add_column(
        "subscriptions",
        sa.Column(
            "stripe_status",
            sa.String(length=50),
            nullable=False,
            server_default="incomplete",
        ),
    )
    op.add_column(
        "subscriptions",
        sa.Column(
            "cancel_at_period_end",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "subscriptions",
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "subscriptions",
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
    )

    # Seed new columns from legacy data.
    op.execute("UPDATE subscriptions SET is_active = active")
    op.execute(
        """
        UPDATE subscriptions
        SET stripe_status =
            CASE WHEN active THEN 'active' ELSE 'incomplete' END
        """
    )
    op.execute("UPDATE subscriptions SET updated_at = created_at")

    # Index on stripe_subscription_id (assumes column was added in 202411200101)
    op.create_index(
        op.f("ix_subscriptions_stripe_subscription_id"),
        "subscriptions",
        ["stripe_subscription_id"],
        unique=True,
    )

    # Drop legacy columns we no longer need.
    op.drop_column("subscriptions", "active")
    op.drop_column("subscriptions", "stripe_customer_id")


def downgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    # ------------------------------------------------------------------
    # Reintroduce legacy subscription columns.
    # ------------------------------------------------------------------
    op.add_column(
        "subscriptions",
        sa.Column("stripe_customer_id", sa.String(length=200), nullable=True),
    )
    op.add_column(
        "subscriptions",
        sa.Column(
            "active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )

    op.execute(
        """
        UPDATE subscriptions
        SET stripe_customer_id = businesses.stripe_customer_id
        FROM businesses
        WHERE subscriptions.business_id = businesses.id
          AND businesses.stripe_customer_id IS NOT NULL
        """
    )
    op.execute(
        """
        UPDATE subscriptions
        SET active =
            CASE WHEN COALESCE(is_active, FALSE) THEN 1 ELSE 0 END
        """
    )

    op.drop_index(
        op.f("ix_subscriptions_stripe_subscription_id"),
        table_name="subscriptions",
    )
    op.drop_column("subscriptions", "updated_at")
    op.drop_column("subscriptions", "is_active")
    op.drop_column("subscriptions", "cancel_at_period_end")
    op.drop_column("subscriptions", "stripe_status")

    # Rename columns back
    op.alter_column("subscriptions", "current_period_end", new_column_name="ends_at")
    op.alter_column("subscriptions", "created_at", new_column_name="started_at")

    # We only change plan_id nullability on non-SQLite (SQLite can't ALTER COLUMN)
    if dialect != "sqlite":
        op.alter_column(
            "subscriptions",
            "plan_id",
            existing_type=sa.Integer(),
            nullable=False,
        )

    # ------------------------------------------------------------------
    # Remove Stripe metadata from plans.
    # ------------------------------------------------------------------
    if dialect == "sqlite":
        with op.batch_alter_table("plans") as batch_op:
            batch_op.drop_constraint("uq_plans_stripe_price_id", type_="unique")
    else:
        op.drop_constraint("uq_plans_stripe_price_id", "plans", type_="unique")

    op.drop_column("plans", "stripe_product_id")
    op.drop_column("plans", "stripe_price_id")
    op.drop_column("plans", "currency")

    # ------------------------------------------------------------------
    # Remove business-level Stripe customer reference.
    # ------------------------------------------------------------------
    op.drop_index(
        op.f("ix_businesses_stripe_customer_id"),
        table_name="businesses",
    )
    op.drop_column("businesses", "stripe_customer_id")
