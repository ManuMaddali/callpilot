"""Backfill activation_status for existing Twilio configs.

Revision ID: 202603181200
Revises: 202602061500
Create Date: 2026-03-18
"""

from __future__ import annotations

from alembic import op

# revision identifiers, used by Alembic.
revision = "202603181200"
down_revision = "202602061500"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE phone_agent_configs
        SET activation_status = 'active'
        WHERE activation_status = 'paused'
          AND twilio_phone_number IS NOT NULL
          AND test_allowlist_json IS NULL
          AND forward_to_number IS NULL
          AND not_active_message IS NULL
          AND is_disabled = false
        """
    )


def downgrade() -> None:
    # No-op: do not revert activation decisions.
    pass
