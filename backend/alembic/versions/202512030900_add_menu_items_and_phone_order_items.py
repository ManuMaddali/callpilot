"""Add menu items and structured phone order items.

Revision ID: 202512030900
Revises: 202511270900
Create Date: 2025-12-03 00:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202512030900"
down_revision: Union[str, Sequence[str], None] = "202511270900"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "menu_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("business_id", sa.Integer(), sa.ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("price_cents", sa.Integer(), nullable=False),
        sa.Column("allergen_tags", sa.JSON(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
            server_onupdate=sa.func.now(),
        ),
    )
    op.create_index("ix_menu_items_business_id", "menu_items", ["business_id"])
    op.create_index("ix_menu_items_name", "menu_items", ["name"])
    op.create_index(
        "idx_menu_items_business_name",
        "menu_items",
        ["business_id", sa.text("lower(name)")],
    )

    op.create_table(
        "phone_order_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("phone_order_id", sa.Integer(), sa.ForeignKey("phone_orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("menu_item_id", sa.Integer(), sa.ForeignKey("menu_items.id", ondelete="SET NULL"), nullable=True),
        sa.Column("raw_item_name", sa.String(length=255), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("unit_price_cents", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
    )
    op.create_index("ix_phone_order_items_order_id", "phone_order_items", ["phone_order_id"])

    op.add_column(
        "phone_orders",
        sa.Column("order_type", sa.String(length=20), nullable=False, server_default="pickup"),
    )
    op.add_column(
        "phone_orders",
        sa.Column("allergy_notes", sa.Text(), nullable=True),
    )
    op.add_column(
        "phone_orders",
        sa.Column("raw_tool_payload", sa.JSON(), nullable=True),
    )
    op.alter_column("phone_orders", "scheduled_at", new_column_name="scheduled_for")

    op.create_index(
        "idx_phone_orders_business_created_at",
        "phone_orders",
        ["business_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("idx_phone_orders_business_created_at", table_name="phone_orders")
    op.alter_column("phone_orders", "scheduled_for", new_column_name="scheduled_at")
    op.drop_column("phone_orders", "raw_tool_payload")
    op.drop_column("phone_orders", "allergy_notes")
    op.drop_column("phone_orders", "order_type")

    op.drop_index("ix_phone_order_items_order_id", table_name="phone_order_items")
    op.drop_table("phone_order_items")

    op.drop_index("idx_menu_items_business_name", table_name="menu_items")
    op.drop_index("ix_menu_items_name", table_name="menu_items")
    op.drop_index("ix_menu_items_business_id", table_name="menu_items")
    op.drop_table("menu_items")


