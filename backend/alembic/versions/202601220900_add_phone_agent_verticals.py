"""Add vertical fields to phone agent configs.

Revision ID: 202601220900
Revises: 202512031015
Create Date: 2026-01-22 09:00:00.000000
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "202601220900"
down_revision: Union[str, Sequence[str], None] = "202512031015"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "phone_agent_configs",
        sa.Column(
            "vertical_type",
            sa.String(length=50),
            nullable=False,
            server_default="restaurant",
        ),
    )
    op.add_column(
        "phone_agent_configs",
        sa.Column("vertical_config_json", sa.JSON(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("phone_agent_configs", "vertical_config_json")
    op.drop_column("phone_agent_configs", "vertical_type")
