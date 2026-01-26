"""Enhance phone orders with totals and allergen metadata.

Revision ID: 202512031015
Revises: 202512030900
Create Date: 2025-12-03 01:15:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202512031015"
down_revision: Union[str, Sequence[str], None] = "202512030900"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "phone_orders",
        "status",
        server_default="new",
        existing_type=sa.String(length=50),
    )
    op.alter_column(
        "phone_order_items",
        "notes",
        new_column_name="special_instructions",
    )
    op.alter_column(
        "phone_orders",
        "allergy_notes",
        new_column_name="allergies",
    )
    op.add_column(
        "phone_orders",
        sa.Column("subtotal_cents", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "phone_orders",
        sa.Column("tax_cents", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "phone_orders",
        sa.Column("total_cents", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "phone_order_items",
        sa.Column("total_price_cents", sa.Integer(), nullable=True),
    )
    op.add_column(
        "phone_order_items",
        sa.Column("allergen_tags", sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("phone_order_items", "allergen_tags")
    op.drop_column("phone_order_items", "total_price_cents")
    op.drop_column("phone_orders", "total_cents")
    op.drop_column("phone_orders", "tax_cents")
    op.drop_column("phone_orders", "subtotal_cents")
    op.alter_column(
        "phone_orders",
        "allergies",
        new_column_name="allergy_notes",
    )
    op.alter_column(
        "phone_order_items",
        "special_instructions",
        new_column_name="notes",
    )
    op.alter_column(
        "phone_orders",
        "status",
        server_default="pending",
        existing_type=sa.String(length=50),
    )







