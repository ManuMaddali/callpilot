"""Add activation controls to phone_agent_configs.

Revision ID: 202602061200
Revises: 202602021000_add_phone_call_intake_fields
Create Date: 2026-02-06
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "202602061200"
down_revision = "202602021000"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "phone_agent_configs",
        sa.Column("activation_status", sa.String(length=20), nullable=False, server_default="paused"),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("test_allowlist_json", sa.JSON(), nullable=True),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("forward_to_number", sa.String(length=30), nullable=True),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("not_active_message", sa.Text(), nullable=True),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("is_disabled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )


def downgrade():
    op.drop_column("phone_agent_configs", "is_disabled")
    op.drop_column("phone_agent_configs", "not_active_message")
    op.drop_column("phone_agent_configs", "forward_to_number")
    op.drop_column("phone_agent_configs", "test_allowlist_json")
    op.drop_column("phone_agent_configs", "activation_status")
