"""Add Twilio fields and order handoff metadata.

Revision ID: 202511270900
Revises: 202511260001
Create Date: 2025-11-27 09:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "202511270900"
down_revision: Union[str, Sequence[str], None] = "202511260001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "phone_agent_configs",
        sa.Column("twilio_phone_number", sa.String(length=30), nullable=True),
    )
    op.create_index(
        "ix_phone_agent_configs_twilio_phone_number",
        "phone_agent_configs",
        ["twilio_phone_number"],
        unique=True,
    )

    op.add_column(
        "phone_calls",
        sa.Column("provider_call_id", sa.String(length=255), nullable=True),
    )
    op.create_index(
        "ix_phone_calls_provider_call_id",
        "phone_calls",
        ["provider_call_id"],
        unique=True,
    )

    op.add_column(
        "phone_orders",
        sa.Column("handoff_channel", sa.String(length=50), nullable=True),
    )
    op.add_column(
        "phone_orders",
        sa.Column("handoff_sent_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "phone_orders",
        sa.Column("handoff_external_id", sa.String(length=255), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("phone_orders", "handoff_external_id")
    op.drop_column("phone_orders", "handoff_sent_at")
    op.drop_column("phone_orders", "handoff_channel")

    op.drop_index("ix_phone_calls_provider_call_id", table_name="phone_calls")
    op.drop_column("phone_calls", "provider_call_id")

    op.drop_index("ix_phone_agent_configs_twilio_phone_number", table_name="phone_agent_configs")
    op.drop_column("phone_agent_configs", "twilio_phone_number")


