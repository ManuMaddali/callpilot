"""Ensure social-enabled plans have has_social set to true.

Revision ID: 202511241700
Revises: 202411271230
Create Date: 2025-11-24 17:00:00.000000
"""

from alembic import op

# revision identifiers, used by Alembic.
revision = "202511241700"
down_revision = "202411271230"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE plans
        SET has_social = TRUE
        WHERE LOWER(name) IN ('social pro', 'full suite')
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE plans
        SET has_social = FALSE
        WHERE LOWER(name) IN ('social pro', 'full suite')
        """
    )


