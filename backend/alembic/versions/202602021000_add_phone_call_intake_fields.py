"""Add plumber intake fields to phone calls.

Revision ID: 202602021000
Revises: 202601220900
Create Date: 2026-02-02 10:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "202602021000"
down_revision: Union[str, Sequence[str], None] = "202601220900"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    urgency_enum = sa.Enum(
        "emergency",
        "same_day",
        "routine",
        name="phone_call_urgency",
        native_enum=False,
    )
    # Even with native_enum=False, create/drop with checkfirst keeps downgrades safe.
    urgency_enum.create(op.get_bind(), checkfirst=True)

    op.add_column("phone_calls", sa.Column("callback_number", sa.String(length=50), nullable=True))
    op.add_column("phone_calls", sa.Column("service_address_line1", sa.String(length=255), nullable=True))
    op.add_column("phone_calls", sa.Column("service_address_unit", sa.String(length=100), nullable=True))
    op.add_column("phone_calls", sa.Column("service_address_city", sa.String(length=120), nullable=True))
    op.add_column("phone_calls", sa.Column("service_address_state", sa.String(length=50), nullable=True))
    op.add_column("phone_calls", sa.Column("service_address_postal_code", sa.String(length=20), nullable=True))
    op.add_column("phone_calls", sa.Column("service_address_freeform", sa.Text(), nullable=True))
    op.add_column("phone_calls", sa.Column("issue_summary", sa.Text(), nullable=True))
    op.add_column("phone_calls", sa.Column("issue_details", sa.Text(), nullable=True))
    op.add_column("phone_calls", sa.Column("symptoms_tags", sa.JSON(), nullable=True))
    op.add_column("phone_calls", sa.Column("urgency", urgency_enum, nullable=True))
    op.add_column("phone_calls", sa.Column("emergency_triggers_detected", sa.JSON(), nullable=True))
    op.add_column("phone_calls", sa.Column("mitigation_given", sa.JSON(), nullable=True))
    op.add_column("phone_calls", sa.Column("availability_window", sa.String(length=255), nullable=True))
    op.add_column("phone_calls", sa.Column("access_notes", sa.Text(), nullable=True))
    op.add_column(
        "phone_calls",
        sa.Column(
            "dispatch_ready",
            sa.Boolean(),
            nullable=False,
            server_default="false",
        ),
    )
    op.add_column("phone_calls", sa.Column("missing_fields", sa.JSON(), nullable=True))
    op.add_column("phone_calls", sa.Column("tool_events", sa.JSON(), nullable=True))
    op.add_column("phone_calls", sa.Column("last_confirmed_summary", sa.Text(), nullable=True))
    op.add_column("phone_calls", sa.Column("call_state", postgresql.JSONB(), nullable=True))
    op.add_column("phone_calls", sa.Column("transcript_ref", sa.Text(), nullable=True))

    op.create_index("ix_phone_calls_callback_number", "phone_calls", ["callback_number"])
    op.create_index("ix_phone_calls_urgency", "phone_calls", ["urgency"])
    op.create_index(
        "ix_phone_calls_service_postal_code",
        "phone_calls",
        ["service_address_postal_code"],
    )


def downgrade() -> None:
    urgency_enum = sa.Enum(
        "emergency",
        "same_day",
        "routine",
        name="phone_call_urgency",
        native_enum=False,
    )
    op.drop_index("ix_phone_calls_service_postal_code", table_name="phone_calls")
    op.drop_index("ix_phone_calls_urgency", table_name="phone_calls")
    op.drop_index("ix_phone_calls_callback_number", table_name="phone_calls")

    op.drop_column("phone_calls", "transcript_ref")
    op.drop_column("phone_calls", "call_state")
    op.drop_column("phone_calls", "last_confirmed_summary")
    op.drop_column("phone_calls", "tool_events")
    op.drop_column("phone_calls", "missing_fields")
    op.drop_column("phone_calls", "dispatch_ready")
    op.drop_column("phone_calls", "access_notes")
    op.drop_column("phone_calls", "availability_window")
    op.drop_column("phone_calls", "mitigation_given")
    op.drop_column("phone_calls", "emergency_triggers_detected")
    op.drop_column("phone_calls", "urgency")
    op.drop_column("phone_calls", "symptoms_tags")
    op.drop_column("phone_calls", "issue_details")
    op.drop_column("phone_calls", "issue_summary")
    op.drop_column("phone_calls", "service_address_freeform")
    op.drop_column("phone_calls", "service_address_postal_code")
    op.drop_column("phone_calls", "service_address_state")
    op.drop_column("phone_calls", "service_address_city")
    op.drop_column("phone_calls", "service_address_unit")
    op.drop_column("phone_calls", "service_address_line1")
    op.drop_column("phone_calls", "callback_number")
    # Checkfirst avoids failures if the enum was never created by the backend.
    urgency_enum.drop(op.get_bind(), checkfirst=True)
