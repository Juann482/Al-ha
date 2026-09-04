"""usuario

Revision ID: 0e18b814d3f1
Revises: d0edf25e10b3
Create Date: 2026-09-03 18:31:40.356719

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0e18b814d3f1'
down_revision: Union[str, Sequence[str], None] = 'd0edf25e10b3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
   op.create_table(
      'usuario',
      sa.Column('id', sa.Integer(), primary_key=True),
      sa.Column('nombre', sa.String(22), nullable=False),
      sa.Column('email', sa.String(100), nullable=False),
      sa.Column('password', sa.String(255), nullable=False),
   )

def downgrade() -> None:
    op.drop_table('usuario')
