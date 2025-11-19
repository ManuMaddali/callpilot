"""Add phone_agent_configs table.

Revision ID: 202411190201
Revises: 202411190101
Create Date: 2025-11-19 13:30:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202411190201"
down_revision: Union[str, Sequence[str], None] = "202411190101"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "phone_agent_configs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column(
            "language",
            sa.String(length=10),
            nullable=False,
            server_default="en",
        ),
        sa.Column("voice_style", sa.String(length=50), nullable=True),
        sa.Column("greeting", sa.Text(), nullable=True),
        sa.Column("closing", sa.Text(), nullable=True),
        sa.Column("fallback_message", sa.Text(), nullable=True),
        sa.Column("instructions", sa.Text(), nullable=True),
        sa.Column("knowledge_json", sa.Text(), nullable=True),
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
        sa.UniqueConstraint("business_id", name="uq_phone_agent_configs_business_id"),
    )
    op.create_index(
        "ix_phone_agent_configs_business_id",
        "phone_agent_configs",
        ["business_id"],
        unique=False,
    )
    op.create_index("ix_phone_agent_configs_id", "phone_agent_configs", ["id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_phone_agent_configs_id", table_name="phone_agent_configs")
    op.drop_index("ix_phone_agent_configs_business_id", table_name="phone_agent_configs")
    op.drop_table("phone_agent_configs")



