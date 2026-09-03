"""juegos_puntos

Revision ID: d0edf25e10b3
Revises: d50fc48c7ccc
Create Date: 2026-09-02 21:51:52.821943

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd0edf25e10b3'
down_revision: Union[str, Sequence[str], None] = 'd50fc48c7ccc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('juegos', sa.Column('puntos', sa.Float(), nullable=False))


def downgrade() -> None:
    op.drop_column('juegos', 'puntos')
