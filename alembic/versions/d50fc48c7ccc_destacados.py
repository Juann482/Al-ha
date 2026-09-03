"""destacados

Revision ID: d50fc48c7ccc
Revises: 124b48a43a66
Create Date: 2026-09-02 21:39:47.989616

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd50fc48c7ccc'
down_revision: Union[str, Sequence[str], None] = '124b48a43a66'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'destacados',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('categoria', sa.String(50), nullable=False),
        sa.Column('imagen', sa.String(255), nullable=False),
        sa.Column('tipo', sa.String(50), nullable=False),
        sa.Column('personaje_id', sa.Integer(), sa.ForeignKey('personaje.id'), nullable=False),
        mysql_engine='InnoDB',
        mysql_charset='utf8mb4',
        mysql_collate='utf8mb4_unicode_ci'
    )


def downgrade() -> None:
    op.drop_table('destacados')
