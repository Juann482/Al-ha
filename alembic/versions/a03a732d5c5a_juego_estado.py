"""juego_estado

Revision ID: a03a732d5c5a
Revises: 14fd0989a800
Create Date: 2026-09-06 00:22:20.804032

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a03a732d5c5a'
down_revision: Union[str, Sequence[str], None] = '14fd0989a800'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('juegos', sa.Column('estado', sa.String(50), nullable=True))


def downgrade() -> None:
    op.drop_column('juegos', 'estado')
