"""add brand settings fields to business

Revision ID: f38a0c238131
Revises: 202411170002
Create Date: 2025-11-18 00:04:40.643121

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f38a0c238131'
down_revision: Union[str, Sequence[str], None] = '202411170002'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.add_column(
        "businesses",  # change if your Business.__tablename__ is different
        sa.Column("brand_voice", sa.Text(), nullable=True),
    )
    op.add_column(
        "businesses",
        sa.Column("reply_length_preference", sa.String(length=20), nullable=True),
    )
    op.add_column(
        "businesses",
        sa.Column("default_reply_signature", sa.String(length=255), nullable=True),
    )


def downgrade():
    op.drop_column("businesses", "default_reply_signature")
    op.drop_column("businesses", "reply_length_preference")
    op.drop_column("businesses", "brand_voice")
